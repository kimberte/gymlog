'use client';
import {useEffect,useRef,useState} from 'react';
import ChallengeIcon from './ChallengeIcon';
import {activityDisplayName,adjustmentLabel,replacementOptions,type Activity,type Preference} from '../lib/challenge/catalog';
import {activityTimerKey,advanceCountdown,countdownDisplay,createCountdown,exerciseHowToUrl,pauseCountdown,resetCountdown,startCountdown,timedTarget,timerBlocksAnother,type Countdown} from '../lib/challenge/activityTools';

type Day={day:string;tasks:Activity[];mask:number;revision:number};
type Props={day:Day;profile:Preference;busy:boolean;onComplete:(slot:number,done:boolean)=>Promise<boolean>;onSwap:(slot:number,activityId:string)=>Promise<boolean>};

function TimerPanel({timer,name,disabled,onChange,onClose}:{timer:Countdown;name:string;disabled:boolean;onChange:(next:Countdown)=>void;onClose:()=>void}){
 const {phase,side,target,remainingMs}=timer;
 const status=phase==='between'?'Switch sides':phase==='done'?'Time’s up!':phase==='paused'?'Paused':phase==='running'?'Timer running':'Ready';
 const progress=phase==='done'?100:Math.max(0,Math.min(100,(1-remainingMs/(target.seconds*1000))*100));
 return <div className={'glc-timer-panel'+(phase==='done'||phase==='between'?' glc-timer-finished':'')} aria-label={name+' countdown'}>
  <div className="glc-timer-top">
   <div><strong>{status}</strong>{target.sides===2&&<small>Side {side} of 2</small>}</div>
   <span className="glc-timer-count" role="timer" aria-label="Time remaining">{countdownDisplay(remainingMs)}</span>
  </div>
  <div className="glc-timer-track" aria-hidden="true"><div style={{width:progress+'%'}}/></div>
  {phase==='between'&&<p role="status">First side finished. Get comfortable, then start the other side.</p>}
  {phase==='done'&&<p role="status">Timer complete. Check off the activity when you’ve finished.</p>}
  <div className="glc-timer-actions">
   {phase==='running'?<button type="button" disabled={disabled} className="glc-primary" onClick={()=>onChange(pauseCountdown(timer,Date.now()))}><ChallengeIcon name="pause"/>Pause</button>:phase!=='done'?<button type="button" disabled={disabled} className="glc-primary" onClick={()=>onChange(startCountdown(timer,Date.now()))}><ChallengeIcon name="play"/>{phase==='paused'?'Resume':phase==='between'?'Start side 2':'Start'}</button>:null}
   <button type="button" disabled={disabled} onClick={()=>onChange(resetCountdown(timer))}><ChallengeIcon name="reset"/>Reset</button>
   <button type="button" disabled={disabled} onClick={onClose}><ChallengeIcon name="close"/>Close</button>
  </div>
 </div>;
}

