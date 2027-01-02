import type {StructuredExerciseRow as Row} from "./structuredNotes";

export const resolved=(row:Row)=>Boolean(row.completed||row.skipped);
export function clock(seconds:number){
 return Math.floor(seconds/60)+":"+String(seconds%60).padStart(2,"0");
}
export function restSeconds(value?:string){
 const match=value?.trim().match(/^(\d+(?:\.\d+)?)\s*(s|sec|seconds?|m|min|minutes?)?$/i);
 if(!match)return 0;
 return Math.min(3600,Math.round(Number(match[1])*(match[2]?.toLowerCase().startsWith("m")?60:1)));
}
type Group={key:string;indices:number[]};
export function nextOpen(groups:Group[],rows:Row[],after=-1){
 for(let step=1;step<=groups.length;step++){
   const group=groups[(after+step)%groups.length];
   if(group.indices.some(i=>!resolved(rows[i])))return group.key;
 }
 return "";
}
export function replaceRemaining(rows:Row[],indices:number[],name:string,coached:boolean){
 const selected=new Set(indices);
 return rows.map((r,i)=>{
   if(!selected.has(i)||resolved(r))return r;
   if(coached&&![r.prescribedName,...(r.alternatives||[])].includes(name))return r;
   // A different movement should not inherit old working weights or recorded effort.
   return {...r,name,prescribedName:r.prescribedName||r.name,
     targetLoad:coached?r.targetLoad:"",note:coached?r.note:"",
     weight:"",weightEdited:coached||undefined,actualRpe:"",actualRir:""};
 });
}
