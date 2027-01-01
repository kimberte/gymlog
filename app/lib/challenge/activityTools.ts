import {activityDisplayName,type Activity} from './catalog';

// Match the prescribed duration, not Activity.seconds (which is an estimated
// exercise slot length and also exists for repetition-based activities).
export type TimedTarget={seconds:number;sides:1|2};
export function timedTarget(target:string):TimedTarget|null{
 const match=target.trim().match(/^(\d+)\s*(sec(?:ond)?s?|min(?:ute)?s?)(\s+per\s+side)?$/i);
 if(!match)return null;
 const seconds=Number(match[1])*(match[2].toLowerCase().startsWith('min')?60:1);
 if(!Number.isSafeInteger(seconds)||seconds<=0||seconds>600)return null;
 return {seconds,sides:match[3]?2:1};
}
// Keep the same new-tab YouTube-search approach used on Gym Log exercise pages.
// Use the actual assigned variation, not the generic movement family.
export function exerciseHowToUrl(activity:Pick<Activity,'name'|'family'|'equipment'>){
 const name=activityDisplayName(activity);
 const search=activity.family==='seated-leg'?'Seated knee straightening from a chair no weights':name;
 const equipment=activity.equipment.length?'':' bodyweight no gym equipment';
 return 'https://www.youtube.com/results?search_query='+encodeURIComponent(search+equipment+' exercise proper form tutorial');
}
export function activityTimerKey(day:string,slot:number,activity:Pick<Activity,'id'|'target'>){return JSON.stringify([day,slot,activity.id,activity.target]);}
export type Countdown={
 key:string;target:TimedTarget;side:1|2;phase:'ready'|'running'|'paused'|'between'|'done';remainingMs:number;deadline:number|null;
};
export function createCountdown(key:string,target:TimedTarget):Countdown{return {key,target,side:1,phase:'ready',remainingMs:target.seconds*1000,deadline:null};}
export function advanceCountdown(timer:Countdown,now:number):Countdown{
 if(timer.phase!=='running'||timer.deadline===null)return timer;
 const left=Math.max(0,timer.deadline-now);
 if(left>0)return left===timer.remainingMs?timer:{...timer,remainingMs:left};
 // A per-side target stops here so the member has time to reposition.
 if(timer.target.sides===2&&timer.side===1)return {...timer,side:2,phase:'between',remainingMs:timer.target.seconds*1000,deadline:null};
 return {...timer,phase:'done',remainingMs:0,deadline:null};
}
export function startCountdown(timer:Countdown,now:number):Countdown{
 if(!['ready','paused','between'].includes(timer.phase))return timer;
 return {...timer,phase:'running',deadline:now+timer.remainingMs};
}
export function pauseCountdown(timer:Countdown,now:number):Countdown{
 if(timer.phase!=='running')return timer;
 const current=advanceCountdown(timer,now);
 return current.phase==='running'?{...current,phase:'paused',deadline:null}:current;
}
export function resetCountdown(timer:Countdown){return createCountdown(timer.key,timer.target);}
export function countdownDisplay(milliseconds:number){const total=Math.max(0,Math.ceil(milliseconds/1000));return String(Math.floor(total/60)).padStart(2,'0')+':'+String(total%60).padStart(2,'0');}
export function timerBlocksAnother(timer:Countdown|null){return !!timer&&['running','paused','between'].includes(timer.phase);}
