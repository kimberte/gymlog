"use client";
import {GymIcon} from "./GymIcon";
import {useAppLanguage} from "../lib/interfaceLanguage";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { createContext, useContext, useMemo } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import toolStyles from "../tools/tools.module.css";
import {RestTimerSettings,useRestTimerDevice} from "./RestTimerDevice";

const STORAGE_KEY = "gym-log-theme";
type Theme = "light" | "dark";

function applyTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  document.documentElement.dataset.gymlogTheme = theme;
  document.documentElement.style.colorScheme = theme;
}

export default function ThemeControl() {const {uiText}=useAppLanguage();
  const [theme, setTheme] = useState<Theme>("light");
  const [settingsSlot, setSettingsSlot] = useState<HTMLElement | null>(null);

  useEffect(() => {
    let saved: Theme = "light";
    try {
      saved = localStorage.getItem(STORAGE_KEY) === "dark" ? "dark" : "light";
    } catch {}
    setTheme(saved);
    applyTheme(saved);

    const ensureSettingsSlot = () => {
      const settings = document.querySelector<HTMLElement>(".settings");
      if (!settings) {
        setSettingsSlot(null);
        return;
      }

      let slot = settings.querySelector<HTMLElement>(".settings-appearance-slot");
      if (!slot) {
        const links = Array.from(settings.querySelectorAll<HTMLAnchorElement>("a"));
        const legalLink = links.find((link) => /terms|privacy/i.test(link.textContent || ""));

        slot = document.createElement("div");
        slot.className = "settings-appearance-slot";

        if (legalLink?.parentElement) {
          settings.insertBefore(slot, legalLink.closest(".settings-legal-links")?.parentElement || settings.lastElementChild);
        } else {
          settings.appendChild(slot);
        }
      }

      setSettingsSlot(slot);
    };

    ensureSettingsSlot();
    const observer = new MutationObserver(ensureSettingsSlot);
    observer.observe(document.body, { childList: true, subtree: true });

    return () => {
      observer.disconnect();
      setSettingsSlot(null);
      // The settings component owns its appearance slot; do not remove React-managed DOM.
    };
  }, []);

  function changeTheme(next: Theme) {
    setTheme(next);
    applyTheme(next);
    try { localStorage.setItem(STORAGE_KEY, next); } catch {}
    window.dispatchEvent(new CustomEvent("gymlog-theme-change", { detail: next }));
  }

  if (!settingsSlot) return null;

  return createPortal(
    <div className="theme-setting-row">
      <div>
        <strong>{uiText("Appearance")}</strong>
        <span>{uiText("Choose how Gym Log looks across the app.")}</span>
      </div>
      <div className="theme-setting-options" role="group" aria-label={uiText("Appearance")}>
        <button type="button" className={theme === "light" ? "active" : ""} onClick={() => changeTheme("light")} aria-pressed={theme === "light"}>{uiText("☀ Light")}</button>
        <button type="button" className={theme === "dark" ? "active" : ""} onClick={() => changeTheme("dark")} aria-pressed={theme === "dark"}>{uiText("☾ Dark")}</button>
      </div>
    </div>,
    settingsSlot
  );
}


type ToolTimerKind = "rest" | "stopwatch" | "interval" | "emom" | "amrap";
type ToolTimerState = {
  kind: ToolTimerKind;
  running: boolean;
  remaining: number;
  elapsed: number;
  endAt: number | null;
  startedAt: number | null;
  phase: "work" | "rest";
  round: number;
  work: number;
  rest: number;
  rounds: number;
  laps: number[];
  restSource?: {date:string;entryId:string};
  finishedAt?: number;
};

type ToolTimerContextValue = {
  timer: ToolTimerState | null;
  startRest: (seconds: number, source?: {date:string;entryId:string}) => void;
  adjustRest: (seconds:number) => void;
  startStopwatch: () => void;
  lapStopwatch: () => void;
  startInterval: (work: number, rest: number, rounds: number) => void;
  startEmom: (seconds: number, rounds: number) => void;
  startAmrap: (seconds: number) => void;
  pause: () => void;
  reset: () => void;
  setRest: (seconds: number) => void;
  resume: () => void;
};

