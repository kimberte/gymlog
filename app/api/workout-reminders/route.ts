import {createClient} from "@supabase/supabase-js";
export const runtime="nodejs";
export const dynamic="force-dynamic";
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export async function POST(request:Request){
 const bearer=request.headers.get("authorization")||"",url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.SUPABASE_SERVICE_ROLE_KEY;
 if(!url||!key)return Response.json({error:"Reminders unavailable."},{status:503});
 if(!bearer.startsWith("Bearer "))return Response.json({error:"Sign in first."},{status:401});
 const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
 const {data:{user},error:authError}=await db.auth.getUser(bearer.slice(7));
 if(authError||!user?.email_confirmed_at)return Response.json({error:"Sign in with a verified account."},{status:401});
 let body;try{const raw=await request.text();if(raw.length>350000)return Response.json({error:"Schedule too large."},{status:413});body=JSON.parse(raw);}catch{return Response.json({error:"Invalid request."},{status:400});}
 const {action,deviceId,clientVersion}=body||{};if(typeof deviceId!=="string"||!uuid.test(deviceId)||!["status","enable","disable","sync"].includes(action))return Response.json({error:"Invalid reminder action."},{status:400});
 const table=db.from("workout_reminder_calendars");
 if(action==="status"){const {data,error}=await table.select("device_id").eq("user_id",user.id).maybeSingle();if(error)return Response.json({error:"Reminder service unavailable."},{status:503});return Response.json({active:data?.device_id===deviceId});}
 if(action==="disable"){const {error}=await table.delete().eq("user_id",user.id).eq("device_id",deviceId);return Response.json(error?{error:"Could not disable reminders."}:{active:false,message:"Workout reminders disabled."},{status:error?500:200});}
 if(!Number.isSafeInteger(clientVersion)||clientVersion<=0||clientVersion>Date.now()+300000||!Array.isArray(body.items)||body.items.length>1000)return Response.json({error:"Invalid workout schedule."},{status:400});
 const now=Date.now();const seen=new Set<string>();const items=[];
 for(const i of body.items){
  if(!i||typeof i.key!=="string"||i.key.length>120||seen.has(i.key)||typeof i.date!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(i.date)||typeof i.title!=="string"||i.title.length>100||typeof i.time!=="string"||i.time.length>12||typeof i.startsAt!=="string"||typeof i.dueAt!=="string"||(i.trainerId!==undefined&&(typeof i.trainerId!=="string"||!uuid.test(i.trainerId))))return Response.json({error:"Invalid scheduled workout."},{status:400});
  const start=Date.parse(i.startsAt),due=Date.parse(i.dueAt);if(!Number.isFinite(start)||!Number.isFinite(due)||![0,15,30,60,120].includes((start-due)/60000)||start>now+367*86400000)return Response.json({error:"Invalid reminder time."},{status:400});
  if(due<now-5*60000)continue;seen.add(i.key);items.push({key:i.key,date:i.date,title:i.title,time:i.time,startsAt:new Date(start).toISOString(),dueAt:new Date(due).toISOString(),...(i.trainerId?{trainerId:i.trainerId}:{})});
 }
 if(action==="enable"){
  const {count,error:deviceError}=await db.from("coaching_push_devices").select("endpoint",{count:"exact",head:true}).eq("user_id",user.id);
  if(deviceError||!count)return Response.json({error:"Enable push on a device in Notification settings first."},{status:409});
  const {error}=await table.upsert({user_id:user.id,device_id:deviceId,client_version:clientVersion,items,updated_at:new Date().toISOString()},{onConflict:"user_id"});
  return Response.json(error?{error:"Could not enable reminders."}:{active:true,message:"Workout reminders enabled."},{status:error?500:200});
 }
 const {data,error}=await table.update({items,client_version:clientVersion,updated_at:new Date().toISOString()}).eq("user_id",user.id).eq("device_id",deviceId).lt("client_version",clientVersion).select("user_id").maybeSingle();
 if(error)return Response.json({error:"Could not sync reminders."},{status:500});if(data)return Response.json({active:true});const {data:current,error:currentError}=await db.from("workout_reminder_calendars").select("device_id").eq("user_id",user.id).maybeSingle();return Response.json(currentError?{error:"Could not check reminder calendar."}:{active:current?.device_id===deviceId},{status:currentError?500:200});
}
