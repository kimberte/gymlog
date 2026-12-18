import {NextResponse} from "next/server";
import {rangeFromUrl,ownerRangeBounds} from "../../../lib/ownerPeriod";
import {liveAiSession,ownerBillingPilot} from "../../../lib/aiLiveBilling";
export const runtime="nodejs";export const dynamic="force-dynamic";
const json=(data:unknown,status=200)=>NextResponse.json(data,{status,headers:{"Cache-Control":"private, no-store"}});
async function owner(req:Request){const s=await liveAiSession(req);return s&&await ownerBillingPilot(s,"individual")?s:null;}
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export async function GET(req:Request){try{
 const s=await owner(req);if(!s)return json({error:"Owner access required."},403);
 const id=new URL(req.url).searchParams.get("id");
 if(id){if(!uuid.test(id))return json({error:"Invalid test ID."},400);const r=await s.db.from("gl_ai_owner_test_history").select("*").eq("owner_id",s.user.id).eq("request_id",id).maybeSingle();if(r.error)throw r.error;return r.data?json({test:r.data}):json({error:"Test not found."},404);}
 const range=rangeFromUrl(new URL(req.url));if(!range)return json({error:"Invalid reporting dates."},400);const {from,until}=ownerRangeBounds(range);
 const [tests,runs]=await Promise.all([s.db.from("gl_ai_owner_test_history").select("request_id,mode,input,model,intelligence_version,status,validation_code,elapsed_ms,usage,created_at",{count:"exact"}).eq("owner_id",s.user.id).gte("created_at",from).lt("created_at",until).order("created_at",{ascending:false}).limit(50),s.db.from("gl_ai_benchmark_runs").select("id,status,pilot_credits,max_credits,created_at,result",{count:"exact"}).gte("created_at",from).lt("created_at",until).order("created_at",{ascending:false}).limit(10)]);
 if(tests.error||runs.error)throw Error("History unavailable");
 return json({range,testsCount:tests.count,runsCount:runs.count,tests:tests.data||[],runs:(runs.data||[]).map(r=>({id:r.id,status:r.status,pilot_credits:r.pilot_credits,max_credits:r.max_credits,created_at:r.created_at,scenarios:(Array.isArray(r.result?.scenarios)?r.result.scenarios:[]).map((x:{id:string;program?:unknown;validationCode?:string;error?:string;usage?:unknown;elapsedMs?:number;reviewDecision?:string;score?:number;independentAssessment?:{hardFail?:boolean;notes?:string;breakdown?:Record<string,number>}})=>({id:x.id,passed:!!x.program,code:x.validationCode||x.error||null,usage:x.usage,elapsedMs:x.elapsedMs,reviewDecision:x.reviewDecision,score:x.score,independentAssessment:x.independentAssessment}))}))});
 }catch{return json({error:"Owner AI history unavailable."},503);}}
export async function DELETE(req:Request){try{const s=await owner(req);if(!s)return json({error:"Owner access required."},403);const id=new URL(req.url).searchParams.get("id");if(!id||!uuid.test(id))return json({error:"Invalid test ID."},400);const r=await s.db.from("gl_ai_owner_test_history").delete().eq("owner_id",s.user.id).eq("request_id",id);if(r.error)throw r.error;return json({ok:true});}catch{return json({error:"Unable to delete test history."},503);}}
