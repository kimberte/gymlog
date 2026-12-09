import {NextResponse} from "next/server";
import {liveAiEnabled,liveAiSession,readLivePaidPeriod,isLiveAiMode,ownerBillingPilot} from "../../../lib/aiLiveBilling";
import {accountClosing} from "../../../lib/accountBillingClosure";
import {sourceFor,prepare,generate} from "../../../lib/aiBuilderServer";
import {parseInput,AiValidationError} from "../../../lib/aiBuilder";
export const runtime="nodejs";export const dynamic="force-dynamic";export const maxDuration=90;
const json=(data:unknown,status=200)=>NextResponse.json(data,{status,headers:{"Cache-Control":"private, no-store"}});
export async function GET(req:Request){

 try{
 const s=await liveAiSession(req);if(!s)return json({error:"Sign in required."},403);
 const mode=new URL(req.url).searchParams.get("mode");if(!isLiveAiMode(mode))return json({error:"Invalid plan."},400);
 if(!liveAiEnabled("generation")&&!await ownerBillingPilot(s,mode))return json({error:"AI generation has not been released."},403);
 if(await accountClosing(s.db,s.user.id))return json({error:"Account closure in progress."},409);
 const period=await readLivePaidPeriod(s,mode);if(!period)return json({remaining:0,enabled:false,paidEligible:false,admin:false});
 const month=new Date();month.setUTCDate(1);month.setUTCHours(0,0,0,0);
 const [budget,settings,usage,saved]=await Promise.all([s.db.from("gl_ai_budget").select("enabled,funded_cents,reserved_cents").eq("id",true).single(),s.db.from("gl_ai_owner_settings").select("monthly_cap_cents").eq("id",true).single(),s.db.from("gl_ai_requests").select("reserved_cents").gte("created_at",month.toISOString()),mode==="trainer"?s.db.from("trainer_program_templates").select("id,name").eq("trainer_id",s.user.id).limit(100):Promise.resolve(null)]);
 if(budget.error||settings.error||usage.error||saved?.error||!budget.data||!settings.data)throw Error("Usage unavailable");
 const reserved=(usage.data||[]).reduce((n,r)=>n+r.reserved_cents,0);
 return json({remaining:period.remaining,allowance:period.allowance,periodEnd:period.periodEnd,paidEligible:true,admin:false,enabled:budget.data.enabled&&budget.data.funded_cents>budget.data.reserved_cents&&settings.data.monthly_cap_cents>reserved&&Boolean(process.env.GYMLOG_AI_LIVE_GATEWAY_KEY),saved:saved?.data??[]});
 }catch{return json({error:"Unable to verify your AI subscription."},503);}
}
export async function POST(req:Request){
 if(!process.env.GYMLOG_AI_LIVE_GATEWAY_KEY)return json({error:"AI generation is not available."},503);
 try{
 const s=await liveAiSession(req);if(!s)return json({error:"Sign in required."},403);
 const reader=req.body?.getReader();if(!reader)return json({error:"Body required."},400);const chunks:Uint8Array[]=[];let size=0;for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>4096){await reader.cancel();return json({error:"Request too large."},413);}chunks.push(value);}
 let body;try{body=JSON.parse(Buffer.concat(chunks).toString("utf8"));}catch{return json({error:"Invalid JSON."},400);}
 const mode=body?.mode,id=body?.requestId;if(!isLiveAiMode(mode)||typeof id!=="string"||!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id))return json({error:"Invalid request."},400);
 const pilot=!liveAiEnabled("generation")&&await ownerBillingPilot(s,mode);
 if(!pilot&&!liveAiEnabled("generation"))return json({error:"AI generation has not been released."},403);
 if(await accountClosing(s.db,s.user.id))return json({error:"Account closure in progress."},409);
 // No caller-selected credit source. This endpoint can only spend verified live paid credits.
 let a,p;try{a=parseInput(body.input);p=prepare(a,await sourceFor(s,a,mode));}catch(e){return json({error:e instanceof AiValidationError&&e.code==="incompatible_requirements"?"Your requested training requirements do not fit the selected equipment or schedule. No credits used.":"Review your program preferences. No credits used."},400);}
 const period=await readLivePaidPeriod(s,mode);if(!period)return json({error:"A current paid AI subscription is required.",remaining:0},403);
 const {data:r,error}=await s.db.rpc("gl_ai_reserve_live_paid",{p_user:s.user.id,p_mode:mode,p_id:id,p_weeks:a.weeks,p_subscription:period.subscription,p_period_start:period.periodStart,p_period_end:period.periodEnd,p_invoice:period.invoice});
 if(error||!r)return json({error:"Credit or spending reservation unavailable; no AI request made."},503);
 if(!r.ok){const reasons:Record<string,string>={rate_limit:"Please allow 60 seconds between attempts.",in_flight:"A generation is already in progress.",global_cap:"AI generation is temporarily unavailable.",monthly_budget:"AI generation is temporarily unavailable.",monthly_cap:"Your credits for this billing period are exhausted.",daily_cap:"Your daily generation limit has been reached.",duplicate:"This request has already been submitted.",disabled:"AI generation is temporarily paused.",not_entitled:"An active AI subscription is required."};return json({error:reasons[r.reason]||"Generation unavailable.",remaining:r.remaining},429);}
 try{
 const result=await generate(a,p,pilot?"owner-live":"live");
 const finish=await s.db.from("gl_ai_requests").update({status:result.program?"succeeded":"invalid",...result.usage,finished_at:new Date().toISOString()}).eq("id",id).eq("credit_source","live_paid").eq("status","reserved").select("id").single();
 if(finish.error||!finish.data)return json({error:"Unable to confirm the generation result. Contact support with the request ID.",requestId:id,remaining:r.remaining},503);
 if(!result.program)return json({error:"Generated draft did not pass validation. Your paid credits have been restored.",remaining:r.remaining+r.credits},422);
 return json({program:result.program,remaining:r.remaining,...(pilot?{usage:result.usage}:{})});
 }catch{
 await s.db.from("gl_ai_requests").update({status:"unknown",finished_at:new Date().toISOString()}).eq("id",id).eq("credit_source","live_paid").eq("status","reserved");
 return json({error:"Unable to confirm the AI provider result. No automatic retry; contact support if credits were retained.",requestId:id,remaining:r.remaining},502);
 }
 }catch{return json({error:"Unable to verify AI access."},503);}
}
