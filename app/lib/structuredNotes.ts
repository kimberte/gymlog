import type {ExerciseBlock} from "./structuredCoaching";
// Keep this serializer standalone for the share and legacy notes paths.
const isTimedTarget=(target?:string)=>/(?:sec|min)$/i.test((target||"").trim());
const formatDuration=(raw:string)=>{const n=Number(raw);if(!Number.isFinite(n)||n<0)return raw+" sec";const m=Math.floor(n/60),s=Math.floor(n%60);return m?m+" min"+(s?" "+s+" sec":""):s+" sec";};
export type StructuredExerciseRow = {
  setType?:"normal"|"warm-up"|"drop"|"failure";
  targetRpe?:string;
  targetRir?:string;
  targetTempo?:string;
  actualRpe?:string;
  actualRir?:string;
  alternatives?:string[];
  block?:ExerciseBlock;
  blockRound?:number;
  name: string;
  unit?: "lb" | "kg" | "";
  targetReps?: string;
  targetLoad?: string;
  targetRest?: string;
  prescribedName?: string;
  planned?: boolean;
  skipped?: boolean;
  repsEdited?: boolean;
  weightEdited?: boolean;
  unitEdited?: boolean;
  sets?: string;
  reps?: string;
  weight?: string;
  // Deprecated fields (kept for backward compatibility)
  time?: string;
  note?: string;
  completed?: boolean;
};

export type StructuredWorkout = {
  workoutName: string;
  personalPlan?: string[];
  time?: string; // optional session time
  sessionNotes?: string; // optional session note
  rows: StructuredExerciseRow[];
};

const START = "✎ Structured workout";
const END = "✎ End structured";

/**
 * Hidden-but-readable data line for reliable parsing.
 * Example: [[structured:eyJ3b3Jrb3V0TmFtZSI6IlB1c2giLCJyb3dzIjpbXX0=]]
 */
const DATA_PREFIX = "[[structured:";
const DATA_SUFFIX = "]]";

function safeB64Encode(obj: any) {
  try {
    const jsonStr = JSON.stringify(obj);
    // btoa expects latin1; encode to base64 safely
    return btoa(unescape(encodeURIComponent(jsonStr)));
  } catch {
    return null;
  }
}

function safeB64Decode(b64: string) {
  try {
    const jsonStr = decodeURIComponent(escape(atob(b64)));
    return JSON.parse(jsonStr);
  } catch {
    return null;
  }
}

