export type MissionPeriod = 'daily' | 'weekly' | 'event' | 'once';
export type MissionScope = 'shared' | 'personal';
export type MissionVerification = 'income' | 'expense' | 'saving' | 'manual';
export type MissionStatus = 'available' | 'in_progress' | 'completed' | 'claimed' | 'expired' | 'cancelled';

export type MissionTemplate = {
  id: string; title: string; description: string; category: string; period: MissionPeriod;
  scope: MissionScope; verification: MissionVerification; rewardXp: number; icon: string;
  criteria: string; requiredCount: number; repeatable: boolean; eventStartDate?:string; eventEndDate?:string; createdBy?:string; isActive?:boolean;
};
export type MissionAssignment = {
  id: string; missionId: string; periodKey: string; status: MissionStatus;
  assignedMemberId: string | null; confirmedBy: string[]; createdAt: string;
  startedAt?: string; completedAt?: string; expiresAt?: string;
};
export type XpEntry = {
  id: string; assignmentId: string; idempotencyKey: string; memberId: string | null;
  xp: number; claimedAt: string; missionTitle: string; scope: MissionScope;
};
export type MissionBadge = { id: string; title: string; description: string; icon: string; earnedAt: string };
export type MissionState = { assignments: MissionAssignment[]; xpLedger: XpEntry[]; badges: MissionBadge[]; customMissions?:MissionTemplate[] };

export const missionCatalog: MissionTemplate[] = [
  { id:'daily-income', title:'Catat pemasukan hari ini', description:'Catat pemasukan keluarga agar rencana kita tetap jelas.', category:'Keuangan', period:'daily', scope:'shared', verification:'income', rewardXp:10, icon:'↘', criteria:'Ada pemasukan tercatat hari ini.', requiredCount:1, repeatable:true },
  { id:'daily-expense', title:'Catat pengeluaran hari ini', description:'Simpan pengeluaran agar kita tahu ke mana uang bergerak.', category:'Keuangan', period:'daily', scope:'shared', verification:'expense', rewardXp:10, icon:'↗', criteria:'Ada pengeluaran tercatat hari ini.', requiredCount:1, repeatable:true },
  { id:'weekly-saving', title:'Tambah satu kontribusi tabungan', description:'Setoran tabungan dicatat sebagai pemindahan dana, bukan pengeluaran.', category:'Keuangan', period:'weekly', scope:'shared', verification:'saving', rewardXp:25, icon:'♡', criteria:'Ada setoran tabungan tercatat minggu ini.', requiredCount:1, repeatable:true },
  { id:'read-together', title:'Baca atau belajar 10 menit', description:'Pilih topik yang kalian suka dan luangkan waktu sejenak.', category:'Pengembangan diri', period:'daily', scope:'personal', verification:'manual', rewardXp:10, icon:'▤', criteria:'Tandai selesai setelah membaca atau belajar.', requiredCount:1, repeatable:true },
  { id:'kind-moment', title:'Lakukan satu kebaikan kecil', description:'Hal sederhana untuk saling membantu atau menyenangkan orang lain.', category:'Kebaikan', period:'weekly', scope:'shared', verification:'manual', rewardXp:20, icon:'♡', criteria:'Kedua anggota mengonfirmasi misi selesai.', requiredCount:2, repeatable:true },
  { id:'screen-free-meal', title:'Makan bersama tanpa gawai', description:'Nikmati waktu makan dan obrolan bersama.', category:'Kebersamaan', period:'weekly', scope:'shared', verification:'manual', rewardXp:20, icon:'⌂', criteria:'Kedua anggota mengonfirmasi misi selesai.', requiredCount:2, repeatable:true },
  { id:'tidy-wallet', title:'Rapikan satu kantong uang', description:'Periksa nama kantong dan pastikan saldonya masih sesuai catatan.', category:'Rumah tangga', period:'once', scope:'personal', verification:'manual', rewardXp:15, icon:'▣', criteria:'Tandai selesai setelah memeriksa satu kantong.', requiredCount:1, repeatable:false },
];
export const allMissions=(state:MissionState)=>[...missionCatalog,...(state.customMissions||[])];

export const levelConfig = [
  { level:1, name:'Petualang Pemula', threshold:0, reward:'Lencana Langkah Pertama' },
  { level:2, name:'Mulai Kompak', threshold:100, reward:'Bingkai duo biru' },
  { level:3, name:'Tim Kompak', threshold:250, reward:'Lencana Tim Kompak' },
  { level:4, name:'Lebih Produktif', threshold:500, reward:'Bingkai duo mentari' },
  { level:5, name:'Pasangan Inspiratif', threshold:1000, reward:'Lencana Pasangan Inspiratif' },
];

