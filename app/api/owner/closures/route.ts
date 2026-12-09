import {NextResponse} from "next/server";
import {ownerSession} from "../../../lib/ownerSession";
import {closureStripe} from "../../../lib/accountBillingClosure";
export const runtime="nodejs";export const dynamic="force-dynamic";export const maxDuration=60;
const json=(v:unknown,status=200)=>NextResponse.json(v,{status,headers:{"Cache-Control":"private, no-store"}});
export async function GET(req:Request){try{
 const s=await ownerSession(req);if(!s?.access.admin)return json({error:"Owner access required."},403);
 const [closures,evidence,deleted,attention]=await Promise.all([
 s.db.from("gl_account_closures").select("*",{count:"exact"}).order("requested_at",{ascending:false}).limit(100),
 s.db.from("gl_account_closure_subscriptions").select("user_id,subscription_id,plan_kind,status,observed_at",{count:"exact"}).limit(1000),
 s.db.from("gl_account_closures").select("user_id",{head:true,count:"exact"}).not("deleted_at","is",null),
 s.db.from("gl_account_closures").select("user_id",{head:true,count:"exact"}).is("deleted_at",null)]);
 if([closures,evidence,deleted,attention].some(x=>x.error))return json({error:"Closure audit unavailable."},503);
 const records=closures.data||[],rows=evidence.data||[];
 const complete=evidence.count!==null&&evidence.count===rows.length;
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
  return {id:r.user_id,requestedAt:r.requested_at,deletedAt:r.deleted_at,billingStoppedAt:r.billing_stopped_at,lastAttemptAt:r.last_attempt_at,lastFailure:r.last_failure,subscriptions,verifiedStopped:stopped,attention:!r.deleted_at||!stopped};
 });
 return json({asOf:new Date().toISOString(),stripeAvailable,total:closures.count,deleted:deleted.count,pending:attention.count,shown:result.length,records:result,complete});
 }catch{return json({error:"Account closure audit unavailable."},503);}
}