const TIMER_STORAGE_KEY = "gym-log-persistent-timer";
const ToolTimerContext = createContext<ToolTimerContextValue | null>(null);

function emptyToolTimer(kind: ToolTimerKind): ToolTimerState {
  return { kind, running: false, remaining: 0, elapsed: 0, endAt: null, startedAt: null, phase: "work", round: 1, work: 40, rest: 20, rounds: 8, laps: [] };
}

function saveToolTimer(timer: ToolTimerState | null) {
  try {
    if (timer) localStorage.setItem(TIMER_STORAGE_KEY, JSON.stringify(timer));
    else localStorage.removeItem(TIMER_STORAGE_KEY);
  } catch {}
}

function liveRemaining(timer: ToolTimerState) {
  if (!timer.running || !timer.endAt) return timer.remaining;
  return Math.max(0, (timer.endAt - Date.now()) / 1000);
}

function PersistentToolTimer({ timer, pause, resume, reset }: { timer: ToolTimerState | null; pause: () => void; resume: () => void; reset: () => void }) {const {uiText}=useAppLanguage();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  if (!timer) return null;

  const route = timer.kind === "rest" ? (timer.restSource?"/?workoutDate="+encodeURIComponent(timer.restSource.date):"/tools/rest-timer") : timer.kind === "stopwatch" ? "/tools/workout-stopwatch" : timer.kind === "interval" ? "/tools/interval-timer" : timer.kind === "emom" ? "/tools/emom-timer" : "/tools/amrap-timer";
  if (pathname === route) return null;

  const label = timer.kind === "rest" ? "Rest" : timer.kind === "stopwatch" ? "Workout" : timer.kind === "interval" ? "Interval" : timer.kind === "emom" ? "EMOM" : "AMRAP";
  const display = timer.kind === "stopwatch"
    ? `${Math.floor(timer.elapsed / 60).toString().padStart(2, "0")}:${Math.floor(timer.elapsed % 60).toString().padStart(2, "0")}`
    : `${Math.floor(timer.remaining / 60).toString().padStart(2, "0")}:${Math.floor(timer.remaining % 60).toString().padStart(2, "0")}`;

  const status = timer.running ? "Running" : timer.kind==="rest"&&timer.finishedAt?"Complete":"Paused";

  return <div className="persistent-tool-timer" data-open={open} data-workout-rest={!!timer.restSource}>
    {open && <div className="persistent-tool-timer-panel">
      <div className="persistent-tool-timer-label">{label} Timer · {status}</div>
      <div className="persistent-tool-timer-display">{display}</div>
      {(timer.kind === "interval" || timer.kind === "emom") && <div className="persistent-tool-timer-meta">{timer.kind === "emom" ? `Round ${Math.min(timer.round, timer.rounds)} / ${timer.rounds}` : `${timer.phase === "work" ? "WORK" : "REST"} · Round ${Math.min(timer.round, timer.rounds)} / ${timer.rounds}`}</div>}
      <div className="persistent-tool-timer-actions">
        {!(timer.kind==="rest"&&timer.finishedAt)&&<button onClick={timer.running ? pause : resume}>{uiText(timer.running ? "Pause" : "Resume")}</button>}
        <Link href={route} onClick={e=>{setOpen(false);if(timer.restSource&&pathname==="/"){e.preventDefault();window.dispatchEvent(new CustomEvent("gymlog-open-rest",{detail:timer.restSource}));}}}>{uiText(timer.restSource?"Open workout":"Open full tool")}</Link>
        <button onClick={reset}>{uiText("Reset")}</button>
      </div>
    </div>}
    <button className="persistent-tool-timer-tab" onClick={() => setOpen(v => !v)} aria-label={uiText(open ? "Close timer" : "Open timer")}>
      <GymIcon name={open?"right":"clock"}/> <span>{display}</span>
    </button>
  </div>;
}

