import {NextResponse} from "next/server";
import {engagementDb,torontoDay} from "../../lib/engagementSession";
export const dynamic="force-dynamic";export const runtime="nodejs";
const empty=(status:number)=>new NextResponse(null,{status,headers:{"Cache-Control":"no-store"}});
const stages=new Set(["active","workout_saved","workout_completed","program_imported","ai_opened"]);
export async function POST(req:Request){
 // Preview must not write into shared production data.
 if(process.env.VERCEL_ENV!=="production"||process.env.GYMLOG_ENGAGEMENT_TRACKING_ENABLED!=="true")return empty(204);
 try{
 const db=engagementDb(),token=req.headers.get("authorization");
 if(!db||!token?.startsWith("Bearer "))return empty(401);
 const {data,error}=await db.auth.getUser(token.slice(7));
 if(error||!data.user?.email_confirmed_at||data.user.is_anonymous)return empty(401);
 const user=data.user;
 const access=await db.from("gl_ai_access").select("admin,blocked").eq("user_id",user.id).maybeSingle();
 if(access.error)return empty(503);
 if(access.data?.admin||access.data?.blocked)return empty(204);
 const reader=req.body?.getReader();if(!reader)return empty(400);
 const chunks:Uint8Array[]=[];let size=0;
 for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>128){await reader.cancel();return empty(413);}chunks.push(value);}
 const {stage}=JSON.parse(Buffer.concat(chunks).toString("utf8"));
 if(!stages.has(stage))return empty(400);
 const now=new Date(),day=torontoDay(now);
 // One row per account/stage/day; client never supplies identity, date or content.
 const r=await db.from("gl_engagement_daily").upsert({user_id:user.id,day,stage},{onConflict:"user_id,day,stage",ignoreDuplicates:true});
 return empty(r.error?503:204);
 }catch{return empty(503)}
}
