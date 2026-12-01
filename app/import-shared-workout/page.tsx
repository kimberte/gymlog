"use client";
import {useEffect,useState,useRef} from "react";
import Link from "next/link";
import {supabase} from "../lib/supabaseClient";
import {loadWorkouts} from "../lib/storage";
import {defaultSchedule} from "../lib/workoutSchedule";
import {TOKEN_RE,IMPORT_KEY,localToday,copySharedWorkout,type SharedWorkout} from "../lib/sharedWorkout";
import {loadSharedWorkout} from "../lib/sharedWorkoutClient";
import {event} from "../lib/gtag";
import "../components/shared-workout.css";
function pendingToken(){try{const p=JSON.parse(localStorage.getItem(IMPORT_KEY)||"null");return p&&p.expires>Date.now()&&TOKEN_RE.test(p.token)?String(p.token):"";}catch{return "";}}
export default function ImportSharedWorkout(){
 const [snapshot,setSnapshot]=useState<SharedWorkout|null>(null),[date,setDate]=useState(""),[selectedToken,setSelectedToken]=useState(""),[status,setStatus]=useState("Loading workout…"),[busy,setBusy]=useState(false);
 const lock=useRef(false);
 useEffect(()=>{let alive=true;setDate(localToday());const t=pendingToken();if(!t){setStatus("Open the shared workout link again to import it.");return;}setSelectedToken(t);void loadSharedWorkout(t).then(s=>{if(alive){setSnapshot(s);setStatus("");}}).catch(e=>{if(alive)setStatus(e.message);});return()=>{alive=false;};},[]);
 async function add(){if(lock.current||!snapshot)return;lock.current=true;setBusy(true);setStatus("");try{const token=pendingToken();if(!token||token!==selectedToken)throw Error("The pending workout changed. Reopen the original shared link.");const {data:{user},error}=await supabase.auth.getUser();if(error||!user?.email_confirmed_at||localStorage.getItem("gym-log-workouts-owner")!==user.id)throw Error("Sign in to your own Gym Log account first.");const fresh=await loadSharedWorkout(token);if(localStorage.getItem("gym-log-workouts-owner")!==user.id)throw Error("Your account changed. Reopen the shared link.");const next=copySharedWorkout(fresh,date,loadWorkouts(),"w_"+crypto.randomUUID(),defaultSchedule(date));localStorage.setItem("gym-log-workouts",JSON.stringify(next));localStorage.removeItem(IMPORT_KEY);event("shared_workout_imported",{format:fresh.mode});window.location.assign("/?workoutDate="+encodeURIComponent(date));}catch(e){setStatus(e instanceof Error?e.message:"Could not import workout.");lock.current=false;setBusy(false);}}
 return <main className="gl-share-page"><div className="gl-share-kicker">GYM LOG · IMPORT</div><h1>{snapshot?"Add "+snapshot.title:"Import workout"}</h1>{snapshot&&<section className="gl-share-card"><p>Choose a date. The workout will be added as a new, editable workout, with all completion flags reset. Your current workouts will not be replaced.</p><label htmlFor="gl-share-date">Workout date</label><input id="gl-share-date" type="date" value={date} onChange={e=>setDate(e.target.value)}/><button className="gl-share-cta" disabled={busy||!date} onClick={()=>void add()}>{busy?"Adding workout…":"Add to calendar"}</button></section>}{status&&<p role="status">{status}</p>}<Link href="/">Back to Gym Log</Link></main>;
}
