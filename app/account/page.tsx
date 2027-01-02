"use client";
import {useEffect,useRef,useState,type FormEvent} from "react";
import Link from "next/link";
import {supabase} from "../lib/supabaseClient";
import {event,trackConfirmedSignup} from "../lib/gtag";
import {dimensions,readTarget} from "../lib/programJourney";
import "./account.css";
const SITE="https://www.gymlogapp.com",CALLBACK=SITE+"/account?confirmed=1";
type Mode="signup"|"signin"|"reset";
function safeNext(raw:unknown,fallback="/"){
 if(typeof raw!=="string"||!raw.startsWith("/")||raw.startsWith("//")||raw.includes("\\")||/[\r\n\t]/.test(raw))return fallback;
 try{const u=new URL(raw,SITE);if(u.origin!==SITE||u.pathname==="/account"||u.pathname==="/reset"||u.pathname.startsWith("/api/"))return fallback;return u.pathname+u.search+u.hash;}catch{return fallback;}
}
const audience=(next:string)=>next.startsWith("/trainers/start")||next.startsWith("/trainers/live")?"trainer":"individual";
export default function AccountPage(){
 const [mode,setMode]=useState<Mode>("signin"),[next,setNext]=useState("/"),[email,setEmail]=useState(""),[password,setPassword]=useState(""),[show,setShow]=useState(false),[checking,setChecking]=useState(true),[busy,setBusy]=useState(false),[awaiting,setAwaiting]=useState(false),[error,setError]=useState(""),[message,setMessage]=useState("");
 const [existingSession,setExistingSession]=useState(false);
 const started=useRef(false),working=useRef(false),destination=useRef("/"),confirmationReturn=useRef(false);
 function explain(e:unknown){const code=(e as {code?:string})?.code;if(code==="email_not_confirmed"){setAwaiting(true);return "Confirm your email first. You can resend the confirmation below.";}if(code==="invalid_credentials")return "Email or password incorrect. Check your password or use Forgot password.";if(code==="over_email_send_rate_limit"||code==="over_request_rate_limit")return "Too many email requests. Please wait before requesting another email.";return e instanceof Error?e.message:"Unable to access your account. Please try again.";}
 async function enter(confirmed=false,requested=destination.current){
  const {data:sessionData,error:sessionError}=await supabase.auth.getSession();
  if(sessionError||!sessionData.session)return false;
  const {data:{user},error}=await supabase.auth.getUser();
  if(error||!user?.email_confirmed_at)return false;
  // Metadata is a navigation hint only; trainer privileges still require the existing profile RPC.
  const target=confirmed?safeNext(user.user_metadata?.onboarding_destination,requested):safeNext(requested);
  const plan=readTarget(target);
  if(confirmed && trackConfirmedSignup(user,audience(target)) && plan)
    event("program_signup_verified",{...dimensions(plan.slug,plan.collection),page_location:SITE+"/account"});
  try{localStorage.removeItem("gym-log-auth-intent");localStorage.removeItem("gym-log-auth-return-to");}catch{}
  window.location.replace(target);
  return true;
 }
 useEffect(()=>{
  if(started.current)return;started.current=true;
  const q=new URLSearchParams(window.location.search),h=new URLSearchParams(window.location.hash.slice(1));
  const requested=safeNext(q.get("next")||q.get("returnTo"));destination.current=requested;setNext(requested);
  setMode(q.get("mode")==="signup"?"signup":q.get("mode")==="reset"?"reset":"signin");
  const token=h.get("token_hash")||q.get("token_hash");
  const kind=h.get("type")||q.get("type")||document.documentElement.dataset.glAuthReturn||"";
  const failed=q.has("error")||h.has("error")||document.documentElement.dataset.glAuthError==="1";
  const confirmed=q.get("confirmed")==="1"||kind==="signup"||kind==="email"||Boolean(token);
  confirmationReturn.current=confirmed;
  const run=async()=>{
   try{
    if(failed){setError("This confirmation link may be expired or already used. Sign in with your original password or request a fresh confirmation.");setAwaiting(true);setMode("signin");setExistingSession(Boolean((await supabase.auth.getSession()).data.session));return;}
    if(token){
     // A token-hash link works even when opened in a different browser.
     // Remove it from the address before continuing; never store it or log it.
     q.delete("token_hash");q.delete("type");window.history.replaceState(null,"","/account"+(q.toString()?"?"+q.toString():""));
     const {data,error}=await supabase.auth.verifyOtp({token_hash:token,type:"email"});
     if(error||!data.session){setError("This confirmation link is invalid or already used. Sign in with your original password or request a new confirmation.");setAwaiting(true);setMode("signin");setExistingSession(Boolean((await supabase.auth.getSession()).data.session));return;}
    }
    if(await enter(confirmed,requested))return;
    if(confirmed){setMode("signin");setAwaiting(true);setMessage("We couldn't establish a session from the link. Sign in with the password you created, or resend confirmation if needed.");}
   }catch{setError("Unable to finish signing in. Please try again.");}
   finally{setChecking(false);}
  };void run();
 },[]);
 function switchMode(value:Mode){setMode(value);setPassword("");setError("");setMessage("");setShow(false);}
 async function submit(e:FormEvent){e.preventDefault();if(checking||working.current)return;working.current=true;setBusy(true);setError("");setMessage("");
  try{
   const address=email.trim().toLowerCase();
   if(mode==="reset"){try{sessionStorage.setItem("gym-log-password-reset-next",destination.current)}catch{}const {error}=await supabase.auth.resetPasswordForEmail(address,{redirectTo:SITE+"/reset"});if(error)throw error;setMessage("If an account exists, check your inbox for a reset link.");return;}
   if(mode==="signup"){
    const {data,error}=await supabase.auth.signUp({email:address,password,options:{emailRedirectTo:CALLBACK,data:{onboarding_destination:destination.current,onboarding_role:audience(destination.current)}}});
    if(error)throw error;const plan=readTarget(destination.current);
    event("signup_submitted",{method:"email",audience:audience(destination.current),...(plan?dimensions(plan.slug,plan.collection):{})});
    if(data.session&&await enter(true))return;
    setPassword("");setAwaiting(true);setMessage("Check your inbox for the Gym Log confirmation email. Open the link to verify your email and sign in automatically in that browser. If you already have an account, use Sign in.");setMode("signin");return;
   }
   const {data,error}=await supabase.auth.signInWithPassword({email:address,password});
   if(error)throw error;if(!data.session||!data.user?.email_confirmed_at){setAwaiting(true);setError("Please confirm your email before signing in.");return;}
   event("login",{method:"email"});if(!await enter(confirmationReturn.current))setError("Could not establish a session. Please try again.");
  }catch(e){setError(explain(e));}finally{working.current=false;setBusy(false);}
 }
 async function resend(){if(checking||working.current||!email.trim()){if(!email.trim())setError("Enter your email address first.");return;}working.current=true;setBusy(true);setError("");setMessage("");try{const {error}=await supabase.auth.resend({type:"signup",email:email.trim().toLowerCase(),options:{emailRedirectTo:CALLBACK}});if(error)throw error;setMessage("If confirmation is still needed, check your inbox and spam folder for a new email.");}catch(e){setError(explain(e));}finally{working.current=false;setBusy(false);}}
 return <main className="gl-account-page"><section className="gl-account-panel">
 <Link href="/" className="gl-account-brand"><img src="/gym-log-mark.svg" alt="Gym Log" width="104" height="40"/></Link>
 <span className="gl-account-eyebrow">ONE ACCOUNT · ALL OF GYM LOG</span>
 <h1>{mode==="signup"?"Create your free account":mode==="reset"?"Reset your password":"Welcome back"}</h1>
 <p>{readTarget(next)&&mode!=="reset"?"Your program and start date are saved for this step. You’ll review your schedule before adding workouts.":audience(next)==="trainer"?"Use your Gym Log account to continue to your trainer workspace. New coaches complete their trainer profile after email confirmation.":"One account for your workouts, coaching and trainer tools."}</p>
 {checking?<p role="status">Checking your account…</p>:<>
 {existingSession&&<p className="gl-account-message">An account is already signed in on this device. <button type="button" onClick={async()=>{await supabase.auth.signOut();setExistingSession(false);}}>Sign out</button> to use a different account.</p>}
 <div className="gl-account-tabs"><button type="button" aria-pressed={mode==="signin"} onClick={()=>switchMode("signin")}>Sign in</button><button type="button" aria-pressed={mode==="signup"} onClick={()=>switchMode("signup")}>Register</button></div>
 <form onSubmit={submit}><label>Email address<input type="email" autoComplete="username" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com"/></label>
 {mode!=="reset"&&<><label>Password<input type={show?"text":"password"} required minLength={mode==="signup"?8:1} autoComplete={mode==="signup"?"new-password":"current-password"} value={password} onChange={e=>setPassword(e.target.value)} placeholder={mode==="signup"?"At least 8 characters":"Your password"}/></label><button type="button" className="gl-account-text" aria-pressed={show} onClick={()=>setShow(v=>!v)}>{show?"Hide password":"Show password"}</button></>}
 <button className="gl-account-primary" type="submit" disabled={busy}>{busy?"Please wait…":mode==="signup"?"Create account":mode==="reset"?"Send reset email":"Sign in"}</button></form>
 {error&&<p className="gl-account-error" role="alert">{error}</p>}{message&&<p className="gl-account-message" role="status">{message}</p>}
 {mode==="signin"&&<button className="gl-account-text" type="button" onClick={()=>switchMode("reset")}>Forgot password?</button>}
 {awaiting&&<button className="gl-account-text" type="button" disabled={busy} onClick={()=>void resend()}>Resend confirmation email</button>}
 {mode==="reset"&&<button className="gl-account-text" type="button" onClick={()=>switchMode("signin")}>Back to sign in</button>}
 {mode==="signup"&&<small>By registering, you agree to the <Link href="/terms">Terms</Link> and <Link href="/privacy">Privacy Policy</Link>.</small>}
 </>}
 <footer><Link href="/trainers">For trainers</Link><Link href="/workout-programs">Workout programs</Link><Link href="/help">Help</Link></footer>
 </section></main>;
}
