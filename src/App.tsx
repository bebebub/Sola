import { useEffect, useMemo, useRef, useState } from 'react';
import {
  LayoutDashboard, ArrowLeftRight, Wallet, PiggyBank, BarChart3,
  CreditCard, History, Settings, Plus, Search, Bell, ChevronDown, Sun, Moon, Menu,
  X, TrendingUp, TrendingDown, ArrowUpRight, ArrowDownRight, MoreHorizontal, Target, ChevronLeft, ChevronRight,
  CircleHelp, LogOut, Upload, Filter, Check, Sparkles, Heart, Home, ShoppingBag, Award, Trophy,
  Coffee, Car, Plane, Smartphone, Receipt, Landmark, CircleDollarSign, Pencil, Trash2
} from 'lucide-react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis } from 'recharts';
import MissionQuestPage from './features/missions/MissionQuestPage';
import BrandLogo from './components/BrandLogo';
import { allMissions, calculateLevel, calculateMissionStreak, claimMissionXp, emptyMissionState, syncMissionCycles, type MissionState, type MissionTemplate } from './features/missions/domain';
import { buildInstallmentPaymentBatch } from './features/finance/installmentPayments';

type Kind = 'income' | 'expense' | 'goal' | 'transfer';
type Tx = { id: string; kind: Kind; title: string; category: string; amount: number; wallet: string; actor: string; date: string; merchant?: string };
type Goal = { id: string; name: string; target: number; saved: number; due: string; emoji: string; image?: string };
type WalletItem = { id: string; name: string; owner: string; balance: number; type: string; brand?: string; platform?: string; accountNumber?: string };
type BudgetItem = { id:string; name:string; limit:number; category:string; period:string };
type InstallmentItem = { id:string; provider:string; title:string; total:number; monthly:number; term:number; paid:number; dueDate:string; wallet:string; category?:string };
type NotificationKind='income'|'expense'|'mission'|'bill'|'activity';
type NotificationEntry={id:string;kind:NotificationKind;title:string;detail:string;date?:string;amount?:number};
type NotificationGroup={id:string;title:string;items:NotificationEntry[]};
const money = (n: number) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(n);
const formatThousands = (value: string) => value ? new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 }).format(Number(value)) : '';
const amountText = (t: Tx) => (t.kind === 'income' ? '+' : '−') + money(t.amount);
const localDateKey = (date = new Date()) => `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
const today = localDateKey();
const initialTx: Tx[] = [
 {id:'t1',kind:'income',title:'Gaji bulanan',category:'Gaji',amount:12500000,wallet:'BCA · Papa Rio',actor:'Papa Rio',date:today},
 {id:'t2',kind:'expense',title:'Belanja kebutuhan rumah',category:'Belanja rumah',amount:485000,wallet:'Mandiri · Mamah Dela',actor:'Mamah Dela',date:today,merchant:'Shopee'},
 {id:'t3',kind:'expense',title:'Langganan Spotify',category:'Hiburan',amount:54990,wallet:'GoPay · Bersama',actor:'Papa Rio',date:today,merchant:'Spotify'},
 {id:'t4',kind:'income',title:'Pemasukan usaha',category:'Usaha',amount:2350000,wallet:'BCA · Papa Rio',actor:'Mamah Dela',date:today},
 {id:'t5',kind:'expense',title:'Makan bersama',category:'Makan & minum',amount:185000,wallet:'Tunai · Bersama',actor:'Papa Rio',date:today}
];
const initialGoals: Goal[] = [
 {id:'g1',name:'Rumah impian',target:250000000,saved:86500000,due:'2028-12-31',emoji:'🏡'},
 {id:'g2',name:'Liburan berdua',target:18000000,saved:11200000,due:'2027-06-01',emoji:'✈️'},
 {id:'g3',name:'Dana darurat',target:50000000,saved:17500000,due:'2027-12-31',emoji:'🛟'}
];
const initialWallets: WalletItem[] = [
 {id:'w1',name:'BCA',owner:'Papa Rio',balance:12500000,type:'Bank',brand:'bca'},
 {id:'w2',name:'Mandiri',owner:'Mamah Dela',balance:8000000,type:'Bank',brand:'bankmandiri'},
 {id:'w3',name:'GoPay',owner:'Bersama',balance:2350000,type:'E-Wallet',brand:'gojek'},
 {id:'w4',name:'Tunai',owner:'Bersama',balance:2000000,type:'Tunai'}
];
const brandSlugs: Record<string,string> = {
 BCA:'bca','Bank BCA':'bca',BNI:'bni','Bank BNI':'bni',BRI:'bri','Bank BRI':'bri',Jago:'jago','Bank Jago':'jago',Mandiri:'mandiri','Bank Mandiri':'mandiri','CIMB Niaga':'cimb-niaga',
 Superbank:'superbank',SeaBank:'seabank',ShopeePay:'shopee-pay',OVO:'ovo',GoPay:'gopay',DANA:'dana',
 Tokopedia:'tokopedia',Shopee:'shopee','TikTok Shop':'tiktok-shop',Blibli:'blibli',
 ChatGPT:'',Spotify:'spotify',Netflix:'netflix',Vidio:'vidio',
 Kredivo:'kredivo',Indodana:'indodana','Home Credit':'home-credit','Shopee PayLater':'','TikTok PayLater':'','BCA Finance':'bca-finance','BRI Finance':'bri-finance','Adira Finance':'adira-finance',Akulaku:'akulaku','GoPay Later':'gopaylater',
 'Belanja rumah':'','Makan & minum':'',Transportasi:'',Tagihan:'',Hiburan:'',Kesehatan:'',Pendidikan:'',Lainnya:'','Semua pengeluaran':'',
 'Belanja elektronik':'',Gaji:'',Usaha:'',Bonus:'',Hadiah:'',Cicilan:''
};
function Brand({name}:{name:string}) {
 const cleanName=name.split(' · ')[0].trim();
 const normalized=cleanName.toLowerCase().replace(/[^a-z0-9]/g,'');
 const providerId=brandSlugs[cleanName]||Object.entries(brandSlugs).find(([key])=>key.toLowerCase().replace(/[^a-z0-9]/g,'')===normalized)?.[1]||cleanName;
 const fallback=['Tunai','Uang tunai'].includes(cleanName)?'wallet':'text';
 return <BrandLogo providerId={providerId} size={32} fallback={fallback} label={cleanName}/>;
}
const loadMissionState=(memberIds:string[]):MissionState=>{
 try { const raw=localStorage.getItem('sola-missions-v1');const parsed=raw?JSON.parse(raw) as MissionState:emptyMissionState();return syncMissionCycles(parsed,memberIds); }
 catch { return syncMissionCycles(emptyMissionState(),memberIds); }
};
function App(){
 const [user,setUser]=useState('Papa Rio');
 const [page,setPage]=useState('Ringkasan');
 const [dark,setDark]=useState(false);
 const [mobileMenu,setMobileMenu]=useState(false);
 const [notificationOpen,setNotificationOpen]=useState(false);
 const [dismissedNotificationIds,setDismissedNotificationIds]=useState<string[]>(()=>{try{return JSON.parse(localStorage.getItem('sola-dismissed-notifications')||'[]')}catch{return []}});
 const [tx,setTx]=useState<Tx[]>(()=>JSON.parse(localStorage.getItem('sola-tx')||'null')||initialTx);
 const [goals,setGoals]=useState<Goal[]>(()=>JSON.parse(localStorage.getItem('sola-goals')||'null')||initialGoals);
 const [budgets,setBudgets]=useState<BudgetItem[]>(()=>JSON.parse(localStorage.getItem('sola-budgets')||'null')||[{id:'b1',name:'Anggaran Bulanan',category:'Semua pengeluaran',limit:10000000,period:'Bulanan'}]);
 const [installments,setInstallments]=useState<InstallmentItem[]>(()=>JSON.parse(localStorage.getItem('sola-installments')||'null')||[
  {id:'i1',provider:'Shopee PayLater',title:'Belanja elektronik',total:2700000,monthly:450000,term:6,paid:4,dueDate:'2026-12-20',wallet:'BCA · Papa Rio'},
  {id:'i2',provider:'Kredivo',title:'Kebutuhan rumah',total:4500000,monthly:750000,term:6,paid:3,dueDate:'2026-12-25',wallet:'Mandiri · Mamah Dela'}
 ]);
 const [wallets,setWallets]=useState<WalletItem[]>(()=>JSON.parse(localStorage.getItem('sola-wallets')||'null')||initialWallets);
 const [logs,setLogs]=useState<any[]>(()=>JSON.parse(localStorage.getItem('sola-logs')||'null')||[
  {id:'l1',type:'income',title:'menambahkan pemasukan Gaji bulanan',actor:'Papa Rio',time:'Hari ini, 08.15',amount:12500000},
  {id:'l2',type:'expense',title:'menambahkan pengeluaran Belanja kebutuhan rumah',actor:'Mamah Dela',time:'Hari ini, 09.42',amount:-485000},
  {id:'l3',type:'goal',title:'membuat tujuan tabungan Rumah impian',actor:'Papa Rio',time:'Kemarin, 20.10'}
 ]);
 const [modal,setModal]=useState<''|'income'|'expense'|'goal'|'wallet'|'installment'|'budget'|'contribution'>('');
 const [contributionGoalId,setContributionGoalId]=useState('');
 const [query,setQuery]=useState('');
 const [filter,setFilter]=useState('Semua');
 const [profile,setProfile]=useState<Record<string,string>>(()=>JSON.parse(localStorage.getItem('sola-profile')||'{}'));
 const [displayNames,setDisplayNames]=useState({husband:'Papa Rio',wife:'Mamah Dela'});
 const householdMembers=[{id:'husband',name:displayNames.husband},{id:'wife',name:displayNames.wife}];
 const activeMemberId=user===displayNames.wife?'wife':'husband';
 const [missionState,setMissionState]=useState<MissionState>(()=>loadMissionState(['husband','wife']));
  const [categories,setCategories]=useState<Record<string,string[]>>(()=>JSON.parse(localStorage.getItem('sola-categories')||'null')||{income:['Gaji','Usaha','Bonus','Hadiah','Lainnya'],expense:['Belanja rumah','Makan & minum','Transportasi','Tagihan','Hiburan','Kesehatan','Pendidikan','Cicilan','Tabungan','Lainnya'],installment:['Kendaraan','Elektronik','Perabot rumah','Pendidikan','Lainnya']});
  const [newCategory,setNewCategory]=useState({type:'expense',name:''});
 const [form,setForm]=useState({title:'',amount:'',category:'Belanja rumah',wallet:'BCA · Papa Rio',owner:'Bersama',target:'',due:'',provider:'Shopee PayLater',term:'6',limit:'',period:'Bulanan',merchant:'',customMerchant:'',customProvider:'',platform:'BCA',customPlatform:'',accountNumber:''});
 const [goalImage,setGoalImage]=useState('');
 const [toast,setToast]=useState('');
 const [month,setMonth]=useState('Desember 2026');
 const photoRef=useRef<HTMLInputElement>(null);
 useEffect(()=>{localStorage.setItem('sola-tx',JSON.stringify(tx));},[tx]);
 useEffect(()=>{localStorage.setItem('sola-goals',JSON.stringify(goals));},[goals]);
 useEffect(()=>{localStorage.setItem('sola-budgets',JSON.stringify(budgets));},[budgets]);
 useEffect(()=>{localStorage.setItem('sola-installments',JSON.stringify(installments));},[installments]);
 useEffect(()=>{localStorage.setItem('sola-wallets',JSON.stringify(wallets));},[wallets]);
 useEffect(()=>{localStorage.setItem('sola-logs',JSON.stringify(logs));},[logs]);
 useEffect(()=>{localStorage.setItem('sola-dismissed-notifications',JSON.stringify(dismissedNotificationIds));},[dismissedNotificationIds]);
  useEffect(()=>{localStorage.setItem('sola-categories',JSON.stringify(categories));},[categories]);
  useEffect(()=>{localStorage.setItem('sola-profile',JSON.stringify(profile));},[profile]);
 useEffect(()=>{localStorage.setItem('sola-missions-v1',JSON.stringify(missionState));},[missionState]);
 useEffect(()=>{const refresh=()=>setMissionState(previous=>{const next=syncMissionCycles(previous,['husband','wife']);const changed=next.assignments.length!==previous.assignments.length||next.assignments.some((a,i)=>a.id!==previous.assignments[i]?.id||a.status!==previous.assignments[i]?.status);return changed?next:previous;});const timer=window.setInterval(refresh,60000);return()=>window.clearInterval(timer);},[]);
 const now=new Date();
 const currentMonthTx=tx.filter(t=>{const d=new Date(`${t.date}T00:00:00`);return d.getMonth()===now.getMonth()&&d.getFullYear()===now.getFullYear()});
 const income=currentMonthTx.filter(t=>t.kind==='income').reduce((s,t)=>s+t.amount,0);
 const expense=currentMonthTx.filter(t=>t.kind==='expense').reduce((s,t)=>s+t.amount,0);
 const saved=goals.reduce((s,g)=>s+g.saved,0);
 const balance=wallets.reduce((s,w)=>s+w.balance,0);
 const mainBudget=budgets.find(b=>b.category==='Semua pengeluaran')||budgets[0];
 const budgetSpent=mainBudget?currentMonthTx.filter(t=>t.kind==='expense'&&(mainBudget.category==='Semua pengeluaran'||t.category===mainBudget.category)).reduce((sum,t)=>sum+t.amount,0):0;
 const familyLevel=calculateLevel(missionState.xpLedger);
 const familyStreak=calculateMissionStreak(missionState.xpLedger);
 const weeklyMissionAssignments=missionState.assignments.filter(a=>{const m=allMissions(missionState).find(x=>x.id===a.missionId);return m?.period==='weekly'&&m.scope==='shared'&&a.status!=='expired'&&a.status!=='cancelled'}).slice(0,3);
 const missionCatalog=allMissions(missionState);
 const notificationDateEnd=(()=>{const d=new Date(`${today}T00:00:00`);d.setDate(d.getDate()+7);return localDateKey(d)})();
 const notificationLogItems:NotificationEntry[]=logs.slice(0,6).map((log,index)=>{const title=String(log.title||'Aktivitas keluarga');const missionActivity=/\b(misi|xp|badge|level)\b/i.test(title);const kind:NotificationKind=log.type==='income'?'income':log.type==='expense'?'expense':log.type==='installment'?'bill':missionActivity?'mission':'activity';return {id:String(log.id||`log-${index}`),kind,title,detail:[log.actor,log.time].filter(Boolean).join(' · ')||'Aktivitas keluarga',amount:typeof log.amount==='number'?Math.abs(log.amount):undefined};});
 const assignedMissionItems:NotificationEntry[]=missionState.assignments.filter(a=>['available','in_progress'].includes(a.status)&&missionCatalog.find(m=>m.id===a.missionId)?.scope==='shared').sort((a,b)=>b.createdAt.localeCompare(a.createdAt)).slice(0,3).map(a=>{const mission=missionCatalog.find(m=>m.id===a.missionId)!;return {id:`assigned-${a.id}`,kind:'mission',title:'Misi bersama ditugaskan',detail:mission.title,date:a.createdAt.slice(0,10)}});
 const missionReminderItems:NotificationEntry[]=missionState.assignments.filter(a=>['available','in_progress'].includes(a.status)&&a.expiresAt&&a.expiresAt.slice(0,10)<=notificationDateEnd&&(missionCatalog.find(m=>m.id===a.missionId)?.scope==='shared'||a.assignedMemberId===activeMemberId)).map(a=>{const mission=missionCatalog.find(m=>m.id===a.missionId)!;return {id:`mission-reminder-${a.id}`,kind:'mission',title:'Pengingat misi',detail:mission.title,date:a.expiresAt!.slice(0,10)}});
 const installmentReminderItems:NotificationEntry[]=installments.filter(it=>it.paid<it.term&&it.dueDate<=notificationDateEnd).map(it=>{const dayDelta=Math.round((new Date(`${it.dueDate}T00:00:00`).getTime()-new Date(`${today}T00:00:00`).getTime())/86400000);const timing=dayDelta<0?`Terlambat ${Math.abs(dayDelta)} hari`:dayDelta===0?'Jatuh tempo hari ini':`Jatuh tempo ${dayDelta} hari lagi`;return {id:`due-${it.id}`,kind:'bill',title:`Tenggat jatuh tempo · ${it.provider}`,detail:`${it.title} · ${timing}`,date:it.dueDate,amount:it.monthly}});
 const notificationGroups:NotificationGroup[]=[{id:'activity',title:'Aktivitas terbaru',items:notificationLogItems},{id:'missions',title:'Misi bersama',items:assignedMissionItems},{id:'reminders',title:'Pengingat',items:[...installmentReminderItems,...missionReminderItems].sort((a,b)=>(a.date||'').localeCompare(b.date||''))}].map(group=>({...group,items:group.items.filter(item=>!dismissedNotificationIds.includes(item.id))})).filter(group=>group.items.length>0);
 const notificationCount=notificationGroups.reduce((sum,group)=>sum+group.items.length,0);
 const addLog=(type:string,title:string,amount?:number)=>setLogs(v=>[{id:crypto.randomUUID(),type,title,actor:user,time:'Baru saja',amount},...v]);
 const payInstallment=(item:InstallmentItem)=>{
  const keys:string[]=JSON.parse(localStorage.getItem('sola-installment-payment-keys')||'[]');
  const batch=buildInstallmentPaymentBatch({item,installments,transactions:tx,wallets,paymentKeys:keys,actor:user,date:today});if(!batch)return;
  const log={id:`log-${batch.payment.id}`,type:'installment',title:`membayar cicilan ${item.title}`,actor:user,time:'Baru saja',amount:-item.monthly};
  localStorage.setItem('sola-installment-payment-keys',JSON.stringify(batch.paymentKeys));
  localStorage.setItem('sola-installments',JSON.stringify(batch.installments));localStorage.setItem('sola-tx',JSON.stringify(batch.transactions));localStorage.setItem('sola-wallets',JSON.stringify(batch.wallets));localStorage.setItem('sola-logs',JSON.stringify([log,...logs]));
  setInstallments(batch.installments);setTx(batch.transactions);setWallets(batch.wallets);setLogs([log,...logs]);notify('Pembayaran cicilan dan pengeluaran berhasil dicatat.');
 };
 const saveMissionChange=(next:MissionState,activity:string)=>{localStorage.setItem('sola-missions-v1',JSON.stringify(next));setMissionState(next);addLog('goal',activity);};
 const createMission=(mission:MissionTemplate)=>{const next=syncMissionCycles({...missionState,customMissions:[...(missionState.customMissions||[]),mission]},['husband','wife']);localStorage.setItem('sola-missions-v1',JSON.stringify(next));setMissionState(next);addLog('goal',`membuat misi ${mission.title}`);};
 const claimMissionReward=(assignmentId:string)=>{
  const current=loadMissionState(['husband','wife']);
  const before=calculateLevel(current.xpLedger);
  const result=claimMissionXp(current,assignmentId,activeMemberId);
  if(!result.claimed)return;
  localStorage.setItem('sola-missions-v1',JSON.stringify(result.state));setMissionState(result.state);
  const award=result.state.xpLedger.find(entry=>entry.assignmentId===assignmentId);
  if(award)addLog('goal',`mengklaim ${award.xp} XP dari misi ${award.missionTitle}`,award.xp);
  result.gainedBadges.forEach(badge=>addLog('goal',`mendapat badge ${badge}`));
  const after=calculateLevel(result.state.xpLedger);if(after.level>before.level)addLog('goal',`naik ke level ${after.level} · ${after.name}`);
 };
 const notify=(s:string)=>{setToast(s);setTimeout(()=>setToast(''),2600)};
 const go=(p:string)=>{setPage(p);setMobileMenu(false);};
 const open=(m:typeof modal)=>{setForm({title:'',amount:'',category:'Belanja rumah',wallet:wallets[0]?`${wallets[0].name} · ${wallets[0].owner}`:'',owner:'Bersama',target:'',due:'',provider:'Shopee PayLater',term:'6',limit:'',period:'Bulanan',merchant:'',customMerchant:'',customProvider:'',platform:'BCA',customPlatform:'',accountNumber:''});setGoalImage('');setModal(m);};
 const openContribution=(goalId:string)=>{open('contribution');setContributionGoalId(goalId);};
 const save=()=>{
  const amount=Number(form.amount);
  if(modal==='contribution'){
   const goal=goals.find(g=>g.id===contributionGoalId);const source=wallets.find(w=>`${w.name} · ${w.owner}`===form.wallet);
   if(!goal||!source||amount<=0){notify('Pilih kantong dan isi jumlah setoran dengan benar.');return;}
   if(source.balance<amount){notify('Saldo kantong tidak mencukupi untuk menabung.');return;}
   setGoals(v=>v.map(g=>g.id===goal.id?{...g,saved:g.saved+amount}:g));setWallets(v=>v.map(w=>w.id===source.id?{...w,balance:w.balance-amount}:w));
   const transfer:Tx={id:crypto.randomUUID(),kind:'transfer',title:`Setoran tabungan ${goal.name}`,category:'Tabungan',amount,wallet:`${source.name} · ${source.owner}`,actor:user,date:today};setTx(v=>[transfer,...v]);addLog('goal',`menambah tabungan ${goal.name} dari ${source.name}`,-amount);setModal('');notify('Setoran tercatat sebagai pemindahan dana.');return;
  }
  if(modal==='goal'){
   if(!form.title.trim()||!Number(form.target)){notify('Lengkapi nama dan target tabungan.');return;}
   const g:Goal={id:crypto.randomUUID(),name:form.title,target:Number(form.target),saved:0,due:form.due,emoji:'✨',image:goalImage};
   setGoals(v=>[g,...v]);addLog('goal',`membuat tujuan tabungan ${g.name}`);setModal('');notify('Tujuan tabungan berhasil dibuat.');return;
  }
  if(modal==='wallet'){
   const platform=form.platform==='Lainnya'?(form.customPlatform||'Platform lainnya'):form.platform;
   if(!form.title.trim()||!platform.trim()){notify('Lengkapi platform dan nama kantong uang.');return;}
   const bankNames=['BCA','BNI','BRI','Jago','Mandiri','CIMB Niaga','Superbank','SeaBank'];
   const ewalletNames=['ShopeePay','OVO','GoPay','DANA'];
   const type=bankNames.includes(platform)?'Bank':ewalletNames.includes(platform)?'E-Wallet':platform==='Tunai'?'Tunai':'Lainnya';
   const slug=brandSlugs[platform];
   const w:WalletItem={id:crypto.randomUUID(),name:form.title,owner:form.owner,balance:amount||0,type,platform,accountNumber:form.accountNumber.trim(),brand:slug};
   setWallets(v=>[...v,w]);addLog('wallet',`menambahkan kantong uang ${w.name}`);setModal('');notify('Kantong uang berhasil ditambahkan.');return;
  }
  if(modal==='budget'){
   const limit=Number(form.limit||form.amount);
   if(!form.title.trim()||limit<=0){notify('Isi nama dan batas anggaran dengan benar.');return;}
   const b:BudgetItem={id:crypto.randomUUID(),name:form.title,category:form.category,limit,period:form.period};
   setBudgets(v=>[b,...v]);addLog('settings',`membuat anggaran ${b.name}`);setModal('');notify('Anggaran berhasil dibuat.');return;
  }
  if(modal==='installment'){
   const total=Number(form.amount), term=Math.min(60,Math.max(1,Number(form.term)));
   if(!form.title.trim()||total<=0||!form.due){notify('Lengkapi nama, total cicilan, dan tanggal jatuh tempo.');return;}
   const it:InstallmentItem={id:crypto.randomUUID(),provider:form.provider==='Lainnya'?(form.customProvider||'Penyedia lain'):form.provider,title:form.title,total,monthly:Math.ceil(total/term),term,paid:0,dueDate:form.due,wallet:form.wallet,category:form.category};
   setInstallments(v=>[it,...v]);addLog('installment',`menambahkan cicilan ${it.title}`);setModal('');notify('Cicilan berhasil ditambahkan.');return;
  }
  if(!form.title.trim()||amount<=0){notify('Isi nama dan jumlah dengan benar.');return;}
  const kind=modal as Kind; const item:Tx={id:crypto.randomUUID(),kind,title:form.title,category:form.category,amount,wallet:form.wallet,actor:user,date:today,merchant:(form.merchant==='Lainnya'?form.customMerchant:form.merchant)||undefined};
  setTx(v=>[item,...v]);
  setWallets(v=>v.map(w=>`${w.name} · ${w.owner}`===form.wallet?{...w,balance:w.balance+(kind==='income'?amount:-amount)}:w));
  addLog(kind,`menambahkan ${kind==='income'?'pemasukan':'pengeluaran'} ${form.title}`,kind==='income'?amount:-amount);
  setModal('');notify('Transaksi berhasil disimpan.');
 };
 const filtered=useMemo(()=>tx.filter(t=>(filter==='Semua'||(filter==='Pemasukan'?t.kind==='income':t.kind==='expense'))&&(`${t.title} ${t.category} ${t.wallet} ${t.actor}`.toLowerCase().includes(query.toLowerCase()))),[tx,filter,query]);
 const navItems=[['Ringkasan',LayoutDashboard],['Transaksi',ArrowLeftRight],['Kantong Uang',Wallet],['Anggaran',Target],['Cicilan',CreditCard],['Tabungan Impian',PiggyBank],['Laporan',BarChart3],['Riwayat Aktivitas',History],['Pencapaian',Award],['Misi & Quest',Trophy]];
 const chartData=Object.values(currentMonthTx.reduce((days,t)=>{const day=String(Number(t.date.slice(-2)));const row=days[day]||{day,income:0,expense:0};if(t.kind==='income')row.income+=t.amount;if(t.kind==='expense')row.expense+=t.amount;days[day]=row;return days},{} as Record<string,{day:string;income:number;expense:number}>)).sort((a,b)=>Number(a.day)-Number(b.day));
 const txIcon=(t:Tx)=>t.kind==='income'?<ArrowDownRight/>:<ArrowUpRight/>;
 return <div className={`app ${dark?'dark':''}`}>
  <aside className={`sidebar ${mobileMenu?'show':''}`}>
   <div className="brand-head"><div className="logo-mark">S</div><div><div className="logo-word">SOLA<span>.</span></div><small>KEUANGAN BERSAMA</small></div><button className="icon-btn close-side" onClick={()=>setMobileMenu(false)}><X size={18}/></button></div>
   <div className="household"><div className="couple-avatars"><img src="/assets/characters/papa-rio-avatar.png"/><img src="/assets/characters/mamah-dela-avatar.png"/></div><div><b>Rio & Dela</b><small>Ruang keuangan keluarga</small></div><ChevronDown size={15}/></div>
   <div className="nav-label">MENU UTAMA</div>
   <nav>{navItems.map(([label,Icon]:any)=>{const route=label==='Tabungan Impian'?'Tabungan':label;return <button key={label} className={`nav-item ${page===route?'active':''}`} onClick={()=>go(route)}><Icon size={18}/><span>{label}</span>{label==='Riwayat Aktivitas'&&<i>•</i>}</button>})}</nav>
   <div className="sidebar-bottom"><div className="help-card"><img className="sidebar-couple-art" src="/assets/characters/rio-dela-pair/frames/01-idle-calm.png" alt="Papa Rio dan Mamah Dela"/><div className="help-icon"><Heart size={17}/></div><b>Yuk, capai impian kita bareng-bareng!</b><p>Langkah kecil hari ini, impian besar esok hari. 💙</p></div><button className={`nav-item ${page==='Pengaturan'?'active':''}`} onClick={()=>go('Pengaturan')}><Settings size={18}/>Pengaturan</button></div>
  </aside>
  {mobileMenu&&<div className="scrim" onClick={()=>setMobileMenu(false)} />}
  <main className="main">
   <header className="topbar"><button className="icon-btn menu-btn" onClick={()=>setMobileMenu(true)}><Menu/></button><div className="topbar-leading">{page==='Ringkasan'?<div className="dashboard-welcome"><b>Selamat datang, {user.split(' ')[0]}!</b><small>{now.toLocaleDateString('id-ID',{weekday:'long',day:'numeric',month:'long',year:'numeric'})}</small></div>:<div className="breadcrumb">Ruang keluarga <span>/</span> <b>{page}</b></div>}<span className="local-mode-badge">Mode demo lokal</span></div><div className="top-actions"><button className="icon-btn theme-btn" title="Ganti tema" onClick={()=>setDark(!dark)}>{dark?<Sun size={19}/>:<Moon size={19}/>}</button><div className="notification-wrap"><button className="icon-btn notification" aria-label={`Notifikasi${notificationCount?`, ${notificationCount} informasi`:''}`} aria-expanded={notificationOpen} aria-controls="notification-panel" onClick={()=>setNotificationOpen(value=>!value)}><Bell size={19}/>{notificationCount>0&&<i/>}</button>{notificationOpen&&<NotificationPanel groups={notificationGroups} onDismiss={id=>setDismissedNotificationIds(previous=>previous.includes(id)?previous:[...previous,id])} onClose={()=>setNotificationOpen(false)} onOpenHistory={()=>{setNotificationOpen(false);go('Riwayat Aktivitas')}}/>}</div><button className="user-switch" onClick={()=>setUser(user==='Papa Rio'?'Mamah Dela':'Papa Rio')} title="Ganti anggota demo"><span className="avatar">{profile[user]?<img src={profile[user]}/>:<img src={user==='Papa Rio'?'/assets/characters/papa-rio-avatar.png':'/assets/characters/mamah-dela-avatar.png'}/>}</span><span className="user-name"><b>{user}</b><small>Anggota keluarga</small></span><ChevronDown size={15}/></button></div></header>
   <div className="content">
    {page==='Ringkasan'&&<>
     <div className="page-heading"><div><div className="eyebrow">RINGKASAN KEUANGAN</div><h1>Keuangan keluarga</h1><p>Ini ringkasan keuangan keluarga hari ini.</p></div><button className="btn-primary" onClick={()=>open('expense')}><Plus size={17}/> Tambah transaksi</button></div>
     <div className="dashboard-layout"><div className="dashboard-primary">
     <section className="balance-card"><div className="balance-copy"><span className="overline">TOTAL UANG KELUARGA</span><h2>{money(balance)}</h2><div className="balance-foot"><span className="live-dot"/>Data keuangan bersama <span className="separator"/>2 anggota keluarga</div></div><div className="balance-illustration couple-hero"><div className="hero-cloud hero-cloud-one"/><div className="hero-cloud hero-cloud-two"/><img src="/assets/characters/rio-dela-pair/frames/01-idle-calm.png" alt="Papa Rio dan Mamah Dela"/><div className="orbit orbit-one"/><div className="orbit orbit-two"/><div className="float-chip chip-one"><Wallet size={16}/></div><div className="float-chip chip-two"><Heart size={16}/></div><div className="float-chip chip-three"><Sparkles size={17}/></div></div></section>
     <CalendarView transactions={tx} installments={installments}/>
     <section className="adventure-section">
      <div className="adventure-heading"><div><span className="section-kicker">SOLA ADVENTURE</span><h2>Perjalanan finansial kita <Sparkles size={18}/></h2><p>Setiap langkah kecil membawa kalian lebih dekat ke tujuan.</p></div><span className="adventure-level"><Sparkles size={14}/> {goals.length} impian aktif</span></div>
      <div className="adventure-groups">
       <AdventureLane title="Anggaran" subtitle="Jaga pengeluaran tetap sehat" accent="blue" items={budgets.map(b=>{const spent=tx.filter(t=>t.kind==='expense'&&new Date(t.date).getMonth()===new Date().getMonth()&&new Date(t.date).getFullYear()===new Date().getFullYear()&&(b.category==='Semua pengeluaran'||t.category===b.category)).reduce((n,t)=>n+t.amount,0);const pct=b.limit?Math.min(150,Math.round(spent/b.limit*100)):0;return {id:b.id,title:b.name,progress:Math.min(100,pct),value:`${pct}%`,detail:`${money(spent)} dari ${money(b.limit)}`,remaining:money(Math.max(0,b.limit-spent))+' tersisa',label:'Sudah digunakan',mood:pct>=100?'angry':pct>=80?'worried':'happy',expression:pct>=100?'angry':pct>=80?'worried':'happy',message:pct>=100?'Anggaran sudah lewat. Kita atur ulang, ya!':pct>=80?'Anggaran mulai menipis. Kita rem dulu, yuk!':'Kita masih aman. Yuk, pertahankan!',onClick:()=>go('Anggaran')}})} />
       <AdventureLane title="Tabungan" subtitle="Wujudkan impian bersama" accent="mint" items={goals.map(g=>{const pct=g.target?Math.min(100,Math.round(g.saved/g.target*100)):0;return {id:g.id,title:g.name,progress:pct,value:`${pct}%`,detail:`${money(g.saved)} dari ${money(g.target)}`,remaining:g.due?`Target ${new Date(g.due).toLocaleDateString('id-ID',{month:'short',year:'numeric'})}`:'Impian bersama',label:'Target terkumpul',mood:pct>=85?'happy':pct<20?'worried':'walking',expression:pct>=85?'celebrate':pct<20?'worried':'happy',message:pct>=85?'Sedikit lagi! Kita hampir sampai!':pct<20?'Yuk mulai sisihkan sedikit demi sedikit.':'Kita makin dekat dengan impian ini!',onClick:()=>go('Tabungan')}})} />
       <AdventureLane title="Cicilan" subtitle="Satu per satu menuju lunas" accent="amber" items={installments.map(it=>{const pct=it.term?Math.round(it.paid/it.term*100):0;return {id:it.id,title:it.title,progress:pct,value:`${pct}%`,detail:`${it.paid} dari ${it.term} pembayaran`,amountDetail:`${money(it.monthly)} per pembayaran`,remaining:it.term-it.paid?`${it.term-it.paid} pembayaran tersisa`:'Sudah lunas',label:'Sudah dibayar',mood:pct>=80?'happy':pct<30?'worried':'walking',expression:pct>=100?'celebrate':pct>=80?'happy':pct<30?'worried':'happy',message:pct>=100?'Hore! Cicilan kita lunas!':pct>=80?'Tinggal sedikit lagi. Semangat!':'Kita selesaikan satu per satu, ya.',onClick:()=>go('Cicilan')}})} />
      </div>
     </section>
     <section className="dashboard-grid">
      <div className="panel chart-panel"><div className="panel-head"><div><h3>Arus uang keluarga</h3><p>Pemasukan dan pengeluaran bulan ini</p></div><span className="owner-pill">{now.toLocaleDateString('id-ID',{month:'long',year:'numeric'})}</span></div><div className="chart-legend"><span><i className="legend-blue"/>Pemasukan</span><span><i className="legend-light"/>Pengeluaran</span></div>{chartData.length?<div className="chart-wrap"><ResponsiveContainer width="100%" height="100%"><AreaChart data={chartData}><defs><linearGradient id="incomeFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#2A5CE6" stopOpacity={.2}/><stop offset="100%" stopColor="#2A5CE6" stopOpacity={0}/></linearGradient><linearGradient id="expenseFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#8EAAF0" stopOpacity={.24}/><stop offset="100%" stopColor="#8EAAF0" stopOpacity={0}/></linearGradient></defs><CartesianGrid strokeDasharray="3 4" vertical={false} stroke="var(--line)"/><XAxis dataKey="day" axisLine={false} tickLine={false} tick={{fill:'var(--muted)',fontSize:11}}/><Tooltip formatter={(v:number)=>money(v)}/><Area type="monotone" dataKey="income" name="Pemasukan" stroke="#2A5CE6" strokeWidth={2.5} fill="url(#incomeFill)"/><Area type="monotone" dataKey="expense" name="Pengeluaran" stroke="#8EAAF0" strokeWidth={2.5} fill="url(#expenseFill)"/></AreaChart></ResponsiveContainer></div>:<div className="chart-empty">Belum ada transaksi pada bulan ini.</div>}<div className="chart-caption">Berdasarkan transaksi yang tercatat</div></div>
      <div className="panel budget-panel"><div className="panel-head"><div><h3>{mainBudget?.name||'Anggaran bulan ini'}</h3><p>{mainBudget?.category||'Belum ada anggaran aktif'}</p></div><button className="more-btn" aria-label="Lihat anggaran" onClick={()=>go('Anggaran')}><MoreHorizontal/></button></div><div className="budget-ring" style={{background:`conic-gradient(#2a5ce6 0 ${Math.max(0,Math.min(100,mainBudget?budgetSpent/mainBudget.limit*100:0))}%,#eaf0ff 0 100%)`}}><div className="ring-inner"><b>{mainBudget?`${Math.round(budgetSpent/mainBudget.limit*100)}%`:'—'}</b><small>terpakai</small></div></div><div className="budget-numbers"><div><span>Sudah digunakan</span><b>{money(budgetSpent)}</b></div><div><span>Batas anggaran</span><b>{money(mainBudget?.limit||0)}</b></div></div><button className="text-link" onClick={()=>go('Anggaran')}>Lihat anggaran <ArrowUpRight size={15}/></button></div>
     </section>
     <section className="lower-grid dashboard-lower">
      <div className="panel recent-panel"><div className="panel-head"><div><span className="section-kicker">CATATAN TERBARU</span><h3>Uang bergerak ke mana?</h3><p>Aktivitas keuangan keluarga</p></div><button className="text-link" onClick={()=>go('Transaksi')}>Semua transaksi <ArrowUpRight size={15}/></button></div><div className="transaction-list">{tx.slice(0,4).map(t=><TransactionRow key={t.id} t={t}/>)}</div></div>
      <div className="panel goals-panel"><div className="panel-head"><div><span className="section-kicker">LANGKAH KECIL</span><h3>Impian bersama</h3><p>Yang sedang kalian perjuangkan</p></div><button className="icon-btn subtle-icon" onClick={()=>go('Tabungan')}><ArrowUpRight size={16}/></button></div>{goals.slice(0,2).map(g=><GoalMini key={g.id} goal={g}/>)}</div>
     </section>
     </div><aside className="dashboard-aside">
      <section className="panel family-adventure-card"><div className="family-adventure-top"><span className="family-trophy"><Sparkles size={20}/></span><span className="owner-pill">Level {familyLevel.level}</span></div><img src="/assets/characters/rio-dela-pair/frames/05-celebrate-cheer.png" alt="Papa Rio dan Mamah Dela merayakan kemajuan"/><h3>{familyLevel.name}</h3><p>{familyLevel.xp} XP keluarga{familyLevel.nextXp===null?' · Puncak perjalanan':` · ${familyLevel.nextXp-familyLevel.xp} XP menuju level berikutnya`}</p><div className="quest-progress"><span style={{width:`${familyLevel.progress}%`}}/></div><div className="family-savings"><span>{familyStreak?`${familyStreak} hari beruntun`:'Mulai jejak konsistensi'} · Tabungan</span><b>{money(saved)}</b></div><button className="text-link" onClick={()=>go('Misi & Quest')}>Lihat misi <ArrowUpRight size={14}/></button></section>
      <section className="panel quest-panel"><div className="panel-head"><div><span className="section-kicker">LANGKAH KECIL</span><h3>Misi minggu ini</h3></div><span className="quest-count">{weeklyMissionAssignments.filter(a=>a.status==='claimed').length}/{weeklyMissionAssignments.length}</span></div><p>Misi bersama · XP diklaim setelah syarat selesai.</p>{weeklyMissionAssignments.slice(0,2).map(a=>{const mission=allMissions(missionState).find(m=>m.id===a.missionId);if(!mission)return null;const done=a.status==='claimed';return <div className={`quest-row ${done?'done':''}`} key={a.id}><span>{done?<Check size={14}/>:<Heart size={14}/>}</span><div><b>{mission.title}</b><small>{mission.rewardXp} XP · {a.status==='claimed'?'XP diklaim':a.status==='completed'?'Siap diklaim':'Misi aktif'}</small></div><i>{done?'Selesai':'Lihat'}</i></div>})}<div className="quest-progress"><span style={{width:`${weeklyMissionAssignments.length?Math.round(weeklyMissionAssignments.filter(a=>a.status==='claimed').length/weeklyMissionAssignments.length*100):0}%`}}/></div><button className="text-link quest-open-link" onClick={()=>go('Misi & Quest')}>Buka Misi & Quest <ArrowUpRight size={14}/></button></section>
      <section className="panel latest-activity-panel"><div className="panel-head"><div><span className="section-kicker">JEJAK KELUARGA</span><h3>Aktivitas terbaru</h3></div><button className="text-link" onClick={()=>go('Riwayat Aktivitas')}>Semua <ArrowUpRight size={14}/></button></div>{logs.slice(0,3).map(l=><div className="mini-activity" key={l.id}><span className={`activity-icon ${l.type}`}>{l.type==='income'?<TrendingUp size={15}/>:l.type==='expense'?<TrendingDown size={15}/>:<Heart size={15}/>}</span><div><b>{l.actor}</b><small>{l.title}</small></div></div>)}</section>
     </aside></div>
    </>}
    {page==='Transaksi'&&<><PageTitle title="Transaksi" desc="Catat dan cari semua uang masuk dan keluar." action={<button className="btn-primary" onClick={()=>open('expense')}><Plus size={17}/> Tambah transaksi</button>}/><div className="quick-actions"><button onClick={()=>open('income')}><span className="quick-icon income"><TrendingUp/></span><b>Tambah pemasukan</b><small>Catat uang yang diterima</small></button><button onClick={()=>open('expense')}><span className="quick-icon expense"><TrendingDown/></span><b>Tambah pengeluaran</b><small>Catat uang yang digunakan</small></button></div><div className="panel"><div className="filter-row"><div className="searchbox"><Search size={17}/><input placeholder="Cari transaksi, kategori, kantong..." value={query} onChange={e=>setQuery(e.target.value)}/></div><div className="segmented">{['Semua','Pemasukan','Pengeluaran'].map(x=><button className={filter===x?'chosen':''} onClick={()=>setFilter(x)}>{x}</button>)}</div></div><div className="transaction-list">{filtered.map(t=><TransactionRow key={t.id} t={t}/>)}</div></div></>}
    {page==='Kantong Uang'&&<><PageTitle title="Kantong Uang" desc="Satukan semua rekening, e-wallet, dan uang tunai keluarga." action={<button className="btn-primary" onClick={()=>open('wallet')}><Plus size={17}/> Tambah kantong</button>}/><div className="metric-grid"><Metric title="Total uang" value={money(balance)} icon={<Wallet/>} tone="blue"/><Metric title="Kantong aktif" value={`${wallets.length} kantong`} icon={<Landmark/>} tone="lavender"/></div><div className="wallet-grid">{wallets.map((w,index)=><article className={`wallet-card physical-wallet-card card-tone-${index%4}`} key={w.id}><div className="physical-card-top"><span className="physical-card-type">{w.type} · {w.owner}</span><Brand name={w.platform||w.name}/></div><span className="physical-card-chip" aria-hidden="true"/>{w.accountNumber&&<div className="physical-card-number">•••• &nbsp;•••• &nbsp;•••• &nbsp;{w.accountNumber.slice(-4)}</div>}<div className="physical-card-bottom"><div><small>{w.name}</small><b>{money(w.balance)}</b></div><span className="physical-card-wave" aria-hidden="true">)))</span></div><button className="physical-card-menu" aria-label={`Pengaturan kantong ${w.name}`} onClick={()=>notify('Pengaturan kantong tersedia pada tahap berikutnya.')}><MoreHorizontal size={18}/></button></article>)}</div></>}
    {page==='Anggaran'&&<><PageTitle title="Anggaran" desc="Atur batas pengeluaran. Ringkasan Adventure mengambil data dari sini." action={<button className="btn-primary" onClick={()=>open('budget')}><Plus size={17}/> Buat anggaran</button>}/><div className="wallet-grid">{budgets.map(b=>{const spent=tx.filter(t=>t.kind==='expense'&&new Date(t.date).getMonth()===new Date().getMonth()&&new Date(t.date).getFullYear()===new Date().getFullYear()&&(b.category==='Semua pengeluaran'||t.category===b.category)).reduce((n,t)=>n+t.amount,0);const pct=Math.round(spent/b.limit*100);return <div className="panel budget-detail" key={b.id}><div className="wallet-top"><Brand name={b.category}/><span className="owner-pill">{b.period}</span></div><h3>{b.name}</h3><div className="big-progress"><span style={{width:`${Math.min(100,pct)}%`}}/></div><div className="budget-numbers"><div><span>Terpakai</span><b>{money(spent)}</b></div><div><span>Batas</span><b>{money(b.limit)}</b></div></div><small className="subtext">{Math.max(0,100-pct)}% anggaran tersisa</small></div>})}</div></>}
    {page==='Cicilan'&&<><PageTitle title="Cicilan" desc="Pantau sisa tenor, tagihan, dan tanggal pembayaran." action={<button className="btn-primary" onClick={()=>open('installment')}><Plus size={17}/> Tambah cicilan</button>}/><div className="installment-grid">{installments.map(it=><div className="panel installment" key={it.id}><div className="wallet-top"><Brand name={it.provider}/><span className="status-warn">{it.paid>=it.term?'Lunas':`${it.term-it.paid} bulan tersisa`}</span></div><h3>{it.title}</h3><b className="installment-amount">{money(it.monthly)}<small>/bulan</small></b><p>{it.provider} · {it.paid} dari {it.term} pembayaran · Jatuh tempo {new Date(it.dueDate).toLocaleDateString('id-ID',{day:'numeric',month:'long',year:'numeric'})}</p><div className="progress-track"><i style={{width:`${Math.min(100,it.paid/it.term*100)}%`}}/></div><button className="btn-outline" disabled={it.paid>=it.term} onClick={()=>payInstallment(it)}>Tandai sudah dibayar</button></div>)}</div></>}
    {page==='Tabungan'&&<><PageTitle title="Tabungan Impian" desc="Sedikit demi sedikit, impian kalian jadi nyata." action={<button className="btn-primary" onClick={()=>open('goal')}><Plus size={17}/> Buat tujuan</button>}/><div className="savings-banner"><div><span className="overline">TOTAL TABUNGAN BERSAMA</span><h2>{money(saved)}</h2><p>Setiap langkah kecil membawa kalian lebih dekat ke impian.</p></div><div className="savings-emoji">🌱</div></div><div className="goal-grid">{goals.map(g=><div className="goal-card">{g.image?<img className="goal-photo" src={g.image}/>:<div className="goal-art">{g.emoji}</div>}<div className="goal-content"><div className="goal-name"><h3>{g.name}</h3><span>{Math.round(g.saved/g.target*100)}%</span></div><div className="progress-track"><i style={{width:`${Math.min(100,g.saved/g.target*100)}%`}}/></div><div className="goal-money"><b>{money(g.saved)}</b><span>dari {money(g.target)}</span></div><div className="goal-actions"><button className="btn-outline" onClick={()=>openContribution(g.id)}><Plus size={15}/> Tambah tabungan</button></div></div></div>)}</div></>}
    {page==='Laporan'&&<><PageTitle title="Laporan Keuangan" desc="Lihat perkembangan keuangan keluarga dari waktu ke waktu."/><div className="metric-grid"><Metric title="Total pemasukan" value={money(income)} icon={<TrendingUp/>} tone="blue"/><Metric title="Total pengeluaran" value={money(expense)} icon={<TrendingDown/>} tone="rose"/><Metric title="Selisih" value={money(income-expense)} icon={<BarChart3/>} tone="mint"/></div><div className="panel"><h3>Ringkasan transaksi</h3><div className="transaction-list">{tx.map(t=><TransactionRow t={t}/>)}</div></div></>}
    {page==='Riwayat Aktivitas'&&<><PageTitle title="Riwayat Aktivitas" desc="Ketahui siapa yang menambahkan atau mengubah data keuangan."/><div className="panel"><div className="filter-row"><div><h3>Aktivitas keluarga</h3><p className="subtext">Catatan aktivitas kedua anggota</p></div><span className="count-pill">{logs.length} aktivitas</span></div>{logs.map(l=><div className="activity-row"><div className={`activity-icon ${l.type}`}>{l.type==='income'?<TrendingUp/>:l.type==='expense'?<TrendingDown/>:l.type==='goal'?<Target/>:<Wallet/>}</div><div className="activity-copy"><b>{l.actor} <span>{l.title}</span></b><small>{l.time}</small></div>{l.amount&&<strong className={l.amount>0?'positive':'negative'}>{l.amount>0?'+':'−'}{money(l.amount)}</strong>}</div>)}</div></>}
    {page==='Pengaturan'&&<><PageTitle title="Pengaturan" desc="Atur profil dan tampilan SOLA sesuai kenyamananmu."/><div className="settings-grid"><div className="panel"><h3>Profil saya</h3><div className="profile-editor"><div className="avatar big">{profile[user]?<img src={profile[user]}/>:<img src={user==='Papa Rio'?'/assets/characters/papa-rio-avatar.png':'/assets/characters/mamah-dela-avatar.png'}/>}</div><div><b>{user}</b><p className="subtext">Anggota Rio & Dela</p><button className="btn-outline" onClick={()=>photoRef.current?.click()}><Upload size={15}/> Unggah foto</button><input ref={photoRef} hidden type="file" accept="image/*" onChange={e=>{const f=e.target.files?.[0];if(f){if(f.size>3*1024*1024){notify('Ukuran foto maksimal 3 MB.');return;}const reader=new FileReader();reader.onload=()=>{setProfile(v=>({...v,[user]:String(reader.result)}));notify('Foto profil diperbarui.');};reader.readAsDataURL(f);}}}/></div></div><label className="field-label">Nama tampilan</label><input className="field" value={user==='Papa Rio'?displayNames.husband:displayNames.wife} onChange={e=>setDisplayNames(v=>user==='Papa Rio'?{...v,husband:e.target.value}:{...v,wife:e.target.value})}/><button className="btn-primary mt-3" onClick={()=>{setUser(user==='Papa Rio'?displayNames.husband:displayNames.wife);notify('Nama tampilan diperbarui.')}}>Simpan perubahan</button></div><div className="panel category-manager"><h3>Kelola kategori</h3><p className="subtext">Tambah kategori yang sesuai dengan kebiasaan keuangan keluarga.</p><div className="category-add-row"><select className="field" value={newCategory.type} onChange={e=>setNewCategory(v=>({...v,type:e.target.value}))}><option value="expense">Pengeluaran</option><option value="income">Pemasukan</option><option value="installment">Cicilan</option></select><input className="field" placeholder="Nama kategori baru" value={newCategory.name} onChange={e=>setNewCategory(v=>({...v,name:e.target.value}))}/><button className="btn-primary" onClick={()=>{const name=newCategory.name.trim();if(!name){notify('Isi nama kategori.');return;}if(categories[newCategory.type].some(x=>x.toLowerCase()===name.toLowerCase())){notify('Kategori sudah tersedia.');return;}setCategories(v=>({...v,[newCategory.type]:[...v[newCategory.type],name]}));setNewCategory(v=>({...v,name:''}));notify('Kategori berhasil ditambahkan.')}}><Plus size={15}/> Tambah</button></div>{(Object.entries(categories) as [string,string[]][]).map(([type,items])=><div className="category-group"><b>{type==='income'?'Pemasukan':type==='expense'?'Pengeluaran':'Cicilan'}</b><div className="category-chips">{items.map(item=><span className="category-chip">{item}<button aria-label={`Hapus ${item}`} onClick={()=>setCategories(v=>({...v,[type]:v[type].filter(x=>x!==item)}))}>×</button></span>)}</div></div>)}</div><div className="panel"><h3>Tampilan aplikasi</h3><p className="subtext">Pilih tampilan yang nyaman untuk masing-masing akun.</p><div className="theme-options"><button className={!dark?'theme-choice selected':'theme-choice'} onClick={()=>setDark(false)}><Sun/><b>Mode terang</b><small>Putih dan biru cerah</small></button><button className={dark?'theme-choice selected':'theme-choice'} onClick={()=>setDark(true)}><Moon/><b>Mode gelap</b><small>Nyaman untuk malam hari</small></button></div></div></div></>}
    {(page==='Misi & Quest'||page==='Pencapaian')&&<MissionQuestPage view={page==='Pencapaian'?'badges':'quests'} state={missionState} activeMember={activeMemberId} activeMemberName={user} members={householdMembers} evidence={tx.map(t=>({id:t.id,kind:t.kind,category:t.category,date:t.date}))} onChange={saveMissionChange} onClaim={claimMissionReward} onNavigate={go} onCreate={createMission}/>}
   </div>
  </main>
  {modal&&<div className="modal-backdrop" onClick={()=>setModal('')}><div className="modal-card" onClick={e=>e.stopPropagation()}><div className="modal-head"><div><h2>{modal==='income'?'Tambah pemasukan':modal==='expense'?'Tambah pengeluaran':modal==='goal'?'Buat tujuan tabungan':modal==='wallet'?'Tambah kantong uang':modal==='budget'?'Buat anggaran':modal==='contribution'?'Tambah tabungan':'Tambah cicilan'}</h2><p>Isi informasi berikut dengan benar.</p></div><button className="icon-btn" onClick={()=>setModal('')}><X/></button></div>
   {modal==='contribution'?<><Field label="Tujuan tabungan"><div className="field contribution-target">{goals.find(g=>g.id===contributionGoalId)?.name||'Tujuan dipilih'}</div></Field><Field label="Jumlah setoran (Rp)"><input className="field" type="number" min="1" placeholder="100000" value={form.amount} onChange={e=>setForm({...form,amount:e.target.value})}/></Field><Field label="Ambil dana dari kantong"><select className="field" value={form.wallet} onChange={e=>setForm({...form,wallet:e.target.value})}>{wallets.map(w=><option key={w.id} value={`${w.name} · ${w.owner}`}>{w.name} · {w.owner} · {money(w.balance)}</option>)}</select></Field><p className="contribution-note">Setoran memindahkan dana dari kantong ke tujuan tabungan dan tidak dihitung sebagai pengeluaran.</p></>:modal==='goal'?<><Field label="Nama tujuan"><input className="field" placeholder="Contoh: Renovasi rumah" value={form.title} onChange={e=>setForm({...form,title:e.target.value})}/></Field><Field label="Target tabungan"><input className="field" type="number" placeholder="50000000" value={form.target} onChange={e=>setForm({...form,target:e.target.value})}/></Field><Field label="Tanggal target"><input className="field" type="date" value={form.due} onChange={e=>setForm({...form,due:e.target.value})}/></Field><Field label="Foto tujuan (opsional)"><input className="field" type="file" accept="image/*" onChange={e=>{const f=e.target.files?.[0];if(f)setGoalImage('');}}/></Field></>:modal==='wallet'?<><Field label="Platform / bank / provider"><select className="field" value={form.platform} onChange={e=>setForm({...form,platform:e.target.value})}>{['BCA','BNI','BRI','Jago','Mandiri','CIMB Niaga','Superbank','SeaBank','ShopeePay','OVO','GoPay','DANA','Tunai','Lainnya'].map(x=><option key={x}>{x}</option>)}</select></Field>{form.platform==='Lainnya'&&<Field label="Nama platform"><input className="field" placeholder="Contoh: Bank digital atau provider lain" value={form.customPlatform} onChange={e=>setForm({...form,customPlatform:e.target.value})}/></Field>}<Field label="Nomor rekening / akun (opsional)"><input className="field" placeholder="Masukkan nomor rekening atau akun" value={form.accountNumber} onChange={e=>setForm({...form,accountNumber:e.target.value})}/></Field><Field label="Nama kantong"><input className="field" placeholder="Contoh: Rekening Gaji Papa" value={form.title} onChange={e=>setForm({...form,title:e.target.value})}/></Field><Field label="Pemilik"><select className="field" value={form.owner} onChange={e=>setForm({...form,owner:e.target.value})}><option>Bersama</option><option>Papa Rio</option><option>Mamah Dela</option></select></Field><Field label="Saldo awal"><input className="field" type="number" placeholder="0" value={form.amount} onChange={e=>setForm({...form,amount:e.target.value})}/></Field></>:modal==='budget'?<><Field label="Nama anggaran"><input className="field" placeholder="Contoh: Anggaran rumah tangga" value={form.title} onChange={e=>setForm({...form,title:e.target.value})}/></Field><Field label="Batas anggaran (Rp)"><input className="field" type="number" value={form.limit} onChange={e=>setForm({...form,limit:e.target.value})}/></Field><Field label="Kategori"><select className="field" value={form.category} onChange={e=>setForm({...form,category:e.target.value})}>{['Semua pengeluaran','Belanja rumah','Makan & minum','Transportasi','Tagihan','Hiburan','Kesehatan','Pendidikan'].map(x=><option key={x}>{x}</option>)}</select></Field><Field label="Periode"><select className="field" value={form.period} onChange={e=>setForm({...form,period:e.target.value})}><option>Bulanan</option><option>Mingguan</option><option>Tahunan</option></select></Field></>:modal==='installment'?<><Field label="Penyedia cicilan"><select className="field" value={form.provider} onChange={e=>setForm({...form,provider:e.target.value})}>{['Kredivo','Shopee PayLater','Indodana','TikTok PayLater','Home Credit','BCA Finance','BRI Finance','Akulaku','Lainnya'].map(x=><option key={x}>{x}</option>)}</select></Field>{form.provider==='Lainnya'&&<Field label="Nama penyedia cicilan"><input className="field" placeholder="Tulis nama penyedia" value={form.customProvider||''} onChange={e=>setForm({...form,customProvider:e.target.value})}/></Field>}<Field label="Kategori cicilan"><select className="field" value={form.category} onChange={e=>setForm({...form,category:e.target.value})}>{categories.installment.map(x=><option key={x}>{x}</option>)}</select></Field><Field label="Nama cicilan"><input className="field" placeholder="Contoh: Laptop keluarga" value={form.title} onChange={e=>setForm({...form,title:e.target.value})}/></Field><Field label="Total nilai cicilan (Rp)"><input className="field" type="number" value={form.amount} onChange={e=>setForm({...form,amount:e.target.value})}/></Field><Field label="Tenor pembayaran"><select className="field" value={form.term} onChange={e=>setForm({...form,term:e.target.value})}>{Array.from({length:60},(_,i)=>i+1).map(n=><option key={n} value={n}>{n} bulan</option>)}</select></Field><Field label="Tanggal jatuh tempo berikutnya"><input className="field" type="date" value={form.due} onChange={e=>setForm({...form,due:e.target.value})}/></Field><Field label="Bayar dari kantong"><select className="field" value={form.wallet} onChange={e=>setForm({...form,wallet:e.target.value})}>{wallets.map(w=><option key={w.id}>{w.name} · {w.owner}</option>)}</select></Field></>:<><Field label="Nama transaksi"><input className="field" placeholder="Contoh: Belanja bulanan" value={form.title} onChange={e=>setForm({...form,title:e.target.value})}/></Field><Field label="Jumlah (Rp)"><input className="field" type="text" inputMode="numeric" placeholder="250.000" value={formatThousands(form.amount)} onChange={e=>setForm({...form,amount:e.target.value.replace(/\D/g,"")})}/></Field><Field label="Kategori"><select className="field" value={form.category} onChange={e=>setForm({...form,category:e.target.value})}>{(modal==='income'?categories.income:categories.expense).map(x=><option key={x}>{x}</option>)}</select></Field>{modal==='expense'&&<Field label="Toko / layanan (opsional)"><select className="field" value={form.merchant} onChange={e=>setForm({...form,merchant:e.target.value})}><option value="">Tidak ada</option>{['Shopee','Tokopedia','TikTok Shop','Blibli','tiket.com','Traveloka','Agoda','ShopeePay','OVO','GoPay','DANA','ChatGPT','Spotify','Netflix','Vidio','Lainnya'].map(x=><option key={x}>{x}</option>)}</select></Field>}{form.merchant==='Lainnya'&&<Field label="Nama platform / toko"><input className="field" placeholder="Tulis nama platform" value={form.customMerchant||''} onChange={e=>setForm({...form,customMerchant:e.target.value})}/></Field>}<Field label="Kantong uang"><select className="field" value={form.wallet} onChange={e=>setForm({...form,wallet:e.target.value})}>{wallets.map(w=><option>{w.name} · {w.owner}</option>)}</select></Field></>}
   <div className="modal-actions"><button className="btn-outline" onClick={()=>setModal('')}>Batal</button><button className="btn-primary" onClick={save}><Check size={16}/> Simpan</button></div>
  </div></div>}
  {toast&&<div className="toast"><Check size={17}/>{toast}</div>}
 </div>;
}

