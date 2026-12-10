import type {StructuredWorkout,StructuredExerciseRow} from "./structuredNotes";
export type ExerciseBlock={kind:"superset"|"giant set"|"circuit";id:string;restSeconds:number};
export type SetType="normal"|"warm-up"|"drop"|"failure";
export type SetTarget={type:SetType;reps:string;load:string;rest:string;rpe?:string;rir?:string;tempo?:string};
export type PrescribedExercise={name:string;sets:string;reps:string;load:string;rest:string;notes:string;block?:ExerciseBlock;targets?:SetTarget[];alternatives?:string[]};
export const blockLabel=(b:ExerciseBlock)=>b.kind.charAt(0).toUpperCase()+b.kind.slice(1)+" "+b.id.slice(1);
export const emptyPrescription=():PrescribedExercise=>({name:"",sets:"",reps:"",load:"",rest:"",notes:""});
// Compatible with existing program-library strings; only explicit sets/targets are inferred.
import {canonicalExercise} from "./exerciseRegistry";
export {canonicalExercise};


// Timed actuals have always been stored as whole seconds in the existing reps field.
// The target suffix distinguishes them from rep counts, including older imported plans.
export const MAX_DURATION_SECONDS=86400;
export const isTimedTarget=(target?:string)=>/(?:sec|min)$/i.test((target||"").trim());
export const formatDuration=(seconds:string|number|undefined)=>{const n=Number(seconds);if(seconds===undefined||seconds===""||!Number.isFinite(n)||n<0)return "—";const m=Math.floor(n/60),s=Math.floor(n%60);return m?m+" min"+(s?" "+s+" sec":""):s+" sec";};
export function defaultTimedTarget(name:string){
 const key=canonicalExercise(name).toLowerCase();
 if(/^(treadmill (walk|run)|walking|incline walk|running|run intervals|cycling \(.*\)|air bike|assault bike|spin bike|bike intervals|bike sprint|elliptical|row(?:ing)? \(erg\)|ski erg|stair climb(?:er)?|stairmaster|upper body ergometer|swimming|swim|walking \(outdoor\))$/.test(key))return "20 min";
 if(/^(?:farmer.s (?:carry|walk)|carrying \(farmer.s walk\)|front rack carry|overhead carry|sandbag carry|suitcase carry|waiter walk|zercher carry)(?: \(.*\))?$/.test(key)||/^(?:wall sit|dead hang|.*\bhold|(?:(?:adductor|bear|copenhagen|front|side) )?plank(?: \((?:forearm|rkc|side|side, knees)\))?)$/.test(key))return "30 sec";
 return "";
}
export const isTimedCarry=(name:string)=>/carry|farmer.s walk|waiter walk/i.test(name);
export const defaultExercisePrescription=(name:string)=>{const target=defaultTimedTarget(name);return {...emptyPrescription(),name:canonicalExercise(name),sets:target?.endsWith("min")?"1":"3",reps:target||"10",rest:target?.endsWith("min")?"":"60 sec"};};
export const validActualCount=(reps:string|undefined,target?:string)=>/^\d+$/.test(reps||"")&&Number(reps)>0&&Number(reps)<=(isTimedTarget(target)?MAX_DURATION_SECONDS:3600);