const badgeConfig = [
  { id:'first-quest', title:'Langkah Pertama', description:'Klaim XP dari misi pertama.', icon:'✦', qualifies:(ledger:XpEntry[])=>ledger.length>=1 },
  { id:'quest-five', title:'Terus Melangkah', description:'Selesaikan lima misi.', icon:'★', qualifies:(ledger:XpEntry[])=>ledger.length>=5 },
  { id:'couple-three', title:'Berdua Lebih Seru', description:'Selesaikan tiga misi bersama.', icon:'♡', qualifies:(ledger:XpEntry[])=>ledger.filter(x=>x.scope==='shared').length>=3 },
];

export type MissionEvidence = { id:string; kind:string; category?:string; date:string };
export type MissionContext = { memberIds:string[]; evidence:MissionEvidence[] };
export type MissionLevel = { level:number; name:string; xp:number; nextXp:number|null; progress:number; reward:string|null };

export function emptyMissionState(): MissionState { return { assignments:[], xpLedger:[], badges:[] }; }
const dateKey = (d:Date) => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const localDateKey = dateKey;
const dateAtNoon = (key:string) => new Date(`${key}T12:00:00`);
export function missionPeriodKey(period:MissionPeriod, now=new Date(), mission?:MissionTemplate):string {
  if(period==='daily') return dateKey(now);
  if(period==='once') return 'sekali';
  if(period==='event') return `event-${mission?.id||'acara'}-${mission?.eventStartDate||'tanpa-tanggal'}`;
  const start=new Date(now.getFullYear(),now.getMonth(),now.getDate());
  const mondayOffset=(start.getDay()+6)%7;
  start.setDate(start.getDate()-mondayOffset);
  return `minggu-${dateKey(start)}`;
}
function expiryFor(period:MissionPeriod, key:string, mission?:MissionTemplate):string|undefined {
  if(period==='daily') { const end=dateAtNoon(key);end.setHours(0,0,0,0);end.setDate(end.getDate()+1);end.setMilliseconds(-1);return end.toISOString(); }
  if(period==='weekly') { const weekStart=dateAtNoon(key.slice('minggu-'.length));weekStart.setHours(0,0,0,0);weekStart.setDate(weekStart.getDate()+7);weekStart.setMilliseconds(-1);return weekStart.toISOString(); }
  if(period==='event'&&mission?.eventEndDate){const end=dateAtNoon(mission.eventEndDate);end.setHours(23,59,59,999);return end.toISOString();}
  return undefined;
}
export function syncMissionCycles(state:MissionState, memberIds:string[], now=new Date()):MissionState {
  const assignments=state.assignments.map(a=>{
    const mission=allMissions(state).find(m=>m.id===a.missionId);
    if(!mission||mission.period==='once'||mission.period==='event'||a.status==='claimed'||a.status==='cancelled'||a.status==='expired') {
      if(mission?.period==='event'&&mission.eventEndDate&&localDateKey(now)>mission.eventEndDate&&!['claimed','cancelled','expired'].includes(a.status)) return {...a,status:'expired' as const};
      return a;
    }
    if(a.expiresAt&&new Date(a.expiresAt)<now) return {...a,status:'expired' as const};
    return a.periodKey!==missionPeriodKey(mission.period,now,mission)?{...a,status:'expired' as const}:a;
  });
  for(const mission of allMissions(state)) {
    if(mission.isActive===false) continue;
    const key=missionPeriodKey(mission.period,now,mission);
    const owners=mission.scope==='personal'?memberIds:[null];
    for(const owner of owners) {
      const id=`${mission.id}:${key}:${owner||'bersama'}`;
      if(!assignments.some(a=>a.id===id)) assignments.push({id,missionId:mission.id,periodKey:key,status:'available',assignedMemberId:owner,confirmedBy:[],createdAt:now.toISOString(),expiresAt:expiryFor(mission.period,key,mission)});
    }
  }
  return {...state,assignments};
}
export function calculateMissionProgress(mission:MissionTemplate, assignment:MissionAssignment, context:MissionContext):number {
  if(mission.verification==='manual') return Math.min(mission.requiredCount,assignment.confirmedBy.length);
  const currentKey=missionPeriodKey(mission.period,new Date(),mission);
  if(assignment.periodKey!==currentKey) return 0;
  const periodStart=mission.period==='weekly'?assignment.periodKey.slice('minggu-'.length):assignment.periodKey;
  const found=context.evidence.filter(e=>{
    if(e.date<periodStart) return false;
    if(mission.verification==='income') return e.kind==='income';
    if(mission.verification==='expense') return e.kind==='expense';
    return e.kind==='transfer'&&e.category==='Tabungan';
  }).length;
  return Math.min(mission.requiredCount,found);
}
export function startMission(state:MissionState, assignmentId:string, now=new Date()):MissionState {
  return {...state,assignments:state.assignments.map(a=>a.id===assignmentId&&a.status==='available'?{...a,status:'in_progress',startedAt:now.toISOString()}:a)};
}
export function verifyMission(state:MissionState, assignmentId:string, memberId:string, context:MissionContext, now=new Date()):{state:MissionState; message:string} {
  const assignment=state.assignments.find(a=>a.id===assignmentId);
  if(!assignment||!['available','in_progress'].includes(assignment.status)) return {state,message:'Misi ini sudah ditutup.'};
  const mission=allMissions(state).find(m=>m.id===assignment.missionId);
  if(!mission) return {state,message:'Misi tidak ditemukan.'};
  if(mission.period==='event'&&mission.eventStartDate&&localDateKey(now)<mission.eventStartDate) return {state,message:'Misi acara ini belum dimulai.'};
  if(assignment.expiresAt&&new Date(assignment.expiresAt)<now) return {state:{...state,assignments:state.assignments.map(a=>a.id===assignmentId?{...a,status:'expired'}:a)},message:'Periode misi ini sudah berakhir.'};
  if(assignment.assignedMemberId&&assignment.assignedMemberId!==memberId) return {state,message:'Misi pribadi ini ditujukan untuk anggota lain.'};
  if(mission.verification==='manual') {
    const confirmedBy=assignment.confirmedBy.includes(memberId)?assignment.confirmedBy:[...assignment.confirmedBy,memberId];
    const complete=mission.scope==='personal'||context.memberIds.every(id=>confirmedBy.includes(id));
    const next={...assignment,status:complete?'completed' as const:'in_progress' as const,confirmedBy,...(complete?{completedAt:now.toISOString()}:{startedAt:assignment.startedAt||now.toISOString()})};
    return {state:{...state,assignments:state.assignments.map(a=>a.id===assignmentId?next:a)},message:complete?'Misi selesai. XP siap diklaim!':'Konfirmasi tersimpan. Menunggu anggota pasangan.'};
  }
  const progress=calculateMissionProgress(mission,assignment,context);
  if(progress<mission.requiredCount) return {state:{...state,assignments:state.assignments.map(a=>a.id===assignmentId?{...a,status:'in_progress'}:a)},message:'Syarat misi belum tercatat. Catat aktivitasnya di modul terkait, lalu periksa lagi.'};
  return {state:{...state,assignments:state.assignments.map(a=>a.id===assignmentId?{...a,status:'completed',completedAt:now.toISOString()}:a)},message:'Syarat terverifikasi. XP siap diklaim!'};
}
export function claimMissionXp(state:MissionState, assignmentId:string, memberId:string, now=new Date()):{state:MissionState; claimed:boolean; gainedBadges:string[]} {
  const assignment=state.assignments.find(a=>a.id===assignmentId);
  const mission=allMissions(state).find(m=>m.id===assignment?.missionId);
  if(!assignment||!mission||assignment.status!=='completed'||(assignment.expiresAt&&new Date(assignment.expiresAt)<now)) return {state,claimed:false,gainedBadges:[]};
  const key=`${assignment.id}:xp`;
  if(state.xpLedger.some(entry=>entry.idempotencyKey===key)) return {state,claimed:false,gainedBadges:[]};
  const entry:XpEntry={id:key,assignmentId:assignment.id,idempotencyKey:key,memberId:assignment.assignedMemberId||memberId,xp:mission.rewardXp,claimedAt:now.toISOString(),missionTitle:mission.title,scope:mission.scope};
  const xpLedger=[...state.xpLedger,entry];
  const badges=[...state.badges];
  const gainedBadges:string[]=[];
  for(const badge of badgeConfig) if(!badges.some(b=>b.id===badge.id)&&badge.qualifies(xpLedger)) {badges.push({id:badge.id,title:badge.title,description:badge.description,icon:badge.icon,earnedAt:now.toISOString()});gainedBadges.push(badge.title);}
  return {state:{...state,xpLedger,badges,assignments:state.assignments.map(a=>a.id===assignmentId?{...a,status:'claimed'}:a)},claimed:true,gainedBadges};
}
export function calculateLevel(ledger:XpEntry[]):MissionLevel {
  const xp=ledger.reduce((sum,e)=>sum+e.xp,0);
  const current=[...levelConfig].reverse().find(level=>xp>=level.threshold)||levelConfig[0];
  const next=levelConfig.find(level=>level.threshold>current.threshold)||null;
  return {level:current.level,name:current.name,xp,nextXp:next?.threshold??null,progress:next?Math.min(100,Math.round((xp-current.threshold)/(next.threshold-current.threshold)*100)):100,reward:next?.reward??null};
}
export function calculateMissionStreak(ledger:XpEntry[], now=new Date()):number {
  const claimedDays=new Set(ledger.map(e=>dateKey(new Date(e.claimedAt))));
  const today=dateKey(now);const yesterday=new Date(now.getFullYear(),now.getMonth(),now.getDate()-1);
  let cursor=claimedDays.has(today)?new Date(now.getFullYear(),now.getMonth(),now.getDate()):yesterday;
  if(!claimedDays.has(dateKey(cursor))) return 0;
  let streak=0;
  while(claimedDays.has(dateKey(cursor))) {streak++;cursor.setDate(cursor.getDate()-1);}
  return streak;
}
export function questProgressLabel(progress:number, required:number):string { return `${Math.min(progress,required)} dari ${required}`; }
