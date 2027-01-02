"use client";

import Link from "next/link";
import {trackActivation} from "../../lib/activation";
import { ImportOwner } from "../../components/ConsumerAccess";
import { supabase } from "../../lib/supabaseClient";
import { event as measure } from "../../lib/gtag";
import {collectionFor,dimensions,programTarget,readTarget,recordImport,validDate} from "../../lib/programJourney";
import { useContext, useMemo, useState, useEffect } from "react";
import { useParams } from "next/navigation";
import { getSeoTemplateBySlug } from "../../lib/seoWorkoutTemplates";
import { getProgram } from "../../lib/programs";
import { loadWorkouts, loadDefaultWorkoutMode, type DefaultWorkoutMode } from "../../lib/storage";
import {defaultSchedule,validWorkoutTime,loadWorkoutSchedule,formatWorkoutTime} from "../../lib/workoutSchedule";
import { getProgramWorkouts } from "../../workout-programs/programWorkouts";
import { structuredProgramImport } from "../../lib/structuredProgramImport";
import {formatProgramPrescription} from "../../lib/structuredCoaching";
import styles from "./import-template.module.css";
import { FOUNDER_SPECIAL_V2_WORKOUTS } from "../../workout-programs/founderSpecialV2";
import { FOUNDER_SPECIAL_WORKOUTS } from "../../workout-programs/founderSpecial";

