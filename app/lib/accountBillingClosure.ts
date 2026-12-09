import "server-only";
import Stripe from "stripe";
import type {SupabaseClient} from "@supabase/supabase-js";
export type BillingScope="individual"|"trainer"|"trainer_ai"|"all";
type DB=SupabaseClient;
const products:Record<string,"pro"|"pro_plus"|"trainer"|"trainer_ai">={
 prod_U2VK87KRolmqVe:"pro",prod_Vm97fSVaxj8At7:"pro_plus",prod_VflJteJdKHMVAd:"trainer",prod_VflJTOBo5fRQHs:"trainer",prod_Vm97YJ6XmENjJK:"trainer_ai"
};
const label={pro:"Individual Pro",pro_plus:"Individual Pro+",trainer:"Trainer membership",trainer_ai:"Trainer AI add-on"};
const id=(v:string|{id:string}|null|undefined)=>typeof v==="string"?v:v?.id??null;
const ended=(s:Stripe.Subscription)=>["canceled","incomplete_expired"].includes(s.status);
const belongs=(p:string,scope:BillingScope)=>scope==="all"||scope==="individual"&&(p==="pro"||p==="pro_plus")||scope==="trainer"&&(p==="trainer"||p==="trainer_ai")||scope==="trainer_ai"&&p==="trainer_ai";
const category=(s:Stripe.Subscription)=>s.items.data.length===1?products[id(s.items.data[0].price.product)||""]:undefined;
const period=(s:Stripe.Subscription)=>s.items.data[0]?.current_period_end||0;
const endAt=(s:Stripe.Subscription)=>s.cancel_at??(s.cancel_at_period_end?period(s):null);
export function closureStripe(){
 const key=process.env.STRIPE_SECRET_KEY;
 if(process.env.VERCEL_ENV!=="production"||!/^[sr]k_live_/.test(key||""))throw Error("Live billing verification unavailable");
 return new Stripe(key!,{timeout:12000,maxNetworkRetries:0});
}
export async function accountClosing(db:DB,user:string){
 const r=await db.from("gl_account_closures").select("user_id").eq("user_id",user).maybeSingle();
 if(r.error)throw r.error;return !!r.data;
}
type Person={id:string;email?:string|null;email_confirmed_at?:string|null};
export async function findAccountBilling(db:DB,stripe:Stripe,user:Person){
 // profiles.stripe_customer_id is user-writable: NEVER use it as authority.
 const [legacy,trainer,ai]=await Promise.all([
 db.from("subscriptions").select("stripe_subscription_id,status").eq("user_id",user.id).maybeSingle(),
 db.from("trainer_billing").select("stripe_customer_id,stripe_subscription_id,checkout_lease_until").eq("trainer_id",user.id).maybeSingle(),
 db.from("gl_ai_live_billing").select("customer_id,mode,lease_until").eq("user_id",user.id)]);
 if(legacy.error||trainer.error||ai.error)throw Error("Billing mapping unavailable");
 const known=new Set<string>();const direct=new Set<string>();
 if(legacy.data?.stripe_subscription_id)direct.add(legacy.data.stripe_subscription_id);
 if(trainer.data?.stripe_subscription_id)direct.add(trainer.data.stripe_subscription_id);
 if(trainer.data?.stripe_customer_id)known.add(trainer.data.stripe_customer_id);
 for(const row of ai.data||[])if(row.customer_id)known.add(row.customer_id);
 // Enumerate Stripe directly, rather than trusting one overwritten legacy subscription record.
 const found:Stripe.Subscription[]=[];const unresolvedLegacy:Stripe.Subscription[]=[];let count=0;
 for await(const s of stripe.subscriptions.list({status:"all",limit:100})){
  if(++count>3000)throw Error("Billing account requires manual reconciliation");
  if(!s.livemode)throw Error("Unexpected billing mode");
  const customer=id(s.customer),kind=category(s);
  const serverOwned=(s.metadata?.app==="gym_log_trainers"&&s.metadata.trainer_id===user.id)||(s.metadata?.app==="gym_log_ai_live"&&s.metadata.user_id===user.id);
  if(direct.has(s.id)||serverOwned||(customer&&known.has(customer))){
   if(!kind)throw Error("Unrecognized subscription on mapped customer");
   // Do not allow user-editable reference fields to authorize a cancellation.
   if(kind==="pro"&&!ended(s)){
    const sessions=await stripe.checkout.sessions.list({subscription:s.id,limit:100});
    if(sessions.has_more||!sessions.data.some(x=>x.livemode&&x.client_reference_id===user.id&&x.status==="complete"&&id(x.customer)===customer&&!!user.email_confirmed_at&&!!user.email&&x.customer_details?.email?.toLowerCase()===user.email.toLowerCase()))throw Error("Legacy subscription ownership needs review");
   }
   if(kind!=="pro"&&!serverOwned)throw Error("Subscription ownership needs review");
   found.push(s);if(customer)known.add(customer);
  }else if(kind==="pro"&&!ended(s))unresolvedLegacy.push(s);
 }
 if([...direct].some(x=>!found.some(s=>s.id===x)))throw Error("Missing mapped subscription");
 // Discover unrecorded legacy payments and open sessions, including sessions created before closure.
 const sessions:Stripe.Checkout.Session[]=[];count=0;
 for await(const x of stripe.checkout.sessions.list({limit:100})){
  if(++count>5000)throw Error("Checkout history requires manual reconciliation");
  if(!x.livemode||x.mode!=="subscription")continue;
  const customer=id(x.customer);
  if(x.client_reference_id!==user.id&&!(customer&&known.has(customer)))continue;
  const items=await stripe.checkout.sessions.listLineItems(x.id,{limit:100});
  if(items.has_more||items.data.length!==1)throw Error("Checkout requires billing review");
  const kind=products[id(items.data[0]?.price?.product)||""];
  if(!kind)throw Error("Unrecognized checkout on account");
  if(x.status==="open")sessions.push(x);
  if(x.status==="complete"&&id(x.subscription)&&!found.some(s=>s.id===id(x.subscription))){
   const s=await stripe.subscriptions.retrieve(id(x.subscription)!);
   if(!s.livemode||category(s)!==kind||id(s.customer)!==customer)throw Error("Checkout ownership mismatch");
   // The signed Stripe reference is corroborated by the verified account email for unrecorded legacy purchases.
   if(kind==="pro"&&(!user.email_confirmed_at||!user.email||x.customer_details?.email?.toLowerCase()!==user.email.toLowerCase()))throw Error("Unlinked legacy checkout needs review");
   if(kind!=="pro"&&!((s.metadata?.app==="gym_log_trainers"&&s.metadata.trainer_id===user.id)||(s.metadata?.app==="gym_log_ai_live"&&s.metadata.user_id===user.id)))throw Error("Unlinked checkout needs review");
   found.push(s);if(customer)known.add(customer);
  }
 }
 // A pre-existing unlinked legacy charge must not disappear behind a false "no subscriptions" result.
 // Email is a review signal only, never sufficient authority to cancel someone else's Stripe payment.
 let unlinkedLegacy=false;
 if(user.email_confirmed_at&&user.email){
  for(const s of unresolvedLegacy.filter(s=>!found.some(x=>x.id===s.id))){
   const customer=id(s.customer);if(!customer)throw Error("Legacy customer missing");
   const cust=await stripe.customers.retrieve(customer);
   if(!cust.deleted&&cust.email?.toLowerCase()===user.email.toLowerCase())unlinkedLegacy=true;
  }
 }
 const busy=Boolean(trainer.data?.checkout_lease_until&&Date.parse(trainer.data.checkout_lease_until)>Date.now())||(ai.data||[]).some(x=>x.lease_until&&Date.parse(x.lease_until)>Date.now());
 return {subscriptions:found,sessions,busy,unlinkedLegacy};
}
export function describeBilling(s:Stripe.Subscription){
 const kind=category(s)!;return {kind,label:label[kind],status:s.status,renews:!ended(s)&&!endAt(s),endsAt:ended(s)?s.ended_at?new Date(s.ended_at*1000).toISOString():null:endAt(s)?new Date(endAt(s)!*1000).toISOString():null,periodEnd:period(s)?new Date(period(s)*1000).toISOString():null};
}
async function recordClosureSubscriptions(db:DB,user:string,subs:Stripe.Subscription[]){
 if(!subs.length)return;
 const rows=subs.map(s=>({user_id:user,subscription_id:s.id,plan_kind:category(s)!,status:s.status,observed_at:new Date().toISOString()}));
 const r=await db.from("gl_account_closure_subscriptions").upsert(rows,{onConflict:"user_id,subscription_id"});
 if(r.error)throw Error("Could not record cancellation evidence");
}
export async function stopAccountBilling(db:DB,stripe:Stripe,user:Person,scope:BillingScope,immediate=false){
 const before=await findAccountBilling(db,stripe,user);
 const audit=immediate&&scope==="all"&&await accountClosing(db,user.id);
 if(audit)await recordClosureSubscriptions(db,user.id,before.subscriptions);
 if(before.busy)throw Error("A checkout is in progress. Retry cancellation shortly.");
 if(before.unlinkedLegacy&&(scope==="all"||scope==="individual"))throw Error("An older individual subscription requires billing review.");
 for(const x of before.sessions){
  const items=await stripe.checkout.sessions.listLineItems(x.id,{limit:100});
  const kind=products[id(items.data[0]?.price?.product)||""];
  if(!kind||items.has_more||items.data.length!==1)throw Error("Checkout requires review");
  if(belongs(kind,scope)){try{await stripe.checkout.sessions.expire(x.id);}catch{const current=await stripe.checkout.sessions.retrieve(x.id);if(current.status==="open")throw Error("Checkout could not be expired");}}
 }
 // Re-read after expiration: payment may have completed concurrently.
 const next=await findAccountBilling(db,stripe,user);
 if(audit)await recordClosureSubscriptions(db,user.id,next.subscriptions);
 if(next.busy)throw Error("A checkout is in progress. Retry cancellation shortly.");
 if(next.unlinkedLegacy&&(scope==="all"||scope==="individual"))throw Error("An older individual subscription requires billing review.");
 const selected=next.subscriptions.filter(s=>!ended(s)&&belongs(category(s)!,scope));
 const trainerEnds=selected.filter(s=>category(s)==="trainer").map(s=>Math.min(period(s)||Date.now()/1000,endAt(s)??Infinity));
 const cutoff=trainerEnds.length?Math.min(...trainerEnds):Infinity;
 for(const s of selected){
  const when=Math.min(period(s)||0,endAt(s)??Infinity,category(s)==="trainer_ai"?cutoff:Infinity);
  if(immediate||when<=Date.now()/1000||["incomplete","unpaid","past_due","paused"].includes(s.status)){
   await stripe.subscriptions.cancel(s.id,{invoice_now:false,prorate:false});
  }else if(!endAt(s)||endAt(s)!>when){
   await stripe.subscriptions.update(s.id,{cancel_at:Math.floor(when),proration_behavior:"none"});
  }
 }
 const after=await findAccountBilling(db,stripe,user);
 if(audit)await recordClosureSubscriptions(db,user.id,after.subscriptions);
 if(after.busy||(after.unlinkedLegacy&&(scope==="all"||scope==="individual"))||after.subscriptions.some(s=>belongs(category(s)!,scope)&&!ended(s)&&(immediate||!endAt(s)||category(s)==="trainer_ai"&&endAt(s)!>cutoff)))throw Error("Cancellation could not be verified");
 for(const x of after.sessions){
  const items=await stripe.checkout.sessions.listLineItems(x.id,{limit:100});
  if(belongs(products[id(items.data[0]?.price?.product)||""],scope))throw Error("A checkout is still open");
 }
 return after.subscriptions.filter(s=>belongs(category(s)!,scope)).map(describeBilling);
}
// A trainer who cancels in Stripe directly must not keep a renewing AI add-on.
export async function stopDependentTrainerAi(db:DB,stripe:Stripe,trainer:string,cutoff:number){
 const row=await db.from("gl_ai_live_billing").select("customer_id").eq("user_id",trainer).eq("mode","trainer").maybeSingle();
 if(row.error)throw row.error;if(!row.data?.customer_id)return;
 const customer=row.data.customer_id;
 for await(const x of stripe.checkout.sessions.list({customer,status:"open",limit:100})){
  if(x.mode!=="subscription")continue;
  if(x.metadata?.app!=="gym_log_ai_live"||x.metadata.user_id!==trainer||x.metadata.mode!=="trainer")throw Error("Unexpected AI checkout");
  try{await stripe.checkout.sessions.expire(x.id);}catch{const current=await stripe.checkout.sessions.retrieve(x.id);if(current.status==="open")throw Error("AI checkout still open");}
 }
 for await(const s of stripe.subscriptions.list({customer,status:"all",limit:100})){
  if(ended(s))continue;
  if(!s.livemode||category(s)!=="trainer_ai"||s.metadata?.app!=="gym_log_ai_live"||s.metadata.user_id!==trainer||s.metadata.mode!=="trainer")throw Error("AI subscription ownership mismatch");
  const when=Math.min(cutoff,period(s)||0,endAt(s)??Infinity);
  if(when<=Date.now()/1000)await stripe.subscriptions.cancel(s.id,{invoice_now:false,prorate:false});
  else if(!endAt(s)||endAt(s)!>when)await stripe.subscriptions.update(s.id,{cancel_at:Math.floor(when),proration_behavior:"none"});
 }
}

// Called only after signature verification. Close the exact subscription from the
// event, never another customer or plan, and never issue an unrequested refund.
export async function stopLateClosedSubscription(db:DB,stripe:Stripe,user:string,subscription:string,customer:string|null){
 if(!/^[0-9a-f-]{36}$/i.test(user)||!await accountClosing(db,user))return false;
 const s=await stripe.subscriptions.retrieve(subscription);
 if(!s.livemode||!category(s)||!customer||id(s.customer)!==customer)throw Error("Late closure subscription needs review");
 const kind=category(s);
 if(kind!=="pro"&&!((s.metadata?.app==="gym_log_trainers"&&s.metadata.trainer_id===user)||(s.metadata?.app==="gym_log_ai_live"&&s.metadata.user_id===user)))throw Error("Late closure metadata mismatch");
 await recordClosureSubscriptions(db,user,[s]);
 if(!ended(s))await stripe.subscriptions.cancel(s.id,{invoice_now:false,prorate:false});
 const checked=await stripe.subscriptions.retrieve(s.id);
 if(!ended(checked))throw Error("Late closure cancellation not verified");
 await recordClosureSubscriptions(db,user,[checked]);
 console.info("Closed account: late subscription stopped",s.id);
 return true;
}
