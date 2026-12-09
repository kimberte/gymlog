import {NextResponse} from "next/server";
import {session,sourceFor,prepare,generate} from "../../lib/aiBuilderServer";
import {readSandboxPaidPeriod} from "../../lib/aiSandboxPaid";
import {parseInput,AiValidationError,type AiMode} from "../../lib/aiBuilder";
export const runtime="nodejs";export const dynamic="force-dynamic";export const maxDuration=60;
const json=(data:unknown,status=200)=>NextResponse.json(data,{status,headers:{"Cache-Control":"no-store"}});
export async function GET(req:Request){
 try{const s=await session(req);if(!s)return json({error:"Test access required."},403);
 const params=new URL(req.url).searchParams;const mode=params.get("mode")==="trainer"?"trainer":"individual";const paid=params.get("creditSource")==="paid";if(!s.access[mode])return json({error:"AI test entitlement required."},403);
 const {data:budget,error:be}=await s.db.from("gl_ai_budget").select("enabled,funded_cents,reserved_cents").eq("id",true).single();
 const month=new Date();month.setUTCDate(1);month.setUTCHours(0,0,0,0);
 const {data:rows,error:re}=await s.db.from("gl_ai_requests").select("credits,reserved_cents").eq("user_id",s.user.id).eq("mode",mode).eq("credit_source","owner_test").gte("created_at",month.toISOString());
 const [grants,settings,monthRequests]=await Promise.all([s.db.from("gl_ai_credit_adjustments").select("credits").eq("user_id",s.user.id).eq("mode",mode).gte("created_at",month.toISOString()),s.db.from("gl_ai_owner_settings").select("monthly_cap_cents").eq("id",true).single(),s.db.from("gl_ai_requests").select("reserved_cents").gte("created_at",month.toISOString())]);
 if(be||re||!budget||grants.error||settings.error||!settings.data||monthRequests.error)return json({error:"Usage unavailable."},503);
 const adjustment=(grants.data||[]).reduce((n,r)=>n+r.credits,0);
 const monthReserved=(monthRequests.data||[]).reduce((n,r)=>n+r.reserved_cents,0);
 const ownerOverride=mode==="trainer"&&s.access.admin&&s.user.id==="47906155-d195-4cb5-bc98-aa890e607c2a"&&Date.now()<Date.parse("2026-12-16T00:00:00Z");
 const ownerRemaining=Math.max(0,(mode==="trainer"?(ownerOverride?100:50):20)+adjustment-(rows||[]).reduce((sum,r)=>sum+r.credits,0));
 const period=paid?await readSandboxPaidPeriod(s,mode):null;
 const remaining=paid?(period?.remaining??0):ownerRemaining;
 const saved=mode==="trainer"?await s.db.from("trainer_program_templates").select("id,name").eq("trainer_id",s.user.id).limit(100):null;
 return json({remaining,creditSource:paid?"paid":"owner_test",periodEnd:period?.periodEnd??null,allowance:period?.allowance??null,paidEligible:!!period,enabled:(!paid||!!period)&&budget.enabled&&budget.funded_cents>budget.reserved_cents&&settings.data.monthly_cap_cents>monthReserved&&Boolean(process.env.GYMLOG_AI_TEST_GATEWAY_KEY),saved:saved?.data||[],admin:s.access.admin});
 }catch{return json({error:"Isolated AI test backend is disabled."},503);}
}
export async function POST(req:Request){
 try{
 const s=await session(req);if(!s)return json({error:"Test access required."},403);
 if(!process.env.GYMLOG_AI_TEST_GATEWAY_KEY)return json({error:"AI provider disabled."},503);
 // Bound body even when Content-Length is absent.
 const reader=req.body?.getReader();if(!reader)return json({error:"Missing request."},400);let total=0;const chunks:Uint8Array[]=[];for(;;){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>4096){await reader.cancel();return json({error:"Request too large."},413);}chunks.push(value);}
 let data;try{data=JSON.parse(Buffer.concat(chunks).toString("utf8"));}catch{return json({error:"Invalid JSON."},400);}
 const mode=data?.mode as AiMode;if(mode!=="trainer"&&mode!=="individual")return json({error:"Invalid mode."},400);if(!s.access[mode])return json({error:"AI test entitlement required."},403);
 if(data.creditSource!==undefined&&!["paid","owner_test"].includes(data.creditSource))return json({error:"Invalid credit source."},400);
 const paid=data.creditSource==="paid";
 const id=data?.requestId;if(typeof id!=="string"||!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id))return json({error:"Invalid request ID."},400);
 let a,p;try{a=parseInput(data.input);p=prepare(a,await sourceFor(s,a,mode));}catch(e){return json({error:e instanceof AiValidationError&&e.code==="incompatible_requirements"?"The requested lift frequency or variation does not fit the selected equipment or number of training days. No credits used.":"Review your choices and program source."},400);}
 const period=paid?await readSandboxPaidPeriod(s,mode):null;
 if(paid&&!period)return json({error:"No verified paid sandbox billing period. No credits used.",remaining:0},403);
 const args={p_user:s.user.id,p_mode:mode,p_id:id,p_weeks:a.weeks};
 const {data:r,error}=period?await s.db.rpc("gl_ai_reserve_sandbox_paid",{...args,p_subscription:period.subscription,p_period_start:period.periodStart,p_period_end:period.periodEnd,p_invoice:period.invoice}):await s.db.rpc("gl_ai_reserve",args);
 if(error||!r)return json({error:"Budget unavailable; no model request made."},503);
 if(!r.ok){const reasons:Record<string,string>={rate_limit:"Please allow 60 seconds between generation attempts, including failed attempts. No additional credits were used.",in_flight:"A generation is already in progress or awaiting confirmation. No additional credits were used.",global_cap:"The shared test budget has been reached. No additional credits were used.",monthly_cap:"Your monthly AI credits are exhausted.",monthly_budget:"The monthly AI spending ceiling has been reached. No credits were used.",daily_cap:"Your daily generation limit has been reached.",duplicate:"This request was already submitted. No additional credits were used.",disabled:"AI generation is paused.",not_entitled:"AI test access is required."};return json({error:reasons[r.reason]||"Generation stopped.",remaining:r.remaining},429);}
 // Reservation has committed before any provider traffic. Never release it automatically.
 try{const result=await generate(a,p);const {error:finishError}=await s.db.from("gl_ai_requests").update({status:result.program?"succeeded":"invalid",...result.usage,finished_at:new Date().toISOString()}).eq("id",id).eq("status","reserved");if(finishError)return json({error:"Usage recording failed; reservation retained.",remaining:r.remaining},503);
 if(!result.program){const code=result.validationCode||"unknown";const requirementFailure=code.startsWith("required_")||code.startsWith("excluded_");const suffix=paid?" Paid credits restored; spending reservation retained.":" Reservation retained; no automatic retry.";return json({error:(requirementFailure?"The AI did not meet your explicit exercise requirements ("+code+"). No draft was imported.":"Program failed validation ("+code+"). No workout was imported.")+suffix,remaining:paid?r.remaining+r.credits:r.remaining},422);}
 return json({program:result.program,remaining:r.remaining});
 }catch(e){await s.db.from("gl_ai_requests").update({status:"unknown",finished_at:new Date().toISOString()}).eq("id",id).eq("status","reserved");const message=e instanceof Error&&e.message.startsWith("AI gateway")?e.message:"Generation failed or timed out.";console.warn("Gym Log AI generation failed",{requestId:id,detail:message});return json({error:message+" Reservation retained; no automatic retry.",remaining:r.remaining},502);}
 }catch{return json({error:"AI test backend is disabled or unavailable."},503);}
}