export function ToolTimerProvider({ children }: { children: React.ReactNode }) {
  const [timer, setTimer] = useState<ToolTimerState | null>(null);
  const [ready,setReady]=useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(TIMER_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as ToolTimerState;
        if (parsed?.kind) {if(parsed.kind==="rest"&&((parsed.running&&parsed.endAt&&Date.now()-parsed.endAt>300000)||(parsed.finishedAt&&Date.now()-parsed.finishedAt>300000)))saveToolTimer(null);else setTimer(parsed);}
      }
    } catch {}
    setReady(true);
  }, []);

  useEffect(() => {
    if (!timer?.running) return;
    const tick=() => {
      setTimer(prev => {
        if (!prev?.running) return prev;

        if (prev.kind === "stopwatch") {
          const elapsed = prev.startedAt ? (Date.now() - prev.startedAt) / 1000 : prev.elapsed;
          return { ...prev, elapsed };
        }

        const left = liveRemaining(prev);
        if (left > 0) return { ...prev, remaining: left };

        if (prev.kind === "rest") return { ...prev, remaining: 0, running: false, finishedAt:prev.endAt||Date.now(),endAt: null };

        if (prev.kind === "amrap") return { ...prev, remaining: 0, running: false, endAt: null };
        if (prev.kind === "emom") {
          if (prev.round >= prev.rounds) return { ...prev, remaining: 0, running: false, endAt: null };
          return { ...prev, phase: "work", round: prev.round + 1, remaining: prev.work, endAt: Date.now() + prev.work * 1000 };
        }
        if (prev.phase === "work" && prev.rest > 0) {
          return { ...prev, phase: "rest", remaining: prev.rest, endAt: Date.now() + prev.rest * 1000 };
        }

        if (prev.round >= prev.rounds) return { ...prev, remaining: 0, running: false, endAt: null };

        return { ...prev, phase: "work", round: prev.round + 1, remaining: prev.work, endAt: Date.now() + prev.work * 1000 };
      });
    };
    tick();const id=window.setInterval(tick,100);document.addEventListener("visibilitychange",tick);window.addEventListener("focus",tick);
    return ()=>{window.clearInterval(id);document.removeEventListener("visibilitychange",tick);window.removeEventListener("focus",tick);};
  }, [timer?.running, timer?.kind]);

  useEffect(() => { if (timer) saveToolTimer(timer); }, [timer]);
  useRestTimerDevice(timer?.kind==="rest"?{endAt:timer.endAt,running:timer.running,finishedAt:timer.finishedAt,url:timer.restSource?"/?workoutDate="+encodeURIComponent(timer.restSource.date):"/tools/rest-timer"}:null,ready);

  const value = useMemo<ToolTimerContextValue>(() => ({
    timer,
    startRest(seconds,source) {
      const s = Math.max(1, Number(seconds) || 1);
      setTimer({ ...emptyToolTimer("rest"), restSource:source,running:true,remaining:s,endAt:Date.now()+s*1000 });
    },
    adjustRest(seconds){setTimer(prev=>{if(prev?.kind!=="rest")return prev;const now=Date.now(),left=Math.max(0,(prev.running?liveRemaining(prev):prev.remaining)+seconds);return {...prev,remaining:left,running:left>0,endAt:left>0?now+left*1000:null,finishedAt:left>0?undefined:now};});},
    startStopwatch() {
      setTimer(prev => {
        const elapsed = prev?.kind === "stopwatch" ? prev.elapsed : 0;
        return { ...emptyToolTimer("stopwatch"), ...(prev?.kind === "stopwatch" ? prev : {}), running: true, elapsed, startedAt: Date.now() - elapsed * 1000 };
      });
    },
    lapStopwatch() {
      setTimer(prev => prev?.kind === "stopwatch" && prev.running ? { ...prev, laps: [...prev.laps, prev.elapsed] } : prev);
    },
    startEmom(seconds, rounds) {
      const s = Math.max(1, Number(seconds) || 1), rs = Math.max(1, Number(rounds) || 1);
      setTimer({ ...emptyToolTimer("emom"), running: true, work: s, rounds: rs, remaining: s, endAt: Date.now() + s * 1000 });
    },
    startAmrap(seconds) {
      const s = Math.max(1, Number(seconds) || 1);
      setTimer({ ...emptyToolTimer("amrap"), running: true, remaining: s, endAt: Date.now() + s * 1000 });
    },
    startInterval(work, rest, rounds) {
      const w = Math.max(1, Number(work) || 1);
      const r = Math.max(0, Number(rest) || 0);
      const rs = Math.max(1, Number(rounds) || 1);
      setTimer({ ...emptyToolTimer("interval"), running: true, work: w, rest: r, rounds: rs, remaining: w, endAt: Date.now() + w * 1000 });
    },
    pause() {
      setTimer(prev => {
        if (!prev?.running) return prev;
        if (prev.kind === "stopwatch") {
          const elapsed = prev.startedAt ? (Date.now() - prev.startedAt) / 1000 : prev.elapsed;
          return { ...prev, running: false, elapsed, startedAt: null };
        }
        return { ...prev, running: false, remaining: liveRemaining(prev), endAt: null };
      });
    },
    resume() {
      setTimer(prev => {
        if (!prev || prev.running) return prev;
        if (prev.kind === "stopwatch") return { ...prev, running: true, startedAt: Date.now() - prev.elapsed * 1000 };
        return { ...prev, running: true, finishedAt:undefined,endAt: Date.now() + Math.max(0, prev.remaining) * 1000 };
      });
    },
    reset() { setTimer(null); try { localStorage.removeItem(TIMER_STORAGE_KEY); } catch {} },
    setRest(seconds) {
      const s = Math.max(1, Number(seconds) || 1);
      setTimer({ ...emptyToolTimer("rest"), running:false,remaining:s,endAt:null });
    },
  }), [timer]);

  return <ToolTimerContext.Provider value={value}>{children}<PersistentToolTimer timer={timer} pause={value.pause} resume={value.resume} reset={value.reset} /></ToolTimerContext.Provider>;
}

