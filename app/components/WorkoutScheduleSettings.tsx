"use client";
import {useEffect,useState} from "react";
import {loadWorkoutSchedule,saveWorkoutSchedule,reminderOptions} from "../lib/workoutSchedule";
import WorkoutReminderSettings from "./WorkoutReminderSettings";
const days=["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];
export default function WorkoutScheduleSettings(){
 const [prefs,setPrefs]=useState(loadWorkoutSchedule);
 useEffect(()=>{setPrefs(loadWorkoutSchedule());},[]);
 function save(next:typeof prefs){setPrefs(next);saveWorkoutSchedule(next);}
 return <section style={{marginTop:14,padding:12,border:"1px solid var(--border)",borderRadius:12,display:"grid",gap:10}}><strong>Workout schedule</strong><small style={{color:"var(--muted)"}}>Optional typical training times. New workouts use the time for their day. Existing workouts stay unchanged.</small>{[1,2,3,4,5,6,0].map(i=><div key={i} style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:8}}><label style={{display:"flex",alignItems:"center",gap:8}}><input type="checkbox" checked={Boolean(prefs.weekdays[i])} onChange={e=>{const weekdays={...prefs.weekdays};if(e.target.checked)weekdays[i]="18:00";else delete weekdays[i];save({...prefs,weekdays});}}/>{days[i]}</label>{prefs.weekdays[i]?<input aria-label={days[i]+" workout time"} type="time" value={prefs.weekdays[i]} onChange={e=>{if(e.target.value)save({...prefs,weekdays:{...prefs.weekdays,[i]:e.target.value}});}}/>:<small>No default time</small>}</div>)}<label>Default reminder <select value={prefs.reminderMinutes===null?"none":prefs.reminderMinutes} onChange={e=>save({...prefs,reminderMinutes:e.target.value==="none"?null:Number(e.target.value)})}><option value="none">None</option>{reminderOptions.map(n=><option value={n} key={n}>{n===0?"At workout time":n+" min before"}</option>)}</select></label><small>Times are saved on this device. Individual workouts can override them.</small><WorkoutReminderSettings/></section>;
}
