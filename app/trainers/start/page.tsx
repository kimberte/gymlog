"use client";
import {GymIcon} from "../../components/GymIcon";
import {useEffect,useState,useCallback,useRef} from "react";
import Link from "next/link";
import {supabase} from "../../lib/supabaseClient";
import {event,trackConfirmedSignup} from "../../lib/gtag";
import "../trainer-dashboard.css";
export default function TrainerStart(){
 const [name,setName]=useState(""),[accepted,setAccepted]=useState(false),[user,setUser]=useState<{id:string;email?:string;email_confirmed_at?:string}|null>(null),[existing,setExisting]=useState(false),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState("");
 const revision=useRef(0);
 const refresh=useCallback(async()=>{
  const current=++revision.current;setLoading(true);
  try{
   const {data:session,error:sessionError}=await supabase.auth.getSession();
   if(current!==revision.current)return;
   if(sessionError||!session.session){setUser(null);setExisting(false);return;}
   const {data:{user},error}=await supabase.auth.getUser();
   if(current!==revision.current)return;
   if(error||!user){setUser(null);setExisting(false);return;}
   setUser(user);
   const {data,error:profileError}=await supabase.from("trainer_profiles").select("user_id").eq("user_id",user.id).maybeSingle();
   if(current!==revision.current)return;
   if(profileError)throw profileError;
   setExisting(Boolean(data));
   if(user.email_confirmed_at&&user.user_metadata?.onboarding_role==="trainer")trackConfirmedSignup(user,"trainer");
  }catch{if(current===revision.current)setError("Could not verify your account. Refresh and try again.");}
  finally{if(current===revision.current)setLoading(false);}
 },[]);
 useEffect(()=>{
  let active=true;let timer:ReturnType<typeof setTimeout>|undefined;
  const schedule=()=>{if(!active)return;if(timer!==undefined)clearTimeout(timer);timer=setTimeout(()=>{if(active)void refresh()},0)};
  const {data:{subscription}}=supabase.auth.onAuthStateChange(e=>{if(e==="SIGNED_IN"||e==="SIGNED_OUT"||e==="USER_UPDATED")schedule();});
  void refresh();window.addEventListener("focus",schedule);
  return()=>{active=false;revision.current++;if(timer!==undefined)clearTimeout(timer);subscription.unsubscribe();window.removeEventListener("focus",schedule)};
 },[refresh]);
 const begin=async()=>{if(!user?.email_confirmed_at||!accepted||!name.trim()||busy||existing)return;setBusy(true);setError("");try{const {error}=await supabase.rpc("start_trainer_trial",{p_display_name:name.trim(),p_terms_accepted:true});if(error)throw error;event("trainer_trial_started",{trial_days:30});window.location.assign("/trainers/live");}catch(e){setError(e instanceof Error?e.message:"Unable to start trial. Check your account and try again.");await refresh();}finally{setBusy(false)}};
 return <main className="trainer-shell trainer-product" style={{maxWidth:720,paddingTop:26}}><Link href="/trainers" className="trainer-outline-button"><GymIcon name="back"/> Gym Log for Trainers</Link><section className="trainer-next" style={{borderStyle:"solid",padding:"clamp(18px,4vw,36px)"}}><span className="trainer-eyebrow">GYM LOG FOR TRAINERS</span><h1 style={{fontSize:"clamp(28px,5vw,42px)",lineHeight:1.12,margin:"12px 0"}}>{user?"Set up your trainer profile.":"Start your 30-day free trial."}</h1><p>One Gym Log account for personal workouts and coaching. Build programs before inviting your first client and manage up to 20 clients during your trial with 10 one-time AI credits. No credit card required.</p><p style={{marginTop:10}}>Coach: $9.99 USD/month (up to 20 clients, 100 monthly AI credits) · Growing Coach: $24.99 USD/month (up to 50 clients, 300 monthly AI credits), plus applicable taxes. Choose a paid plan in trainer settings after your trial.</p>
 {loading?<p role="status" style={{marginTop:20}}>Checking your Gym Log account…</p>:existing?<div style={{marginTop:24}}><p>Your account already has a trainer profile.</p><Link className="trainer-action" href="/trainers/live" style={{display:"inline-block",marginTop:15}}>Open trainer workspace <GymIcon name="forward"/></Link></div>:user?<form className="trainer-editor" onSubmit={e=>{e.preventDefault();void begin()}}><p>Signed in as {user.email||"Gym Log user"}</p>{!user.email_confirmed_at?<><p role="alert">Confirm your email address before starting a trial.</p><Link href="/account?mode=signin&next=%2Ftrainers%2Fstart">Go to account access <GymIcon name="forward"/></Link></>:<><p><strong>Email verified.</strong> Complete your trainer profile to activate your trial. Your existing personal workout account stays the same.</p><label>Trainer or business name<input required maxLength={120} value={name} onChange={e=>setName(e.target.value)} placeholder="Your coaching name"/></label><label style={{display:"flex",alignItems:"flex-start",gap:10,lineHeight:1.6}}><input type="checkbox" required checked={accepted} onChange={e=>setAccepted(e.target.checked)} style={{width:18,height:18,flexShrink:0,marginTop:3}}/><span>I agree to the <Link href="/terms" target="_blank" rel="noopener">Terms of Service</Link> and <Link href="/privacy" target="_blank" rel="noopener">Privacy Policy</Link>. My coaching access lasts 30 days; after that, a paid trainer membership is required. No payment is collected today.</span></label><button type="submit" className="trainer-action" disabled={busy||!accepted||!name.trim()}>{busy?"Starting trial…":"Confirm trainer profile & start trial →"}</button></>}</form>:<div className="trainer-editor"><h3>Start with your Gym Log account</h3><p>Register or sign in with your existing account. After email verification, you will return here to confirm your trainer profile.</p><div className="coach-builder-actions"><Link className="trainer-action" href="/account?mode=signup&next=%2Ftrainers%2Fstart">Create free account <GymIcon name="forward"/></Link><Link className="trainer-outline-button" href="/account?mode=signin&next=%2Ftrainers%2Fstart">Sign in</Link></div></div>}
 {error&&<p role="alert" style={{marginTop:14,color:"#e66a47"}}>{error}</p>}
 <div style={{marginTop:24}}><Link href="/trainers/demo" className="trainer-outline-button">Explore the interactive demo instead <GymIcon name="forward"/></Link></div></section></main>;
}
