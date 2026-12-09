import {supabase} from "./supabaseClient";
import type {AiProgram} from "./aiBuilder";
import {cleanPersonalProgram} from "./personalProgramValidation";
export {cleanPersonalProgram} from "./personalProgramValidation";
export type PersonalProgram=AiProgram&{id:string;created_at:string};
export async function savePersonalProgram(userId:string,p:AiProgram){
 const {data:auth,error:authError}=await supabase.auth.getUser();
 if(authError||auth.user?.id!==userId)throw Error("Account changed. Sign in again.");
 const clean=cleanPersonalProgram(p);const {data,error}=await supabase.from("personal_programs").insert(clean).select("id,name,weeks,sessions,created_at").single();
 if(error||!data)throw Error(error?.message?.includes("library is full")?"Your library is full (100 programs). Delete one before saving.":"Unable to save your program.");
 return data as PersonalProgram;
}