export function useToolTimer() {
  const value = useContext(ToolTimerContext);
  if (!value) throw new Error("useToolTimer must be used inside ToolTimerProvider");
  return value;
}


export function PersistentRestTimer() {const {uiText}=useAppLanguage();
  const { timer, startRest, pause, reset, setRest,resume } = useToolTimer();
  const active = timer?.kind === "rest"&&!timer.restSource ? timer : null;
  const [preset, setPreset] = useState(90);
  const remaining = active ? active.remaining : preset;
  const choose = (v: number) => { setPreset(v); setRest(v); };
  return <main className={toolStyles.page}>
    <Link href="/tools" className={toolStyles.back}><GymIcon name="back"/> {uiText("← All tools").replace(/^←\s*/,"")}</Link>
    <section className={toolStyles.card}>
    <h2>{uiText("Rest Timer")}</h2><p className={toolStyles.subtitle}>{uiText("Keep your rest periods consistent between sets.")}</p>
    <div className={toolStyles.timer}>{String(Math.floor(remaining / 60)).padStart(2, "0")}:{String(Math.floor(remaining % 60)).padStart(2, "0")}</div>
    <div className={toolStyles.presetRow}>{[30,60,90,120,180,300].map(v=><button key={v} onClick={()=>choose(v)}>{v<60?v+"s":v/60+"m"}</button>)}</div>
    <div className={toolStyles.actions}><button className={toolStyles.primary} onClick={()=>active?.running ? pause() : active&&active.remaining>0 ? resume() : startRest(preset)}>{uiText(active?.running ? "Pause" : remaining===0 ? "Restart" : "Start")}</button><button onClick={()=>{if(active)reset();setPreset(90)}}>{uiText("Reset")}</button></div>
    <RestTimerSettings/>
  </section></main>;
}

