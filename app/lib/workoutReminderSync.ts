"use client";
import {useEffect,useRef,useState,type RefObject} from "react";
import {supabase} from "./supabaseClient";
import {loadWorkouts,type WorkoutMap} from "./storage";
import {formatWorkoutTime,loadWorkoutSchedule,validReminder,validWorkoutTime} from "./workoutSchedule";
const DEVICE_KEY="gym-log-reminder-device-v1",ACTIVE_KEY="gym-log-reminder-active-user-v1";
export const REMINDER_EVENT="gym-log-reminder-status";
function deviceId(){let id=localStorage.getItem(DEVICE_KEY);if(!id){id=crypto.randomUUID();localStorage.setItem(DEVICE_KEY,id);}return id;}
export function reminderActive(userId:string|null){try{return !!userId&&localStorage.getItem(ACTIVE_KEY)===userId;}catch{return false;}}
export function buildReminderItems(workouts:WorkoutMap,now=Date.now()){
 const prefs=loadWorkoutSchedule();
 const items: {key:string;date:string;title:string;time:string;startsAt:string;dueAt:string;trainerId?:string}[]=[];
 for(const [date,day] of Object.entries(workouts||{})){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date))continue;
  for(const e of day?.entries||[]){
   if(e.completedAt||!validWorkoutTime(e.scheduledTime)||!String(e.title||e.notes||"").trim())continue;
   const lead=e.reminderMinutes===undefined?prefs.reminderMinutes:e.reminderMinutes;if(!validReminder(lead))continue;
   const starts=new Date(date+"T"+e.scheduledTime+":00"),ms=starts.getTime();
   if(!Number.isFinite(ms)||ms<now-5*60000||ms>now+366*86400000)continue;
   const due=ms-lead*60000;if(due<now-5*60000)continue;
   const local=String(starts.getHours()).padStart(2,"0")+":"+String(starts.getMinutes()).padStart(2,"0");if(local!==e.scheduledTime)continue;
   items.push({key:date+":"+String(e.id).slice(0,100),date,title:String(e.title||"Workout").trim().slice(0,100)||"Workout",time:formatWorkoutTime(e.scheduledTime),startsAt:starts.toISOString(),dueAt:new Date(due).toISOString(),...(e.id.startsWith("trainer_")?{trainerId:e.id.slice(8)}:{})});
  }
 }
 return items.sort((a,b)=>a.dueAt.localeCompare(b.dueAt)).slice(0,1000);
}
export async function reminderRequest(action:"enable"|"disable"|"sync"|"status",workouts?:WorkoutMap,signal?:AbortSignal){
 const {data:{session}}=await supabase.auth.getSession();if(!session)throw Error("Sign in to enable workout reminders.");
 const response=await fetch("/api/workout-reminders",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+session.access_token},body:JSON.stringify({action,deviceId:deviceId(),items:workouts?buildReminderItems(workouts):undefined}),signal});
 const result=await response.json();if(!response.ok)throw Error(result.error||"Reminder sync failed.");
 if(action==="enable")localStorage.setItem(ACTIVE_KEY,session.user.id);
 if(action==="disable"||(action==="status"&&!result.active)){if(reminderActive(session.user.id))localStorage.removeItem(ACTIVE_KEY);}
 return result as {active:boolean;message?:string};
}
export function useWorkoutReminderSync(workouts:WorkoutMap,userId:string|null,loaded:RefObject<boolean>){
 const current=useRef(workouts);current.current=workouts;
 const [revision,setRevision]=useState(0);
 useEffect(()=>{const refresh=()=>setRevision(n=>n+1);window.addEventListener("gym-log-schedule-changed",refresh);window.addEventListener("online",refresh);window.addEventListener("focus",refresh);return()=>{window.removeEventListener("gym-log-schedule-changed",refresh);window.removeEventListener("online",refresh);window.removeEventListener("focus",refresh);};},[]);
 useEffect(()=>{
  if(!loaded.current||!reminderActive(userId))return;
  const controller=new AbortController();
  const timer=window.setTimeout(async()=>{try{const r=await reminderRequest("sync",current.current,controller.signal);if(!r.active){localStorage.removeItem(ACTIVE_KEY);throw Error("Another device is managing reminders. Enable this calendar in Settings to switch.");}if(!controller.signal.aborted)window.dispatchEvent(new CustomEvent(REMINDER_EVENT,{detail:"Workout reminders synced."}));}catch(e){if(!controller.signal.aborted)window.dispatchEvent(new CustomEvent(REMINDER_EVENT,{detail:e instanceof Error?e.message:"Reminder sync failed. Open Settings and retry."}));}},250);
  return()=>{window.clearTimeout(timer);controller.abort();};
 },[workouts,userId,revision,loaded]);
}
