import {createClient} from "@supabase/supabase-js";
import {sendPush} from "./coachingPush";
export async function deliverWorkoutReminders(db:ReturnType<typeof createClient>){
 const {data:claimed,error}=await db.rpc("claim_due_workout_reminders",{p_limit:5});
 if(error)return {sent:0,skipped:0,failed:1};
 let sent=0,skipped=0,failed=0;
 for(const row of claimed||[]){
  try{
   const {data:calendar,error:readError}=await db.from("workout_reminder_calendars").select("items").eq("user_id",row.user_id).maybeSingle();
   if(readError)throw readError;
   const item=(Array.isArray(calendar?.items)?calendar.items:[]).find((i:{key:string;dueAt:string;startsAt:string})=>i.key===row.workout_key&&i.dueAt===row.item.dueAt&&i.startsAt===row.item.startsAt);
   if(!item){skipped++;continue;}
   if(item.trainerId){
    const {data:workout,error:trainerError}=await db.from("trainer_planned_workouts").select("id,date_key,completed_at,client_approved_at,client_removed_at").eq("client_id",row.user_id).eq("id",item.trainerId).maybeSingle();
    if(trainerError)throw trainerError;
    if(!workout||workout.date_key!==item.date||workout.completed_at||workout.client_removed_at||!workout.client_approved_at){skipped++;continue;}
   }
   const {data:devices,error:deviceError}=await db.from("coaching_push_devices").select("endpoint,p256dh,auth").eq("user_id",row.user_id).limit(10);
   if(deviceError)throw deviceError;if(!devices?.length){skipped++;continue;}
   const results=await Promise.all(devices.map(async device=>{
    try{const code=await sendPush(device,{title:"Workout reminder",body:item.title+" · "+item.time,url:"/?workoutDate="+encodeURIComponent(item.date),tag:"workout-"+row.workout_key+"-"+item.dueAt});if(code===404||code===410)await db.from("coaching_push_devices").delete().eq("user_id",row.user_id).eq("endpoint",device.endpoint);return code;}catch{return 503;}
   }));
   if(results.some(code=>code>=200&&code<300))sent++;else failed++;
  }catch{failed++;}
 }
 // Receipt rows are only needed for recent due times; never replay expired items.
 await db.from("workout_reminder_receipts").delete().lt("due_at",new Date(Date.now()-7*86400000).toISOString());
 return {sent,skipped,failed};
}