export function readPrescription(line:string):PrescribedExercise{
 const original=String(line||"").trim();const ranged=original.match(/^(.*?)\s+([—–:])\s*(\d+)\s*[-–]\s*(\d+)\s*(?:sets?\s*)?[×x]\s*/i);const text=ranged&&Number(ranged[3])<=Number(ranged[4])?original.replace(ranged[0],ranged[1]+" "+ranged[2]+" "+ranged[3]+"×"):original,parts=text.split(" · "),head=parts[0]||"";
 const m=text.match(/^(.*?)\s*(?:·\s*|[—–:]\s*|\s+)(\d+)\s*(?:sets?\s*)?[×x]\s*(\d+(?:\s*[-–]\s*\d+)?)(?:\s*(reps?|sec(?:onds?)?|min(?:utes?)?))?/i);
 const result=emptyPrescription();result.name=canonicalExercise((m?m[1]:head).trim());result.sets=m?.[2]||"";result.reps=m?m[3]+(m[4]&&!/^rep/i.test(m[4])?" "+(/^sec/i.test(m[4])?"sec":"min"):""):"";
 if(m){const trailing=text.slice(m[0].length).trim().replace(/^·\s*/,"");for(const p of trailing.split(" · ").filter(Boolean)){if(/^load:/i.test(p))result.load=p.slice(5).trim();else if(/^rest:/i.test(p))result.rest=p.slice(5).trim();else if(/^Group: (superset|giant set|circuit) G[1-9][0-9]* \| [0-9]+s$/i.test(p)){const g=p.match(/^Group: (superset|giant set|circuit) (G[1-9][0-9]*) \| ([0-9]+)s$/i)!;result.block={kind:g[1].toLowerCase() as ExerciseBlock["kind"],id:g[2].toUpperCase(),restSeconds:Number(g[3])};}else if(p.startsWith("Uniform set target: ")){try{const a=JSON.parse(p.slice(20));if(!Array.isArray(a)||!/^\d+$/.test(result.sets)||Number(result.sets)<1||Number(result.sets)>30)throw Error("Invalid uniform set target");const t={type:a[0],reps:String(a[1]??""),load:String(a[2]??""),rest:String(a[3]??""),rpe:String(a[4]??""),rir:String(a[5]??""),tempo:String(a[6]??"")};result.targets=Array.from({length:Number(result.sets)},()=>({...t}));}catch{result.targets=[];}}else if(p.startsWith("Set targets: ")){try{const v=JSON.parse(p.slice(13));if(Array.isArray(v))result.targets=v.map((a:unknown)=>{if(!Array.isArray(a))throw Error("Invalid set");return {type:a[0],reps:String(a[1]??""),load:String(a[2]??""),rest:String(a[3]??""),rpe:String(a[4]??""),rir:String(a[5]??""),tempo:String(a[6]??"")};});}catch{result.targets=[];}}else if(p.startsWith("Alternatives: ")){try{const v=JSON.parse(p.slice(14));if(Array.isArray(v))result.alternatives=Array.from(new Set(v.filter((x:unknown):x is string=>typeof x==="string").map(canonicalExercise)));}catch{}}else if(/^@/.test(p))result.load=p.slice(1).trim();else result.notes=[result.notes,p].filter(Boolean).join(" · ");}}
 else{const timed=text.match(/^(.*?)\s*[—–:]\s*(\d+(?:\s*[-–]\s*\d+)?)\s*(min|sec)\b(.*)$/i);if(timed){result.name=canonicalExercise(timed[1]);result.sets="1";result.reps=timed[2]+" "+timed[3].toLowerCase();result.notes=timed[4].trim();}else if(parts.length===1)result.name=canonicalExercise(text);}
 if(ranged&&text!==original)result.notes=[result.notes,"Original set range: "+ranged[3]+"-"+ranged[4]+"; lower bound used for structured import."].filter(Boolean).join(" · ");
 return result;
}
export function importPrescription(line:string,guidance=""){const e=readPrescription(line);if(!validPrescription(e))return line;return writePrescription({...e,notes:[e.notes,guidance].filter(Boolean).join(" / ")});}
export function suggestedActual(r:StructuredExerciseRow):StructuredExerciseRow{
 const target=(r.targetReps||"").match(/^(\d+)(?:\s*[-–]\s*\d+)?(?:\s*(sec|min))?$/i);
 const load=(r.targetLoad||"").match(/^(\d+(?:\.\d+)?)\s*(kg|lbs?)?$/i);
 if(r.completed||r.skipped)return r;
 return {...r,reps:r.repsEdited?r.reps:r.reps|| (target&&(r.planned||r.prescribedName)?String(Number(target[1])*(target[2]?.toLowerCase()==="min"?60:1)):""),weight:r.weightEdited?r.weight:r.weight||load?.[1]||"",unit:r.unit||(load?.[2]?(load[2].toLowerCase()==="kg"?"kg":"lb"):isTimedTarget(r.targetReps)&&!r.weight&&!r.targetLoad&&!isTimedCarry(r.name)?"":"lb")};
}
export function defaultActualUnit(r:StructuredExerciseRow):StructuredExerciseRow{return r.unit||r.completed||r.skipped||isTimedTarget(r.targetReps)&&!r.weight&&!r.targetLoad&&!isTimedCarry(r.name)?r:{...r,unit:"lb"};}
export function validActual(r:StructuredExerciseRow){return Boolean(r.name.trim()&&validActualCount(r.reps,r.targetReps)&&(!r.weight||(/^\d+(?:\.\d+)?$/.test(r.weight)&&Number(r.weight)<=2000&&r.unit)));}
export function validTargetRange(value:string){const m=value.trim().match(/^(\d+)(?:\s*[-–]\s*(\d+))?(?:\s*(sec|min))?$/i);if(!m)return false;const limit=m[3]?.toLowerCase()==="sec"?MAX_DURATION_SECONDS:m[3]?.toLowerCase()==="min"?1440:3600;return Number(m[1])>=1&&Number(m[1])<=limit&&(!m[2]||Number(m[2])>=Number(m[1])&&Number(m[2])<=limit);}
export function validSetTarget(s:SetTarget){return ["normal","warm-up","drop","failure"].includes(s.type)&&validTargetRange(s.reps)&&s.reps.length<=24&&s.load.length<=40&&s.rest.length<=24&&![s.load,s.rest,s.rpe,s.rir,s.tempo].some(x=>/[\r\n·]/.test(x||""))&&(!s.rpe||(/^\d+(?:\.\d+)?$/.test(s.rpe)&&Number(s.rpe)>=1&&Number(s.rpe)<=10))&&(!s.rir||(/^\d+$/.test(s.rir)&&Number(s.rir)<=10))&&(!s.tempo||/^[0-9Xx-]{3,9}$/.test(s.tempo));}
export function validPrescription(e:PrescribedExercise){
 return Boolean((!e.targets||(e.targets.length===Number(e.sets)&&!e.block&&e.targets.every(validSetTarget)))&&e.name.trim()&&e.name.length<=150&&!/[\n\r·]/.test(e.name)&&/^\d+$/.test(e.sets)&&Number(e.sets)>=1&&Number(e.sets)<=30&&validTargetRange(e.reps));
}
export const writePrescription=(e:PrescribedExercise)=>[canonicalExercise(e.name),e.sets.trim()+" sets × "+e.reps.trim().replace(/\s*–\s*/g,"-")+(/(?:sec|min)$/i.test(e.reps.trim())?"":" reps"),e.load.trim()&&"Load: "+e.load.trim(),e.rest.trim()&&"Rest: "+e.rest.trim(),e.block&&"Group: "+e.block.kind+" "+e.block.id+" | "+e.block.restSeconds+"s",e.targets&&"Set targets: "+JSON.stringify(e.targets.map(s=>[s.type,s.reps,s.load,s.rest,s.rpe||"",s.rir||"",s.tempo||""])),e.alternatives?.some(x=>x.trim())&&"Alternatives: "+JSON.stringify(e.alternatives.map(x=>canonicalExercise(x)).filter(Boolean)),e.notes.trim()].filter(Boolean).join(" · ");
export function validatePrescriptionLines(lines:string[]){const entries=lines.map(readPrescription);if(lines.some(l=>l.length>1500)||!entries.length||entries.length>60||!entries.every(validPrescription)||entries.reduce((sum,e)=>sum+Number(e.sets),0)>250)return false;const groups=new Map<string,number[]>();entries.forEach((e,i)=>{if(e.block)groups.set(e.block.id,[...(groups.get(e.block.id)||[]),i]);});for(const indices of groups.values()){const first=entries[indices[0]],block=first.block!;if(!Number.isInteger(block.restSeconds)||block.restSeconds<0||block.restSeconds>3600||indices.length<(block.kind==="giant set"?3:2)||(block.kind==="superset"&&indices.length!==2)||indices.some((i,j)=>i!==indices[0]+j||entries[i].sets!==first.sets||entries[i].block?.kind!==block.kind||entries[i].block?.restSeconds!==block.restSeconds))return false;}return true;}
export function prescriptionDraft(title:string,lines:unknown[]):StructuredWorkout{
 const rows:StructuredExerciseRow[]=[];
 for(const raw of lines){const line=typeof raw==="string"?raw:raw&&typeof raw==="object"&&"name" in raw?String(raw.name):"";if(!line.trim())continue;
 const e=readPrescription(line),n=validPrescription(e)?Number(e.sets):1;
 // Old free-form lines become editable, blank actual sets, never invented results.
 for(let i=0;i<n&&rows.length<250;i++){const target=e.targets?.[i];rows.push({name:e.name||line,sets:"1",reps:"",weight:"",unit:"",completed:false,planned:true,prescribedName:e.name||line,targetReps:target?.reps??e.reps,targetLoad:target?.load??e.load,targetRest:target?.rest??e.rest,note:e.notes,setType:target?.type,targetRpe:target?.rpe,targetRir:target?.rir,targetTempo:target?.tempo,alternatives:e.alternatives,...(e.block?{block:e.block,blockRound:i+1}:{})});}
 }
 return {workoutName:title,rows};
}
export function actualSetRows(draft:StructuredWorkout){
 return (draft.rows||[]).filter(r=>r.completed&&!r.skipped&&r.name.trim()&&validActualCount(r.reps,r.targetReps)&&(r.weight===""||r.weight==null||/^\d+(?:\.\d+)?$/.test(r.weight)&&Number(r.weight)<=2000)).map(r=>({name:r.name.trim(),reps:isTimedTarget(r.targetReps)?null:Number(r.reps),duration_seconds:isTimedTarget(r.targetReps)?Number(r.reps):null,weight:r.weight===""||r.weight==null?null:Number(r.weight),unit:r.weight===""||r.weight==null?null:r.unit==="kg"?"kg":r.unit==="lb"?"lb":null,completed:true}));
}
export function actualLiftText(draft:StructuredWorkout){return actualSetRows(draft).filter(r=>r.weight!==null&&r.weight>0&&r.unit!==null&&r.reps!==null).map(r=>r.name+": "+r.weight+" "+r.unit+" x "+r.reps).join("\n");}

/** Human-readable rendering of canonical prescriptions; leave legacy text untouched. */
export function formatProgramPrescription(line:string){const e=readPrescription(line);if(!validPrescription(e)||!line.includes(" · "))return line;const targetSummary=(t:SetTarget,includeReps=true)=>[t.type==="normal"?"":t.type,includeReps?t.reps:"",t.load,t.rest&&"rest "+t.rest,t.rpe&&"RPE "+t.rpe,t.rir&&"RIR "+t.rir,t.tempo&&"tempo "+t.tempo].filter(Boolean).join(" · ");const identical=e.targets?.length&&e.targets.every(t=>targetSummary(t)===targetSummary(e.targets![0]));return [e.name+" — "+e.sets+" × "+e.reps,e.targets?.length?(identical?targetSummary(e.targets[0],e.targets[0].reps!==e.reps):e.targets.map((t,i)=>"Set "+(i+1)+": "+targetSummary(t)).join("; ")):[e.load,e.rest&&"rest "+e.rest].filter(Boolean).join(" · "),e.block&&blockLabel(e.block)+" · "+e.block.restSeconds+"s after round",e.alternatives?.length&&"Alternatives: "+e.alternatives.join(", "),e.notes].filter(Boolean).join(" · ");}
