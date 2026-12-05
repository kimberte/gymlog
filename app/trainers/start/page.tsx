"use client";
import {useEffect,useState,useCallback,useRef} from "react";
import Link from "next/link";
import {supabase} from "../../lib/supabaseClient";
import {event,trackConfirmedSignup} from "../../lib/gtag";
import "../trainer-dashboard.css";
export default function TrainerStart(){
 const [email,setEmail]=useState(""),[password,setPassword]=useState(""),[name,setName]=useState(""),[accepted,setAccepted]=useState(false),[mode,setMode]=useState<"signup"|"signin">("signup"),[user,setUser]=useState<{id:string;email?:string;email_confirmed_at?:string}|null>(null),[existing,setExisting]=useState(false),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[message,setMessage]=useState(""),[error,setError]=useState("");
 const [awaiting,setAwaiting]=useState(false),[showPassword,setShowPassword]=useState(false);
 const revision=useRef(0);
 const refresh=useCallback(async()=>{
  const current=++revision.current;setLoading(true);
  try{
   // Wait for the browser SDK to consume the confirmation link and persist its session.
   const {data:sessionData,error:sessionError}=await supabase.auth.getSession();
   if(current!==revision.current)return;
   if(sessionError||!sessionData.session){setUser(null);setExisting(false);return;}
   const {data:{user},error}=await supabase.auth.getUser();
   if(current!==revision.current)return;
   if(error||!user){setUser(null);setExisting(false);return;}
   setUser(user);
   const {data,error:profileError}=await supabase.from("trainer_profiles").select("user_id").eq("user_id",user.id).maybeSingle();
   if(current!==revision.current)return;
   if(profileError)throw profileError;
   setExisting(Boolean(data));
   if(user.email_confirmed_at){setAwaiting(false);setError("");setMessage(data?"":"Email verified. Complete your trainer profile below to start your trial.");if(user.user_metadata?.onboarding_role==="trainer")trackConfirmedSignup(user,"trainer");}
  }catch{if(current===revision.current)setError("Could not verify your account. Refresh and try again.");}
  finally{if(current===revision.current)setLoading(false);}
 },[]);
 useEffect(()=>{
  let active=true;let timer:ReturnType<typeof setTimeout>|undefined;
  const q=new URLSearchParams(window.location.search),h=new URLSearchParams(window.location.hash.slice(1));
  if(q.get("confirmed")==="1"||h.get("type")==="signup"||q.get("type")==="signup"){setMode("signin");setMessage("Finishing email confirmation. If needed, sign in using the password you created.");}
  if(q.has("error")||h.has("error")){setMode("signin");setAwaiting(true);setError("This email link may be expired or already used. Sign in with your existing password or request a new confirmation.");}
  const schedule=()=>{if(!active)return;if(timer!==undefined)clearTimeout(timer);timer=setTimeout(()=>{if(active)void refresh()},0)};
  const {data:{subscription}}=supabase.auth.onAuthStateChange((event)=>{if(event==="SIGNED_IN"||event==="SIGNED_OUT"||event==="USER_UPDATED")schedule();});
  void refresh();window.addEventListener("focus",schedule);
  return()=>{active=false;revision.current++;if(timer!==undefined)clearTimeout(timer);subscription.unsubscribe();window.removeEventListener("focus",schedule)};
 },[refresh]);
 const explain=(e:unknown)=>{const code=(e as {code?:string})?.code;if(code==="email_not_confirmed"){setAwaiting(true);return "Confirm your email first, or resend the confirmation below.";}if(code==="over_email_send_rate_limit"||code==="over_request_rate_limit")return "Too many email requests. Please wait before trying again.";if(code==="invalid_credentials")return "Email or password incorrect. Check the password you created, or reset it below.";return e instanceof Error?e.message:"Unable to access your account. Try again."};
 const authenticate=async()=>{if(busy)return;setBusy(true);setError("");setMessage("");try{
  const address=email.trim().toLowerCase();
  if(mode==="signup"){
   const {data,error}=await supabase.auth.signUp({email:address,password,options:{emailRedirectTo:"https://www.gymlogapp.com/trainers/start",data:{onboarding_role:"trainer"}}});
   if(error)throw error;event("signup_submitted",{method:"email",audience:"trainer"});
   if(!data.session){setAwaiting(true);setMessage("Check your inbox for your Gym Log confirmation link. Open it to continue to your trainer profile. If it opens in a different browser, sign in there with the same password.");setMode("signin");setPassword("");return;}
  }else{const {error}=await supabase.auth.signInWithPassword({email:address,password});if(error)throw error;}
  setPassword("");await refresh();
 }catch(e){setError(explain(e))}finally{setBusy(false)}};
 const resend=async()=>{if(busy||!email.trim())return;setBusy(true);setError("");setMessage("");try{const {error}=await supabase.auth.resend({type:"signup",email:email.trim().toLowerCase(),options:{emailRedirectTo:"https://www.gymlogapp.com/trainers/start"}});if(error)throw error;setMessage("If confirmation is still needed, check your inbox and spam folder for a new link.");}catch(e){setError(explain(e))}finally{setBusy(false)}};
 const reset=async()=>{if(busy||!email.trim()){setError("Enter your email address first.");return;}setBusy(true);setError("");setMessage("");try{const {error}=await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(),{redirectTo:"https://www.gymlogapp.com/reset"});if(error)throw error;setMessage("If an account exists, check your inbox for a password reset link.");}catch(e){setError(explain(e))}finally{setBusy(false)}};
 const begin=async()=>{if(!user||!user.email_confirmed_at||!accepted||!name.trim()||busy||existing)return;setBusy(true);setError("");try{const {error}=await supabase.rpc("start_trainer_trial",{p_display_name:name.trim(),p_terms_accepted:true});if(error)throw error;event("trainer_trial_started",{trial_days:30});window.location.assign("/trainers/live");}catch(e){setError(e instanceof Error?e.message:"Unable to start trial. Check your account and try again.");await refresh();}finally{setBusy(false)}};
 return <main className="trainer-shell trainer-product" style={{maxWidth:720,paddingTop:26}}><Link href="/trainers" className="trainer-outline-button">← Gym Log for Trainers</Link><section className="trainer-next" style={{borderStyle:"solid",padding:"clamp(18px,4vw,36px)"}}><span className="trainer-eyebrow">GYM LOG FOR TRAINERS</span><h1 style={{fontSize:"clamp(28px,5vw,42px)",lineHeight:1.12,margin:"12px 0"}}>Start your 30-day free trial.</h1><p>Build programs before inviting your first client, manage up to 20 clients during your trial and explore the coaching workspace. No credit card required.</p><p style={{marginTop:10}}>Launch plans: $9 USD/month (up to 20 clients) or $25 USD/month (up to 50 clients), plus applicable taxes. That’s just $0.45 USD per client per month with 20 clients on Coach. Choose a paid plan in your trainer settings when you are ready to subscribe.</p>
 {loading?<p style={{marginTop:20}}>Checking your Gym Log account…</p>:existing?<div style={{marginTop:24}}><p>Your account already has a trainer profile. Open your existing workspace.</p><Link className="trainer-action" href="/trainers/live" style={{display:"inline-block",marginTop:15}}>Open trainer workspace →</Link></div>:user?<form className="trainer-editor" onSubmit={e=>{e.preventDefault();void begin()}}><p>Signed in as {user.email||"Gym Log user"}</p>{!user.email_confirmed_at?<p role="alert">Confirm your email address before starting a trial.</p>:<><label>Trainer or business name<input required maxLength={120} value={name} onChange={e=>setName(e.target.value)} placeholder="Your coaching name"/></label><label style={{display:"flex",alignItems:"flex-start",gap:10,lineHeight:1.6}}><input type="checkbox" required checked={accepted} onChange={e=>setAccepted(e.target.checked)} style={{width:18,height:18,flexShrink:0,marginTop:3}}/><span>I agree to the <Link href="/terms" target="_blank" rel="noopener">Terms of Service</Link> and <Link href="/privacy" target="_blank" rel="noopener">Privacy Policy</Link>. My coaching access lasts 30 days; after that, a paid trainer membership is required. No payment is collected today.</span></label><button type="submit" className="trainer-action" disabled={busy||!accepted||!name.trim()}>{busy?"Starting trial…":"Start my free trial →"}</button></>}</form>:<form className="trainer-editor" onSubmit={e=>{e.preventDefault();void authenticate()}}><h3>{mode==="signup"?"Create your Gym Log account":"Sign in to your Gym Log account"}</h3><label>Email address<input required type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com"/></label><label>Password<input required type={showPassword?"text":"password"} minLength={mode==="signup"?8:1} autoComplete={mode==="signup"?"new-password":"current-password"} value={password} onChange={e=>setPassword(e.target.value)}/></label><button type="button" className="trainer-outline-button" style={{margin:"0 0 12px"}} aria-pressed={showPassword} onClick={()=>setShowPassword(v=>!v)}>{showPassword?"Hide password":"Show password"}</button><button type="submit" className="trainer-action" disabled={busy}>{busy?"Working…":mode==="signup"?"Create account":"Sign in"}</button><button className="trainer-outline-button" type="button" onClick={()=>{setMode(m=>m==="signup"?"signin":"signup");setError("");setPassword("")}} style={{marginLeft:8}}>{mode==="signup"?"Already have an account? Sign in":"Create an account"}</button>{mode==="signin"&&<button type="button" className="trainer-outline-button" disabled={busy} onClick={()=>void reset()}>Forgot password?</button>}{awaiting&&<button type="button" className="trainer-outline-button" disabled={busy||!email.trim()} onClick={()=>void resend()}>Resend confirmation email</button>}</form>}
 {error&&<p role="alert" style={{marginTop:14,color:"#e66a47"}}>{error}</p>}{message&&<p role="status" style={{marginTop:14}}>{message}</p>}
 <div style={{marginTop:24}}><Link href="/trainers/demo" className="trainer-outline-button">Explore the interactive demo instead →</Link></div></section></main>;
}
