"use client";
import FirstWeekCard from "./components/FirstWeekCard";
import {useAppLanguage} from "./lib/interfaceLanguage";
import { useEffect, useRef, useState } from "react";
import AiBuilder from "./components/AiBuilder";
import {trackActivation} from "./lib/activation";
import MyPrograms from "./components/MyPrograms";
import useAiPreviewAccess,{useAiOfferVisibility} from "./components/useAiPreviewAccess";
import type {AiProgram} from "./lib/aiBuilder";
import {importAiCalendar} from "./lib/aiCalendarImport";
import WorkoutCalendar from "./components/WorkoutCalendar";
import {defaultSchedule,copiedSchedule,moveWorkoutDates} from "./lib/workoutSchedule";
import {useWorkoutReminderSync} from "./lib/workoutReminderSync";
import AppDrawer from "./components/AppDrawer";
import TrainerWorkoutStrip from "./components/TrainerWorkoutStrip";
import {prescriptionDraft} from "./lib/structuredCoaching";
import {parseStructuredFromNotes,removeStructuredBlock} from "./lib/structuredNotes";
import Link from "next/link";
import WorkoutEditor from "./components/WorkoutEditor";
import SettingsModal from "./components/SettingsModal";
import { getDayEntries, type WorkoutEntry, loadWorkouts, saveWorkouts } from "./lib/storage";
import { supabase } from "./lib/supabaseClient";
import { upsertBackup } from "./lib/backup";
import { shareNodeAsPng } from "./lib/shareImage";
import { ensureTrialStarted, getProStatus, type ProStatus } from "./lib/entitlements";

type WeekStart = "sunday" | "monday";
const WEEKSTART_KEY = "gym-log-week-start";
const WELCOME_SEEN_DATE_KEY = "gym-log-welcome-seen-date";

