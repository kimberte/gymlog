"use client";
import {useEffect,useState} from "react";
import {ownerRange,torontoDate,validDay,type OwnerRange} from "../lib/ownerPeriod";
export function useOwnerDate(today=torontoDate()){
 const [preset,setPreset]=useState("last7"),[from,setFrom]=useState(""),[to,setTo]=useState("");
 const [restored,setRestored]=useState(false);
 useEffect(()=>{try{const stored=JSON.parse(sessionStorage.getItem("gym-log-owner-period")||"null");if(stored&&["today","yesterday","week","last7","last30","month","baseline","custom"].includes(stored.preset)){if(stored.preset!=="custom"||validDay(stored.from)&&validDay(stored.to)){setPreset(stored.preset);setFrom(stored.from||"");setTo(stored.to||"")}}}catch{}finally{setRestored(true)}},[]);
 useEffect(()=>{if(restored)try{sessionStorage.setItem("gym-log-owner-period",JSON.stringify({preset,from,to}))}catch{}},[preset,from,to,restored]);
 const range=ownerRange(preset,today,from,to);
 return {preset,setPreset,from,setFrom,to,setTo,range,today};
}
export default function OwnerDateSelector({selection}:{selection:ReturnType<typeof useOwnerDate>}){
 const {preset,setPreset,range,today,setFrom,setTo}=selection;
 return <section className="owner-panel owner-date-selector" aria-label="Dashboard reporting period"><div className="owner-controls"><label>Reporting period<select value={preset} onChange={e=>{if(e.target.value==="custom"){setFrom(range.start);setTo(range.end)}setPreset(e.target.value)}}><option value="today">Today</option><option value="yesterday">Yesterday</option><option value="week">This week · Monday onward</option><option value="last7">Last 7 days</option><option value="last30">Last 30 days</option><option value="month">This month</option><option value="baseline">Since Dec 14 · new ads baseline</option><option value="custom">Custom dates</option></select></label>{preset==="custom"&&<><label>From<input type="date" value={range.start} max={range.end} onChange={e=>{if(e.target.value)setFrom(e.target.value)}}/></label><label>To<input type="date" value={range.end} min={range.start} max={today} onChange={e=>{if(e.target.value)setTo(e.target.value)}}/></label></>}<div><strong>{range.start} — {range.end}</strong><p style={{margin:0}}>Toronto time{range.end===today?" · today is partial":""}. One reporting period across all tabs. Current balances, lifetime totals and follow-up queues are separate.</p></div></div></section>
}
