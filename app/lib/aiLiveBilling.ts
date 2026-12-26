import Stripe from "stripe";
import {INDIVIDUAL_PRO} from "./individualProPlan";
import {trialWindow} from "./individualTrial";
import {findAccountBilling} from "./accountBillingClosure";
import {createClient} from "@supabase/supabase-js";
export type LiveAiMode="individual"|"trainer";
export const isLiveAiMode=(v:unknown):v is LiveAiMode=>v==="individual"||v==="trainer";
export const idOf=(v:string|{id:string}|null|undefined)=>typeof v==="string"?v:v?.id??null;
export const liveAiMetadata=(user:string,mode:LiveAiMode)=>({app:"gym_log_ai_live",user_id:user,mode});
export const liveAiMatches=(m:Stripe.Metadata|null|undefined,user:string,mode:LiveAiMode)=>m?.app==="gym_log_ai_live"&&m.user_id===user&&m.mode===mode;
export const liveAiEntitlementsEnabled=()=>process.env.VERCEL_ENV==="production"&&process.env.GYMLOG_AI_LIVE_ENTITLEMENTS_ENABLED==="true";
export const liveAiEnabled=(feature:"checkout"|"generation")=>process.env.VERCEL_ENV==="production"&&process.env.GYMLOG_AI_LIVE_WEBHOOK_ENABLED==="true"&&Boolean(process.env.GYMLOG_AI_LIVE_WEBHOOK_SECRET?.startsWith("whsec_"))&&liveAiEntitlementsEnabled()&&(feature==="checkout"?process.env.GYMLOG_AI_LIVE_CHECKOUT_ENABLED==="true":process.env.GYMLOG_AI_LIVE_GENERATION_ENABLED==="true");
export function liveAiStripe(){
 const key=process.env.STRIPE_SECRET_KEY;if(process.env.VERCEL_ENV!=="production"||!/^[sr]k_live_/.test(key||""))throw Error("Live AI billing disabled");
 return new Stripe(key!,{timeout:12000,maxNetworkRetries:0});
}
export function liveAiPlan(mode:LiveAiMode){
 const price=mode==="trainer"?process.env.GYMLOG_AI_LIVE_TRAINER_PRICE_ID:INDIVIDUAL_PRO.price;
 if(!price?.startsWith("price_")||INDIVIDUAL_PRO.price===process.env.GYMLOG_AI_LIVE_TRAINER_PRICE_ID)throw Error("Live AI prices not configured");
 return {price,amount:mode==="trainer"?999:INDIVIDUAL_PRO.amount,credits:mode==="trainer"?300:INDIVIDUAL_PRO.credits,product:mode==="trainer"?"prod_Vm97YJ6XmENjJK":"prod_Vm97fSVaxj8At7",taxCode:mode==="trainer"?"txcd_10103001":"txcd_10103000"};
}
export async function liveAiSession(req:Request,ignoreAiGenerationBlock=false){
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.SUPABASE_SERVICE_ROLE_KEY;
 if(process.env.VERCEL_ENV!=="production"||url!=="https://nhqzdmivnfxjkokxqxqf.supabase.co"||!key)throw Error("Live AI unavailable");
 const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
 const bearer=req.headers.get("authorization");if(!bearer?.startsWith("Bearer "))return null;
 const {data,error}=await db.auth.getUser(bearer.slice(7));if(error||!data.user?.email_confirmed_at)return null;
 const access=await db.from("gl_ai_access").select("blocked").eq("user_id",data.user.id).maybeSingle();if(access.error)throw access.error;if(access.data?.blocked&&!ignoreAiGenerationBlock)return null;
 return {db,user:data.user,access:{individual:true,trainer:true,admin:false,blocked:false}};
}
export type LiveAiSession=NonNullable<Awaited<ReturnType<typeof liveAiSession>>>;
/** Private owner billing pilot for either plan; never opens public checkout. */
export async function ownerBillingPilot(s:LiveAiSession,mode:LiveAiMode){
 if(!isLiveAiMode(mode)||process.env.VERCEL_ENV!=="production"||process.env.GYMLOG_AI_OWNER_BILLING_TEST!=="true"||process.env.GYMLOG_OWNER_DASHBOARD_ENABLED!=="true"||!process.env.GYMLOG_OWNER_ID||s.user.id!==process.env.GYMLOG_OWNER_ID||process.env.GYMLOG_AI_LIVE_WEBHOOK_ENABLED!=="true"||!process.env.GYMLOG_AI_LIVE_WEBHOOK_SECRET?.startsWith("whsec_")||!process.env.GYMLOG_AI_LIVE_GATEWAY_KEY)return false;
 const {data,error}=await s.db.from("gl_ai_access").select("admin,blocked").eq("user_id",s.user.id).maybeSingle();
 return !error&&data?.admin===true&&data.blocked===false;
}
const future=(v:string|null|undefined)=>Boolean(v&&Date.parse(v)>Date.now());
export async function eligibleTrainer(s:LiveAiSession){
 const [p,b]=await Promise.all([s.db.from("trainer_profiles").select("subscription_status,trial_ends_at,trial_terms_accepted_at").eq("user_id",s.user.id).maybeSingle(),s.db.from("trainer_billing").select("status,plan,current_period_end,risk_hold,stripe_subscription_id").eq("trainer_id",s.user.id).maybeSingle()]);
 if(p.error||b.error)throw Error("Trainer membership unavailable");
 return !b.data?.risk_hold&&(p.data?.subscription_status==="complimentary"||Boolean(b.data?.stripe_subscription_id?["active","trialing"].includes(b.data.status)&&future(b.data.current_period_end)&&["coach","growing_coach"].includes(b.data.plan):p.data?.subscription_status==="trialing"&&Boolean(p.data.trial_terms_accepted_at)&&future(p.data.trial_ends_at)));
}
export async function existingProStatus(s:LiveAiSession,stripe:Stripe){
 const r=await s.db.from("subscriptions").select("stripe_subscription_id,status,current_period_end").eq("user_id",s.user.id).maybeSingle();
 if(r.error)throw r.error;
 // A missing or inconsistent legacy mapping must not permit double billing.
 if(!r.data?.stripe_subscription_id&&["active","trialing"].includes(r.data?.status||""))return {blocked:true,periodEnd:r.data?.current_period_end??null,cancelAtEnd:false};
 const billing=await findAccountBilling(s.db,stripe,s.user);
 if(billing.unlinkedLegacy||billing.busy)return {blocked:true,periodEnd:null,cancelAtEnd:false};
 const sub=billing.subscriptions.find(x=>!["canceled","incomplete_expired"].includes(x.status)&&x.items.data.some(i=>idOf(i.price.product)==="prod_U2VK87KRolmqVe"));
 if(!sub)return null;
 const end=sub.items.data[0]?.current_period_end;
 return {blocked:true,periodEnd:end?new Date(end*1000).toISOString():null,cancelAtEnd:Boolean(sub.cancel_at_period_end||(sub.cancel_at&&sub.cancel_at===end))};
}
export async function existingPro(s:LiveAiSession,stripe:Stripe){return Boolean(await existingProStatus(s,stripe));}
export async function liveAiSubscriptions(stripe:Stripe,s:LiveAiSession,mode:LiveAiMode,customer:string){
 const c=await stripe.customers.retrieve(customer);if(c.deleted||!c.livemode||!liveAiMatches(c.metadata,s.user.id,mode))throw Error("Unexpected AI customer");
 const plan=liveAiPlan(mode),list=await stripe.subscriptions.list({customer,status:"all",limit:100});
 if(list.has_more||list.data.some(x=>!x.livemode||!liveAiMatches(x.metadata,s.user.id,mode)||x.items.data.length!==1||!((x.items.data[0].price.id===plan.price&&x.items.data[0].price.unit_amount===plan.amount)||(mode==="individual"&&["canceled","incomplete_expired"].includes(x.status)&&x.items.data[0].price.id===INDIVIDUAL_PRO.legacyAiPrice&&x.items.data[0].price.unit_amount===599))||x.items.data[0].price.currency!=="usd"||x.items.data[0].price.recurring?.interval!=="month"||x.items.data[0].price.recurring?.interval_count!==1||x.items.data[0].quantity!==1))throw Error("Unexpected live AI subscription");
 const active=list.data.filter(x=>!["canceled","incomplete_expired"].includes(x.status));if(active.length>1)throw Error("Duplicate live AI subscription");
 return active[0]??null;
}
export async function readLivePaidPeriod(s:LiveAiSession,mode:LiveAiMode){
 if(!liveAiEntitlementsEnabled()&&!await ownerBillingPilot(s,mode))throw Error("Live paid entitlements disabled");
 if(mode==="trainer"&&!await eligibleTrainer(s))return null;
 const stripe=liveAiStripe(),plan=liveAiPlan(mode);
 const row=await s.db.from("gl_ai_live_billing").select("customer_id").eq("user_id",s.user.id).eq("mode",mode).maybeSingle();
 if(row.error)throw row.error;const customer=row.data?.customer_id;if(!customer)return null;
 const sub=await liveAiSubscriptions(stripe,s,mode,customer);if(!sub||sub.status!=="active")return null;
 const item=sub.items.data[0],start=item.current_period_start,end=item.current_period_end,now=Date.now()/1000;
 if(!start||!end||start>now||Math.min(end,sub.cancel_at??end)<=now)return null;
 const invoiceId=idOf(sub.latest_invoice);if(!invoiceId)return null;
 const invoice=await verifyPaidAiInvoice(stripe,sub,customer,plan,start,end,invoiceId);if(!invoice)return null;
 const periodStart=new Date(start*1000).toISOString(),periodEnd=new Date(Math.min(end,sub.cancel_at??end)*1000).toISOString();
 if(mode==="individual"&&s.user.id!==process.env.GYMLOG_OWNER_ID){try{await s.db.from("gl_activation_milestones").upsert({user_id:s.user.id,stage:"pro_paid"},{onConflict:"user_id,stage",ignoreDuplicates:true});}catch{}}
 const used=await s.db.from("gl_ai_requests").select("credits").eq("user_id",s.user.id).eq("mode",mode).eq("credit_source","live_paid").is("support_recredited_at",null).eq("paid_subscription",sub.id).eq("paid_period_start",periodStart).not("status","in","(invalid,failed)");
 if(used.error)throw used.error;
 return {subscription:sub.id,invoice:invoice.id,periodStart,periodEnd,remaining:Math.max(0,plan.credits-(used.data||[]).reduce((n,r)=>n+r.credits,0)),allowance:plan.credits};
}

