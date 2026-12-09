import type {AiProgram} from "./aiBuilder";
import {prescriptionDraft,validatePrescriptionLines} from "./structuredCoaching";
import {getDayEntries,type WorkoutEntry,type WorkoutMap} from "./storage";
import {defaultSchedule} from "./workoutSchedule";
function dateKey(d:Date){return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");}
/** Atomic append-only calendar import; no storage, network calls or automatic replacement. */
export function importAiCalendar(workouts:WorkoutMap,p:AiProgram,start:string,options:{isolated?:boolean;id?:()=>string}={}):{workouts:WorkoutMap;count:number}|{error:string}{
 if(!/^\d{4}-\d{2}-\d{2}$/.test(start))return {error:"Choose a valid calendar start date."};
 const anchor=new Date(start+"T12:00:00");if(!Number.isFinite(anchor.getTime())||dateKey(anchor)!==start)return {error:"Choose a valid calendar start date."};
 if(!Number.isInteger(p.weeks)||p.weeks<1||p.weeks>12||!Array.isArray(p.sessions)||!p.sessions.length||p.sessions.length>84)return {error:"Invalid program."};
 const next={...workouts},seen=new Set<number>();
 for(const s of p.sessions){
 if(!Number.isInteger(s.offset)||s.offset<0||s.offset>=p.weeks*7||seen.has(s.offset)||typeof s.title!=="string"||!s.title.trim()||!Array.isArray(s.exercises)||!s.exercises.length||!validatePrescriptionLines(s.exercises))return {error:"Invalid workout in this program. No workouts added."};seen.add(s.offset);
 const d=new Date(anchor);d.setDate(d.getDate()+s.offset);const date=dateKey(d),entries=getDayEntries(next,date);
 if(entries.length>=3)return {error:"Calendar is full on "+date+". No workouts added."};
 const entry:WorkoutEntry={...(options.isolated?{scheduledTime:null}:defaultSchedule(date)),id:options.id?options.id():crypto.randomUUID(),title:s.title,notes:"",mode:"structured",structured:{...prescriptionDraft(s.title,s.exercises),personalPlan:[...s.exercises]},completedAt:null,createdAt:new Date().toISOString()};
 next[date]={...next[date],entries:[...entries,entry]};
 }
 return {workouts:next,count:p.sessions.length};
}
