import {NextResponse} from "next/server";
import {liveAiEntitlementsEnabled,liveAiSession,readLivePaidPeriod} from "../../../lib/aiLiveBilling";
export const runtime="nodejs";export const dynamic="force-dynamic";export const maxDuration=60;
const json=(data:unknown,status=200)=>NextResponse.json(data,{status,headers:{"Cache-Control":"private, no-store"}});
export async function GET(req:Request){
 if(!liveAiEntitlementsEnabled())return json({isProPlus:false});
 try{
 const s=await liveAiSession(req,true);if(!s)return json({isProPlus:false},401);
 const period=await readLivePaidPeriod(s,"individual");
 return json({isProPlus:!!period,periodEnd:period?.periodEnd??null});
 }catch{return json({isProPlus:false,error:"Pro+ subscription verification unavailable."},503);}
}
