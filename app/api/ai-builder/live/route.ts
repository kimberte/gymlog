import {AI_NOTICE_VERSION} from "../../../lib/aiNotice";
import {NextResponse} from "next/server";
import {liveAiEnabled,liveAiSession,readIndividualIncludedPeriod,isLiveAiMode,ownerBillingPilot} from "../../../lib/aiLiveBilling";
import {readTrainerIncludedPeriod} from "../../../lib/trainerAiEntitlement";
import {accountClosing} from "../../../lib/accountBillingClosure";
import {sourceFor,prepare,generate} from "../../../lib/aiBuilderServer";
import {INTELLIGENCE_VERSION} from "../../../lib/gymLogIntelligence";
import {parseInput,AiValidationError,model} from "../../../lib/aiBuilder";
export const runtime="nodejs";export const dynamic="force-dynamic";export const maxDuration=90;
const json=(data:unknown,status=200)=>NextResponse.json(data,{status,headers:{"Cache-Control":"private, no-store"}});
export async function GET(req:Request){

 try{
 const s=await liveAiSession(req);if(!s)return json({error:"Sign in required."},403);
 const mode=new URL(req.url).searchParams.get("mode");if(!isLiveAiMode(mode))return json({error:"Invalid plan."},400);
 const owner=await ownerBillingPilot(s,mode);
 if(!liveAiEnabled("generation")&&!owner)return json({error:"AI generation has not been released."},403);
 if(await accountClosing(s.db,s.user.id))return json({error:"Account closure in progress."},409);
 const period=owner?null:mode==="trainer"?await readTrainerIncludedPeriod(s):await readIndividualIncludedPeriod(s);if(!owner&&!period)return json({remaining:0,enabled:false,paidEligible:false,admin:false});
 const month=new Date();month.setUTCDate(1);month.setUTCHours(0,0,0,0);
 const [budget,settings,usage,saved]=await Promise.all([s.db.from("gl_ai_budget").select("enabled,funded_cents,reserved_cents").eq("id",true).single(),s.db.from("gl_ai_owner_settings").select("monthly_cap_cents").eq("id",true).single(),s.db.from("gl_ai_requests").select("reserved_cents").gte("created_at",month.toISOString()),s.db.from(mode==="trainer"?"trainer_program_templates":"personal_programs").select("id,name").eq(mode==="trainer"?"trainer_id":"user_id",s.user.id).limit(100)]);
 if(budget.error||settings.error||usage.error||saved?.error||!budget.data||!settings.data)throw Error("Usage unavailable");
 const reserved=(usage.data||[]).reduce((n,r)=>n+r.reserved_cents,0);
 const ownerUsage=owner?await s.db.from("gl_ai_requests").select("credits").eq("user_id",s.user.id).eq("mode",mode).eq("credit_source","owner_test").is("support_recredited_at",null).gte("created_at",month.toISOString()):null;
 if(ownerUsage?.error)throw ownerUsage.error;
 const ownerAllowance=mode==="trainer"?300:100;
 const ownerGrants=owner?await s.db.from("gl_ai_credit_adjustments").select("credits").eq("user_id",s.user.id).eq("mode",mode).gte("created_at",month.toISOString()):null;
 if(ownerGrants?.error)throw ownerGrants.error;
 const allowance=owner?ownerAllowance+(ownerGrants?.data||[]).reduce((n,r)=>n+r.credits,0):period!.allowance;
 const remaining=owner?Math.max(0,allowance-(ownerUsage?.data||[]).reduce((n,r)=>n+r.credits,0)):period!.remaining;
 return json({remaining,allowance,periodEnd:period?.periodEnd??null,paidEligible:!!period,trial:period?.source==="individual_trial"||period?.source==="trainer_trial",admin:owner,enabled:budget.data.enabled&&budget.data.funded_cents>budget.data.reserved_cents&&settings.data.monthly_cap_cents>reserved&&Boolean(process.env.GYMLOG_AI_LIVE_GATEWAY_KEY),saved:saved?.data??[]});
 }catch{return json({error:"Unable to verify your AI subscription."},503);}
}
export async function POST(req:Request){
 if(!process.env.GYMLOG_AI_LIVE_GATEWAY_KEY)return json({error:"AI generation is not available."},503);
 try{
 const s=await liveAiSession(req);if(!s)return json({error:"Sign in required."},403);
 const reader=req.body?.getReader();if(!reader)return json({error:"Body required."},400);const chunks:Uint8Array[]=[];let size=0;for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>4096){await reader.cancel();return json({error:"Request too large."},413);}chunks.push(value);}
 let body;try{body=JSON.parse(Buffer.concat(chunks).toString("utf8"));}catch{return json({error:"Invalid JSON."},400);}
 const mode=body?.mode,id=body?.requestId;if(!isLiveAiMode(mode)||typeof id!=="string"||!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id))return json({error:"Invalid request."},400);
 const owner=await ownerBillingPilot(s,mode),ownerTest=body.ownerTest===true;
 if(ownerTest&&!owner)return json({error:"Owner test access required."},403);
 if(!owner&&(body?.acknowledged!==true||body?.noticeVersion!==AI_NOTICE_VERSION))return json({error:"Review and accept the AI safety and privacy notice before generating."},400);
 const pilot=owner&&(ownerTest||!liveAiEnabled("generation"));
 if(!pilot&&!liveAiEnabled("generation"))return json({error:"AI generation has not been released."},403);
 if(await accountClosing(s.db,s.user.id))return json({error:"Account closure in progress."},409);
 // Owner test source is restricted to the verified owner; all other requests require current paid entitlement.
 let a,p;try{a=parseInput(body.input);p=prepare(a,await sourceFor(s,a,mode));}catch(e){return json({error:e instanceof AiValidationError&&e.code==="incompatible_requirements"?"Your required and excluded exercises conflict, or do not fit the selected equipment or schedule. No credits used.":"Review your program preferences. No credits used."},400);}
 const period=ownerTest?null:mode==="trainer"?await readTrainerIncludedPeriod(s):await readIndividualIncludedPeriod(s);if(!ownerTest&&!period)return json({error:mode==="trainer"?"An active trainer membership or trial is required.":"An active Pro subscription or trial is required.",remaining:0},403);
 if(!owner){const ack=await s.db.from("gl_ai_notice_acceptance").upsert({user_id:s.user.id,mode,version:AI_NOTICE_VERSION},{onConflict:"user_id,mode,version",ignoreDuplicates:true});if(ack.error)return json({error:"Could not record AI notice acceptance. Please try again; no credits used."},503);}
 const source=ownerTest?"owner_test":period&&"source" in period?period.source:"live_paid";
 const {data:r,error}=ownerTest?await s.db.rpc("gl_ai_reserve",{p_user:s.user.id,p_mode:mode,p_id:id,p_weeks:a.weeks}):source==="individual_trial"?await s.db.rpc("gl_ai_reserve_individual_trial",{p_user:s.user.id,p_id:id,p_weeks:a.weeks,p_confirmed_at:s.user.email_confirmed_at}):source==="trainer_bundle"||source==="trainer_trial"?await s.db.rpc("gl_ai_reserve_trainer_bundle",{p_user:s.user.id,p_id:id,p_weeks:a.weeks,p_source:source,p_subscription:period!.subscription,p_period_start:period!.periodStart,p_period_end:period!.periodEnd,p_invoice:period!.invoice}):await s.db.rpc("gl_ai_reserve_live_paid",{p_user:s.user.id,p_mode:mode,p_id:id,p_weeks:a.weeks,p_subscription:period!.subscription,p_period_start:period!.periodStart,p_period_end:period!.periodEnd,p_invoice:period!.invoice});
 if(error||!r)return json({error:"Credit or spending reservation unavailable; no AI request made."},503);
 if(!r.ok){const reasons:Record<string,string>={rate_limit:"Please allow 60 seconds between attempts.",in_flight:"A generation is already in progress.",global_cap:"AI generation is temporarily unavailable.",monthly_budget:"AI generation is temporarily unavailable.",monthly_cap:"Your credits for this billing period are exhausted.",daily_cap:"Your daily generation limit has been reached.",duplicate:"This request has already been submitted.",disabled:"AI generation is temporarily paused.",not_entitled:"An active AI subscription is required."};return json({error:reasons[r.reason]||"Generation unavailable.",remaining:r.remaining},429);}
 const started=Date.now(),observations:{stage:string;data:unknown}[]=[];
 // Never collect ordinary customer prompt or output history. Only the verified owner test credit path.
 let history=false;
 if(ownerTest&&owner){
  try{const created=await s.db.from("gl_ai_owner_test_history").insert({request_id:id,owner_id:s.user.id,mode,input:a,model,intelligence_version:INTELLIGENCE_VERSION,status:"running",reference_programs:JSON.parse(p.body).catalog_references||[]});history=!created.error;}catch{history=false;}
 }
 try{
 const result=await generate(a,p,pilot?"owner-live":"live",history?event=>observations.push(event):undefined);
 if(history){try{await s.db.from("gl_ai_owner_test_history").update({status:result.program?"succeeded":"invalid",program:result.program,observations,usage:result.usage,validation_code:result.validationCode,elapsed_ms:Date.now()-started,finished_at:new Date().toISOString()}).eq("request_id",id).eq("owner_id",s.user.id);}catch{/* history never changes billing settlement */}}

 const finish=await s.db.from("gl_ai_requests").update({status:result.program?"succeeded":"invalid",...result.usage,finished_at:new Date().toISOString()}).eq("id",id).eq("credit_source",source).eq("status","reserved").select("id").single();
 if(finish.error||!finish.data)return json({error:"Unable to confirm the generation result. Contact support with the request ID.",requestId:id,remaining:r.remaining},503);
 if(!result.program)return json({error:(result.validationCode==="coaching_review"?"The AI coaching review identified material programming issues in this draft. Please adjust your request or contact support.":result.validationCode==="required_exercise_missing"?"The generated draft omitted a mandatory exercise.":result.validationCode==="excluded_exercise_present"?"The generated draft contained an excluded exercise.":result.validationCode==="target_format"||result.validationCode==="target_range"?"The generated draft contained an unsupported repetition or duration target.":"Generated draft did not pass validation.")+(ownerTest?" Owner test usage recorded.":" Your credits have been restored."),requestId:id,validationCode:result.validationCode,remaining:r.remaining+(ownerTest?0:r.credits)},422);
 if(mode==="individual"&&!ownerTest){try{await s.db.from("gl_activation_milestones").upsert({user_id:s.user.id,stage:"ai_generated"},{onConflict:"user_id,stage",ignoreDuplicates:true});}catch{}}
 return json({program:result.program,requestId:id,remaining:r.remaining,...(pilot?{usage:result.usage}:{})});
 }catch{
 if(history){try{await s.db.from("gl_ai_owner_test_history").update({status:"unknown",observations,elapsed_ms:Date.now()-started,finished_at:new Date().toISOString()}).eq("request_id",id).eq("owner_id",s.user.id);}catch{/* best effort */}}
 await s.db.from("gl_ai_requests").update({status:"unknown",finished_at:new Date().toISOString()}).eq("id",id).eq("credit_source",source).eq("status","reserved");
 return json({error:"Unable to confirm the AI provider result. No automatic retry; contact support if credits were retained.",requestId:id,remaining:r.remaining},502);
 }
 }catch{return json({error:"Unable to verify AI access."},503);}
}
