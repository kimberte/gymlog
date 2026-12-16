"use client";
import {useAppLanguage} from "../lib/interfaceLanguage";
import {useEffect,useRef,useState} from "react";
import SettingsModal from "../components/SettingsModal";
import {loadWorkouts,loadWeekStart,saveWeekStart,type WorkoutMap} from "../lib/storage";
import {upsertBackup} from "../lib/backup";
import {supabase} from "../lib/supabaseClient";
import {useWorkoutReminderSync} from "../lib/workoutReminderSync";
import "./settings-page.css";
export default function SettingsPage(){
 const {uiText}=useAppLanguage();
 const [workouts,setWorkouts]=useState<WorkoutMap>({}),[weekStart,setWeekStart]=useState<"sunday"|"monday">("sunday"),[uid,setUid]=useState<string|null>(null),[ready,setReady]=useState(false),[backupAt,setBackupAt]=useState<string|null>(null),[notice,setNotice]=useState("");
 const loaded=useRef(false),owner=useRef<string|null>(null),timer=useRef<ReturnType<typeof setTimeout>|null>(null);
 function toast(message:string){setNotice(message);if(timer.current)clearTimeout(timer.current);timer.current=setTimeout(()=>setNotice(""),4500);}
 useEffect(()=>{let alive=true;supabase.auth.getUser().then(({data,error})=>{if(!alive)return;const id=data.user?.id;if(error||!id||localStorage.getItem("gym-log-workouts-owner")!==id){setNotice("Unable to safely load this account’s settings. Return to the calendar and sign in again.");return;}owner.current=id;setUid(id);setWorkouts(loadWorkouts());setWeekStart(loadWeekStart());loaded.current=true;setReady(true);}).catch(()=>{if(alive)setNotice("Unable to load settings.");});return()=>{alive=false;loaded.current=false;if(timer.current)clearTimeout(timer.current)}},[]);
 useWorkoutReminderSync(workouts,uid,loaded);
 function persist(next:Record<string,any>){if(!loaded.current||!owner.current||localStorage.getItem("gym-log-workouts-owner")!==owner.current)throw Error("Account changed");localStorage.setItem("gym-log-workouts",JSON.stringify(next));setWorkouts(next as WorkoutMap);}
 async function backup(next:Record<string,any>){try{const {data}=await supabase.auth.getUser();if(!loaded.current||data.user?.id!==owner.current||localStorage.getItem("gym-log-workouts-owner")!==owner.current)return;setBackupAt(await upsertBackup(next));}catch{toast("Saved on this device. Cloud backup could not be updated.");}}
 if(!ready)return <main className="settings-page-shell"><h1>{uiText("Settings")}</h1><p role="status">{uiText(notice||"Loading settings…")}</p><a href="/">{uiText("Back to calendar")}</a></main>;
 return <main className="settings-page-root"><SettingsModal pageMode workouts={workouts} setWorkouts={persist} onDataSaved={next=>void backup(next)} onClose={()=>{window.location.href="/"}} toast={toast} weekStart={weekStart} setWeekStart={next=>{saveWeekStart(next);setWeekStart(next)}} lastBackupAt={backupAt}/>{notice&&<div role="status" className="toast">{notice}</div>}</main>;
}
