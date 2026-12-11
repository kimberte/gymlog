import Stripe from "stripe";
import {verifyPaidAiInvoice} from "../../../lib/aiLiveBilling";
import {INDIVIDUAL_PRO} from "../../../lib/individualProPlan";
import {stopLateClosedSubscription,stopDependentTrainerAi} from "../../../lib/accountBillingClosure";
import {createClient} from "@supabase/supabase-js";

export const runtime="nodejs";
export const dynamic="force-dynamic";
export const maxDuration=60;
const eventTypes=new Set(["checkout.session.completed","checkout.session.async_payment_succeeded","checkout.session.async_payment_failed","customer.subscription.created","customer.subscription.updated","customer.subscription.deleted","customer.subscription.paused","customer.subscription.resumed","invoice.paid","invoice.payment_failed","invoice.payment_action_required","invoice.finalization_failed"]);
const response=(body:string,status=200)=>new Response(body,{status,headers:{"Cache-Control":"no-store"}});
const idOf=(v:string|{id:string}|null|undefined)=>typeof v==="string"?v:v?.id??null;
const iso=(v:number|null|undefined)=>v?new Date(v*1000).toISOString():null;
const isMode=(v:unknown):v is "individual"|"trainer"=>v==="individual"||v==="trainer";
function config(){
 const live=process.env.VERCEL_ENV==="production"&&process.env.GYMLOG_AI_LIVE_WEBHOOK_ENABLED==="true";
 const sandbox=process.env.VERCEL_ENV==="preview"&&process.env.VERCEL_GIT_COMMIT_REF==="preview/ai-builder-v1"&&process.env.GYMLOG_AI_TEST_ENABLED==="true";
 if(!live&&!sandbox)return null;
 const key=live?process.env.STRIPE_SECRET_KEY:process.env.GYMLOG_AI_SANDBOX_STRIPE_KEY;
 const secret=live?process.env.GYMLOG_AI_LIVE_WEBHOOK_SECRET:process.env.GYMLOG_AI_SANDBOX_WEBHOOK_SECRET;
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL,service=process.env.SUPABASE_SERVICE_ROLE_KEY;
 const individual=live?INDIVIDUAL_PRO.price:"price_1UkUo3H9kXz57LDNdNubpb5K";
 const trainer=live?process.env.GYMLOG_AI_LIVE_TRAINER_PRICE_ID:"price_1UkUo5H9kXz57LDNu15ar0eS";
 if(!key||!(live?/^[sr]k_live_/:/^[sr]k_test_/).test(key)||!secret?.startsWith("whsec_")||!individual?.startsWith("price_")||!trainer?.startsWith("price_")||individual===trainer||url!=="https://nhqzdmivnfxjkokxqxqf.supabase.co"||!service)return null;
 return {live,environment:live?"live":"sandbox",app:live?"gym_log_ai_live":"gym_log_ai_sandbox",table:live?"gl_ai_live_billing":"gl_ai_sandbox_billing",plans:{individual:{price:individual,amount:live?INDIVIDUAL_PRO.amount:599},trainer:{price:trainer,amount:999}},secret,key,url,service};
}
export async function POST(req:Request){
 const cfg=config();if(!cfg)return response("AI billing webhook not configured",503);
 const signature=req.headers.get("stripe-signature");if(!signature)return response("Signature required",400);
 const reader=req.body?.getReader();if(!reader)return response("Body required",400);
 let size=0;const chunks:Uint8Array[]=[];
 try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>1048576){await reader.cancel();return response("Payload too large",413);}chunks.push(value);}}catch{return response("Invalid body",400);}
 const stripe=new Stripe(cfg.key,{timeout:12000,maxNetworkRetries:0});
 let event:Stripe.Event;
 try{event=stripe.webhooks.constructEvent(Buffer.concat(chunks),signature,cfg.secret);}catch{return response("Invalid signature",400);}
 if(event.livemode!==cfg.live)return response("Mode mismatch",400);
 if(!eventTypes.has(event.type))return response("Ignored");
 try{
  let customer:string|null=null,app:string|undefined;
  if(event.type.startsWith("checkout.session.")){const o=event.data.object as Stripe.Checkout.Session;customer=idOf(o.customer);app=o.metadata?.app;}
  else if(event.type.startsWith("customer.subscription.")){const o=event.data.object as Stripe.Subscription;customer=idOf(o.customer);app=o.metadata?.app;}
  else if(event.type.startsWith("invoice.")){const o=event.data.object as Stripe.Invoice;customer=idOf(o.customer);app=o.parent?.subscription_details?.metadata?.app;}
  if(!customer)return app===cfg.app?response("AI customer missing",503):response("Ignored");
  const db=createClient(cfg.url,cfg.service,{auth:{persistSession:false,autoRefreshToken:false}});
  if(cfg.live&&app===cfg.app){
   let user:string|undefined,subscription:string|null=null;
   if(event.type.startsWith("checkout.session.")){const x=event.data.object as Stripe.Checkout.Session;user=x.metadata?.user_id;subscription=idOf(x.subscription);}
   else if(event.type.startsWith("customer.subscription.")){const x=event.data.object as Stripe.Subscription;user=x.metadata?.user_id;subscription=x.id;}
   else if(event.type.startsWith("invoice.")){const x=event.data.object as Stripe.Invoice;user=x.parent?.subscription_details?.metadata?.user_id;subscription=idOf(x.parent?.subscription_details?.subscription);}
   if(user&&subscription&&await stopLateClosedSubscription(db,stripe,user,subscription,customer))return response("Closed account billing stopped");
  }
  const mapping=await db.from(cfg.table).select("user_id,mode,customer_id").eq("customer_id",customer).maybeSingle();
  if(mapping.error)throw mapping.error;
  if(!mapping.data)return app===cfg.app?response("AI customer not recorded",503):response("Ignored");
  const {user_id:user,mode}=mapping.data;
  if(!isMode(mode))throw Error("Invalid mapped plan");
  const expected=cfg.plans[mode];
  const matches=(m:Stripe.Metadata|null|undefined)=>m?.app===cfg.app&&m.user_id===user&&m.mode===mode;
  const observed=new Date().toISOString();
  const cust=await stripe.customers.retrieve(customer);
  if(cust.deleted||cust.livemode!==cfg.live||!matches(cust.metadata))throw Error("Unexpected AI customer");
  const list=await stripe.subscriptions.list({customer,status:"all",limit:100});
  if(list.has_more||list.data.some(s=>s.livemode!==cfg.live||!matches(s.metadata)||s.items.data.length!==1||!((s.items.data[0].price.id===expected.price&&s.items.data[0].price.unit_amount===expected.amount)||(cfg.live&&mode==="individual"&&["canceled","incomplete_expired"].includes(s.status)&&s.items.data[0].price.id===INDIVIDUAL_PRO.legacyAiPrice&&s.items.data[0].price.unit_amount===599))||s.items.data[0].price.currency!=="usd"||s.items.data[0].price.recurring?.interval!=="month"||s.items.data[0].price.recurring?.interval_count!==1||s.items.data[0].quantity!==1))throw Error("Unexpected AI subscriptions");
  const active=list.data.filter(s=>!["canceled","incomplete_expired"].includes(s.status));
  if(active.length>1)throw Error("Duplicate AI subscriptions");
  const sub=active[0]??list.data.sort((a,b)=>b.created-a.created)[0];
  if(!sub)return response("No subscription yet",503);
  const item=sub.items.data[0],invoiceId=idOf(sub.latest_invoice);
  const invoice=invoiceId?await stripe.invoices.retrieve(invoiceId):null;
  if(invoice&&(invoice.livemode!==cfg.live||idOf(invoice.customer)!==customer||idOf(invoice.parent?.subscription_details?.subscription)!==sub.id))throw Error("Unexpected AI invoice");
  // This is an observational snapshot only. Access remains gated by a fresh paid invoice and the generation ledger.
  const result=await db.rpc("gl_ai_record_billing_event",{p_environment:cfg.environment,p_event:event.id,p_type:event.type,p_user:user,p_mode:mode,p_customer:customer,p_subscription:sub.id,p_status:sub.status,p_start:iso(item.current_period_start),p_end:iso(item.current_period_end),p_cancel:iso(sub.cancel_at),p_cancel_end:sub.cancel_at_period_end,p_invoice:invoiceId,p_invoice_status:invoice?.status??null,p_observed:observed});
  if(result.error||!result.data?.ok)throw Error("Snapshot not stored");
  if(cfg.live&&mode==="individual"&&user!==process.env.GYMLOG_OWNER_ID&&sub.status==="active"&&invoiceId&&item.current_period_start&&item.current_period_end){try{const proof=await verifyPaidAiInvoice(stripe,sub,customer,expected,item.current_period_start,item.current_period_end,invoiceId);if(proof)await db.from("gl_activation_milestones").upsert({user_id:user,stage:"pro_paid"},{onConflict:"user_id,stage",ignoreDuplicates:true});}catch{/* telemetry is not billing fulfillment */}}
  if(cfg.live&&mode==="trainer"&&!["canceled","incomplete_expired"].includes(sub.status)){
   const [p,b]=await Promise.all([db.from("trainer_profiles").select("subscription_status,trial_ends_at").eq("user_id",user).maybeSingle(),db.from("trainer_billing").select("stripe_subscription_id,status").eq("trainer_id",user).maybeSingle()]);
   if(p.error||b.error)throw Error("Trainer membership unavailable");
   if(p.data?.subscription_status!=="complimentary"){
    let cutoff:number|null=null;
    if(b.data?.stripe_subscription_id){const base=await stripe.subscriptions.retrieve(b.data.stripe_subscription_id);if(!base.livemode||base.metadata?.app!=="gym_log_trainers"||base.metadata.trainer_id!==user)throw Error("Trainer membership mismatch");cutoff=["canceled","incomplete_expired"].includes(base.status)?Math.floor(Date.now()/1000):base.cancel_at??(base.cancel_at_period_end?base.items.data[0]?.current_period_end:null);}
    else cutoff=p.data?.trial_ends_at?Math.floor(Date.parse(p.data.trial_ends_at)/1000):Math.floor(Date.now()/1000);
    if(cutoff!==null&&Number.isFinite(cutoff))await stopDependentTrainerAi(db,stripe,user,cutoff);
   }
  }
  return response("ok");
 }catch{console.error("AI billing reconciliation failed",event.id,event.type);return response("Reconciliation failed",503);}
}