function AdventureLane({title,subtitle,accent,items}:{title:string;subtitle:string;accent:string;items:any[]}){
 const [index,setIndex]=useState(0);
 if(!items.length) return null;
 const current=Math.min(index,items.length-1);
 const item=items[current];
 return <section className={`adventure-lane ${accent}`}>
  <div className="lane-head"><div><span className="adventure-kicker">{title.toUpperCase()} ADVENTURE</span><h3>{title} <small>{items.length}</small></h3><p>{subtitle}</p></div><div className="lane-controls">{items.length>1&&<><button type="button" aria-label="Sebelumnya" onClick={()=>setIndex((current-1+items.length)%items.length)}><ChevronLeft size={16}/></button><span>{current+1}/{items.length}</span><button type="button" aria-label="Berikutnya" onClick={()=>setIndex((current+1)%items.length)}><ChevronRight size={16}/></button></>}</div></div>
  <AdventureCard key={item.id} {...item} accent={accent}/>
 </section>
}
function AdventureCard({title,progress,value,detail,amountDetail,remaining,label,mood,expression,accent,message,onClick}:{title:string;progress:number;value:string;detail:string;amountDetail?:string;remaining:string;label:string;mood:string;expression:string;accent:string;message:string;onClick:()=>void}){
 const [arrived,setArrived]=useState(false);
 const [walkFrame,setWalkFrame]=useState(false);
 const [visualProgress,setVisualProgress]=useState(0);
 const position=Math.max(0,Math.min(100,progress));
 const sceneFile=accent==='mint'?'savings-green':accent==='amber'?'installment-gold':'budget-blue';
 useEffect(()=>{
  const reduce=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  setArrived(false);
  setVisualProgress(0);
  if(reduce){setVisualProgress(position);setArrived(true);return;}
  let frame=0;
  const start=window.requestAnimationFrame(()=>{setVisualProgress(position);});
  const duration=position>0?1550:500;
  const interval=window.setInterval(()=>setWalkFrame(v=>!v),190);
  const done=window.setTimeout(()=>{setArrived(true);window.clearInterval(interval);},duration);
  return()=>{window.cancelAnimationFrame(start);window.clearInterval(interval);window.clearTimeout(done);};
 },[position]);
 const pose=arrived?expression:(walkFrame?'walk-step-01':'walk-step-02');
 const frameFile=({ 'idle':'01-idle-calm','walk-step-01':'02-walk-step-01','walk-step-02':'03-walk-step-02','happy':'04-happy','celebrate':'05-celebrate-cheer','focused':'06-focused','worried':'07-worried','angry':'08-angry','high-five':'09-high-five','victory':'10-victory','tired':'11-tired-but-trying','point':'12-point-to-goal'} as Record<string,string>)[pose]||'01-idle-calm';
 const checkpoints=[0,25,50,75,100];
 return <button type="button" className={`adventure-card ${accent}`} onClick={onClick}>
  <div className="adventure-card-top"><div><h4>{title}</h4><p>{label}</p></div><strong className="adventure-percent">{value}</strong></div>
  <div className={`adventure-scene scene-${accent}`} style={{backgroundImage:`url('/assets/adventure/backgrounds/${sceneFile}.webp')`}}>
   <div className="scene-overlay"/>
   <div className="trail-start"><img src="/assets/adventure/markers/start-sign.svg" alt="Mulai"/></div>
   <div className="trail-finish"><img src="/assets/adventure/markers/finish-flag.svg" alt="Selesai"/></div>
   <div className="trail-line"><i style={{width:`${visualProgress}%`}}/></div>
   <div className="checkpoint-row">{checkpoints.map((c,i)=>{
    const passed=visualProgress>=c && (c!==100 || visualProgress>=100);
    const active=!passed && Math.floor(visualProgress/25)===i-1 && visualProgress>0;
    const marker=passed?'/assets/adventure/markers/checkpoint-done.svg':active?'/assets/adventure/markers/checkpoint-active.svg':'/assets/adventure/markers/checkpoint-pending.svg';
    return <span className={passed?'passed':active?'active':''} key={c}><img src={marker} alt={passed?'Checkpoint selesai':active?'Checkpoint aktif':'Checkpoint belum dicapai'}/><small>{i===0?'Mulai':i===4?'Tujuan':`${c}%`}</small></span>;
   })}</div>
   <div className={`paired-character ${arrived?'arrived':'traveling'}`} style={{left:`${12+visualProgress*.76}%`}}><img src={`/assets/characters/rio-dela-pair/frames/${frameFile}.png`} alt="Papa Rio dan Mamah Dela berjalan bersama"/></div>
  </div>
  <div className={`adventure-bubble ${mood==='angry'?'danger':mood==='worried'?'warning':mood==='happy'?'success':'positive'}`}><span>💬</span><p>{message}</p></div>
  <div className="adventure-stats"><div><small>{label}</small><strong>{value}</strong></div><div className="adventure-detail"><b>{detail}</b>{amountDetail&&<small className="adventure-amount-detail">{amountDetail}</small>}<small>{remaining}</small></div></div>
  <div className="adventure-bottom"><span>{position>=100?'Tujuan tercapai!':`${Math.max(0,4-Math.floor(position/25))} checkpoint lagi`}</span><span className="adventure-open">Lihat detail <ArrowUpRight size={14}/></span></div>
 </button>
}

