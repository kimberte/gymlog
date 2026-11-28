"use client";
import {useEffect,useState,useRef,type FormEvent,type ReactNode} from "react";
import {usePathname} from "next/navigation";
import Link from "next/link";
import {supabase} from "../lib/supabaseClient";
import {event} from "../lib/gtag";
import {PROGRAMS} from "../lib/programs";
import "./consumer-access.css";
import {HeroPreview,JournalPreview,PhonePreview,ProductIcon} from "./ProductPreview";

const count=new Set(PROGRAMS.map(p=>p.slug)).size;
const OWNER="gym-log-workouts-owner",WORKOUTS="gym-log-workouts";
const protectedPath=(p:string)=>["/","/welcome","/launcher","/progress","/community","/tools","/testhomepage"].includes(p)||p.startsWith("/progress/")||p.startsWith("/import-template/");
function safeReturn(raw:string|null,fallback="/"){if(!raw||!raw.startsWith("/")||raw.startsWith("//")||raw.includes("\\")||/[\r\n]/.test(raw))return fallback;try{const u=new URL(raw,window.location.origin);return u.origin===window.location.origin?u.pathname+u.search+u.hash:fallback}catch{return fallback}}
function attachLocalHistory(uid:string){
 // Keep the original storage key for all existing import/editor code. Archive each
 // account's data before changing the active account; never overwrite another account.
 const owner=localStorage.getItem(OWNER),current=localStorage.getItem(WORKOUTS);
 if(owner===uid)return;
 if(owner){if(current!==null)localStorage.setItem(WORKOUTS+":"+owner,current);const saved=localStorage.getItem(WORKOUTS+":"+uid);if(saved!==null)localStorage.setItem(WORKOUTS,saved);else localStorage.removeItem(WORKOUTS);}
 else if(localStorage.getItem(WORKOUTS+":"+uid)!==null){if(current!==null)localStorage.setItem(WORKOUTS+":legacy",current);localStorage.setItem(WORKOUTS,localStorage.getItem(WORKOUTS+":"+uid)!);}
 // First account on an existing device adopts its unassigned legacy history.
 localStorage.setItem(OWNER,uid);
}
export default function ConsumerAccess({children}:{children:ReactNode}){
 const path=usePathname()||"/";
 const [session,setSession]=useState<{ready:boolean;id:string|null}>({ready:false,id:null});
 const [storageError,setStorageError]=useState(false);
 const [refreshing,setRefreshing]=useState(false);
 const confirmedReturn=useRef(false);
 useEffect(()=>{
  let alive=true;
  confirmedReturn.current=new URLSearchParams(window.location.search).get("confirmed")==="1";
  function apply(user:{id:string;email_confirmed_at?:string|null}|null|undefined){
   if(!alive)return;const id=user?.email_confirmed_at?user.id:null;
   if(id){try{attachLocalHistory(id);setStorageError(false);}catch{setStorageError(true);setSession({ready:true,id:null});return;}}
   setSession({ready:true,id});setRefreshing(false);
  }
  const {data:{subscription}}=supabase.auth.onAuthStateChange((_event,s)=>{apply(s?.user);});
  supabase.auth.getSession().then(({data})=>apply(data.session?.user)).catch(()=>apply(null));
  return()=>{alive=false;subscription.unsubscribe()};
 },[]);
 useEffect(()=>{
  if(!session.ready||!session.id)return;
  // The confirmed registration conversion is distinct from a signup form submission.
  if(!confirmedReturn.current)return;
  const key="gym-log-signup-conversion:"+session.id;
  try{if(!localStorage.getItem(key)){event("sign_up",{method:"email"});localStorage.setItem(key,"1");}}catch{}
 },[session.ready,session.id,path]);
 const locked=protectedPath(path);
 if(!locked)return <>{children}</>;
 if(storageError)return <main className="consumer-access-error"><h1>Unable to open your workout history</h1><p>Your browser did not allow us to safely switch local workout data. No workouts were intentionally deleted. Free up storage or allow local storage, then try again.</p><button onClick={()=>window.location.reload()}>Try again</button></main>;
 if(session.ready&&session.id)return <div key={session.id} style={{display:"contents"}}>{children}</div>;
 return <ConsumerLanding key={path} checking={!session.ready||refreshing} path={path} onRefresh={()=>{setRefreshing(true);window.location.reload()}}/>;
}

