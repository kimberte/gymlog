"use client";
import {useEffect,useMemo,useRef,useState} from "react";
import {MASTER_EXERCISES,exerciseMatches,getMasterExercise} from "../lib/exerciseRegistry";
import {canonicalExercise,defaultTimedTarget} from "../lib/structuredCoaching";
import {clock} from "../lib/workoutFocus";
import "./WorkoutActions.css";

import {GymIcon as WorkoutIcon} from "./GymIcon";
export {WorkoutIcon};

type Swap={kind:"swap";name:string;indices:number[];allowed?:string[];timed:boolean;existing:string[]};
type Rest={kind:"rest";seconds:number;label:string;indices?:number[];key?:string};
export type Action=Swap|Rest;
export function WorkoutActions({action,close,replace,adjust}:{action:Action;close:()=>void;replace:(s:string)=>void;adjust:(seconds:number)=>void}){
 const dialog=useRef<HTMLDialogElement>(null);
 useEffect(()=>{
   const d=dialog.current!;
   d.showModal();
   return ()=>d.close();
 },[]);
 return <dialog aria-labelledby="workout-action-title" className="gl-action-sheet" ref={dialog} onCancel={close}
   onClick={e=>{if(e.target===e.currentTarget)close()}}>
   <div className="gl-action-body">
     <header><h2 id="workout-action-title">{action.kind==="swap"?"Swap exercise":action.indices?"Rest between sets":"Time remaining"}</h2>
       <button type="button" aria-label="Close" onClick={close}><WorkoutIcon name="close"/></button></header>
     {action.kind==="swap"?<SwapList action={action} select={replace}/>:<EditRest action={action} apply={adjust}/>}
   </div>
 </dialog>;
}
const identity=(name:string)=>canonicalExercise(name).toLowerCase();
function SwapList({action:a,select}:{action:Swap;select:(s:string)=>void}){
 const [query,setQuery]=useState("");
 const [count,setCount]=useState(24);
 const results=useMemo(()=>{
   const current=getMasterExercise(a.name),taken=new Set(a.existing.map(identity));
   const names=a.allowed??MASTER_EXERCISES.map(x=>x.name);
   const q=query.trim().toLowerCase();
   return Array.from(new Set(names)).filter(name=>!taken.has(identity(name))&&
      (a.allowed||Boolean(defaultTimedTarget(name))===a.timed)&&
      (!q||exerciseMatches(name,q)||name.toLowerCase().includes(q)))
     .map(name=>{
       const item=getMasterExercise(name);
       const common=item?.primaryMuscles.filter(m=>current?.primaryMuscles.includes(m))||[];
       return {name,detail:[item?.primaryMuscles.slice(0,2).join(", "),item?.equipment.slice(0,2).join(", ")].filter(Boolean).join(" · "),
         score:(identity(name)===q?100:0)+(q&&name.toLowerCase().startsWith(q)?20:0)+common.length*3+Number(!!item?.equipment.some(e=>current?.equipment.includes(e)))};
     }).sort((x,y)=>y.score-x.score||x.name.localeCompare(y.name));
 },[a,query]);
 return <>
   <p><b>{a.name}</b> · {a.indices.length} {a.indices.length===1?"set":"sets"} left<br/> {a.allowed?"Coach-approved options only.":"Keep targets and rest. Recheck weight."}</p>
   <input type="search" placeholder="Search exercises" aria-label="Search exercises" value={query} onChange={e=>{setQuery(e.target.value);setCount(24)}}/>
   <small>{a.allowed?"Approved exercises":query?"Search results":a.timed?"Timed exercises · similar muscles first":"Repetition exercises · similar muscles first"}</small>
   <div className="gl-action-results" key={query}>
    {results.slice(0,count).map(x=><button type="button" key={x.name} onClick={()=>select(x.name)}><b>{x.name}</b><small>{x.detail}</small></button>)}
    {!results.length&&<p>No available matches. Try a different name. Exercises already in this workout are excluded.</p>}
    {results.length>count&&<button type="button" onClick={()=>setCount(count+24)}>Show more</button>}
   </div>
 </>;
}
function EditRest({action,apply}:{action:Rest;apply:(n:number)=>void}){
 const [min,setMin]=useState(String(Math.floor(action.seconds/60))),[sec,setSec]=useState(String(action.seconds%60));
 const total=Number(min)*60+Number(sec);
 const valid=Number(sec)<60&&total>=0&&total<=3600&&!!(min||sec);
 return <form onSubmit={e=>{e.preventDefault();if(valid)apply(total)}}>
   <p>{action.label}</p>
   <div className="gl-time-grid">{[30,60,90,120,180,240].map(n=><button key={n} type="button" aria-pressed={total===n} onClick={()=>{setMin(String(Math.floor(n/60)));setSec(String(n%60))}}>{clock(n)}</button>)}</div>
   <div className="gl-time-fields"><label>Minutes<input inputMode="numeric" value={min} onFocus={e=>e.target.select()} onChange={e=>setMin(e.target.value.replace(/\D/g,"").slice(0,2))}/></label>
   <label>Seconds<input inputMode="numeric" value={sec} onFocus={e=>e.target.select()} onChange={e=>setSec(e.target.value.replace(/\D/g,"").slice(0,2))}/></label></div>
   {!valid&&<p role="alert">Use 0–59 seconds and a maximum of 60 minutes.</p>}
   <button className="gl-apply-time" type="submit" disabled={!valid}>{total?(action.indices?"Set rest to ":"Set remaining to ")+clock(total):action.indices?"Turn off rest":"End this rest"}</button>
 </form>;
}
