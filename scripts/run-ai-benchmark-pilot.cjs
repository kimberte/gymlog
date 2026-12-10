// One-time, synthetic benchmark. Ordinary builds do not spend credits.
const RUN="intelligence-v1.6-mindbody-20261210";
const COMMIT_MESSAGE="Run bounded V1.6 mind-body and hypertrophy comparison";
if(process.env.VERCEL_ENV!=="production"||process.env.VERCEL_GIT_COMMIT_MESSAGE?.trim()!==COMMIT_MESSAGE){process.exit(0);}
const fs=require("node:fs"),ts=require("typescript");
require.extensions[".ts"]=(mod,filename)=>mod._compile(ts.transpileModule(fs.readFileSync(filename,"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,filename);
const {createClient}=require("@supabase/supabase-js");
const {parseInput,creditsFor}=require("../app/lib/aiBuilder.ts");
const {prepare,generate}=require("../app/lib/aiBuilderServer.ts");
const {scenarios}=require("./ai-benchmark-scenarios.cjs");
const selected=["yoga-01","pilates-mat-01","yoga-restorative","pilates-intermediate","yoga-short","hypertrophy-ppl","hypertrophy-glutes","hypertrophy-20min"];
const cases=selected.map(id=>{const c=scenarios.find(s=>s.id===id);if(!c)throw Error("Unknown benchmark case");return c;});
async function main(){
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.SUPABASE_SERVICE_ROLE_KEY;
 if(url!=="https://nhqzdmivnfxjkokxqxqf.supabase.co"||!key||!process.env.GYMLOG_AI_LIVE_GATEWAY_KEY||process.env.GYMLOG_AI_OWNER_BILLING_TEST!=="true"){console.log("Benchmark blocked: owner production environment is not configured; no calls made.");return;}
 const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
 const cost=cases.reduce((n,c)=>n+creditsFor(c.input.weeks),0);
 if(cost!==14)throw Error("Unexpected benchmark allocation");
 const budget=await db.from("gl_ai_budget").select("enabled,funded_cents,reserved_cents").eq("id",true).single();
 if(budget.error||!budget.data?.enabled||budget.data.funded_cents-budget.data.reserved_cents<cost*5){console.log("Benchmark blocked: insufficient existing global headroom.");return;}
 // Atomic one-time claim: a repeated build cannot claim the same run or resend a request.
 const claim=await db.from("gl_ai_benchmark_runs").update({status:"running",started_at:new Date().toISOString()}).eq("id",RUN).eq("status","pending").eq("pilot_credits",cost).eq("max_credits",120).select("id").maybeSingle();
 if(claim.error||!claim.data){console.log("Benchmark not claimed; no calls made.");return;}
 const results=[];
 // At most two concurrent calls, at most eight total scenarios, no retries.
 for(let i=0;i<cases.length;i+=2){
  const batch=await Promise.all(cases.slice(i,i+2).map(async c=>{
   const start=Date.now();let input,prepared;const observations=[];
   try{
    input=parseInput(c.input);prepared=prepare(input,"");
    const result=await generate(input,prepared,"owner-live",event=>observations.push(event));
    return {id:c.id,input,model:"google/gemini-3.1-flash-lite",elapsedMs:Date.now()-start,candidateCount:prepared.allowed.length,referencePrograms:JSON.parse(prepared.body).catalog_references?.map(r=>r.name)||[],credits:creditsFor(input.weeks),observations,allowed:prepared.allowed.map(e=>({id:e.id,name:e.name,equipment:e.equipment})),...result};
   }catch(error){return {id:c.id,input:c.input,credits:creditsFor(c.input.weeks),elapsedMs:Date.now()-start,observations,error:String(error?.message||"generation error").slice(0,180)};}
  }));
  results.push(...batch);
  const saved=await db.from("gl_ai_benchmark_runs").update({result:{scenarios:results,reservedCredits:cost}}).eq("id",RUN).eq("status","running").select("id").single();
  if(saved.error){console.log("Benchmark stopped: result ledger could not be saved; no retries.");return;}
  for(const x of batch)console.log("Benchmark case "+x.id+": "+JSON.stringify({passed:!!x.program,code:x.validationCode||x.error||null,usage:x.usage,elapsedMs:x.elapsedMs,review:x.program?.review?.warnings||[]}));
  if(batch.every(x=>x.error)){console.log("Benchmark stopped after consecutive infrastructure failures.");break;}
 }
 const status=results.length===cases.length?"complete":"blocked";
 const done=await db.from("gl_ai_benchmark_runs").update({status,finished_at:new Date().toISOString(),result:{scenarios:results,reservedCredits:cost}}).eq("id",RUN).eq("status","running").select("id").single();
 console.log("Benchmark "+(done.error?"settlement unavailable":status)+": "+results.length+" cases; "+cost+" credits reserved.");
}
main().catch(e=>{console.log("Benchmark stopped safely: "+String(e?.message||"unknown").slice(0,150));});
