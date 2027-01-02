"use client";
import {useEffect,useMemo,useState} from "react";
import type {WorkoutMap} from "../lib/storage";
import {getProgram} from "../lib/programs";
import {dateKey,planProgress,batchOf,plusDays} from "../lib/firstWeek";
import {formatWorkoutTime} from "../lib/workoutSchedule";
import {event} from "../lib/gtag";

function pretty(date:string){
  return new Date(date+"T12:00:00").toLocaleDateString(undefined,{weekday:"short",month:"short",day:"numeric"});
}
type Props={sample?:{today:string;batch:string;name:string};workouts:WorkoutMap;entry?:string;open?:(date:string)=>void;notes?:boolean};
export default function FirstWeekCard({workouts,entry,open,notes,sample}:Props){
  const [localDay,setToday]=useState(""),[hidden,setHidden]=useState("");
  useEffect(()=>{
    const update=()=>setToday(dateKey());
    update();const clock=setInterval(update,60000);
    window.addEventListener("focus",update);
    return ()=>{clearInterval(clock);window.removeEventListener("focus",update)};
  },[]);
  const today=sample?.today||localDay;
  const model=useMemo(()=>{
    if(!today)return null;
    try{
      if(sample){
        const p=planProgress(workouts,sample.batch,today);
        return p?{p,name:sample.name,key:"sample",state:today}:null;
      }
      const batch=entry?batchOf(entry):localStorage.getItem("gl-current-plan:"+localStorage.getItem("gym-log-workouts-owner"));
      if(!batch)return null;
      const p=planProgress(workouts,batch,today);
      if(!p||today>plusDays(p.last.date,7))return null;
      const saved=localStorage.getItem("gl-plan-name:"+batch);
      const name=saved?getProgram(saved)?.name:null;
      if(!name)return null;
      const key="gl-coach-hide:"+batch+":"+(entry?"intro":"progress");
      const state=entry?"intro:"+p.done:today+":"+p.done;
      if(localStorage.getItem(key)===state)return null;
      return {p,name,key,state};
    }catch{return null}
  },[entry,workouts,today,sample]);
  if(!model||hidden===model.key+model.state)return null;
  const {p,name,key,state}=model;
  const finished=entry&&p.sessions.some(s=>s.id===entry&&s.done);
  if(entry&&!finished&&(p.done||p.first.id!==entry))return null;
  const target=p.next;
  const title=finished?(target?"Workout complete":"Program complete"):entry?"Your first workout":!target?"Program complete":p.missed?"Ready to get started?":target.date===today?"Today’s workout":target.date<today?"Pick up where you left off":"Up next";
  return <section aria-label="Program progress" style={{margin:entry?"8px 0":"8px 16px",border:"1px solid var(--border,#8885)",borderLeft:"4px solid var(--accent,#fa6427)",borderRadius:14,padding:"12px 14px",color:"inherit",lineHeight:1.45,fontSize:14}}>
    <button type="button" onClick={()=>{setHidden(key+state);if(sample)return;try{localStorage.setItem(key,state)}catch{}}} aria-label="Dismiss program tip" style={{float:"right",padding:"4px 10px",border:0,background:"none",color:"inherit",fontSize:20}}>×</button>
    <strong>{title} · {name}</strong>
    {finished?<div>{p.done} of {p.sessions.length} complete. {target?(target.date<today?"Still on your calendar":"Up next")+" · "+target.title+" · "+pretty(target.date)+" "+formatWorkoutTime(target.time):"That was your last session. Your full plan is complete."}</div>:entry?<div>{pretty(p.first.date)} {formatWorkoutTime(p.first.time)} · {notes?"Add your notes, then mark the workout complete.":"Log your first set below. Check off each set as you go, then mark the workout complete."}</div>:<>
      <div>{p.done} of {p.sessions.length} complete · {p.week} in the last 7 days</div>
      {p.missed&&<div>You can start with one session. There’s no need to double up.</div>}
      {target&&<button type="button" className="btn btnSoft" style={{marginTop:8,whiteSpace:"normal",height:"auto",minHeight:40}} onClick={()=>{
        if(sample){open?.(target.date);return}
        try{sessionStorage.setItem("gl-open-session",target.id)}catch{}
        open?.(target.date);
        try{event("program_resume",{stage:p.done?"return":"first"})}catch{}
      }}>{target.title} · {pretty(target.date)} {formatWorkoutTime(target.time)} →</button>}
      {!target&&<div><a href="/workout-programs" style={{color:"inherit"}}>Choose another plan →</a></div>}
    </>}
    {target&&!entry&&!sample&&<div style={{marginTop:8,fontSize:13}}>Reminders require <a style={{color:"inherit"}} href="/settings#settings-notifications">push access</a> and <a style={{color:"inherit"}} href="/settings#settings-workouts">workout reminders</a> with a scheduled time.</div>}
  </section>;
}
