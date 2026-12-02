import {supabase} from "./supabaseClient";
import type {SharedWorkout} from "./sharedWorkout";
export async function sharedRequest(body:Record<string,unknown>,auth=false){
 const headers:Record<string,string>={"Content-Type":"application/json"};
 if(auth){const {data:{session}}=await supabase.auth.getSession();if(!session?.user.email_confirmed_at)throw Error("Sign in to share workouts.");headers.Authorization="Bearer "+session.access_token;}
 const response=await fetch("/api/shared-workouts",{method:"POST",headers,body:JSON.stringify(body),cache:"no-store"});
 const result=await response.json();if(!response.ok)throw Error(result.error||"Sharing temporarily unavailable.");return result;
}
export async function loadSharedWorkout(token:string):Promise<SharedWorkout>{const result=await sharedRequest({action:"view",token});return {...result.snapshot,...(result.highlightKind==="image"||result.highlightKind==="video"?{highlightKind:result.highlightKind}:{})};}
export async function copyShareText(text:string){if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(text);return;}throw Error("Clipboard unavailable. Select and copy the link manually.");}
