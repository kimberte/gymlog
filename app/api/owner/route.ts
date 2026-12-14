import {NextResponse} from "next/server";
import {createClient} from "@supabase/supabase-js";
import {ownerSession} from "../../lib/ownerSession";
import {PROGRAMS} from "../../lib/programs";
import {MASTER_EXERCISES} from "../../lib/exerciseRegistry";
export const dynamic="force-dynamic";export const runtime="nodejs";
const json=(d:unknown,status=200)=>NextResponse.json(d,{status,headers:{"Cache-Control":"private, no-store"}});
const day=(value:string|Date)=>new Intl.DateTimeFormat("en-CA",{timeZone:"America/Toronto",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date(value));
// One-time incident recovery: only the original failed Dec 10 confirmation request qualifies.
const incidentResend=(id:string,sent:string|null|undefined)=>id==="87319257-e08a-437d-93dc-f280739d7b31"&&Boolean(sent)&&Date.parse(sent!)===Date.parse("2026-12-10T20:25:42.176Z");
export async function GET(req:Request){
 try{
 const s=await ownerSession(req);if(!s?.access.admin)return json({error:"Owner access required."},403);
 const month=new Date();month.setUTCDate(1);month.setUTCHours(0,0,0,0);const now=Date.now(),today=day(new Date());
 const [budget,settings,requests,adjustments,ads,trainers,billing,subscriptions,clients,denials,events,profiles]=await Promise.all([
 s.db.from("gl_ai_budget").select("*").eq("id",true).single(),
 s.db.from("gl_ai_owner_settings").select("*").eq("id",true).single(),
 s.db.from("gl_ai_requests").select("*").order("created_at",{ascending:false}).limit(1000),
 s.db.from("gl_ai_credit_adjustments").select("*").order("created_at",{ascending:false}).limit(1000),
 s.db.from("gl_ai_owner_ad_snapshots").select("*").order("platform").order("spend",{ascending:false}),
 s.db.from("trainer_profiles").select("user_id,subscription_status,trial_ends_at,trial_terms_accepted_at,created_at",{count:"exact"}).limit(1000),
 s.db.from("trainer_billing").select("trainer_id,plan,status,current_period_end,cancel_at_period_end,risk_hold,stripe_subscription_id",{count:"exact"}).limit(1000),
 s.db.from("subscriptions").select("user_id,status,current_period_end,trial_end,cancel_at_period_end",{count:"exact"}).limit(1000),
 s.db.from("trainer_clients").select("id",{head:true,count:"exact"}).eq("status","accepted"),
 s.db.from("gl_ai_denials").select("*").order("day",{ascending:false}).limit(100),
 s.db.from("gl_ai_admin_events").select("*").order("created_at",{ascending:false}).limit(100),
 s.db.from("profiles").select("id",{head:true,count:"exact"})
 ]);
 if([budget,settings,requests,adjustments,ads,trainers,billing,subscriptions,clients,denials,events,profiles].some(x=>x.error))return json({error:"One or more owner metrics could not be loaded. No estimated totals substituted."},503);
 if([trainers,billing,subscriptions].some(x=>x.count!==x.data?.length))return json({error:"Account summary exceeds preview reporting capacity."},503);
 const analytics=await s.db.from("gl_ai_owner_analytics_snapshot").select("snapshot,captured_at").eq("id",true).maybeSingle();
 const adDaily=await s.db.from("gl_ai_owner_ad_daily").select("*").order("range_start",{ascending:false}).limit(1000);
 const accounts:{id:string;email:string;created:string;confirmed:boolean;lastSignIn:string|null;confirmationSentAt:string|null;emailConfirmedAt:string|null}[]=[];
 let complete=false;
 for(let page=1;page<=20;page++){const {data,error}=await s.db.auth.admin.listUsers({page,perPage:1000});if(error)throw error;
 for(const u of data.users){if(u.is_anonymous)continue;accounts.push({id:u.id,email:u.email||"(no email)",created:u.created_at,confirmed:Boolean(u.email_confirmed_at),lastSignIn:u.last_sign_in_at||null,confirmationSentAt:u.confirmation_sent_at||null,emailConfirmedAt:u.email_confirmed_at||null});}
 if(data.users.length<1000){complete=true;break;}}
 if(!complete)return json({error:"Account summary exceeds preview reporting capacity."},503);
 const valid=(v:string|null)=>Boolean(v&&Date.parse(v)>now);
 const billById=new Map((billing.data||[]).map(b=>[b.trainer_id,b]));
 const trainerRows=(trainers.data||[]).map(t=>{
 const b=billById.get(t.user_id);const status=t.subscription_status==="complimentary"?"complimentary":b?.risk_hold?"risk hold":b?.stripe_subscription_id?(["active","trialing"].includes(b.status)&&valid(b.current_period_end)&&["coach","growing_coach"].includes(b.plan)?b.status:b.status==="past_due"?"past due":"inactive"):t.subscription_status==="trialing"&&valid(t.trial_ends_at)&&t.trial_terms_accepted_at?"trialing":"inactive";
 return {...t,status,plan:b?.plan||null,renews:b?.current_period_end||null,cancelAtEnd:Boolean(b?.cancel_at_period_end)};});
 const trainerById=new Map(trainerRows.map(t=>[t.user_id,t]));
 const subById=new Map((subscriptions.data||[]).map(x=>[x.user_id,x]));
 const monthRequests=(requests.data||[]).filter(r=>r.created_at>=month.toISOString());
 const usage=["trainer","individual"].map(mode=>{const rows=monthRequests.filter(r=>r.mode===mode),grants=(adjustments.data||[]).filter(r=>r.mode===mode&&r.user_id===s.user.id&&r.created_at>=month.toISOString()).reduce((n,r)=>n+r.credits,0);const allowance=mode==="trainer"?300:100;const mine=rows.filter(r=>r.user_id===s.user.id&&r.credit_source==="owner_test"&&!r.support_recredited_at).reduce((n,r)=>n+r.credits,0);return {mode,attempts:rows.length,success:rows.filter(r=>r.status==="succeeded").length,invalid:rows.filter(r=>r.status==="invalid").length,unknown:rows.filter(r=>r.estimated_microusd===null).length,credits:rows.reduce((n,r)=>n+r.credits,0),grants,allowance,remaining:Math.max(0,allowance+grants-mine),estimated:rows.reduce((n,r)=>n+Number(r.estimated_microusd||0),0)};});
 accounts.sort((a,b)=>b.created.localeCompare(a.created));
 const cohortMap=new Map<string,{date:string;registered:number;verified:number;verifiedTrainer:number;verifiedIndividual:number}>();
 const reportingAccounts=accounts.filter(a=>a.id!==s.user.id&&!/(test|kimberte)/i.test(a.email));
 for(const a of reportingAccounts){const date=day(a.created);const row=cohortMap.get(date)||{date,registered:0,verified:0,verifiedTrainer:0,verifiedIndividual:0};row.registered++;if(a.confirmed){row.verified++;if(trainerById.has(a.id))row.verifiedTrainer++;else row.verifiedIndividual++;}cohortMap.set(date,row);}
 const acquisitionDaily=Array.from(cohortMap.values()).sort((a,b)=>a.date.localeCompare(b.date));
 const accountDailyMap=new Map<string,{date:string;registered:number;confirmed:number;latestSignIn:number}>();
 for(const a of reportingAccounts){for(const [field,value] of [["registered",a.created],["confirmed",a.emailConfirmedAt],["latestSignIn",a.lastSignIn]] as const){if(!value)continue;const date=day(value);const row=accountDailyMap.get(date)||{date,registered:0,confirmed:0,latestSignIn:0};row[field]++;accountDailyMap.set(date,row);}}
 const accountDaily=Array.from(accountDailyMap.values()).sort((a,b)=>a.date.localeCompare(b.date));
 const recent=accounts.slice(0,1000).map(a=>({...a,resendException:s.environment==="production"&&!a.confirmed&&incidentResend(a.id,a.confirmationSentAt),trainerStatus:trainerById.get(a.id)?.status||null,individualStatus:subById.get(a.id)?.status||null}));
 const cohort=reportingAccounts.filter(a=>a.created>="2026-12-11T00:00:00-05:00"&&a.id!==s.user.id&&!trainerById.has(a.id));
 const activationResult=await s.db.rpc("gl_activation_counts",{p_users:cohort.map(a=>a.id)});
 const activation=activationResult.error?null:{since:"2026-12-11",registered:cohort.length,verified:cohort.filter(a=>a.confirmed).length,counts:Object.fromEntries((activationResult.data||[]).map((r:{stage:string;accounts:number})=>[r.stage,Number(r.accounts)]))};
 const aiDailyMap=new Map<string,{date:string;mode:string;attempts:number;success:number;credits:number;estimated:number;unknown:number}>();
 for(const r of requests.data||[]){const date=day(r.created_at),key=date+"|"+r.mode;const row=aiDailyMap.get(key)||{date,mode:r.mode,attempts:0,success:0,credits:0,estimated:0,unknown:0};row.attempts++;row.success+=r.status==="succeeded"?1:0;row.credits+=Number(r.credits||0);row.estimated+=Number(r.estimated_microusd||0);row.unknown+=r.estimated_microusd===null?1:0;aiDailyMap.set(key,row);}
 const aiDaily=Array.from(aiDailyMap.values());
 const summary={users:accounts.length,confirmed:accounts.filter(a=>a.confirmed).length,profiles:profiles.count,signupsToday:accounts.filter(a=>day(a.created)===today).length,signupsMonth:accounts.filter(a=>day(a.created).slice(0,7)===today.slice(0,7)).length,signins7d:accounts.filter(a=>a.lastSignIn&&Date.parse(a.lastSignIn)>now-7*86400000).length,trainers:trainerRows.length,trainerTrials:trainerRows.filter(t=>t.status==="trialing").length,paidTrainers:trainerRows.filter(t=>t.status==="active").length,complimentary:trainerRows.filter(t=>t.status==="complimentary").length,inactiveTrainers:trainerRows.filter(t=>!["active","trialing","complimentary"].includes(t.status)).length,clients:clients.count,individualActive:(subscriptions.data||[]).filter(t=>t.status==="active"&&valid(t.current_period_end)).length,individualTrials:(subscriptions.data||[]).filter(t=>t.status==="trialing"&&valid(t.trial_end)).length,individualStatusActive:(subscriptions.data||[]).filter(t=>t.status==="active").length};
 return json({activation,analytics:analytics.error?null:analytics.data,asOf:new Date().toISOString(),today,month:month.toISOString().slice(0,7),summary,accounts:recent,trainerRows:trainerRows.map(t=>({...t,email:accounts.find(a=>a.id===t.user_id)?.email||"Unavailable"})),budget:budget.data,settings:settings.data,monthReserved:monthRequests.reduce((n,r)=>n+r.reserved_cents,0),usage,requests:(requests.data||[]).map(r=>({id:r.id,mode:r.mode,credits:r.credits,reserved_cents:r.reserved_cents,status:r.status,created_at:r.created_at,estimated_microusd:r.estimated_microusd})),accountDaily,aiDaily,aiCoverageLimited:(requests.data||[]).length>=1000,accountsCoverageLimited:accounts.length>1000,adjustments:adjustments.data,ads:ads.data,adDaily:adDaily.error?null:adDaily.data,acquisitionDaily,denials:denials.data,events:events.data,content:{programs:new Set(PROGRAMS.map(p=>p.slug)).size,exercises:MASTER_EXERCISES.length},preview:s.environment==="preview",billingConnected:false});
 }catch{return json({error:"Owner dashboard unavailable or access denied."},503);}
}
export async function POST(req:Request){
 try{const s=await ownerSession(req);if(!s?.access.admin)return json({error:"Owner access required."},403);
 const reader=req.body?.getReader();if(!reader)return json({error:"Missing request."},400);const chunks:Uint8Array[]=[];let size=0;for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>2048){await reader.cancel();return json({error:"Request too large."},413);}chunks.push(value);}
 const d=JSON.parse(Buffer.concat(chunks).toString("utf8"));
 if(s.environment==="production"&&d?.action!=="resend_verification")return json({error:"Production owner controls are not enabled yet."},403);
 if(d?.action==="resend_verification"){
  if(d.confirm!=="RESEND_VERIFICATION"||typeof d.userId!=="string"||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(d.userId))return json({error:"Confirm a valid account before resending."},400);
  const {data,error}=await s.db.auth.admin.getUserById(d.userId);const u=data?.user;
  if(error||!u||!u.email||u.is_anonymous||u.email_confirmed_at)return json({error:"Account is already verified or not eligible."},409);
  const bannedUntil=(u as typeof u & {banned_until?:string|null}).banned_until;
  if(bannedUntil&&Date.parse(bannedUntil)>Date.now())return json({error:"Account is not eligible."},409);
  const last=Date.parse(u.confirmation_sent_at||u.created_at);if(!Number.isFinite(last)||(Date.now()-last<86400000&&!(s.environment==="production"&&incidentResend(u.id,u.confirmation_sent_at))))return json({error:"Allow at least 24 hours after the most recent confirmation email."},429);
  const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;if(!url||!key)return json({error:"Confirmation email service is not configured."},503);
  const auth=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
  const {error:sendError}=await auth.auth.resend({type:"signup",email:u.email,options:{emailRedirectTo:"https://www.gymlogapp.com/account?confirmed=1"}});
  if(sendError)return json({error:"Confirmation request was rejected by the email service. Check rate limits before retrying."},sendError.status===429?429:502);
  return json({ok:true});
 }
 if(!d||!["monthly_cap","grant","pause","resume"].includes(d.action)||d.confirm!==d.action.toUpperCase())return json({error:"Explicit confirmation required."},400);
 let result;
 if(d.action==="pause"||d.action==="resume")result=await s.db.rpc("gl_ai_admin_action",{p_user:s.user.id,p_action:d.action,p_amount:0,p_target:null});
 else{
 if(!Number.isInteger(d.amount)||d.amount<0||d.amount>(d.action==="grant"?100:10000))return json({error:"Invalid test allowance."},400);
 if(d.action==="grant"&&(!["trainer","individual"].includes(d.mode)||typeof d.reason!=="string"||d.reason.trim().length<3||d.reason.length>240||typeof d.requestId!=="string"||!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(d.requestId)||d.amount<1))return json({error:"Valid credits, mode, reason and request ID required."},400);
 result=await s.db.rpc("gl_ai_owner_controls",{p_actor:s.user.id,p_action:d.action,p_amount:d.amount,p_mode:d.mode??null,p_reason:d.reason??null,p_request:d.requestId??null});
 }
 if(result.error||!result.data?.ok)return json({error:"Control rejected. No additional funding authorized."},400);
 return json({ok:true});
 }catch{return json({error:"Owner action unavailable."},503);}
}
