import {NextResponse} from "next/server";
import {liveAiSession,ownerBillingPilot} from "../../../lib/aiLiveBilling";
import {accountClosing} from "../../../lib/accountBillingClosure";
import {parseInput,model} from "../../../lib/aiBuilder";
import {prepare,generate} from "../../../lib/aiBuilderServer";
export const runtime="nodejs";export const dynamic="force-dynamic";export const maxDuration=90;
const json=(v:unknown,status=200)=>NextResponse.json(v,{status,headers:{"Cache-Control":"private, no-store"}});
// One production provider smoke test, separate from paid Stripe entitlement.
// Fixed id makes this action one-shot even across browser tabs and retries.
const requestId="0f2674b5-bd4c-4afc-b383-20b77f86e992";
async function access(req:Request){
 const s=await liveAiSession(req);if(!s||!await ownerBillingPilot(s,"trainer")||await accountClosing(s.db,s.user.id))return null;
 return s;
}
export async function GET(req:Request){try{
 const s=await access(req);if(!s)return json({error:"Owner access required."},403);
 const r=await s.db.from("gl_ai_requests").select("status,created_at,finished_at,input_tokens,output_tokens,estimated_microusd").eq("id",requestId).eq("user_id",s.user.id).maybeSingle();
 if(r.error)throw r.error;return json({attempt:r.data,available:!r.data,model});
 }catch{return json({error:"Private generation test unavailable."},503);}}
export async function POST(req:Request){try{
 const s=await access(req);if(!s)return json({error:"Owner access required."},403);
 const raw=await req.text();if(raw.length>256)return json({error:"Request too large."},413);
 let body;try{body=JSON.parse(raw);}catch{return json({error:"Invalid request."},400);}
 if(body?.confirm!=="TEST_PRODUCTION_AI")return json({error:"Confirm the private test."},400);
 const a=parseInput({goal:"General fitness",level:"Beginner",equipment:"Full gym",weeks:1,days:3,minutes:45,instructions:"Balanced full body training",source:""});
 const p=prepare(a,"");
 const {data:r,error}=await s.db.rpc("gl_ai_reserve",{p_user:s.user.id,p_mode:"trainer",p_id:requestId,p_weeks:1});
 if(error||!r?.ok)return json({error:"Test was not started: "+(r?.reason||"budget reservation unavailable")},409);
 try{
 const result=await generate(a,p,"owner-live");
 const status=result.program?"succeeded":"invalid";
 const finish=await s.db.from("gl_ai_requests").update({status,...result.usage,finished_at:new Date().toISOString()}).eq("id",requestId).eq("user_id",s.user.id).eq("credit_source","owner_test").eq("status","reserved").select("id").single();
 if(finish.error||!finish.data)return json({error:"Test result could not be recorded; do not retry."},503);
 if(!result.program)return json({error:"Provider returned a draft that did not pass validation.",validationCode:result.validationCode},422);
 return json({program:result.program,usage:result.usage,requestId,model});
 }catch(e){
 await s.db.from("gl_ai_requests").update({status:"unknown",finished_at:new Date().toISOString()}).eq("id",requestId).eq("user_id",s.user.id).eq("status","reserved");
 console.warn("Private production AI test could not be confirmed");
 const message=e instanceof Error?e.message:"";
 return json({error:message.startsWith("AI gateway")?message:"Production provider request could not be confirmed. Inspect the owner ledger and runtime logs before any retry."},502);
 }
 }catch{return json({error:"Private generation test unavailable."},503);}}
