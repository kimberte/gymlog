"use client";
import {GymIcon} from "./GymIcon";
import {useAppLanguage} from "../lib/interfaceLanguage";
import { useEffect, useMemo, useRef, useState } from "react";
import { toDateKey } from "../lib/date";
import { getDayEntries, WorkoutEntry, WorkoutMap } from "../lib/storage";

function fromDateKey(key: string) {
  const [y, m, d] = key.split("-").map((n) => Number(n));
  return new Date(y, (m || 1) - 1, d || 1);
}

function startOfWeek(d: Date, weekStart: "sunday" | "monday") {
  const copy = new Date(d);
  copy.setHours(0, 0, 0, 0);
  const dow = copy.getDay(); // 0 Sun..6 Sat
  const offset = weekStart === "monday" ? (dow + 6) % 7 : dow;
  copy.setDate(copy.getDate() - offset);
  return copy;
}

function formatMonthYear(d: Date,locale: string) {
  return d.toLocaleDateString(locale, { month: "long", year: "numeric" });
}

function formatStackedDate(d: Date,locale: string) {
  return d.toLocaleDateString(locale, {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
}

function hasWorkoutContent(e: WorkoutEntry) {
  return Boolean(String(e?.title ?? "").trim() || String(e?.notes ?? "").trim());
}

function dotColor(entry: WorkoutEntry, dateKey: string, todayKey: string): string {
  if (entry.completedAt) return "#22c55e";
  if (todayKey && dateKey > todayKey) return "#9ca3af";
  return "#ff5721";
}

function markerType(e: WorkoutEntry): "full" | "half" | null {
  const hasTitle = Boolean(String(e?.title ?? "").trim());
  const hasNotes = Boolean(String(e?.notes ?? "").trim());
  if (hasTitle) return "full";
  if (!hasTitle && hasNotes) return "half";
  return null;
}

import {formatWorkoutTime} from "../lib/workoutSchedule";

function summarizeTitles(entries: WorkoutEntry[], notesLabel: string) {
  const active = entries.filter(hasWorkoutContent);
  const titles = active.map(e=>[String(e.title??"").trim()||notesLabel,formatWorkoutTime(e.scheduledTime)].filter(Boolean).join(" · "));
  const displayTitles = titles.length ? titles : active.length ? [notesLabel] : [];

  const first = displayTitles[0] ?? "";
  const extra = Math.max(0, active.length - 1);
  return { first, extra, activeCount: active.length, titles: displayTitles };
}

function getMediaFlags(workouts: WorkoutMap, dateKey: string) {
  const day: any = (workouts as any)?.[dateKey];

  // Legacy day image support
  const hasLegacyPhoto = Boolean(day?.image?.path);

  // Per-entry media support
  const entries = (day?.entries ?? []) as any[];
  const hasEntryPhoto = entries.some((e) => e?.media?.kind === "image" && e?.media?.path);
  const hasEntryVideo = entries.some((e) => e?.media?.kind === "video" && e?.media?.path);

  return {
    hasPhoto: hasLegacyPhoto || hasEntryPhoto,
    hasVideo: hasEntryVideo,
  };
}

function hasPb(workouts: WorkoutMap, dateKey: string) {
  return Boolean((workouts as any)?.[dateKey]?.pb);
}

type Props = {
  workouts: WorkoutMap;
  trainerPlans?: {id:string;date_key:string;title:string;completed_at:string|null}[];
  onSelectDate: (d: string) => void;
  stacked: boolean;
  weekStart: "sunday" | "monday";
  selectedDate?: string | null;
  onHoldDate?: (date: string) => void;
  multiSelect?: boolean;
  selectedDates?: string[];
};

export default function WorkoutCalendar({
  workouts,
  trainerPlans = [],
  onSelectDate,
  stacked,
  weekStart,
  selectedDate,
  onHoldDate,
  multiSelect = false,
  selectedDates = [],
}: Props) {
  const {language,locale,uiText}=useAppLanguage();
  // IMPORTANT:
  // Next.js can pre-render client components on the server. If we initialize dates
  // during that render, the serialized state can be "stale" (e.g., the day the HTML
  // was generated/cached). We correct both the cursor month and "today" after mount.
  const holdTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const heldRef = useRef(false);
  function cancelHold() { if (holdTimer.current) clearTimeout(holdTimer.current); holdTimer.current = null; }
  function holdProps(key: string) { return {
    onPointerDown: (e: React.PointerEvent) => { if (e.pointerType === "mouse" && e.button !== 0) return; cancelHold(); heldRef.current = false; holdTimer.current = setTimeout(() => { heldRef.current = true; onHoldDate?.(key); }, 550); },
    onPointerUp: cancelHold,
    onPointerLeave: cancelHold,
    onPointerCancel: cancelHold,
    onContextMenu: (e: React.MouseEvent) => { if (!onHoldDate) return; e.preventDefault(); cancelHold(); heldRef.current = true; onHoldDate(key); },
  }; }
  function selectUnlessHeld(key: string) { if (heldRef.current) { heldRef.current = false; return; } onSelectDate(key); }
  const [cursor, setCursor] = useState(() => new Date());
  const [todayKey, setTodayKey] = useState<string>("");

  useEffect(() => {
    const t = new Date();
    setTodayKey(toDateKey(t));
    setCursor(new Date(t.getFullYear(), t.getMonth(), 1));
  }, []);

  // Forces a re-render at midnight so "today" stays accurate.
  const [, forceTodayRerender] = useState(0);
  useEffect(() => {
    let timeout: ReturnType<typeof setTimeout> | null = null;
    let interval: ReturnType<typeof setInterval> | null = null;

    const bump = () => {
      const t = new Date();
      setTodayKey(toDateKey(t));
      forceTodayRerender((x) => x + 1);
    };

    const schedule = () => {
      const now = new Date();
      const next = new Date(now);
      next.setHours(24, 0, 5, 0);
      const ms = Math.max(1000, next.getTime() - now.getTime());

      timeout = setTimeout(() => {
        bump();
        schedule();
      }, ms);
    };

    schedule();

    // If the tab was asleep / backgrounded, force "today" to refresh on return.
    const onFocus = () => bump();
    const onVis = () => {
      if (document.visibilityState === "visible") bump();
    };

    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVis);

    // Lightweight safety net: check occasionally while open.
    interval = setInterval(() => bump(), 60_000);

    return () => {
      if (timeout) clearTimeout(timeout);
      if (interval) clearInterval(interval);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, []);

  const [stackedScope, setStackedScope] = useState<"week" | "month">("week");

  const labels = useMemo(() => {
    if(language==="es")return weekStart==="monday"?["Lu","Ma","Mi","Ju","Vi","Sá","Do"]:["Do","Lu","Ma","Mi","Ju","Vi","Sá"];
    return weekStart === "monday"
      ? ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"]
      : ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
  }, [weekStart,language]);

  const monthDays = useMemo(() => {
    const start = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
    const end = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0);

    const days: Date[] = [];
    for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
      days.push(new Date(d));
    }
    return days;
  }, [cursor]);

  const stackedAnchor = useMemo(() => {
    if (selectedDate) {
      const d = fromDateKey(selectedDate);
      if (d.getFullYear() === cursor.getFullYear() && d.getMonth() === cursor.getMonth()) return d;
    }

    // Prefer "today" within the current cursor month if possible.
    const t = new Date();
    if (t.getFullYear() === cursor.getFullYear() && t.getMonth() === cursor.getMonth()) return t;

    return new Date(cursor.getFullYear(), cursor.getMonth(), 1);
  }, [selectedDate, cursor]);

  const weekStartDate = useMemo(() => startOfWeek(stackedAnchor, weekStart), [stackedAnchor, weekStart]);
  const weekEndDate = useMemo(() => {
    const e = new Date(weekStartDate);
    e.setDate(e.getDate() + 6);
    e.setHours(23, 59, 59, 999);
    return e;
  }, [weekStartDate]);

  const stackedDays = useMemo(() => {
    if (stackedScope === "month") return monthDays;
    return monthDays.filter((d) => d >= weekStartDate && d <= weekEndDate);
  }, [monthDays, stackedScope, weekStartDate, weekEndDate]);

  function toggleStackedScope() {
    setStackedScope((s) => (s === "week" ? "month" : "week"));
  }

  const gridCells = useMemo(() => {
    const first = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
    const firstDow = first.getDay();
    const offset = weekStart === "monday" ? (firstDow + 6) % 7 : firstDow;

    const blanks = Array.from({ length: offset }, () => null as Date | null);

    const total = blanks.length + monthDays.length;
    const tail = (7 - (total % 7)) % 7;
    const trailing = Array.from({ length: tail }, () => null as Date | null);

    return [...blanks, ...monthDays, ...trailing];
  }, [cursor, monthDays, weekStart]);

  const monthWorkoutCount = useMemo(() => {
    let count = 0;
    for (const d of monthDays) {
      const key = toDateKey(d);
      const entries = getDayEntries(workouts, key);
      count += entries.filter(hasWorkoutContent).length + trainerPlans.filter(p=>p.date_key===key).length;
    }
    return count;
  }, [monthDays, workouts, trainerPlans]);

  const monthWorkoutLabel = monthWorkoutCount === 1 ? uiText("1 workout this month") : `${monthWorkoutCount} ${uiText("workouts this month")}`;

  const now = new Date();
  const isCurrentMonth = cursor.getFullYear() === now.getFullYear() && cursor.getMonth() === now.getMonth();

  function jumpToToday() {
    const t = new Date();
    setCursor(new Date(t.getFullYear(), t.getMonth(), 1));
  }

  return (
    <div className="calendar" lang={language}>
      <header>
        <button
          onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() - 1, 1))}
          aria-label={uiText("Previous month")}
        >
          <GymIcon name="left"/>
        </button>

        <div className="month-title">
          <h2>{formatMonthYear(cursor,locale)}</h2>
          {monthWorkoutCount > 0 && <div className="month-subtitle">{monthWorkoutLabel}</div>}
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          {!isCurrentMonth && (
            <button onClick={jumpToToday} aria-label={uiText("Jump to current month")} title={uiText("Jump to current month")}>
              {uiText("Today")}
            </button>
          )}

          <button
            onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1))}
            aria-label={uiText("Next month")}
          >
            <GymIcon name="right"/>
          </button>
        </div>
      </header>

      {!stacked && (
        <>
          <div className="dow">
            {labels.map((l) => (
              <div key={l} className="dow-cell">
                {l}
              </div>
            ))}
          </div>

          <div className="grid">
            {gridCells.map((d, idx) => {
              if (!d) return <div key={`blank-${idx}`} className="cell blank" />;

              const key = toDateKey(d);
              const entries = getDayEntries(workouts, key).slice(0, 3);
              const assigned=trainerPlans.filter(p=>p.date_key===key);
              const markers = [...entries, ...assigned.map(p=>({title:p.title,notes:"",completedAt:p.completed_at||undefined} as WorkoutEntry))].slice(0,3).map((entry) => ({ entry, type: markerType(entry) })).filter((marker) => marker.type !== null);

              const { first, extra, activeCount } = summarizeTitles(entries,uiText("Notes"));
              const isSelected = multiSelect ? selectedDates.includes(key) : Boolean(selectedDate && key === selectedDate);

              const { hasPhoto, hasVideo } = getMediaFlags(workouts, key);
              const pb = hasPb(workouts, key);
              const isTodayCell = Boolean(todayKey && key === todayKey);

              return (
                <div
                  key={key}
                  {...holdProps(key)}
                  className={`cell ${isTodayCell ? "today" : ""} ${isSelected ? "selected" : ""}`}
                  onClick={() => selectUnlessHeld(key)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onSelectDate(key); }
                  }}
                  style={{ position: "relative" }}
                >
                  {/* ✅ bottom-right media badge(s) */}
                  {(hasPhoto || hasVideo) && (
                    <div
                      aria-hidden="true"
                      style={{
                        position: "absolute",
                        bottom: 8,
                        right: 8,
                        display: "inline-flex",
                        gap: 6,
                        alignItems: "center",
                        justifyContent: "center",
                        pointerEvents: "none",
                      }}
                    >
                      {hasPhoto && (
                        <span
                          title={uiText("Photo attached")}
                          style={{
                            width: 20,
                            height: 20,
                            borderRadius: 999,
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            fontSize: 12,
                            background: "rgba(0,0,0,0.28)",
                            border: "1px solid rgba(255,255,255,0.14)",
                            color: "rgba(255,255,255,0.92)",
                          }}
                        >
                          📷
                        </span>
                      )}
                      {hasVideo && (
                        <span
                          title={uiText("Video attached")}
                          style={{
                            width: 20,
                            height: 20,
                            borderRadius: 999,
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            fontSize: 12,
                            background: "rgba(0,0,0,0.28)",
                            border: "1px solid rgba(255,255,255,0.14)",
                            color: "rgba(255,255,255,0.92)",
                          }}
                        >
                          🎥
                        </span>
                      )}
                    </div>
                  )}

                  {markers.length > 0 && (
                    <div className="workout-dots" aria-hidden="true">
                      {markers.slice(0, 3).map((m, i) =>
                        m.type === "half" ? <span key={i} className="workout-half-dot" style={{ background: `linear-gradient(90deg, ${dotColor(m.entry, key, todayKey)} 50%, transparent 50%)`, borderColor: dotColor(m.entry, key, todayKey) }} /> : <span key={i} className="workout-dot" style={{ background: dotColor(m.entry, key, todayKey) }} />
                      )}
                    </div>
                  )}

                  <div className="cell-date" style={{ display: "flex", gap: 6, alignItems: "center" }}>
                    <span>{d.getDate()}</span>
                    {pb && (
                      <span
                        style={{
                          fontSize: 10,
                          padding: "2px 6px",
                          borderRadius: 999,
                          border: "1px solid rgba(255,255,255,0.16)",
                          background: "rgba(0,0,0,0.20)",
                          lineHeight: 1.2,
                        }}
                      >
                        PB
                      </span>
                    )}
                  </div>

                  {activeCount > 0 && (
                    <>
                      <div className="cell-title">{first}</div>
                      {extra > 0 && <div className="cell-more">+{extra}</div>}
                    </>
                  )}
                </div>
              );
            })}
          </div>
        </>
      )}

      {stacked && (
        <div className="stacked-wrap">
          <div className="stacked-scope-toggle">
            <button type="button" className="stacked-toggle-btn" onClick={toggleStackedScope}>
              {uiText(stackedScope === "week" ? "View full month" : "View current week")}
            </button>
          </div>

          <div className="stacked-list">
            {stackedDays.map((d) => {
              const key = toDateKey(d);
              const entries = getDayEntries(workouts, key).slice(0, 3);
              const markers = entries.map((entry) => ({ entry, type: markerType(entry) })).filter((marker) => marker.type !== null);

              const titles = summarizeTitles(entries,uiText("Notes")).titles;

              const displayTitles = titles.length
                ? titles
                : entries.some((e) => Boolean(String(e.notes ?? "").trim()))
                  ? [uiText("Notes")]
                  : [];
              const titleLines = displayTitles.length ? displayTitles : ["—"];

              const isSelected = multiSelect ? selectedDates.includes(key) : Boolean(selectedDate && key === selectedDate);
              const { hasPhoto, hasVideo } = getMediaFlags(workouts, key);
              const pb = hasPb(workouts, key);
              const isTodayRow = Boolean(todayKey && key === todayKey);

              return (
                <div
                  key={key}
                  {...holdProps(key)}
                  className={`stacked-row ${isTodayRow ? "today" : ""} ${isSelected ? "selected" : ""}`}
                  onClick={() => selectUnlessHeld(key)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onSelectDate(key); }
                  }}
                >
                  {/* ✅ DATE FIRST, icons AFTER */}
                  <div className="stacked-date">
                    <span style={{ marginRight: 10 }}>{formatStackedDate(d,locale)}</span>

                    {markers.length > 0 && (
                      <span className="workout-dots-inline" aria-hidden="true">
                        {markers.slice(0, 3).map((m, i) =>
                          m.type === "half" ? <span key={i} className="workout-half-dot" style={{ background: `linear-gradient(90deg, ${dotColor(m.entry, key, todayKey)} 50%, transparent 50%)`, borderColor: dotColor(m.entry, key, todayKey) }} /> : <span key={i} className="workout-dot" style={{ background: dotColor(m.entry, key, todayKey) }} />
                        )}
                      </span>
                    )}

                    {(hasPhoto || hasVideo) && (
                      <span style={{ display: "inline-flex", gap: 6, marginLeft: 8, alignItems: "center" }}>
                        {hasPhoto && (
                          <span
                            title={uiText("Photo attached")}
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              justifyContent: "center",
                              width: 18,
                              height: 18,
                              borderRadius: 999,
                              fontSize: 12,
                              background: "rgba(0,0,0,0.28)",
                              border: "1px solid rgba(255,255,255,0.14)",
                              color: "rgba(255,255,255,0.92)",
                              flex: "0 0 auto",
                            }}
                          >
                            📷
                          </span>
                        )}
                        {hasVideo && (
                          <span
                            title={uiText("Video attached")}
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              justifyContent: "center",
                              width: 18,
                              height: 18,
                              borderRadius: 999,
                              fontSize: 12,
                              background: "rgba(0,0,0,0.28)",
                              border: "1px solid rgba(255,255,255,0.14)",
                              color: "rgba(255,255,255,0.92)",
                              flex: "0 0 auto",
                            }}
                          >
                            🎥
                          </span>
                        )}
                      </span>
                    )}

                    {pb && (
                      <span
                        style={{
                          fontSize: 10,
                          padding: "2px 6px",
                          borderRadius: 999,
                          border: "1px solid rgba(255,255,255,0.16)",
                          background: "rgba(0,0,0,0.20)",
                          lineHeight: 1.2,
                          marginLeft: 8,
                        }}
                      >
                        PB
                      </span>
                    )}
                  </div>

                  <div className="stacked-title">
                    {titleLines.slice(0, 3).map((t, idx) => (
                      <div key={idx} className={idx === 0 ? "stacked-title-main" : "stacked-title-sub"}>
                        {t}
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
