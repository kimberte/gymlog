import {ownerSession} from "../../../lib/ownerSession";
import {ownerRangeBounds,rangeFromUrl} from "../../../lib/ownerPeriod";
import {supportUuid} from "../../../lib/supportDraft";
import {cleanPersonalProgram} from "../../../lib/personalProgramValidation";
import type {AiProgram} from "../../../lib/aiBuilder";
export const runtime="nodejs";export const dynamic="force-dynamic";export const maxDuration=45;
const json=(v:unknown,status=200)=>Response.json(v,{status,headers:{"Cache-Control":"private, no-store"}});
type Session=NonNullable<Awaited<ReturnType<typeof ownerSession>>>;
// Keep the legacy first-reply notification key for retries; each appended response gets its own stable key.
const followUpSeparator="\n\n---\nFollow-up (";
function replyKey(t:{id:string;reply_at:string|null;reply?:string|null}){
 return "gl-support-reply-"+t.id+(t.reply?.includes(followUpSeparator)&&t.reply_at?"-"+new Date(t.reply_at).toISOString():"");
}
async function notifyReply(s:Session,t:{id:string;user_id:string;reply_at:string|null;reply?:string|null;reply_email_status:string}){
 const {data,error}=await s.db.auth.admin.getUserById(t.user_id);
 const from=process.env.RESEND_FROM_EMAIL,key=process.env.RESEND_API_KEY;
 if(error||!data.user?.email_confirmed_at||!data.user.email||!from||!key)throw Error("Reply saved; email configuration or recipient unavailable.");
 const closed=await s.db.from("gl_account_closures").select("user_id").eq("user_id",t.user_id).maybeSingle();if(closed.error||closed.data)throw Error("Account closure in progress.");
 const result=await fetch("https://api.resend.com/emails",{method:"POST",headers:{Authorization:"Bearer "+key,"Content-Type":"application/json","Idempotency-Key":replyKey(t)},body:JSON.stringify({from,to:[data.user.email],reply_to:"info@gymlogapp.com",subject:"Gym Log support: reply to your request",text:"Gym Log Support has responded to your request. Sign in to view the reply and any replacement program:\nhttps://www.gymlogapp.com/help?ticket="+t.id}),signal:AbortSignal.timeout(10000)});
 if(!result.ok)throw Error("Email not confirmed.");
}
export async function GET(req:Request){try{
 const s=await ownerSession(req);if(!s?.access.admin||s.environment!=="production")return json({error:"Owner access required."},403);
 const url=new URL(req.url),id=url.searchParams.get("id");
 if(id){
 if(!supportUuid(id))return json({error:"Invalid ticket."},400);
 const t=await s.db.from("gl_support_tickets").select("*").eq("id",id).maybeSingle();if(t.error)throw t.error;if(!t.data)return json({error:"Ticket not found."},404);
 const [a,ledger,notice]=await Promise.all([s.db.auth.admin.getUserById(t.data.user_id),t.data.request_id?s.db.from("gl_ai_requests").select("id,mode,status,credit_source,credits,created_at,finished_at,input_tokens,output_tokens,estimated_microusd,paid_period_start,support_recredited_at,support_recredited_ticket").eq("id",t.data.request_id).eq("user_id",t.data.user_id).maybeSingle():Promise.resolve(null),s.db.from("gym_log_owner_alerts").select("state").eq("event_key","feedback:"+t.data.user_id+":"+id).maybeSingle()]);
 if(ledger?.error||notice.error)throw Error("Diagnostics unavailable");
 const user=a.data.user;return json({ticket:t.data,email:user?.email||null,username:typeof user?.user_metadata?.full_name==="string"?user.user_metadata.full_name.slice(0,120):typeof user?.user_metadata?.name==="string"?user.user_metadata.name.slice(0,120):null,ledger:ledger?.data||null,notification:notice.data?.state||"not recorded"});
 }
 const page=Math.min(1000,Math.max(0,Number.parseInt(url.searchParams.get("page")||"0",10)||0));
 let ticketsQuery=s.db.from("gl_support_tickets").select("id,user_id,category,mode,status,created_at,reply_email_status,message",{count:"exact"});
 let legacyQuery=s.db.from("gym_log_owner_alerts").select("id,subject,body,created_at,state").eq("kind","feedback").not("body","like","New support ticket%");
 const range=rangeFromUrl(url);if(!range)return json({error:"Invalid reporting dates."},400);
 const {from,until}=ownerRangeBounds(range),scope=url.searchParams.get("scope")||"period",status=url.searchParams.get("status")||"all";
 if(!["period","queue"].includes(scope)||!["all","open","in_review","resolved"].includes(status))return json({error:"Invalid support filter."},400);
 if(scope==="queue")ticketsQuery=ticketsQuery.in("status",["open","in_review"]);else ticketsQuery=ticketsQuery.gte("created_at",from).lt("created_at",until);
 if(status!=="all")ticketsQuery=ticketsQuery.eq("status",status);
 legacyQuery=legacyQuery.gte("created_at",from).lt("created_at",until);
 const [tickets,legacy]=await Promise.all([ticketsQuery.order("created_at",{ascending:false}).range(page*50,page*50+49),legacyQuery.order("created_at",{ascending:false}).limit(50)]);
 if(tickets.error||legacy.error)throw Error("Support inbox unavailable");return json({range,scope,tickets:tickets.data||[],total:tickets.count||0,legacy:page===0&&scope==="period"?legacy.data||[]:[]});
 }catch{return json({error:"Unable to load support inbox."},503)}}
