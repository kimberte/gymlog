import {NextResponse} from "next/server";
import {createClient} from "@supabase/supabase-js";
import {closureStripe,findAccountBilling,describeBilling,stopAccountBilling,accountClosing,type BillingScope} from "../../../lib/accountBillingClosure";
export const runtime="nodejs";export const dynamic="force-dynamic";export const maxDuration=60;
const json=(v:unknown,status=200)=>NextResponse.json(v,{status,headers:{"Cache-Control":"private, no-store"}});
async function session(req:Request){
 const token=req.headers.get("authorization");if(!token?.startsWith("Bearer "))return null;
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.SUPABASE_SERVICE_ROLE_KEY;if(!url||!key)throw Error("Billing unavailable");
 const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
 const {data,error}=await db.auth.getUser(token.slice(7));if(error||!data.user)return null;
 return {db,user:data.user};
}
export async function GET(req:Request){try{
 const s=await session(req);if(!s)return json({error:"Sign in required."},401);
 const r=await findAccountBilling(s.db,closureStripe(),s.user);
 return json({subscriptions:r.subscriptions.map(describeBilling),unlinkedLegacy:r.unlinkedLegacy,closing:await accountClosing(s.db,s.user.id)});
 }catch{return json({error:"Billing could not be verified. Please retry or contact info@gymlogapp.com."},503);}}
export async function POST(req:Request){try{
 const s=await session(req);if(!s)return json({error:"Sign in required."},401);
 const body=await req.json().catch(()=>null);
 if(body?.confirm!=="CANCEL_RENEWAL"||!["individual","trainer","trainer_ai"].includes(body?.scope))return json({error:"Confirm the membership to cancel."},400);
 const subscriptions=await stopAccountBilling(s.db,closureStripe(),s.user,body.scope as BillingScope);
 return json({ok:true,subscriptions});
 }catch{return json({error:"Cancellation could not be fully verified. Please retry or contact info@gymlogapp.com. No account data was deleted."},503);}}
