import {NextResponse} from "next/server";
import {liveAiEntitlementsEnabled,liveAiSession,readLivePaidPeriod,ownerBillingPilot} from "../../../lib/aiLiveBilling";
export const runtime="nodejs";export const dynamic="force-dynamic";export const maxDuration=60;
const json=(data:unknown,status=200)=>NextResponse.json(data,{status,headers:{"Cache-Control":"private, no-store"}});
export async function GET(req:Request){
 if(process.env.VERCEL_ENV!=="production")return json({isProPlus:false});
 try{
 const s=await liveAiSession(req,true);if(!s)return json({isProPlus:false},401);
 if(!liveAiEntitlementsEnabled()&&!await ownerBillingPilot(s,"individual"))return json({isProPlus:false});
 const period=await readLivePaidPeriod(s,"individual");
 return json({isProPlus:!!period,periodEnd:period?.periodEnd??null});
 }catch{return json({isProPlus:false,error:"Pro+ subscription verification unavailable."},503);}
}

/** Refresh a short-lived database proof for this user's private journal uploads. */
export async function POST(req:Request){
 if(process.env.VERCEL_ENV!=="production")return json({isProPlus:false});
 try{
 const s=await liveAiSession(req,true);if(!s)return json({isProPlus:false},401);
 if(!liveAiEntitlementsEnabled()&&!await ownerBillingPilot(s,"individual"))return json({isProPlus:false});
 const observed=new Date().toISOString();
 const period=await readLivePaidPeriod(s,"individual");
 const grant=await s.db.rpc("gl_ai_refresh_journal_grant",{p_user:s.user.id,p_observed:observed,p_paid_until:period?.periodEnd??null});
 if(grant.error)throw grant.error;
 return json({isProPlus:!!period&&grant.data===true,periodEnd:period?.periodEnd??null});
 }catch{return json({isProPlus:false,error:"Pro+ journal verification unavailable."},503);}
}
