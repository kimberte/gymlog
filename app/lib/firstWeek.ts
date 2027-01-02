import type { WorkoutMap } from "./storage";

export function dateKey(d=new Date()){
  return [String(d.getFullYear()),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");
}
export function plusDays(day:string,n:number){
  const d=new Date(day+"T12:00:00");
  d.setDate(d.getDate()+n);
  return dateKey(d);
}
export const batchOf=(id:string)=>/^program_(\d+_[a-f0-9]+)_\d+$/.exec(id)?.[1];
export function planProgress(workouts:WorkoutMap,batch:string,today:string){
  const sessions=Object.entries(workouts).flatMap(([date,day])=>
    (day.entries||[]).filter(e=>batchOf(e.id)===batch).map(e=>({date,id:e.id,title:e.title,
      done:!!e.completedAt,time:e.scheduledTime,completed:e.completedAt?dateKey(new Date(e.completedAt)):""}))
  ).sort((a,b)=>a.date.localeCompare(b.date));
  if(!sessions.length)return null;
  const done=sessions.filter(s=>s.done);
  const week=done.filter(s=>s.completed>=plusDays(today,-6)&&s.completed<=today).length;
  const pending=sessions.filter(s=>!s.done);
  const next=pending.find(s=>s.date>=today)??pending.at(-1);
  const missed=!done.length && sessions[0].date<today && !pending.some(s=>s.date===today);
  return {sessions,done:done.length,week,next,missed,first:sessions[0],last:sessions[sessions.length-1]};
}

// Compare only fully observed 7-day windows, including the verification date.
// A repeat is a different calendar day. Daily engagement cannot count sets or sessions.
export function activationReport(
  days:Map<string,string>, events:{user_id:string;day:string;stage:string}[]|null,
  start:string|null, today:string
){
  if(!events||!start)return null;
  const completed=new Map<string,Set<string>>();
  let eligible=0,pending=0,first=0,repeat=0,untracked=0;
  for(const e of events){
    const day=days.get(e.user_id);
    if(!day||e.stage!=="workout_completed"||e.day<day||e.day>plusDays(day,6))continue;
    const dates=completed.get(e.user_id)??new Set<string>();
    dates.add(e.day);
    completed.set(e.user_id,dates);
  }
  for(const [id,day] of days){
    if(day<start){untracked++;continue}
    if(plusDays(day,6)>=today){pending++;continue}
    eligible++;
    const count=completed.get(id)?.size??0;
    if(count)first++;
    if(count>1)repeat++;
  }
  return {eligible,pending,first,repeat,untracked};
}
