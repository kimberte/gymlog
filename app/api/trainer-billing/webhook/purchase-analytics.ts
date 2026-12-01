import type Stripe from "stripe";
import {planFromPrice} from "../shared";

/** Best-effort analytics; never interrupt subscription fulfillment for an analytics failure. */
export async function sendTrainerPurchase(invoice:Stripe.Invoice,sub:Stripe.Subscription){
 const secret=process.env.GA4_API_SECRET;
 const measurementId=process.env.NEXT_PUBLIC_GA_ID||"G-ZH7HXDVP1X";
 const clientId=sub.metadata?.ga_client_id;
 const plan=planFromPrice(sub.items.data[0]?.price.id);
 const paidAt=invoice.status_transitions?.paid_at;
 const now=Math.floor(Date.now()/1000);
 if(!secret||!clientId||!/^\d{1,20}\.\d{1,20}$/.test(clientId)||!plan||!invoice.id||invoice.status!=="paid"||!Number.isSafeInteger(invoice.amount_paid)||invoice.amount_paid<=0||invoice.currency!=="usd"||!paidAt||paidAt>now+300||now-paidAt>72*3600)return;
 // Preserve the real payment time. Never attach a days-old checkout session to a new payment.
 const session=Number(sub.metadata?.ga_session_id);
 const freshSession=Number.isSafeInteger(session)&&session>0&&paidAt>=session&&paidAt-session<=1800&&now-session<=86400;
 const amount=invoice.amount_paid/100;
 const params={
  transaction_id:invoice.id,
  currency:invoice.currency.toUpperCase(),
  value:amount,
  audience:"trainer",
  items:[{item_id:plan,item_name:plan==="coach"?"Gym Log Coach":"Gym Log Growing Coach",price:amount,quantity:1}],
  ...(freshSession?{session_id:session,engagement_time_msec:1}:{})
 };
 const payload={client_id:clientId,timestamp_micros:paidAt*1000000,events:[{name:"purchase",params}]};
 try{
  const url=new URL("https://www.google-analytics.com/mp/collect");
  url.searchParams.set("measurement_id",measurementId);
  url.searchParams.set("api_secret",secret);
  const result=await fetch(url,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(payload),signal:AbortSignal.timeout(4000),cache:"no-store"});
  if(!result.ok)console.warn("Trainer GA4 purchase delivery failed",invoice.id,result.status);
 }catch{
  // Don't log request URLs or identifiers that could expose the API secret.
  console.warn("Trainer GA4 purchase delivery unavailable",invoice.id);
 }
}
