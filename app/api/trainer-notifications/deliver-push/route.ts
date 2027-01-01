import {deliverChallengeNotices} from "../../../lib/challenge/deliver";
import {createClient} from "@supabase/supabase-js";
import {timingSafeEqual} from "node:crypto";
import {sendPush} from "../../../lib/coachingPush";
import {deliverWorkoutReminders} from "../../../lib/deliverWorkoutReminders";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export const maxDuration=60;
const shortText=(value:unknown,max:number)=>{const clean=String(value??"").replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g," ").replace(/\s+/g," ").trim();const chars=Array.from(clean);return chars.length>max?chars.slice(0,max-1).join("")+"…":clean;};
const links:Record<string,string>={message_received:"/trainers/messages",connection_requested:"/trainers/connections",connection_approved:"/trainers/live",workout_assigned:"/trainers/client",workout_updated:"/",workout_approved:"/trainers/live",workout_completed:"/trainers/live"};
// Native Vercel Cron GET and legacy authenticated worker POST deliberately use distinct secrets.
export function GET(request:Request){return deliver(request,process.env.CRON_SECRET);}
export function POST(request:Request){return deliver(request,process.env.COACH_NOTIFICATION_WORKER_SECRET);}
async function deliver(request:Request,secret:string|undefined){
 const provided=Buffer.from(request.headers.get("authorization")||"");
 const expected=Buffer.from("Bearer "+(secret||""));
 if(!secret||provided.length!==expected.length||!timingSafeEqual(provided,expected))return Response.json({error:"Unauthorized"},{status:401});
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.SUPABASE_SERVICE_ROLE_KEY;
 if(!url||!key||!process.env.VAPID_PRIVATE_KEY||!process.env.VAPID_PUBLIC_KEY)return Response.json({error:"Push not configured"},{status:503});
 const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
 const cutoff=new Date(Date.now()-3600000).toISOString(),now=new Date().toISOString(),stale=new Date(Date.now()-120000).toISOString();
 await db.from("coaching_delivery_queue").update({push_state:"expired"}).in("push_state",["pending","processing"]).lt("created_at",cutoff);
 const filter="push_state.eq.pending,and(push_state.eq.processing,push_lease.lt."+stale+")";
 const {data:rows,error}=await db.from("coaching_delivery_queue").select("*").gte("created_at",cutoff).or(filter).order("created_at").limit(10);
 if(error)return Response.json({error:"Queue unavailable"},{status:500});
 let sent=0,failed=0,skipped=0;
 for(const row of rows||[]){
  const {data:claim}=await db.from("coaching_delivery_queue").update({push_state:"processing",push_lease:now}).eq("id",row.id).or(filter).select("id").maybeSingle();
  if(!claim)continue;
  let state="pending";
  try{
   let messagePreview:{sender:string;body:string;trainerId:string;clientId:string;senderId:string}|null=null;
   if(row.event_type==="message_received"){
    const {data:message,error:messageError}=await db.from("coaching_messages").select("trainer_id,client_id,sender_id,recipient_id,body,read_at").eq("id",row.id).eq("recipient_id",row.recipient_id).maybeSingle();
    if(messageError)throw messageError;
    let eligible=Boolean(message&&!message.read_at);
    if(message&&eligible){
     const {data:connection,error:connectionError}=await db.from("trainer_clients").select("client_display_name").eq("trainer_id",message.trainer_id).eq("client_id",message.client_id).eq("status","accepted").limit(1).maybeSingle();
     if(connectionError)throw connectionError;
     const fromTrainer=message.sender_id===message.trainer_id&&message.recipient_id===message.client_id;
     const fromClient=message.sender_id===message.client_id&&message.recipient_id===message.trainer_id;
     eligible=Boolean(connection&&(fromTrainer||fromClient));
     if(connection&&eligible){
      let sender=fromTrainer?"Your coach":shortText(connection.client_display_name,70)||"Your client";
      if(fromTrainer){const {data:profile}=await db.from("trainer_profiles").select("display_name").eq("user_id",message.trainer_id).maybeSingle();sender=shortText(profile?.display_name,70)||sender;}
      messagePreview={sender,body:shortText(message.body,180),trainerId:message.trainer_id,clientId:message.client_id,senderId:message.sender_id};
     }
    }
    if(!eligible){await db.from("coaching_delivery_queue").update({push_state:"skipped",push_lease:null}).eq("id",row.id).eq("push_lease",now);skipped++;continue;}
   }
   const {data:prefs,error:prefError}=await db.from("trainer_notification_preferences").select("*").eq("user_id",row.recipient_id).maybeSingle();
   if(prefError)throw prefError;
   if(prefs?.push_enabled===false||prefs?.[row.event_type]===false){state="skipped";skipped++;}
   else{
    const {data:devices,error:deviceError}=await db.from("coaching_push_devices").select("endpoint,p256dh,auth").eq("user_id",row.recipient_id).lte("updated_at",row.created_at).limit(10);
    if(deviceError)throw deviceError;
    if(!devices?.length){state="skipped";skipped++;}
    else{
     const payload=messagePreview?{title:messagePreview.sender+" · Gym Log",body:prefs?.message_preview_enabled===true&&messagePreview.body?messagePreview.body:"New coaching message. Tap to read.",url:"/trainers/messages#conversation="+messagePreview.trainerId+":"+messagePreview.clientId,tag:"coaching-message-"+messagePreview.senderId+"-"+row.recipient_id}:{title:"Gym Log",body:shortText(row.title,240),url:links[row.event_type]||"/",tag:"coaching-"+row.id};
     const results=await Promise.all(devices.map(async device=>{
      try{const status=await sendPush(device,payload);if(status===404||status===410)await db.from("coaching_push_devices").delete().eq("endpoint",device.endpoint).eq("user_id",row.recipient_id);return status;}catch{return 503;}
     }));
     if(results.every(s=>s>=200&&s<300)){state="sent";sent++;}
     else if(results.some(s=>s>=200&&s<300)){state="partial";sent++;}
     else if(results.some(s=>s>=500||s===429||s===408)){failed++;}
     else{state="failed";failed++;}
    }
   }
  }catch{failed++;}
  await db.from("coaching_delivery_queue").update({push_state:state,push_lease:null}).eq("id",row.id).eq("push_lease",now);
 }
 const workoutReminders=await deliverWorkoutReminders(db).catch(()=>({sent:0,skipped:0,failed:1}));
 const challenge=await deliverChallengeNotices(db,"push").catch(()=>({sent:0,skipped:0,failed:1}));
 if(challenge.sent||challenge.skipped||challenge.failed)console.info("Daily Challenge push delivery",challenge);
 return Response.json({sent,skipped,failed,workoutReminders,challenge});
}