export async function verifyPaidAiInvoice(stripe:Stripe,sub:Stripe.Subscription,customer:string,plan:{price:string;amount:number},start:number,end:number,invoiceId:string){
 const invoice=await stripe.invoices.retrieve(invoiceId);
 if(!invoice.livemode||idOf(invoice.customer)!==customer||idOf(invoice.parent?.subscription_details?.subscription)!==sub.id||invoice.status!=="paid"||invoice.currency!=="usd"||invoice.amount_paid<plan.amount||!["subscription_create","subscription_cycle"].includes(invoice.billing_reason||"")||invoice.lines.has_more||!invoice.lines.data.some(l=>l.period.start===start&&l.period.end===end&&l.pricing?.price_details?.price===plan.price&&l.amount>=plan.amount))return null;
 // Fail closed on out-of-band settlement or missing payment proof; deny refunded or disputed charges.
 const payments=await stripe.invoicePayments.list({invoice:invoice.id,status:"paid",limit:10});
 if(payments.has_more||payments.data.length!==1)return null;
 const pi=idOf(payments.data[0].payment.payment_intent);if(!pi)return null;
 const intent=await stripe.paymentIntents.retrieve(pi);
 const chargeId=idOf(intent.latest_charge);if(intent.status!=="succeeded"||!chargeId)return null;
 const charge=await stripe.charges.retrieve(chargeId);
 if(!charge.livemode||idOf(charge.customer)!==customer||!charge.paid||!charge.captured||charge.refunded||charge.amount_refunded>0||charge.disputed||charge.currency!=="usd"||charge.amount<invoice.amount_paid)return null;
 return invoice;
}

/** Only a verified authenticated account may receive the one-time trial allowance. */
export async function readIndividualIncludedPeriod(s:LiveAiSession){
 const paid=await readLivePaidPeriod(s,"individual");if(paid)return {...paid,source:"live_paid" as const};
 const issued=await s.db.rpc("gl_individual_trial_window_for_user",{p_user:s.user.id});if(issued.error)throw issued.error;
 const window=trialWindow(typeof issued.data==="string"?issued.data:null);if(!window?.active)return null;
 const used=await s.db.from("gl_ai_requests").select("credits").eq("user_id",s.user.id).eq("mode","individual").eq("credit_source","individual_trial").gte("created_at",window.startedAt).is("support_recredited_at",null).not("status","in","(invalid,failed)");
 if(used.error)throw used.error;
 return {source:"individual_trial" as const,subscription:null,invoice:null,periodStart:null,periodEnd:window.endsAt,allowance:INDIVIDUAL_PRO.trialCredits,remaining:Math.max(0,INDIVIDUAL_PRO.trialCredits-(used.data||[]).reduce((n,r)=>n+r.credits,0))};
}