export function compileStructuredBlock(data: StructuredWorkout): string {
  const cleanName = String(data.workoutName || "").trim();
  const cleanTime = String(data.time || "").trim();
  const cleanSessionNotes = String(data.sessionNotes || "").trim();

  const rows = Array.isArray(data.rows) ? data.rows : [];
  const cleanedRows = rows
    .map((r) => ({
      name: String(r?.name ?? "").trim(),
      sets: String(r?.sets ?? "").trim(),
      reps: String(r?.reps ?? "").trim(),
      weight: String(r?.weight ?? "").trim(),
      time: String(r?.time ?? "").trim(),
      note: String((r?.note ?? (r as any)?.notes) ?? "").trim(),
      completed: Boolean((r as any)?.completed),
      unit: (r.unit==="kg"||r.unit==="lb"?r.unit:"") as StructuredExerciseRow["unit"],
      targetReps: r.targetReps, targetLoad: r.targetLoad, targetRest: r.targetRest, block:r.block, blockRound:r.blockRound,setType:r.setType,targetRpe:r.targetRpe,targetRir:r.targetRir,targetTempo:r.targetTempo,actualRpe:r.actualRpe,actualRir:r.actualRir,alternatives:r.alternatives,
      prescribedName:r.prescribedName, planned:Boolean(r.planned), skipped:Boolean(r.skipped), repsEdited:Boolean(r.repsEdited), weightEdited:Boolean(r.weightEdited), unitEdited:Boolean(r.unitEdited),
    }))
    .filter((r) => r.name || r.sets || r.reps || r.weight || r.time || r.note || r.completed);

  const payload: StructuredWorkout = {
    workoutName: cleanName,
    personalPlan: Array.isArray(data.personalPlan)?data.personalPlan:undefined,
    time: cleanTime || undefined,
    sessionNotes: cleanSessionNotes || undefined,
    rows: cleanedRows,
  };

  const encoded = safeB64Encode(payload);

  // Less-visible but readable block
  const lines: string[] = [];
  lines.push(START);

  // Header line: name + session time
  const headerBits: string[] = [];
  if (cleanName) headerBits.push(cleanName);
  if (cleanTime) headerBits.push(cleanTime);
  if (headerBits.length) lines.push(`• ${headerBits.join(" — ")}`);

  // Exercises
  if (cleanedRows.length) {
    cleanedRows.forEach((r) => {
      const sets = r.sets ? r.sets : "";
      const reps = r.reps ? r.reps : "";
      const weight = r.weight ? r.weight : "";
      const time = r.time ? r.time : "";
      const note = r.note ? r.note : "";

      const setsReps = isTimedTarget(r.targetReps)&&reps?`${sets||"1"}x${formatDuration(reps)}`:sets || reps ? `${sets || "?"}x${reps || "?"}` : "";
      const wt = weight ? ` @${weight}` : "";
      const t = time ? ` (${time})` : "";

      const mid = [setsReps].filter(Boolean).join(" ");
      const left = [r.name || "(exercise)", mid].filter(Boolean).join(" — ");
      const right = note ? ` — ${note}` : "";

      lines.push(`• ${left}${wt}${t}${right}`);
    });
  } else {
    lines.push("• (add exercises)");
  }

  if (cleanSessionNotes) lines.push(`• Note: ${cleanSessionNotes}`);

  if (encoded) lines.push(`${DATA_PREFIX}${encoded}${DATA_SUFFIX}`);
  lines.push(END);

  return lines.join("\n");
}

export function findStructuredBlock(
  notes: string
): { start: number; end: number; block: string } | null {
  const s = notes.indexOf(START);
  if (s === -1) return null;
  const e = notes.indexOf(END, s);
  if (e === -1) return null;
  const endIdx = e + END.length;
  const block = notes.slice(s, endIdx);
  return { start: s, end: endIdx, block };
}

export function upsertStructuredBlock(notes: string, compiledBlock: string): string {
  const safeNotes = String(notes || "");
  const found = findStructuredBlock(safeNotes);

  if (!found) {
    const trimmed = safeNotes.trimEnd();
    if (!trimmed) return compiledBlock;
    return `${trimmed}\n\n${compiledBlock}`;
  }

  return safeNotes.slice(0, found.start) + compiledBlock + safeNotes.slice(found.end);
}

export function removeStructuredBlock(notes: string): string {
  const safeNotes = String(notes || "");
  const found = findStructuredBlock(safeNotes);
  if (!found) return safeNotes;
  const before = safeNotes.slice(0, found.start).trimEnd();
  const after = safeNotes.slice(found.end).trimStart();
  if (!before) return after;
  if (!after) return before;
  return `${before}\n\n${after}`;
}

