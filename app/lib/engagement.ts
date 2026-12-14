"use client";
import {supabase} from "./supabaseClient";
import {torontoDate} from "./ownerPeriod";
type Stage="active"|"workout_saved"|"workout_completed"|"program_imported"|"ai_opened";
const sent=new Map<string,number>();
const completed=new Set<string>();
let lastAttempt=0;
export async function trackEngagement(stage:Stage){
 try{
 if(stage==="active"&&Date.now()-lastAttempt<30000)return;
 if(stage==="active")lastAttempt=Date.now();
 const {data}=await supabase.auth.getSession();const session=data.session;if(!session?.user.email_confirmed_at||!session.access_token)return;
 const key=session.user.id+":"+stage+":"+torontoDate();
 if(completed.has(key))return;
 if(completed.size>100){completed.clear();sent.clear();}
 if(Date.now()-(sent.get(key)||0)<300000)return;
 sent.set(key,Date.now());
 const r=await fetch("/api/engagement",{method:"POST",headers:{Authorization:"Bearer "+session.access_token,"Content-Type":"application/json"},body:JSON.stringify({stage}),keepalive:true});
 if(r.ok)completed.add(key);else sent.delete(key);
 }catch{/* measurement never interrupts training */}
}
