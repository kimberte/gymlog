import {readLivePaidPeriod,idOf,verifyPaidAiInvoice,type LiveAiSession} from "./aiLiveBilling";
import {TRAINER_BUNDLE_PLANS,bundlePlanFromPrice,TRAINER_TRIAL_CREDITS} from "./trainerBundlePlans";
import {stripeClient,billingMode} from "../api/trainer-billing/shared";
export type TrainerAiPeriod={source:"trainer_trial"|"trainer_bundle"|"live_paid";subscription:string|null;invoice:string|null;periodStart:string|null;periodEnd:string;allowance:number;remaining:number};
async function credits(s:LiveAiSession,period:Omit<TrainerAiPeriod,"remaining">):Promise<TrainerAiPeriod>{
 let query=s.db.from("gl_ai_requests").select("credits").eq("user_id",s.user.id).eq("mode","trainer").eq("credit_source",period.source).is("support_recredited_at",null).not("status","in","(invalid,failed)");
 if(period.source!=="trainer_trial")query=query.eq("paid_subscription",period.subscription!).eq("paid_period_start",period.periodStart!);
 const used=await query;if(used.error)throw used.error;
 return {...period,remaining:Math.max(0,period.allowance-(used.data||[]).reduce((n,r)=>n+r.credits,0))};
}
export async function readTrainerIncludedPeriod(s:LiveAiSession):Promise<TrainerAiPeriod|null>{
 // Existing legacy add-on subscribers retain their verified paid period; never stack allowances.
 const legacy=await readLivePaidPeriod(s,"trainer");if(legacy)return {...legacy,source:"live_paid"};
 const [p,b]=await Promise.all([s.db.from("trainer_profiles").select("subscription_status,trial_terms_accepted_at,trial_ends_at").eq("user_id",s.user.id).maybeSingle(),s.db.from("trainer_billing").select("status,plan,current_period_end,risk_hold,stripe_customer_id,stripe_subscription_id").eq("trainer_id",s.user.id).maybeSingle()]);
 if(p.error||b.error)throw Error("Trainer membership unavailable");
 const profile=p.data,row=b.data,now=Date.now()/1000;
 if(!profile?.trial_terms_accepted_at||row?.risk_hold||profile.subscription_status==="complimentary")return null;
 const trialEnd=profile.trial_ends_at?Date.parse(profile.trial_ends_at)/1000:0;
 const trial=(end:number)=>credits(s,{source:"trainer_trial",subscription:null,invoice:null,periodStart:null,periodEnd:new Date(end*1000).toISOString(),allowance:TRAINER_TRIAL_CREDITS});
 if(!row?.stripe_subscription_id)return profile.subscription_status==="trialing"&&trialEnd>now?trial(trialEnd):null;
 if(!row.stripe_customer_id||billingMode()!=="live")return null;
 const stripe=stripeClient(),sub=await stripe.subscriptions.retrieve(row.stripe_subscription_id);
 if(!sub.livemode||idOf(sub.customer)!==row.stripe_customer_id||sub.metadata?.app!=="gym_log_trainers"||sub.metadata.trainer_id!==s.user.id||sub.items.data.length!==1)return null;
 const item=sub.items.data[0],plan=bundlePlanFromPrice(item.price.id),end=item.current_period_end,start=item.current_period_start;
 if(!start||!end||Math.min(end,sub.cancel_at??end)<=now||!row.current_period_end)return null;
 const effectiveEnd=Math.min(end,sub.cancel_at??end,Date.parse(row.current_period_end)/1000);
 if(sub.status==="trialing"&&row.status==="trialing"&&trialEnd>now&&sub.trial_end&&Math.min(trialEnd,sub.trial_end,effectiveEnd)>now)return trial(Math.min(trialEnd,sub.trial_end,effectiveEnd));
 if(!plan||row.status!=="active"||row.plan!==plan||sub.status!=="active"||start>now||effectiveEnd<=now||item.quantity!==1)return null;
 const expected=TRAINER_BUNDLE_PLANS[plan];
 if(item.price.currency!=="usd"||item.price.unit_amount!==expected.amount||item.price.recurring?.interval!=="month"||item.price.recurring.interval_count!==1||idOf(item.price.product)!==expected.product)return null;
 const invoiceId=idOf(sub.latest_invoice);if(!invoiceId)return null;
 const invoice=await verifyPaidAiInvoice(stripe,sub,row.stripe_customer_id,expected,start,end,invoiceId);if(!invoice)return null;
 return credits(s,{source:"trainer_bundle",subscription:sub.id,invoice:invoice.id,periodStart:new Date(start*1000).toISOString(),periodEnd:new Date(effectiveEnd*1000).toISOString(),allowance:expected.credits});
}
