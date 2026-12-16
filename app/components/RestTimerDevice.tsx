"use client";
import {useAppLanguage} from "../lib/interfaceLanguage";
import {useEffect,useRef,useState} from "react";

type Preferences={notifications:boolean;wake:boolean};
const KEY="gym-log-rest-device-v1", EVENT="gymlog-rest-preferences", TAG="gym-log-rest-timer";
const defaults:Preferences={notifications:false,wake:false};
function read():Preferences{try{return {...defaults,...JSON.parse(localStorage.getItem(KEY)||"{}")};}catch{return defaults;}}
function usePreferences(){
 const [prefs,setPrefs]=useState(defaults);
 useEffect(()=>{const sync=()=>setPrefs(read());sync();window.addEventListener(EVENT,sync);window.addEventListener("storage",sync);return()=>{window.removeEventListener(EVENT,sync);window.removeEventListener("storage",sync);};},[]);
 return prefs;
}
function save(prefs:Preferences){try{localStorage.setItem(KEY,JSON.stringify(prefs));}catch{}window.dispatchEvent(new Event(EVENT));}
async function registration():Promise<ServiceWorkerRegistration>{
 const existing=await navigator.serviceWorker.getRegistration("/push/");
 const reg=existing?.scope.endsWith("/push/")?existing:await navigator.serviceWorker.register("/push/sw.js",{scope:"/push/"});
 if(!reg.active)await new Promise<void>((resolve,reject)=>{
  const worker=reg.installing||reg.waiting;
  if(!worker){reject(new Error("Notification worker unavailable"));return;}
  const timeout=window.setTimeout(()=>{worker.removeEventListener("statechange",check);reject(new Error("Notification worker not ready"));},10000);
  function check(){if(worker!.state==="activated"||worker!.state==="redundant"){window.clearTimeout(timeout);worker!.removeEventListener("statechange",check);if(worker!.state==="activated")resolve();else reject(new Error("Notification worker unavailable"));}}
  worker.addEventListener("statechange",check);check();
 });
 return reg;
}
export function RestTimerSettings(){const {uiText}=useAppLanguage();
 const prefs=usePreferences();
 const [status,setStatus]=useState(""),[busy,setBusy]=useState(false);
 async function toggle(){
  if(prefs.notifications){save({...read(),notifications:false});setStatus("Rest notifications disabled on this device.");return;}
  setBusy(true);
  try{
   if(!("Notification" in window)||!("serviceWorker" in navigator))throw new Error("Notifications unavailable. On iPhone, open the installed Home Screen app.");
   const permission=await Notification.requestPermission();
   if(permission!=="granted")throw new Error("Allow notifications in your browser or device settings.");
   await registration();save({...read(),notifications:true});setStatus("Rest notifications enabled on this device.");
  }catch(e){setStatus(e instanceof Error?e.message:"Could not enable notifications.");}finally{setBusy(false);}
 }
 return <section style={{display:"grid",gap:8,margin:"12px 0"}}><strong>{uiText("Rest timer")}</strong><small>{uiText("Device-only settings for standalone and workout rest timers.")}</small><button type="button" className="btn btnSoft" disabled={busy} onClick={()=>void toggle()}>{uiText(busy?"Checking…":prefs.notifications?"Disable rest notifications":"Enable rest notifications")}</button><small>{uiText("Shows a rest-end time in your notification tray. Completion alerts may be delayed until Gym Log resumes if your browser sleeps.")}</small><label style={{display:"flex",alignItems:"center",gap:10}}><input type="checkbox" checked={prefs.wake} onChange={e=>save({...read(),wake:e.target.checked})}/> {uiText("Keep screen awake during rest (supported browsers)")}</label>{status&&<small role="status">{uiText(status)}</small>}</section>;
}
type RestNotice={endAt:number|null;running:boolean;finishedAt?:number;url:string};
let noticeQueue=Promise.resolve();
export function useRestTimerDevice(notice:RestNotice|null,ready:boolean){
 const prefs=usePreferences();
 const last=useRef("");
 const end=notice?.endAt??null, running=!!notice?.running, finished=notice?.finishedAt??0,url=notice?.url??"/tools/rest-timer";
 useEffect(()=>{
  if(!ready)return;
  const allowed=prefs.notifications&&typeof Notification!=="undefined"&&Notification.permission==="granted";
  const complete=!running&&finished>0&&Date.now()-finished<300000;
  const mode=allowed&&(running&&end&&end>Date.now()?"running":complete?"complete":"");
  const signature=mode?mode+":"+String(end||finished)+":"+url:"none";
  if(last.current===signature)return;
  const previous=last.current;last.current=signature;
  // Do not register a worker just to clear a notification that was never enabled.
  if(!mode&&!previous&&!prefs.notifications)return;
  noticeQueue=noticeQueue.catch(()=>{}).then(async()=>{
   if(!("serviceWorker" in navigator)||last.current!==signature)return;
   const reg=mode?await registration():await navigator.serviceWorker.getRegistration("/push/");
   if(!reg||last.current!==signature)return;
   if(!mode){for(const n of await reg.getNotifications({tag:TAG}))n.close();return;}
   if(mode==="running"&&(!end||end<=Date.now()))return;
   const options:NotificationOptions & {renotify?:boolean}={tag:TAG,icon:"/brand-icon.png?v=4",body:mode==="running"?"Rest ends at "+new Date(end!).toLocaleTimeString([],{hour:"numeric",minute:"2-digit",second:"2-digit"})+". Tap to return to Gym Log.":"Time for your next set. Tap to return to Gym Log.",data:{url,restTimer:true},silent:mode==="running",renotify:mode==="complete"};
   // A persisted completion marker avoids replaying the alert on refresh.
   const delivered=mode==="complete"?"gym-log-rest-delivered-"+String(finished):"";
   if(delivered){try{if(localStorage.getItem("gym-log-last-rest-delivery")===delivered)return;}catch{}}
   await reg.showNotification(mode==="running"?"Gym Log · Rest timer running":"Gym Log · Rest complete",options);
   if(delivered)try{localStorage.setItem("gym-log-last-rest-delivery",delivered);}catch{}
  }).catch(()=>{});
 },[ready,prefs.notifications,end,running,finished,url]);
 useEffect(()=>{
  if(!prefs.wake||!running)return;
  type Lock={release:()=>Promise<void>;released:boolean};
  const api=(navigator as Navigator & {wakeLock?:{request:(kind:"screen")=>Promise<Lock>}}).wakeLock;
  if(!api)return;
  let active=true,lock:Lock|null=null,pending=false;
  async function acquire(){if(!active||pending||document.visibilityState!=="visible"||(lock&&!lock.released))return;pending=true;try{const next=await api!.request("screen");if(!active||document.visibilityState!=="visible")await next.release();else lock=next;}catch{}finally{pending=false;}}
  void acquire();document.addEventListener("visibilitychange",acquire);
  return()=>{active=false;document.removeEventListener("visibilitychange",acquire);if(lock&&!lock.released)void lock.release().catch(()=>{});};
 },[prefs.wake,running]);
}
