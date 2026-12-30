'use client';
import {useState} from 'react';
import Link from 'next/link';
import {CATALOG,DEFAULT,EQUIPMENT,LEVELS,LIMITS,alternatives,type Preference} from '../lib/challenge/catalog';
import {CAPABILITY_QUESTIONS,normalizeCapabilities,type Capabilities} from '../lib/challenge/capabilities';

export type Profile=Preference&{timezone:string;alias:string|null;public_rank:boolean;daily_email:boolean;daily_push:boolean};
export const initialProfile=():Profile=>({...DEFAULT,capabilities:normalizeCapabilities({}),timezone:Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC',alias:null,public_rank:false,daily_email:true,daily_push:true});
const equipLabel={bands:'Resistance bands',dumbbells:'Dumbbells',pullup_bar:'Pull-up bar'};
const limitLabel={floor:'Floor exercises',jumping:'Jumping / impact',knees:'Knee-heavy movements',wrists:'Weight on wrists / gripping',overhead:'Overhead movements',standing:'Standing exercises'};
const steps=['Your setup','Your movements','Preferences'];
const capitalize=(s:string)=>s[0].toUpperCase()+s.slice(1);

export default function ChallengePreferences({value,existing,onSave,busy}:{value:Profile;existing:boolean;onSave:(p:Profile)=>void;busy:boolean}){
 const [p,setP]=useState(()=>({...value,capabilities:normalizeCapabilities(value.capabilities)}));
 const [step,setStep]=useState(0),[kit,setKit]=useState(value.equipment.length>0);
 const capabilities=p.capabilities as Capabilities;
 const usable=alternatives(p,[]).length;
 function next(){if(step<2)setStep(step+1);else onSave({...p,capabilities:{...capabilities,pullup:!p.equipment.includes('pullup_bar')||capabilities.pullup==='assisted'&&!p.equipment.includes('bands')?'unsure':capabilities.pullup}});}
 return <form className="glc-panel glc-form" onSubmit={e=>{e.preventDefault();next();}}>
   <div className="glc-stepper" aria-label="Questionnaire progress">{steps.map((label,i)=><button type="button" key={label} aria-current={step===i?'step':undefined} disabled={!existing&&i>step} onClick={()=>setStep(i)}><span>{i<step?'✓':i+1}</span>{label}</button>)}</div>
   {step===0&&<>
     <h2>{existing?'Challenge preferences':'Make it yours'}</h2>
     <p>Five short activities each day, at your pace. No gym required.</p>
     <fieldset><legend>How active are you?</legend><div className="glc-levels">{LEVELS.map(level=><label key={level} className={p.level===level?'selected':''}><input type="radio" name="level" checked={p.level===level} onChange={()=>setP({...p,level})}/>{capitalize(level)}</label>)}</div><small>This sets the starting reps and time, not your score. You can change it later.</small></fieldset>
     <fieldset><legend>What can you use?</legend>
       <label className={'glc-choice'+(!kit?' selected':'')}><input type="radio" name="kit" checked={!kit} onChange={()=>{setKit(false);setP({...p,equipment:[]});}}/><span><strong>Bodyweight only</strong><small>Recommended · do your challenges almost anywhere.</small></span></label>
       <label className={'glc-choice'+(kit?' selected':'')}><input type="radio" name="kit" checked={kit} onChange={()=>setKit(true)}/><span><strong>Include equipment I have</strong><small>Optional variety; no extra XP or advantage.</small></span></label>
       {kit&&<div className="glc-kit">{EQUIPMENT.map(v=><label className="glc-option" key={v}><input type="checkbox" checked={p.equipment.includes(v)} onChange={e=>setP({...p,equipment:e.target.checked?[...p.equipment,v]:p.equipment.filter(x=>x!==v)})}/>{equipLabel[v]}</label>)}</div>}
     </fieldset>
   </>}
   {step===1&&<>
    <h2>What feels comfortable?</h2><p>You don't have to test yourself. Pick a variation you know you can do comfortably. Not sure? We'll start conservatively.</p>
    <div className="glc-assessment">{CAPABILITY_QUESTIONS.filter(q=>q.key!=='pullup'||p.equipment.includes('pullup_bar')).map(q=><label className="glc-question" key={q.key}><span><strong>{q.label}</strong><small>{q.hint}</small></span><select value={q.key==='pullup'&&capabilities.pullup==='assisted'&&!p.equipment.includes('bands')?'unsure':capabilities[q.key]} onChange={e=>setP({...p,capabilities:{...capabilities,[q.key]:e.target.value}})}><option value="unsure">Not sure / start easy</option>{q.options.filter(([v])=>q.key!=='pullup'||v!=='assisted'||p.equipment.includes('bands')).map(([v,label])=><option key={v} value={v}>{label}</option>)}</select></label>)}</div>
    <details className="glc-optional"><summary>Other movement limitations (optional)</summary><p>Exclude movements you prefer not to do.</p>{LIMITS.map(v=><label className="glc-option" key={v}><input type="checkbox" checked={p.limits.includes(v)} onChange={e=>setP({...p,limits:e.target.checked?[...p.limits,v]:p.limits.filter(x=>x!==v)})}/>{limitLabel[v]}</label>)}<details><summary>Exclude specific exercises</summary><div className="glc-exclusions">{CATALOG.map(f=><label className="glc-option" key={f.id}><input type="checkbox" checked={p.excluded.includes(f.id)} onChange={e=>setP({...p,excluded:e.target.checked?[...p.excluded,f.id]:p.excluded.filter(x=>x!==f.id)})}/>{f.name}</label>)}</div></details></details>
    {usable<5&&<p role="alert" className="glc-inline-warning">There are fewer than five compatible movements. Only change a selection if it's comfortable for you; otherwise you don't need to join yet.</p>}
   </>}
   {step===2&&<>
    <h2>Ready for your daily drop?</h2><p>New tasks at 5 AM, available until midnight. Everyone earns the same XP per activity.</p>
    <fieldset><legend>Daily reminders</legend><label className="glc-option"><input type="checkbox" checked={p.daily_email} onChange={e=>setP({...p,daily_email:e.target.checked})}/>Email me when a challenge drops</label><label className="glc-option"><input type="checkbox" checked={p.daily_push} onChange={e=>setP({...p,daily_push:e.target.checked})}/>Send a push alert when a challenge drops</label><small>Push requires a registered device. <Link href="/settings">Manage device notifications</Link>.</small></fieldset>
    <fieldset><legend>Your daily time zone</legend><label className="glc-field">Time zone<input value={p.timezone} disabled={existing} onChange={e=>setP({...p,timezone:e.target.value})} required/></label><small>Fixed after joining for fair daily scoring.</small></fieldset>
    <fieldset><legend>Leaderboard (optional)</legend><label className="glc-option"><input type="checkbox" checked={p.public_rank} onChange={e=>setP({...p,public_rank:e.target.checked})}/>Show my challenge username and scores</label>{p.public_rank&&<label className="glc-field">Challenge username<input autoComplete="off" value={p.alias??''} minLength={3} maxLength={24} pattern="[A-Za-z0-9_]{3,24}" required onChange={e=>setP({...p,alias:e.target.value})}/></label>}<small>Your email and activity history stay private.</small></fieldset>
    {existing&&<p>Changes apply to future days. You can swap an unfinished activity today.</p>}
    {usable<5&&<p role="alert" className="glc-inline-warning">Not enough compatible activities. Review your movement choices before continuing.</p>}
   </>}
   <div className="glc-form-actions">{step>0&&<button type="button" onClick={()=>setStep(step-1)}>Back</button>}<button className="glc-primary" disabled={busy||(step===0&&kit&&!p.equipment.length)||(step>=1&&usable<5)}>{busy?'Saving…':step<2?'Continue':existing?'Save preferences':'Join the daily challenge'}</button></div>
 </form>;
}
