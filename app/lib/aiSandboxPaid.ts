import Stripe from "stripe";
import type {session} from "./aiBuilderServer";
type Owner=NonNullable<Awaited<ReturnType<typeof session>>>;
type Mode="individual"|"trainer";
const plans={individual:{price:"price_1UkUo3H9kXz57LDNdNubpb5K",amount:599,credits:20},trainer:{price:"price_1UkUo5H9kXz57LDNu15ar0eS",amount:999,credits:50}} as const;
const matches=(m:Stripe.Metadata|null|undefined,s:Owner,mode:Mode)=>m?.app==="gym_log_ai_sandbox"&&m.user_id===s.user.id&&m.mode===mode;
const future=(v:string|null|undefined)=>Boolean(v&&Date.parse(v)>Date.now());
export async function readSandboxPaidPeriod(s:Owner,mode:Mode){
 if(!s.access.admin||!s.access[mode]||process.env.VERCEL_ENV!=="preview"||process.env.VERCEL_GIT_COMMIT_REF!=="preview/ai-builder-v1"||!/^[sr]k_test_/.test(process.env.GYMLOG_AI_SANDBOX_STRIPE_KEY||""))throw Error("Sandbox paid access unavailable.");
 if(mode==="trainer"){
  const [p,b]=await Promise.all([s.db.from("trainer_profiles").select("subscription_status,trial_ends_at,trial_terms_accepted_at").eq("user_id",s.user.id).maybeSingle(),s.db.from("trainer_billing").select("status,plan,current_period_end,risk_hold,stripe_subscription_id").eq("trainer_id",s.user.id).maybeSingle()]);
  if(p.error||b.error)throw Error("Trainer membership verification unavailable.");
  if(!(p.data?.subscription_status==="complimentary"||!b.data?.risk_hold&&(b.data?.stripe_subscription_id?["active","trialing"].includes(b.data.status)&&future(b.data.current_period_end)&&["coach","growing_coach"].includes(b.data.plan):p.data?.subscription_status==="trialing"&&Boolean(p.data.trial_terms_accepted_at)&&future(p.data.trial_ends_at))))return null;
 }
 const row=await s.db.from("gl_ai_sandbox_billing").select("customer_id").eq("user_id",s.user.id).eq("mode",mode).maybeSingle();
 if(row.error)throw row.error;
 const customer=row.data?.customer_id;if(!customer)return null;
 const stripe=new Stripe(process.env.GYMLOG_AI_SANDBOX_STRIPE_KEY!,{timeout:12000,maxNetworkRetries:0});
 const c=await stripe.customers.retrieve(customer);if(c.deleted||c.livemode||!matches(c.metadata,s,mode))throw Error("Unexpected sandbox customer.");
 const list=await stripe.subscriptions.list({customer,status:"all",limit:100});
 if(list.has_more||list.data.some(x=>x.livemode||!matches(x.metadata,s,mode)||x.items.data.length!==1||x.items.data[0].price.id!==plans[mode].price||x.items.data[0].quantity!==1))throw Error("Unexpected sandbox subscription.");
 const active=list.data.filter(x=>!["canceled","incomplete_expired"].includes(x.status));if(active.length>1)throw Error("Duplicate sandbox subscription.");
 const sub=active[0];if(!sub||sub.status!=="active")return null;
 const item=sub.items.data[0],start=item.current_period_start,end=item.current_period_end,now=Date.now()/1000;
 if(!start||!end||start>now||Math.min(end,sub.cancel_at??end)<=now||item.price.currency!=="usd"||item.price.unit_amount!==plans[mode].amount||item.price.recurring?.interval!=="month"||item.price.recurring.interval_count!==1)return null;
 const invoiceId=typeof sub.latest_invoice==="string"?sub.latest_invoice:sub.latest_invoice?.id;if(!invoiceId)return null;
 const invoice=await stripe.invoices.retrieve(invoiceId);
 if(invoice.livemode||invoice.status!=="paid"||invoice.currency!=="usd"||invoice.amount_paid<plans[mode].amount||!["subscription_create","subscription_cycle"].includes(invoice.billing_reason||"")||invoice.lines.has_more||!invoice.lines.data.some(l=>l.period.start===start&&l.period.end===end&&l.pricing?.price_details?.price===plans[mode].price&&l.amount>=plans[mode].amount))return null;
 const periodStart=new Date(start*1000).toISOString(),periodEnd=new Date(Math.min(end,sub.cancel_at??end)*1000).toISOString();
 const used=await s.db.from("gl_ai_requests").select("credits").eq("user_id",s.user.id).eq("mode",mode).eq("credit_source","sandbox_paid").eq("paid_subscription",sub.id).eq("paid_period_start",periodStart).not("status","in","(invalid,failed)");
 if(used.error)throw used.error;
 return {subscription:sub.id,invoice:invoice.id,periodStart,periodEnd,remaining:Math.max(0,plans[mode].credits-(used.data||[]).reduce((n,r)=>n+r.credits,0)),allowance:plans[mode].credits};
}