export default function ChallengeActivities({day,profile,busy,onComplete,onSwap}:Props){
 const [swap,setSwap]=useState<number|null>(null),[replacement,setReplacement]=useState(''),[timer,setTimer]=useState<Countdown|null>(null);
 // Ignore a timer immediately when the day's assignment changes or is checked off.
 const activeSlot=timer?day.tasks.findIndex((a,i)=>activityTimerKey(day.day,i,a)===timer.key&&!(day.mask&(1<<i))):-1;
 const activeTimer=activeSlot>=0?timer:null;
 const signal=useRef('');
 useEffect(()=>{if(timer&&activeSlot<0)setTimer(null);},[timer,activeSlot]);
 useEffect(()=>{
  if(activeTimer?.phase!=='running')return;
  const tick=()=>setTimer(old=>old?advanceCountdown(old,Date.now()):old);
  tick();const id=window.setInterval(tick,150);
  document.addEventListener('visibilitychange',tick);window.addEventListener('focus',tick);
  return()=>{window.clearInterval(id);document.removeEventListener('visibilitychange',tick);window.removeEventListener('focus',tick);};
 },[activeTimer?.key,activeTimer?.phase]);
 useEffect(()=>{
  if(activeTimer?.phase==='running'){signal.current='';return;}
  if(activeTimer?.phase!=='between'&&activeTimer?.phase!=='done')return;
  const key=activeTimer.key+':'+activeTimer.phase;
  if(signal.current===key)return;signal.current=key;
  // Optional local haptic feedback; the visual completion state is always shown.
  try{if(typeof navigator.vibrate==='function')navigator.vibrate(180);}catch{}
 },[activeTimer?.key,activeTimer?.phase]);
 return <div className="glc-tasks">{day.tasks.map((activity,i)=>{
  const checked=!!(day.mask&(1<<i)),options=replacementOptions(profile,day.tasks,i),target=timedTarget(activity.target);
  const isTimerHere=activeSlot===i&&!!activeTimer;
  const otherTimerBusy=!isTimerHere&&timerBlocksAnother(activeTimer);
  return <article key={i} className={'glc-task'+(checked?' checked':'')}>
   <label className="glc-task-main"><input type="checkbox" checked={checked} disabled={busy} onChange={e=>void onComplete(i,e.target.checked)}/><div><strong>{activityDisplayName(activity)}</strong><span>{activity.target}</span></div><span className="glc-task-xp">{checked?'20 XP':'+20 XP'}</span></label>
   <div className="glc-task-tools">
    <a className="glc-howto" href={exerciseHowToUrl(activity)} target="_blank" rel="noopener noreferrer" aria-label={'Find how to perform ' +activityDisplayName(activity)+' on YouTube (opens in new tab)'}><ChallengeIcon name="video"/> <span>How to</span><ChallengeIcon name="external"/></a>
    {!checked&&<button type="button" className="glc-swap" disabled={busy||!options.length} aria-expanded={swap===i} onClick={()=>{setSwap(swap===i?null:i);setReplacement('');}}>{swap===i?'Cancel':'Swap'}</button>}
    {target&&!checked&&!isTimerHere&&<button type="button" className="glc-start-timer" disabled={busy||otherTimerBusy} aria-label={'Start '+activity.target+' timer for '+activityDisplayName(activity)} title={otherTimerBusy?'Finish, reset or close the other timer first':undefined} onClick={()=>{setSwap(null);setReplacement('');setTimer(startCountdown(createCountdown(activityTimerKey(day.day,i,activity),target),Date.now()));}}><ChallengeIcon name="clock"/>Start timer</button>}
   </div>
   {isTimerHere&&activeTimer&&<TimerPanel timer={activeTimer} name={activityDisplayName(activity)} disabled={busy} onChange={setTimer} onClose={()=>setTimer(null)}/>}
   {swap===i&&!checked&&<div className="glc-swap-form"><label>Choose an alternative<select value={replacement} onChange={e=>setReplacement(e.target.value)}><option value="">Choose a variation or movement</option>{options.some(a=>a.family===activity.family)&&<optgroup label="Same movement · change difficulty">{options.filter(a=>a.family===activity.family).map(a=><option value={a.id} key={a.id}>{adjustmentLabel(activity,a)} · {activityDisplayName(a)} · {a.target}</option>)}</optgroup>}{options.some(a=>a.family!==activity.family)&&<optgroup label="Other compatible movements">{options.filter(a=>a.family!==activity.family).map(a=><option value={a.id} key={a.id}>{activityDisplayName(a)} · {a.target}</option>)}</optgroup>}</select></label><small>Choose a comfortable variation for today. Your XP stays the same.</small><button type="button" className="glc-primary" disabled={busy||!replacement} onClick={async()=>{if(await onSwap(i,replacement)){setSwap(null);setReplacement('');}}}>Replace activity</button></div>}
  </article>;
 })}</div>;
}
