"use client";
import {supabase} from "./supabaseClient";
import {trackEngagement} from "./engagement";
export async function trackActivation(stage:"ai_opened"|"program_imported"|"workout_completed"){
 void trackEngagement(stage);
 try{const {data}=await supabase.auth.getSession();const token=data.session?.access_token;if(!token)return;await fetch("/api/activation",{method:"POST",headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},body:JSON.stringify({stage}),keepalive:true});}catch{/* measurement never interrupts workouts */}
}