export function PersistentStopwatch() {const {uiText}=useAppLanguage();
  const { timer, startStopwatch, lapStopwatch, pause, reset } = useToolTimer();
  const active = timer?.kind === "stopwatch" ? timer : null;
  const sec = active?.elapsed || 0;
  return <main className={toolStyles.page}>
    <Link href="/tools" className={toolStyles.back}><GymIcon name="back"/> {uiText("← All tools").replace(/^←\s*/,"")}</Link>
    <section className={toolStyles.card}>
    <h2>{uiText("Workout Stopwatch")}</h2><p className={toolStyles.subtitle}>{uiText("Track total workout time and record laps. It keeps running while you move around the site.")}</p>
    <div className={toolStyles.timer}>{Math.floor(sec/60).toString().padStart(2,"0")}:{Math.floor(sec%60).toString().padStart(2,"0")}</div>
    <div className={toolStyles.actions}><button className={toolStyles.primary} onClick={()=>active?.running ? pause() : startStopwatch()}>{uiText(active?.running ? "Pause" : "Start")}</button><button onClick={lapStopwatch}>{uiText("Lap")}</button><button onClick={reset}>{uiText("Reset")}</button></div>
    {active?.laps?.length ? <div className={toolStyles.laps}>{active.laps.map((v,i)=><div key={i}><span>Lap {i+1}</span><b>{Math.floor(v/60)}:{String(Math.floor(v%60)).padStart(2,"0")}</b></div>)}</div> : null}
  </section></main>;
}

export function PersistentIntervalTimer() {const {uiText}=useAppLanguage();
  const { timer, startInterval, pause, reset } = useToolTimer();
  const active = timer?.kind === "interval" ? timer : null;
  const [w,setW]=useState(40),[r,setR]=useState(20),[rounds,setRounds]=useState(8);
  const left = active ? active.remaining : w;
  return <main className={toolStyles.page}>
    <Link href="/tools" className={toolStyles.back}><GymIcon name="back"/> {uiText("← All tools").replace(/^←\s*/,"")}</Link>
    <section className={toolStyles.card}>
    <h2>{uiText("Interval Timer")}</h2><p className={toolStyles.subtitle}>{uiText("Set work, rest and rounds for circuits or conditioning. It keeps running while you move around the site.")}</p>
    <div className={toolStyles.formGrid}>
      <label className={toolStyles.field}><span>{uiText("Work")}</span><div className={toolStyles.inputWrap}><input type="number" min="1" value={w} onChange={e=>setW(Number(e.target.value))}/><em>{uiText("sec")}</em></div></label>
      <label className={toolStyles.field}><span>{uiText("Rest")}</span><div className={toolStyles.inputWrap}><input type="number" min="0" value={r} onChange={e=>setR(Number(e.target.value))}/><em>{uiText("sec")}</em></div></label>
      <label className={toolStyles.field}><span>{uiText("Rounds")}</span><div className={toolStyles.inputWrap}><input type="number" min="1" value={rounds} onChange={e=>setRounds(Number(e.target.value))}/></div></label>
    </div>
    <div className={toolStyles.intervalPhase}>{active ? (active.phase==="work" ? "WORK" : "REST") : "READY"}<strong>{String(Math.max(0,Math.ceil(left))).padStart(2,"0")}</strong><span>{uiText("Round")} {active ? Math.min(active.round, active.rounds) : 1} / {rounds}</span></div>
    <div className={toolStyles.actions}><button className={toolStyles.primary} onClick={()=>active?.running ? pause() : startInterval(w,r,rounds)}>{uiText(active?.running ? "Pause" : "Start")}</button><button onClick={reset}>{uiText("Reset")}</button></div>
  </section></main>;
}
