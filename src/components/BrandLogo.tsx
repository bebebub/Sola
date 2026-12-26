import { useEffect, useState } from 'react';
import { Landmark, Wallet } from 'lucide-react';

type Entry={providerId:string;name:string;category:string;localPath:string|null;status:'available'|'missing';license:string;sourceUrl:string|null;format:string|null};
type Props={providerId:string;category?:string;size?:number;fallback?:'wallet'|'bank'|'text';label?:string};
let manifestPromise:Promise<Entry[]>|undefined;
const loadManifest=()=>manifestPromise??=(fetch('/assets/brands/brand-manifest.json').then(r=>r.ok?r.json():{entries:[]}).then(data=>Array.isArray(data)?data:(data.entries||[])).catch(()=>[]));
const clean=(value:string)=>value.toLowerCase().replace(/[^a-z0-9]/g,'');

export default function BrandLogo({providerId,category,size=32,fallback='text',label}:Props){
 const [entries,setEntries]=useState<Entry[]>([]);const [failed,setFailed]=useState(false);
 useEffect(()=>{let live=true;loadManifest().then(value=>{if(live)setEntries(value)});return()=>{live=false}},[]);
 useEffect(()=>setFailed(false),[providerId]);
 const entry=entries.find(item=>clean(item.providerId)===clean(providerId)||clean(item.name)===clean(providerId));
 const title=label||entry?.name||providerId;
 return <span className="brand-logo" title={title} aria-label={title} data-category={category} data-provider-id={providerId} data-manifest-count={entries.length} style={{width:size,height:size}}>
  {entry?.localPath&&!failed?<img src={entry.localPath} alt="" onError={()=>setFailed(true)}/>:fallback==='wallet'?<Wallet size={Math.max(14,size*.52)}/>:fallback==='bank'?<Landmark size={Math.max(14,size*.52)}/>:<span>{title.slice(0,3).toUpperCase()}</span>}
 </span>;
}
