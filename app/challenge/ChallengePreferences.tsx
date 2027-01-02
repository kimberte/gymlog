'use client';
import {useState} from 'react';
import Link from 'next/link';
import ChallengeIcon from './ChallengeIcon';
import ChallengeAvatar from './ChallengeAvatar';
import {AVATAR_COUNT,avatarIndex} from '../lib/challenge/game';
import {CATALOG,DEFAULT,EQUIPMENT,LEVELS,LIMITS,alternatives,type Preference} from '../lib/challenge/catalog';
import {CAPABILITY_QUESTIONS,capabilityDefaults,normalizeCapabilities,type CapabilityKey} from '../lib/challenge/capabilities';

export type Profile=Preference&{timezone:string;alias:string|null;public_rank:boolean;daily_email:boolean;daily_push:boolean;evening_reminder:boolean;avatar:number|null};
export const initialProfile=():Profile=>({...DEFAULT,capabilities:{},timezone:Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC',alias:null,public_rank:false,daily_email:true,daily_push:true,evening_reminder:true,avatar:null});
const equipLabel={bands:'Resistance bands',dumbbells:'Dumbbells',pullup_bar:'Pull-up bar'};
const limitLabel={floor:'Floor exercises',jumping:'Jumping / impact',knees:'Knee-heavy movements',wrists:'Weight on wrists / gripping',overhead:'Overhead movements',standing:'Standing exercises'};
const levelDescription={beginner:'Easy variations',intermediate:'Moderate targets',advanced:'Full movements',expert:'Higher targets'};
const capitalize=(s:string)=>s[0].toUpperCase()+s.slice(1);

export default function ChallengePreferences({value,existing,onSave,busy}:{value:Profile;existing:boolean;onSave:(p:Profile)=>void;busy:boolean}){
 const [p,setP]=useState(()=>({...value,capabilities:normalizeCapabilities(value.capabilities)}));
 const [step,setStep]=useState(0),[kit,setKit]=useState(value.equipment.length>0),[customize,setCustomize]=useState(false);
 const defaults=capabilityDefaults(p.level),capabilities=normalizeCapabilities(p.capabilities);
 const customCount=Object.keys(capabilities).length+p.limits.length+p.excluded.length;
 const usable=alternatives(p,[]).length;
 const invalidKit=kit&&!p.equipment.length;
 function changeCapability(key:CapabilityKey,value:string){const next={...capabilities};if(value==='default')delete next[key];else next[key]=value;setP({...p,capabilities:next});}
 function resetMovements(){setP({...p,capabilities:{},limits:[],excluded:[]});}
 function submit(){if(!existing&&step===0){setStep(1);return;}onSave({...p,capabilities:existing||customize?capabilities:{}});}
 const avatars=<fieldset className="glc-avatar-field"><legend>Your avatar (optional)</legend><div className="glc-avatar-picker" aria-label="Choose your challenge avatar">{Array.from({length:AVATAR_COUNT},(_,i)=><button type="button" key={i} aria-label={'Avatar '+(i+1)} aria-pressed={avatarIndex(p.avatar,p.alias??'gym-log')===i} onClick={()=>setP({...p,avatar:i})}><ChallengeAvatar index={i}/></button>)}</div><small>Choose a look for your challenge profile. If you join community ranks, this avatar appears with your username.</small></fieldset>;
 const setup=<>
     <fieldset><legend>Experience level</legend><div className="glc-levels">{LEVELS.map(level=><label key={level} className={p.level===level?'selected':''}><input type="radio" name="level" checked={p.level===level} onChange={()=>setP({...p,level})}/><span><strong>{capitalize(level)}</strong><small>{levelDescription[level]}</small></span></label>)}</div><small>Adjust the exercises or difficulty any day. Everyone earns the same XP.</small></fieldset>
     <fieldset><legend>Equipment</legend>
       <label className={'glc-choice'+(!kit?' selected':'')}><input type="radio" name="kit" checked={!kit} onChange={()=>{setKit(false);setP({...p,equipment:[]});}}/><span><strong>Bodyweight only</strong><small>Recommended · no fitness equipment required</small></span></label>
       <label className={'glc-choice'+(kit?' selected':'')}><input type="radio" name="kit" checked={kit} onChange={()=>setKit(true)}/><span><strong>Include equipment I have</strong><small>Bands, dumbbells or pull-up bar only</small></span></label>
       {kit&&<div className="glc-kit">{EQUIPMENT.map(v=><label className="glc-option" key={v}><input type="checkbox" checked={p.equipment.includes(v)} onChange={e=>setP({...p,equipment:e.target.checked?[...p.equipment,v]:p.equipment.filter(x=>x!==v)})}/>{equipLabel[v]}</label>)}</div>}
     </fieldset>
 </>;
 const movements=<>
   <p>These start at your {capitalize(p.level)} level. Only change the things you need to. Choose variations you know you can do comfortably; saved limits also apply to daily swaps.</p>
   <div className="glc-assessment">{CAPABILITY_QUESTIONS.filter(q=>q.key!=='pullup'||p.equipment.includes('pullup_bar')).map(q=>{
    const options=q.options.filter(([v])=>q.key!=='pullup'||v!=='assisted'||p.equipment.includes('bands'));
    const defaultLabel=options.find(([v])=>v===defaults[q.key])?.[1]??'Skip unless suitable equipment is available';
    const saved=capabilities[q.key];const unavailable=saved&&saved!=='unsure'&&!options.some(([v])=>v===saved);
    return <label className="glc-question" key={q.key}><span><strong>{q.label}</strong><small>{q.hint}</small></span><select value={saved??'default'} onChange={e=>changeCapability(q.key,e.target.value)}><option value="default">Level default · {defaultLabel}</option><option value="unsure">Not sure / start easy</option>{unavailable&&<option value={saved}>Saved preference (equipment unavailable)</option>}{options.map(([v,label])=><option key={v} value={v}>{label}</option>)}</select></label>;
   })}</div>
   <details className="glc-optional"><summary><span>Other movement limitations (optional)</span><ChallengeIcon name="chevron"/></summary><p>Exclude movements you prefer not to do.</p>{LIMITS.map(v=><label className="glc-option" key={v}><input type="checkbox" checked={p.limits.includes(v)} onChange={e=>setP({...p,limits:e.target.checked?[...p.limits,v]:p.limits.filter(x=>x!==v)})}/>{limitLabel[v]}</label>)}<details className="glc-exercise-exclusions"><summary><span>Exclude specific exercises</span><ChallengeIcon name="chevron"/></summary><div className="glc-exclusions">{CATALOG.map(f=><label className="glc-option" key={f.id}><input type="checkbox" checked={p.excluded.includes(f.id)} onChange={e=>setP({...p,excluded:e.target.checked?[...p.excluded,f.id]:p.excluded.filter(x=>x!==f.id)})}/>{f.name}</label>)}</div></details></details>
   {customCount>0&&<button type="button" className="glc-reset-movements" onClick={resetMovements}>Reset movement preferences to level defaults</button>}
 </>;
 const preferences=<>
    <fieldset><legend>Daily notifications</legend><label className="glc-option"><input type="checkbox" checked={p.daily_email} onChange={e=>setP({...p,daily_email:e.target.checked})}/>Email alerts</label><label className="glc-option"><input type="checkbox" checked={p.daily_push} onChange={e=>setP({...p,daily_push:e.target.checked})}/>Push alerts</label><label className="glc-option"><input type="checkbox" checked={p.evening_reminder!==false} onChange={e=>setP({...p,evening_reminder:e.target.checked})}/>Remind me at 5 PM if my challenge is incomplete</label><small>New challenges drop at 5 AM local time; the optional evening reminder uses your selected alert channels. Push requires a registered device. <Link href="/settings">Manage device notifications</Link>.</small></fieldset>
    <fieldset><legend>Your daily time zone</legend><label className="glc-field">Time zone<input value={p.timezone} disabled={existing} onChange={e=>setP({...p,timezone:e.target.value})} required/></label><small>Fixed after joining for fair daily scoring.</small></fieldset>
    <fieldset><legend>Leaderboard (optional)</legend><label className="glc-option"><input type="checkbox" checked={p.public_rank} onChange={e=>setP({...p,public_rank:e.target.checked})}/>Show my challenge username and scores</label>{p.public_rank&&<label className="glc-field">Challenge username<input autoComplete="off" value={p.alias??''} minLength={3} maxLength={24} pattern="[A-Za-z0-9_]{3,24}" required onChange={e=>setP({...p,alias:e.target.value})}/></label>}<small>Your email and activity history stay private.</small></fieldset>
 </>;
 return <form className="glc-panel glc-form" onSubmit={e=>{e.preventDefault();if(!busy&&!invalidKit&&(step===0&&!existing||usable>=5))submit();}}>
   {!existing&&<div className="glc-setup-progress" aria-label="Questionnaire progress"><div><strong>{step===0?'Your setup':'Final preferences'}</strong><span>Step {step+1} of 2</span></div><div className="glc-setup-track" role="progressbar" aria-label="Questionnaire step" aria-valuemin={0} aria-valuemax={2} aria-valuenow={step+1}><span style={{width:(step+1)*50+'%'}}/></div></div>}
   {(existing||step===0)&&<>
    <h2>{existing?'Challenge preferences':'Make it yours'}</h2>
    <p>Pick the level and equipment that work for you.</p>
    {existing&&avatars}{setup}
   </>}
   {existing&&<details className="glc-optional glc-movement-preferences"><summary><span>What feels comfortable?</span><small>{customCount?customCount+' custom choices':'Using level defaults'}</small><ChallengeIcon name="chevron"/></summary>{movements}</details>}
   {(existing||step===1)&&<>
    {!existing&&<><h2>Ready for your daily drop?</h2><p>New tasks at 5 AM, available until midnight. Everyone earns the same XP per activity.</p></>}
    {!existing&&avatars}{preferences}
    {!existing&&<fieldset><legend>Movement preferences (optional)</legend>
       <label className={'glc-choice'+(!customize?' selected':'')}><input type="radio" name="customize" checked={!customize} onChange={()=>{setCustomize(false);resetMovements();}}/><span><strong>No, use my {capitalize(p.level)} defaults</strong><small>Adjust activities whenever you need to.</small></span></label>
       <label className={'glc-choice'+(customize?' selected':'')}><input type="radio" name="customize" checked={customize} onChange={()=>setCustomize(true)}/><span><strong>Customize movements</strong><small>Set variations and exclusions.</small></span></label>
       {customize&&<div className="glc-movement-onboarding"><h3>What feels comfortable?</h3>{movements}</div>}
    </fieldset>}
    {existing&&<p>Changes apply to future challenges.</p>}
    {usable<5&&<p role="alert" className="glc-inline-warning">There are fewer than five compatible movements. Only change a selection if it's comfortable for you; otherwise you don't need to join yet.</p>}
   </>}
   <div className="glc-form-actions">{!existing&&step>0&&<button type="button" onClick={()=>setStep(0)}>Back</button>}<button className="glc-primary" disabled={busy||invalidKit||((existing||step===1)&&usable<5)}>{busy?'Saving…':existing?'Save preferences':step===0?'Continue':'Join the daily challenge'}</button></div>
 </form>;
}
