import {NextResponse} from "next/server";
import {rangeFromUrl,ownerRangeBounds} from "../../../lib/ownerPeriod";
import {ownerSession} from "../../../lib/ownerSession";
import {closureStripe} from "../../../lib/accountBillingClosure";
import {sendClosureOwnerEmail} from "../../../lib/closureOwnerEmail";
export const runtime="nodejs";export const dynamic="force-dynamic";export const maxDuration=60;
const json=(v:unknown,status=200)=>NextResponse.json(v,{status,headers:{"Cache-Control":"private, no-store"}});
export async function GET(req:Request){try{
 const s=await ownerSession(req);if(!s?.access.admin)return json({error:"Owner access required."},403);
 const url=new URL(req.url),range=rangeFromUrl(url);if(!range)return json({error:"Invalid reporting dates."},400);
 const {from,until}=ownerRangeBounds(range),scope=url.searchParams.get("scope")||"period";
 if(!["period","audit"].includes(scope))return json({error:"Invalid closure scope."},400);
 const inPeriod=(field:string)=>"and("+field+".gte."+from+","+field+".lt."+until+")";
 let recordsQuery=s.db.from("gl_account_closures").select("*",{count:"exact"});
 if(scope==="period")recordsQuery=recordsQuery.or(["requested_at","deleted_at","billing_stopped_at"].map(inPeriod).join(","));
 const [closures,total,deleted,pending,periodRequested,periodDeleted,periodBilling]=await Promise.all([
 recordsQuery.order("requested_at",{ascending:false}).limit(100),
 s.db.from("gl_account_closures").select("user_id",{head:true,count:"exact"}),
 s.db.from("gl_account_closures").select("user_id",{head:true,count:"exact"}).not("deleted_at","is",null),
 s.db.from("gl_account_closures").select("user_id",{head:true,count:"exact"}).is("deleted_at",null),
 s.db.from("gl_account_closures").select("user_id",{head:true,count:"exact"}).gte("requested_at",from).lt("requested_at",until),
 s.db.from("gl_account_closures").select("user_id",{head:true,count:"exact"}).gte("deleted_at",from).lt("deleted_at",until),
 s.db.from("gl_account_closures").select("user_id",{head:true,count:"exact"}).gte("billing_stopped_at",from).lt("billing_stopped_at",until)]);
 if([closures,total,deleted,pending,periodRequested,periodDeleted,periodBilling].some(x=>x.error))return json({error:"Closure audit unavailable."},503);
 const records=closures.data||[];
 const evidence=records.length?await s.db.from("gl_account_closure_subscriptions").select("user_id,subscription_id,plan_kind,status,observed_at",{count:"exact"}).in("user_id",records.map(r=>r.user_id)).limit(1000):{data:[],count:0,error:null};
 if(evidence.error)return json({error:"Closure evidence unavailable."},503);
 const rows:{user_id:string;subscription_id:string;plan_kind:string;status:string;observed_at:string|null}[]=evidence.data||[];const complete=evidence.count!==null&&evidence.count===rows.length;
 let stripeAvailable=true;
 const verified=new Map<string,string>();
 try{
  const stripe=closureStripe();
  // Read-only live Stripe recheck. No cancellation action is exposed here.
  let scanned=0;for await(const sub of stripe.subscriptions.list({status:"all",limit:100})){
   if(++scanned>3000)throw Error("Reconciliation capacity exceeded");
   if(!sub.livemode)throw Error("Unexpected Stripe mode");
   verified.set(sub.id,sub.status);
   // Include late server-attributed subscriptions even if an audit event is delayed.
   const owner=sub.metadata?.app==="gym_log_trainers"?sub.metadata.trainer_id:sub.metadata?.app==="gym_log_ai_live"?sub.metadata.user_id:null;
   if(owner&&records.some(x=>x.user_id===owner)&&!rows.some(x=>x.user_id===owner&&x.subscription_id===sub.id)){
    rows.push({user_id:owner,subscription_id:sub.id,plan_kind:sub.metadata.app==="gym_log_trainers"?"trainer":sub.metadata.mode==="trainer"?"trainer_ai":"pro_plus",status:sub.status,observed_at:null});
   }
  }
 }catch{stripeAvailable=false;verified.clear();}
 const result=records.map(r=>{
  const subscriptions=rows.filter(x=>x.user_id===r.user_id).map(x=>({...x,liveStatus:verified.get(x.subscription_id)??null}));
  const stopped=complete&&Boolean(r.billing_stopped_at)&&stripeAvailable&&subscriptions.every(x=>x.liveStatus==="canceled"||x.liveStatus==="incomplete_expired");
  return {id:r.user_id,requestedAt:r.requested_at,deletedAt:r.deleted_at,billingStoppedAt:r.billing_stopped_at,lastAttemptAt:r.last_attempt_at,lastFailure:r.last_failure,accountKind:r.account_kind,emailStatus:r.owner_email_status,emailSentAt:r.owner_email_sent_at,subscriptions,verifiedStopped:stopped,attention:!r.deleted_at||!stopped};
 });
 return json({asOf:new Date().toISOString(),stripeAvailable,range,scope,total:total.count,matched:closures.count,deleted:deleted.count,pending:pending.count,period:{requested:periodRequested.count,deleted:periodDeleted.count,billingStopped:periodBilling.count},shown:result.length,records:result,complete});
 }catch{return json({error:"Account closure audit unavailable."},503);}
}

export async function POST(req:Request){try{
 const s=await ownerSession(req);if(!s?.access.admin||s.environment!=="production")return json({error:"Owner access required."},403);
 const body=await req.json().catch(()=>null);
 if(body?.confirm!=="RETRY_CLOSURE_EMAIL"||typeof body.id!=="string"||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(body.id))return json({error:"Invalid notification request."},400);
 const ok=await sendClosureOwnerEmail(s.db,body.id);
 return ok?json({ok:true}):json({error:"Notification not confirmed; review delivery status before retrying."},409);
 }catch{return json({error:"Notification unavailable."},503);}}