export async function POST(req:Request){try{
 const s=await ownerSession(req);if(!s?.access.admin||s.environment!=="production")return json({error:"Owner access required."},403);
 const reader=req.body?.getReader();if(!reader)return json({error:"Body required."},400);const chunks:Uint8Array[]=[];let size=0;for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>90000){await reader.cancel();return json({error:"Request too large."},413)}chunks.push(value)}
 const body=JSON.parse(Buffer.concat(chunks).toString("utf8"));if(!supportUuid(body?.id))return json({error:"Invalid ticket."},400);
 const t=await s.db.from("gl_support_tickets").select("*").eq("id",body.id).maybeSingle();if(t.error)throw t.error;if(!t.data)return json({error:"Ticket not found."},404);
 if(body.action==="status"){
 if(!["open","in_review","resolved"].includes(body.status))return json({error:"Invalid status."},400);
 const r=await s.db.from("gl_support_tickets").update({status:body.status,updated_at:new Date().toISOString()}).eq("id",body.id);if(r.error)throw r.error;return json({ok:true});
 }
 if(body.action==="restore"&&body.confirm==="RESTORE_REQUEST_CREDITS"){
 const r=await s.db.rpc("gl_restore_support_credit",{p_actor:s.user.id,p_ticket:body.id});if(r.error)throw r.error;
 return r.data?.ok?json(r.data):json({error:"This request cannot be restored (no linked charge, automatically restored, or still processing)."},409);
 }
 if(body.action==="reply"&&body.confirm==="SEND_SUPPORT_REPLY"){
 const message=typeof body.message==="string"?body.message.trim():"";if(!message||message.length>10000)return json({error:"Enter a reply."},400);
 let replacement:AiProgram|null=null;
 if(body.replacement!=null){if(!t.data.mode)return json({error:"Replacement programs require an AI Builder ticket."},400);try{replacement=cleanPersonalProgram(body.replacement)}catch{return json({error:"Replacement JSON must contain a valid name, weeks and sessions array with structured exercise prescriptions."},400)}}
 const previous=t.data.reply_at as string|null;
 if(previous&&(typeof body.expectedReplyAt!=="string"||body.expectedReplyAt!==previous))return json({error:"Another response may have been saved. Reopen the ticket before sending."},409);
 if(!previous&&body.expectedReplyAt!=null)return json({error:"Ticket changed. Reopen it before sending."},409);
 if(t.data.reply_email_status==="sending"&&Date.now()-Date.parse(t.data.updated_at||previous||"")<120000)return json({error:"A notification is still processing. Reopen the ticket shortly."},409);
 const now=new Date().toISOString();
 const history=previous&&t.data.reply?t.data.reply+followUpSeparator+new Date(now).toLocaleString("en-CA",{timeZone:"America/Toronto",dateStyle:"medium",timeStyle:"short"})+" ET)\n"+message:message;
 if(history.length>10000)return json({error:"This ticket's reply history would exceed 10,000 characters. Send a shorter follow-up or use email."},400);
 let claimQuery=s.db.from("gl_support_tickets").update({reply:history,replacement:replacement??t.data.replacement,reply_at:now,reply_email_status:"sending",status:"in_review",updated_at:now}).eq("id",body.id).eq("updated_at",t.data.updated_at).eq("reply_email_status",t.data.reply_email_status);
 claimQuery=previous?claimQuery.eq("reply_at",previous):claimQuery.is("reply_at",null);
 const claim=await claimQuery.select("*").maybeSingle();
 if(claim.error||!claim.data)return json({error:"Ticket changed or reply could not be saved. Reopen it before sending."},409);
 try{await notifyReply(s,claim.data);const v=await s.db.from("gl_support_tickets").update({reply_email_status:"sent"}).eq("id",body.id).eq("reply_at",claim.data.reply_at).eq("reply_email_status","sending");if(v.error)throw v.error;return json({ok:true,email:"sent"})}catch{await s.db.from("gl_support_tickets").update({reply_email_status:"failed"}).eq("id",body.id).eq("reply_at",claim.data.reply_at).eq("reply_email_status","sending");return json({ok:true,email:"failed"})}
 }
 if(body.action==="retry_email"&&body.confirm==="RETRY_SUPPORT_EMAIL"){
 const age=t.data.reply_at?Date.now()-Date.parse(t.data.reply_at):Infinity;
 if(age>23*3600000||age<120000||!["failed","sending"].includes(t.data.reply_email_status)||(t.data.reply_email_status==="sending"&&Date.now()-Date.parse(t.data.updated_at||t.data.reply_at)<120000))return json({error:"Retry unavailable. Verify delivery manually before sending another notification."},409);
 const claim=await s.db.from("gl_support_tickets").update({reply_email_status:"sending",updated_at:new Date().toISOString()}).eq("id",body.id).eq("reply_at",t.data.reply_at).eq("updated_at",t.data.updated_at).eq("reply_email_status",t.data.reply_email_status).select("*").maybeSingle();if(claim.error||!claim.data)return json({error:"Notification already processing."},409);
 try{await notifyReply(s,claim.data);await s.db.from("gl_support_tickets").update({reply_email_status:"sent"}).eq("id",body.id).eq("reply_at",claim.data.reply_at).eq("reply_email_status","sending");return json({ok:true,email:"sent"})}catch{await s.db.from("gl_support_tickets").update({reply_email_status:"failed"}).eq("id",body.id).eq("reply_at",claim.data.reply_at).eq("reply_email_status","sending");return json({ok:true,email:"failed"})}
 }
 return json({error:"Unsupported action."},400);
 }catch{return json({error:"Support action could not be confirmed."},503)}}
