import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';

const source=await readFile(new URL('../src/features/missions/domain.ts',import.meta.url),'utf8');
const compiled=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const domain=await import(`data:text/javascript;base64,${Buffer.from(compiled).toString('base64')}`);
const localKey=(d)=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;

test('daily and weekly mission periods use the household device calendar',()=>{
  const day=new Date(2026,11,14,9);
  assert.equal(domain.missionPeriodKey('daily',day),'2026-12-14');
  assert.equal(domain.missionPeriodKey('weekly',day),'minggu-2026-12-14');
});

test('period sync creates current assignments once and expires an unclaimed past cycle',()=>{
  const members=['husband','wife'];
  const first=domain.syncMissionCycles(domain.emptyMissionState(),members,new Date(2026,11,14,10));
  const second=domain.syncMissionCycles(first,members,new Date(2026,11,14,11));
  assert.equal(second.assignments.filter(a=>a.missionId==='daily-income').length,1);
  const next=domain.syncMissionCycles(second,members,new Date(2026,11,15,0,1));
  assert.equal(next.assignments.find(a=>a.id==='daily-income:2026-12-14:bersama').status,'expired');
  assert.ok(next.assignments.some(a=>a.id==='daily-income:2026-12-15:bersama'));
});

test('automatic income verification reads only evidence from the active period',()=>{
  const now=new Date();
  const state=domain.syncMissionCycles(domain.emptyMissionState(),['husband','wife'],now);
  const assignment=state.assignments.find(a=>a.missionId==='daily-income');
  const mission=domain.missionCatalog.find(m=>m.id==='daily-income');
  const context={memberIds:['husband','wife'],evidence:[{id:'old',kind:'income',date:'2000-01-01'},{id:'today',kind:'income',date:localKey(now)}]};
  assert.equal(domain.calculateMissionProgress(mission,assignment,context),1);
  const verified=domain.verifyMission(state,assignment.id,'husband',context,now);
  assert.equal(verified.state.assignments.find(a=>a.id===assignment.id).status,'completed');
  assert.equal(verified.state.xpLedger.length,0);
});

test('shared manual mission requires both members and does not create financial evidence',()=>{
  const now=new Date();const members=['husband','wife'];
  let state=domain.syncMissionCycles(domain.emptyMissionState(),members,now);
  const assignment=state.assignments.find(a=>a.missionId==='kind-moment');
  state=domain.startMission(state,assignment.id,now);
  const context={memberIds:members,evidence:[]};
  state=domain.verifyMission(state,assignment.id,'husband',context,now).state;
  assert.equal(state.assignments.find(a=>a.id===assignment.id).status,'in_progress');
  state=domain.verifyMission(state,assignment.id,'wife',context,now).state;
  assert.equal(state.assignments.find(a=>a.id===assignment.id).status,'completed');
  assert.equal(state.xpLedger.length,0);
});

test('XP claim is idempotent and level is calculated from the ledger',()=>{
  const now=new Date();let state=domain.syncMissionCycles(domain.emptyMissionState(),['husband','wife'],now);
  const assignment=state.assignments.find(a=>a.missionId==='daily-income');
  state={...state,assignments:state.assignments.map(a=>a.id===assignment.id?{...a,status:'completed'}:a)};
  const first=domain.claimMissionXp(state,assignment.id,'husband',now);
  const second=domain.claimMissionXp(first.state,assignment.id,'husband',now);
  assert.equal(first.claimed,true);assert.equal(second.claimed,false);assert.equal(second.state.xpLedger.length,1);
  assert.equal(domain.calculateLevel(second.state.xpLedger).xp,10);
  assert.equal(second.state.badges.filter(b=>b.id==='first-quest').length,1);
});

test('mission streak counts consecutive claim days without changing XP',()=>{
  const now=new Date(2026,11,14,12);
  const entry=(day)=>({id:String(day),assignmentId:String(day),idempotencyKey:String(day),memberId:'husband',xp:10,claimedAt:new Date(2026,11,day,8).toISOString(),missionTitle:'Misi',scope:'shared'});
  assert.equal(domain.calculateMissionStreak([entry(12),entry(13),entry(14)],now),3);
  assert.equal(domain.calculateMissionStreak([entry(11)],now),0);
});

test('expired mission cannot award XP',()=>{
  const now=new Date(2026,11,15,12);let state=domain.syncMissionCycles(domain.emptyMissionState(),['husband','wife'],new Date(2026,11,14,10));
  const assignment=state.assignments.find(a=>a.missionId==='daily-income');
  state={...state,assignments:state.assignments.map(a=>a.id===assignment.id?{...a,status:'completed'}:a)};
  const result=domain.claimMissionXp(state,assignment.id,'husband',now);
  assert.equal(result.claimed,false);assert.equal(result.state.xpLedger.length,0);
});

test('custom event missions are assigned once, wait for their start date, and expire after the event',()=>{
  const mission={id:'custom-event',title:'Acara keluarga',description:'',category:'Kebersamaan',period:'event',scope:'shared',verification:'manual',rewardXp:25,icon:'✦',criteria:'Konfirmasi bersama',requiredCount:2,repeatable:false,eventStartDate:'2026-12-20',eventEndDate:'2026-12-21',createdBy:'husband'};
  const members=['husband','wife'];
  let state=domain.syncMissionCycles({...domain.emptyMissionState(),customMissions:[mission]},members,new Date(2026,11,19,12));
  const assignment=state.assignments.find(a=>a.missionId===mission.id);
  assert.ok(assignment);
  assert.equal(domain.syncMissionCycles(state,members,new Date(2026,11,19,13)).assignments.filter(a=>a.missionId===mission.id).length,1);
  const early=domain.verifyMission(state,assignment.id,'husband',{memberIds:members,evidence:[]},new Date(2026,11,19,12));
  assert.equal(early.message,'Misi acara ini belum dimulai.');
  assert.equal(early.state.assignments.find(a=>a.id===assignment.id).status,'available');
  const expired=domain.syncMissionCycles(state,members,new Date(2026,11,22,0,1));
  assert.equal(expired.assignments.find(a=>a.id===assignment.id).status,'expired');
});

test('an inactive custom recurring mission does not issue future cycles',()=>{
  const mission={id:'custom-daily',title:'Jalan pagi',description:'',category:'Kebersamaan',period:'daily',scope:'shared',verification:'manual',rewardXp:10,icon:'✦',criteria:'Konfirmasi bersama',requiredCount:2,repeatable:true,createdBy:'husband',isActive:false};
  const state=domain.syncMissionCycles({...domain.emptyMissionState(),customMissions:[mission]},['husband','wife'],new Date(2026,11,15,9));
  assert.equal(state.assignments.some(a=>a.missionId===mission.id),false);
});
