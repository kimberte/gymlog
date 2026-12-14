"use client";
import {supabase} from "./supabaseClient";
type Stage="active"|"workout_saved"|"workout_completed"|"program_imported"|"ai_opened";
const sent=new Map<string,number>();
export async function trackEngagement(stage:Stage){
 try{
 const {data}=await supabase.auth.getSession();const session=data.session;if(!session?.user.email_confirmed_at||!session.access_token)return;
 const key=session.user.id+":"+stage;
 if(Date.now()-(sent.get(key)||0)<300000)return;
 sent.set(key,Date.now());
 const r=await fetch("/api/engagement",{method:"POST",headers:{Authorization:"Bearer "+session.access_token,"Content-Type":"application/json"},body:JSON.stringify({stage}),keepalive:true});
 if(!r.ok)sent.delete(key);
 }catch{/* measurement never interrupts training */}
}
