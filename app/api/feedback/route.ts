import {liveAiSession,isLiveAiMode} from "../../lib/aiLiveBilling";
import {supportUuid} from "../../lib/supportDraft";
export const runtime="nodejs";export const dynamic="force-dynamic";
const json=(v:unknown,status=200)=>Response.json(v,{status,headers:{"Cache-Control":"private, no-store"}});
export async function GET(req:Request){try{
 const s=await liveAiSession(req,true);if(!s)return json({error:"Sign in with a verified email."},401);
 const id=new URL(req.url).searchParams.get("ticket");
 if(id&&!supportUuid(id))return json({error:"Invalid ticket."},400);
 let query=s.db.from("gl_support_tickets").select("id,category,message,mode,status,reply,replacement,reply_at,created_at").eq("user_id",s.user.id);
 if(id)query=query.eq("id",id);
 const r=await query.order("created_at",{ascending:false}).limit(id?1:50);if(r.error)throw r.error;
 return json({tickets:r.data||[]});
 }catch{return json({error:"Unable to load your support requests."},503)}}
export async function POST(req:Request){try{
 const s=await liveAiSession(req,true);if(!s||!s.user.email)return json({error:"Sign in with a verified email."},401);
 const reader=req.body?.getReader();if(!reader)return json({error:"Message required."},400);const chunks:Uint8Array[]=[];let size=0;for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>24000){await reader.cancel();return json({error:"Feedback is too long."},413)}chunks.push(value)}
 const body=JSON.parse(Buffer.concat(chunks).toString("utf8"));const category=typeof body?.category==="string"?body.category:"",message=typeof body?.message==="string"?body.message.trim():"";
 if(!["Issue","Feature suggestion","Trainer coaching","Billing","Other","AI Builder"].includes(category)||message.length<10||message.length>4000)return json({error:"Enter feedback between 10 and 4000 characters."},400);
 const id=body.id===undefined?crypto.randomUUID():body.id;if(!supportUuid(id))return json({error:"Invalid request."},400);
 const attach=category==="AI Builder"&&body.attachDiagnostics===true;
 const mode=attach&&isLiveAiMode(body.mode)?body.mode:null,request=attach&&supportUuid(body.requestId)?body.requestId:null;
 const diagnosticText=attach&&typeof body.diagnosticText==="string"?body.diagnosticText:"";
 if(new TextEncoder().encode(diagnosticText).length>7000)return json({error:"Diagnostic details too long. Shorten the text."},400);
 const diagnostics=attach?{reported_request_id:request,reported_details:diagnosticText,received_at:new Date().toISOString(),support_release:process.env.VERCEL_GIT_COMMIT_SHA||null,browser:(req.headers.get("user-agent")||"").slice(0,240)}:{};
 const {data,error}=await s.db.rpc("gl_submit_support",{p_user:s.user.id,p_id:id,p_category:category,p_message:message,p_request:request,p_mode:mode,p_diagnostics:diagnostics});
 if(error)throw error;if(!data?.ok)return json({error:data?.reason==="rate_limit"?"Too many submissions. Please try again later.":"Unable to submit this request."},data?.reason==="rate_limit"?429:400);
 return json({ok:true,id:data.id});
 }catch{return json({error:"Unable to submit feedback. Please email info@gymlogapp.com."},500)}}
