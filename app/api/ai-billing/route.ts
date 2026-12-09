import {NextResponse} from "next/server";
import Stripe from "stripe";
import {session} from "../../lib/aiBuilderServer";
export const runtime="nodejs";export const dynamic="force-dynamic";
const plans={individual:{price:"price_1UkUo3H9kXz57LDNdNubpb5K",amount:599},trainer:{price:"price_1UkUo5H9kXz57LDNu15ar0eS",amount:999}} as const;
type Mode=keyof typeof plans;
type Owner=NonNullable<Awaited<ReturnType<typeof session>>>;
const app="gym_log_ai_sandbox";
const json=(d:unknown,status=200)=>NextResponse.json(d,{status,headers:{"Cache-Control":"private, no-store"}});
const validMode=(v:unknown):v is Mode=>v==="trainer"||v==="individual";
function configured(){return process.env.VERCEL_ENV==="preview"&&process.env.VERCEL_GIT_COMMIT_REF==="preview/ai-builder-v1"&&/^[sr]k_test_/.test(process.env.GYMLOG_AI_SANDBOX_STRIPE_KEY||"")&&Boolean(process.env.VERCEL_URL);}
function client(){if(!configured())throw Error("Sandbox key not configured");return new Stripe(process.env.GYMLOG_AI_SANDBOX_STRIPE_KEY!,{timeout:20000,maxNetworkRetries:0});}
const url=(mode:Mode,billing?:string)=>"https://"+process.env.VERCEL_URL+"/ai-upgrade?mode="+mode+(billing?"&billing="+billing:"");
function metadata(s:Owner,mode:Mode){return {app,user_id:s.user.id,mode};}
function matches(m:Stripe.Metadata|null|undefined,s:Owner,mode:Mode){return m?.app===app&&m.user_id===s.user.id&&m.mode===mode;}
async function verifyPrice(stripe:Stripe,mode:Mode){const p=await stripe.prices.retrieve(plans[mode].price);if(p.livemode||!p.active||p.currency!=="usd"||p.unit_amount!==plans[mode].amount||p.recurring?.interval!=="month"||p.recurring.interval_count!==1||p.tax_behavior!=="exclusive")throw Error("Sandbox price mismatch");}
async function verifyCustomer(stripe:Stripe,s:Owner,mode:Mode,customer:string){const c=await stripe.customers.retrieve(customer);if(c.deleted||c.livemode||!matches(c.metadata,s,mode))throw Error("Invalid sandbox customer");}
async function readSubscriptions(stripe:Stripe,s:Owner,mode:Mode,customer:string){await verifyCustomer(stripe,s,mode,customer);const list=await stripe.subscriptions.list({customer,status:"all",limit:100});if(list.has_more||list.data.some(x=>x.livemode||!matches(x.metadata,s,mode)||x.items.data.length!==1||x.items.data[0].price.id!==plans[mode].price||x.items.data[0].quantity!==1))throw Error("Sandbox subscription needs review");const nonterminal=list.data.filter(x=>!["canceled","incomplete_expired"].includes(x.status));if(nonterminal.length>1)throw Error("Duplicate sandbox subscriptions");return nonterminal[0]||null;}
async function row(s:Owner,mode:Mode){const r=await s.db.from("gl_ai_sandbox_billing").select("customer_id").eq("user_id",s.user.id).eq("mode",mode).maybeSingle();if(r.error)throw r.error;return r.data?.customer_id as string|null||null;}
function billingDiagnostic(error:unknown,stage:string){
 const e=error as {type?:string;code?:string;statusCode?:number};
 if(stage==="price"){
  if(e?.type==="StripeAuthenticationError"||e?.statusCode===401)return "Stripe rejected the sandbox API key. Check that the key is active and belongs to Gym Log App sandbox.";
  if(e?.type==="StripePermissionError"||e?.statusCode===403)return "The sandbox key lacks permission to read Stripe Prices.";
  if(e?.code==="resource_missing"||e?.statusCode===404)return "The configured test key cannot find the Gym Log sandbox price. Check that the key was created in Gym Log App sandbox, not the live account's test mode or another sandbox.";
  return "Unable to verify the sandbox price. Check the sandbox account, price settings or Stripe availability.";
 }
 if(stage==="ledger")return "Sandbox billing database lookup failed.";
 if(stage==="subscription")return "Sandbox customer or subscription lookup failed.";
 return "Sandbox owner-session verification failed.";
}
export async function GET(req:Request){
 let stage="session";
 try{
  const s=await session(req);if(!s?.access.admin)return json({error:"Owner test access required."},403);
  const mode=new URL(req.url).searchParams.get("mode");if(!validMode(mode))return json({error:"Invalid plan."},400);
  if(!configured())return json({configured:false,active:false,status:"Sandbox API key required"});
  stage="price";const stripe=client();await verifyPrice(stripe,mode);
  stage="ledger";const customer=await row(s,mode);
  stage="subscription";const sub=customer?await readSubscriptions(stripe,s,mode,customer):null;const end=sub?.items.data[0]?.current_period_end;
  return json({configured:true,active:Boolean(sub),status:sub?.status||"Not subscribed",periodEnd:end?new Date(end*1000).toISOString():null,cancelAtEnd:Boolean(sub?.cancel_at_period_end||(sub?.cancel_at&&end&&sub.cancel_at===end)),cancelAt:sub?.cancel_at?new Date(sub.cancel_at*1000).toISOString():null,paidAccess:Boolean(sub?.status==="active"&&end&&Math.min(end,sub.cancel_at??end)>Date.now()/1000),preview:true});
 }catch(error){console.warn("AI sandbox billing GET failed at stage:",stage);return json({error:billingDiagnostic(error,stage)+" No production billing changes."},503);}
}
export async function POST(req:Request){let lease:string|null=null,s:Owner|null=null,mode:Mode|null=null;try{
 s=await session(req);if(!s?.access.admin)return json({error:"Owner test access required."},403);if(!configured())return json({error:"A separate sandbox Stripe API key is required."},503);
 const reader=req.body?.getReader();if(!reader)return json({error:"Missing request."},400);const chunks:Uint8Array[]=[];let size=0;for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>512){await reader.cancel();return json({error:"Request too large."},413);}chunks.push(value);}
 const body=JSON.parse(Buffer.concat(chunks).toString("utf8"));if(!validMode(body.mode)||!["checkout","portal"].includes(body.action))return json({error:"Invalid billing request."},400);mode=body.mode as Mode;
 if(!s.access[mode])return json({error:"Test plan access required."},403);
 if(mode==="trainer"){const {data:p,error:pe}=await s.db.from("trainer_profiles").select("subscription_status,trial_ends_at,trial_terms_accepted_at").eq("user_id",s.user.id).maybeSingle();if(pe)throw pe;const {data:b,error:be}=await s.db.from("trainer_billing").select("status,plan,current_period_end,risk_hold,stripe_subscription_id").eq("trainer_id",s.user.id).maybeSingle();if(be)throw be;const future=(v:string|null|undefined)=>Boolean(v&&Date.parse(v)>Date.now());const allowed=p?.subscription_status==="complimentary"||!b?.risk_hold&&(b?.stripe_subscription_id?["active","trialing"].includes(b.status)&&future(b.current_period_end)&&["coach","growing_coach"].includes(b.plan):p?.subscription_status==="trialing"&&Boolean(p.trial_terms_accepted_at)&&future(p.trial_ends_at));if(!allowed)return json({error:"An active trainer membership is required for the add-on."},403);}
 const stripe=client();await verifyPrice(stripe,mode);
 const created=await s.db.from("gl_ai_sandbox_billing").upsert({user_id:s.user.id,mode},{onConflict:"user_id,mode",ignoreDuplicates:true});if(created.error)throw created.error;
 lease=crypto.randomUUID();const now=new Date().toISOString();const claimed=await s.db.from("gl_ai_sandbox_billing").update({lease_id:lease,lease_until:new Date(Date.now()+120000).toISOString()}).eq("user_id",s.user.id).eq("mode",mode).or("lease_until.is.null,lease_until.lt."+now).select("customer_id").maybeSingle();if(claimed.error)throw claimed.error;if(!claimed.data){lease=null;return json({error:"A sandbox billing request is already in progress."},409);}
 let customer=claimed.data.customer_id as string|null;
 if(!customer){if(body.action==="portal")return json({error:"No sandbox subscription yet."},409);
 const c=await stripe.customers.create({email:s.user.email,metadata:metadata(s,mode)},{idempotencyKey:"gl-ai-sandbox-customer-"+s.user.id+"-"+mode});
 if(c.livemode)throw Error("Unexpected live customer");customer=c.id;const saved=await s.db.from("gl_ai_sandbox_billing").update({customer_id:customer}).eq("user_id",s.user.id).eq("mode",mode).eq("lease_id",lease).select("customer_id").single();if(saved.error||saved.data?.customer_id!==customer)throw Error("Customer not saved");}
 const sub=await readSubscriptions(stripe,s,mode,customer);
 if(body.action==="portal"){if(!sub)return json({error:"No active sandbox subscription."},409);const portal=await stripe.billingPortal.sessions.create({customer,return_url:url(mode)});if(portal.livemode)throw Error("Unexpected live portal");return json({url:portal.url});}
 if(sub)return json({error:"Manage the existing sandbox subscription instead."},409);
 const open=await stripe.checkout.sessions.list({customer,status:"open",limit:100});if(open.has_more)throw Error("Too many open sessions");for(const c of open.data){if(c.livemode||c.mode!=="subscription"||!matches(c.metadata,s,mode)||!c.url)throw Error("Unknown sandbox checkout");return json({url:c.url});}
 // Sandbox Tax is pending. Do not modify live tax settings or charge real money.
 const checkout=await stripe.checkout.sessions.create({mode:"subscription",customer,line_items:[{price:plans[mode].price,quantity:1}],automatic_tax:{enabled:false},client_reference_id:s.user.id,metadata:metadata(s,mode),subscription_data:{metadata:metadata(s,mode)},success_url:url(mode,"success"),cancel_url:url(mode,"cancel"),expires_at:Math.floor(Date.now()/1000)+31*60},{idempotencyKey:"gl-ai-sandbox-checkout-"+lease});
 if(checkout.livemode||!checkout.url)throw Error("Invalid sandbox checkout");return json({url:checkout.url});
 }catch{return json({error:"Sandbox billing request failed. Check the test key, price, and portal settings."},503);}
 finally{if(s&&mode&&lease){try{await s.db.from("gl_ai_sandbox_billing").update({lease_id:null,lease_until:null}).eq("user_id",s.user.id).eq("mode",mode).eq("lease_id",lease);}catch{}}}
}
