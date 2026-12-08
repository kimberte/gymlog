const fs=require("node:fs"),assert=require("node:assert/strict"),ts=require("typescript");
require.extensions[".ts"]=(mod,filename)=>mod._compile(ts.transpileModule(fs.readFileSync(filename,"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,filename);
const {parseInput,creditsFor,candidates,validateProgram,normalizeAiTarget,decodeAiExercise,MAX_INPUT_BYTES,MAX_OUTPUT_TOKENS,MODEL_INPUT_MICROUSD,MODEL_OUTPUT_MICROUSD}=require("../app/lib/aiBuilder.ts");
const {prepare}=require("../app/lib/aiBuilderServer.ts");
const {prescriptionDraft}=require("../app/lib/structuredCoaching.ts");
const input={goal:"Strength",level:"Intermediate",equipment:"Full gym",weeks:4,days:3,minutes:60,instructions:"Glutes and back",source:""};
assert.deepEqual(parseInput(input),input);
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
assert.ok(gatewaySource.includes('reasoning:{effort:"none"}'),"Gateway must use portable reasoning effort, not native instant");
assert.ok(gatewaySource.includes("max_tokens:MAX_OUTPUT_TOKENS"),"Provider output cap required");

for(const [raw,expected] of [["8 – 12 reps","8-12"],["30 seconds","30 sec"],["2 minutes","2 min"]])assert.equal(normalizeAiTarget(raw),expected);
for(const raw of ["AMRAP","10 per side","999","90 min","30-10","10 reps then 5"])assert.throws(()=>normalizeAiTarget(raw));
for(const [patch,code] of [[{id:"invented movement"},"exercise_id"],[{target:"AMRAP"},"target_format"],[{rpe:10},"rpe_range"]]){const bad=structuredClone(sample);Object.assign(bad.workouts[0].exercises[0],patch);assert.throws(()=>validateProgram(bad,input,ctx.allowed),e=>e.code===code);}

for(const wrapped of [{gym_log_program:sample},{program:{program_name:sample.name,days:sample.workouts}},{data:{title:sample.name,sessions:sample.workouts}},sample.workouts])assert.equal(validateProgram(wrapped,input,ctx.allowed).sessions.length,12);
for(const invalid of [{type:"object",properties:{name:{type:"string"}}},{program:{name:"Example",days:[]}},{program:{name:"",days:sample.workouts}}])assert.throws(()=>validateProgram(invalid,input,ctx.allowed));
const invalidWrapped=structuredClone(sample);invalidWrapped.workouts[0].exercises[0].id="not-an-exercise";assert.throws(()=>validateProgram({program:invalidWrapped},input,ctx.allowed),e=>e.code==="exercise_id");

const longInput={...input,weeks:12};const longContext=prepare(longInput,"");assert.ok(!Object.hasOwn(JSON.parse(longContext.body).request,"weeks"),"Do not request repeated weeks from AI");assert.equal(validateProgram(sample,longInput,ctx.allowed).sessions.length,36);assert.ok(MAX_OUTPUT_TOKENS===6500);assert.ok(Buffer.byteLength(longContext.body+longContext.system)<=MAX_INPUT_BYTES);
const studioSource=fs.readFileSync(require("node:path").join(__dirname,"../app/trainers/live/CoachProgramBuilder.tsx"),"utf8");assert.ok(studioSource.includes('isolated&&tab==="ai"'));assert.ok(studioSource.includes('if(isolated)return;'));assert.ok(studioSource.includes('setEditingId(null);changeDraft(list)'));

const fiveDay={...input,days:5,weeks:12};const fiveCtx=prepare(fiveDay,"");const compact={name:"Five day training",workouts:[0,1,2,4,5].map(day=>({day,title:"Day "+day,exercises:Array.from({length:5},(_,i)=>(i+1)+"|3|8-12|90|7")}))};const longPlan=validateProgram(compact,fiveDay,fiveCtx.allowed);assert.equal(longPlan.sessions.length,60);assert.ok(longPlan.sessions.every(w=>w.exercises.length===5&&prescriptionDraft(w.title,w.exercises).rows.length===15));assert.ok(JSON.stringify(compact).length<1200);assert.equal(decodeAiExercise("1|3|30 sec|60|7",fiveCtx.allowed).id,fiveCtx.allowed[0].id);for(const bad of ["0|3|8|90|7","999|3|8|90|7","1|3|8|90|7|x","1|3|8|a|7","1|99|8|90|7","1|3|AMRAP|90|7","1|3|8|999|7","1|3|8|90|10"]){const invalid=structuredClone(compact);invalid.workouts[0].exercises[0]=bad;assert.throws(()=>validateProgram(invalid,fiveDay,fiveCtx.allowed));}assert.equal(JSON.parse(fiveCtx.body).exercises[0].ref,1);

const {weeklyRequirements,requirementRefs}=require("../app/lib/aiBuilder.ts");
const deadInput={...fiveDay,level:"Advanced",instructions:"Two deadlifts a week one traditional and one variation"};
const deadCtx=prepare(deadInput,"");const rules=requirementRefs(deadInput,deadCtx.allowed);assert.equal(rules.length,1);assert.equal(rules[0].days,2);assert.equal(rules[0].split,true);assert.ok(rules[0].conventional.length&&rules[0].variants.length);const conventional=rules[0].conventional[0],variant=rules[0].variants[0],other=deadCtx.allowed.findIndex((e,i)=>!rules[0].refs.includes(i+1))+1;assert.ok(other>0);const exercise=(ref)=>ref+"|3|5|120|7";const deadPlan={name:"Strength",workouts:[0,1,2,4,5].map(day=>({day,title:day===0?"Heavy Deadlift & Back":"Workout "+day,exercises:[exercise(day===0?conventional:day===4?variant:other)]}))};assert.equal(validateProgram(deadPlan,deadInput,deadCtx.allowed).sessions.length,60);const missed=structuredClone(deadPlan);missed.workouts[0].exercises=[exercise(other)];assert.throws(()=>validateProgram(missed,deadInput,deadCtx.allowed),e=>e.code==="required_deadlift_frequency");const wrong=structuredClone(deadPlan);wrong.workouts[0].exercises=[exercise(variant)];assert.throws(()=>validateProgram(wrong,deadInput,deadCtx.allowed),e=>e.code==="required_deadlift_split");const extra=structuredClone(deadPlan);extra.workouts[2].exercises=[exercise(variant)];assert.throws(()=>validateProgram(extra,deadInput,deadCtx.allowed),e=>e.code==="required_deadlift_frequency");assert.deepEqual(weeklyRequirements("deadlift twice per week").map(r=>r.days),[2]);assert.deepEqual(weeklyRequirements("no deadlifts").map(r=>r.excluded),[true]);assert.throws(()=>prepare({...deadInput,equipment:"Bodyweight"},""),e=>e.code==="incompatible_requirements");
