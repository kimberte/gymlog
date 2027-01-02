"use client";
import {GymIcon} from "./GymIcon";
import {useId,useMemo,useState} from "react";
import {MASTER_EXERCISES} from "../lib/exerciseRegistry";
export default function AiExercisePicker({label,values,other,onChange}:{label:string;values:string[];other:string[];onChange:(v:string[])=>void}){
 const id=useId(),[query,setQuery]=useState("");
 const matches=useMemo(()=>{const q=query.trim().toLowerCase();return q?MASTER_EXERCISES.filter(e=>e.details&&[e.name,...e.aliases].some(n=>n.toLowerCase().includes(q))&&!values.includes(e.id)).slice(0,12):[]},[query,values]);
 return <div className="gl-ai-wide gl-ai-picker"><label htmlFor={id}>{label} <small>Optional · up to 8</small></label><div className="gl-ai-tags">{values.map(v=><button key={v} type="button" className="trainer-outline-button" onClick={()=>onChange(values.filter(x=>x!==v))} aria-label={"Remove "+(MASTER_EXERCISES.find(e=>e.id===v)?.name||v)}>{MASTER_EXERCISES.find(e=>e.id===v)?.name||v} <GymIcon name="close"/></button>)}</div><input id={id} value={query} maxLength={80} placeholder="Search exercise library…" onChange={e=>setQuery(e.target.value)}/>{query.trim()&&<div className="gl-ai-picker-list">{matches.length?matches.map(e=><button key={e.id} type="button" disabled={values.length>=8||other.includes(e.id)} onClick={()=>{onChange([...values,e.id]);setQuery("")}}>{e.name}{other.includes(e.id)?" — already selected in other list":""}</button>):<small>No matching exercises.</small>}</div>}</div>
}