export function parseStructuredFromNotes(notes: string): StructuredWorkout | null {
  const safeNotes = String(notes || "");
  const found = findStructuredBlock(safeNotes);
  if (!found) return null;

  const lines = found.block.split("\n").map((l) => l.trim());

  // 1) Prefer hidden data line
  const dataLine = lines.find(
    (l) => l.startsWith(DATA_PREFIX) && l.endsWith(DATA_SUFFIX)
  );
  if (dataLine) {
    const b64 = dataLine.slice(
      DATA_PREFIX.length,
      dataLine.length - DATA_SUFFIX.length
    );
    const decoded = safeB64Decode(b64);
    if (decoded && typeof decoded === "object") {
      const rows = Array.isArray(decoded.rows) ? decoded.rows : [];
      return {
        workoutName: String(decoded.workoutName || ""),
        time: decoded.time ? String(decoded.time) : undefined,
        sessionNotes: decoded.sessionNotes ? String(decoded.sessionNotes) : undefined,
        personalPlan:Array.isArray(decoded.personalPlan)?decoded.personalPlan.filter((v:unknown)=>typeof v==="string"):undefined,
        rows: rows.map((r: any) => ({
          name: String(r?.name ?? ""),
          sets: r?.sets != null ? String(r.sets) : undefined,
          reps: r?.reps != null ? String(r.reps) : undefined,
          weight: r?.weight != null ? String(r.weight) : undefined,
          time: r?.time != null ? String(r.time) : undefined,
          note: (r?.note ?? r?.notes) != null ? String(r?.note ?? r?.notes) : undefined,
          completed: r?.completed != null ? Boolean(r.completed) : undefined,
          unit: r.unit==="kg"||r.unit==="lb"?r.unit:"",
          targetReps: r.targetReps, targetLoad: r.targetLoad, targetRest: r.targetRest, block:r.block, blockRound:r.blockRound,setType:r.setType,targetRpe:r.targetRpe,targetRir:r.targetRir,targetTempo:r.targetTempo,actualRpe:r.actualRpe,actualRir:r.actualRir,alternatives:r.alternatives,
      prescribedName:r.prescribedName, planned:Boolean(r.planned), skipped:Boolean(r.skipped), repsEdited:Boolean(r.repsEdited), weightEdited:Boolean(r.weightEdited), unitEdited:Boolean(r.unitEdited),
        })),
      };
    }
  }

  // 2) Fallback parse (best-effort)
  let workoutName = "";
  let time = "";
  let sessionNotes = "";
  const rows: StructuredExerciseRow[] = [];

  for (const line of lines) {
    if (!line || line === START || line === END) continue;

    if (line.startsWith("• Note:")) {
      sessionNotes = line.replace(/^•\s*Note:\s*/i, "").trim();
      continue;
    }

    // Header: "• Push Day — 60m"
    if (line.startsWith("•") && !line.includes("x") && !line.includes("@") && !line.includes("(") && !line.includes("—")) {
      // ignore (rare)
    }

    if (line.startsWith("•") && rows.length === 0 && !line.includes("x") && line.includes("—")) {
      const hdr = line.replace(/^•\s*/, "").trim();
      const parts = hdr.split("—").map((p) => p.trim()).filter(Boolean);
      workoutName = parts[0] || workoutName;
      if (parts[1]) time = parts[1] || time;
      continue;
    }

    if (!line.startsWith("•")) continue;
    const rest = line.replace(/^•\s*/, "").trim();
    if (!rest || rest === "(add exercises)") continue;

    // Pattern: "Bench Press — 3x8 @135lb (10m) — quick note"
    const parts = rest.split(" — ").map((p) => p.trim()).filter(Boolean);
    const left = parts[0] || "";
    const midMaybe = parts[1] || "";
    const rightNote = parts.length > 2 ? parts.slice(2).join(" — ") : "";

    let name = left;
    let sets = "";
    let reps = "";
    let weightVal = "";
    let timeVal = "";

    // If left contains "@weight" or "(time)" at end, peel them
    let namePart = left;

    const timeMatch = namePart.match(/\(([^)]+)\)\s*$/);
    if (timeMatch) {
      timeVal = timeMatch[1].trim();
      namePart = namePart.replace(/\(([^)]+)\)\s*$/, "").trim();
    }

    const wtMatch = namePart.match(/@([^\s]+)\s*$/);
    if (wtMatch) {
      weightVal = wtMatch[1].trim();
      namePart = namePart.replace(/@([^\s]+)\s*$/, "").trim();
    }

    name = namePart;

    // midMaybe like "3x8"
    if (midMaybe && /x/i.test(midMaybe)) {
      const sr = midMaybe.split(/x/i).map((p) => p.trim());
      sets = sr[0] || "";
      reps = sr[1] || "";
    } else if (midMaybe && /\d/.test(midMaybe) && midMaybe.includes("x")) {
      // already handled
    }

    rows.push({
      name,
      sets: sets || undefined,
      reps: reps || undefined,
      weight: weightVal || undefined,
      time: timeVal || undefined,
      note: rightNote || undefined,
    });
  }

  return {
    workoutName,
    time: time || undefined,
    sessionNotes: sessionNotes || undefined,
    rows,
  };
}