function ConsumerLanding({checking,path,onRefresh}:{checking:boolean;path:string;onRefresh:()=>void}){
 const [mode,setMode]=useState<"signup"|"signin"|"reset">("signup"),[email,setEmail]=useState(""),[password,setPassword]=useState(""),[busy,setBusy]=useState(false),[message,setMessage]=useState(""),[error,setError]=useState(""),[preview,setPreview]=useState<"structured"|"notes">("structured"),[sets,setSets]=useState([false,false,false]),[notes,setNotes]=useState("Bench press — 3 × 8\nLat pulldown — 3 × 10\nFelt strong today.");
 const [returnTo,setReturnTo]=useState(path);
 useEffect(()=>{const q=new URLSearchParams(window.location.search),intent=q.get("auth");if(intent==="signin")setMode("signin");const target=safeReturn(q.get("returnTo"),path==="/"?"/":path+window.location.search);setReturnTo(target);if(q.get("confirmed")==="1"){setMode("signin");setMessage("Your confirmation link has been opened. Sign in to continue if needed.");}},[path]);
 function switchMode(next:"signup"|"signin"|"reset"){setMode(next);setMessage("");setError("");setPassword("");}
 async function submit(e:FormEvent){e.preventDefault();if(checking||busy)return;setBusy(true);setError("");setMessage("");const destination=safeReturn(returnTo);
 try{
  if(mode==="reset"){const {error}=await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(),{redirectTo:window.location.origin+"/reset"});if(error)throw error;setMessage("If an account exists, check your email for a password reset link.");return;}
  if(mode==="signup"){
   const {data,error}=await supabase.auth.signUp({email:email.trim().toLowerCase(),password,options:{emailRedirectTo:window.location.origin+"/?confirmed=1&returnTo="+encodeURIComponent(destination)}});if(error)throw error;
   event("signup_submitted",{method:"email"});
   if(data.session?.user?.email_confirmed_at){event("sign_up",{method:"email"});try{localStorage.setItem("gym-log-signup-conversion:"+data.session.user.id,"1")}catch{}window.location.assign(destination);return;}
   setPassword("");setMessage("Check your email to confirm your free account, then sign in. You can return to the same program or page.");
  }else{
   const {data,error}=await supabase.auth.signInWithPassword({email:email.trim().toLowerCase(),password});if(error)throw error;if(!data.user?.email_confirmed_at){setMessage("Please confirm your email before using Gym Log.");return;}event("login",{method:"email"});window.location.assign(destination);
  }
 }catch(err){setError(err instanceof Error?err.message:"Something went wrong. Please try again.");}finally{setBusy(false);}
 }
 function focusForm(next:"signup"|"signin"="signup"){switchMode(next);document.getElementById("consumer-account")?.scrollIntoView({behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth",block:"center"});}
 return <main className="consumer-landing">
 <nav className="consumer-nav"><Link href="/" aria-label="Gym Log home"><img src="/gym-log-mark.svg" alt="Gym Log" width="92" height="38"/></Link><div><Link href="/workout-programs">Programs</Link><Link href="/trainers">For trainers</Link><Link href="/subscribe">Pro</Link><button onClick={()=>focusForm("signin")}>Sign in</button></div></nav>
 <section className="consumer-hero"><div className="consumer-hero-copy"><div className="consumer-eyebrow">THE FREE WORKOUT TRACKER</div><h1>Your training.<br/>Your calendar.<br/><span>Your progress.</span></h1><p>Plan your workouts, track every lift and see your strength improve. A simpler way to stay consistent — whether you write workout notes or log every set.</p><div className="consumer-proof"><span>✓ Unlimited workouts</span><span>✓ Free progress charts</span><span>✓ {count} workout programs</span></div><div className="consumer-hero-actions"><button className="consumer-primary consumer-hero-cta" onClick={()=>focusForm()}>Create free account →</button><a href="#logging" className="consumer-outline-link">See how it works ↓</a></div><small>No payment required. Free logging stays free.</small></div><HeroPreview/>
 <section id="consumer-account" className="consumer-account" aria-label="Create account or sign in"><div className="consumer-eyebrow">START TRAINING</div><h2>{mode==="signup"?"Create your free account":mode==="signin"?"Welcome back":"Reset your password"}</h2><p>{mode==="signup"?"Unlimited workout logging. Try Pro for 7 days, then keep using Free.":mode==="signin"?"Sign in to open your workout log.":"Enter your email to receive a reset link."}</p>
 <div className="consumer-auth-tabs"><button type="button" aria-pressed={mode==="signup"} onClick={()=>switchMode("signup")}>Register</button><button type="button" aria-pressed={mode==="signin"} onClick={()=>switchMode("signin")}>Sign in</button></div>
 <form onSubmit={submit}><label>Email<input required type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com"/></label>{mode!=="reset"&&<label>Password<input required type="password" autoComplete={mode==="signup"?"new-password":"current-password"} minLength={mode==="signup"?8:6} value={password} onChange={e=>setPassword(e.target.value)} placeholder={mode==="signup"?"At least 8 characters":"Your password"}/></label>}
 <button className="consumer-primary" disabled={checking||busy}>{checking?"Checking session…":busy?"Please wait…":mode==="signup"?"Create my free account":mode==="signin"?"Sign in":"Send reset link"}</button></form>
 {error&&<p role="alert" className="consumer-error">{error}</p>}{message&&<p role="status" className="consumer-message">{message}</p>}
 {checking&&<button className="consumer-text-button" onClick={onRefresh}>Refresh session</button>}
 {mode==="signin"&&<button className="consumer-text-button" onClick={()=>switchMode("reset")}>Forgot password?</button>}{mode==="reset"&&<button className="consumer-text-button" onClick={()=>switchMode("signin")}>Back to sign in</button>}
 <small>Already have workouts saved on this device? They remain on this device. Register or sign in to continue.</small><small>By registering, you agree to the <Link href="/terms">Terms</Link> and <Link href="/privacy">Privacy Policy</Link>.</small>
 </section><div className="consumer-trial-intro"><div className="consumer-eyebrow">7 DAYS OF PRO INCLUDED</div><h2>Start free. Discover more.</h2><p>Explore the Pro tools with your new account. No card needed to start the trial. When it ends, keep logging and tracking progress for free.</p><div className="consumer-trial-perks">{[["cloud","Protect your workout history"],["camera","Keep a private fitness journal"],["chart","Track your progress for free"]].map(([icon,label],i)=><div key={label}><span className="pp-icon"><ProductIcon kind={i===0?"cloud":i===1?"camera":"chart"}/></span><strong>{label}</strong></div>)}</div><Link href="/subscribe">Explore all Pro benefits →</Link></div></section>
 <section className="consumer-section" id="logging"><div className="consumer-section-heading"><div className="consumer-eyebrow">LOG THE WAY YOU TRAIN</div><h2>Two ways to track. One workout calendar.</h2><p>Try the interactive sample below. Sample changes are not saved to your real workout log.</p></div>
 <div className="consumer-logging-grid"><div className="consumer-preview"><div className="consumer-sample-tag">INTERACTIVE WORKOUT DEMO</div><div className="consumer-preview-tabs"><button aria-pressed={preview==="structured"} onClick={()=>setPreview("structured")}>Structured</button><button aria-pressed={preview==="notes"} onClick={()=>setPreview("notes")}>Notebook</button></div><div className="consumer-preview-top"><span>DEMO WORKOUT</span><strong>Upper body</strong></div>{preview==="structured"?<><div className="consumer-demo-exercise"><strong>Barbell bench press</strong><small>3 sets · 8–10 reps · 90 sec rest</small></div><div className="consumer-demo-row consumer-demo-label"><span>Set</span><span>Reps</span><span>Weight</span><span>Done</span></div>{sets.map((done,i)=><div key={i} className={"consumer-demo-row"+(done?" done":"")}><span>{i+1}</span><input aria-label={"Set "+(i+1)+" reps"} defaultValue="8" inputMode="numeric"/><input aria-label={"Set "+(i+1)+" weight in pounds"} defaultValue={i===0?"135":"155"} inputMode="decimal"/><button aria-label={"Complete sample set "+(i+1)} aria-pressed={done} onClick={()=>setSets(old=>old.map((v,j)=>j===i?!v:v))}>{done?"✓":"○"}</button></div>)}<p>{sets.filter(Boolean).length} of 3 sets complete</p></>:<textarea aria-label="Sample workout notebook" value={notes} onChange={e=>setNotes(e.target.value)} rows={7}/>}<small>Example workout · weights are illustrative, not recommendations.</small></div><div className="consumer-feature-text"><div className="pp-paired-logging"><PhonePreview screen="structured"/><PhonePreview screen="notes"/></div><div className="consumer-mockup-label">Structured &amp; Notebook · illustrative screens</div><h3>Structured logging</h3><p>Track sets, reps, weights, rest timers, supersets and previous results. See automatic strength charts and personal records.</p><h3>Notebook logging</h3><p>Write freely, just like a paper training diary. Perfect for circuits, flexible sessions and your own training notes.</p><h3>Plan ahead</h3><p>Schedule multiple workouts, copy training weeks and import a program straight into your calendar.</p></div></div></section>
 <section className="consumer-section"><div className="consumer-section-heading"><div className="consumer-eyebrow">BUILT FOR EVERY TRAINING DAY</div><h2>From your first workout to your next personal best.</h2></div><div className="consumer-feature-grid consumer-visual-features"><article><div className="pp-feature-visual"><PhonePreview screen="programs"/></div><span className="consumer-eyebrow">PROGRAMS</span><h2>{count} ways to train</h2><p>Find a plan for your goals and equipment. Import it straight into your calendar.</p><Link href="/workout-programs">Browse programs →</Link></article><article><div className="pp-feature-visual"><PhonePreview screen="progress"/></div><span className="consumer-eyebrow">PROGRESS</span><h2>See the work pay off.</h2><p>All-time strength charts, consistency and personal records — free. Exercise charts use structured sets.</p></article><article><div className="pp-feature-visual"><PhonePreview screen="coaching"/></div><span className="consumer-eyebrow">COACHING</span><h2>Train with your coach.</h2><p>Review assigned workouts and exchange feedback with your Gym Log trainer.</p><Link href="/trainers">Explore coaching →</Link></article></div><p className="consumer-mockup-label">Illustrative app screens with sample data.</p></section>
 <section className="consumer-section consumer-journal-promo"><div><div className="consumer-eyebrow">YOUR PROGRESS, IN PICTURES · PRO</div><h2>More than a workout log.</h2><p>Save progress photos, gym selfies and form clips. Compare dates in your own private fitness journal.</p><div className="consumer-media-metrics"><div><strong>500</strong><small>Photos</small></div><div><strong>20</strong><small>Video clips</small></div><div><strong>2 GB</strong><small>Maximum journal capacity</small></div></div><div className="consumer-private-line"><ProductIcon kind="lock"/> Never automatically shared with your coach or feed.</div><Link className="consumer-outline-link" href="/subscribe">Discover Pro →</Link></div><JournalPreview/></section><section className="consumer-section consumer-plans"><div className="consumer-section-heading"><div className="consumer-eyebrow">FREE TO TRAIN. MORE WITH PRO.</div><h2>Choose what works for you.</h2><p>Start with a free account. Upgrade when you want cloud tools and media.</p></div><div className="consumer-plan-grid"><article><h3>Gym Log Free</h3><strong className="consumer-plan-price">$0 <small>forever</small></strong><ul><li>Unlimited workouts and workout calendar</li><li>Structured and Notebook logging</li><li>Complete program library</li><li>All-time progress and personal records</li><li>Workout sharing and training tools</li><li>Connect with your coach</li></ul><button className="consumer-primary" onClick={()=>focusForm()}>Register free</button><small>Free workouts are saved on this device.</small></article><article className="consumer-pro-card"><div className="consumer-eyebrow">GYM LOG PRO</div><h3>Protect and document your progress</h3><strong className="consumer-plan-price">7-day <small>free trial</small></strong><ul><li>Everything in Free</li><li>Automatic cloud backups and restore</li><li>Private fitness journal: up to 500 photos and 20 videos</li><li>Compare photos and save 60-second training clips</li><li>Workout highlights</li><li>CSV import and export</li></ul><Link className="consumer-secondary" href="/subscribe">Explore Pro and pricing →</Link><button className="consumer-primary" onClick={()=>focusForm()}>Start your free trial</button><small>No card needed for the trial. Free logging continues afterwards.</small></article></div></section>
 <section className="consumer-bottom"><h2>Start your next workout with Gym Log.</h2><p>Register once. Log as often as you like.</p><button className="consumer-primary" onClick={()=>focusForm()}>Create free account →</button></section>
 <footer className="consumer-footer"><img src="/gym-log-mark.svg" alt="Gym Log" width="76" height="32"/><Link href="/workout-programs">Programs</Link><Link href="/exercises">Exercises</Link><Link href="/blog">Blog</Link><Link href="/trainers">Trainers</Link><Link href="/privacy">Privacy</Link><Link href="/terms">Terms</Link><Link href="/help">Help</Link></footer>
 </main>
}
