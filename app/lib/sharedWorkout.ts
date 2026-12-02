import type {StructuredExerciseRow,StructuredWorkout} from "./structuredNotes";
import type {WorkoutEntry,WorkoutMap} from "./storage";
import {compileStructuredBlock,upsertStructuredBlock} from "./structuredNotes";
export type SharedWorkout={title:string;date:string;mode:"structured"|"plain";status:"completed"|"scheduled"|"logged";notes:string;rows:StructuredExerciseRow[];highlightKind?:"image"|"video"};
export const TOKEN_RE=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export const VIEW_KEY="gym-log-shared-view-v1",IMPORT_KEY="gym-log-shared-import-v1";
export function validDate(v:unknown):v is string{if(typeof v!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(v))return false;const d=new Date(v+"T00:00:00Z");return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===v;}
const str=(v:unknown,max=400)=>typeof v==="string"?v.slice(0,max):"";
function cleanRow(v:unknown,notes:boolean,weights:boolean):StructuredExerciseRow|null{
 if(!v||typeof v!=="object")return null;const r=v as Record<string,unknown>,name=str(r.name,200).trim();if(!name)return null;
 const row:StructuredExerciseRow={name};
 for(const k of ["sets","reps","time","targetReps","targetRest","targetRpe","targetRir","targetTempo","actualRpe","actualRir"] as const){const x=str(r[k]);if(x)row[k]=x;}
 if(weights){for(const k of ["weight","targetLoad"] as const){const x=str(r[k]);if(x)row[k]=x;}if(r.unit==="kg"||r.unit==="lb")row.unit=r.unit;}
 if(notes&&str(r.note,2000))row.note=str(r.note,2000);
 if(r.completed===true)row.completed=true;if(r.skipped===true)row.skipped=true;if(r.planned===true)row.planned=true;
 if(r.setType==="normal"||r.setType==="warm-up"||r.setType==="drop"||r.setType==="failure")row.setType=r.setType;
 if(Array.isArray(r.alternatives))row.alternatives=r.alternatives.filter(x=>typeof x==="string").slice(0,10).map(x=>str(x,200));
 if(r.block&&typeof r.block==="object"){const b=r.block as Record<string,unknown>;if((b.kind==="superset"||b.kind==="giant set"||b.kind==="circuit")&&typeof b.id==="string"&&/^G[1-9][0-9]{0,3}$/i.test(b.id)&&typeof b.restSeconds==="number"&&Number.isFinite(b.restSeconds)){row.block={kind:b.kind,id:b.id,restSeconds:Math.max(0,Math.min(3600,Math.round(b.restSeconds)))};if(typeof r.blockRound==="number"&&Number.isInteger(r.blockRound)&&r.blockRound>0&&r.blockRound<=250)row.blockRound=r.blockRound;}}
 return row;
}
export function makeSharedWorkout(v:unknown,includeNotes=true,includeWeights=true):SharedWorkout|null{
 if(!v||typeof v!=="object")return null;const x=v as Record<string,unknown>;
 if(!validDate(x.date)||(x.mode!=="plain"&&x.mode!=="structured")||(x.status!=="completed"&&x.status!=="scheduled"&&x.status!=="logged"))return null;
 const title=str(x.title,200).trim()||"Workout";
 const notes=includeNotes?str(x.notes,30000).trim():"";
 const rows=x.mode==="structured"&&Array.isArray(x.rows)?x.rows.slice(0,250).map(r=>cleanRow(r,includeNotes,includeWeights)).filter((r):r is StructuredExerciseRow=>!!r):[];
 if(!rows.length&&!notes&&title==="Workout")return null;
 return {title,date:x.date,mode:x.mode,status:x.status,notes,rows};
}
export function shareUrl(token:string){return window.location.origin+"/shared/workout#"+token;}
export function localToday(){const d=new Date();return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");}
export function copySharedWorkout(snapshot:SharedWorkout,date:string,existing:WorkoutMap,id:string,schedule:Pick<WorkoutEntry,"scheduledTime"|"reminderMinutes">={}):WorkoutMap{
 if(!validDate(date))throw Error("Choose a valid date.");
 const day=existing[date]||{entries:[]};if(day.entries.length>=3)throw Error("That date already has 3 workouts. Choose another date.");
 const now=new Date().toISOString();
 const rows=snapshot.rows.map(r=>{const {completed,skipped,actualRpe,actualRir,reps,weight,time,...target}=r;const timed=/\b(sec|min)$/i.test(r.targetReps||"");return {...target,targetReps:r.targetReps|| (reps?reps+(timed?" sec":""):"") ,targetLoad:r.targetLoad||(weight?[weight,r.unit].filter(Boolean).join(" "):""),reps:"",weight:"",time:undefined,completed:false,skipped:false,planned:!!(r.targetReps||reps||r.targetLoad||weight||r.targetRest),repsEdited:false,weightEdited:false,unitEdited:false};});
 const structured:StructuredWorkout={workoutName:snapshot.title,rows};
 const entry:WorkoutEntry={id,title:snapshot.title,mode:snapshot.mode,notes:snapshot.mode==="structured"?upsertStructuredBlock(snapshot.notes,compileStructuredBlock(structured)):snapshot.notes,...(snapshot.mode==="structured"?{structured}:{}),...schedule,completedAt:null,createdAt:now,updatedAt:now};
 return {...existing,[date]:{...day,entries:[...day.entries,entry]}};
}
export function snapshotText(s:SharedWorkout){return [s.title,s.date,...s.rows.map(r=>[r.name,r.sets?r.sets+" sets":"",r.reps?r.reps+" reps":"",r.weight?[r.weight,r.unit].filter(Boolean).join(" "):"",r.targetReps?"Target: "+r.targetReps:"",r.targetLoad||"",r.targetRest?"Rest: "+r.targetRest:"",r.note||""].filter(Boolean).join(" · ")),s.notes].filter(Boolean).join("\n");}
