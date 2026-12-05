import type {StructuredExerciseRow} from "./structuredNotes";
import {writePrescription,canonicalExercise,isTimedTarget,type PrescribedExercise,type SetTarget} from "./structuredCoaching";
export const canEditPrescription=(r:StructuredExerciseRow)=>!r.completed&&!r.skipped&&!r.repsEdited&&!r.weightEdited&&!r.unitEdited&&!r.reps&&!r.weight&&!r.actualRpe&&!r.actualRir;
// A target edit is not a new set. Carry actuals forward only for the same
// exercise, set position (or group round), and tracking mode.
export function preservePersonalSetResults(previous:StructuredExerciseRow[], replacement:StructuredExerciseRow[]){
 const key=(r:StructuredExerciseRow)=>JSON.stringify([canonicalExercise(r.name).trim().toLowerCase(),r.block ? r.blockRound||1 : null]);
 const available=new Map<string,StructuredExerciseRow[]>();
 for(const row of previous){
  const k=key(row), queue=available.get(k)||[];
  queue.push(row);
  available.set(k,queue);
 }
 let discarded=0;
 const rows=replacement.map(row=>{
  const old=available.get(key(row))?.shift();
  if(!old||canEditPrescription(old))return row;
  if(isTimedTarget(old.targetReps)!==isTimedTarget(row.targetReps)){
   discarded++;
   return row;
  }
  const {reps,weight,unit,repsEdited,weightEdited,unitEdited,actualRpe,actualRir,completed,skipped}=old;
  return {...row,reps,weight,unit,repsEdited,weightEdited,unitEdited,actualRpe,actualRir,completed,skipped};
 });
 for(const queue of available.values())discarded+=queue.filter(r=>!canEditPrescription(r)).length;
 return {rows,discarded};
}
const asTarget=(r:StructuredExerciseRow):SetTarget=>({type:r.setType||"normal",reps:r.targetReps||"10",load:r.targetLoad||"",rest:r.targetRest||"",rpe:r.targetRpe,rir:r.targetRir,tempo:r.targetTempo});
// Preserve grouping, distinct set targets and exercise alternatives from the existing row model.
export function rowsToPersonalPlan(rows:StructuredExerciseRow[]):string[]{
 const groups=new Map<string,StructuredExerciseRow[]>();
 for(const r of rows){const key=(r.block?.id||"normal")+":"+r.name.trim().toLowerCase();const arr=groups.get(key)||[];arr.push(r);groups.set(key,arr);}
 return Array.from(groups.values()).map(setRows=>{const first=setRows[0],targets=setRows.map(asTarget),t=targets[0];const individual=!first.block&&targets.some(x=>x.type!=="normal"||x.rpe||x.rir||x.tempo||x.reps!==t.reps||x.load!==t.load||x.rest!==t.rest);const item:PrescribedExercise={name:canonicalExercise(first.name),sets:String(setRows.length),reps:t.reps,load:t.load,rest:t.rest,notes:first.note||"",alternatives:first.alternatives,block:first.block,...(individual?{targets}:{})};return writePrescription(item);});
}
export function reusePersonalRows(rows:StructuredExerciseRow[]):StructuredExerciseRow[]{
 return rows.map(r=>{const {completed,skipped,actualRpe,actualRir,repsEdited,weightEdited,unitEdited,...base}=r;const timed=isTimedTarget(r.targetReps);return {...base,planned:true,completed:false,skipped:false,reps:"",weight:"",targetReps:r.completed&&r.reps?(timed?r.reps+" sec":r.reps):r.targetReps,targetLoad:r.completed&&r.weight&&r.unit?r.weight+" "+r.unit:r.targetLoad};});
}
