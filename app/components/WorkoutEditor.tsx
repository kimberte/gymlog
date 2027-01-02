"use client";
import {WorkoutActions,WorkoutIcon,type Action} from "./WorkoutActions";
import {resolved,clock,restSeconds,nextOpen,replaceRemaining} from "../lib/workoutFocus";
import {useAppLanguage} from "../lib/interfaceLanguage";

import {firstCompletion} from "../lib/programJourney";
import {event as trackProgramEvent} from "../lib/gtag";
import {trackActivation} from "../lib/activation";
import {trackEngagement} from "../lib/engagement";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { WorkoutEntry, WorkoutMap, getDayEntries,loadDefaultWorkoutMode } from "../lib/storage";
import PrescriptionEditor from "./PrescriptionEditor";
import {useToolTimer} from "./ThemeControl";
import {defaultSchedule,formatWorkoutTime,reminderOptions,loadWorkoutSchedule} from "../lib/workoutSchedule";
import DragHandle from "./DragHandle";
import PersonalExercisePicker from "./PersonalExercisePicker";
import {canEditPrescription,preservePersonalSetResults,rowsToPersonalPlan,reusePersonalRows} from "../lib/personalWorkoutPlan";
import "../trainers/trainer-dashboard.css";
import "./WorkoutEditorCompact.css";
import {prescriptionDraft,actualSetRows,actualLiftText,suggestedActual,defaultActualUnit,validActual,canonicalExercise,blockLabel,readPrescription,writePrescription,validatePrescriptionLines,isTimedTarget,defaultTimedTarget,isTimedCarry,formatDuration,MAX_DURATION_SECONDS} from "../lib/structuredCoaching";
import { getSessionUser } from "../lib/backup";
import { supabase } from "../lib/supabaseClient";
import { compressImageToWebp } from "../lib/imageCompress";
import { shareWorkoutVerticalImage } from "../lib/shareImage";
import SharedWorkoutDialog from "./SharedWorkoutDialog";
import {makeSharedWorkout,type SharedWorkout} from "../lib/sharedWorkout";
import { ensureTrialStarted, getProStatus, type ProStatus } from "../lib/entitlements";
import {
  compileStructuredBlock,
  parseStructuredFromNotes,
  removeStructuredBlock,
  upsertStructuredBlock,
  type StructuredWorkout,
  type StructuredExerciseRow,
} from "../lib/structuredNotes";

// NEW: per-workout media (image OR video)
import {
  getWorkoutMediaSignedUrl,
  removeWorkoutMedia,
  uploadWorkoutMedia,
} from "../lib/workoutMedia";

// Community sharing (siloed; best-effort)
import { deleteWorkoutDay, publishWorkoutDay } from "../lib/communityShare";

// (Optional legacy date-photo imports can be removed if you’re fully migrated)
// If you still have these in your project and want to keep backward compat, leave them.
// import { getWorkoutImageSignedUrl, removeWorkoutImage, uploadWorkoutImage } from "../lib/workoutImages";

type WorkoutMediaMeta =
  | null
  | {
      kind: "image" | "video";
      path: string;
      updatedAt: number;
      sizeBytes?: number;
      durationSec?: number;
      width?: number;
      height?: number;
    };

type EntryWithMedia = WorkoutEntry & { media?: WorkoutMediaMeta };

type Props = {
  demoMode?: boolean;
  uxPreview?: boolean;
  sandboxMode?: boolean;
  date: string; // YYYY-MM-DD
  workouts: WorkoutMap;
  setWorkouts: (w: WorkoutMap) => void;
  // Called after explicit saves (so parent can trigger cloud backup)
  onSaved?: (nextWorkouts: WorkoutMap) => void;
  onClose: () => void;
  toast: (msg: string) => void;
};

function hasContent(e: { title?: string; notes?: string }) {
  return Boolean(String(e?.title ?? "").trim() || String(e?.notes ?? "").trim());
}


function structuredToNotebookText(data: StructuredWorkout, extraNotes?: string): string {
  const rows = Array.isArray(data?.rows) ? data.rows : [];
  const cleaned = rows
    .map((r: any) => ({
      name: String(r?.name ?? "").trim(),
      reps: String(r?.reps ?? "").trim(),
      weight: String(r?.weight ?? "").trim(),
      completed: Boolean(r?.completed),
      targetReps:String(r?.targetReps??""),targetLoad:String(r?.targetLoad??""),targetRest:String(r?.targetRest??""),setType:r?.setType,block:r?.block,blockRound:r?.blockRound,
    }))
    .filter((r) => r.name || r.reps || r.weight || r.completed);

  // Group rows by exercise name, preserving order of first appearance.
  const order: string[] = [];
  const groups = new Map<string, typeof cleaned>();
  cleaned.forEach((r) => {
    const key = r.name || "(Exercise)";
    if (!groups.has(key)) {
      groups.set(key, []);
      order.push(key);
    }
    groups.get(key)!.push(r);
  });

  const lines: string[] = [];
  order.forEach((exName) => {
    lines.push(`${exName}`);
    const sets = groups.get(exName) || [];
    sets.forEach((s, idx) => {
      const repPart = s.reps ? (isTimedTarget(s.targetReps)?formatDuration(s.reps):s.reps) : "";
      const wtPart = s.weight ? `${s.weight}` : "";

      let mid = "";
      if (repPart && wtPart) mid = `${repPart} x ${wtPart}`;
      else if (repPart) mid = `${repPart}`;
      else if (wtPart) mid = `${wtPart}`;

      if(!mid&&s.targetReps)mid=[s.targetReps,s.targetLoad,s.targetRest&&"Rest "+s.targetRest].filter(Boolean).join(" · ");
      const doneLabel = s.completed ? "Done" : "Not Done";
      const main = mid ? `: ${mid}` : ":";
      lines.push(`- Set ${idx + 1}${s.setType&&s.setType!=="normal"?" ["+s.setType+"]":""}${main} (${doneLabel})${s.block?" · "+blockLabel(s.block)+" round "+s.blockRound:""}`);
    });
    lines.push("");
  });

  const cleanedExtra = String(extraNotes ?? "").trim();
  if (cleanedExtra) {
    lines.push("Notes:");
    lines.push(cleanedExtra);
  }

  return lines.join("\n").trim();
}

function formatCompactNumber(n: number): string {
  const v = Math.round(n);
  if (!Number.isFinite(v) || v <= 0) return "0";
  if (v < 1000) return v.toLocaleString();
  if (v < 10000) return `${(Math.round((v / 1000) * 10) / 10).toString()}k`; // 1.2k
  return `${Math.round(v / 1000).toLocaleString()}k`;
}

function DurationFields({value,onChange,label}:{value?:string;onChange:(seconds:string)=>void;label:string}){const {uiText}=useAppLanguage();
 const total=Math.max(0,Number(value)||0),minutes=Math.floor(total/60),seconds=total%60;
 const change=(m:number,s:number)=>{const n=Math.min(MAX_DURATION_SECONDS,Math.max(0,m*60+s));onChange(n?String(n):"");};
 return <div className="structured-duration-fields" style={{display:"flex",alignItems:"center",gap:4,minWidth:0}}><label style={{flex:1,minWidth:0,fontSize:11}}>{uiText("Min")}<input aria-label={label+" minutes"} inputMode="numeric" value={value?String(minutes):""} placeholder="0" onChange={e=>change(Math.min(1440,Number(sanitizeIntInput(e.target.value))||0),seconds)} style={{width:"100%",minWidth:0}}/></label><label style={{flex:1,minWidth:0,fontSize:11}}>{uiText("Sec")}<input aria-label={label+" seconds"} inputMode="numeric" value={value?String(seconds):""} placeholder="00" onChange={e=>change(minutes,Math.min(59,Number(sanitizeIntInput(e.target.value))||0))} style={{width:"100%",minWidth:0}}/></label></div>;
}
function sanitizeIntInput(raw: string): string {
  return raw.replace(/[^0-9]/g, "");
}

function sanitizeDecimalInput(raw: string): string {
  // Allow digits and a single dot
  const cleaned = raw.replace(/[^0-9.]/g, "");
  const firstDot = cleaned.indexOf(".");
  if (firstDot === -1) return cleaned;
  return cleaned.slice(0, firstDot + 1) + cleaned.slice(firstDot + 1).replace(/\./g, "");
}

function parseFirstNumber(s: string): number | null {
  const m = String(s || "").match(/-?\d+(?:\.\d+)?/);
  if (!m) return null;
  const n = Number(m[0]);
  return Number.isFinite(n) ? n : null;
}

function weightUnitFromString(s: string): string {
  const t = String(s || "").toLowerCase();
  if (t.includes("kg")) return "kg";
  if (t.includes("lb")) return "lb";
  return "";
}