function loadWeekStart(): WeekStart {
  if (typeof window === "undefined") return "sunday";
  try { return localStorage.getItem(WEEKSTART_KEY) === "monday" ? "monday" : "sunday"; } catch { return "sunday"; }
}
function saveWeekStart(v: WeekStart) { try { localStorage.setItem(WEEKSTART_KEY, v); } catch {} }
function localDateKey(d = new Date()) { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; }
function CalendarIcon({ size = 20 }: { size?: number }) { return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><path d="M7 2v3M17 2v3" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/><path d="M4.5 9h15" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/><path d="M6.5 5h11A2.5 2.5 0 0 1 20 7.5v12A2.5 2.5 0 0 1 17.5 22h-11A2.5 2.5 0 0 1 4 19.5v-12A2.5 2.5 0 0 1 6.5 5Z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round"/><path d="M7.5 12h3M13.5 12h3M7.5 16h3M13.5 16h3" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/></svg>; }
function ListIcon({ size = 20 }: { size?: number }) { return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><path d="M7 7h14M7 12h14M7 17h14" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/><circle cx="4.5" cy="7" r="1.2" fill="currentColor"/><circle cx="4.5" cy="12" r="1.2" fill="currentColor"/><circle cx="4.5" cy="17" r="1.2" fill="currentColor"/></svg>; }
function ProgramsIcon({ size = 20 }: { size?: number }) { return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="3" stroke="currentColor" strokeWidth="2"/><path d="M8 8h8M8 12h8M8 16h5" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/><circle cx="17" cy="16" r="1.2" fill="currentColor"/></svg>; }
function ToolsIcon({ size = 20 }: { size?: number }) { return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><rect x="3.5" y="7" width="17" height="13" rx="2.5" stroke="currentColor" strokeWidth="2"/><path d="M8 7V5.8A1.8 1.8 0 0 1 9.8 4h4.4A1.8 1.8 0 0 1 16 5.8V7M8 12h8M8 16h3M14 16h2" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>; }
function SettingsIcon({ size = 20 }: { size?: number }) { return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><path d="M12 2.75 13.6 4.35 15.85 3.95 17.15 5.9 19.1 6.2 19.4 8.45 21 10.05 20.1 12 21 13.95 19.4 15.55 19.1 17.8 17.15 18.1 15.85 20.05 13.6 19.65 12 21.25 10.4 19.65 8.15 20.05 6.85 18.1 4.9 17.8 4.6 15.55 3 13.95 3.9 12 3 10.05 4.6 8.45 4.9 6.2 6.85 5.9 8.15 3.95 10.4 4.35 12 2.75Z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round"/><path d="M12 15.4a3.4 3.4 0 1 0 0-6.8 3.4 3.4 0 0 0 0 6.8Z" stroke="currentColor" strokeWidth="2"/></svg>; }
function ShareIcon({ size = 20 }: { size?: number }) { return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><path d="M12 3v10" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/><path d="M8 7l4-4 4 4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/><path d="M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/></svg>; }
function PeopleIcon({ size = 20 }: { size?: number }) { return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><path d="M9 11a3 3 0 1 1 0-6 3 3 0 0 1 0 6Z" stroke="currentColor" strokeWidth="2"/><path d="M17 12a2.5 2.5 0 1 1 0-5 2.5 2.5 0 0 1 0 5Z" stroke="currentColor" strokeWidth="2"/><path d="M2.5 20c0-3.2 3.1-5.8 7-5.8 2.3 0 4.4.9 5.7 2.3" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/><path d="M12.8 16.1c1.1-1.2 2.6-1.9 4.4-1.9 3 0 5.3 2.4 5.3 5.8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>; }

export default function HomePage() {
 const {uiText}=useAppLanguage();
  const [workouts, setWorkouts] = useState<Record<string, any>>({});
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  useEffect(()=>{const open=(event:Event)=>{const d=(event as CustomEvent<{date:string}>).detail?.date;if(d&&/^\d{4}-\d{2}-\d{2}$/.test(d))setSelectedDate(d);};const message=(event:MessageEvent)=>{if(event.data?.type!=="gym-log-open-rest")return;let saved;try{saved=JSON.parse(localStorage.getItem("gym-log-persistent-timer")||"null");}catch{}const date=event.data.date;if(typeof date==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(date))window.dispatchEvent(new CustomEvent("gymlog-open-rest",{detail:{date,entryId:saved?.restSource?.date===date?saved.restSource.entryId:undefined}}));};window.addEventListener("gymlog-open-rest",open);navigator.serviceWorker?.addEventListener("message",message);return()=>{window.removeEventListener("gymlog-open-rest",open);navigator.serviceWorker?.removeEventListener("message",message);};},[]);
  const [showSettings, setShowSettings] = useState(false);
  useEffect(()=>{const url=new URL(window.location.href);if(url.searchParams.get("settings")==="1"){url.searchParams.delete("settings");window.location.replace("/settings"+url.search+url.hash);}},[]);
  const [stacked, setStacked] = useState(false);
  const [holdDate, setHoldDate] = useState<string | null>(null);
  const [moveRequest,setMoveRequest]=useState<{dates:string[];entryId?:string}|null>(null);
  const [moveDate,setMoveDate]=useState("");
  const [moveError,setMoveError]=useState("");
  const [clipboard, setClipboard] = useState<WorkoutEntry[] | null>(null);
  const [multiSelect, setMultiSelect] = useState(false);
  const [selectedDates, setSelectedDates] = useState<string[]>([]);
  const [bulkClipboard, setBulkClipboard] = useState<{ offset: number; entries: WorkoutEntry[] }[] | null>(null);
  const [confirmBulkDelete, setConfirmBulkDelete] = useState(false);
  const [pasteChoice, setPasteChoice] = useState<string | null>(null);
  const [undoSnapshot, setUndoSnapshot] = useState<Record<string, any> | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const calendarCaptureRef = useRef<HTMLDivElement | null>(null);
  const [weekStart, setWeekStart] = useState<WeekStart>("sunday");
  const [isSignedIn, setIsSignedIn] = useState(false);
  const [sessionUserId, setSessionUserId] = useState<string | null>(null);
  const aiAllowed=useAiPreviewAccess("individual",sessionUserId),aiOfferVisible=useAiOfferVisibility();
  const [aiOpen,setAiOpen]=useState(false),[myProgramsOpen,setMyProgramsOpen]=useState(false);
  useEffect(()=>{const open=()=>{if(new URL(window.location.href).searchParams.get("myPrograms")==="1"){setMyProgramsOpen(true);setAiOpen(false)}};open();window.addEventListener("popstate",open);return()=>window.removeEventListener("popstate",open)},[]);
  useEffect(()=>{
    if(!sessionUserId)return;
    let active=true;
    const refresh=async()=>{
      const {data,error}=await supabase.from("trainer_planned_workouts").select("id,date_key,title,exercises,completed_at,client_approved_at,client_removed_at,created_at,performance_log").eq("client_id",sessionUserId).order("date_key");
      if(!active||error||!data)return;
      setWorkouts(prev=>{
        const next={...prev};let changed=false;
        for(const p of data){
          const id="trainer_"+p.id;
          const entries=getDayEntries(next,p.date_key);
          const existing=entries.find(e=>e.id===id);
          if(p.client_removed_at||!p.client_approved_at){if(existing){next[p.date_key]={...next[p.date_key],entries:entries.filter(e=>e.id!==id)};changed=true;}continue;}
          const prescription=(Array.isArray(p.exercises)?p.exercises:[]).map((ex:unknown)=>typeof ex==="string"?ex:ex&&typeof ex==="object"&&"name" in ex?String(ex.name):JSON.stringify(ex)).join("\n");
          if(!existing&&entries.length>=3)continue;
          const old=existing as (WorkoutEntry & {trainerPrescription?:string})|undefined;
          const same=old?.trainerPrescription===prescription;
          const legacy=old?.notes&&old.notes!==old.trainerPrescription&&old.notes!==prescription?old.notes:"";
          const remote=p.performance_log?.structured_workout;
          const structured=same&&old?.structured?.rows?old.structured:remote&&Array.isArray(remote.rows)?remote:same&&legacy&&parseStructuredFromNotes(legacy)?parseStructuredFromNotes(legacy):prescriptionDraft(p.title,p.exercises||[]);
          const notes=same&&old?.notes!==undefined?(old.notes===prescription?"":old.notes):legacy?removeStructuredBlock(legacy):typeof p.performance_log?.notes==="string"&&p.performance_log.notes!==prescription?p.performance_log.notes:"";
          const entry:WorkoutEntry={...(old||defaultSchedule(p.date_key)),id,title:p.title,notes,mode:"structured",structured,trainerPrescription:prescription,completedAt:p.completed_at??null,createdAt:old?.createdAt??p.created_at};
          if(existing&&JSON.stringify(existing)===JSON.stringify(entry))continue;
          next[p.date_key]={...next[p.date_key],entries:[...entries.filter(e=>e.id!==id),entry]};changed=true;
        }
        return changed?next:prev;
      });
    };
    void refresh();const timer=window.setInterval(refresh,15000);window.addEventListener("focus",refresh);
    return()=>{active=false;window.clearInterval(timer);window.removeEventListener("focus",refresh)};
  },[sessionUserId]);
  const [proStatus, setProStatus] = useState<ProStatus>({ isPro: false, reason: "signed_out" });
  const [lastBackupAt, setLastBackupAt] = useState<string | null>(null);
  const lastBackupHashRef = useRef<string>("");
  const backupBusyRef = useRef(false);
  const didLoadRef = useRef(false);
  const handledAuthReturnRef = useRef(false);

  useEffect(() => { if (typeof window === "undefined") return; try { const url = new URL(window.location.href); const hasSpecialFlow = Boolean(url.searchParams.get("auth") || url.searchParams.get("confirmed") || url.searchParams.get("imported") || url.searchParams.get("template") || url.searchParams.get("start") || url.searchParams.get("reset") || url.searchParams.get("workoutDate") || url.hash.includes("access_token=")); const seenDate = localStorage.getItem(WELCOME_SEEN_DATE_KEY); const today = localDateKey(); if (seenDate !== today && !hasSpecialFlow) { window.location.replace("/welcome"); } } catch {} }, []);
  useEffect(() => { let initialWorkouts = loadWorkouts(); setWeekStart(loadWeekStart()); if (typeof window !== "undefined") { try { const url = new URL(window.location.href); const authIntent = url.searchParams.get("auth"); const returnTo = url.searchParams.get("returnTo"); if (authIntent === "signup" || authIntent === "signin") { setShowSettings(true); localStorage.setItem("gym-log-auth-intent", authIntent); if (returnTo) localStorage.setItem("gym-log-auth-return-to", returnTo); } const reminderDate=url.searchParams.get("workoutDate");if(reminderDate&&/^\d{4}-\d{2}-\d{2}$/.test(reminderDate)){setSelectedDate(reminderDate);url.searchParams.delete("workoutDate");window.history.replaceState({},"",url.pathname+(url.searchParams.toString()?"?"+url.searchParams.toString():""));} const importedFlag = url.searchParams.get("imported") === "1"; const importSlug = String(url.searchParams.get("template") || "").trim(); const importStartDate = String(url.searchParams.get("start") || "").trim(); const pendingImportRaw = localStorage.getItem("gym-log-template-import-pending"); let pendingSlug = "", pendingStartDate = ""; if (pendingImportRaw) { try { const pending = JSON.parse(pendingImportRaw); pendingSlug = String(pending?.slug || "").trim(); pendingStartDate = String(pending?.startDate || "").trim(); } catch {} } const slug = importSlug || pendingSlug, startDate = importStartDate || pendingStartDate; if (slug && startDate) { localStorage.removeItem("gym-log-template-import-pending"); window.location.replace(`/import-template/${encodeURIComponent(slug)}?start=${encodeURIComponent(startDate)}`); } if (importedFlag) showToast("Template imported"); if (importedFlag || importSlug || importStartDate) { url.searchParams.delete("imported"); url.searchParams.delete("template"); url.searchParams.delete("start"); window.history.replaceState({}, "", `${url.pathname}${url.searchParams.toString() ? `?${url.searchParams.toString()}` : ""}`); } } catch {} } setWorkouts(initialWorkouts); didLoadRef.current = true; }, []);
  useEffect(() => { if (didLoadRef.current) saveWorkouts(workouts); }, [workouts]);
  useWorkoutReminderSync(workouts,sessionUserId,didLoadRef);
  useEffect(() => { if (didLoadRef.current) saveWeekStart(weekStart); }, [weekStart]);
  function showToast(msg: string) { setToast(msg); window.setTimeout(() => setToast(null), 1400); }
  useEffect(() => {
    if (handledAuthReturnRef.current || typeof window === "undefined") return;
    handledAuthReturnRef.current = true;
    const url=new URL(window.location.href);
    // Registration returns are handled by ConsumerAccess and the shared account route.
    if(url.searchParams.get("reset")==="success")void supabase.auth.getSession().then(({data,error})=>{if(!error&&data.session?.user){showToast("Password updated successfully");url.searchParams.delete("reset");window.history.replaceState({},"",url.pathname+url.search);}}).catch(()=>{});
  }, []);
  useEffect(() => {
    let alive=true, revision=0;
    let timer:ReturnType<typeof setTimeout>|undefined;
    function apply(session:Awaited<ReturnType<typeof supabase.auth.getSession>>["data"]["session"]){
      if(!alive)return;
      const uid=session?.user?.id??null,current=++revision;
      setIsSignedIn(Boolean(uid));setSessionUserId(uid);
      if(timer!==undefined)clearTimeout(timer);
      if(!uid){setProStatus({isPro:false,reason:"signed_out"});return;}
      // Supabase auth callbacks must not await another Supabase request.
      timer=setTimeout(()=>{void(async()=>{
        try{await ensureTrialStarted(uid);const status=await getProStatus(uid);if(alive&&current===revision)setProStatus(status);}
        catch{if(alive&&current===revision)setProStatus({isPro:false,reason:"free"});}
      })()},0);
    }
    const {data:{subscription}}=supabase.auth.onAuthStateChange((_event,session)=>apply(session));
    void supabase.auth.getSession().then(({data})=>{if(revision===0)apply(data.session)}).catch(()=>{if(revision===0)apply(null)});
    return()=>{alive=false;if(timer!==undefined)clearTimeout(timer);subscription.unsubscribe()};
  }, []);
  async function requestBackup(nextWorkouts: Record<string, any>) { if (!isSignedIn || !proStatus.isPro || !didLoadRef.current || backupBusyRef.current) return; try { const hash = JSON.stringify(nextWorkouts ?? {}); if (hash === lastBackupHashRef.current) return; backupBusyRef.current = true; const updatedAt = await upsertBackup(nextWorkouts); lastBackupHashRef.current = hash; setLastBackupAt(updatedAt); } catch {} finally { backupBusyRef.current = false; } }
  async function onShareCalendar() { if (selectedDate) { showToast("Close the editor to share"); return; } if (showSettings) { showToast("Close settings to share"); return; } const node = calendarCaptureRef.current; if (!node) { showToast("Nothing to share"); return; } try { showToast("Preparing image…"); const now = new Date(); await shareNodeAsPng({ node, filename: `gym-log-calendar-${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,"0")}-${String(now.getDate()).padStart(2,"0")}.png`, title: "Gym Log" }); } catch { showToast("Share failed"); } }

  function copyFromDate(date: string, index?: number) {
    const entries = getDayEntries(workouts, date).filter(e => Boolean(e.title?.trim() || e.notes?.trim()));
    const selected = index === undefined ? entries : entries.slice(index, index + 1);
    if (!selected.length) { showToast("No workout to copy"); return; }
    setClipboard(selected.map(e => ({ ...e, structured: e.structured ? structuredClone(e.structured) : undefined })));
    setHoldDate(null);
    showToast(selected.length === 1 ? "Workout copied — hold another date to paste" : `${selected.length} workouts copied`);
  }
  function pasteToDate(date: string) {
    if (!clipboard?.length) return;
    const current = getDayEntries(workouts, date);
    if (current.length + clipboard.length > 3) { showToast("Not enough space — maximum 3 workouts per day"); return; }
    const now = new Date().toISOString();
    const copies = clipboard.map((e, i) => ({ ...e, ...copiedSchedule(e,date),trainerPrescription:undefined, id: `copy_${Date.now()}_${i}_${Math.random().toString(16).slice(2)}`, createdAt: now, updatedAt: now, structured: e.structured ? structuredClone(e.structured) : undefined }));
    const next = { ...workouts, [date]: { ...(workouts[date] || {}), entries: [...current, ...copies] } };
    setWorkouts(next);
    void requestBackup(next);
    setHoldDate(null);
    showToast(`${copies.length} workout${copies.length === 1 ? "" : "s"} pasted`);
  }
  function dateShift(key: string, offset: number) {
    const [y,m,d] = key.split("-").map(Number);
    const date = new Date(y,m-1,d+offset);
    return localDateKey(date);
  }
  function dayDifference(a: string,b: string) {
    const parse = (s: string) => { const [y,m,d]=s.split("-").map(Number); return Date.UTC(y,m-1,d); };
    return Math.round((parse(b)-parse(a))/86400000);
  }
  function selectCalendarDate(date: string) {
    if (!multiSelect) { setSelectedDate(date); return; }
    setSelectedDates(prev => prev.includes(date) ? prev.filter(d=>d!==date) : [...prev,date].sort());
  }
  function beginMultiSelect(date?: string) {
    setHoldDate(null); setMultiSelect(true); setSelectedDates(date ? [date] : []);
  }
  function copySelectedDates() {
    const dates = selectedDates.filter(key=>getDayEntries(workouts,key).length>0).sort();
    if (!dates.length) { showToast("Select dates with workouts"); return; }
    const anchor = dates[0];
    const copied = dates.map(key=>({offset:dayDifference(anchor,key),entries:getDayEntries(workouts,key).map(e=>structuredClone(e))}));
    setBulkClipboard(copied); setClipboard(null); setMultiSelect(false); setSelectedDates([]);
    showToast(`${dates.length} dates copied — hold destination start date`);
  }
  async function pasteSelectedDates(start: string, replace: boolean) {
    if (!bulkClipboard?.length) return;
    const targets = bulkClipboard.map(item=>({key:dateShift(start,item.offset),entries:item.entries}));
    if (targets.some(({key,entries})=>!replace && getDayEntries(workouts,key).length+entries.length>3)) {
      showToast("Some dates exceed 3 workouts — use Replace"); return;
    }
    const removedIds=replace?targets.flatMap(({key})=>getDayEntries(workouts,key).filter(e=>e.id.startsWith("trainer_")).map(e=>e.id.slice(8))):[];
    if(removedIds.length){if(!window.confirm("This replaces trainer workouts. Removed assignments will need fresh approval. Continue?"))return;const {error}=await supabase.rpc("remove_trainer_workouts",{p_workout_ids:removedIds});if(error){showToast("Could not remove trainer workouts: "+error.message);return;}}
    const next = structuredClone(workouts);
    const now = new Date().toISOString();
    targets.forEach(({key,entries})=>{
      const existing = replace ? [] : getDayEntries(next,key);
      const copies = entries.map((e,i)=>({...structuredClone(e),...copiedSchedule(e,key),trainerPrescription:undefined,id:`copy_${Date.now()}_${i}_${Math.random().toString(16).slice(2)}`,createdAt:now,updatedAt:now}));
      next[key] = {...(next[key]||{}),entries:[...existing,...copies]};
    });
    setUndoSnapshot(removedIds.length?null:workouts); setWorkouts(next); void requestBackup(next);
    setPasteChoice(null); setHoldDate(null);
    showToast(removedIds.length?`${targets.length} dates pasted`:`${targets.length} dates pasted — Undo available`);
  }
  async function deleteSelectedDates() {
    const removedIds=selectedDates.flatMap(key=>getDayEntries(workouts,key).filter(e=>e.id.startsWith("trainer_")).map(e=>e.id.slice(8)));
    if(removedIds.length){const {error}=await supabase.rpc("remove_trainer_workouts",{p_workout_ids:removedIds});if(error){showToast("Could not remove trainer workouts: "+error.message);return;}}
    const next = structuredClone(workouts);
    selectedDates.forEach(key=>{ if (next[key]) { next[key] = {...next[key],entries:[],pb:false}; } });
    setUndoSnapshot(removedIds.length?null:workouts); setWorkouts(next); void requestBackup(next);
    setConfirmBulkDelete(false); setMultiSelect(false); setSelectedDates([]);
    showToast(removedIds.length?"Workouts deleted. Trainer assignments require new approval.":"Workouts deleted — Undo available");
  }
  function importAi(p:AiProgram,start:string){if(!sessionUserId||localStorage.getItem("gym-log-workouts-owner")!==sessionUserId)return;const result=importAiCalendar(workouts,p,start);if("error" in result){window.alert(result.error);return;}if(!window.confirm("Add "+result.count+" editable personal workouts without replacing existing entries?"))return;setUndoSnapshot(workouts);setWorkouts(result.workouts);void requestBackup(result.workouts);setAiOpen(false);setMyProgramsOpen(false);showToast("Program added — Undo available");void trackActivation("program_imported");}
  function beginMove(dates:string[],entryId?:string){const chosen=dates.filter(key=>getDayEntries(workouts,key).length).sort();if(!chosen.length){showToast("No workouts to move");return;}setMoveRequest({dates:chosen,entryId});setMoveDate(chosen[0]);setMoveError("");setHoldDate(null);}
  function confirmMove(){if(!moveRequest)return;const result=moveWorkoutDates(workouts,moveRequest.dates,moveDate,moveRequest.entryId);if("error" in result){setMoveError(result.error);return;}setUndoSnapshot(workouts);setWorkouts(result.workouts);void requestBackup(result.workouts);setMoveRequest(null);setMultiSelect(false);setSelectedDates([]);showToast("Workouts moved — Undo available");}
  function undoBulkChange() {
    if (!undoSnapshot) return;
    setWorkouts(undoSnapshot); void requestBackup(undoSnapshot); setUndoSnapshot(null);
    showToast("Change undone");
  }
  const heldEntries = holdDate ? getDayEntries(workouts, holdDate).filter(e => Boolean(e.title?.trim() || e.notes?.trim())) : [];
  const brandStyle: React.CSSProperties = { appearance: "none", WebkitAppearance: "none", border: 0, margin: 0, padding: "4px 8px 4px 4px", background: "transparent", color: "var(--text)", display: "inline-flex", alignItems: "center", gap: 9, minHeight: 40, borderRadius: 12, font: "inherit", textAlign: "left", lineHeight: 1, cursor: "pointer" };

  return <><header className="top-bar gym-compact-header" style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:8,padding:"8px 12px"}}><button type="button" className="brand" title={uiText("Gym Log welcome")} aria-label={uiText("Gym Log welcome")} onClick={()=>{window.location.href="/welcome"}} style={brandStyle}><img src="/gym-log-mark.svg" alt="" className="brand-logo" width={78} height={32}/></button><div style={{display:"flex",alignItems:"center",gap:8,marginLeft:"auto"}}><nav className="main-nav gym-compact-actions" style={{display:"flex",alignItems:"center",gap:6,flexWrap:"nowrap",minWidth:0}}><button className="icon-btn nav-item" title={uiText("Share calendar")} aria-label={uiText("Share calendar")} onClick={onShareCalendar} disabled={Boolean(selectedDate)||Boolean(showSettings)}><ShareIcon/><span className="nav-label">{uiText("Share")}</span></button><button className="icon-btn nav-item" title={uiText("Toggle calendar view")} aria-label={uiText("Toggle calendar view")} onClick={()=>setStacked(s=>!s)}>{stacked?<ListIcon/>:<CalendarIcon/>}<span className="nav-label">{uiText("View")}</span></button></nav><AppDrawer onSettings={()=>setShowSettings(true)} onMyPrograms={sessionUserId?()=>{setMyProgramsOpen(true);setAiOpen(false)}:undefined} onAi={aiAllowed?()=>{setMyProgramsOpen(false);setAiOpen(true)}:aiOfferVisible&&isSignedIn?()=>window.location.assign("/ai-upgrade?mode=individual"):undefined}/></div></header>{!isSignedIn && <div style={{ margin: "10px 16px", padding: "8px 12px", borderRadius: 10, fontSize: 13, background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.12)", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}><span style={{ opacity: .85 }}>{uiText("Not signed in.")}</span><button style={{ fontSize: 12, padding: "4px 8px", borderRadius: 6, border: "1px solid rgba(255,255,255,0.2)", background: "rgba(255,255,255,0.08)", cursor: "pointer" }} onClick={() => setShowSettings(true)}>{uiText("Open Settings")}</button></div>}<TrainerWorkoutStrip userId={sessionUserId} />{myProgramsOpen&&sessionUserId&&<div style={{padding:"8px 16px"}}><MyPrograms key={sessionUserId} userId={sessionUserId} onClose={()=>{setMyProgramsOpen(false);const url=new URL(window.location.href);url.searchParams.delete("myPrograms");window.history.replaceState(null,"",url.toString())}} onApply={importAi}/></div>}{isSignedIn&&(aiAllowed||aiOfferVisible)&&<div style={{padding:"8px 16px"}}><button className="btn btnSoft" onClick={()=>aiAllowed?(setMyProgramsOpen(false),setAiOpen(v=>!v)):window.location.assign("/ai-upgrade?mode=individual")}>{uiText("✦ AI Builder")}</button>{aiOpen&&aiAllowed&&<AiBuilder mode="individual" onClose={()=>setAiOpen(false)} onApply={importAi}/>}</div>}{sessionUserId&&!multiSelect&&!selectedDate&&<FirstWeekCard workouts={workouts} open={setSelectedDate}/>}<div ref={calendarCaptureRef} style={{ position: "relative" }}><WorkoutCalendar workouts={workouts} onSelectDate={selectCalendarDate} onHoldDate={multiSelect ? undefined : setHoldDate} stacked={stacked} weekStart={weekStart} selectedDate={selectedDate} multiSelect={multiSelect} selectedDates={selectedDates} /></div>{!multiSelect && undoSnapshot && <div style={{padding:"8px 16px"}}><button className="btn btnSoft" onClick={undoBulkChange}>{uiText("Undo last change")}</button></div>}{multiSelect && <div role="toolbar" aria-label={uiText("Selected date actions")} style={{position:"fixed",bottom:"max(12px, env(safe-area-inset-bottom))",left:12,right:12,zIndex:9000,margin:"0 auto",maxWidth:480,display:"flex",alignItems:"center",gap:8,padding:10,borderRadius:16,background:"var(--surface, #202126)",border:"1px solid var(--border, #555)",boxShadow:"0 8px 35px #0009"}}><span style={{fontSize:13,fontWeight:700,whiteSpace:"nowrap",minWidth:65}}>{selectedDates.length} {uiText("selected")}</span><button className="btn btnPrimary" style={{flex:1,minWidth:0,padding:"10px 6px"}} disabled={!selectedDates.length} onClick={copySelectedDates}>{uiText("Copy")}</button><button className="btn btnSoft" style={{flex:1,minWidth:0,padding:"10px 6px"}} disabled={!selectedDates.length} onClick={()=>beginMove(selectedDates)}>{uiText("Move")}</button><button className="btn btnSoft" style={{flex:1,minWidth:0,padding:"10px 6px"}} disabled={!selectedDates.length} onClick={()=>setConfirmBulkDelete(true)}>{uiText("Delete")}</button><button className="btn btnSoft" style={{padding:"10px 8px"}} onClick={()=>{setMultiSelect(false);setSelectedDates([]);}}>{uiText("Done")}</button></div>}{confirmBulkDelete && <div role="dialog" aria-modal="true" style={{position:"fixed",inset:0,zIndex:11000,background:"#000b",display:"grid",placeItems:"center",padding:20}}><div style={{background:"var(--surface)",padding:22,borderRadius:16,maxWidth:420,width:"100%",display:"grid",gap:12}}><strong>Delete {selectedDates.reduce((n,key)=>n+getDayEntries(workouts,key).length,0)} workouts across {selectedDates.length} selected dates?</strong><p>{uiText("This removes workouts from the selected dates. Personal workouts can be undone; removed trainer assignments require fresh approval.")}</p><button className="btn btnPrimary" onClick={deleteSelectedDates}>{uiText("Delete workouts")}</button><button className="btn btnSoft" onClick={()=>setConfirmBulkDelete(false)}>{uiText("Cancel")}</button></div></div>}{pasteChoice && <div role="dialog" aria-modal="true" style={{position:"fixed",inset:0,zIndex:11000,background:"#000b",display:"grid",placeItems:"center",padding:20}}><div style={{background:"var(--surface)",padding:22,borderRadius:16,maxWidth:420,width:"100%",display:"grid",gap:12}}><strong>Paste workouts starting {pasteChoice}</strong><p>{uiText("Original spacing and order will be preserved.")}</p><button className="btn btnPrimary" onClick={()=>pasteSelectedDates(pasteChoice,false)}>{uiText("Add to existing workouts")}</button><button className="btn btnSoft" onClick={()=>pasteSelectedDates(pasteChoice,true)}>{uiText("Replace workouts on destination dates")}</button><button className="btn btnSoft" onClick={()=>setPasteChoice(null)}>{uiText("Cancel")}</button></div></div>}{holdDate && <div role="presentation" onClick={() => setHoldDate(null)} style={{ position:"fixed",inset:0,zIndex:10000,background:"rgba(0,0,0,.55)",display:"flex",alignItems:"flex-end",justifyContent:"center" }}><div role="dialog" aria-modal="true" aria-label={uiText("Workout date actions")} onClick={e => e.stopPropagation()} style={{ width:"min(100%,440px)",padding:20,borderRadius:"18px 18px 0 0",background:"var(--surface, #202126)",color:"var(--text, white)",display:"grid",gap:10,boxShadow:"0 -8px 30px #0005" }}><strong>{holdDate} · {uiText("Workout actions")}</strong><button type="button" onClick={()=>beginMultiSelect(holdDate)} style={{padding:12,borderRadius:10}}>{uiText("Select multiple dates")}</button>{bulkClipboard && <button type="button" onClick={()=>{setPasteChoice(holdDate);setHoldDate(null);}} style={{padding:12,borderRadius:10,background:"var(--accent)",color:"#111",fontWeight:700}}>Paste {bulkClipboard.length} copied dates here</button>}{clipboard && <button type="button" onClick={() => pasteToDate(holdDate)} style={{padding:12,borderRadius:10,background:"var(--accent,#ff6b35)",color:"#111",fontWeight:700}}>Paste {clipboard.length} workout{clipboard.length === 1 ? "" : "s"} here</button>}{heldEntries.length === 1 && <button type="button" onClick={() => copyFromDate(holdDate,0)} style={{padding:12,borderRadius:10}}>{uiText("Copy")} {heldEntries[0].title || "Workout"}</button>}{heldEntries.length > 1 && <><small>{uiText("Choose which workout to copy")}</small>{heldEntries.map((entry,i)=><button type="button" key={entry.id || i} onClick={() => copyFromDate(holdDate,i)} style={{padding:12,borderRadius:10}}>{uiText("Copy")} {entry.title || `Workout ${i+1}`}</button>)}<button type="button" onClick={() => copyFromDate(holdDate)} style={{padding:12,borderRadius:10}}>Copy all {heldEntries.length} workouts</button></>}{heldEntries.filter(e=>!e.completedAt&&!e.id.startsWith("trainer_")).map(e=><button key={"move-"+e.id} type="button" onClick={()=>beginMove([holdDate],e.id)} style={{padding:12,borderRadius:10}}>{uiText("Move")} {e.title||"Workout"}</button>)}{heldEntries.length>1&&heldEntries.every(e=>!e.completedAt&&!e.id.startsWith("trainer_"))&&<button type="button" onClick={()=>beginMove([holdDate])} style={{padding:12,borderRadius:10}}>{uiText("Move all workouts")}</button>}{clipboard && <button type="button" onClick={() => {setClipboard(null);setHoldDate(null);showToast("Clipboard cleared");}} style={{padding:10}}>{uiText("Clear copied workout")}</button>}<button type="button" onClick={() => setHoldDate(null)} style={{padding:10}}>{uiText("Cancel")}</button></div></div>}{moveRequest&&<div role="dialog" aria-modal="true" aria-label={uiText("Move workouts")} style={{position:"fixed",inset:0,zIndex:11000,background:"#000b",display:"grid",placeItems:"center",padding:20}}><div style={{background:"var(--surface)",padding:22,borderRadius:16,maxWidth:420,width:"100%",display:"grid",gap:12}}><strong>Move {moveRequest.dates.length>1?moveRequest.dates.length+" workout dates":"workout"}</strong><label>{uiText("New start date")} <input type="date" value={moveDate} onChange={e=>{setMoveDate(e.target.value);setMoveError("");}}/></label><small>{uiText("Original spacing, workout times and contents are preserved. Existing workouts will not be replaced.")}</small>{moveError&&<p role="alert">{moveError}</p>}<button className="btn btnPrimary" onClick={confirmMove}>{uiText("Move workouts")}</button><button className="btn btnSoft" onClick={()=>setMoveRequest(null)}>{uiText("Cancel")}</button></div></div>}{selectedDate && <WorkoutEditor date={selectedDate} workouts={workouts} setWorkouts={setWorkouts} onSaved={next => requestBackup(next)} onClose={() => setSelectedDate(null)} toast={showToast} />}{showSettings && <SettingsModal workouts={workouts} setWorkouts={setWorkouts} onDataSaved={next => requestBackup(next)} onClose={() => setShowSettings(false)} toast={showToast} weekStart={weekStart} setWeekStart={setWeekStart} lastBackupAt={lastBackupAt} />}{toast && <div className="toast">{uiText(toast)}</div>}</>;
}
