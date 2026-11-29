"use client";
import {useEffect,useRef,useState,type RefObject} from "react";
import {supabase} from "./supabaseClient";
import type {WorkoutMap} from "./storage";
import {buildReminderItems} from "./workoutSchedule";
const DEVICE_KEY="gym-log-reminder-device-v1",ACTIVE_KEY="gym-log-reminder-active-user-v1";
export const REMINDER_EVENT="gym-log-reminder-status";
let latestVersion=0;
function nextVersion(){const saved=Number(localStorage.getItem("gym-log-reminder-version-v1"))||0;latestVersion=Math.max(Date.now(),latestVersion+1,saved+1);localStorage.setItem("gym-log-reminder-version-v1",String(latestVersion));return latestVersion;}
function deviceId(){let id=localStorage.getItem(DEVICE_KEY);if(!id){id=crypto.randomUUID();localStorage.setItem(DEVICE_KEY,id);}return id;}
export function reminderActive(userId:string|null){try{return !!userId&&localStorage.getItem(ACTIVE_KEY)===userId;}catch{return false;}}
export async function reminderRequest(action:"enable"|"disable"|"sync"|"status",workouts?:WorkoutMap,signal?:AbortSignal){
 const clientVersion=nextVersion();const {data:{session}}=await supabase.auth.getSession();if(!session)throw Error("Sign in to enable workout reminders.");
 const response=await fetch("/api/workout-reminders",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+session.access_token},body:JSON.stringify({action,deviceId:deviceId(),clientVersion,items:workouts?buildReminderItems(workouts):undefined}),signal});
 const result=await response.json();if(!response.ok)throw Error(result.error||"Reminder sync failed.");
 if(action==="enable"||(action==="status"&&result.active))localStorage.setItem(ACTIVE_KEY,session.user.id);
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