function formatDisplayDate(yyyyMMdd: string,locale="en-US") {
  // Treat as local date to avoid off-by-one in negative timezones
  const [y, m, d] = yyyyMMdd.split("-").map((v) => parseInt(v, 10));
  const dt = new Date(y, (m || 1) - 1, d || 1, 12, 0, 0); // noon local
  return dt.toLocaleDateString(locale, {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

// ✅ Clipboard payloads
const CLIPBOARD_WORKOUT_KIND = "gym-log-workout-v1";
const CLIPBOARD_DAY_KIND = "gym-log-day-v1";

type ClipboardWorkout = {
  kind: typeof CLIPBOARD_WORKOUT_KIND;
  title: string;
  notes: string;
};

type ClipboardDay = {
  kind: typeof CLIPBOARD_DAY_KIND;
  entries: Array<{ title: string; notes: string }>; // up to 3
};

function safeJsonParse<T>(text: string): T | null {
  try {
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}

async function readVideoMeta(file: File): Promise<{
  duration: number;
  width: number;
  height: number;
}> {
  const url = URL.createObjectURL(file);
  try {
    const v = document.createElement("video");
    v.preload = "metadata";
    v.src = url;

    await new Promise<void>((resolve, reject) => {
      const onLoaded = () => resolve();
      const onErr = () => reject(new Error("Could not read video metadata"));
      v.addEventListener("loadedmetadata", onLoaded, { once: true });
      v.addEventListener("error", onErr, { once: true });
    });

    return {
      duration: Number(v.duration || 0),
      width: Number(v.videoWidth || 0),
      height: Number(v.videoHeight || 0),
    };
  } finally {
    URL.revokeObjectURL(url);
  }
}

export default function WorkoutEditor({
  demoMode=false,
  uxPreview=true,
  sandboxMode=false,
  date,
  workouts,
  setWorkouts,
  onSaved,
  onClose,
  toast,
}: Props) {
  const {uiText,locale}=useAppLanguage();
  const initialPb = useMemo(() => Boolean((workouts as any)?.[date]?.pb), [workouts, date]);

  const initialEntries = useMemo<EntryWithMedia[]>(() => {
    const entries = getDayEntries(workouts, date)
      .slice(0, 3)
      .map((e, i) => ({
        id: String(e?.id || `w${i + 1}`),
        title: String(e?.title ?? ""),
        notes: String(e?.notes ?? ""),
        trainerPrescription: e.trainerPrescription,
        mode:e.mode, structured:e.structured,
        media: (e as any)?.media ?? null,
      scheduledTime:e.scheduledTime,estimatedDuration:e.estimatedDuration,reminderMinutes:e.reminderMinutes,
      completedAt: e.completedAt ?? null,
      }));
    return entries.length ? entries : [{ id: "w1", title: "", notes: "", media: null,mode:demoMode?"plain":loadDefaultWorkoutMode(),...(demoMode?{}:defaultSchedule(date)) }];
  }, [workouts, date]);

  const toolTimer=useToolTimer();
  const [entries, setEntries] = useState<EntryWithMedia[]>(initialEntries);
  const [activeIdx, setActiveIdx] = useState(0);
  const [completionBusy,setCompletionBusy]=useState(false);
  const [personalPlanning,setPersonalPlanning]=useState<{id:string;replace:boolean;value:string;indices?:number[]}|null>(null);
  const [pickerOpen,setPickerOpen]=useState(false);
  const [workoutMenu,setWorkoutMenu]=useState(false);
  const [exerciseMenu,setExerciseMenu]=useState<string|null>(null);
  const [formatHint,setFormatHint]=useState<string|null>(null);
  const completionLock=useRef(false);

  // Structured editor (stored inside notes string via structuredNotes helpers)
  type EditorMode = "notebook" | "structured";
  const [modeByEntryId, setModeByEntryId] = useState<Record<string, EditorMode>>({});
  const [structuredByEntryId, setStructuredByEntryId] = useState<Record<string, StructuredWorkout>>({});
  const [extraNotesByEntryId, setExtraNotesByEntryId] = useState<Record<string, string>>({});
  const [collapsedByEntryId, setCollapsedByEntryId] = useState<Record<string, Record<string, boolean>>>({});
  const lastNotesSeenRef = useRef<Record<string, string>>({});

  // Initialize structured drafts from existing notes (without mutating entries)
  useEffect(() => {
    setModeByEntryId((prevModes) => {
      const nextModes = { ...prevModes };
      const nextStructured: Record<string, StructuredWorkout> = {};
      const nextExtra: Record<string, string> = {};

      entries.forEach((e) => {
        const id = String(e.id);
        const notes = String(e.notes ?? "");
        const last = lastNotesSeenRef.current[id];

        // Only parse when we haven't seen these notes for this entry yet
        if (last !== notes) {
          lastNotesSeenRef.current[id] = notes;

          const parsed = e.mode==="structured"&&e.structured?.rows ? e.structured as StructuredWorkout : parseStructuredFromNotes(notes);
          if(id.startsWith("trainer_")){
            nextModes[id]="structured";
            nextStructured[id]=parsed||prescriptionDraft(e.title,(e.trainerPrescription||notes).split("\n"));
            nextExtra[id]=parsed?removeStructuredBlock(notes):notes===e.trainerPrescription?"":notes;
            return;
          }
          if (parsed) {
            nextModes[id] = "structured";
            nextStructured[id] = parsed;
            nextExtra[id] = removeStructuredBlock(notes);
          } else {
            // Keep existing mode unless it doesn't exist yet
            if(!nextModes[id])nextModes[id] = e.mode==="structured"?"structured":"notebook";
            if (nextExtra[id] == null) nextExtra[id] = notes;
            if (!nextStructured[id]) {
              nextStructured[id] = {
                workoutName: String(e.title ?? "").trim(),
                rows: [],
              };
            }
          }
        }
      });

      // Apply structured/extra drafts updates in one go (best-effort; only for entries we parsed above)
      if (Object.keys(nextStructured).length) {
        setStructuredByEntryId((prev) => ({ ...prev, ...nextStructured }));
      }
      if (Object.keys(nextExtra).length) {
        setExtraNotesByEntryId((prev) => ({ ...prev, ...nextExtra }));
      }

      return nextModes;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entries]);

  // Personal Best marker (per-day)
  const [isPb, setIsPb] = useState(initialPb);
  useEffect(() => {
    setIsPb(Boolean((workouts as any)?.[date]?.pb));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [date, workouts]);

  // Pro gating
  const [sessionUserId, setSessionUserId] = useState<string | null>(null);
  const [proStatus, setProStatus] = useState<ProStatus>({ isPro: false, reason: "signed_out" });

  // Media UI state (per active workout)
  const [mediaUrl, setMediaUrl] = useState<string | null>(null);
  const [mediaBusy, setMediaBusy] = useState(false);
  const [mediaOpen, setMediaOpen] = useState(false);
  const [pickKind, setPickKind] = useState<"image" | "video">("image");
  const mediaInputRef = useRef<HTMLInputElement | null>(null);

  const notesRef = useRef<HTMLTextAreaElement | null>(null);

  const editorContentRef = useRef<HTMLDivElement | null>(null);

  // Size the sheet to the visible viewport, not the area behind the keyboard.
  const [keyboardViewport,setKeyboardViewport]=useState<{height:number;top:number}|null>(null);
  const [notesFocused,setNotesFocused]=useState(false);

  // Lock background scroll while editor is open
  useEffect(() => {
    const scrollY = window.scrollY || 0;

    const prevOverflow = document.body.style.overflow;
    const prevPosition = document.body.style.position;
    const prevTop = document.body.style.top;
    const prevWidth = document.body.style.width;
    const prevOverscroll = (document.body.style as any).overscrollBehaviorY;

    document.body.style.overflow = "hidden";
    document.body.style.position = "fixed";
    document.body.style.top = `-${scrollY}px`;
    document.body.style.width = "100%";
    (document.body.style as any).overscrollBehaviorY = "contain";

    return () => {
      document.body.style.overflow = prevOverflow;
      document.body.style.position = prevPosition;
      document.body.style.top = prevTop;
      document.body.style.width = prevWidth;
      (document.body.style as any).overscrollBehaviorY = prevOverscroll;
      window.scrollTo(0, scrollY);
    };
  }, []);

  // Android may resize the layout viewport; iOS usually only resizes visualViewport.
  // Keep an unobscured height baseline for both behaviours.
  useEffect(() => {
    const vv=window.visualViewport;
    let baseline=vv?.height??window.innerHeight;
    let width=window.innerWidth;
    const update=()=>{
      const height=vv?.height??window.innerHeight;
      const top=vv?.offsetTop??0;
      const nextWidth=window.innerWidth;
      if(Math.abs(nextWidth-width)>80){width=nextWidth;baseline=height;}
      const zoomed=(vv?.scale??1)>1.05;
      const keyboard=!zoomed&&Math.max(window.innerHeight-height,baseline-height)>120;
      if(!keyboard&&!zoomed)baseline=Math.max(baseline,height);
      setKeyboardViewport(old=>{
        const next=keyboard?{height:Math.round(height),top:Math.round(top)}:null;
        return old?.height===next?.height&&old?.top===next?.top?old:next;
      });
    };
    update();
    vv?.addEventListener("resize",update);
    vv?.addEventListener("scroll",update);
    window.addEventListener("resize",update);
    return ()=>{
      vv?.removeEventListener("resize",update);
      vv?.removeEventListener("scroll",update);
      window.removeEventListener("resize",update);
    };
  }, []);

  useEffect(()=>{if(!keyboardViewport&&document.activeElement!==notesRef.current)setNotesFocused(false);},[keyboardViewport]);
  // Load signed-in user (Pro gating)
  useEffect(() => {
    if(demoMode)return;
    let cancelled = false;
    (async () => {
      const user = await getSessionUser();
      if (cancelled) return;
      setSessionUserId(user?.id ?? null);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (demoMode||!sessionUserId) {
      setProStatus({ isPro: false, reason: "signed_out" });
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        await ensureTrialStarted(sessionUserId);
        const st = await getProStatus(sessionUserId);
        if (!cancelled) setProStatus(st);
      } catch {
        if (!cancelled) setProStatus({ isPro: false, reason: "free" });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [sessionUserId]);


  // Keep in sync when DATE changes (close/reopen).
  // IMPORTANT: Don't reset local editor state just because `workouts` changed
  // (e.g., after pressing Save). That would wipe UI state like the media preview.
  useEffect(() => {
    setEntries(initialEntries);
    let index=0; if(!demoMode)try{const stored=JSON.parse(localStorage.getItem("gym-log-persistent-timer")||"null");if(stored?.kind==="rest"&&stored.restSource?.date===date&&(stored.running||stored.finishedAt)){const found=initialEntries.findIndex(e=>e.id===stored.restSource.entryId);if(found>=0)index=found;}}catch{}
    if(!demoMode)try{
      const requested=sessionStorage.getItem("gl-open-session");
      const selected=initialEntries.findIndex(e=>e.id===requested);
      if(selected>=0){
        index=selected;
        // Keep the hint through React's development effect replay.
        queueMicrotask(()=>{try{if(sessionStorage.getItem("gl-open-session")===requested)sessionStorage.removeItem("gl-open-session")}catch{}});
      }
    }catch{}
    setActiveIdx(index);
    setMediaUrl(null);
    setMediaOpen(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [date]);

  const active = entries[activeIdx] ?? entries[0];
  const localToday=()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");};
  const futureCompletionBlocked=date>localToday()&&!active?.completedAt;

  const activeId = String(active?.id ?? "w1");
  const [demoRestUntil,setDemoRestUntil]=useState<number|null>(null),[restNow,setRestNow]=useState(0);
  useEffect(()=>{if(demoRestUntil===null)return;const tick=()=>setRestNow(Date.now());tick();const id=window.setInterval(tick,250);return()=>window.clearInterval(id);},[demoRestUntil]);
  useEffect(()=>{setDemoRestUntil(null)},[date,activeId]);
  useEffect(()=>{if(demoMode)return;const open=(event:Event)=>{const detail=(event as CustomEvent<{date:string;entryId?:string}>).detail;if(detail?.date!==date||!detail.entryId)return;const index=entries.findIndex(e=>e.id===detail.entryId);if(index>=0&&!personalPlanning)setActiveIdx(index);};window.addEventListener("gymlog-open-rest",open);return()=>window.removeEventListener("gymlog-open-rest",open);},[date,demoMode,entries,personalPlanning]);
  const workoutRest=toolTimer.timer?.kind==="rest"&&toolTimer.timer.restSource?.date===date&&toolTimer.timer.restSource.entryId===activeId?toolTimer.timer:null;
  const restVisible=demoMode?demoRestUntil!==null:!!workoutRest;
  const restLeft=demoMode?(demoRestUntil===null?0:Math.max(0,Math.ceil((demoRestUntil-restNow)/1000))):Math.max(0,Math.ceil(workoutRest?.remaining||0));
  function changeRest(seconds:number){if(!demoMode){toolTimer.adjustRest(seconds);return;}const now=Date.now();setRestNow(now);setDemoRestUntil(v=>Math.max(now,Math.max(now,v||now)+seconds*1000));}
  function dismissRest(){if(demoMode)setDemoRestUntil(null);else if(workoutRest)toolTimer.reset();}
  function beginRest(value:string|undefined){const m=String(value||"").trim().match(/^(\d+(?:\.\d+)?)\s*(s|sec|seconds?|m|min|minutes?)?$/i);if(!m)return;const sec=Math.min(3600,Math.round(Number(m[1])*(m[2]?.toLowerCase().startsWith("m")?60:1)));if(sec>0){if(!demoMode){toolTimer.startRest(sec,{date,entryId:activeId});return;}const now=Date.now();setRestNow(now);setDemoRestUntil(now+sec*1000);}}
  const coached=activeId.startsWith("trainer_");
  const activeMode: "notebook" | "structured" = coached?"structured":modeByEntryId[activeId] ?? (active?.mode==="structured"?"structured":"notebook");
  const writingNotes=activeMode==="notebook"&&notesFocused&&!!keyboardViewport&&!pickerOpen;
  const planOpen=!coached&&personalPlanning?.id===activeId&&activeMode==="structured";

  const activeStructured: StructuredWorkout =
    structuredByEntryId[activeId] ?? (coached?prescriptionDraft(active?.title||"",String(active?.trainerPrescription||active?.notes||"").split("\n")):{
      workoutName: String(active?.title ?? "").trim(),
      rows: [],
    });

  const activeExtraNotes: string = extraNotesByEntryId[activeId] ?? (coached&&active?.notes===active?.trainerPrescription?"":String(active?.notes ?? ""));
const activeRowVolumes = useMemo(
  () => (activeStructured.rows || []).map((r) => computeRowVolume(r)),
  // eslint-disable-next-line react-hooks/exhaustive-deps
  [activeStructured.rows]
);
const activeTotalVolume = useMemo(
  () => activeRowVolumes.reduce((sum, v) => sum + (Number(v) || 0), 0),
  [activeRowVolumes]
);

  type PrevExerciseStats = {
    date: string;
    summary: string;
    maxWeightNum: number | null;
    unit: string;
    sets: StructuredExerciseRow[];
  };

  function computeMaxWeightForIndices(rows: StructuredExerciseRow[], indices: number[]) {
    let bestNum: number | null = null;
    let bestRaw = "";
    indices.forEach((idx) => {
      const row=rows[idx];if(!row?.completed||!row.unit||/\b(sec|min)$/i.test(row.targetReps||""))return;
      const wRaw = String(row.weight??"").trim();
      const rawNum = parseFirstNumber(wRaw);const n=rawNum==null?null:rawNum*(row.unit==="lb"?0.45359237:1);
      if (n == null) return;
      if (bestNum == null || n > bestNum) {
        bestNum = n;
        bestRaw = Number(n.toFixed(1))+" kg";
      }
    });
    return { bestNum, bestRaw };
  }

  function computeCommonReps(rows: StructuredExerciseRow[], indices: number[]) {
    // Use first non-empty reps as a simple, predictable summary.
    for (const idx of indices) {
      const r = String((rows[idx] as any)?.reps ?? "").trim();
      if (r) return r;
    }
    return "";
  }

  const prevStatsByExerciseKey: Record<string, PrevExerciseStats> = useMemo(() => {
    const neededGroups = groupRowsByExercise(activeStructured.rows || []);
    const neededKeys = new Set(neededGroups.map((g) => g.key));
    if (!neededKeys.size) return {};

    const out: Record<string, PrevExerciseStats> = {};

    const allDates = Object.keys(workouts || {})
      .filter((k) => typeof k === "string" && k < date)
      .sort()
      .reverse();

    for (const d of allDates) {
      const dayEntries = getDayEntries(workouts, d);
      for (const e of dayEntries) {
        const parsed = e.mode==="structured"&&e.structured?.rows?e.structured as StructuredWorkout:parseStructuredFromNotes(String((e as any)?.notes ?? ""));
        if (!parsed?.rows?.length) continue;
        const actualRows=parsed.rows.filter(r=>r.completed&&!r.skipped);const groups=groupRowsByExercise(actualRows);
        for (const g of groups) {
          if (!neededKeys.has(g.key)) continue;
          if (out[g.key]) continue;

          const { bestNum } = computeMaxWeightForIndices(actualRows, g.indices);
          const historyRows=g.indices.map(i=>actualRows[i]);
          const unitChoice=historyRows.find(r=>r.unit)?.unit||"lb";
          const bestRaw=bestNum===null?"":Number((bestNum/(unitChoice==="lb"?0.45359237:1)).toFixed(1))+" "+unitChoice;
          const reps = computeCommonReps(actualRows, g.indices); const timedHistory=historyRows.every(r=>isTimedTarget(r.targetReps));
          const setCount = g.indices.length;
          const unit = weightUnitFromString(bestRaw);

          // Summary like: 3×8 @225
          const parts: string[] = [];
          if (setCount) {
            if (reps) parts.push(timedHistory?historyRows.map(r=>formatDuration(r.reps)).join(" + "):`${setCount}×${reps}`);
            else parts.push(`${setCount} set${setCount === 1 ? "" : "s"}`);
          }
          if (bestRaw) parts.push(`@${bestRaw}`);

          out[g.key] = {
            date: d,
            summary: parts.join(" ").trim(),
            maxWeightNum: bestNum,
            unit,
            sets:historyRows,
          };

          if (Object.keys(out).length === neededKeys.size) return out;
        }
      }
    }

    return out;
  }, [workouts, date, activeStructured.rows]);


  const plannedRows=activeStructured.rows||[];
  const personal=!coached&&activeMode==="structured";
  useEffect(()=>{setPickerOpen(false);setWorkoutMenu(false);setExerciseMenu(null)},[activeId]);
  const canReplacePlan=plannedRows.length>0&&!active?.completedAt&&plannedRows.every(canEditPrescription);
  const openPersonalPlan=(indices?:number[])=>{
    if(coached||active?.completedAt){toast("Reopen the workout before changing its plan.");return;}
    const selected=indices?indices.map(i=>plannedRows[i]).filter(Boolean):plannedRows;
    if(!selected.length){toast("Add exercises first.");return;}
    if(!indices&&!selected.every(canEditPrescription)){toast("Advanced grouping is available before logging. Edit individual exercises instead.");return;}
    const lines=rowsToPersonalPlan(selected);
    setExerciseMenu(null);setPersonalPlanning({id:activeId,replace:true,value:lines.join("\n"),indices});
  };
  const applyPersonalPlan=()=>{
    if(!personalPlanning||personalPlanning.id!==activeId||coached||active?.completedAt)return;
    const lines=personalPlanning.value.split("\n").filter(Boolean);
    if(!validatePrescriptionLines(lines)){toast("Review the exercises, sets and targets before applying.");return;}
    const indices=personalPlanning.indices;
    const chosen=indices?new Set(indices):new Set(plannedRows.map((_,i)=>i));
    const selected=plannedRows.filter((_,i)=>chosen.has(i));
    if(!indices&&!selected.every(canEditPrescription)){toast("Advanced grouping is available before logging. Edit individual exercises instead.");return;}
    const base=plannedRows.filter((_,i)=>!chosen.has(i));
    const maxBlock=Math.max(0,...base.map(r=>Number(r.block?.id.slice(1))||0));
    const adjusted=lines.map(line=>{const x=readPrescription(line);return x.block&&maxBlock?writePrescription({...x,block:{...x.block,id:"G"+(Number(x.block.id.slice(1))+maxBlock)}}):line;});
    const {rows:replacement,discarded}=preservePersonalSetResults(selected,prescriptionDraft(active?.title||"",adjusted).rows);
    const existingNames=new Set(base.map(r=>canonicalExercise(r.name).toLowerCase()));
    if(replacement.some(r=>existingNames.has(canonicalExercise(r.name).toLowerCase()))){toast("An exercise with this name already exists in the workout. Choose a different exercise.");return;}
    if(base.length+replacement.length>250||new Set([...base,...replacement].map(r=>canonicalExercise(r.name).toLowerCase())).size>60){toast("Maximum 60 exercises and 250 sets.");return;}
    if(discarded&&!window.confirm(`Apply these changes? This will clear saved results or edits for ${discarded} set${discarded===1?"":"s"} that no longer match the plan.`))return;
    const first=indices?Math.min(...indices):0;
    const next=[...base.slice(0,first),...replacement,...base.slice(first)];
    updateActiveStructured({rows:next,personalPlan:base.length?undefined:adjusted});setPersonalPlanning(null);toast("Workout targets updated.");
  };
  const addPickedExercises=(names:string[])=>{
    if(activeMode==="notebook"){updateActive({notes:[String(active?.notes||"").trimEnd(),...names].filter(Boolean).join("\n\n")+"\n"});setPickerOpen(false);return;}
    if(active?.completedAt){toast("Reopen the workout before adding exercises.");return;}
    const existing=new Set(plannedRows.map(r=>canonicalExercise(r.name).toLowerCase()));
    const fresh=names.filter(n=>!existing.has(canonicalExercise(n).toLowerCase()));
    if(plannedRows.length+fresh.reduce((n,name)=>n+(defaultTimedTarget(name).endsWith("min")?1:3),0)>250||existing.size+fresh.length>60){toast("Maximum 60 exercises and 250 sets.");return;}
    const rows:StructuredExerciseRow[]=fresh.flatMap(name=>{const target=defaultTimedTarget(name),cardio=target.endsWith("min");return Array.from({length:cardio?1:3},()=>({name,sets:"1",reps:"",weight:"",unit:target&&!isTimedCarry(name)?"":"lb",completed:false,targetReps:target||undefined,targetRest:cardio?"":"60 sec"} as StructuredExerciseRow));});
    updateActiveStructured({rows:[...plannedRows,...rows]});setPickerOpen(false);toast(fresh.length+" exercise"+(fresh.length===1?"":"s")+" added");
  };
  const usePreviousWorkout=()=>{
    if(coached||plannedRows.length||active?.completedAt)return;
    for(const d of Object.keys(workouts).filter(d=>d<date).sort().reverse()){
      for(const entry of getDayEntries(workouts,d)){
        const parsed=entry.structured?.rows?entry.structured as StructuredWorkout:parseStructuredFromNotes(entry.notes||"");
        if(!parsed?.rows.length||entry.id.startsWith("trainer_")||!parsed.rows.some(r=>r.completed))continue;
        if(!window.confirm("Use "+(entry.title||"your previous workout")+" from "+formatDisplayDate(d)+"? Sets will be unchecked."))return;
        updateActiveStructured({rows:reusePersonalRows(parsed.rows)});if(!active?.title)updateActive({title:entry.title||""});toast("Previous workout loaded. Review targets before logging.");return;
      }
    }
    toast("No previous completed personal structured workout found.");
  };
  const useLastExercise=(g:ExerciseGroup)=>{
    if(active?.completedAt)return;
    const prior=prevStatsByExerciseKey[g.key]?.sets;if(!prior?.length)return;
    const next=plannedRows.map((r,i)=>{const pos=g.indices.indexOf(i);if(pos<0||!canEditPrescription(r)||r.planned||r.targetLoad)return r;const prev=prior[Math.min(pos,prior.length-1)];const timed=isTimedTarget(prev.targetReps);if(isTimedTarget(r.targetReps)!==timed&&r.targetReps)return r;return {...r,planned:true,targetReps:prev.reps?(timed?prev.reps+" sec":prev.reps):r.targetReps,targetLoad:prev.weight&&prev.unit?prev.weight+" "+prev.unit:r.targetLoad,unit:prev.unit||r.unit};});
    updateActiveStructured({rows:next});toast("Previous results suggested. Sets are still unchecked.");
  };
  const switchExerciseTracking=(indices:number[],timed:boolean)=>{
 if(active?.completedAt||indices.some(i=>!canEditPrescription(plannedRows[i])||coached&&plannedRows[i].planned)){toast("Logged sets and coach-prescribed targets are protected.");return;}
 const chosen=new Set(indices);const next=plannedRows.map<StructuredExerciseRow>((r,i)=>!chosen.has(i)?r:{...r,targetReps:timed?(defaultTimedTarget(r.name)||"30 sec"):(r.planned?"10":undefined),targetRpe:undefined,targetRir:undefined,targetTempo:undefined,unit:timed&&!r.targetLoad&&!isTimedCarry(r.name)?"":r.unit||"lb"});
 updateActiveStructured({rows:next});setExerciseMenu(null);
 };
 const removeExercise=(indices:number[])=>{
    if(active?.completedAt||coached)return;
    const logged=indices.filter(i=>!canEditPrescription(plannedRows[i])).length;
    const message=logged?`Remove this exercise? This will delete saved results or edits for ${logged} set${logged===1?"":"s"} in this workout.`:"Remove this exercise and its sets?";
    if(!window.confirm(message))return;
    const ids=new Set(indices);updateActiveStructured({rows:plannedRows.filter((_,i)=>!ids.has(i))});setExerciseMenu(null);
  };
  // One ordering model for visible exercise cards and complete training blocks.
  function exerciseCards(rows:StructuredExerciseRow[]){
    const normal=groupRowsByExercise(rows).map(g=>({...g,indices:g.indices.filter(i=>!rows[i].block)})).filter(g=>g.indices.length);const blocks=new Map<string,number[]>();rows.forEach((r,i)=>{if(r.block)blocks.set(r.block.id,[...(blocks.get(r.block.id)||[]),i]);});const display=[...normal.map(g=>({first:g.indices[0],g,blockIndices:null as number[]|null})),...Array.from(blocks.values()).map(indices=>({first:indices[0],g:null,blockIndices:indices}))].sort((a,b)=>a.first-b.first);
    return display;
  }
  const moveExerciseCard=(from:number,to:number)=>{
    if(!personal||active?.completedAt||from===to)return;
    const rows=activeStructured.rows||[],cards=exerciseCards(rows);
    const a=cards.findIndex(c=>c.first===from),b=cards.findIndex(c=>c.first===to);
    if(a<0||b<0||a===b)return;
    const chunks=cards.map(c=>(c.blockIndices||c.g?.indices||[]).map(i=>rows[i]));
    const [moved]=chunks.splice(a,1);chunks.splice(b,0,moved);
    const next=chunks.flat();
    if(next.length!==rows.length)return;
    updateActiveStructured({rows:next});setExerciseMenu(null);
  };
  const moveExercise=(indices:number[],direction:number)=>{
    if(!personal||active?.completedAt||!indices.length)return;
    const cards=exerciseCards(activeStructured.rows||[]);
    const at=cards.findIndex(c=>c.first===indices[0]),next=cards[at+direction];
    if(at>=0&&next)moveExerciseCard(cards[at].first,next.first);
  };
  function setActiveMode(nextMode: "notebook" | "structured") {
    if(coached&&nextMode==="notebook")return;
    setModeByEntryId((prev) => ({ ...prev, [activeId]: nextMode }));
  }

  function updateActiveStructured(patch: Partial<StructuredWorkout>) {
    setStructuredByEntryId((prev) => ({
      ...prev,
      [activeId]: { ...activeStructured, ...(patch.rows?{personalPlan:undefined}:{}), ...patch },
    }));
  }

  function updateActiveStructuredRow(idx: number, patch: Partial<StructuredExerciseRow>) {
    const nextRows = (activeStructured.rows || []).map((r, i) =>
      i === idx ? ({ ...r, ...patch } as any) : r
    );
    updateActiveStructured({ rows: nextRows });
  }

  function addActiveStructuredRow() {
  const nextRows = [...(activeStructured.rows || [])];
  nextRows.push({ name: "", sets: "", reps: "", weight: "", unit:"lb", completed: false } as any);
  updateActiveStructured({ rows: nextRows });
}

function duplicateLastStructuredRow() {
  const rows = activeStructured.rows || [];
  if (!rows.length) {
    addActiveStructuredRow();
    return;
  }
  const raw=rows[rows.length-1];
  const last=(coached||raw.planned)?suggestedActual(raw):defaultActualUnit(raw);
  const nextRows = [...rows, { ...last, block:undefined,blockRound:undefined, completed:false, skipped:false, planned:false, repsEdited:Boolean(last.reps),weightEdited:Boolean(last.weight),unitEdited:Boolean(last.unit) }];
  updateActiveStructured({ rows: nextRows });
}

// "Add set" = duplicate last row's exercise name (and optionally reps/weight),
// defaulting sets to 1 and clearing the note. This mimics typical trackers where each row can be a set.
function addNextSetFromLastRow() {
  const rows = activeStructured.rows || [];
  if (!rows.length) {
    addActiveStructuredRow();
    return;
  }
  const last = rows[rows.length - 1] || ({} as any);
  const next: StructuredExerciseRow = {
    name: String((last as any)?.name ?? ""),
    sets: "",
    reps: coached||isTimedTarget(last.targetReps)?"":String((last as any)?.reps ?? ""),
    weight: coached?"":String((last as any)?.weight ?? ""),
    unit:last?.unit,targetReps:last?.targetReps,targetLoad:last?.targetLoad,targetRest:last?.targetRest,prescribedName:last?.prescribedName,
    completed: false,
  } as any;

  updateActiveStructured({ rows: [...rows, next] });
}

function toggleRowCompleted(idx: number) {
  const row = (activeStructured.rows || [])[idx] as any;
  if (!row) return;
  const filled=(coached||row.planned)?suggestedActual(row):defaultActualUnit(row);
  if(!row.completed&&!validActual(filled)){toast("Enter actual reps or duration (up to 24 hours), and select a unit for any weight.");return;}
  updateActiveStructuredRow(idx,row.completed?{completed:false}:{...filled,completed:true,skipped:false});
  if(!row.completed){advanceFocus(idx);if(row.block){const same=activeStructured.rows.filter((r,i)=>i!==idx&&r.block?.id===row.block?.id&&r.blockRound===row.blockRound);if(same.every(resolved))beginRest(restFor(row)+" sec");}else beginRest(restFor(row)+" sec");}
}

function parseNumeric(val: any): number {
  const s = String(val ?? "").replace(/,/g, "").trim();
  const m = s.match(/-?\d*\.?\d+/);
  return m ? Number(m[0]) : 0;
}

function computeRowVolume(r: StructuredExerciseRow): number {
  if(!r.completed||r.skipped||isTimedTarget(r.targetReps)||!r.unit)return 0;
  const reps = parseNumeric((r as any)?.reps);
  const weight = parseNumeric((r as any)?.weight);
  const setsRaw = parseNumeric((r as any)?.sets);
  const sets = setsRaw > 0 ? setsRaw : 1;
  if (!reps || !weight) return 0;
  return sets * reps * weight * (r.unit==="kg"?1:0.45359237);
}

function normalizeExerciseKey(name: string) {
  const base = String(name || "").trim().toLowerCase();
  return base || "exercise";
}

type ExerciseGroup = { key: string; name: string; indices: number[] };

function groupRowsByExercise(rows: StructuredExerciseRow[]): ExerciseGroup[] {
  const order: string[] = [];
  const map = new Map<string, { name: string; indices: number[] }>();

  rows.forEach((r, idx) => {
    const name = String((r as any)?.name ?? "").trim();
    const key = normalizeExerciseKey(name);
    if (!map.has(key)) {
      map.set(key, { name: name || "Exercise", indices: [] });
      order.push(key);
    }
    map.get(key)!.indices.push(idx);
    // Keep latest non-empty display name
    if (name) map.get(key)!.name = name;
  });

  return order.map((key) => ({ key, name: map.get(key)!.name, indices: map.get(key)!.indices }));
}

const activeCollapsed = collapsedByEntryId[activeId] ?? {};
const [action,setAction]=useState<Action|null>(null);
const [focusPref,setFocusPref]=useState<boolean|null>(null);
const [manuallyOpen,setManuallyOpen]=useState<string|null>(null);
const [restOverrides,setRestOverrides]=useState<Record<string,number>>({});
const [undoSwap,setUndoSwap]=useState<{before:StructuredExerciseRow[];after:StructuredExerciseRow[];title:string}|null>(null);
useEffect(()=>{
  setManuallyOpen(null);setAction(null);setUndoSwap(null);
  if(!demoMode)try{
    const value=localStorage.getItem("gl-focus-mode");
    setFocusPref(value===null?null:value==="on");
  }catch{}
},[activeId,date,demoMode]);
const focusGroups=exerciseCards(plannedRows).map(card=>({
  key:card.g?.key??"block:"+plannedRows[card.first].block!.id,
  indices:card.blockIndices??card.g!.indices, first:card.first
}));
const focusMode=(focusPref??plannedRows.some(r=>r.planned||r.block))&&focusGroups.length>1&&!active?.completedAt;
const currentFocus=manuallyOpen!==null&&(!manuallyOpen||focusGroups.some(g=>g.key===manuallyOpen))?manuallyOpen:nextOpen(focusGroups,plannedRows);
const collapsed=(key:string)=>focusMode?currentFocus!==key:!!activeCollapsed[key];
function toggleCard(key:string){
  setExerciseMenu(null);
  if(focusMode)setManuallyOpen(currentFocus===key?"":key);
  else setCollapsed(key,!activeCollapsed[key]);
}
function changeFocus(){
  const enabled=!focusMode;
  setFocusPref(enabled);setManuallyOpen(null);setExerciseMenu(null);
  setCollapsedByEntryId(prev=>({...prev,[activeId]:{}}));
  if(!demoMode)try{localStorage.setItem("gl-focus-mode",enabled?"on":"off")}catch{}
}
function advanceFocus(idx:number){
  if(!focusMode)return;
  const at=focusGroups.findIndex(g=>g.indices.includes(idx));
  if(at<0||focusGroups[at].indices.some(i=>i!==idx&&!resolved(plannedRows[i])))return;
  const rows=plannedRows.map((r,i)=>i===idx?{...r,completed:true}:r);
  const key=nextOpen(focusGroups,rows,at);
  setManuallyOpen(key||null);setExerciseMenu(null);
  const group=focusGroups.find(g=>g.key===key);
  if(group)requestAnimationFrame(()=>{
    editorContentRef.current?.querySelector<HTMLElement>('.personal-exercise-list > [data-gl-sort-item="'+group.first+'"]')?.scrollIntoView({block:"start",inline:"nearest",behavior:"instant"});
  });
}
function swapButton(indices:number[]){
  const pending=indices.filter(i=>!resolved(plannedRows[i]));
  if(!pending.length||active?.completedAt)return null;
  const row=plannedRows[pending[0]],timed=isTimedTarget(row.targetReps);
  if(!row.name||pending.some(i=>isTimedTarget(plannedRows[i].targetReps)!==timed))return null;
  const allowed=coached?[row.prescribedName,...(row.alternatives||[])].filter((v):v is string=>
    !!v&&v!==row.name&&pending.every(i=>plannedRows[i].prescribedName===v||plannedRows[i].alternatives?.includes(v))):undefined;
  if(coached&&!allowed?.length)return null;
  return <button type="button" className={row.block?"gl-block-swap":undefined} aria-label={"Swap "+row.name} onClick={()=>{
    setExerciseMenu(null);
    setAction({kind:"swap",indices:pending,name:row.name,allowed,timed,existing:plannedRows.map(r=>r.name)});
  }}><WorkoutIcon name="swap" size={16}/> {uiText("Swap")}</button>;
}
function swapRemaining(name:string){
  if(action?.kind!=="swap"||active?.completedAt)return;
  const after=replaceRemaining(plannedRows,action.indices,name,coached);
  if(after.every((row,i)=>row===plannedRows[i]))return;
  setUndoSwap({before:plannedRows,after,title:action.name});
  updateActiveStructured({rows:after});
  if(!plannedRows[action.indices[0]].block)setManuallyOpen(normalizeExerciseKey(name));
  setAction(null);
}
function restKey(row:StructuredExerciseRow){
  return activeId+"|"+(row.block?"block:"+row.block.id:normalizeExerciseKey(row.prescribedName||row.name));
}
function restFor(row:StructuredExerciseRow){
  return restOverrides[restKey(row)]??row.block?.restSeconds??restSeconds(row.targetRest);
}
function restButton(indices:number[]){
  const pending=indices.filter(i=>!resolved(plannedRows[i]));
  if(active?.completedAt||!pending.length)return null;
  const row=plannedRows[pending[0]],seconds=restFor(row);
  const title=row.block?blockLabel(row.block):row.name;
  return <button type="button" aria-label={"Edit rest for "+title} onClick={()=>setAction({
    kind:"rest",seconds,key:restKey(row),indices:pending,
    label:title+" · "+(row.block?"After each remaining round":"After each remaining set")+(coached?". This session only. Your coach’s targets stay unchanged.":". Applies to this workout only.")
  })}><WorkoutIcon name="clock" size={16}/> {uiText("Rest")} {pending.some(i=>restFor(plannedRows[i])!==seconds)?"varies":seconds?clock(seconds):"off"}</button>;
}
function applyRest(seconds:number){
  if(action?.kind!=="rest")return;
  if(action.indices&&action.key){
    const key=action.key;
    if(coached)setRestOverrides(prev=>({...prev,[key]:seconds}));
    else {
      const selected=new Set(action.indices);
      updateActiveStructured({rows:plannedRows.map((row,i)=>{
        if(row.block&&restKey(row)===key)return {...row,block:{...row.block,restSeconds:seconds}};
        if(!selected.has(i))return row;
        return {...row,targetRest:seconds+" sec"};
      })});
    }
  }else if(restVisible){
    if(seconds===0)dismissRest();
    else beginRest(seconds+" sec");
  }
  setAction(null);
}


function setCollapsed(key: string, next: boolean) {
  setCollapsedByEntryId((prev) => ({
    ...prev,
    [activeId]: { ...(prev[activeId] ?? {}), [key]: next },
  }));
}

function renameExerciseInGroup(groupKey: string, nextName: string) {
  const rows = activeStructured.rows || [];
  const nextRows = rows.map((r) => {
    const key = normalizeExerciseKey(String((r as any)?.name ?? ""));
    if (key !== groupKey || r.block) return r as any;
    return { ...(r as any), name: nextName } as any;
  });
  updateActiveStructured({ rows: nextRows });
}

function addExercisePrompt() {
  const name = window.prompt("Exercise name?", "");
  if (name == null) return;
  const clean = canonicalExercise(String(name).trim());
  if (!clean) return;

  const target=defaultTimedTarget(clean); const setsStr = window.prompt("How many "+(target?"intervals":"sets")+"?", target.endsWith("min")?"1":"3");
  if(setsStr===null)return;
  const setsN = Math.max(1, Math.min(20, parseInt(String(setsStr || "1"), 10) || 1));

  const nextRows = [...(activeStructured.rows || [])];
  if(nextRows.length+setsN>250){toast("Maximum 250 sets per workout.");return;}
  for (let i = 0; i < setsN; i++) {
    nextRows.push({ name: clean, sets: "1", reps: "", weight: "", unit:target&&!isTimedCarry(clean)?"":"lb", targetReps:target||undefined, completed: false } as any);
  }
  updateActiveStructured({ rows: nextRows });
}

function addSetToExercise(groupKey: string) {
  const rows = activeStructured.rows || [];
  if(rows.length>=250){toast("Maximum 250 sets per workout.");return;}
  // Find last row for this exercise to copy reps/weight
  let lastIdx = -1;
  rows.forEach((r, idx) => {
    const key = normalizeExerciseKey(String((r as any)?.name ?? ""));
    if (key === groupKey && !r.block) lastIdx = idx;
  });

  const last = lastIdx >= 0 ? (rows[lastIdx] as any) : null;
  const nextRow: StructuredExerciseRow = {
    name: last?.name ? String(last.name) : "Exercise",
    sets: "",
    reps: coached||isTimedTarget(last?.targetReps)?"":last?.reps != null ? String(last.reps) : "",
    weight: coached?"":last?.weight != null ? String(last.weight) : "",
    unit:last?.unit,targetReps:last?.targetReps,targetLoad:last?.targetLoad,targetRest:last?.targetRest,prescribedName:last?.prescribedName,
    completed: false,
  } as any;

  // Insert after the last row of that exercise (so sets stay grouped)
  if (lastIdx >= 0) {
    const nextRows = [...rows];
    nextRows.splice(lastIdx + 1, 0, nextRow as any);
    updateActiveStructured({ rows: nextRows });
  } else {
    updateActiveStructured({ rows: [...rows, nextRow as any] });
  }
}

function exerciseGroupVolume(indices: number[]) {
  const rows = activeStructured.rows || [];
  return indices.reduce((sum, idx) => sum + (computeRowVolume(rows[idx] as any) || 0), 0);
}

  function removeActiveStructuredRow(idx: number) {
    const row=activeStructured.rows[idx];if(row&&(row.block||row.planned)){if(!resolved(row))advanceFocus(idx);updateActiveStructuredRow(idx,{skipped:!row.skipped,completed:false});return;}
    if(row?.completed&&!window.confirm("Remove this logged set?"))return;
    const nextRows = (activeStructured.rows || []).filter((_, i) => i !== idx);
    updateActiveStructured({ rows: nextRows });
  }

  function updateActiveExtraNotes(next: string) {
    setExtraNotesByEntryId((prev) => ({ ...prev, [activeId]: next }));
  }

  function canSwitchToStructured(): boolean {
    const notes = String(active?.notes ?? "");
    const hasStructured = Boolean(parseStructuredFromNotes(notes));
    const stripped = removeStructuredBlock(notes).trim();
    // Allow if already structured OR the free-text part is empty
    return hasStructured || stripped.length === 0;
  }

  function handleConvertStructuredToNotebook() {
    if(coached)return;
    if(personalPlanning){toast(uiText("Apply or cancel your workout plan first."));return;}
    if(activeStructured.rows.length&&!window.confirm("Convert to notes? Structured targets, set checks and group details will be replaced with readable text."))return;
    setPersonalPlanning(null);
    const parsed = parseStructuredFromNotes(String(active?.notes ?? ""));
    const data = activeStructured;
    const extra = String(extraNotesByEntryId?.[activeId] ?? "");
    const notebook = structuredToNotebookText(data, extra);

    // Remove structured block, then replace with plain notebook text (one-way)
    updateActive({ notes: notebook,mode:"plain",structured:undefined });
    lastNotesSeenRef.current[activeId] = notebook;

    setModeByEntryId((prev) => ({ ...prev, [activeId]: "notebook" }));
    setStructuredByEntryId((prev) => {
      const next = { ...prev };
      delete next[activeId];
      return next;
    });
    setExtraNotesByEntryId((prev) => ({ ...prev, [activeId]: notebook }));
    setFormatHint(activeId);
    toast("Switched to Notes");
  }


  // When active workout changes, refresh media signed URL
  useEffect(() => {
    let cancelled = false;

    (async () => {
      setMediaUrl(null);
      setMediaOpen(false);

      const media = (active as any)?.media as WorkoutMediaMeta;
      if (demoMode||!sessionUserId || !media?.path) return;

      try {
        const url = await getWorkoutMediaSignedUrl(String(media.path), 3600);
        if (cancelled) return;
        setMediaUrl(url);
      } catch {
        if (cancelled) return;
        setMediaUrl(null);
      }
    })();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionUserId, activeIdx, date]);

  function updateActive(patch: Partial<EntryWithMedia>) {
    setEntries((prev) =>
      prev.map((e, i) => (i === activeIdx ? ({ ...e, ...patch } as any) : e))
    );
  }

  function addWorkoutTab() {
    if(personalPlanning){toast("Apply or cancel your workout plan first.");return;}
    if (entries.length >= 3) {
      toast("Max 3 workouts per day");
      return;
    }
    const next: EntryWithMedia = { id: `w_${crypto.randomUUID()}`, title: "", notes: "", media: null,mode:demoMode?"plain":loadDefaultWorkoutMode(),...(demoMode?{}:defaultSchedule(date)) };
    setEntries((prev) => [...prev, next]);
    setActiveIdx(entries.length);
    setTimeout(() => notesRef.current?.focus(), 50);
  }

  async function deleteActiveWorkout() {
    if(personalPlanning){toast("Apply or cancel your workout plan first.");return;}
    const ok = window.confirm("Delete this workout?");
    if (!ok) return;
    const removedId=String(entries[activeIdx]?.id||"");
    if(!demoMode&&removedId.startsWith("trainer_")){
      const {error}=await supabase.rpc("remove_trainer_workouts",{p_workout_ids:[removedId.slice(8)]});
      if(error){toast("Could not remove trainer workout: "+error.message);return;}
    }

    if (entries.length === 1) {
      const next = { ...(workouts as any) };

      const existing = (next as any)?.[date];
      const existingImage = existing?.image;
      const keepPb = Boolean(isPb);

      if (keepPb || existingImage?.path) {
        (next as any)[date] = {
          entries: [],
          pb: keepPb,
          image: existingImage?.path ? existingImage : undefined,
        };
      } else {
        delete (next as any)[date];
      }
      setWorkouts(next as any);
      onSaved?.(next as any);
      // Best-effort: remove from community snapshot if enabled
      if(!demoMode)void deleteWorkoutDay({ dateKey: date });
      if(workoutRest&&!demoMode)toolTimer.reset();
      toast("Workout deleted");
      onClose();
      return;
    }

    if(workoutRest&&!demoMode)toolTimer.reset();
    const remaining=entries.filter((_,i)=>i!==activeIdx);
    setEntries(remaining);
    persistEntriesToWorkouts(remaining);
    setActiveIdx((i) => Math.max(0, i - 1));
    toast("Workout removed");
  }

  function persistEntriesToWorkouts(nextEntries: EntryWithMedia[], confirmedDraft?:StructuredWorkout) {
    const next = { ...(workouts as any) };
    const day =
      (next as any)[date] && typeof (next as any)[date] === "object"
        ? { ...(next as any)[date] }
        : { entries: [] };

    // Keep any legacy day-level image meta if you still have it
    const existingImage = day?.image;

    const buildNotes = (e: EntryWithMedia) => {
      const id = String(e.id);
      const mode = id.startsWith("trainer_")?"structured":modeByEntryId[id] ?? "notebook";
      if (mode !== "structured") return String(e.notes ?? "");

      // Only exercises are shown in the UI, but we still store a structured payload
      // inside notes to preserve round-trip without changing storage schema.
      const draft = (id===activeId?confirmedDraft:undefined) ?? structuredByEntryId[id] ?? (id.startsWith("trainer_")?prescriptionDraft(e.title,String(e.trainerPrescription||e.notes||"").split("\n")):{workoutName:e.title,rows:[]});

      const extra = extraNotesByEntryId[id] ?? (id.startsWith("trainer_")&&e.notes===e.trainerPrescription?"":removeStructuredBlock(String(e.notes ?? "")));
      const compiled = compileStructuredBlock(draft);
      return upsertStructuredBlock(String(extra ?? ""), compiled);
    };

    // Persist up to 3
    const merged = nextEntries.slice(0, 3).map((e, i) => ({
      ...getDayEntries(workouts,date).find(original=>original.id===e.id),
      id: String(e.id||`w${i + 1}`),
      title: String(e.title ?? ""),
      notes: buildNotes(e),
      mode: (e.id.startsWith("trainer_")||modeByEntryId[e.id]==="structured"?"structured":"plain") as WorkoutEntry["mode"],
      structured: e.id.startsWith("trainer_")||modeByEntryId[e.id]==="structured"?((e.id===activeId?confirmedDraft:undefined)??structuredByEntryId[e.id]??e.structured??prescriptionDraft(e.title,String(e.trainerPrescription||"").split("\n"))):undefined,
      media: (e as any)?.media ?? null,
      scheduledTime:e.scheduledTime,estimatedDuration:e.estimatedDuration,reminderMinutes:e.reminderMinutes,
      completedAt: e.completedAt ?? null,
    }));

    day.entries = merged;
    day.pb = Boolean(isPb);
    if (existingImage?.path) day.image = existingImage;

    (next as any)[date] = day;
    setWorkouts(next as any);
    onSaved?.(next as any);
  }

  async function syncStructuredTrainer(e:WorkoutEntry,completed?:boolean){
    if(demoMode)return true;
    const draft=e.structured as StructuredWorkout|undefined;
    if(!draft)return false;
    const log={notes:removeStructuredBlock(e.notes),actual_sets:actualSetRows(draft),structured_actual_sets:actualLiftText(draft),structured_workout:draft};
    const {error}=await supabase.rpc("save_structured_trainer_workout",{p_workout_id:e.id.slice(8),p_prescription:e.trainerPrescription??"",p_log:log,p_completed:completed??null});
    if(error){toast("Trainer results could not sync: "+error.message);return false;}
    return true;
  }

  async function toggleWorkoutComplete() {
    if(personalPlanning?.id===activeId){toast("Apply or cancel your workout plan first.");return;}
    if(completionLock.current)return;
    if(date>localToday()&&!active?.completedAt){toast("You can mark this workout complete on its scheduled date.");return;}
    if (!active || (!hasContent(active)&&!(activeMode==="structured"&&activeStructured.rows.some(r=>r.name.trim())))) {
      toast("Add a workout before marking it complete");
      return;
    }
    let confirmedDraft=activeStructured;
    if(activeMode==="structured"&&!active.completedAt){
      const candidates=activeStructured.rows.map(row=>(coached||row.planned)?suggestedActual(row):defaultActualUnit(row));
      const ready=candidates.filter(row=>!row.completed&&!row.skipped&&validActual(row)).length;
      const incomplete=candidates.filter(row=>!row.completed&&!row.skipped&&!validActual(row)).length;
      if((ready||incomplete)&&!window.confirm("Confirm "+ready+" additional set(s) using the displayed reps, weights or durations?"+(incomplete?" "+incomplete+" unfinished set(s) will be marked skipped.":"")+" Only confirm sets you actually performed."))return;
      confirmedDraft={...activeStructured,rows:candidates.map(row=>row.completed||row.skipped?row:validActual(row)?{...row,completed:true,skipped:false}:{...row,completed:false,skipped:true})};
    }
    const nextCompletedAt = active.completedAt ? null : new Date().toISOString();
    completionLock.current=true;setCompletionBusy(true);
    try {
    if(coached){const ok=await syncStructuredTrainer({...active,structured:confirmedDraft,notes:activeExtraNotes,completedAt:nextCompletedAt},Boolean(nextCompletedAt));if(!ok)return;}
    if(activeMode==="structured")setStructuredByEntryId(prev=>({...prev,[activeId]:confirmedDraft}));
    const nextEntries=entries.map((e,i)=>i===activeIdx?{...e,completedAt:nextCompletedAt}:e);
    setEntries(nextEntries);
    persistEntriesToWorkouts(nextEntries,confirmedDraft);
    if(nextCompletedAt&&workoutRest&&!demoMode)toolTimer.reset();if(nextCompletedAt&&demoMode&&uxPreview)setDemoRestUntil(null);
    if(nextCompletedAt&&!demoMode){
      void trackActivation("workout_completed");
      firstCompletion(activeId,params=>trackProgramEvent("program_first_workout_completed",params));
    }
    toast(nextCompletedAt?"Workout completed":"Workout reopened — logged sets kept");
    }catch(err){toast("Could not update workout. Please try again.");}finally{completionLock.current=false;setCompletionBusy(false);}
  }

  function handleSave() {
    if(personalPlanning?.id===activeId){toast("Apply or cancel your workout plan first.");return;}
    const buildNotes = (e: EntryWithMedia) => {
      const id = String(e.id);
      const mode = id.startsWith("trainer_")?"structured":modeByEntryId[id] ?? "notebook";
      if (mode !== "structured") return String(e.notes ?? "");

      const draft = structuredByEntryId[id] ?? (id.startsWith("trainer_")?prescriptionDraft(e.title,String(e.trainerPrescription||e.notes||"").split("\n")):{workoutName:e.title,rows:[]});

      const extra = extraNotesByEntryId[id] ?? (id.startsWith("trainer_")&&e.notes===e.trainerPrescription?"":removeStructuredBlock(String(e.notes ?? "")));
      const compiled = compileStructuredBlock(draft);
      return upsertStructuredBlock(String(extra ?? ""), compiled);
    };

    const merged = entries
      .slice(0, 3)
      .map((e, i) => ({
        ...getDayEntries(workouts,date).find(original=>original.id===e.id),
        id: String(e.id||`w${i + 1}`),
        title: String(e.title ?? ""),
        notes: buildNotes(e),
      mode: (e.id.startsWith("trainer_")||modeByEntryId[e.id]==="structured"?"structured":"plain") as WorkoutEntry["mode"],
      structured: e.id.startsWith("trainer_")||modeByEntryId[e.id]==="structured"?(structuredByEntryId[e.id]??e.structured??prescriptionDraft(e.title,String(e.trainerPrescription||"").split("\n"))):undefined,
        media: (e as any)?.media ?? null,
      scheduledTime:e.scheduledTime,estimatedDuration:e.estimatedDuration,reminderMinutes:e.reminderMinutes,
      completedAt: e.completedAt ?? null,
      }));

    const cleaned = merged.filter(e=>e.mode!=="structured"?hasContent(e)||!!e.media?.path:!!(e.title.trim()||removeStructuredBlock(e.notes).trim()||e.media?.path||e.completedAt||e.structured?.rows?.some((r:StructuredExerciseRow)=>r.name?.trim()||r.reps||r.weight||r.note)));
    for (const e of merged) { const old=getDayEntries(workouts,date).find(x=>x.id===e.id);if(e.id.startsWith("trainer_")&&(e.id===activeId||JSON.stringify(old?.structured)!==JSON.stringify(e.structured))){void syncStructuredTrainer(e);} }

    const next = { ...(workouts as any) };
    const existingImage = (next as any)?.[date]?.image; // legacy day image meta
    const keepPb = Boolean(isPb);

    if (cleaned.length === 0) {
      if (keepPb || existingImage?.path) {
        (next as any)[date] = {
          entries: [],
          pb: keepPb,
          image: existingImage?.path ? existingImage : undefined,
        };
      } else {
        delete (next as any)[date];
      }
    } else {
      (next as any)[date] = {
        entries: cleaned,
        pb: keepPb,
        image: existingImage?.path ? existingImage : undefined,
      };
    }

    setWorkouts(next as any);
    onSaved?.(next as any);
    if(!demoMode&&cleaned.length>0)void trackEngagement("workout_saved");
    // Best-effort: publish/remove community snapshot if enabled
    if(!demoMode)void publishWorkoutDay({ dateKey: date, workouts: next as any });
    toast("Saved");
  }

  function togglePb() {
    const nextPb = !isPb;
    setIsPb(nextPb);

    const next = { ...(workouts as any) };
    const day =
      (next as any)[date] && typeof (next as any)[date] === "object"
        ? { ...(next as any)[date] }
        : { entries: [] };

    const existingImage = (day as any)?.image;
    day.pb = nextPb;
    if (!Array.isArray(day.entries)) day.entries = [];
    if (existingImage?.path) day.image = existingImage;

    // If toggling off AND no content + no media + no legacy image, remove the day entirely.
    if (!nextPb) {
      const hasEntries = Array.isArray(day.entries) && day.entries.some((e: any) => hasContent(e) || e?.media?.path);
      const hasLegacyImage = Boolean(existingImage?.path);
      if (!hasEntries && !hasLegacyImage) {
        delete (next as any)[date];
      } else {
        (next as any)[date] = day;
      }
    } else {
      (next as any)[date] = day;
    }

    setWorkouts(next as any);
    onSaved?.(next as any);
    // Best-effort: update community snapshot if enabled
    if(!demoMode)void publishWorkoutDay({ dateKey: date, workouts: next as any });
    toast(nextPb ? "Marked PB" : "PB cleared");
  }

  async function handlePickFile(file: File) {
    if(demoMode)return;
    if (!sessionUserId) {
      toast("Sign in to upload");
      return;
    }
    if (!file) return;
    if (!proStatus.isPro) { toast("Upgrade to Pro to add workout media."); return; }

    const activeEntryId = String(active?.id || `w${activeIdx + 1}`);
    const existing = (active as any)?.media as WorkoutMediaMeta;

    // If switching kind while one exists, confirm + remove old first
    if (existing?.path && existing?.kind && existing.kind !== pickKind) {
      const ok = window.confirm(
        `Replace existing ${existing.kind} with a ${pickKind}?`
      );
      if (!ok) {
        if (mediaInputRef.current) mediaInputRef.current.value = "";
        return;
      }
      try {
        setMediaBusy(true);
        await removeWorkoutMedia(String(existing.path));
      } catch {
        // ignore
      } finally {
        setMediaBusy(false);
      }
    }

    if (pickKind === "image") {
      if (!file.type.startsWith("image/")) {
        toast("Please select an image");
        return;
      }
      if (file.size > 10 * 1024 * 1024) {
        toast("Image too large (max 10MB)");
        return;
      }

      setMediaBusy(true);
      try {
        // compress to webp under hard cap
        const hardCap = 1.5 * 1024 * 1024;
        let blob = await compressImageToWebp(file, { maxLongEdge: 1800, quality: 0.78 });
        if (blob.size > hardCap) blob = await compressImageToWebp(file, { maxLongEdge: 1800, quality: 0.7 });
        if (blob.size > hardCap) blob = await compressImageToWebp(file, { maxLongEdge: 1800, quality: 0.62 });
        if (blob.size > hardCap) {
          toast("Image too large after compression");
          return;
        }

        const path = await uploadWorkoutMedia({
          userId: sessionUserId,
          date,
          entryId: activeEntryId,
          blob,
          kind: "image",
          ext: "webp",
        });

        const url = await getWorkoutMediaSignedUrl(path, 3600);
        setMediaUrl(url);
        setMediaOpen(false);

        const nextMedia: WorkoutMediaMeta = {
          kind: "image",
          path,
          updatedAt: Date.now(),
          sizeBytes: blob.size,
        };

        const nextEntries = entries.map((e, i) =>
          i === activeIdx ? ({ ...e, media: nextMedia } as any) : e
        );
        setEntries(nextEntries);
        persistEntriesToWorkouts(nextEntries);

        toast("Image uploaded");
      } catch (err: any) {
        console.error("Image upload failed:", err);
        const msg = err?.message || err?.error_description || err?.error || "";
        toast(msg ? `Upload failed: ${msg}` : "Upload failed");
      } finally {
        setMediaBusy(false);
        if (mediaInputRef.current) mediaInputRef.current.value = "";
      }
      return;
    }

    // Video rules (Supabase-only; no transcoding)
    const isMp4 = file.type === "video/mp4";
    const isMov = file.type === "video/quicktime";
    if (!isMp4 && !isMov) {
      toast("Video must be MP4 or MOV");
      return;
    }

    const maxBytes = 25 * 1024 * 1024; // 25MB
    if (file.size > maxBytes) {
      toast("Video too large (max 25MB)");
      return;
    }

    setMediaBusy(true);
    try {
      const meta = await readVideoMeta(file);
      const duration = Number(meta.duration || 0);
      if (!duration || duration <= 0) {
        toast("Could not read video duration");
        return;
      }
      if (duration > 30.5) {
        toast("Video too long (max 30 seconds)");
        return;
      }

      const ext = isMov ? "mov" : "mp4";

      const path = await uploadWorkoutMedia({
        userId: sessionUserId,
        date,
        entryId: activeEntryId,
        blob: file,
        kind: "video",
        ext,
      });

      const url = await getWorkoutMediaSignedUrl(path, 3600);
      setMediaUrl(url);
      setMediaOpen(false);

      const nextMedia: WorkoutMediaMeta = {
        kind: "video",
        path,
        updatedAt: Date.now(),
        sizeBytes: file.size,
        durationSec: Math.round(duration * 10) / 10,
        width: meta.width,
        height: meta.height,
      };

      const nextEntries = entries.map((e, i) =>
        i === activeIdx ? ({ ...e, media: nextMedia } as any) : e
      );
      setEntries(nextEntries);
      persistEntriesToWorkouts(nextEntries);

      toast("Video uploaded");
    } catch (err: any) {
      console.error("Video upload failed:", err);
      const msg = err?.message || err?.error_description || err?.error || "";
      toast(msg ? `Upload failed: ${msg}` : "Upload failed");
    } finally {
      setMediaBusy(false);
      if (mediaInputRef.current) mediaInputRef.current.value = "";
    }
  }

  async function handleRemoveMedia() {
    if(demoMode)return;
    if (!sessionUserId) {
      toast("Sign in to manage media");
      return;
    }
    const media = (active as any)?.media as WorkoutMediaMeta;
    if (!media?.path) return;

    const ok = window.confirm("Remove this media?");
    if (!ok) return;

    setMediaBusy(true);
    try {
      await removeWorkoutMedia(String(media.path));
      setMediaUrl(null);
      setMediaOpen(false);

      const nextEntries = entries.map((e, i) =>
        i === activeIdx ? ({ ...e, media: null } as any) : e
      );
      setEntries(nextEntries);
      persistEntriesToWorkouts(nextEntries);

      toast("Removed");
    } catch (err: any) {
      console.error("Remove media failed:", err);
      const msg = err?.message || err?.error_description || err?.error || "";
      toast(msg ? `Failed: ${msg}` : "Failed to remove");
    } finally {
      setMediaBusy(false);
    }
  }

  // Copy the current draft, including structured targets and notes, not only the last saved snapshot.
  async function copyToClipboard() {
    if(personalPlanning){toast("Apply or cancel your workout plan first.");return;}
    try {
      const cleaned = entries
        .slice(0, 3)
        .map((e) => {
          const structured=e.id.startsWith("trainer_")||(modeByEntryId[e.id]??(e.mode==="structured"?"structured":"notebook"))==="structured";
          const draft=structuredByEntryId[e.id]??e.structured??(e.id.startsWith("trainer_")?prescriptionDraft(e.title,String(e.trainerPrescription||"").split("\n")):undefined);
          const extra=extraNotesByEntryId[e.id]??(e.notes===e.trainerPrescription?"":removeStructuredBlock(e.notes||""));
          const meaningful=!!draft?.rows?.some((r:StructuredExerciseRow)=>r.name||r.reps||r.weight||r.note);
          return {title:String(e.title??""),notes:structured?(meaningful?upsertStructuredBlock(extra,compileStructuredBlock({...draft,workoutName:e.title})):extra):String(e.notes??"")};
        })
        .filter(hasContent);

      if (cleaned.length === 0) {
        toast("Nothing to copy");
        return;
      }

      const payload: ClipboardDay = {
        kind: CLIPBOARD_DAY_KIND,
        entries: cleaned.slice(0, 3),
      };

      await navigator.clipboard.writeText(JSON.stringify(payload));
      toast(`Copied ${payload.entries.length} workout${payload.entries.length === 1 ? "" : "s"}`);
    } catch {
      toast("Copy failed");
    }
  }

  async function pasteFromClipboard() {
    if(personalPlanning){toast("Apply or cancel your workout plan first.");return;}
    if(entries.some(e=>e.id.startsWith("trainer_"))){toast("Trainer workouts are structured. Add exercises or sets directly instead of pasting notebook text.");return;}
    try {
      const text = await navigator.clipboard.readText();
      if (!text) return;

      // Day payload
      const dayParsed = safeJsonParse<ClipboardDay>(text);
      if (dayParsed && dayParsed.kind === CLIPBOARD_DAY_KIND) {
        const incoming = (Array.isArray(dayParsed.entries)?dayParsed.entries:[])
          .slice(0, 3)
          .map((e, i) => ({
            id: `w_${crypto.randomUUID()}_${i}`,
            title: String(e?.title ?? ""),
            notes: String(e?.notes ?? ""),
            media: null,
            ...defaultSchedule(date),
            mode:parseStructuredFromNotes(String(e?.notes??""))?"structured" as const:"plain" as const,
          }))
          .filter(hasContent);

        if (incoming.length === 0) {
          toast("Nothing to paste");
          return;
        }

        if(entries.some(e=>hasContent(e)||e.media?.path||structuredByEntryId[e.id]?.rows?.length)&&!window.confirm("Replace the workouts currently open for this date with the copied workouts? Save any changes you want to keep first."))return;
        setEntries(incoming);
        setActiveIdx(0);

        toast(`Pasted ${incoming.length} workout${incoming.length === 1 ? "" : "s"}`);
        return;
      }

      // Single workout payload
      const oneParsed = safeJsonParse<ClipboardWorkout>(text);
      if (oneParsed && oneParsed.kind === CLIPBOARD_WORKOUT_KIND) {
        const incomingTitle = String(oneParsed.title ?? "").trim();
        const incomingNotes = String(oneParsed.notes ?? "");

        if(activeMode==="structured"){
          const incomingStructured=parseStructuredFromNotes(incomingNotes);
          if(incomingStructured?.rows.length){toast("Copy and paste the full workout day to preserve structured exercises.");return;}
          updateActive({title:active?.title?.trim()||incomingTitle});updateActiveExtraNotes([activeExtraNotes.trimEnd(),incomingNotes].filter(Boolean).join("\n"));toast("Pasted into workout notes");return;
        }
        const currentTitle = String(active?.title ?? "").trim();
        const currentNotes = String(active?.notes ?? "").trimEnd();

        const nextTitle = currentTitle ? currentTitle : incomingTitle;
        const mergedNotes = currentNotes
          ? incomingNotes
            ? currentNotes + "\n" + incomingNotes
            : currentNotes
          : incomingNotes;

        updateActive({ title: nextTitle, notes: mergedNotes });
        toast("Pasted");
        return;
      }

      // Plain text belongs in the extra notes field when logging a structured workout.
      if(activeMode==="structured"){updateActiveExtraNotes([activeExtraNotes.trimEnd(),text].filter(Boolean).join("\n"));toast("Pasted into workout notes");return;}
      const merged = String(active?.notes ?? "").trimEnd();
      const next = merged ? merged + "\n" + text : text;
      updateActive({ notes: next });
      toast("Pasted");
    } catch {
      toast("Paste failed");
    }
  }

  // ✅ Tabs: show icon if that workout has media (video or image)
  const tabLabels = useMemo(() => {
    return entries.map((e, i) => {
      const t = String(e.title ?? "").trim();
      const media = (e as any)?.media as WorkoutMediaMeta;
      const icon = media?.kind === "video" ? " 🎥" : media?.kind === "image" ? " 📷" : "";
      return (t ? t : `Workout ${i + 1}`) + icon;
    });
  }, [entries]);

  const activeMedia = (active as any)?.media as WorkoutMediaMeta;
  const hasMedia = Boolean(activeMedia?.path);
  const mediaKind =
    activeMedia?.kind === "video" ? "video" : activeMedia?.kind === "image" ? "image" : null;

  
  const [scheduleEntry,setScheduleEntry]=useState<string|null>(null);
  const scheduleOpen=scheduleEntry===activeId;
  const [shareDraft,setShareDraft]=useState<{snapshot:SharedWorkout;entry:string;highlight?:{kind:"image"|"video";path:string}}|null>(null);
  function openShare(){if(demoMode)return;const snapshot=makeSharedWorkout({title:active?.title,date,mode:activeMode==="structured"?"structured":"plain",status:active?.completedAt?"completed":date>localToday()?"scheduled":"logged",notes:activeMode==="structured"?[activeStructured.sessionNotes,activeExtraNotes].filter(Boolean).join("\n\n"):removeStructuredBlock(String(active?.notes??"")),rows:activeMode==="structured"?activeStructured.rows:[]});if(!snapshot){void handleShare();return;}const m=active?.media;setShareDraft({snapshot,entry:activeId,...(m?.path&&(m.kind==="image"||m.kind==="video")?{highlight:{kind:m.kind,path:m.path}}:{})});}
  async function handleShare() {
    if(demoMode){toast("Sharing is disabled in this fictional demo.");return;}
    try {
      const t = String(active?.title ?? "").trim() || "Workout";
      const n = activeMode==="structured"
        ? [...(activeStructured.rows||[]).filter(r=>r.completed===true&&!r.skipped&&r.name.trim()&&String(r.reps||"").trim()).map(r=>{
            const timed=isTimedTarget(r.targetReps);
            return r.name+" — "+(timed?formatDuration(r.reps):r.reps+" reps")+(!timed&&r.weight&&r.unit?" × "+r.weight+" "+r.unit:"");
          }),activeExtraNotes.trim()].filter(Boolean).join("\n")
        : removeStructuredBlock(String(active?.notes??"")).trim();
      const dateLabel = formatDisplayDate(date);

      let media: { kind: "image" | "video"; url: string } | null = null;
      const m = (active as any)?.media as WorkoutMediaMeta | null | undefined;

      if (m?.path && (m.kind === "image" || m.kind === "video")) {
        let url = mediaUrl;
        if (!url) {
          try {
            url = await getWorkoutMediaSignedUrl(m.path);
          } catch {
            url = null;
          }
        }
        if (url) media = { kind: m.kind, url };
      }

      const safe = t.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
      const filename = `gym-log-${date}-${safe || "workout"}.png`;

      const res = await shareWorkoutVerticalImage({
        filename,
        dateLabel,
        title: t,
        notes: n,
        media,
        status:active?.completedAt?"Completed":date>localToday()?"Scheduled":"Workout log",
      });

      if (res.kind === "shared") toast("Shared");
      else if (res.kind === "downloaded") toast("Downloaded");
      else toast("Sharing not supported");
    } catch {
      toast("Could not share");
    }
  }


return (
    <div className={"overlay workout-editor-overlay"+(keyboardViewport?" keyboard-open":"")} style={keyboardViewport?{top:keyboardViewport.top,height:keyboardViewport.height,bottom:"auto"}:undefined}>
      <div className={"editor editor-full"+(writingNotes?" writing-notes":"")+(personal?" personal-workout-editor":"")+(pickerOpen?" picker-open":"")+(planOpen?" personal-advanced-open":"")+(uxPreview?" workout-ux-preview":"")} onMouseDown={(e) => e.stopPropagation()}>
        <button className="close" onClick={()=>{if(personalPlanning){if(window.confirm(uiText("Discard unapplied target changes?")))setPersonalPlanning(null);return;}onClose();}} aria-label={uiText("Close")}>
          <WorkoutIcon name="close"/>
        </button>

        <div className="editor-header">
          <div className="workout-header-meta"><div className="editor-date">{formatDisplayDate(date,locale)}{sandboxMode?" · TEST WORKOUT":demoMode?" · DEMO CLIENT":""}</div>{!demoMode&&!writingNotes&&active&&<button type="button" className="workout-schedule-toggle" aria-expanded={scheduleOpen} aria-controls="workout-schedule-panel" aria-label={active.scheduledTime?"Workout schedule, "+formatWorkoutTime(active.scheduledTime):"Workout schedule (optional)"} onClick={()=>setScheduleEntry(scheduleOpen?null:activeId)}><svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg><span>{active.scheduledTime?formatWorkoutTime(active.scheduledTime):uiText("Schedule")}</span></button>}</div>
          {writingNotes&&<div className="workout-writing-title">{active?.title?.trim()||uiText("Workout notes")}</div>}

          <input
            className="editor-title"
            value={active?.title ?? ""}
            onChange={(e) => updateActive({ title: e.target.value })}
            placeholder={uiText("Workout title")}
          />

          {!demoMode&&!writingNotes&&active&&scheduleOpen&&<div id="workout-schedule-panel" className="workout-schedule-panel"><div style={{display:"grid",gap:8,marginTop:0}}><label>{uiText("Start time")} <input type="time" value={active.scheduledTime||""} onChange={e=>updateActive({scheduledTime:e.target.value||null})}/></label>{active.scheduledTime&&<><button type="button" className="btn btnSoft" onClick={()=>updateActive({scheduledTime:null})}>{uiText("Clear time")}</button><label>{uiText("Estimated duration")} <select value={active.estimatedDuration??""} onChange={e=>updateActive({estimatedDuration:e.target.value?Number(e.target.value):null})}><option value="">{uiText("Not set")}</option>{[15,30,45,60,75,90,105,120,150,180].map(n=><option key={n} value={n}>{n} min</option>)}</select></label><label>{uiText("Reminder")} <select value={active.reminderMinutes===null?"none":active.reminderMinutes??"default"} onChange={e=>updateActive({reminderMinutes:e.target.value==="none"?null:e.target.value==="default"?undefined:Number(e.target.value)})}><option value="default">{uiText("Default reminder")} ({loadWorkoutSchedule().reminderMinutes===null?"off":loadWorkoutSchedule().reminderMinutes+" min"})</option><option value="none">{uiText("None")}</option>{reminderOptions.map(n=><option key={n} value={n}>{n===0?"At workout time":n+" "+uiText("min before")}</option>)}</select></label></>}<small style={{color:"var(--muted)"}}>{uiText("Save the workout to keep your schedule. Push reminders require enabling them in Settings.")}</small></div></div>}
          <div className="workout-editor-tabs"
            style={{
              display: "flex",
              gap: 8,
              alignItems: "center",
              overflowX: "auto",
              paddingBottom: 6,
              marginTop: 6,
              WebkitOverflowScrolling: "touch",
            }}
          >
            {tabLabels.map((label, i) => (
              <button
                key={i}
                aria-pressed={i===activeIdx}
                onClick={() => {if(personalPlanning&&i!==activeIdx){toast("Apply or cancel your workout plan first.");return;}setActiveIdx(i);}}
                style={{
                  padding: "8px 10px",
                  borderRadius: 999,
                  border: i === activeIdx ? "1px solid var(--accent)" : "1px solid var(--border)",
                  background: i === activeIdx ? "rgba(255,87,33,0.14)" : "transparent",
                  color: "var(--text)",
                  fontSize: 13,
                  cursor: "pointer",
                  whiteSpace: "nowrap",
                  flex: "0 0 auto",
                }}
              >
                {label}
              </button>
            ))}

            <button
              onClick={addWorkoutTab}
              title={uiText("Add workout")}
              aria-label={uiText("Add workout")}
              style={{
                padding: "8px 10px",
                borderRadius: 999,
                border: "1px solid var(--border)",
                background: "transparent",
                color: "var(--text)",
                fontSize: 13,
                cursor: "pointer",
                whiteSpace: "nowrap",
                flex: "0 0 auto",
                opacity: entries.length >= 3 ? 0.5 : 1,
              }}
              disabled={entries.length >= 3}
            >
              {uiText("+ Workout")}
            </button>
          </div>
        </div>

        <div
          className="editor-content"
          ref={editorContentRef}
        >
          
          {futureCompletionBlocked&&coached&&<p className="future-completion-hint">You can log and edit this workout now. Mark it complete on or after {formatDisplayDate(date)}.</p>}
          {restVisible&&<div className="structured-rest-timer" data-live-workout-rest={!demoMode}><div><strong role="status">{uiText(restLeft>0?workoutRest&&!workoutRest.running?"Rest paused":"Rest timer":"Rest complete")}</strong><button type="button" className="gl-clock" aria-label={"Edit remaining rest "+clock(restLeft)} onClick={()=>setAction({kind:"rest",seconds:restLeft,label:"Set the time left on this break. The next rest stays as planned."})}>{clock(restLeft)} <WorkoutIcon name="edit" size={14}/></button></div><button type="button" aria-label="Subtract one minute" onClick={()=>changeRest(-60)}>−1m</button><button type="button" onClick={()=>changeRest(-15)}>−15s</button><button type="button" onClick={()=>changeRest(15)}>+15s</button><button type="button" onClick={dismissRest}>{uiText(restLeft?"Skip":"Dismiss")}</button></div>}
          {/* Editor mode toggle */}
          {coached?<div className="workout-format-row"><p className="workout-mode-label">{uiText("Trainer-assigned · Structured workout")}</p>{active?.completedAt&&<span className="workout-completion-status">{uiText("✓ Completed")}</span>}{futureCompletionBlocked&&<span className="workout-scheduled-status">{uiText("Scheduled")}</span>}</div>:<div className="workout-format-row"
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 12,
              marginBottom: 6,
            }}
          >
            <div role="group" aria-label={uiText("Workout format")} className="workout-format-switch"
              style={{
                display: "inline-flex",
                border: "1px solid rgba(255,255,255,0.14)",
                borderRadius: 999,
                overflow: "hidden",
                background: "rgba(0,0,0,0.15)",
              }}
            >
              <button
                type="button"
                aria-pressed={activeMode==="notebook"} onClick={() => {if(activeMode==="structured")handleConvertStructuredToNotebook();}}
                style={{
                  padding: "8px 12px",
                  fontSize: 12,
                  border: "none",
                  background: activeMode === "notebook" ? "var(--accent)" : "transparent",
                  color: activeMode==="notebook"?"#111":"var(--text)",
                  cursor: "pointer",
                }}
              >
                {uiText("Notes")}
              </button>
              <button
                type="button"
                aria-pressed={activeMode==="structured"} onClick={() => {
                  if(activeMode==="structured")return;
                  // Preserve the existing free-form notes instead of forcing deletion.
                  // Initialize draft from current title if needed
                  setStructuredByEntryId((prev) => ({
                    ...prev,
                    [activeId]: prev[activeId] ?? {
                      workoutName: String(active?.title ?? "").trim(),
                      rows: [],
                    },
                  }));
                  setExtraNotesByEntryId((prev) => ({
                    ...prev,
                    [activeId]: String(active?.notes??""),
                  }));
                  setActiveMode("structured");
                  setFormatHint(activeId);
                }}
                style={{
                  padding: "8px 12px",
                  fontSize: 12,
                  border: "none",
                  background: activeMode === "structured" ? "var(--accent)" : "transparent",
                  color: activeMode==="structured"?"#111":"var(--text)",
                  cursor:"pointer",
                }}
                title={uiText("Structured workout editor — keeps existing notes")}
              >
                {uiText("Structured")}
              </button>
            </div>
            {active?.completedAt&&<span className="workout-completion-status">{uiText("✓ Completed")}</span>}{futureCompletionBlocked&&<span className="workout-scheduled-status">{uiText("Scheduled")}</span>}
          </div>}
          {!coached&&formatHint===activeId&&<div className="workout-format-hint" role="status"><span>Prefer {uiText(activeMode==="structured"?"Structured":"Notes")} for new workouts? Change your default in <strong>{uiText("Settings → General → Default workout format.")}</strong> {uiText("This switch only affects this workout.")}</span><button type="button" aria-label={uiText("Dismiss format tip")} onClick={()=>setFormatHint(null)}>×</button></div>}

          {activeMode === "structured" ? (
<div className={"structured-workout-panel"+(personal?" personal-structured-panel":"")}
  style={{
    border: "1px solid rgba(255,255,255,0.12)",
    borderRadius: 14,
    padding: 10,
    background: "rgba(0,0,0,0.10)",
  }}
>
  {planOpen&&personalPlanning&&<div className="coach-builder personal-plan-editor"><div className="personal-plan-heading"><strong>{uiText("Advanced programming")}</strong><small>{uiText("Review targets before applying. Unspecified rep targets start at a suggested 10 reps. Existing logged sets are protected.")}</small></div><PrescriptionEditor value={personalPlanning.value} onChange={value=>setPersonalPlanning(old=>old?{...old,value}:null)}/><div className="coach-builder-actions personal-advanced-actions"><button className="trainer-action" type="button" disabled={!validatePrescriptionLines(personalPlanning.value.split("\n").filter(Boolean))} onClick={applyPersonalPlan}>{uiText("Apply targets")}</button><button className="trainer-outline-button" type="button" onClick={()=>{if(!window.confirm("Discard unapplied target changes?"))return;setPersonalPlanning(null)}}>{uiText("Cancel")}</button></div></div>}
  {!planOpen&&personal&&<>{plannedRows.length?uxPreview?null:<div className="personal-workout-summary"><span><strong>{new Set(plannedRows.map(r=>normalizeExerciseKey(r.name))).size}</strong> {uiText("exercises")}</span><span><strong>{plannedRows.filter(r=>r.completed&&!r.skipped).length}/{plannedRows.length}</strong> {uiText("sets")}</span><span><strong>{formatCompactNumber(activeTotalVolume/0.45359237)}</strong> {uiText("lb volume")}</span></div>:<div className="personal-workout-empty"><div aria-hidden="true" className="personal-empty-icon">＋</div><strong>{uiText("Build your workout")}</strong><span>{uiText("Choose exercises and start logging.")}</span><button type="button" className="personal-primary" onClick={()=>setPickerOpen(true)} disabled={!!active?.completedAt}>{uiText("＋ Add exercises")}</button><button type="button" className="personal-secondary" onClick={usePreviousWorkout}>{uiText("Use previous workout")}</button><a href="/workout-programs" className="personal-secondary" onClick={ev=>{if(!window.confirm("Leave this workout to browse programs? Save any changes you want to keep first."))ev.preventDefault()}}>{uiText("Choose a workout program")}</a></div>}</>}
  {uxPreview&&!planOpen&&plannedRows.length>0&&<div className="ux-session-progress" aria-label={uiText("Workout progress")}><div><strong>{plannedRows.filter(r=>r.completed&&!r.skipped).length}/{plannedRows.length} {uiText(plannedRows.every(r=>isTimedTarget(r.targetReps))?"intervals":"sets")}</strong><span>{new Set(plannedRows.map(r=>normalizeExerciseKey(r.name))).size} {uiText("exercises")}{activeTotalVolume>0?" · "+formatCompactNumber(activeTotalVolume/0.45359237)+" lb":""}{plannedRows.some(r=>r.skipped)?" · "+plannedRows.filter(r=>r.skipped).length+" skipped":""}</span></div><progress max={plannedRows.length} value={plannedRows.filter(r=>r.completed||r.skipped).length}/>{personal&&!active?.completedAt&&<button type="button" className="ux-add-shortcut" onClick={()=>setPickerOpen(true)}>{uiText("＋ Add exercises")}</button>}</div>}
  {!planOpen&&<>{coached&&<div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap", marginTop: 6 }}>
    <button
      type="button"
      onClick={addExercisePrompt}
      style={{
        padding: "10px 12px",
        borderRadius: 14,
        border: "1px solid rgba(255,255,255,0.14)",
        background: "rgba(255,255,255,0.06)",
        color: "inherit",
        cursor: "pointer",
        fontWeight: 600,
      }}
    >
      {uiText(coached?"+ Add exercise":"+ Quick log exercise")}
    </button>

    <button
      type="button"
      onClick={addNextSetFromLastRow}
      style={{
        padding: "10px 12px",
        borderRadius: 14,
        border: "1px solid rgba(255,255,255,0.14)",
        background: "rgba(255,255,255,0.06)",
        color: "inherit",
        cursor: "pointer",
        fontWeight: 600,
      }}
      title={uiText("Adds another set for the last exercise")}
    >
      {uiText("+ Add set")}
    </button>

    <button
      type="button"
      onClick={duplicateLastStructuredRow}
      style={{
        padding: "10px 12px",
        borderRadius: 14,
        border: "1px solid rgba(255,255,255,0.14)",
        background: "rgba(255,255,255,0.06)",
        color: "inherit",
        cursor: "pointer",
        fontWeight: 600,
      }}
    >
      {uiText("Repeat last")}
    </button>

    <div style={{ marginLeft: "auto", fontSize: 13, opacity: 0.9 }}>
      <span style={{ opacity: 0.8, marginRight: 6 }}>{uiText("Total volume (lb):")}</span>
      <span style={{ fontWeight: 700 }}>{Math.round(activeTotalVolume/0.45359237).toLocaleString()}</span>
    </div>
  </div>}

  {focusGroups.length>1&&!active?.completedAt&&<div className="gl-focus-bar">
<small>{uiText(focusMode?"Focus mode":"All exercises")}</small>
    <button type="button" onClick={changeFocus}><WorkoutIcon name={focusMode?"all":"focus"} size={16}/> {focusMode?uiText("Show all sets"):uiText("Focus mode")}</button>
  </div>}
  {undoSwap&&undoSwap.after===plannedRows&&<div className="gl-focus-bar" role="status"><small>Replaced {undoSwap.title}</small><button type="button" onClick={()=>{updateActiveStructured({rows:undoSwap.before});setUndoSwap(null);setManuallyOpen(null)}}>Undo swap</button></div>}
  <div className="personal-exercise-list" data-gl-sort-list style={{ marginTop: 12, display: "flex", flexDirection: "column", gap: 10 }}>
    {coached&&!activeStructured.rows.length&&<div className="workout-empty-state"><strong>{uiText("No exercises yet")}</strong><span>{uiText(coached?"Add a set or exercise to this workout.":"Build a plan above, or use Quick log exercise to start tracking a set.")}</span></div>}
    {(()=>{const rows=activeStructured.rows||[];const display=exerciseCards(rows);return display.map(({g,blockIndices,first})=>{if(blockIndices){const block=rows[first].block!;const blockKey="block:"+block.id;const closed=collapsed(blockKey);const rounds=Array.from(new Set(blockIndices.map(i=>rows[i].blockRound||1))).sort((a,b)=>a-b);return <section key={"block-"+block.id} data-gl-sort-item={first} className="structured-exercise-card structured-training-block"><header><div className="personal-block-title">{personal&&!active?.completedAt&&display.length>1&&<DragHandle className="gl-sort-exercise-handle" index={first} label={blockLabel(block)} onMove={moveExerciseCard}/>}<button className="gl-card-title" type="button" aria-expanded={!closed} onClick={()=>toggleCard(blockKey)}><WorkoutIcon name="chevron" open={!closed}/> {blockLabel(block)}</button></div>
 <small>{rounds.filter(n=>blockIndices.filter(i=>(rows[i].blockRound||1)===n).every(i=>resolved(rows[i]))).length}/{rounds.length} rounds · {Array.from(new Set(blockIndices.map(i=>rows[i].name))).join(" + ")}</small>
 {!closed&&restButton(blockIndices)}
 {!closed&&personal&&<button type="button" className="personal-secondary" disabled={!!active?.completedAt} onClick={()=>openPersonalPlan(blockIndices)}>{uiText("Edit group targets")}</button>}</header>{!closed&&rounds.map(round=>{const indices=blockIndices.filter(i=>(rows[i].blockRound||1)===round);return <div key={round} className="structured-block-round"><strong>{uiText("Round")} {round} · {indices.filter(i=>rows[i].completed&&!rows[i].skipped).length}/{indices.length} complete</strong>{indices.map(i=>{const r=(coached||rows[i].planned)?suggestedActual(rows[i]):defaultActualUnit(rows[i]);return <div key={i} className="structured-block-movement"><div><b>{r.name}</b>{!resolved(rows[i])&&i===blockIndices.find(k=>rows[k].name===r.name&&!resolved(rows[k]))&&swapButton(blockIndices.filter(k=>rows[k].name===r.name))}<small>{uiText("No target")==="No target"?"Target:":"Objetivo:"} {[r.targetReps,r.targetLoad,r.note].filter(Boolean).join(" · ")}</small></div><div className={"structured-block-inputs"+(isTimedTarget(r.targetReps)?" structured-timed-block-inputs":"")}><button type="button" className="structured-set-check" aria-pressed={!!r.completed} aria-label={(r.completed?"Mark incomplete: ":"Mark complete: ")+r.name+", round "+round} onClick={()=>toggleRowCompleted(i)}>{r.completed?<WorkoutIcon name="check"/>:r.skipped?"–":""}</button>{isTimedTarget(r.targetReps)?<DurationFields label={r.name+" round "+round} value={r.reps} onChange={v=>updateActiveStructuredRow(i,{reps:v,repsEdited:true})}/>:<label>{uiText("Reps")}<input inputMode="numeric" value={r.reps||""} onChange={ev=>updateActiveStructuredRow(i,{reps:sanitizeIntInput(ev.target.value),repsEdited:true})}/></label>}<label>{uiText(isTimedTarget(r.targetReps)?"Optional weight":"Weight")}<input inputMode="decimal" value={r.weight||""} onChange={ev=>updateActiveStructuredRow(i,{weight:sanitizeDecimalInput(ev.target.value),weightEdited:true,unit:r.unit||"lb"})}/></label><label>{uiText("Unit")}<select value={r.unit||""} onChange={ev=>updateActiveStructuredRow(i,{unit:ev.target.value as StructuredExerciseRow["unit"],unitEdited:true})}>{!r.unit&&<option value="">{uiText("Unit")}</option>}<option value="lb">lb</option><option value="kg">kg</option></select></label><button type="button" aria-label={uiText(r.skipped?"Restore set":"Skip set")} onClick={()=>removeActiveStructuredRow(i)}><WorkoutIcon name={r.skipped?"undo":"skip"} size={16}/></button></div></div>})}</div>})}</section>;}if(!g)return null;
      const isCollapsed = collapsed(g.key); const groupTimed=g.indices.every(i=>isTimedTarget(rows[i].targetReps)); const groupAnyTimed=g.indices.some(i=>isTimedTarget(rows[i].targetReps)); const canSwitch=!active?.completedAt&&g.indices.every(i=>canEditPrescription(rows[i])&&(!coached||!rows[i].planned));
      const vol = exerciseGroupVolume(g.indices);
      const setCount = g.indices.length;
      const base=rows[first];
      const targetKey=(r:StructuredExerciseRow)=>JSON.stringify([r.targetReps,r.targetLoad,r.targetRest,r.targetRpe,r.targetRir,r.targetTempo]);
      const sharedTarget=(coached||base.planned)&&g.indices.every(i=>targetKey(rows[i])===targetKey(base));
      const commonGoal=sharedTarget?[
        base.targetReps && (groupTimed?base.targetReps:/^\d+([–-]\d+)?$/.test(base.targetReps)?base.targetReps+" "+uiText("Reps").toLowerCase():base.targetReps),
        base.targetLoad,base.targetRpe&&"RPE "+base.targetRpe,base.targetRir&&"RIR "+base.targetRir,base.targetTempo&&"Tempo "+base.targetTempo,
        base.targetRest&&(!restSeconds(base.targetRest)||active?.completedAt||g.indices.every(i=>resolved(rows[i])))&&uiText("Rest")+" "+base.targetRest
      ].filter(Boolean).join(" · "):"";

      return (
        <div
          key={g.key}
          data-gl-sort-item={first}
          className="structured-exercise-card"
          style={{
            border: "1px solid rgba(255,255,255,0.12)",
            borderRadius: 14,
            overflow: "hidden",
            background: "rgba(255,255,255,0.04)",
          }}
        >
          <div className="structured-exercise-header"
            style={{
              display: "flex",
              alignItems: "center",
              gap: 10,
              padding: 10,
              background: "rgba(0,0,0,0.12)",
            }}
          >
            <button
              type="button"
              aria-expanded={!isCollapsed} onClick={() => toggleCard(g.key)}
              style={{
                width: 38,
                height: 38,
                borderRadius: 10,
                border: "1px solid rgba(255,255,255,0.14)",
                background: "rgba(255,255,255,0.06)",
                color: "inherit",
                cursor: "pointer",
                flex: "0 0 auto",
              }}
              aria-label={uiText(isCollapsed ? "Expand" : "Collapse")+" "+g.name}
              title={uiText(isCollapsed ? "Expand" : "Collapse")}
            >
              <WorkoutIcon name="chevron" size={21} open={!isCollapsed}/>
            </button>

            <div style={{ flex: "1 1 auto", minWidth: 0, display: "flex", flexDirection: "column" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                {personal&&!active?.completedAt&&display.length>1&&<DragHandle className="gl-sort-exercise-handle" index={first} label={g.name} onMove={moveExerciseCard}/>}
                {personal||rows[first].planned?<button type="button" className="gl-card-title" aria-expanded={!isCollapsed} onClick={()=>toggleCard(g.key)}>{g.name}</button>:<input
                  value={g.name}
                  onChange={(e) => renameExerciseInGroup(g.key, e.target.value)}
                  style={{
                    flex: "1 1 auto",
                    minWidth: 0,
                    padding: "8px 10px",
                    borderRadius: 12,
                    border: "1px solid rgba(255,255,255,0.14)",
                    background: "rgba(0,0,0,0.18)",
                    color: "inherit",
                    outline: "none",
                    fontSize: 14,
                    fontWeight: 700,
                  }}
                />}

                {isCollapsed?<span className="gl-compact-progress">{g.indices.filter(i=>resolved(rows[i])).length}/{setCount}</span>:personal?<button type="button" className="personal-icon-button" aria-label={"Options for "+g.name} aria-expanded={exerciseMenu===g.key} onClick={()=>setExerciseMenu(v=>v===g.key?null:g.key)}><WorkoutIcon name="more" size={20}/></button>:<button
                  type="button"
                  onClick={() => addSetToExercise(g.key)}
                  style={{
                    padding: "10px 12px",
                    borderRadius: 12,
                    border: "1px solid rgba(255,255,255,0.14)",
                    background: "rgba(255,255,255,0.06)",
                    color: "inherit",
                    cursor: "pointer",
                    fontWeight: 700,
                    whiteSpace: "nowrap",
                    flex: "0 0 auto",
                  }}
                  title={uiText("Add a set for this exercise")}
                >
                  {uiText("+ Set")}
                </button>}
              </div>
              {!isCollapsed&&<>
              {personal&&exerciseMenu===g.key&&<div className="personal-exercise-menu"><button type="button" onClick={()=>openPersonalPlan(g.indices)}>{uiText("Edit exercise targets & details")}</button>{!demoMode&&<button type="button" onClick={()=>{window.open("/progress?exercise="+encodeURIComponent(g.name)+"#exercise","_blank","noopener,noreferrer");setExerciseMenu(null)}}>{uiText("View exercise history")}</button>}<button type="button" onClick={()=>openPersonalPlan()}>{uiText("Group exercises / advanced plan")}</button><button type="button" disabled={!!active?.completedAt||first===display[0]?.first} onClick={()=>moveExercise(g.indices,-1)}>{uiText("Move up")}</button><button type="button" disabled={!!active?.completedAt||first===display[display.length-1]?.first} onClick={()=>moveExercise(g.indices,1)}>{uiText("Move down")}</button><button type="button" onClick={()=>removeExercise(g.indices)}>{uiText("Remove exercise")}</button></div>}
              {!active?.completedAt&&<div className="gl-quick-actions">{swapButton(g.indices)}{restButton(g.indices)}</div>}

              {canSwitch&&<label className={uxPreview?"ux-tracking-control":undefined} style={{fontSize:12,marginTop:4}}><select aria-label={"Tracking type for "+g.name} value={groupTimed?"duration":groupAnyTimed?"mixed":"reps"} onChange={ev=>switchExerciseTracking(g.indices,ev.target.value==="duration")} style={{fontSize:12}}>{groupAnyTimed&&!groupTimed&&<option value="mixed" disabled>{uiText("Mixed targets")}</option>}<option value="reps">{uiText("Reps & weight")}</option><option value="duration">{uiText("Duration")}</option></select></label>}
              {(coached||base.planned)&&<small className="gl-goal">
                {base.prescribedName&&base.prescribedName!==base.name?"Substituted for "+base.prescribedName+" · ":""}
                {commonGoal?uiText("Target")+": "+commonGoal:!sharedTarget?uiText("Targets vary by set"):!base.targetRest?uiText(coached?"Review exercise with coach":"No target"):""}
                {base.note&&<span>{base.note}</span>}
              </small>}
              {(() => {
                const prev = prevStatsByExerciseKey[g.key];
                const curMax = computeMaxWeightForIndices(activeStructured.rows || [], g.indices).bestNum;
                const prevMax = prev?.maxWeightNum ?? null;
                const diff =
                  curMax != null && prevMax != null && Number.isFinite(curMax) && Number.isFinite(prevMax)
                    ? curMax - prevMax
                    : null;
                const unit = prev?.unit || "";
                const diffLabel =
                  diff == null || Math.abs(diff) < 0.0001
                    ? ""
                    : `${diff > 0 ? "↑" : "↓"} ${diff > 0 ? "+" : ""}${Number((diff/(unit==="lb"?0.45359237:1)).toFixed(1))}${unit ? ` ${unit}` : ""}`;

                return (
                  <div
                    style={{
                      marginTop: 6,
                      display: "flex",
                      alignItems: "center",
                      gap: 10,
                      flexWrap: "wrap",
                      fontSize: 12,
                      opacity: 0.78,
                    }}
                  >
                    <span style={{ whiteSpace: "nowrap" }}>
                      {g.indices.filter(i=>rows[i].completed&&!rows[i].skipped).length}/{setCount} {uiText(groupTimed?"intervals":"sets")}{groupTimed&&g.indices.some(i=>rows[i].completed&&!rows[i].skipped)?" · "+formatDuration(g.indices.reduce((sum,i)=>sum+(rows[i].completed&&!rows[i].skipped?Number(rows[i].reps)||0:0),0)):vol>0?" · "+Math.round(vol/0.45359237).toLocaleString()+" lb":""}
                    </span>
                    {prev?.summary ? (
                      <span style={{ whiteSpace: "nowrap" }}>
                        <span style={{ opacity: 0.85 }}>{uiText("Last:")}</span> {prev.summary}
                        {diffLabel ? <span style={{ marginLeft: 8, fontWeight: 700 }}>{diffLabel}</span> : null}
                      </span>
                    ) : null}
                  </div>
                );
              })()}
              {personal&&!!prevStatsByExerciseKey[g.key]?.sets.length&&g.indices.some(i=>canEditPrescription(plannedRows[i])&&!plannedRows[i].planned&&!plannedRows[i].targetLoad)&&<button type="button" className="personal-use-last" onClick={()=>useLastExercise(g)}>{uiText("Use last results")}</button>}
              </>}
            </div>
          </div>

          {!isCollapsed && (
            <div style={{ padding: 10 }}>
              <div
                className={(personal?"personal-set-head ":"")+(groupTimed?"structured-duration-head":"")}
                style={{
                  display: "grid",
                  gridTemplateColumns: groupAnyTimed?"32px 24px minmax(100px, 1.5fr) minmax(65px, 1fr) 28px":"36px 28px minmax(48px, .8fr) minmax(80px, 1.4fr) 32px",
                  gap: 4,
                  alignItems: "center",
                  fontSize: 12,
                  opacity: 0.8,
                  padding: "0 4px 8px 4px",
                }}
              >
                <div />
                <div>{groupTimed?"#":"Set"}</div>
                <div>{uiText(groupTimed?"Duration":groupAnyTimed?"Reps / time":"Reps")}</div>
                <div>{groupTimed?"":"Weight"}</div>
                <div />
              </div>

              <div data-gl-sort-list style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                {g.indices.map((rowIdx, pos) => {
                  const raw = (activeStructured.rows || [])[rowIdx];
                  const r = (coached||raw.planned)?suggestedActual(raw):defaultActualUnit(raw);
                  const done = Boolean(r?.completed); const timed=isTimedTarget(r.targetReps); const showWeight=!timed||Boolean(r.weight||r.targetLoad||r.unit||isTimedCarry(r.name));
                  const prior=prevStatsByExerciseKey[g.key]?.sets.filter(s=>isTimedTarget(s.targetReps)===timed)[pos];
                  const canCopyPrior=!!prior&&validActual(prior)&&!active?.completedAt&&!raw.completed&&!raw.skipped&&!raw.reps&&!raw.weight&&!raw.repsEdited&&!raw.weightEdited&&!raw.unitEdited;

                  return (
                    <div
                      key={rowIdx}
                      data-gl-sort-item={rowIdx}
                      className={(personal?"personal-set-row ":"")+(timed?"structured-duration-row":"")+(uxPreview&&done?" ux-set-completed":"")}
                      style={{
                        display: "grid",
                        gridTemplateColumns: groupAnyTimed?"32px 24px minmax(100px, 1.5fr) minmax(65px, 1fr) 28px":"36px 28px minmax(48px, .8fr) minmax(80px, 1.4fr) 32px",
                        gap: 4,
                        alignItems: "center",
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => toggleRowCompleted(rowIdx)}
                        className="structured-set-check"
                        aria-pressed={done}
                        style={{
                          width: 32,
                          height: 32,
                          borderRadius: 9,
                          border: "1px solid rgba(255,255,255,0.14)",
                          background: done ? "rgba(255,87,33,0.16)" : "rgba(255,255,255,0.06)",
                          color: "inherit",
                          cursor: "pointer",
                          fontWeight: 800,
                        }}
                        aria-label={(done ? "Mark incomplete: " : "Mark complete: ")+g.name+", set "+(pos+1)}
                        title={uiText(done ? "Completed" : "Not completed")}
                      >
                        {done ? <WorkoutIcon name="check"/> : r.skipped ? "–" : ""}
                      </button>

                      <div className="gl-sort-set-label">{personal&&!active?.completedAt&&g.indices.length>1?<DragHandle className="gl-sort-set-handle" index={rowIdx} label={g.name+" · set "+(pos+1)} onMove={(from,to)=>{if(!g.indices.includes(from)||!g.indices.includes(to)||active?.completedAt)return;const next=[...activeStructured.rows];const group=g.indices.map(i=>next[i]);const [moved]=group.splice(g.indices.indexOf(from),1);group.splice(g.indices.indexOf(to),0,moved);g.indices.forEach((i,j)=>{next[i]=group[j]});updateActiveStructured({rows:next});}}/>:null}#{pos + 1}{r?.setType&&r.setType!=="normal"&&<small style={{display:"block",fontSize:9}}>{r.setType}</small>}{r?.skipped?<small style={{display:"block",fontSize:9}}>{uiText("Skipped")}</small>:null}</div>

                      {timed?<DurationFields label={g.name+" interval "+(pos+1)} value={r.reps} onChange={v=>updateActiveStructuredRow(rowIdx,{reps:v,repsEdited:true})}/>:<input
                        value={r?.reps ?? ""}
                        onChange={(e) =>
                          updateActiveStructuredRow(rowIdx, { reps: sanitizeIntInput(e.target.value),repsEdited:true } as any)
                        }
                        placeholder={/\b(sec|min)$/i.test(r?.targetReps||"")?uiText("Seconds"):r?.targetReps||uiText("Reps")}
                        aria-label={uiText(r?.targetReps?.match(/sec|min/i)?"Actual duration in seconds":"Actual reps")}
                        inputMode="numeric"
                        pattern="[0-9]*"
                        style={{
                          width: "100%",
                          padding: "10px 10px",
                          borderRadius: 12,
                          border: "1px solid rgba(255,255,255,0.14)",
                          background: "rgba(0,0,0,0.18)",
                          color: "inherit",
                          outline: "none",
                          fontSize: 14,
                          opacity: done ? 0.7 : 1,
                        }}
                      />}

                      {showWeight?<div className="structured-weight-field"><select aria-label={"Weight unit, set "+(pos+1)} value={r?.unit||""} onChange={e=>updateActiveStructuredRow(rowIdx,{unitEdited:true,unit:e.target.value as StructuredExerciseRow["unit"]})} style={{fontSize:13}}>{!r.unit&&<option value="">{uiText("Unit")}</option>}<option value="lb">lb</option><option value="kg">kg</option></select>
                        <input
                          value={r?.weight ?? ""}
                          onChange={(e) =>
                            updateActiveStructuredRow(rowIdx, { weight: sanitizeDecimalInput(e.target.value),weightEdited:true,unit:r.unit||"lb" } as any)
                          }
                          placeholder={r?.targetLoad||uiText("Weight")}
                          aria-label={uiText("Actual weight")}
                          inputMode="decimal"
                          pattern="[0-9.]*"
                          style={{
                            width: "100%",
                            height: 40,
                            borderRadius: 14,
                            padding: "0 8px",
                            border: "1px solid rgba(255,255,255,0.14)",
                            background: "rgba(0,0,0,0.18)",
                            color: "inherit",
                            outline: "none",
                            fontSize: 14,
                            opacity: done ? 0.7 : 1,
                          }}
                        />

                      </div>:<button type="button" className="structured-duration-weight-toggle" onClick={()=>updateActiveStructuredRow(rowIdx,{unit:"lb"})}>{uiText("+ Optional weight")}</button>}

                      <button
                        type="button"
                        onClick={() => removeActiveStructuredRow(rowIdx)}
                        style={{
                          width: 32,
                          height: 32,
                          borderRadius: 9,
                          border: "1px solid rgba(255,255,255,0.14)",
                          background: "rgba(255,255,255,0.06)",
                          color: "inherit",
                          cursor: "pointer",
                        }}
                        title={r?.planned?(r.skipped?"Restore skipped set":"Skip prescribed set"):"Remove set"}
                        aria-label={uiText(r?.planned?(r.skipped?"Restore skipped set":"Skip prescribed set"):"Remove set")}
                      >
                        <WorkoutIcon name={r?.planned?(r.skipped?"undo":"skip"):"close"} size={17}/>
                      </button>
                      {uxPreview?(prior&&<div className="ux-previous-set"><small><span>{uiText("Previous")}</span> {prior.weight?prior.weight+" "+(prior.unit||"")+" × ":""}{timed?formatDuration(prior.reps):((prior.reps||"—")+" reps")}</small>{canCopyPrior&&<button type="button" onClick={()=>{updateActiveStructuredRow(rowIdx,{reps:prior.reps||"",weight:prior.weight||"",unit:prior.unit||"",repsEdited:true,weightEdited:true,unitEdited:true});toast("Previous result copied — check the set only after performing it.");}} aria-label={"Copy previous result for "+g.name+" set "+(pos+1)}>{uiText("Use previous")}</button>}</div>):(personal&&prevStatsByExerciseKey[g.key]?.sets[pos]&&<small className="personal-set-history">Last: {prevStatsByExerciseKey[g.key].sets[pos].weight?prevStatsByExerciseKey[g.key].sets[pos].weight+" "+(prevStatsByExerciseKey[g.key].sets[pos].unit||"")+" × ":""}{isTimedTarget(prevStatsByExerciseKey[g.key].sets[pos].targetReps)?formatDuration(prevStatsByExerciseKey[g.key].sets[pos].reps):prevStatsByExerciseKey[g.key].sets[pos].reps||"—"}</small>)}
                      {((!sharedTarget&&(r.setType||r.planned||coached))||r.targetRpe||r.targetRir)&&<div className="structured-set-target-detail" style={{gridColumn:"2/-1"}}>{!sharedTarget&&<>{uiText("No target")==="No target"?"Target:":"Objetivo:"} {[r.targetReps,r.targetLoad,r.targetRest&&"Rest "+r.targetRest,r.targetRpe&&"RPE "+r.targetRpe,r.targetRir&&"RIR "+r.targetRir,r.targetTempo&&"Tempo "+r.targetTempo].filter(Boolean).join(" · ")}</>}{(r.targetRpe||r.targetRir)&&<div style={{display:"flex",gap:8}}>{r.targetRpe&&<label>{uiText("Actual RPE")}<input inputMode="decimal" value={r.actualRpe||""} onChange={ev=>updateActiveStructuredRow(rowIdx,{actualRpe:ev.target.value})}/></label>}{r.targetRir&&<label>{uiText("Actual RIR")}<input inputMode="numeric" value={r.actualRir||""} onChange={ev=>updateActiveStructuredRow(rowIdx,{actualRir:ev.target.value})}/></label>}</div>}</div>}
                    </div>
                  );
                })}
              </div>
              {personal&&<button type="button" className="personal-add-set" onClick={()=>addSetToExercise(g.key)}>{uiText(groupTimed?"＋ Add interval":"＋ Add set")}</button>}
            </div>
          )}
        </div>
      );
    });})()}
  </div>{personal&&plannedRows.length>0&&<><button type="button" className="personal-primary personal-add-exercises" onClick={()=>setPickerOpen(true)} disabled={!!active?.completedAt}>{uiText("＋ Add exercises")}</button><button type="button" className="personal-secondary" onClick={()=>openPersonalPlan()} disabled={!canReplacePlan}>{uiText("Advanced programming / group exercises")}</button>{!canReplacePlan&&!active?.completedAt&&<small className="personal-protected-hint">{uiText("Advanced grouping is available before logging. Logged sets remain protected.")}</small>}</>}</>}

  {!planOpen&&<details className="personal-workout-notes" open={coached||activeExtraNotes?true:undefined}>
    <summary>{uiText("Workout notes (optional)")}</summary>
    <textarea
      aria-label={uiText("Extra workout notes")}
      value={activeExtraNotes}
      onChange={(e) => updateActiveExtraNotes(e.target.value)}
      placeholder={uiText("Extra notes for this workout…")}
      rows={3}
      style={{
        width: "100%",
        padding: "8px 10px",
        borderRadius: 12,
        border: "1px solid rgba(255,255,255,0.14)",
        background: "rgba(0,0,0,0.18)",
        color: "inherit",
        outline: "none",
        fontSize: 14,
        resize: "vertical",
      }}
    />
  </details>}
</div>
) : (
            <textarea
              ref={notesRef}
              className="editor-notes"
              aria-label={uiText("Workout notes")}
              onFocus={()=>setNotesFocused(true)}
              onBlur={()=>{if(!keyboardViewport)setNotesFocused(false);}}
              value={active?.notes ?? ""}
              onChange={(e) => updateActive({ notes: e.target.value })}
              placeholder={uiText("Workout notes")}
            />
          )}



          {activeMode==="notebook"&&!writingNotes&&<div className="notebook-quick-actions"><button type="button" className="personal-secondary" onClick={()=>setPickerOpen(true)}>{uiText("＋ Insert exercises")}</button><a href="/workout-programs" className="personal-secondary" onClick={ev=>{if(!window.confirm("Leave this workout to browse programs? Save any changes you want to keep first."))ev.preventDefault()}}>{uiText("Choose workout program")}</a></div>}
          {/* ✅ Media per workout (image OR video) — Pro only (trial counts) */}
          {proStatus.isPro ? (
            <div style={{ marginTop: 10 }}>
              <button
                type="button"
                onClick={() => setMediaOpen((v) => !v)}
                disabled={mediaBusy}
                style={{
                  width: "100%",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 10,
                  padding: "10px 12px",
                  borderRadius: 12,
                  border: "1px solid rgba(255,255,255,0.12)",
                  background: "rgba(0,0,0,0.10)",
                  color: "inherit",
                  cursor: mediaBusy ? "not-allowed" : "pointer",
                }}
                aria-expanded={mediaOpen}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
                  <div
                    style={{
                      width: 34,
                      height: 34,
                      borderRadius: 10,
                      border: "1px solid rgba(255,255,255,0.12)",
                      background: "rgba(255,255,255,0.06)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      flex: "0 0 auto",
                    }}
                    aria-hidden
                  >
                    📷
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: 12, opacity: 0.9, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                      Highlight {mediaKind ? `(${mediaKind})` : ""}
                    </div>
                    <div style={{ fontSize: 12, opacity: 0.65 }}>
                      {uiText(hasMedia ? "1 attached" : sessionUserId ? "Add image or short video (max 30s)" : "Pro feature — sign in to upload")}
                    </div>
                  </div>
                  {mediaUrl ? (
                    mediaKind === "video" ? (
                      <div
                        style={{
                          width: 34,
                          height: 34,
                          borderRadius: 10,
                          border: "1px solid rgba(255,255,255,0.12)",
                          background: "rgba(0,0,0,0.18)",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          fontSize: 12,
                          color: "rgba(255,255,255,0.9)",
                          flex: "0 0 auto",
                        }}
                      >
                        ▶
                      </div>
                    ) : (
                      <img
                        src={mediaUrl}
                        alt="Highlight thumbnail"
                        style={{ width: 34, height: 34, borderRadius: 10, border: "1px solid rgba(255,255,255,0.12)", objectFit: "cover", display: "block", flex: "0 0 auto" }}
                      />
                    )
                  ) : null}
                </div>
                <div style={{ fontSize: 12, opacity: 0.7, flex: "0 0 auto" }}><WorkoutIcon name="chevron" open={mediaOpen}/></div>
              </button>

              {mediaOpen ? (
                <div style={{ marginTop: 10, padding: 10, borderRadius: 12, border: "1px solid rgba(255,255,255,0.12)", background: "rgba(0,0,0,0.08)" }}>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, marginBottom: 10 }}>
                    <div style={{ fontSize: 12, opacity: 0.75 }}>{uiText("Add / manage highlight media")}</div>
                    {hasMedia && sessionUserId ? (
                      <button
                        type="button"
                        onClick={handleRemoveMedia}
                        disabled={mediaBusy}
                        style={{
                          background: "transparent",
                          border: "1px solid rgba(255,255,255,0.18)",
                          color: "var(--text)",
                          borderRadius: 10,
                          padding: "8px 10px",
                          fontWeight: 500,
                          cursor: mediaBusy ? "not-allowed" : "pointer",
                          fontSize: 13,
                          opacity: mediaBusy ? 0.6 : 1,
                          flex: "0 0 auto",
                        }}
                      >
                        {uiText("Remove")}
                      </button>
                    ) : null}
                  </div>

                  <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                    <button
                      type="button"
                      onClick={() => {
                        setPickKind("image");
                        mediaInputRef.current?.click();
                      }}
                      disabled={!sessionUserId || mediaBusy || (hasMedia && mediaKind === "video")}
                      style={{
                        background: !sessionUserId
                          ? "rgba(255,255,255,0.08)"
                          : hasMedia && mediaKind === "video"
                            ? "rgba(255,255,255,0.08)"
                            : "var(--accent)",
                        border: !sessionUserId || (hasMedia && mediaKind === "video") ? "1px solid rgba(255,255,255,0.12)" : "none",
                        color: !sessionUserId || (hasMedia && mediaKind === "video") ? "rgba(255,255,255,0.75)" : "white",
                        borderRadius: 10,
                        padding: "8px 12px",
                        fontWeight: 600,
                        cursor: !sessionUserId || mediaBusy || (hasMedia && mediaKind === "video") ? "not-allowed" : "pointer",
                        fontSize: 13,
                        opacity: !sessionUserId || mediaBusy || (hasMedia && mediaKind === "video") ? 0.55 : 1,
                        whiteSpace: "nowrap",
                        flex: "0 0 auto",
                      }}
                    >
                      {uiText(hasMedia && mediaKind === "image" ? "Replace image" : "Upload image")}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setPickKind("video");
                        mediaInputRef.current?.click();
                      }}
                      disabled={!sessionUserId || mediaBusy || (hasMedia && mediaKind === "image")}
                      style={{
                        background: !sessionUserId
                          ? "rgba(255,255,255,0.08)"
                          : hasMedia && mediaKind === "image"
                            ? "rgba(255,255,255,0.08)"
                            : "var(--accent)",
                        border: !sessionUserId || (hasMedia && mediaKind === "image") ? "1px solid rgba(255,255,255,0.12)" : "none",
                        color: !sessionUserId || (hasMedia && mediaKind === "image") ? "rgba(255,255,255,0.75)" : "white",
                        borderRadius: 10,
                        padding: "8px 12px",
                        fontWeight: 600,
                        cursor: !sessionUserId || mediaBusy || (hasMedia && mediaKind === "image") ? "not-allowed" : "pointer",
                        fontSize: 13,
                        opacity: !sessionUserId || mediaBusy || (hasMedia && mediaKind === "image") ? 0.55 : 1,
                        whiteSpace: "nowrap",
                        flex: "0 0 auto",
                      }}
                    >
                      {uiText(hasMedia && mediaKind === "video" ? "Replace video" : "Upload video")}
                    </button>

                    <input
                      ref={mediaInputRef}
                      type="file"
                      accept={pickKind === "image" ? "image/*" : "video/mp4,video/quicktime"}
                      style={{ display: "none" }}
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handlePickFile(f);
                      }}
                    />
                  </div>

                  {!demoMode&&<button type="button" className="personal-secondary" style={{marginTop:10,width:"100%"}} onClick={()=>window.open("/progress/media?category=training&date="+encodeURIComponent(date),"_blank","noopener,noreferrer")}>{uiText("More photos & longer videos · Private journal ↗")}</button>}
                  {mediaUrl ? (
                    <div style={{ marginTop: 10 }}>
                      {mediaKind === "video" ? (
                        <video
                          src={mediaUrl}
                          controls
                          playsInline
                          preload="metadata"
                          style={{ width: "100%", maxHeight: 240, borderRadius: 12, border: "1px solid rgba(255,255,255,0.10)", display: "block", background: "rgba(0,0,0,0.18)" }}
                        />
                      ) : (
                        <img
                          src={mediaUrl}
                          alt="Workout media"
                          style={{ width: "100%", maxHeight: 240, objectFit: "contain", borderRadius: 12, border: "1px solid rgba(255,255,255,0.10)", display: "block", background: "rgba(0,0,0,0.18)" }}
                        />
                      )}
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>
          ) : null}



        </div>

        {action&&<WorkoutActions action={action} close={()=>setAction(null)} replace={swapRemaining} adjust={applyRest}/>}
        {pickerOpen&&<PersonalExercisePicker sandboxMode={sandboxMode} uxPreview={uxPreview} key={activeId+activeMode} existing={activeMode==="notebook"?[]:plannedRows.map(r=>r.name)} notesMode={activeMode==="notebook"} limit={activeMode==="notebook"?60:Math.max(0,Math.min(60-new Set(plannedRows.map(r=>canonicalExercise(r.name).toLowerCase())).size,Math.floor((250-plannedRows.length)/3)))} onClose={()=>setPickerOpen(false)} onAdd={addPickedExercises}/>}
        {shareDraft&&<SharedWorkoutDialog snapshot={shareDraft.snapshot} sourceEntry={shareDraft.entry} highlight={shareDraft.highlight} onClose={()=>setShareDraft(null)} onImage={()=>{setShareDraft(null);void handleShare();}}/>}
        <div className="editor-actions editor-actions-compact" role="toolbar" aria-label={uiText("Workout actions")}>
          {writingNotes&&<button type="button" className="secondary workout-keyboard-done" onClick={()=>{notesRef.current?.blur();setNotesFocused(false);}}>{uiText("Done typing")}</button>}
          {!writingNotes&&<button type="button" className="secondary personal-more-button" aria-label={uiText("More workout actions")} aria-expanded={workoutMenu} onClick={()=>setWorkoutMenu(v=>!v)}><WorkoutIcon name="more" size={20}/></button>}
          <div className={"workout-secondary-actions"+(workoutMenu?" is-open":"")} onClick={()=>setWorkoutMenu(false)}>
          <button
            onClick={togglePb}
            className="secondary"
            aria-label={uiText(isPb ? "Unmark Personal Best" : "Mark Personal Best")}
            title={uiText(isPb ? "Unmark PB" : "Mark PB")}
            style={{
              flex: "0 0 auto",
              width: 42,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              background: isPb ? "var(--accent)" : undefined,
              color: isPb ? "white" : undefined,
            }}
          >
            PB
          </button>

          <button onClick={copyToClipboard} className="secondary">
            {uiText("Copy")}
          </button>
          <button disabled={demoMode} onClick={pasteFromClipboard} className="secondary">
            {uiText("Paste")}
          </button>

          <button onClick={deleteActiveWorkout} className="secondary">
            {uiText("Delete")}
          </button>

          <button disabled={demoMode} onClick={openShare} className="secondary">
            {uiText("Share")}
          </button>

          </div>
          {!writingNotes&&<button type="button" onClick={toggleWorkoutComplete} disabled={completionBusy||futureCompletionBlocked} title={futureCompletionBlocked?uiText("Available on the scheduled date"):active?.completedAt?uiText("Undo workout completion"):undefined} aria-pressed={Boolean(active?.completedAt)} aria-label={uiText(active?.completedAt?"Workout completed. Undo completion":futureCompletionBlocked?"Complete workout on the scheduled date":"Mark workout complete")} className="workout-completion-button workout-footer-complete">{uiText(completionBusy?"Saving…":active?.completedAt?"✓ Completed · Undo":uxPreview?"Finish workout":"Complete")}</button>}
          <button onClick={()=>{handleSave();notesRef.current?.blur();setNotesFocused(false);}} className="primary workout-save-button">
            {uiText("Save")}
          </button>
        </div>
      </div>
    </div>
  );
}
