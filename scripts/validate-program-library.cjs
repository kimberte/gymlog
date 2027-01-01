// Execute the real TypeScript writer, parser and personal importer without a browser.
const fs=require("node:fs"),assert=require("node:assert/strict"),ts=require("typescript");
require.extensions[".ts"]=(mod,filename)=>mod._compile(ts.transpileModule(fs.readFileSync(filename,"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,filename);
const {ORIGINAL_PROGRAM_BLOCKS}=require("../app/workout-programs/originalProgramBlocks.ts");
const {PROGRAMS}=require("../app/lib/programs.ts");
const {MASTER_EXERCISE_NAMES:EXERCISES,MASTER_EXERCISES,EXERCISE_ALIAS_GROUPS,canonicalExercise,canonicalProgramLine,exerciseMatches,LEGACY_EXERCISE_SLUGS,getMasterExerciseBySlug}=require("../app/lib/exerciseRegistry.ts");
const {readPrescription,writePrescription,validatePrescriptionLines,prescriptionDraft}=require("../app/lib/structuredCoaching.ts");
const {structuredProgramImport}=require("../app/lib/structuredProgramImport.ts");
const {parseStructuredFromNotes,compileStructuredBlock}=require("../app/lib/structuredNotes.ts");
const {compactBlocks}=require("../app/lib/compactPlans.ts");
const {programIntros}=require("../app/lib/programIntros.ts");
const catalog=new Map(PROGRAMS.map(p=>[p.slug,p]));
assert.equal(catalog.size,PROGRAMS.length,"Duplicate catalog slug");
for (const [slug, intro] of Object.entries(programIntros)) {
  assert.equal(catalog.get(slug)?.description, intro, slug+" missing reviewed introduction");
}
assert.equal(new Set(Object.values(programIntros)).size,Object.keys(programIntros).length);
assert.ok(PROGRAMS.every(p=>p.description.trim()!==p.name && !p.description.includes("Use it as a starting point for organizing")));
let sessions=0,sets=0;
for(const [slug,block] of Object.entries({...ORIGINAL_PROGRAM_BLOCKS,...compactBlocks})){
 const program=catalog.get(slug);assert.ok(program,slug+" missing from catalog");
 assert.equal(block.workouts.length,program.days*(slug==="deload-strength-week"?1:4),slug+" session count");
 const offsets=block.workouts.map(w=>w.offsetDays);
 assert.equal(new Set(offsets).size,offsets.length,slug+" duplicate date");
 assert.ok(offsets.every((d,i)=>Number.isInteger(d)&&d>=0&&d<28&&(!i||d>offsets[i-1])),slug+" offsets");
 for(const w of block.workouts){
  const label=slug+" "+w.day;assert.ok(validatePrescriptionLines(w.exercises),label+" invalid prescriptions");
  let n=0;
  for(const line of w.exercises){const e=readPrescription(line);assert.ok(EXERCISES.includes(e.name),label+" unknown exercise "+e.name);assert.deepEqual(readPrescription(writePrescription(e)),e,label+" serialization");n+=Number(e.sets);}
  const trainer=prescriptionDraft(w.focus,w.exercises),personal=structuredProgramImport(w.focus,w.exercises,w.guidance);
  assert.equal(personal.review,0,label+" unexpected manual review");
  assert.equal(trainer.rows.length,n,label+" trainer set count");assert.equal(personal.structured.rows.length,n,label+" personal set count");
  for(let i=0;i<n;i++){const a=trainer.rows[i],b=personal.structured.rows[i];for(const key of ["name","targetReps","targetLoad","targetRest","targetRpe","targetRir","targetTempo","setType","blockRound"]){assert.deepEqual(a[key],b[key],label+" "+key);}assert.ok(!a.completed&&!b.completed&&!a.reps&&!b.reps&&!a.weight&&!b.weight,label+" fabricated actuals");}
  const restored=parseStructuredFromNotes(personal.notes);assert.ok(restored,label+" notes decode failed");assert.equal(restored.rows.length,n,label+" restored set count");
  sessions++;sets+=n;
 }
}
console.log("Validated "+(Object.keys(ORIGINAL_PROGRAM_BLOCKS).length+Object.keys(compactBlocks).length)+" dedicated blocks, "+sessions+" sessions, "+sets+" sets; "+catalog.size+" catalog entries.");

// Duration regressions: no fabricated actuals, same serialization and reporting semantics on both sides.
const {defaultExercisePrescription,defaultTimedTarget,isTimedTarget,formatDuration,validActual,suggestedActual,actualSetRows,actualLiftText}=require("../app/lib/structuredCoaching.ts");
const {reusePersonalRows}=require("../app/lib/personalWorkoutPlan.ts");
const cardio=defaultExercisePrescription("Treadmill walk");assert.equal(cardio.sets,"1");assert.equal(cardio.reps,"20 min");assert.equal(defaultTimedTarget("Walking lunge"),"");assert.equal(defaultTimedTarget("Plank"),"30 sec");assert.equal(defaultTimedTarget("Farmer's carry (dumbbell)"),"30 sec");assert.equal(defaultExercisePrescription("Barbell bench press").reps,"10");
const plan=prescriptionDraft("Timed mixed", [writePrescription({...cardio,reps:"90 min"}),writePrescription(defaultExercisePrescription("Barbell bench press"))]);assert.equal(plan.rows.length,4);assert.equal(plan.rows[0].reps,"");assert.equal(suggestedActual(plan.rows[0]).reps,"5400");assert.ok(!suggestedActual({...plan.rows[0],planned:false,prescribedName:undefined}).reps);const logged={...plan.rows[0],reps:"5525",weight:"",unit:"",completed:true};assert.ok(validActual(logged));assert.ok(!validActual({...logged,reps:"86401"}));assert.ok(!validActual({...logged,targetReps:"10"}));assert.equal(actualSetRows({workoutName:"Timed",rows:[logged]})[0].duration_seconds,5525);assert.equal(actualSetRows({workoutName:"Timed",rows:[logged]})[0].reps,null);assert.equal(actualLiftText({workoutName:"Timed",rows:[logged]}),"");assert.equal(formatDuration(5525),"92 min 5 sec");assert.equal(reusePersonalRows([logged])[0].targetReps,"5525 sec");assert.ok(validatePrescriptionLines([writePrescription({...cardio,reps:"5525 sec"})]));assert.ok(!validatePrescriptionLines([writePrescription({...cardio,reps:"86401 sec"})]));assert.equal(parseStructuredFromNotes(compileStructuredBlock({workoutName:"Timed",rows:[logged]})).rows[0].reps,"5525");console.log("Duration tracking regression checks passed.");

const demoWalk=prescriptionDraft("Demo cardio",[writePrescription({...cardio,reps:"20 min"})]);assert.equal(demoWalk.rows.length,1);assert.equal(demoWalk.rows[0].targetReps,"20 min");const demoResult={...demoWalk.rows[0],reps:"1800",repsEdited:true,completed:true};assert.ok(validActual(demoResult));assert.equal(actualSetRows({workoutName:"Demo",rows:[demoResult]})[0].duration_seconds,1800);assert.equal(actualSetRows({workoutName:"Demo",rows:[demoResult]})[0].reps,null);

// Identity regression: all current programs, aliases, custom names and original public URLs.
const {getProgramWorkouts,isSpecificProgram}=require("../app/workout-programs/programWorkouts.ts");
assert.ok(PROGRAMS.length>=500);assert.ok(PROGRAMS.every(isSpecificProgram));
assert.equal(new Set(MASTER_EXERCISES.map(x=>x.id)).size,MASTER_EXERCISES.length);for(const [name,...aliases] of EXERCISE_ALIAS_GROUPS)for(const a of aliases){assert.equal(canonicalExercise(a),name);assert.ok(exerciseMatches(name,a));}assert.ok(LEGACY_EXERCISE_SLUGS.length>=528);assert.ok(LEGACY_EXERCISE_SLUGS.every(s=>getMasterExerciseBySlug(s)?.slug));
assert.notEqual(canonicalExercise("Seated dumbbell press"),canonicalExercise("Dumbbell shoulder press (standing)"));assert.notEqual(canonicalExercise("Dumbbell shoulder press"),canonicalExercise("Seated dumbbell press"));assert.notEqual(canonicalExercise("Pause bench press"),canonicalExercise("Barbell bench press"));assert.notEqual(canonicalExercise("Machine chest press"),canonicalExercise("Barbell bench press"));assert.equal(canonicalExercise("My custom lift"),"My custom lift");assert.equal(canonicalProgramLine("Trap Bar Deadlift — 3×5 @ RPE 7"),"Deadlift (trap bar) — 3×5 @ RPE 7");assert.equal(canonicalProgramLine("Pull-Up or Pulldown — 3×8"),"Pull-Up or Pulldown — 3×8");assert.equal(defaultTimedTarget("Rowing Machine"),"20 min");
let reviewLabels=new Set(),reviewSlots=0,sessionTotal=0,slotTotal=0;for(const program of PROGRAMS){for(const w of getProgramWorkouts(program)){sessionTotal++;for(const line of w.exercises){slotTotal++;const name=line.split(/\s+(?:—|–|·|:)\s+/)[0];if(!EXERCISES.includes(name)){reviewLabels.add(name);reviewSlots++;}assert.equal(canonicalProgramLine(line),line,"Canonical line idempotence "+program.slug);}}}console.log("Master registry: "+MASTER_EXERCISES.length+" identities, "+LEGACY_EXERCISE_SLUGS.length+" preserved public URLs, "+sessionTotal+" sessions, "+slotTotal+" slots; "+reviewLabels.size+" unresolved labels ("+reviewSlots+" slots) require contextual review.");

{
 const {preservePersonalSetResults}=require("../app/lib/personalWorkoutPlan.ts");
 const draft={name:"Dumbbell Romanian deadlift",targetReps:"10",targetRest:"60 sec",reps:"",weight:"",completed:false};
 const result={...draft,name:"Dumbbell RDL",reps:"8",weight:"35",unit:"lb",repsEdited:true,weightEdited:true,unitEdited:true,actualRir:"2",completed:true};
 const skipped={...draft,skipped:true};
 const changed={...draft,targetReps:"12",targetRest:"90 sec",note:"Use a controlled tempo"};
 const kept=preservePersonalSetResults([result,skipped],[changed,changed,draft]);
 assert.equal(kept.discarded,0);
 assert.deepEqual([kept.rows[0].targetReps,kept.rows[0].targetRest,kept.rows[0].note],["12","90 sec","Use a controlled tempo"]);
 assert.deepEqual([kept.rows[0].reps,kept.rows[0].weight,kept.rows[0].unit,kept.rows[0].actualRir,kept.rows[0].completed],["8","35","lb","2",true]);
 assert.ok(kept.rows[0].repsEdited&&kept.rows[0].weightEdited&&kept.rows[0].unitEdited);
 assert.equal(kept.rows[1].skipped,true);
 assert.equal(kept.rows[2].reps,"");
 assert.equal(preservePersonalSetResults([result,skipped],[changed]).discarded,1);
 const changedMode=preservePersonalSetResults([result],[{...changed,targetReps:"30 sec"}]);
 assert.equal(changedMode.discarded,1); assert.equal(changedMode.rows[0].reps,"");
 const changedExercise=preservePersonalSetResults([result],[{...changed,name:"Goblet squat"}]);
 assert.equal(changedExercise.discarded,1); assert.equal(changedExercise.rows[0].weight,"");
 const block={id:"G1",type:"superset",restSeconds:60};
 const roundTwo={...result,block,blockRound:2};
 const newBlock={...block,id:"G2",restSeconds:90};
 const group=preservePersonalSetResults([roundTwo],[{...changed,block:newBlock,blockRound:1},{...changed,block:newBlock,blockRound:2}]);
 assert.equal(group.discarded,0); assert.equal(group.rows[0].completed,false); assert.equal(group.rows[1].completed,true);
 assert.equal(group.rows[1].block.restSeconds,90);
}
