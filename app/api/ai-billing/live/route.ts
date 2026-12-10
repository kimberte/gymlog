import {NextResponse} from "next/server";
import {accountClosing} from "../../../lib/accountBillingClosure";
import Stripe from "stripe";
import {eligibleTrainer,existingPro,existingProStatus,idOf,isLiveAiMode,liveAiEnabled,liveAiMatches,liveAiMetadata,liveAiPlan,liveAiSession,liveAiStripe,liveAiSubscriptions,ownerBillingPilot,readLivePaidPeriod,type LiveAiMode,type LiveAiSession} from "../../../lib/aiLiveBilling";
export const runtime="nodejs";export const dynamic="force-dynamic";export const maxDuration=60;
const json=(data:unknown,status=200)=>NextResponse.json(data,{status,headers:{"Cache-Control":"private, no-store"}});
const returnUrl=(mode:LiveAiMode,billing?:string,pilot=false)=>"https://www.gymlogapp.com/"+(pilot?"owner/ai-billing?mode=":"ai-upgrade?mode=")+mode+(billing?"&billing="+billing:"");
const safeLink=(v:string|null|undefined,kind:"checkout"|"billing")=>Boolean(v?.startsWith("https://"+kind+".stripe.com/"));
export async function GET(req:Request){
 if(process.env.VERCEL_ENV!=="production")return json({configured:false,active:false,status:"AI billing is not released."});
 try{
 const s=await liveAiSession(req);if(!s)return json({error:"Sign in required."},403);
 const mode=new URL(req.url).searchParams.get("mode");if(!isLiveAiMode(mode))return json({error:"Invalid plan."},400);
 const pilot=await ownerBillingPilot(s,mode);
 const row=await s.db.from("gl_ai_live_billing").select("customer_id").eq("user_id",s.user.id).eq("mode",mode).maybeSingle();if(row.error)throw row.error;
 if(!pilot&&!liveAiEnabled("checkout")&&!row.data?.customer_id)return json({configured:false,active:false,status:"Public checkout is disabled."});
 const stripe=liveAiStripe(),sub=row.data?.customer_id?await liveAiSubscriptions(stripe,s,mode,row.data.customer_id):null;
 const legacy=mode==="individual"&&!sub&&(pilot||liveAiEnabled("checkout"))?await existingProStatus(s,stripe):null;
 const period=(pilot||liveAiEnabled("generation"))?await readLivePaidPeriod(s,mode):null;
 const end=sub?.items.data[0]?.current_period_end;
 return json({legacy,configured:pilot||liveAiEnabled("checkout")||!!sub,active:!!sub,status:sub?.status??"Not subscribed",paidAccess:!!period,remaining:period?.remaining??0,periodEnd:end?new Date(end*1000).toISOString():null,cancelAt:sub?.cancel_at?new Date(sub.cancel_at*1000).toISOString():null,cancelAtEnd:Boolean(sub?.cancel_at_period_end||(sub?.cancel_at&&sub.cancel_at===end))});
 }catch{return json({error:"AI billing status unavailable."},503);}
}
export async function POST(req:Request){
 if(process.env.VERCEL_ENV!=="production")return json({error:"Live AI billing is not released."},503);
 let s:LiveAiSession|null=null,mode:LiveAiMode|null=null,lease:string|null=null;
 try{
 s=await liveAiSession(req);if(!s)return json({error:"Sign in required."},403);
 const reader=req.body?.getReader();if(!reader)return json({error:"Body required."},400);const chunks:Uint8Array[]=[];let size=0;
 for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>512){await reader.cancel();return json({error:"Request too large."},413);}chunks.push(value);}
 let body;try{body=JSON.parse(Buffer.concat(chunks).toString("utf8"));}catch{return json({error:"Invalid request."},400);}
 if(!isLiveAiMode(body?.mode)||!["checkout","portal"].includes(body?.action))return json({error:"Invalid request."},400);
 mode=body.mode as LiveAiMode;const pilot=await ownerBillingPilot(s,mode);
 if(mode==="trainer"&&body.action==="checkout")return json({error:"Trainer AI is included in Gym Log trainer memberships. Choose a trainer plan in Settings."},409);
 if(body.action==="checkout"&&!pilot&&!liveAiEnabled("checkout"))return json({error:"Public checkout is disabled."},403);
 const stripe=liveAiStripe(),plan=liveAiPlan(mode),metadata=liveAiMetadata(s.user.id,mode),portalConfig=process.env.GYMLOG_AI_LIVE_PORTAL_CONFIGURATION_ID;
 // Portal remains available to existing subscribers even if their trainer membership has ended.
 if(body.action==="checkout"){
 if(await accountClosing(s.db,s.user.id))return json({error:"Your account is being closed."},409);
 if((!pilot&&(!liveAiEnabled("checkout")||!liveAiEnabled("generation")))||!process.env.GYMLOG_AI_LIVE_GATEWAY_KEY)return json({error:"AI checkout is not released."},503);
 if(!portalConfig?.startsWith("bpc_"))return json({error:"AI billing management is not ready."},503);
 if(mode==="trainer"&&!await eligibleTrainer(s))return json({error:"An eligible trainer membership is required."},403);
 if(mode==="individual"&&await existingPro(s,stripe))return json({error:"You already have a Pro subscription. Contact support before switching plans to avoid double billing."},409);
 const p=await stripe.prices.retrieve(plan.price,{expand:["product"]});
 if(!p.livemode||!p.active||p.currency!=="usd"||p.unit_amount!==plan.amount||p.recurring?.interval!=="month"||p.recurring.interval_count!==1||p.tax_behavior!=="exclusive"||typeof p.product==="string"||p.product.deleted||!p.product.active||p.product.id!==plan.product||p.product.tax_code!==plan.taxCode)throw Error("Live AI price or product mismatch");
 }
 if(body.action==="portal"){const existing=await s.db.from("gl_ai_live_billing").select("customer_id").eq("user_id",s.user.id).eq("mode",mode).maybeSingle();if(existing.error)throw existing.error;if(!existing.data?.customer_id)return json({error:"No AI subscription yet."},409);}
 const init=await s.db.from("gl_ai_live_billing").upsert({user_id:s.user.id,mode},{onConflict:"user_id,mode",ignoreDuplicates:true});if(init.error)throw init.error;
 lease=crypto.randomUUID();const now=new Date();
 const claim=await s.db.from("gl_ai_live_billing").update({lease_id:lease,lease_until:new Date(now.getTime()+120000).toISOString()}).eq("user_id",s.user.id).eq("mode",mode).or("lease_until.is.null,lease_until.lt."+now.toISOString()).select("*").maybeSingle();
 if(claim.error)throw claim.error;if(!claim.data){lease=null;return json({error:"Billing operation already in progress."},409);}
 if(body.action==="checkout"&&await accountClosing(s.db,s.user.id))return json({error:"Your account is being closed."},409);
 const state=claim.data;const save=async(data:Record<string,unknown>)=>{const r=await s!.db.from("gl_ai_live_billing").update(data).eq("user_id",s!.user.id).eq("mode",mode!).eq("lease_id",lease!).select("user_id").single();if(r.error||!r.data)throw Error("Billing operation state not saved");};
 let customer=state.customer_id as string|null;
 if(!customer){
 if(body.action==="portal")return json({error:"No AI subscription yet."},409);
 const attempt=state.customer_attempt_at as string|null;
 if(attempt&&Date.now()-Date.parse(attempt)>20*3600000)throw Error("Customer operation requires reconciliation");
 if(!attempt)await save({customer_attempt_at:now.toISOString()});
 // No mutable email or timestamp in the Stripe customer request. Stable retry parameters.
 const created=await stripe.customers.create({metadata},{idempotencyKey:"gl-ai-live-customer-"+s.user.id+"-"+mode});
 if(!created.livemode||!liveAiMatches(created.metadata,s.user.id,mode))throw Error("Unexpected customer");
 customer=created.id;await save({customer_id:customer});
 }
 const sub=await liveAiSubscriptions(stripe,s,mode,customer);
 if(body.action==="portal"){
 if(!sub||!portalConfig?.startsWith("bpc_"))return json({error:"No manageable AI subscription."},409);
 const portal=await stripe.billingPortal.sessions.create({customer,configuration:portalConfig,return_url:returnUrl(mode,undefined,pilot)});
 if(!portal.livemode||!safeLink(portal.url,"billing"))throw Error("Unexpected portal");
 return json({url:portal.url});
 }
 if(sub)return json({error:"Manage your existing AI subscription instead."},409);
 let op=state.checkout_attempt_id as string|null,createdAt=state.checkout_attempt_at as string|null,sessionId=state.checkout_session_id as string|null;
 const verify=(x:Stripe.Checkout.Session)=>x.livemode&&x.mode==="subscription"&&idOf(x.customer)===customer&&liveAiMatches(x.metadata,s!.user.id,mode!);
 if(sessionId){
 const previous=await stripe.checkout.sessions.retrieve(sessionId);
 if(!verify(previous))throw Error("Unexpected stored checkout");
 if(previous.status==="open"&&safeLink(previous.url,"checkout")){const items=await stripe.checkout.sessions.listLineItems(previous.id,{limit:2});if(!items.has_more&&items.data.length===1&&items.data[0].price?.id===plan.price)return json({url:previous.url});return json({error:"An earlier checkout is still open. Please wait for it to expire."},409);}
 if(previous.status!=="expired"&&previous.status!=="complete")throw Error("Unexpected checkout status");
 if(previous.status==="complete"&&idOf(previous.subscription)){
 const previousSub=await stripe.subscriptions.retrieve(idOf(previous.subscription)!);
 if(!["canceled","incomplete_expired"].includes(previousSub.status))return json({error:"Checkout already completed. Refresh subscription status."},409);
 }
 await save({checkout_attempt_id:null,checkout_attempt_at:null,checkout_session_id:null});op=null;createdAt=null;sessionId=null;
 }
 // An unresolved creation is retried with the same immutable operation, never a fresh one.
 if(op&&(!createdAt||Date.now()-Date.parse(createdAt)>90*60000))throw Error("Checkout operation requires reconciliation");
 if(!op){op=crypto.randomUUID();createdAt=new Date().toISOString();await save({checkout_attempt_id:op,checkout_attempt_at:createdAt,checkout_session_id:null});}
 const expiresAt=Math.floor(Date.parse(createdAt!)/1000)+2*3600;
 const checkout=await stripe.checkout.sessions.create({mode:"subscription",customer,line_items:[{price:plan.price,quantity:1}],automatic_tax:{enabled:true},customer_update:{address:"auto",name:"auto"},billing_address_collection:"required",payment_method_types:["card"],client_reference_id:s.user.id,metadata,subscription_data:{metadata,billing_mode:{type:"flexible"}},success_url:returnUrl(mode,"success",pilot),cancel_url:returnUrl(mode,"cancel",pilot),expires_at:expiresAt},{idempotencyKey:"gl-ai-live-checkout-"+op});
 if(!verify(checkout)||!safeLink(checkout.url,"checkout"))throw Error("Invalid live checkout");
 await save({checkout_session_id:checkout.id});
 return json({url:checkout.url});
 }catch{console.warn("Live AI billing operation failed");return json({error:"AI billing unavailable. No additional checkout was intentionally created. Contact support if the issue persists."},503);}
 finally{if(s&&mode&&lease){try{await s.db.from("gl_ai_live_billing").update({lease_id:null,lease_until:null}).eq("user_id",s.user.id).eq("mode",mode).eq("lease_id",lease);}catch{}}}
}
