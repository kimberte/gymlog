import type {WorkoutEntry,WorkoutMap} from "./storage";
export type WorkoutSchedule = { weekdays: Record<string,string>; reminderMinutes:number|null };
const KEY="gym-log-workout-schedule-v1";
export const reminderOptions=[0,15,30,60,120] as const;
export function validWorkoutTime(v:unknown):v is string {return typeof v==="string"&&/^([01]\d|2[0-3]):[0-5]\d$/.test(v);}
export function validReminder(v:unknown):v is number {return typeof v==="number"&&(reminderOptions as readonly number[]).includes(v);}
export function loadWorkoutSchedule():WorkoutSchedule {
 const fallback={weekdays:{},reminderMinutes:30};
 try{const raw=JSON.parse(localStorage.getItem(KEY)||"null");if(!raw)return fallback;
 const weekdays:Record<string,string>={};for(let i=0;i<7;i++){if(validWorkoutTime(raw.weekdays?.[i]))weekdays[i]=raw.weekdays[i];}
 return {weekdays,reminderMinutes:raw.reminderMinutes===null?null:validReminder(raw.reminderMinutes)?raw.reminderMinutes:30};}catch{return fallback;}
}
export function saveWorkoutSchedule(value:WorkoutSchedule){localStorage.setItem(KEY,JSON.stringify(value));window.dispatchEvent(new Event("gym-log-schedule-changed"));}
export function defaultSchedule(date:string):Pick<WorkoutEntry,"scheduledTime"|"reminderMinutes"> {
 if(typeof window==="undefined")return {};
 const weekday=new Date(date+"T12:00:00").getDay(),prefs=loadWorkoutSchedule();
 const time=prefs.weekdays[weekday];return {scheduledTime:time||null};
}
export function formatWorkoutTime(time?:string|null){if(!validWorkoutTime(time))return "";const [h,m]=time.split(":").map(Number);return (h%12||12)+":"+String(m).padStart(2,"0")+(h<12?" AM":" PM");}
export function copiedSchedule(entry:WorkoutEntry,date:string){const preferred=defaultSchedule(date);return {scheduledTime:preferred.scheduledTime||entry.scheduledTime||null,reminderMinutes:entry.reminderMinutes};}
export function moveWorkoutDates(workouts:WorkoutMap,dates:string[],start:string,entryId?:string):{workouts:WorkoutMap}|{error:string}{
 const sources=[...new Set(dates)].sort();if(!sources.length||!/^\d{4}-\d{2}-\d{2}$/.test(start))return {error:"Choose a destination date."};
 const anchor=new Date(sources[0]+"T00:00:00Z").getTime(),dest=new Date(start+"T00:00:00Z").getTime();if(!Number.isFinite(anchor)||!Number.isFinite(dest))return {error:"Choose a valid date."};
 if(dest===anchor)return {error:"Choose a different date."};
 const selected=sources.map(date=>({date,entries:(workouts[date]?.entries||[]).filter(e=>!entryId||e.id===entryId),target:new Date(dest+(new Date(date+"T00:00:00Z").getTime()-anchor)).toISOString().slice(0,10)}));
 if(!selected.some(x=>x.entries.length))return {error:"No workouts selected."};
 if(selected.some(x=>x.entries.some(e=>e.id.startsWith("trainer_")||e.completedAt)))return {error:"Completed or trainer-assigned workouts cannot be moved. Ask your trainer to reschedule an assignment."};
 const next=structuredClone(workouts);for(const x of selected){if(next[x.date])next[x.date].entries=next[x.date].entries.filter(e=>!x.entries.some(a=>a.id===e.id));}
 for(const x of selected){if(!x.entries.length)continue;const day=next[x.target]||{entries:[]};if(day.entries.length+x.entries.length>3)return {error:"Destination exceeds 3 workouts per day. Choose another date."};
 const ids=new Set(day.entries.map(e=>e.id));const moved=x.entries.map(e=>{let id=e.id;if(ids.has(id))id="w_"+crypto.randomUUID();ids.add(id);return {...e,id,updatedAt:new Date().toISOString()};});next[x.target]={...day,entries:[...day.entries,...moved]};}
 return {workouts:next};
}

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