function toDateInputValue(date: Date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function addDays(dateString: string, days: number) {
  const d = new Date(`${dateString}T12:00:00`);
  d.setDate(d.getDate() + days);
  return toDateInputValue(d);
}

export default function ImportTemplatePage() {
  const owner=useContext(ImportOwner);
  const params = useParams<{ slug: string }>();
  const slug = String(params?.slug || "");
  const template = useMemo(() => getSeoTemplateBySlug(slug), [slug]);
  const program = useMemo(() => getProgram(slug), [slug]);
  const days = useMemo(()=>{if(slug==="gym-log-founder-special-v2")return FOUNDER_SPECIAL_V2_WORKOUTS;if(slug==="gym-log-founder-special")return FOUNDER_SPECIAL_WORKOUTS;if(!program)return template?template.days.map(d=>({...d,day:d.name,guidance:d.notes||""})):[];return getProgramWorkouts(program).map((d,i)=>({...d,offsetDays:"offsetDays" in d&&typeof d.offsetDays==="number"?d.offsetDays:Math.floor(i/Math.max(1,program.days))*7+Math.floor((i%Math.max(1,program.days))*7/Math.max(1,program.days))}));},[slug,program,template]);
  const name = program?.name ?? template?.name ?? "Workout Program";
  const description = program?.description ?? template?.shortDescription ?? "Import this workout program into Gym Log.";
  const [startDate, setStartDate] = useState(() => toDateInputValue(new Date()));
  const [status, setStatus] = useState<string>("");
  const [format,setFormat]=useState<DefaultWorkoutMode>("structured");
  const [busy,setBusy]=useState(false);
  const [time,setTime]=useState("");
  const [lead,setLead]=useState<number|null>(null);
  useEffect(()=>{if(owner)setLead(loadWorkoutSchedule().reminderMinutes)},[owner]);
  const [collection,setCollection]=useState("");
  useEffect(()=>{
    const target=readTarget(location.pathname+location.search);
    const start=new URLSearchParams(location.search).get("start");
    if(start&&validDate(start))setStartDate(start);
    if(owner&&!program)setFormat(loadDefaultWorkoutMode());
    const source=target?.collection||collectionFor(slug);
    setCollection(source);
    if(program)try{measure("program_schedule_view",{...dimensions(slug,source),account_state:owner?"verified":"guest"})}catch{}
  },[slug,owner,program]);
  const ready=validDate(startDate);
  const next=programTarget(slug,startDate,collection);
  const account=(mode:string)=>"/account?mode="+mode+"&next="+encodeURIComponent(next);
  function labelFor(offset:number){
    if(!ready)return "Choose a start date";
    return new Date(addDays(startDate,offset)+"T12:00:00").toLocaleDateString("en-CA",{weekday:"short",month:"short",day:"numeric",year:"numeric"});
  }
  const prepared=useMemo(()=>days.map(day=>{const original=[day.focus,day.exercises.map(formatProgramPrescription).join("\n"),day.guidance||"",`Imported from Gym Log workout program: ${name}`].filter(Boolean).join("\n\n");return {day,original,converted:format==="structured"?structuredProgramImport(day.day,day.exercises,original):null};}),[days,format,name]);
  const needsReview=prepared.filter(x=>x.converted?.review).length;

  async function handleImport() {
    if(busy||!owner||!ready)return;
    if (!days.length) { setStatus("Program not found. Please return to the workout library."); return; }
    if(!/^\d{4}-\d{2}-\d{2}$/.test(startDate)||!Number.isFinite(new Date(startDate+"T12:00:00").getTime())){setStatus("Choose a valid start date.");return;}
    setBusy(true);
    try {
      const {data,error}=await supabase.auth.getSession();
      if(error||!data.session?.user.email_confirmed_at||data.session.user.id!==owner||
         localStorage.getItem("gym-log-workouts-owner")!==owner){
        setStatus("Your session changed. Reload this page and sign in again.");setBusy(false);return;
      }
      const existing = loadWorkouts();
      const batch=Date.now()+"_"+Math.random().toString(16).slice(2);
      let firstId="";
      const next = { ...(existing || {}) } as Record<string, any>;
      const now = new Date().toISOString();
      const importedDates: string[] = [];
      prepared.forEach(({day,original,converted}, dayIndex) => {
        const date = addDays(startDate, day.offsetDays);
        const current = next[date] && Array.isArray(next[date].entries) ? next[date] : { entries: [] };
        const available = Math.max(0, 3 - current.entries.length);
        if (available === 0) return;
        const entry = { id: `program_${batch}_${dayIndex}`, title: day.day, notes: converted?.notes??original, mode:format, ...(converted?{structured:converted.structured}:{}), ...defaultSchedule(date),...(program&&validWorkoutTime(time)?{scheduledTime:time}:{}),completedAt:null, createdAt: now, updatedAt: now };
        next[date] = { ...current, entries: [...current.entries, entry].slice(0, 3) };
        if(!firstId)firstId=entry.id;
        importedDates.push(date);
      });
      if(!importedDates.length){setStatus("No available workout slots. Choose another start date.");setBusy(false);return;}
      if(importedDates.length<days.length&&!window.confirm(`Only ${importedDates.length} of ${days.length} sessions fit. Import these and skip full dates?`)){setBusy(false);return;}
      if(localStorage.getItem("gym-log-workouts-owner")!==owner)throw new Error("Account changed");
      localStorage.setItem("gym-log-workouts", JSON.stringify(next));
      if(program){
        recordImport(batch,slug,collection,firstId);
        try{
          localStorage.setItem("gl-plan-name:"+batch,slug);
          localStorage.setItem("gl-current-plan:"+owner,batch);
        }catch{ /* Optional progress tips must never interrupt a saved import. */ }
        try{measure("program_import_success",{...dimensions(slug,collection),workout_format:format,session_count:importedDates.length})}catch{}
      }
      localStorage.removeItem("gym-log-template-import-pending");
      void trackActivation("program_imported");
      setStatus(`Imported ${importedDates.length} workout day${importedDates.length === 1 ? "" : "s"}. Opening Gym Log…`);
      window.setTimeout(() => { window.location.replace(`/?imported=1&start=${importedDates[0]}${program?"&workoutDate="+importedDates[0]:""}`); }, 150);
    } catch { setStatus("Import failed. Please try again."); setBusy(false); }
  }

  if (!days.length) {
    return (
      <main className={styles.page}>
        <nav className="programs-nav"><Link href="/workout-programs" className="programs-brand">Gym Log</Link><Link href="/" className="programs-back">Open Workout Log</Link></nav>
        <section className={`${styles.shell} ${styles.empty}`}>
          <Link href="/workout-programs" className={styles.breadcrumb}>← Back to program library</Link>
          <div className={styles.kicker}>WORKOUT PROGRAM</div>
          <h1>Program not found</h1>
          <p>We couldn't find that workout program. Return to the library to choose another routine.</p>
          <Link href="/workout-programs" className={styles.primary}>Browse workout programs</Link>
        </section>
      </main>
    );
  }

  return (
    <main className={styles.page}>
      <nav className="programs-nav"><Link href="/workout-programs" className="programs-brand">Gym Log</Link><Link href="/" className="programs-back">Open Workout Log</Link></nav>
      <section className={styles.shell}>
        <Link href={`/workout-programs/${slug}`} className={styles.breadcrumb}>← Back to {name}</Link>
        <div className={styles.hero}>
          <div className={styles.kicker}>START YOUR PROGRAM</div>
          <h1><span>{name}</span></h1>
          <p>{days.length} sessions · {program ? program.days+(program.days===1?" day a week":" days a week") : description}</p>
        </div>

        <div className={styles.layout}>
          <section className={`${styles.card} ${styles.mainCard}`}>
            <div className={styles.step}>1</div>
            <h2>Choose your start date</h2>
            <p className={styles.muted}>Pick a date to preview your schedule. You can change it before adding workouts.</p>
            <label htmlFor="startDate" className={styles.label}>Program start</label>
            <input id="startDate" className={styles.date} type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
            <div aria-live="polite" style={{marginTop:16}}>
              {days.slice(0,3).map(day=><div key={day.day+day.offsetDays} style={{padding:"9px 0",borderBottom:"1px solid var(--border)"}}>
                <strong style={{fontSize:14}}>{labelFor(day.offsetDays)}</strong>
                <div className={styles.muted}>{day.focus}</div>
              </div>)}
              {days.length>3&&<a href="#schedule" style={{display:"inline-block",marginTop:12,color:"inherit"}}>See all {days.length} sessions ↓</a>}
            </div>
            {!owner ? <>
              <p className={styles.muted}>Create a free account to save this schedule and track sets and reps. No download required.</p>
              <button disabled={!ready} className={styles.primary} onClick={()=>{
                try{measure("program_signup_click",dimensions(slug,collection))}catch{}
                location.assign(account("signup"));
              }}>Create free account →</button>
              <p style={{textAlign:"center"}}>Already registered? {ready?<Link style={{color:"inherit",fontWeight:700}} href={account("signin")}>Sign in</Link>:"Choose a date first."}</p>
            </> : <>
            {program&&<div style={{marginTop:18}}>
              <label className={styles.label} htmlFor="planTime">Workout time (optional)</label>
              <input className={styles.date} id="planTime" type="time" value={time} onChange={e=>setTime(e.target.value)}/>
              <p className={styles.muted}>{time?"All sessions at "+formatWorkoutTime(time)+" local time.":"Leave blank to keep your usual weekday times."} {lead===null?"Reminders are off in workout settings.":"If push and calendar reminders are enabled, alerts arrive "+(lead===0?"at the scheduled time.":lead+" minutes before each upcoming workout.")}</p>
            </div>}
            <details style={{marginTop:20}}><summary style={{cursor:"pointer"}}>Tracking with {format==="structured"?"sets and reps":"notes"} · Change</summary>
            <fieldset className={styles.format}><legend>Workout format</legend><p className={styles.muted}>This choice applies only to this program.</p>{([{value:"structured",title:"Structured",desc:"Individual sets, reps, targets and completion checks"},{value:"plain",title:"Notes",desc:"Editable free-form workout text"}] as const).map(option=><label key={option.value} className={styles.formatOption}><input type="radio" name="format" value={option.value} checked={format===option.value} onChange={()=>setFormat(option.value)}/><span><strong>{option.title}</strong><small>{option.desc}</small></span></label>)}{format==="structured"&&<p className={styles.muted}>{needsReview?`${needsReview} session(s) contain instructions or targets that need review. Original instructions are preserved in workout notes.`:"Exercise targets are prefilled where specified. Original program instructions remain in workout notes."} No sets are marked complete.</p>}</fieldset></details>
            <div className={styles.callout}><span className={styles.check}>✓</span><div><strong>Your existing workouts stay safe.</strong><span>New sessions are added only where there is an open slot.</span></div></div>
            <button onClick={handleImport} disabled={busy||!ready} className={styles.primary}>{busy?"Importing…":"Add to calendar"} <span>→</span></button>
            </>}
            {status ? <p role="status" className={styles.status}>{status}</p> : null}
          </section>

          <aside id="schedule" className={styles.card}>
            <div className={styles.step}>2</div>
            <h2>Your workout schedule</h2>
            <p className={styles.muted}>{(slug === "gym-log-founder-special" || slug === "gym-log-founder-special-v2") ? "4 weeks × 4 training days = 16 sessions ready to add to your calendar." : `${days.length} training day${days.length === 1 ? "" : "s"} ready to add to your calendar.`}</p>
            <div className={styles.days}>
              {days.map((day, index) => (
                <div key={day.day + day.offsetDays} className={styles.day}>
                  <div className={styles.dayNumber}>{index + 1}</div>
                  <div className={styles.dayCopy}><strong>{day.day}</strong><span>{day.focus}</span><small>{day.exercises.length} exercises · {labelFor(day.offsetDays)}</small></div>
                </div>
              ))}
            </div>
          </aside>
        </div>

        <div className={styles.footer}><span>Gym Log workout library</span><span>•</span><span>Track it. Progress. Repeat.</span></div>
      </section>
    </main>
  );
}
