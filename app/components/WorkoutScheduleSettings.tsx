"use client";
import {useAppLanguage} from "../lib/interfaceLanguage";
import {useEffect,useState} from "react";
import {loadWorkoutSchedule,saveWorkoutSchedule,reminderOptions} from "../lib/workoutSchedule";
import WorkoutReminderSettings from "./WorkoutReminderSettings";
const days=["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];
export default function WorkoutScheduleSettings(){const {uiText}=useAppLanguage();
 const [prefs,setPrefs]=useState(loadWorkoutSchedule);
 useEffect(()=>{setPrefs(loadWorkoutSchedule());},[]);
 function save(next:typeof prefs){setPrefs(next);saveWorkoutSchedule(next);}
 return <section style={{marginTop:14,padding:12,border:"1px solid var(--border)",borderRadius:12,display:"grid",gap:10}}><strong>{uiText("Workout schedule")}</strong><small style={{color:"var(--muted)"}}>{uiText("Optional typical training times. New workouts use the time for their day. Existing workouts stay unchanged.")}</small>{[1,2,3,4,5,6,0].map(i=><div key={i} style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:8}}><label style={{display:"flex",alignItems:"center",gap:8}}><input type="checkbox" checked={Boolean(prefs.weekdays[i])} onChange={e=>{const weekdays={...prefs.weekdays};if(e.target.checked)weekdays[i]="18:00";else delete weekdays[i];save({...prefs,weekdays});}}/>{uiText(days[i])}</label>{prefs.weekdays[i]?<input aria-label={uiText(days[i])+" · "+uiText("Workout schedule")} type="time" value={prefs.weekdays[i]} onChange={e=>{if(e.target.value)save({...prefs,weekdays:{...prefs.weekdays,[i]:e.target.value}});}}/>:<small>{uiText("No default time")}</small>}</div>)}<label>{uiText("Default reminder")} <select value={prefs.reminderMinutes===null?"none":prefs.reminderMinutes} onChange={e=>save({...prefs,reminderMinutes:e.target.value==="none"?null:Number(e.target.value)})}><option value="none">{uiText("None")}</option>{reminderOptions.map(n=><option value={n} key={n}>{n===0?uiText("At workout time"):n+" "+uiText("min before")}</option>)}</select></label><small>{uiText("Times are saved on this device. Individual workouts can override them.")}</small><WorkoutReminderSettings/></section>;
}
