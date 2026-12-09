import {supabase} from "./supabaseClient";
import type {AiProgram} from "./aiBuilder";
import {validatePrescriptionLines} from "./structuredCoaching";
export type PersonalProgram=AiProgram&{id:string;created_at:string};
export function cleanPersonalProgram(p:AiProgram):AiProgram{
 if(!p||typeof p.name!=="string"||!p.name.trim()||p.name.trim().length>100||!Number.isInteger(p.weeks)||p.weeks<1||p.weeks>12||!Array.isArray(p.sessions)||p.sessions.length<1||p.sessions.length>84)throw Error("Invalid saved program.");
 const seen=new Set<number>();const sessions=p.sessions.map(s=>{
 if(!s||!Number.isInteger(s.offset)||s.offset<0||s.offset>=p.weeks*7||seen.has(s.offset)||typeof s.title!=="string"||!s.title.trim()||s.title.length>100||!Array.isArray(s.exercises)||!s.exercises.length||s.exercises.length>10||s.exercises.some(x=>typeof x!=="string")||!validatePrescriptionLines(s.exercises))throw Error("Invalid workout in saved program.");
 seen.add(s.offset);return {offset:s.offset,title:s.title.trim(),exercises:[...s.exercises]};
 });
 if(new TextEncoder().encode(JSON.stringify(sessions)).length>60000)throw Error("Program exceeds storage limit.");
 return {name:p.name.trim(),weeks:p.weeks,sessions};
}
export async function savePersonalProgram(userId:string,p:AiProgram){
 const {data:auth,error:authError}=await supabase.auth.getUser();
 if(authError||auth.user?.id!==userId)throw Error("Account changed. Sign in again.");
 const clean=cleanPersonalProgram(p);const {data,error}=await supabase.from("personal_programs").insert(clean).select("id,name,weeks,sessions,created_at").single();
 if(error||!data)throw Error(error?.message?.includes("library is full")?"Your library is full (100 programs). Delete one before saving.":"Unable to save your program.");
 return data as PersonalProgram;
}
