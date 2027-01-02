import {activationReport} from "../../../lib/firstWeek";
import {NextResponse} from "next/server";
import type {User} from "@supabase/supabase-js";
import {engagementOwner,torontoDay} from "../../../lib/engagementSession";
import {inOwnerRange,rangeFromUrl} from "../../../lib/ownerPeriod";
export const dynamic="force-dynamic";export const runtime="nodejs";
const json=(data:unknown,status=200)=>NextResponse.json(data,{status,headers:{"Cache-Control":"private, no-store"}});
const shift=(d:string,n:number)=>new Date(Date.parse(d+"T12:00:00Z")+n*86400000).toISOString().slice(0,10);
const recent=(s:string|null|undefined,n:number)=>Boolean(s&&Date.parse(s)>=Date.now()-n*86400000);
export async function GET(req:Request){
 try{
 const auth=await engagementOwner(req);if(!auth)return json({error:"Owner access required."},403);
 const {db}=auth,today=torontoDay();
 const range=rangeFromUrl(new URL(req.url),today);if(!range)return json({error:"Invalid reporting dates."},400);
 const within=(d:string|null|undefined)=>inOwnerRange(d,range);
 // Bounded, paginated reads; fail instead of silently truncating.
 async function read(table:string,columns:string,keys:string[]){
  const rows:Record<string,any>[]=[];
  for(let i=0;i<20;i++){
   let query=db.from(table).select(columns);
   for(const key of keys)query=query.order(key);
   const r=await query.range(i*500,i*500+499);
   if(r.error)throw r.error;
   rows.push(...(r.data||[]) as unknown as Record<string,any>[]);
   if((r.data||[]).length<500)return rows;
  }
  throw Error("Engagement reporting capacity exceeded.");
 }
 const users:User[]=[];
 let complete=false;for(let i=1;i<=20;i++){const r=await db.auth.admin.listUsers({page:i,perPage:500});if(r.error)throw r.error;users.push(...r.data.users);if(r.data.users.length<500){complete=true;break;}}if(!complete)throw Error("Account reporting capacity exceeded.");
 const [admins,trainers,billing,clients,templates,assigned,programs,workouts,milestones,ai]=await Promise.all([
 read("gl_ai_access","user_id,admin",["user_id"]),read("trainer_profiles","user_id,subscription_status,trial_ends_at,trial_terms_accepted_at,trial_started_at",["user_id"]),read("trainer_billing","trainer_id,status,current_period_end,risk_hold,stripe_subscription_id,plan",["trainer_id"]),
 read("trainer_clients","trainer_id,status,accepted_at,created_at",["id"]),read("trainer_program_templates","trainer_id,created_at,updated_at",["id"]),read("trainer_planned_workouts","trainer_id,created_at,completed_at,updated_at",["id"]),read("personal_programs","user_id,created_at",["id"]),read("workout_days","user_id,date_key,entries,updated_at",["user_id","date_key"]),read("gl_activation_milestones","user_id,stage,first_seen_at",["user_id","stage"]),read("gl_ai_requests","user_id,mode,status,created_at",["id"])
 ]);
 const blockedIds=new Set(admins.filter(a=>a.admin).map(a=>a.user_id));
 const genuine=users.filter(u=>!u.is_anonymous&&!blockedIds.has(u.id)&&!/(test|kimberte)/i.test(u.email||""));
 const verified=genuine.filter(u=>u.email_confirmed_at);
 const start=process.env.GYMLOG_ENGAGEMENT_TRACKING_START||null;
 let activity:Record<string,any>[]|null=null;
 if(start&&/^\d{4}-\d{2}-\d{2}$/.test(start)){try{activity=await read("gl_engagement_daily","user_id,day,stage,first_seen_at,last_seen_at",["user_id","day","stage"])}catch{/* explicit unavailable */}}
 const daily=activity?.filter(a=>a.stage==="active"&&a.day>=start!&&a.day<=today)||[];
 const trainerIds=new Set(trainers.map(t=>t.user_id));
 const individual=genuine.filter(u=>!trainerIds.has(u.id));
 const individuals=individual.map(u=>{
 const own=workouts.filter(w=>w.user_id===u.id&&Array.isArray(w.entries)&&w.entries.length>0);
 const ownMilestones=milestones.filter(m=>m.user_id===u.id);
 const stages=new Set(ownMilestones.map(m=>m.stage));
 const events=activity?.filter(a=>a.user_id===u.id&&a.day>=start!&&a.day<=today)||[];
 for(const e of events)stages.add(e.stage);
 const periodStages=new Set([...ownMilestones.filter(m=>within(m.first_seen_at)).map(m=>m.stage),...events.filter(e=>within(e.day)).map(e=>e.stage)]);
 const periodSaved=periodStages.has("workout_saved")||periodStages.has("program_imported")||own.some(w=>within(w.updated_at));
 const periodCompleted=periodStages.has("workout_completed")||own.some(w=>w.entries.some((e:Record<string,unknown>)=>typeof e?.completedAt==="string"&&within(e.completedAt)));
 const periodAi=ai.some(r=>r.user_id===u.id&&r.mode==="individual"&&r.status==="succeeded"&&within(r.created_at))||periodStages.has("ai_generated");
 const days=daily.filter(a=>a.user_id===u.id).map(a=>a.day);
 const completed=own.reduce((n,w)=>n+w.entries.filter((e:Record<string,unknown>)=>e&&typeof e.completedAt==="string"&&e.completedAt.length>0).length,0);
 return {periodRegistered:within(u.created_at),periodVerified:within(u.email_confirmed_at),periodSignIn:within(u.last_sign_in_at),periodActive:days.some(within),periodSaved,periodCompleted,periodImported:periodStages.has("program_imported"),periodAi,periodAiOpened:periodStages.has("ai_opened"),id:u.id,email:u.email||"(no email)",verified:Boolean(u.email_confirmed_at),registered:u.created_at,lastSignIn:u.last_sign_in_at||null,lastActive:days.sort().at(-1)||null,cloudDays:own.length,cloudCompleted:completed,workoutSaved:own.length>0||stages.has("workout_saved")||stages.has("program_imported"),workoutCompleted:completed>0||stages.has("workout_completed"),programImported:stages.has("program_imported"),savedPrograms:programs.filter(p=>p.user_id===u.id).length,aiOpened:stages.has("ai_opened"),aiGenerated:ai.some(r=>r.user_id===u.id&&r.mode==="individual"&&r.status==="succeeded")||stages.has("ai_generated"),proPaid:stages.has("pro_paid")};
 });
 const trainerRows=verified.filter(u=>trainerIds.has(u.id)).map(u=>{
 const t=trainers.find(t=>t.user_id===u.id)!,b=billing.find(b=>b.trainer_id===u.id),c=clients.filter(c=>c.trainer_id===u.id),p=templates.filter(p=>p.trainer_id===u.id),w=assigned.filter(w=>w.trainer_id===u.id),a=ai.filter(a=>a.user_id===u.id&&a.mode==="trainer"&&a.status==="succeeded");
 const latest=[...c.map(x=>x.created_at),...p.map(x=>x.updated_at),...w.map(x=>x.updated_at),...a.map(x=>x.created_at)].filter(Boolean).sort().at(-1)||null;
 const days=daily.filter(a=>a.user_id===u.id).map(a=>a.day);
 const status=t.subscription_status==="complimentary"?"complimentary":b?.risk_hold?"risk hold":b?.stripe_subscription_id?b.status==="active"&&Date.parse(b.current_period_end)>Date.now()&&["coach","growing_coach"].includes(b.plan)?"active":b.status==="trialing"&&Date.parse(b.current_period_end)>Date.now()?"trialing":"inactive":t.subscription_status==="trialing"&&t.trial_terms_accepted_at&&Date.parse(t.trial_ends_at)>Date.now()?"trialing":"inactive";
 return {periodRegistered:within(u.created_at),periodVerified:within(u.email_confirmed_at),periodSignIn:within(u.last_sign_in_at),periodTrial:within(t.trial_started_at),periodActive:days.some(within),periodInvited:c.filter(x=>within(x.created_at)).length,periodAccepted:c.filter(x=>within(x.accepted_at)).length,periodPrograms:p.filter(x=>within(x.created_at)).length,periodAssigned:w.filter(x=>within(x.created_at)).length,periodCompleted:w.filter(x=>within(x.completed_at)).length,periodAi:a.filter(x=>within(x.created_at)).length,email:u.email||"(no email)",status,trialEnd:t.trial_ends_at,lastSignIn:u.last_sign_in_at||null,lastActive:days.sort().at(-1)||null,latestCoaching:latest,invited:c.length,accepted:c.filter(c=>c.status==="accepted").length,programs:p.length,assigned:w.length,completed:w.filter(w=>w.completed_at).length,ai:a.length};
 });
 const ids=new Set(verified.map(u=>u.id));
 const active=(days:number)=>activity===null?null:new Set(daily.filter(a=>ids.has(a.user_id)&&a.day>=shift(today,1-days)).map(a=>a.user_id)).size;
 const retention=[1,7,30].map(n=>{if(activity===null||!start)return {day:n,eligible:0,returned:null};const cohort=verified.filter(u=>{const d=torontoDay(u.email_confirmed_at!);return d>=start&&within(d)&&shift(d,n)<today;});return {day:n,eligible:cohort.length,returned:cohort.length?cohort.filter(u=>daily.some(a=>a.user_id===u.id&&a.day===shift(torontoDay(u.email_confirmed_at!),n))).length:null};});
 const period={registered:individuals.filter(u=>u.periodRegistered).length,verified:individuals.filter(u=>u.periodVerified).length,latestSignIn:individuals.filter(u=>u.periodSignIn).length,active:activity===null||!start||range.end<start?null:new Set(daily.filter(a=>ids.has(a.user_id)&&within(a.day)).map(a=>a.user_id)).size,saved:individuals.filter(u=>u.periodSaved).length,completed:individuals.filter(u=>u.periodCompleted).length,imported:individuals.filter(u=>u.periodImported).length,ai:individuals.filter(u=>u.periodAi).length,trainerTrials:trainerRows.filter(t=>t.periodTrial).length,trainerInvited:trainerRows.filter(t=>t.periodInvited>0).length,trainerAccepted:trainerRows.filter(t=>t.periodAccepted>0).length,trainerAssigned:trainerRows.filter(t=>t.periodAssigned>0).length};
 const verificationDays=new Map<string,string>();
 for(const u of individual)if(u.email_confirmed_at&&within(u.email_confirmed_at))verificationDays.set(u.id,torontoDay(u.email_confirmed_at));
 const firstWeek=activationReport(verificationDays,activity?.map(a=>({user_id:a.user_id,day:a.day,stage:a.stage}))??null,start,today);
 return json({firstWeek,range,period,today,asOf:new Date().toISOString(),trackingStart:activity===null?null:start,active:{d1:active(1),d7:active(7),d30:active(30)},retention,individuals,trainers:trainerRows,summary:{registered:individuals.length,verified:individuals.filter(u=>u.verified).length,signins7:individuals.filter(u=>recent(u.lastSignIn,7)).length,signins30:individuals.filter(u=>recent(u.lastSignIn,30)).length,saved:individuals.filter(u=>u.workoutSaved).length,completed:individuals.filter(u=>u.workoutCompleted).length,imported:individuals.filter(u=>u.programImported).length,ai:individuals.filter(u=>u.aiGenerated).length,cloudDays:individuals.filter(u=>u.cloudDays>0).length,cloudCompleted:individuals.filter(u=>u.cloudCompleted>0).length},excluded:users.length-genuine.length});
 }catch{return json({error:"Engagement data unavailable; no estimated metrics substituted."},503);}
}