function NotificationPanel({groups,onDismiss,onClose,onOpenHistory}:{groups:NotificationGroup[];onDismiss:(id:string)=>void;onClose:()=>void;onOpenHistory:()=>void}){
 const iconFor=(kind:NotificationKind)=>kind==='income'?<TrendingUp size={15}/>:kind==='expense'?<TrendingDown size={15}/>:kind==='mission'?<Heart size={15}/>:kind==='bill'?<Receipt size={15}/>:<Bell size={15}/>;
 return <section className="notification-panel" id="notification-panel" role="dialog" aria-label="Informasi aktivitas dan pengingat">
  <div className="notification-panel-head"><div><b>Notifikasi</b><small>Aktivitas dan pengingat keluarga</small></div><button className="icon-btn" aria-label="Tutup notifikasi" onClick={onClose}><X size={16}/></button></div>
  {groups.length?groups.map(group=><section className="notification-group" key={group.id}><h3>{group.title}</h3>{group.items.map(item=><NotificationItemRow item={item} key={item.id} icon={iconFor(item.kind)} onDismiss={onDismiss}/>)}</section>):<div className="notification-empty"><span><Bell size={18}/></span><b>Belum ada informasi baru</b><small>Aktivitas dan pengingat keluarga akan muncul di sini.</small></div>}
  <button className="notification-history-link" onClick={onOpenHistory}>Buka riwayat aktivitas <ArrowUpRight size={14}/></button>
 </section>
}
function NotificationItemRow({item,icon,onDismiss}:{item:NotificationEntry;icon:any;onDismiss:(id:string)=>void}){
 const touchStart=useRef<number|null>(null);
 return <article className={`notification-item ${item.kind}`} onTouchStart={event=>{touchStart.current=event.changedTouches[0]?.clientX??null}} onTouchEnd={event=>{if(touchStart.current===null)return;const distance=event.changedTouches[0].clientX-touchStart.current;if(distance < -55)onDismiss(item.id);touchStart.current=null}} onTouchCancel={()=>{touchStart.current=null}} aria-label={`${item.title}. Geser ke kiri untuk menghapus notifikasi.`}>
  <span className="notification-item-icon">{icon}</span><div className="notification-item-copy"><b>{item.title}</b><small>{item.detail}</small>{item.date&&<time dateTime={item.date}>{new Date(`${item.date}T00:00:00`).toLocaleDateString('id-ID',{day:'numeric',month:'short',year:'numeric'})}</time>}</div>{typeof item.amount==='number'&&<strong>{money(item.amount)}</strong>}
 </article>
}
function Metric({title,value,note,icon,tone}:{title:string,value:string,note?:string,icon:any,tone:string}){return <div className="metric-card"><div className={`metric-icon ${tone}`}>{icon}</div><div className="metric-title">{title}</div><b className="metric-value">{value}</b>{note&&<small>{note}</small>}</div>}
function PageTitle({title,desc,action}:{title:string,desc:string,action?:any}){return <div className="page-heading"><div><h1>{title}</h1><p>{desc}</p></div>{action}</div>}
function Field({label,children}:{label:string,children:any}){return <label className="form-field"><span>{label}</span>{children}</label>}
function TransactionRow({t}:{t:Tx}){return <div className="transaction-row"><div className={`transaction-icon ${t.kind}`}>{t.kind==='income'?<TrendingUp/>:<Brand name={t.category}/>}</div><div className="transaction-info"><b>{t.title}</b><small>{t.category} · {t.actor}</small></div>{t.merchant&&<span className="merchant-tag"><Brand name={t.merchant}/>{t.merchant}</span>}<div className="transaction-value"><b className={t.kind==='income'?'positive':'negative'}>{amountText(t)}</b><small>{new Date(t.date).toLocaleDateString('id-ID',{day:'numeric',month:'short'})}</small></div></div>}
function GoalMini({goal}:{goal:Goal}){return <div className="goal-mini"><span>{goal.emoji}</span><div><b>{goal.name}</b><div className="progress-track"><i style={{width:`${goal.saved/goal.target*100}%`}}/></div><small>{money(goal.saved)} dari {money(goal.target)}</small></div><strong>{Math.round(goal.saved/goal.target*100)}%</strong></div>}
function CalendarView({transactions,installments}:{transactions:Tx[];installments:InstallmentItem[]}){
 const [monthDate,setMonthDate]=useState(()=>new Date());
 const [selected,setSelected]=useState(()=>localDateKey());
 const year=monthDate.getFullYear();
 const month=monthDate.getMonth();
 const firstDay=(new Date(year,month,1).getDay()+6)%7;
 const daysInMonth=new Date(year,month+1,0).getDate();
 const monthLabel=monthDate.toLocaleDateString('id-ID',{month:'long',year:'numeric'});
 const monthKey=`${year}-${String(month+1).padStart(2,'0')}`;
 const monthTransactions=transactions.filter(t=>t.date.slice(0,7)===monthKey);
 const monthIncome=monthTransactions.filter(t=>t.kind==='income').reduce((sum,t)=>sum+t.amount,0);
 const monthExpense=monthTransactions.filter(t=>t.kind==='expense').reduce((sum,t)=>sum+t.amount,0);
 const monthDue=installments.filter(it=>it.paid<it.term&&it.dueDate.slice(0,7)===monthKey).reduce((sum,it)=>sum+it.monthly,0);
 const marked=new Map<string,Tx[]>();
 monthTransactions.forEach(t=>{const list=marked.get(t.date)||[];list.push(t);marked.set(t.date,list);});
 const selectedItems=(marked.get(selected)||[]).filter(t=>t.kind==='income'||t.kind==='expense');
 const dueMap=new Map<string,InstallmentItem[]>();installments.filter(it=>it.paid<it.term).forEach(it=>{const list=dueMap.get(it.dueDate)||[];list.push(it);dueMap.set(it.dueDate,list);});
 const cells=[...Array(firstDay).fill(null),...Array.from({length:daysInMonth},(_,i)=>i+1)];
 while(cells.length%7) cells.push(null);
 const moveMonth=(delta:number)=>{const next=new Date(year,month+delta,1);setMonthDate(next);setSelected(`${next.getFullYear()}-${String(next.getMonth()+1).padStart(2,'0')}-01`)};
 const selectedBills=dueMap.get(selected)||[];
 const selectedEventCount=selectedItems.length+selectedBills.length;
 return <div className="panel calendar-panel dashboard-calendar">
  <div className="calendar-summary"><div><span>Bulan dipilih</span><b>{monthLabel}</b></div><div className="calendar-summary-amount income"><TrendingUp size={18}/><span>Pemasukan</span><b>{money(monthIncome)}</b></div><div className="calendar-summary-amount expense"><TrendingDown size={18}/><span>Pengeluaran</span><b>{money(monthExpense)}</b></div><div className="calendar-summary-amount bill"><Receipt size={18}/><span>Tagihan jatuh tempo</span><b>{money(monthDue)}</b></div></div>
  <div className="calendar-nav"><button className="icon-btn" aria-label="Bulan sebelumnya" onClick={()=>moveMonth(-1)}><ChevronLeft size={19}/></button><button className="icon-btn" aria-label="Bulan berikutnya" onClick={()=>moveMonth(1)}><ChevronRight size={19}/></button></div>
  <div className="calendar-paper"><div className="calendar-weekdays">{['Sen','Sel','Rab','Kam','Jum','Sab','Min'].map(d=><b key={d}>{d}</b>)}</div>
  <div className="calendar-grid calendar-card-grid">{cells.map((day,i)=>{if(!day)return <span className="calendar-blank" key={`blank-${i}`} aria-hidden="true"/>;const dateKey=`${year}-${String(month+1).padStart(2,'0')}-${String(day).padStart(2,'0')}`;const items=(marked.get(dateKey)||[]).filter(t=>t.kind==='income'||t.kind==='expense');const dueItems=dueMap.get(dateKey)||[];const eventKinds=[...new Set([...items.map(t=>t.kind),...(dueItems.length?['bill']:[])])];const eventNames=eventKinds.map(kind=>kind==='income'?'pemasukan':kind==='expense'?'pengeluaran':'tagihan').join(', ');return <button type="button" key={dateKey} aria-label={`${day} ${monthLabel}${eventNames?`, ada ${eventNames}`:', tidak ada aktivitas'}`} className={`calendar-day-card ${selected===dateKey?'selected':''} ${dateKey===localDateKey()?'today':''} ${eventKinds.length?'has-event':''}`} onClick={()=>setSelected(dateKey)}><span className="calendar-day-number">{day}</span><span className="calendar-day-markers" aria-hidden="true">{eventKinds.map(kind=><i key={kind} className={kind==='bill'?'installment-dot':`${kind}-dot`}/>)}</span></button>})}</div>
  <div className="calendar-legend"><span><i className="income-dot"/>Pemasukan</span><span><i className="expense-dot"/>Pengeluaran</span><span><i className="installment-dot"/>Tagihan</span></div></div>
  <div className="selected-day"><div className="selected-day-heading"><b>{new Date(`${selected}T00:00:00`).toLocaleDateString('id-ID',{day:'numeric',month:'long',year:'numeric'})}</b>{selectedEventCount>0&&<span>{selectedEventCount} transaksi</span>}</div>{selectedEventCount?<div className="calendar-events">{selectedItems.map(t=><div key={t.id} className={t.kind}><span className={`calendar-event-icon ${t.kind}`} aria-hidden="true">{t.kind==='income'?<ArrowDownRight size={20}/>:<ArrowUpRight size={20}/>}</span><span className="calendar-event-copy"><b>{t.title}</b><small>{t.kind==='income'?'Pemasukan':`Pengeluaran · ${t.category}`}</small></span><strong>{money(t.amount)}</strong></div>)}{selectedBills.map(it=><div key={it.id} className="bill"><span className="calendar-event-icon bill" aria-hidden="true"><Receipt size={19}/></span><span className="calendar-event-copy"><b>{it.provider} · {it.title}</b><small>Tagihan jatuh tempo</small></span><strong>{money(it.monthly)}</strong></div>)}</div>:<p>Belum ada pemasukan, pengeluaran, atau tagihan pada tanggal ini.</p>}</div>
 </div>
}
export default App;
