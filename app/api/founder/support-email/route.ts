import { createClient } from "@supabase/supabase-js";
import { createHash } from "node:crypto";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
// Only the verified founder's immutable Auth user ID may send support emails.
// This identifier is not a credential; access always requires a valid session.
const OWNER_ID = "47906155-d195-4cb5-bc98-aa890e607c2a";
const reply = (body: unknown, status=200) => Response.json(body,{status,headers:{"Cache-Control":"no-store"}});
async function authorize(request:Request){
 const token=request.headers.get("authorization");
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
 if(!token?.startsWith("Bearer ")||!url||!key)return false;
 const supabase=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
 const {data:{user},error}=await supabase.auth.getUser(token.slice(7));
 return !error&&user?.id===OWNER_ID&&Boolean(user.email_confirmed_at);
}
function sender(){
 const raw=(process.env.RESEND_FROM_EMAIL||"").trim();
 const address=(raw.match(/<([^<>]+)>$/)?.[1]||raw).trim();
 return /^[a-z0-9._%+-]+@(?:[a-z0-9-]+\.)*gymlogapp\.com$/i.test(address)?address:null;
}
export async function GET(request:Request){
 try{
  if(!await authorize(request))return reply({error:"Founder access required."},403);
  const from=sender(),apiKey=process.env.RESEND_API_KEY;
  if(!from||!apiKey)return reply({error:"A verified Gym Log sender and Resend API key must be configured."},503);
  const id=new URL(request.url).searchParams.get("id");
  if(!id)return reply({from:"Gym Log <"+from+">",replyTo:"info@gymlogapp.com"});
  if(!/^[a-f0-9-]{36}$/i.test(id))return reply({error:"Invalid email ID."},400);
  const res=await fetch("https://api.resend.com/emails/"+encodeURIComponent(id),{headers:{Authorization:"Bearer "+apiKey},cache:"no-store"});
  if(!res.ok)return reply({error:"Delivery status unavailable from Resend."},502);
  const data=await res.json();
  return reply({status:typeof data.last_event==="string"?data.last_event:"unknown"});
 }catch{return reply({error:"Unable to check support email access."},503);}
}
export async function POST(request:Request){
 try{
  if(!await authorize(request))return reply({error:"Founder access required."},403);
  const from=sender(),apiKey=process.env.RESEND_API_KEY;
  if(!from||!apiKey)return reply({error:"Gym Log email delivery is not configured."},503);
  if(!request.headers.get("content-type")?.includes("application/json"))return reply({error:"JSON required."},415);
  const raw=await request.text();
  if(raw.length>24000)return reply({error:"Message too long."},413);
  let body;try{body=JSON.parse(raw)}catch{return reply({error:"Invalid request."},400);}
  if(!body||typeof body!=="object")return reply({error:"Invalid request."},400);
  const to=typeof body.to==="string"?body.to.trim().toLowerCase():"",subject=typeof body.subject==="string"?body.subject.trim():"",message=typeof body.message==="string"?body.message.trim():"";
  if(to.length>254||! /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(to)||!subject||subject.length>160||/[\r\n]/.test(subject)||!message||message.length>10000)return reply({error:"Enter one valid recipient, a subject and a message."},400);
  // Deduplicate identical requests across retries within a short window; no client-supplied sender.
  const hash=createHash("sha256").update(JSON.stringify([to,subject,message,Math.floor(Date.now()/300000)])).digest("hex");
  const res=await fetch("https://api.resend.com/emails",{method:"POST",headers:{Authorization:"Bearer "+apiKey,"Content-Type":"application/json","Idempotency-Key":"gym-log-support-"+hash},body:JSON.stringify({from:"Gym Log <"+from+">",reply_to:"info@gymlogapp.com",to:[to],subject,text:message})});
  const data=await res.json().catch(()=>null);
  if(!res.ok||typeof data?.id!=="string")return reply({error:"Resend did not accept the email. Check the sender configuration and provider logs before retrying."},502);
  return reply({id:data.id,status:"accepted",from:"Gym Log <"+from+">"});
 }catch{return reply({error:"Could not confirm sending. Check Resend before retrying."},503);}
}
