const fs=require("node:fs"),assert=require("node:assert/strict"),ts=require("typescript");
require.extensions[".ts"]=(mod,filename)=>mod._compile(ts.transpileModule(fs.readFileSync(filename,"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,filename);
const {parseInput,creditsFor,candidates,validateProgram,normalizeAiTarget,decodeAiExercise,MAX_INPUT_BYTES,MAX_OUTPUT_TOKENS,MODEL_INPUT_MICROUSD,MODEL_OUTPUT_MICROUSD}=require("../app/lib/aiBuilder.ts");
const {prepare}=require("../app/lib/aiBuilderServer.ts");
const {prescriptionDraft}=require("../app/lib/structuredCoaching.ts");
const input={goal:"Strength",level:"Intermediate",equipment:"Full gym",weeks:4,days:3,minutes:60,instructions:"Glutes and back",source:""};
assert.deepEqual(parseInput(input),{...input,mandatory:[],excluded:[],limitations:""});
for(const patch of [{weeks:13},{weeks:0},{days:8},{minutes:1000},{instructions:"x".repeat(601)},{equipment:"anything"},{source:"x".repeat(151)}])assert.throws(()=>parseInput({...input,...patch}));
assert.deepEqual([1,2,4,5,8,9,12].map(creditsFor),[1,2,2,3,3,4,4]);
const ctx=prepare(input,"");assert.ok(ctx.allowed.length>10);assert.ok(Buffer.byteLength(ctx.body+ctx.system)<=MAX_INPUT_BYTES);
assert.ok((MAX_INPUT_BYTES+12000)*MODEL_INPUT_MICROUSD+MAX_OUTPUT_TOKENS*MODEL_OUTPUT_MICROUSD<50000,"price reserve exceeded");
const id=ctx.allowed[0].id;const sample={name:"Test plan",workouts:[0,2,4].map(day=>({day,title:"Workout "+day,exercises:[{id,sets:3,target:"8-10",rest:90,rpe:7}]}))};
const p=validateProgram(sample,input,ctx.allowed);assert.equal(p.sessions.length,12);assert.equal(new Set(p.sessions.map(w=>w.offset)).size,12);
assert.ok(p.sessions.every(w=>prescriptionDraft(w.title,w.exercises).rows.every(r=>!r.completed&&!r.reps&&!r.weight)));
for(const patch of [{id:"invented movement"},{sets:99},{target:"do anything"},{rest:9999},{rpe:10}]){const bad=structuredClone(sample);Object.assign(bad.workouts[0].exercises[0],patch);assert.throws(()=>validateProgram(bad,input,ctx.allowed));}
for(const mutate of [v=>v.workouts.pop(),v=>v.workouts[1].day=0,v=>v.workouts[0].day=7,v=>v.name="",v=>v.workouts[0].exercises=[]]){const bad=structuredClone(sample);mutate(bad);assert.throws(()=>validateProgram(bad,input,ctx.allowed));}
const body=candidates({...input,equipment:"Bodyweight"},"");assert.ok(body.length>0&&body.every(e=>e.equipment.every(x=>/bodyweight|mat|none/i.test(x))));
console.log("AI builder tests passed: bounded inputs, credit tiers, candidate allowlist, model output rejection, weekly expansion, no fabricated actuals and cost reservation calculation.");

const gatewaySource=fs.readFileSync(require("node:path").join(__dirname,"../app/lib/aiBuilderServer.ts"),"utf8");
assert.ok(gatewaySource.includes('reasoning:{effort:"minimal"}'),"Gemini Flash-Lite must use supported minimal reasoning");
assert.ok(gatewaySource.includes('only:["google","vertex"],order:["google","vertex"]'),"Allow both approved Gemini providers without changing the model");
assert.ok(gatewaySource.includes("max_tokens:repair?repair.maxTokens:MAX_OUTPUT_TOKENS"),"Provider output cap required");

for(const [raw,expected] of [["8 – 12 reps","8-12"],["30 seconds","30 sec"],["2 minutes","2 min"],["30s","30 sec"],["8–12reps","8-12"],["8 to 12","8-12"],["30 sec - 45 sec","30-45 sec"],["2m","2 min"],["8 reps - 12 reps","8-12"],["30−45 seconds","30-45 sec"]])assert.equal(normalizeAiTarget(raw),expected);
for(const raw of ["AMRAP","10 per side","999","90 min","30-10","10 reps then 5","30 sec-2 min","10 reps-30 sec","0","1-101","601s","31m","10/side","10 each","5 kg","2.5 min"])assert.throws(()=>normalizeAiTarget(raw));
for(const [patch,code] of [[{id:"invented movement"},"exercise_id"],[{target:"AMRAP"},"target_format"],[{rpe:10},"rpe_range"]]){const bad=structuredClone(sample);Object.assign(bad.workouts[0].exercises[0],patch);assert.throws(()=>validateProgram(bad,input,ctx.allowed),e=>e.code===code);}

for(const wrapped of [{gym_log_program:sample},{program:{program_name:sample.name,days:sample.workouts}},{data:{title:sample.name,sessions:sample.workouts}},sample.workouts])assert.equal(validateProgram(wrapped,input,ctx.allowed).sessions.length,12);
for(const invalid of [{type:"object",properties:{name:{type:"string"}}},{program:{name:"Example",days:[]}},{program:{name:"",days:sample.workouts}}])assert.throws(()=>validateProgram(invalid,input,ctx.allowed));
const invalidWrapped=structuredClone(sample);invalidWrapped.workouts[0].exercises[0].id="not-an-exercise";assert.throws(()=>validateProgram({program:invalidWrapped},input,ctx.allowed),e=>e.code==="exercise_id");

const longInput={...input,weeks:12};const longContext=prepare(longInput,"");assert.ok(!Object.hasOwn(JSON.parse(longContext.body).request,"weeks"),"Do not request repeated weeks from AI");assert.equal(validateProgram(sample,longInput,ctx.allowed).sessions.length,36);assert.ok(MAX_OUTPUT_TOKENS===6500);assert.ok(Buffer.byteLength(longContext.body+longContext.system)<=MAX_INPUT_BYTES);

const fiveDay={...input,days:5,weeks:12};const fiveCtx=prepare(fiveDay,"");const compact={name:"Five day training",workouts:[0,1,2,4,5].map(day=>({day,title:"Day "+day,exercises:Array.from({length:5},(_,i)=>(i+1)+"|3|8-12|90|7")}))};const longPlan=validateProgram(compact,fiveDay,fiveCtx.allowed);assert.equal(longPlan.sessions.length,60);assert.ok(longPlan.sessions.every(w=>w.exercises.length===5));assert.equal(prescriptionDraft(longPlan.sessions[0].title,longPlan.sessions[0].exercises).rows.length,15);assert.equal(prescriptionDraft(longPlan.sessions[15].title,longPlan.sessions[15].exercises).rows.length,10);assert.ok(JSON.stringify(compact).length<1200);assert.equal(decodeAiExercise("1|3|30 sec|60|7",fiveCtx.allowed).id,fiveCtx.allowed[0].id);for(const bad of ["0|3|8|90|7","999|3|8|90|7","1|3|8|90|7|x","1|3|8|a|7","1|99|8|90|7","1|3|AMRAP|90|7","1|3|8|999|7","1|3|8|90|10"]){const invalid=structuredClone(compact);invalid.workouts[0].exercises[0]=bad;assert.throws(()=>validateProgram(invalid,fiveDay,fiveCtx.allowed));}assert.equal(JSON.parse(fiveCtx.body).exercises[0].ref,1);

const {weeklyRequirements,requirementRefs}=require("../app/lib/aiBuilder.ts");
const deadInput={...fiveDay,level:"Advanced",instructions:"Two deadlifts a week one traditional and one variation"};
const deadCtx=prepare(deadInput,"");const rules=requirementRefs(deadInput,deadCtx.allowed);assert.equal(rules.length,1);assert.equal(rules[0].days,2);assert.equal(rules[0].split,true);assert.ok(rules[0].conventional.length&&rules[0].variants.length);const conventional=rules[0].conventional[0],variant=rules[0].variants[0],other=deadCtx.allowed.findIndex((e,i)=>!rules[0].refs.includes(i+1))+1;assert.ok(other>0);const exercise=(ref)=>ref+"|3|5|120|7";const deadPlan={name:"Strength",workouts:[0,1,2,4,5].map(day=>({day,title:day===0?"Heavy Deadlift & Back":"Workout "+day,exercises:[exercise(day===0?conventional:day===4?variant:other)]}))};assert.equal(validateProgram(deadPlan,deadInput,deadCtx.allowed).sessions.length,60);const missed=structuredClone(deadPlan);missed.workouts[0].exercises=[exercise(other)];assert.throws(()=>validateProgram(missed,deadInput,deadCtx.allowed),e=>e.code==="required_deadlift_frequency");const wrong=structuredClone(deadPlan);wrong.workouts[0].exercises=[exercise(variant)];assert.throws(()=>validateProgram(wrong,deadInput,deadCtx.allowed),e=>e.code==="required_deadlift_split");const extra=structuredClone(deadPlan);extra.workouts[2].exercises=[exercise(variant)];assert.throws(()=>validateProgram(extra,deadInput,deadCtx.allowed),e=>e.code==="required_deadlift_frequency");assert.deepEqual(weeklyRequirements("deadlift twice per week").map(r=>r.days),[2]);assert.deepEqual(weeklyRequirements("no deadlifts").map(r=>r.excluded),[true]);assert.throws(()=>prepare({...deadInput,equipment:"Bodyweight"},""),e=>e.code==="incompatible_requirements");

const {readPrescription,writePrescription,validatePrescriptionLines}=require("../app/lib/structuredCoaching.ts");const paraphrase={...deadInput,instructions:"Two deadlift variations a week, 1 traditional and 1 variation"};assert.equal(weeklyRequirements(paraphrase.instructions)[0]?.split,true);assert.throws(()=>validateProgram(extra,paraphrase,deadCtx.allowed),e=>e.code==="required_deadlift_frequency");const testRpe=readPrescription(longPlan.sessions[0].exercises[0]);assert.equal(testRpe.targets[0].rpe,"7");assert.equal(testRpe.targets[0].load,"");assert.ok(validatePrescriptionLines([writePrescription(testRpe)]));assert.equal(readPrescription(longPlan.sessions[5].exercises[0]).targets[0].rpe,"7.5");assert.equal(readPrescription(longPlan.sessions[15].exercises[0]).sets,"2");assert.equal(readPrescription(longPlan.sessions[15].exercises[0]).targets[0].rpe,"5");assert.ok(longPlan.review.progression.includes("fourth week"));

const {planRequiredWeek}=require("../app/lib/aiBuilder.ts");const strictInput={...fiveDay,level:"Advanced",instructions:"Two deadlift variations a week, one conventional and one variation. Squat twice per week and bench press twice per week. No leg press."};const strictCtx=prepare(strictInput,"");assert.equal(strictCtx.planned.length,5);assert.equal(strictCtx.planned.flatMap(p=>p.main).length,6);assert.equal(strictCtx.planned.flatMap(p=>p.main).filter(m=>m.family==="deadlift").length,2);assert.ok(!strictCtx.allowed.some(e=>/leg press/i.test(e.name)));const strictBody=JSON.parse(strictCtx.body);assert.equal(strictBody.locked_schedule.length,5);const supportRef=strictBody.exercises[0].ref;const wrongRefs=strictCtx.planned.flatMap(p=>p.main).map(m=>m.ref);const mixed={name:"Strength test",workouts:strictCtx.planned.map(p=>({day:p.slot,title:"AI workout",exercises:[supportRef+"|3|10|60|7",wrongRefs[0]+"|3|5|150|7"]}))};const lockedResult=validateProgram(mixed,strictInput,strictCtx.allowed,strictCtx.planned);assert.equal(lockedResult.sessions.length,60);assert.ok(lockedResult.review.requirements.some(r=>r==="Exclude leg press"));assert.ok(lockedResult.review.warnings[0].includes("omitted"));assert.ok(!lockedResult.sessions.some(w=>w.exercises.some(l=>/leg press/i.test(l))));for(let i=0;i<12;i++){const wk=lockedResult.sessions.filter(w=>Math.floor(w.offset/7)===i);assert.equal(wk.filter(w=>w.exercises.some(l=>/deadlift/i.test(l))).length,2);}

const {weeklyMovementVolume}=require("../app/lib/aiBuilder.ts");
const powerInput={...strictInput,instructions:"Build a balanced powerbuilding program focused on strength and muscle growth. Two deadlift variations a week, one conventional and one variation. Squat twice per week and bench press twice per week. Avoid consecutive heavy lower-body sessions. Include adequate back, shoulder and arm training. No leg press. Prioritize compound lifts before accessories. Allow sufficient rest between heavy sets and keep every workout within 60 minutes, including warm-up."};
const powerCtx=prepare(powerInput,"");const powerBody=JSON.parse(powerCtx.body);for(const g of ["horizontal pull","vertical pull","biceps","triceps","shoulder isolation","hamstring curl"])assert.ok(powerBody.exercises.some(e=>e.pattern===g),"Missing candidate group "+g);assert.ok(!powerCtx.allowed.some(e=>/reformer|pilates|yoga/i.test(e.name)));
const badGroups=["hip dominant","vertical push","horizontal push"];const badPower={name:"Unbalanced test",workouts:powerCtx.planned.map(p=>({day:p.slot,title:"Support",exercises:powerBody.exercises.filter(e=>badGroups.includes(e.pattern)).slice(0,3).map(e=>e.ref+"|3|10|60|7")}))};
const balanced=validateProgram(badPower,powerInput,powerCtx.allowed,powerCtx.planned);const base=balanced.sessions.filter(w=>w.offset<7);const volume=weeklyMovementVolume(base);assert.ok(volume["horizontal pull"]>=6);assert.ok(volume["vertical pull"]>=6);assert.ok(volume.biceps>=3);assert.ok(volume.triceps>=3);assert.ok(volume["shoulder isolation"]>=3);assert.ok(!base.some(w=>w.exercises.some(l=>/leg press|reformer/i.test(l))));assert.ok(balanced.review.warnings.some(w=>w.includes("movement balance")));assert.equal(balanced.sessions.length,60);

const individualFocus={...input,weeks:2,instructions:"Build a three-day strength program focused on improving bench press, squat and deadlift. Include appropriate accessory exercises for balanced muscle development. Keep workouts under 60 minutes and schedule recovery days between sessions."};
const individualCtx=prepare(individualFocus,"");assert.equal(individualCtx.planned.length,3);assert.equal(individualCtx.planned.flatMap(p=>p.main).length,3);assert.ok(weeklyRequirements(individualFocus.instructions).every(r=>r.focus));const individualSupport=JSON.parse(individualCtx.body).exercises.find(e=>e.pattern==="horizontal pull").ref;const noMain={name:"Strength",workouts:individualCtx.planned.map(p=>({day:p.slot,title:"Incorrect title",exercises:[individualSupport+"|3|10|90|7"]}))};const individualResult=validateProgram(noMain,individualFocus,individualCtx.allowed,individualCtx.planned);assert.equal(individualResult.sessions.length,6);for(const name of [/deadlift/i,/squat/i,/bench press/i])assert.ok(individualResult.sessions.filter(w=>w.offset<7).some(w=>w.exercises.some(l=>name.test(l))));const falseTitle={...sample,workouts:sample.workouts.map(w=>({...w,title:"Bench Press & Deadlift"}))};const corrected=validateProgram(falseTitle,input,ctx.allowed);assert.ok(corrected.review.warnings.some(w=>w.includes("workout titles")));

const {resolvePlannedDays}=require("../app/lib/aiBuilder.ts");
const slotPlans=individualCtx.planned;
for(const format of [p=>p.slot,p=>p.slot+1,p=>p.day,p=>p.day+1]){
 const numbered={...noMain,workouts:slotPlans.map(p=>({day:format(p),title:"Support",exercises:[individualSupport+"|3|10|90|7"]})).reverse()};
 const result=validateProgram(numbered,individualFocus,individualCtx.allowed,slotPlans);
 assert.deepEqual(result.sessions.map(w=>w.offset),[0,2,4,7,9,11]);
 assert.deepEqual(result.sessions.map(w=>w.exercises),individualResult.sessions.map(w=>w.exercises));
}
for(const invalid of [[0,0,2],[0,2,6],[0,2,8],[-1,1,2],[0,1.5,2],[0,"1",2]])assert.throws(()=>resolvePlannedDays(invalid.map(day=>({day})),slotPlans),e=>e.code==="day_offset");
for(const format of [p=>p.slot,p=>p.slot+1,p=>p.day,p=>p.day+1]){
 const slots=powerCtx.planned;
 assert.deepEqual(slots.map(p=>resolvePlannedDays(slots.map(x=>({day:format(x)})),slots).get(format(p))),slots.map(p=>p.slot));
}
console.log("Locked schedule numbering regression checks passed: slot indices, weekday offsets, one-based numbering, shuffled response order and invalid numbering.");

const {importAiCalendar}=require("../app/lib/aiCalendarImport.ts");
let seq=0;const opts={isolated:true,id:()=>"test-"+(++seq)};
const empty={};const calendarResult=importAiCalendar(empty,individualResult,"2027-01-04",opts);assert.equal(calendarResult.count,6);assert.deepEqual(Object.keys(calendarResult.workouts).sort(),["2027-01-04","2027-01-06","2027-01-08","2027-01-11","2027-01-13","2027-01-15"]);assert.deepEqual(empty,{});for(const day of Object.values(calendarResult.workouts)){const row=day.entries[0];assert.equal(row.mode,"structured");assert.equal(row.completedAt,null);assert.ok(row.structured.rows.every(r=>!r.completed&&!r.reps&&!r.weight&&r.targetRpe));assert.ok(row.structured.personalPlan.length);}
const firstDate="2027-01-04",lastDate="2027-01-15",original=calendarResult.workouts[lastDate].entries[0];const occupied={[lastDate]:{entries:[original,{...original,id:"two"},{...original,id:"three"}]}};const snapshot=JSON.stringify(occupied);assert.ok(importAiCalendar(occupied,individualResult,firstDate,opts).error.includes(lastDate));assert.equal(JSON.stringify(occupied),snapshot);assert.ok(importAiCalendar({},individualResult,"2027-02-30",opts).error);assert.ok(importAiCalendar({}, {...individualResult,sessions:[individualResult.sessions[0],individualResult.sessions[0]]},firstDate,opts).error);
console.log("AI calendar import checks passed: exact dates, recovery days, blank actuals, RPE targets, non-destructive capacity rejection and invalid dates.");



const {MASTER_EXERCISES}=require("../app/lib/exerciseRegistry.ts");
const pin=MASTER_EXERCISES.find(e=>e.name==="Pin Press");
const squat=MASTER_EXERCISES.find(e=>e.name==="Back squat");
const dl=MASTER_EXERCISES.find(e=>e.name==="Barbell deadlift");
assert.ok(pin&&squat&&dl,"Canonical required lifts available");
const guided=parseInput({...input,days:5,mandatory:[pin.id,squat.id,dl.id],excluded:[id].filter(x=>![pin.id,squat.id,dl.id].includes(x)),limitations:"Avoid painful pressing ranges"});
const guidedCtx=prepare(guided,"");
assert.equal(guidedCtx.planned.flatMap(s=>s.main).length,3);
assert.ok(guidedCtx.planned.flatMap(s=>s.main).some(m=>m.name==="Pin Press"));
const support=guidedCtx.allowed.findIndex(e=>!guided.mandatory.includes(e.id))+1;
const guidedOutput={name:"Guided strength",workouts:guidedCtx.planned.map(s=>({day:s.slot,title:"Training day",exercises:[support+"|2|8-10|60|6"]}))};
const guidedPlan=validateProgram(guidedOutput,guided,guidedCtx.allowed,guidedCtx.planned);
assert.equal(guidedPlan.sessions.length,20);
for(let w=0;w<guided.weeks;w++)for(const e of [pin,squat,dl])assert.ok(guidedPlan.sessions.filter(s=>Math.floor(s.offset/7)===w).some(s=>s.exercises.some(l=>l.startsWith(e.name+" · "))));
assert.throws(()=>parseInput({...input,mandatory:[pin.id],excluded:[pin.id]}));
assert.throws(()=>prepare({...guided,equipment:"Bodyweight"},""));
assert.ok(!guidedCtx.allowed.some(e=>guided.excluded.includes(e.id)));
console.log("Shared guided builder checks passed: exact pin press, squat and deadlift in every week; equipment conflicts and exclusions checked.");

const {coachingGuidance,retrieveProgramReferences,auditIntelligenceLibrary,reviewPayload}=require("../app/lib/gymLogIntelligence.ts");
assert.ok(coachingGuidance(input).includes("priority lifts"));
assert.ok(coachingGuidance({...input,goal:"Yoga",level:"Beginner"}).includes("inversions"));
const refs=retrieveProgramReferences(input,ctx.allowed);
assert.ok(refs.length<=2);
assert.ok(Buffer.byteLength(JSON.stringify(refs))<=1200);
assert.ok(refs.every(r=>r.prescriptions.length>=2&&r.prescriptions.every(s=>ctx.allowed.some(e=>s.startsWith(e.name+"|")))));
const audit=auditIntelligenceLibrary();assert.ok(audit.programs>500&&audit.exercises>100&&audit.prescriptions>0);
console.log("Gym Log Intelligence library audit:",JSON.stringify(audit));
const review=JSON.parse(reviewPayload(input,p));assert.equal(review.sessions.length,p.sessions.length);assert.ok(review.sessions.every(w=>w.exercises.every(i=>i>=0&&i<review.entries.length)));
console.log("Gym Log Intelligence V1 checks passed: bounded references, canonical allowlist, guidance, complete review payload.");

{
 const {PROGRAMS}=require("../app/lib/programs.ts");
 const {getProgramWorkouts}=require("../app/workout-programs/programWorkouts.ts");
 const {MASTER_EXERCISES,getMasterExercise}=require("../app/lib/exerciseRegistry.ts");
 const {readPrescription,validPrescription,validatePrescriptionLines}=require("../app/lib/structuredCoaching.ts");
 const missing=MASTER_EXERCISES.filter(e=>!e.details).map(e=>e.name);
 const names=new Map(),invalid=new Map();let grouped=0,invalidSessions=0;
 for(const p of PROGRAMS)for(const w of getProgramWorkouts(p)){
  if(!validatePrescriptionLines(w.exercises))invalidSessions++;
  for(const line of w.exercises){
   const e=readPrescription(line);
   if(!getMasterExercise(e.name)){const k=e.name;let v=names.get(k)||{count:0,sample:line};v.count++;names.set(k,v);}
   if(!validPrescription(e)){const k=e.sets?"invalid target or metadata":"unparsed";const sample=invalid.get(k)||{count:0,examples:[]};sample.count++;if(sample.examples.length<35&&!sample.examples.includes(line))sample.examples.push(line);invalid.set(k,sample);}
   else if(e.block)grouped++;
  }
 }
 console.log("Intelligence audit missing identities: "+JSON.stringify(missing));
 const list=[...names.entries()].sort((a,b)=>b[1].count-a[1].count);
 for(let i=0;i<list.length;i+=50)console.log("Intelligence audit unresolved "+i+": "+JSON.stringify(list.slice(i,i+50).map(([name,v])=>[name,v.count,v.sample.slice(0,140)])));
 console.log("Intelligence audit invalid: "+JSON.stringify([...invalid]));
 console.log("Intelligence audit grouped slots: "+grouped+"; invalid full sessions: "+invalidSessions);
 const gaps=[];
 for(const p of PROGRAMS){
  const slots=[];let count=0,unknownCount=0;
  for(const w of getProgramWorkouts(p))for(const line of w.exercises){
   const e=readPrescription(line);
   const bad=!validPrescription(e),unresolved=!getMasterExercise(e.name);
   if(bad)count++;if(unresolved)unknownCount++;
   if((bad||unresolved)&&!slots.includes(line))slots.push(line);
  }
  if(count||unknownCount)gaps.push({slug:p.slug,invalid:count,unknown:unknownCount,slots});
 }
 for(let i=0;i<gaps.length;i+=10)console.log("Intelligence gap programs "+i+": "+JSON.stringify(gaps.slice(i,i+10).map(({slug,invalid,unknown})=>({slug,invalid,unknown}))));
 for(const g of gaps)console.log("Intelligence gap "+g.slug+": "+JSON.stringify(g.slots.map(s=>s.slice(0,180))));

}

// Live benchmark regressions: affirmative focus clauses and equivalent explicit rest units.
const directFocus={...input,instructions:"Improve bench press, squat and deadlift. Train on nonconsecutive days. Include balanced accessories and stay within 60 minutes including warm-up."};
assert.deepEqual(weeklyRequirements(directFocus.instructions).map(r=>r.family).sort(),["bench","deadlift","squat"]);
assert.equal(prepare(directFocus,"").planned.flatMap(s=>s.main).length,3);
assert.equal(decodeAiExercise("1|1|60 sec|15 sec|3",ctx.allowed).rest,15);
assert.equal(decodeAiExercise("1|1|60 sec|15 seconds|3",ctx.allowed).rest,15);
assert.throws(()=>decodeAiExercise("1|1|60 sec|2 min|3",ctx.allowed));
assert.throws(()=>decodeAiExercise("1|1|60 sec|15-20 sec|3",ctx.allowed));
console.log("Benchmark regressions passed: direct lift focus and explicit seconds in rest field.");

const {exactEquipmentCompatible,parseExactEquipment}=require("../app/lib/aiEquipment.ts");
assert.equal(exactEquipmentCompatible(["Dumbbell","Bench"],["dumbbells","bench"]),true);
assert.equal(exactEquipmentCompatible(["Dumbbells","Incline bench"],["dumbbells","bench"]),false);
assert.equal(exactEquipmentCompatible(["Dumbbells","Incline bench"],["dumbbells","adjustable bench"]),true);
assert.equal(exactEquipmentCompatible(["Barbell","Rack"],["barbell"]),false);
assert.equal(exactEquipmentCompatible(["Cable machine"],["dumbbells","bench"]),false);
assert.equal(exactEquipmentCompatible(["Dumbbell or bodyweight"],[]),true);
assert.throws(()=>parseExactEquipment(["invented device"]));
const custom=parseInput({...input,equipment:"Custom equipment",availableEquipment:["dumbbells","bench"]});
const customCtx=prepare(custom,"");assert.ok(customCtx.allowed.length>0&&customCtx.allowed.every(e=>exactEquipmentCompatible(e.equipment,custom.availableEquipment)));
assert.ok(!customCtx.allowed.some(e=>/cable|barbell|machine/i.test(e.name)&&!e.equipment.every(q=>exactEquipmentCompatible([q],custom.availableEquipment))));
console.log("Exact equipment tests passed: all-of requirements, explicit alternatives, bench capability and unknown item rejection.");

const {correctionFitsBudget}=require("../app/lib/aiBuilderServer.ts");
assert.equal(correctionFitsBudget(4,{input_tokens:4000,output_tokens:600,estimated_microusd:2000},13000),true);
assert.equal(correctionFitsBudget(1,{input_tokens:4000,output_tokens:600,estimated_microusd:11000},13000),false);
assert.equal(correctionFitsBudget(4,{},13000),false);
assert.equal(correctionFitsBudget(4,{input_tokens:4000,output_tokens:600,estimated_microusd:2000},15000),false);
console.log("Bounded correction budget tests passed: known usage, context cap and conservative reserve.");

const factsV12=JSON.parse(reviewPayload(input,p));assert.equal(factsV12.schedule_facts.length,input.weeks);assert.ok(factsV12.schedule_facts.every(w=>w.training_days===input.days));assert.equal(factsV12.week_one.length,input.days);
const aerobicV12=parseInput({...input,goal:"Endurance",level:"Beginner",minutes:30,instructions:"Treadmill walking and stationary cycling"});assert.ok(candidates(aerobicV12,"").length>0&&candidates(aerobicV12,"").every(e=>e.kind==="Cardio"));
const beginnerV12=prepare(parseInput({...input,goal:"General fitness",level:"Beginner",equipment:"Bodyweight",minutes:30,instructions:"Full body"}),"");assert.ok(beginnerV12.allowed.some(e=>e.movement==="horizontal push"));
console.log("Goal-specific and grounded review tests passed.");

const {estimatedSeconds,fitSessionTime}=require("../app/lib/aiBuilder.ts");
assert.equal(estimatedSeconds(["Barbell bench press · 3 sets × 5 reps · Rest: 180 sec"]),960);
const shortFit={...input,minutes:20};const lengthy=[{offset:0,title:"Test",exercises:["Barbell bench press · 6 sets × 8 reps · Rest: 180 sec","Cable row (seated) · 3 sets × 12 reps · Rest: 90 sec"]}];
assert.ok(fitSessionTime(shortFit,lengthy,null).length);assert.ok(estimatedSeconds(lengthy[0].exercises)<=1200);
console.log("Session time fitting tests passed.");

const {requestedAerobic,simpleAerobic}=require("../app/lib/aiBuilder.ts");
const ae=parseInput({...input,goal:"Endurance",level:"Beginner",minutes:30,instructions:"Improve aerobic fitness with treadmill walking and stationary cycling. Keep most work conversational. No high-intensity sprinting."});assert.equal(simpleAerobic(ae),true);assert.equal(requestedAerobic(ae).length,2);
const ac=prepare(ae,"");const ar=ac.allowed.findIndex(e=>e.id===requestedAerobic(ae)[0])+1;const ap=validateProgram({name:"Cardio",workouts:[0,2,4].map(day=>({day,title:"Walking",exercises:[ar+"|1|20 min|0|5"]}))},ae,ac.allowed,ac.planned);assert.equal(ap.sessions.length,12);assert.ok(ap.sessions.every(w=>estimatedSeconds(w.exercises)<=1800&&readPrescription(w.exercises[0]).targets.length===3));for(const id of requestedAerobic(ae))assert.ok(ap.sessions.slice(0,3).some(w=>w.exercises.some(l=>ac.allowed.find(e=>e.id===id)?.name===readPrescription(l).name)));assert.ok(parseInt(readPrescription(ap.sessions[6].exercises[0]).targets[1].reps)>parseInt(readPrescription(ap.sessions[0].exercises[0]).targets[1].reps));console.log("Explicit beginner aerobic phase and modality tests passed.");

const aeFacts=JSON.parse(reviewPayload(ae,ap));assert.equal(aeFacts.calendar_days,28);assert.ok(aeFacts.entries.every(e=>e.includes("|1|")&&e.includes("One continuous activity")));assert.ok(aeFacts.schedule_facts.every(w=>w.estimated_minutes.every(m=>m<=30)));console.log("Aerobic review representation tests passed.");

const {progressedRepTarget,safeSubstitutionSuggestions}=require("../app/lib/aiBuilder.ts");
assert.equal(progressedRepTarget({...input,goal:"Hypertrophy"},"Dumbbell bench press","8-12",2),"10-12");assert.equal(progressedRepTarget({...input,goal:"Hypertrophy",instructions:"10 reps"},"Dumbbell bench press","8-12",2),"8-12");assert.equal(progressedRepTarget({...input,weeks:8,level:"Intermediate"},"Barbell bench press","4-6",5),"3-5");assert.equal(progressedRepTarget({...input,goal:"Hypertrophy"},"Plank","30-45 sec",2),"30-45 sec");
const noRackV14=candidates(parseInput({...input,equipment:"Custom equipment",availableEquipment:["barbell","bench"]}),"");assert.ok(!noRackV14.some(e=>e.name==="Barbell bench press"));
const noAnchorV14=candidates(parseInput({...input,equipment:"Custom equipment",availableEquipment:["resistance bands"]}),"");assert.ok(!noAnchorV14.some(e=>/^(band pull through|banded face pull)$/i.test(e.name)));
const altsV14=safeSubstitutionSuggestions({...input,instructions:""},[{offset:0,title:"Row",exercises:["Cable row (seated) · 3 sets × 10 reps · Rest: 90 sec"]}],ctx.allowed);assert.ok(altsV14.every(s=>s.alternatives.every(n=>ctx.allowed.some(e=>e.name===n))));assert.deepEqual(safeSubstitutionSuggestions({...input,instructions:"No cable row"},[{offset:0,title:"Row",exercises:["Cable row (seated) · 3 sets × 10 reps · Rest: 90 sec"]}],ctx.allowed),[]);
console.log("V1.4 progression, verified setup requirements and constrained alternatives passed.");

const bandOnlyV15=candidates(parseInput({...input,equipment:"Custom equipment",availableEquipment:["resistance bands"],goal:"General fitness",level:"Beginner"}),"");assert.ok(!bandOnlyV15.some(e=>/^(band row|band lat pulldown|band chest press|band triceps pressdown|band external rotation|external rotation \(band\)|band internal rotation)$/i.test(e.name)));
const anchorV15=candidates(parseInput({...input,equipment:"Custom equipment",availableEquipment:["resistance bands","band anchor"],goal:"General fitness",level:"Beginner"}),"");assert.ok(anchorV15.some(e=>e.name==="Band Row"));
const regV15=require("../app/lib/exerciseRegistry.ts");const builderV15=require("../app/lib/aiBuilder.ts");assert.equal(builderV15.movementGroup(regV15.getMasterExercise("Reverse Nordic Curl")),"knee dominant");assert.ok(builderV15.candidates(parseInput({...input,equipment:"Bodyweight",goal:"General fitness",level:"Beginner"}),"").some(e=>/prone [tw] raise/i.test(e.name)));
console.log("V1.5 anchor and movement classification tests passed.");

const benchmarkV15=require("./ai-benchmark-scenarios.cjs").scenarios;assert.equal(benchmarkV15.length,60);assert.equal(new Set(benchmarkV15.map(c=>c.id)).size,60);for(const c of benchmarkV15)parseInput(c.input);console.log("60 unique benchmark scenarios passed input validation.");

assert.equal(exactEquipmentCompatible(["Cable machine or resistance bands + band anchor"],["resistance bands"]),false);assert.equal(exactEquipmentCompatible(["Cable machine or resistance bands + band anchor"],["resistance bands","band anchor"]),true);assert.equal(exactEquipmentCompatible(["Cable machine or resistance bands + band anchor"],["cable machine"]),true);assert.equal(exactEquipmentCompatible(["Cable machine or resistance bands + band anchor"],["band anchor"]),false);
const noAnchorV151=candidates(parseInput({...input,equipment:"Custom equipment",availableEquipment:["resistance bands"],goal:"General fitness",level:"Beginner"}),"");assert.ok(!noAnchorV151.some(e=>/^pallof press$/i.test(e.name)));console.log("Compound equipment alternative tests passed.");

const mindV16={...input,goal:"Yoga",level:"Beginner",equipment:"Bodyweight",weeks:4,instructions:"Gentle yoga"};
assert.equal(progressedRepTarget(mindV16,"Downward dog","20-40 sec",2),"30-40 sec");assert.equal(progressedRepTarget(mindV16,"Downward dog","20-40 sec",3),"20-40 sec");assert.equal(progressedRepTarget({...mindV16,instructions:"Hold for 20-40 seconds"},"Downward dog","20-40 sec",2),"20-40 sec");assert.equal(progressedRepTarget({...mindV16,instructions:"Restorative yoga"},"Downward dog","20-40 sec",2),"20-40 sec");assert.equal(progressedRepTarget({...mindV16,goal:"Pilates"},"Pilates single leg circle","6-10",2),"8-10");assert.equal(progressedRepTarget({...mindV16,limitations:"Shoulder discomfort"},"Downward dog","20-40 sec",2),"20-40 sec");assert.equal(progressedRepTarget(mindV16,"Downward dog","30 sec",2),"30 sec");console.log("V1.6 mind-body progression and explicit target preservation tests passed.");

// Explicit plan frequency wins over the dropdown, while lift-frequency and existing-routine
// descriptions still use the selected schedule and all generated weeks remain strictly validated.
const {resolveSchedulePreference}=require("../app/lib/aiBuilder.ts");
const conflict={...input,goal:"Endurance",equipment:"Custom equipment",availableEquipment:["treadmill"],minutes:30,instructions:"This is a 2 day a week max cardio supplement to current strength training, treadmill centric"};
const resolvedConflict=parseInput(conflict);assert.equal(resolvedConflict.days,2);assert.match(resolvedConflict.scheduleNote,/2 instead of the selected 3/);
assert.equal(resolveSchedulePreference(3,"I want to train four days per week.").days,4);
assert.equal(resolveSchedulePreference(5,"At most 2 days per week.").days,2);
assert.equal(resolveSchedulePreference(2,"Maximum 4 days per week.").days,2);
assert.equal(resolveSchedulePreference(3,"I already lift five days per week.").days,3);
assert.equal(resolveSchedulePreference(3,"Deadlift twice per week.").days,3);
assert.equal(resolveSchedulePreference(3,"Squat 2 days per week.").days,3);
assert.equal(resolveSchedulePreference(3,"2 days per week of deadlifts.").days,3);
assert.equal(resolveSchedulePreference(3,"I want to train 2 days a week; make it 4 days per week.").days,3);
assert.equal(parseInput({...input,scheduleNote:"Injected warning"}).scheduleNote,undefined);
const conflictCtx=prepare(resolvedConflict,"");
assert.equal(JSON.parse(conflictCtx.body).request.days,2);
const twoDayDraft={name:"Endurance Supplement Week",workouts:[1,3].map(day=>({day,title:"Treadmill Aerobic Session",exercises:["2|1|20 min|0|5","6|1|10 min|0|4"]}))};
const twoDayProgram=validateProgram(twoDayDraft,resolvedConflict,conflictCtx.allowed,conflictCtx.planned);
assert.equal(twoDayProgram.sessions.length,8);
assert.ok(twoDayProgram.review.warnings.some(w=>w.includes("2 instead of the selected 3")));
for(let i=0;i<4;i++)assert.equal(twoDayProgram.sessions.filter(s=>Math.floor(s.offset/7)===i).length,2);
assert.throws(()=>validateProgram({...twoDayDraft,workouts:[...twoDayDraft.workouts,{...twoDayDraft.workouts[0],day:5}]},resolvedConflict,conflictCtx.allowed,conflictCtx.planned),e=>e.code==="day_count");
console.log("Schedule preference tests passed: explicit weekly limit, actual treadmill failure replay, eight workouts across four weeks, visible adjustment, unchanged exercise-specific frequency and strict day-count validation.");
