// One-time, synthetic benchmark. Ordinary builds do not spend credits.
const RUN="intelligence-v1.4-expanded-20261210";
const COMMIT_MESSAGE="Run bounded V1.4 benchmark of twelve scenarios";
if(process.env.VERCEL_ENV!=="production"||process.env.VERCEL_GIT_COMMIT_MESSAGE?.trim()!==COMMIT_MESSAGE){process.exit(0);}
const fs=require("node:fs"),ts=require("typescript");
require.extensions[".ts"]=(mod,filename)=>mod._compile(ts.transpileModule(fs.readFileSync(filename,"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,filename);
const {createClient}=require("@supabase/supabase-js");
const {parseInput,creditsFor}=require("../app/lib/aiBuilder.ts");
const {prepare,generate}=require("../app/lib/aiBuilderServer.ts");
const base={goal:"Strength",level:"Intermediate",equipment:"Full gym",weeks:4,days:3,minutes:60,instructions:"",source:""};
const allCases=[
 {id:"strength-01",input:{...base,instructions:"Improve bench press, squat and deadlift. Train on nonconsecutive days. Include balanced accessories and stay within 60 minutes including warm-up."}},
 {id:"powerbuilding-01",input:{...base,level:"Advanced",days:5,instructions:"Powerbuilding for strength and size. Two deadlifts per week, one conventional and one variation. Squat twice per week and bench press twice per week. No leg press. Avoid consecutive heavy lower-body days. Include back, shoulder and arm training. Keep workouts within 60 minutes including warm-up."}},
 {id:"dumbbells-01",input:{...base,goal:"Hypertrophy",equipment:"Dumbbells",days:4,minutes:45,instructions:"Only dumbbells and a bench; no barbell, cable, rack or machines. Upper/lower split. Balanced muscle growth, including hamstrings and calves."}},
 {id:"bodyweight-01",input:{...base,goal:"General fitness",level:"Beginner",equipment:"Bodyweight",days:3,minutes:30,instructions:"Complete beginner, floor space only, no pull-up bar or other equipment. Simple full-body workouts with recovery between days."}},
 {id:"yoga-01",input:{...base,goal:"Yoga",level:"Beginner",equipment:"Bodyweight",days:3,minutes:30,instructions:"Gentle beginner yoga, no inversions or extreme poses. Include comfortable holds, breathing and mobility, not loaded strength exercises."}},
 {id:"endurance-01",input:{...base,goal:"Endurance",level:"Beginner",equipment:"Full gym",days:3,minutes:30,instructions:"Improve aerobic fitness with treadmill walking and stationary cycling. Keep most work conversational, include warm-up and cooldown. No high-intensity sprinting."}}
];
const comparisonCases=[...allCases,{id:"custom-flat-bench",input:{...base,goal:"Hypertrophy",equipment:"Custom equipment",availableEquipment:["dumbbells","bench"],days:3,minutes:45,instructions:"Only dumbbells and a flat bench. No incline bench, pull-up bar, bands, cables, barbells or machines. Full body with balanced muscle growth."}},{id:"custom-bands-only",input:{...base,goal:"General fitness",level:"Beginner",equipment:"Custom equipment",availableEquipment:["resistance bands"],days:3,minutes:30,instructions:"Only resistance bands and floor space. No bench, dumbbells, rack, pull-up bar or cable machine. Simple repeatable workouts."}}];

const additionalCases=[
 {id:"pilates-mat-01",input:{...base,goal:"Pilates",level:"Beginner",equipment:"Custom equipment",availableEquipment:["mat"],weeks:4,days:3,minutes:30,instructions:"Beginner mat Pilates with controlled breathing, trunk stability and hip mobility. No reformer or equipment other than a mat."}},
 {id:"mobility-01",input:{...base,goal:"Mobility",level:"Beginner",equipment:"Bodyweight",weeks:1,days:3,minutes:20,instructions:"Gentle whole-body mobility with emphasis on hips, ankles, thoracic rotation and shoulders. Comfortable ranges only."}},
 {id:"strength-8week",input:{...base,level:"Advanced",weeks:8,days:4,minutes:60,instructions:"Improve bench press and squat. Balanced strength program with adequate rest, controlled submaximal effort and a planned recovery week."}},
 {id:"custom-db-floor",input:{...base,goal:"Hypertrophy",level:"Intermediate",equipment:"Custom equipment",availableEquipment:["dumbbells"],weeks:1,days:3,minutes:30,instructions:"Only dumbbells and floor space. No bench, cable, machines, barbell or rack. Full body muscle building."}}
];
const cases=[...comparisonCases,...additionalCases];
async function main(){
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.SUPABASE_SERVICE_ROLE_KEY;
 if(url!=="https://nhqzdmivnfxjkokxqxqf.supabase.co"||!key||!process.env.GYMLOG_AI_LIVE_GATEWAY_KEY||process.env.GYMLOG_AI_OWNER_BILLING_TEST!=="true"){console.log("Benchmark blocked: owner production environment is not configured; no calls made.");return;}
 const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
 const cost=cases.reduce((n,c)=>n+creditsFor(c.input.weeks),0);
 if(cost!==23)throw Error("Unexpected benchmark allocation");
 const budget=await db.from("gl_ai_budget").select("enabled,funded_cents,reserved_cents").eq("id",true).single();
 if(budget.error||!budget.data?.enabled||budget.data.funded_cents-budget.data.reserved_cents<cost*5){console.log("Benchmark blocked: insufficient existing global headroom.");return;}
 // Atomic one-time claim: a repeated build cannot claim the same run or resend a request.
 const claim=await db.from("gl_ai_benchmark_runs").update({status:"running",started_at:new Date().toISOString()}).eq("id",RUN).eq("status","pending").eq("pilot_credits",cost).eq("max_credits",120).select("id").maybeSingle();
 if(claim.error||!claim.data){console.log("Benchmark not claimed; no calls made.");return;}
 const results=[];
 // At most two concurrent calls, at most twelve total scenarios, no retries.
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
