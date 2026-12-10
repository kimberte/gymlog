import type {Program} from "../lib/programs";
import type {ProgramWorkout} from "./programWorkouts";
import {getMasterExercise,canonicalExercise} from "../lib/exerciseRegistry";
import {readPrescription,writePrescription,validPrescription,defaultTimedTarget,type PrescribedExercise} from "../lib/structuredCoaching";

// These are Gym Log-owned template structures, not third-party loading prescriptions.
// Named programs with unspecified official phases are retained as reference summaries.
const OWNED=new Set([
"powerbuilding-4-day","powerbuilding-5-day","bench-specialization","squat-specialization","deadlift-specialization","powerlifting-3-day","powerlifting-5-day","6-day-bodybuilding","beginner-full-body-3","beginner-upper-lower","beginner-ppl","3-day-muscle-building","4-day-muscle-building","5-day-muscle-building","fat-loss-strength","recomposition","30-minute-full-body","dumbbell-full-body","home-upper-lower","home-ppl","home-full-body-3","bodyweight-full-body","calisthenics-beginner","pullup-progression","pushup-progression","crossfit-beginner","hybrid-athlete","strength-conditioning-4","athletic-performance","2-day-full-body","5-day-upper-lower","6-day-ppl-hypertrophy","4-day-upper-lower-hypertrophy","full-body-hypertrophy-3-day","full-body-hypertrophy-4-day","dumbbell-hypertrophy","machine-hypertrophy","minimalist-hypertrophy","5-day-bro-split","chest-back-legs-shoulders-arms","dup-powerlifting","3-day-ppl","4-day-ppl","3-day-full-body-strength","4-day-full-body-strength","minimalist-strength-3-day","home-dumbbell-4-day","kettlebell-strength-4-day","athletic-strength-3-day","hypertrophy-upper-lower-3-day","hypertrophy-upper-lower-5-day","full-body-2-day-strength","push-pull-legs","upper-lower-split"
]);
export const isOwnedLegacyTemplate=(p:Program)=>OWNED.has(p.slug);
const key=(s:string)=>s.trim().toLowerCase().replace(/[–—]/g,"-").replace(/\s+/g," ");
type Mode="gym"|"home"|"body"|"kettlebell"|"machine"|"barbell";
function mode(p:Program):Mode{
 const e=p.equipment.toLowerCase();
 return /kettlebell/.test(e)?"kettlebell":/bodyweight/.test(e)?"body":/machines/.test(e)?"machine":/dumbbell|home/.test(e)?"home":/barbell gym/.test(e)?"barbell":"gym";
}
const exact:Record<string,string>={
 "dumbbell front squat":"Front squat (dumbbell)","dumbbell hammer curl":"Hammer curl (dumbbell)","dumbbell hip thrust":"Dumbbell glute bridge","one-arm dumbbell row":"Single-arm dumbbell row","single-leg rdl":"Single-Leg Romanian Deadlift","dumbbell rdl":"Dumbbell Romanian deadlift","incline dumbbell press":"Incline dumbbell bench press","dumbbell floor press":"Floor press (dumbbell)","dumbbell overhead press":"Dumbbell shoulder press (standing)","dumbbell split squat":"Split squat (dumbbell)","dumbbell step-up":"Dumbbell step-up","dumbbell front-foot elevated split squat":"Split squat (dumbbell)","standard push-up":"Push-up","decline push-up":"Push-up (decline)","knee push-up":"Knee push-up","band-assisted pull-up":"Pull-up (assisted)","assisted pull-up":"Pull-up (assisted)","band pulldown":"Band Lat Pulldown","band row":"Band Row","band face pull":"Resistance band face pull","medicine ball throw":"Medicine ball toss","farmer carry":"Farmer's carry (dumbbell)","one-arm kettlebell swing":"Kettlebell swing","one-arm swing":"Kettlebell swing","two-hand swing":"Kettlebell swing","turkish get-up":"Kettlebell Turkish get-up","chest-supported row machine":"Chest-supported row (machine)","lateral raise machine":"Lateral raise (machine)","curl machine":"Preacher curl (machine)","calf machine":"Calf raise (standing machine)","incline machine press":"Machine chest press","triceps machine":"Triceps dip (machine)","hip thrust machine":"Hip thrust (machine)","abs machine":"Machine Ab Crunch","reverse pec deck":"Rear delt fly (machine)","pullover machine":"Machine pullover","leg curl attachment":"Leg curl (machine)","leg extension attachment":"Leg extension (machine)","dumbbell fly":"Dumbbell fly","barbell lunge":"Walking lunge (barbell)","rear delt raise":"Dumbbell rear delt fly","weighted pull-up":"Weighted pull-up","lat work":"Cable lat pulldown","deadlift technique":"Barbell deadlift","front rack squat":"Kettlebell goblet squat","front-rack squat":"Kettlebell goblet squat"
};
function pick(names:string[]):string[]{
 return names.map(n=>getMasterExercise(n)?.name||"").filter(Boolean);
}
// Ambiguous catalog slots are deliberately NOT global exercise aliases.
function choices(label:string,p:Program,focus:string):string[]{
 const k=key(label).replace(/^(?:optional |light )/,"").replace(/\s+t[123](?:\/t[123])?$/i,"");
 const m=mode(p),home=m==="home",body=m==="body",kb=m==="kettlebell",machine=m==="machine";
 const row=home?"Single-arm dumbbell row":body?"Inverted row":kb?"Kettlebell row":m==="barbell"?"Barbell row":"Cable row (seated)";
 const pull=home?row:body?"Pull-up":m==="barbell"?"Pull-up":"Cable lat pulldown";
 const squat=home?"Goblet squat":body?"Air squat":kb?"Kettlebell goblet squat":machine?"Leg press":"Back squat";
 const hinge=home?"Dumbbell Romanian deadlift":body?"Glute bridge":kb?"Kettlebell deadlift":machine?"Leg curl (machine)":"Romanian deadlift";
 const press=home?"Dumbbell bench press":body?"Push-up":kb?"Kettlebell press":machine?"Machine chest press":"Barbell bench press";
 const vertical=home?"Dumbbell shoulder press (standing)":body?"Pike push-up":kb?"Kettlebell press":machine?"Machine shoulder press":"Barbell overhead press";
 const curl=home||kb?"Bicep curl (dumbbell)":body?"Chin-up":machine?"Preacher curl (machine)":m==="barbell"?"Barbell curl":"Biceps curl (cable)";
 const tri=home?"Overhead triceps extension (dumbbell)":body?"Close-grip push-up":machine?"Triceps dip (machine)":m==="barbell"?"Close-grip bench press":"Cable triceps pushdown";
 const side=home||m==="barbell"?"Dumbbell lateral raise":body?"Side plank":machine?"Lateral raise (machine)":"Cable lateral raise";
 const rear=home||m==="barbell"?"Dumbbell rear delt fly":body?"Prone T raise":machine?"Rear delt fly (machine)":"Cable rear delt fly";
 const legcurl=home||body?"Hamstring slide (towel)":"Seated leg curl";
 const calf=machine?"Calf raise (standing machine)":"Calf raise (standing)";
 const single=home?"Reverse lunge (dumbbell)":body?"Split squat":kb?"Reverse lunge":m==="barbell"?"Split squat (barbell)":"Bulgarian split squat (dumbbell)";
 const carry=kb?"Suitcase carry (kettlebell)":home?"Farmer's carry (dumbbell)":"Farmer's carry (dumbbell)";
 const table:Record<string,string[]>={
 "squat":[squat],"squat pattern":[squat],"squat variation":[m==="barbell"?"Pause squat":squat],"squat or leg press":[squat],"squat / leg press":[squat],"squat or hack squat":[squat],"squat or front squat":[squat],"goblet or bodyweight squat":[home?"Goblet squat":"Air squat"],"goblet or double-dumbbell squat":["Goblet squat"],"front squat or hack squat":[m==="barbell"?"Front squat":"Hack squat (machine)"],"hack squat or front squat":[m==="barbell"?"Front squat":"Hack squat (machine)"],"front squat or leg press":[m==="barbell"?"Front squat":"Leg press"],"hack squat or leg press":["Hack squat (machine)"],"pendulum or hack squat":["Hack squat (machine)"],"hack squat":["Hack squat (machine)"],"front squat or goblet squat":[squat],"front squat":[home?"Front squat (dumbbell)":kb?"Kettlebell goblet squat":"Front squat"],
 "deadlift":[home?"Dumbbell deadlift":kb?"Kettlebell deadlift":"Barbell deadlift"],"deadlift pattern":[hinge],"deadlift variation":[m==="barbell"?"Pause deadlift":hinge],"deadlift or romanian deadlift":[hinge],"deadlift or hip hinge":[hinge],"deadlift or hinge":[hinge],"deadlift or trap-bar deadlift":["Deadlift (trap bar)"],"trap-bar deadlift":["Deadlift (trap bar)"],"hip hinge":[hinge],"hinge pattern":[hinge],"hip hinge accessory":[hinge],"hip hinge or leg curl":[legcurl],"hamstring work":[legcurl],"hamstring curl":[legcurl],"leg curl":[legcurl],"leg extension":["Leg extension (machine)"],"leg isolation":[legcurl],"leg accessory":[single],"single-leg work":[single],"bulgarian split squat":[home?"Bulgarian split squat (dumbbell)":body?"Split squat (Bulgarian)":"Bulgarian split squat (dumbbell)"],"single-leg rdl":[home?"Single-leg deadlift":hinge],"step-up":[home?"Dumbbell step-up":"Box step-up"],"hip thrust":[home?"Dumbbell glute bridge":body?"Glute bridge":"Barbell hip thrust"],"calf work":[calf],"calf raise":[calf],"calves":[calf],"calves / abs":[calf,"Plank"],"calves + weak point":[calf],
 "bench press":[press],"press":[vertical],"horizontal press":[press],"vertical press":[vertical],"press or bench press":[press],"bench press or overhead press":[press],"press or bench":[press],"press / bench":[press],"bench or incline press":[press],"chest press":[machine?"Machine chest press":press],"machine press":["Machine chest press"],"machine or dumbbell press":[home?"Dumbbell bench press":"Machine chest press"],"incline press":[home?"Incline dumbbell bench press":body?"Push-up (incline)":"Incline barbell bench press"],"incline bench press":[home?"Incline dumbbell bench press":"Incline barbell bench press"],"incline or flat press":[press],"incline or machine press":["Machine chest press"],"incline or horizontal press":[press],"dumbbell press":["Dumbbell bench press"],"shoulder press":[vertical],"overhead press":[vertical],"close-grip bench":["Close-grip bench press"],"paused bench":["Pause bench press"],"paused squat":["Pause squat"],"close-grip press or dip":[body?"Close-grip push-up":"Close-grip bench press"],"dumbbell floor or incline press":["Floor press (dumbbell)"],"dumbbell floor press or push-up":[home?"Floor press (dumbbell)":"Push-up"],
 "row":[row],"horizontal pull":[row],"one-arm row":[row],"cable row":[home?row:"Cable row (seated)"],"chest-supported row":[home?"Chest-supported dumbbell row":machine?"Chest-supported row (machine)":"Chest-supported dumbbell row"],"barbell or machine row":[m==="barbell"?"Barbell row":"Machine row"],"barbell or cable row":[row],"cable or chest-supported row":[row],"dumbbell or band row":[row],"row variation":[row],"row or pulldown":[pull],"row or pull-up":[row],"row / pull-up":[row],"row or pull":[row],"pull":[pull],"pulling accessory":[row],"additional back work":[row],"pulldown":[pull],"lat pulldown":[pull],"vertical pull":[pull],"pull-up or lat pulldown":[pull],"pull-up or pulldown":[pull],"pulldown or pull-up":[pull],"lat pulldown or pull-up":[pull],"pull-up or row":[row],"chin-up or row":[row],"chin-up or pulldown":[pull],"pull-up or assisted pull-up":["Pull-up (assisted)"],"ring row or cable row":[body?"Ring row":row],"weighted pull-up or pulldown":[pull],"weighted pull-up / lat pulldown":[pull],
 "curl":[curl],"biceps":[curl],"biceps curl":[curl],"hammer curl":["Hammer curl (dumbbell)"],"preacher curl":[machine?"Preacher curl (machine)":"Preacher curl (EZ-bar)"],"arms":[curl,tri],"arm work":[curl,tri],"curl + triceps":[curl,tri],"curl or triceps":[curl],"triceps":[tri],"triceps extension":[tri],"triceps pressdown":[tri],"overhead triceps extension":[home?"Overhead triceps extension (dumbbell)":"Cable overhead triceps extension"],"lateral raise":[side],"rear delts":[rear],"rear delt":[rear],"rear delt fly":[rear],"rear delt work":[rear],"face pull or rear delt fly":[rear],"fly":[home?"Dumbbell fly":"Cable fly"],"chest fly":[home?"Dumbbell fly":"Cable fly"],"pullover":[home?"Dumbbell pullover":"Straight-arm pulldown"],"rear delt / pullover":[rear],"shrug":[home?"Dumbbell shrug":"Shrug (barbell)"],
 "core":["Plank"],"core work":["Dead bug"],"abs":["Crunch"],"abdominals":["Crunch"],"abdominal work":["Dead bug"],"anti-rotation core":[home||body?"Side plank":"Cable pallof press"],"ab wheel":["Ab wheel rollout"],"cable crunch or plank":[home||body?"Plank":"Cable crunch"],"single-leg / core work":[single,"Plank"],
 "front rack squat":["Kettlebell goblet squat"],"one-arm press":[kb?"Kettlebell press":vertical],"clean":[kb?"Kettlebell clean":"Power clean"],"clean and press":["Kettlebell clean","Kettlebell press"],"swing":["Kettlebell swing"],"carry":[carry],"loaded carry":[carry],"farmer carry":[carry],"suitcase carry":[kb?"Suitcase carry (kettlebell)":"Suitcase carry"],"sled or carry":[carry],"jump variation":["Vertical jump"],"jump":["Vertical jump"],"acceleration drill":["Quick feet drills"],"lateral movement":["Lateral lunge"],"easy run":["Running"],"easy bike":["Spin bike"],"bike or row":["Spin bike"],"rowing or bike":["Rowing (erg)"],"intervals":["Bike intervals"],"easy intervals":["Bike intervals"],"bike or row intervals":["Bike intervals"],"bike or run intervals":["Bike intervals"],"short conditioning finisher":["Spin bike"],"short amrap":["Air bike"],"short conditioning circuit":["Air bike"],"conditioning circuit":["Air bike"],"intervals or brisk cardio":["Incline walk"],"mobility":["Cat-cow"],"weak-point accessory":[side],
 "wall or incline push-up":["Push-up (incline)"],"standard or incline push-up":["Push-up (incline)"],"decline or standard push-up":["Push-up"],"dip or bench dip":["Close-grip push-up"]
 };
 if(table[k])return pick(table[k]);
 const mapped=exact[k];if(mapped&&getMasterExercise(mapped))return pick([mapped]);
 const master=getMasterExercise(k)||getMasterExercise(label);
 if(master)return [master.name];
 // Specific equipment-neutral labels above are deliberately the only fallback.
 return [];
}
function labelAndSuffix(line:string){const match=line.match(/^(.*?)\s+[—–:]\s+(.*)$/);return match?{label:match[1],suffix:match[2]}:{label:line.split(" · ")[0],suffix:""};}
function format(e:PrescribedExercise,name:string,p:Program,w:ProgramWorkout,index:number,line:string,split:boolean){
 const detail=getMasterExercise(name)?.details;
 const focus=key(w.focus),strength=/strength|powerlift|specialization|powerbuilding/.test(key(p.category+" "+p.goal+" "+focus));
 const beginner=p.level==="Beginner",short=/30-minute|minimalist/.test(p.slug);
 const first=index===0,heavy=strength&&detail?.exerciseType==="Compound"&&(first||/primary strength|heavy|intensity/.test(key(line)))&&!/hypertrophy|volume|technique|speed/.test(focus);
 const timed=defaultTimedTarget(name)||(/carry|hold|plank/i.test(name)?"30 sec":detail?.exerciseType==="Cardio"?"10 min":"");
 const rawSets=labelAndSuffix(line).suffix.match(/^(\d+)(?:\s*[-–]\s*(\d+))?\s*(?:hard working )?sets?\b/i);
 const count=validPrescription(e)?Number(e.sets):rawSets?Number(rawSets[1]):timed?.endsWith("min")?1:beginner||short?2:heavy?3:3;
 let target=validPrescription(e)?e.reps:timed||(heavy?(beginner?"5-8":"3-6"):detail?.exerciseType==="Isolation"?"10-15":"8-12");
 if(!validPrescription(e)&&/jump|medicine ball toss|power clean|kettlebell clean|kettlebell swing/i.test(name))target=beginner?"5":"5-8";
 if(!validPrescription(e)&&/intervals/i.test(name))target="10 min";
 if(split&&name==="Plank")target="20-30 sec";
 const rest=e.rest||(heavy?"180 sec":detail?.exerciseType==="Compound"?"90 sec":detail?.exerciseType==="Cardio"?"":"60 sec");
 const reps=target,sets=String(Math.max(1,Math.min(10,count))),rpe=beginner?"6":heavy?"7":"7";
 const notes=[e.notes,split?"Gym Log selected a concrete movement for this template slot.":"",!validPrescription(e)?"Gym Log filled missing training targets.":"",line===name?"":"Legacy template: "+line].filter(Boolean).join(" / ").slice(0,650);
 return writePrescription({name,sets,reps,load:e.load,rest,notes,...(!timed&&!/sec|min$/.test(reps)?{targets:Array.from({length:Number(sets)},()=>({type:"normal" as const,reps,load:e.load,rest,rpe}))}:{})});
}
export function normalizeLegacyWorkouts(p:Program,workouts:ProgramWorkout[]):ProgramWorkout[]{
 const owned=isOwnedLegacyTemplate(p);
 return workouts.map(w=>{
  let changed=false;
  const exercises=w.exercises.flatMap((line,index)=>{
   const e=readPrescription(line),{label}=labelAndSuffix(line);
   if(validPrescription(e)&&getMasterExercise(e.name))return [line];
   if(!owned){
    // Normalize exact alternate spellings only; do not invent missing third-party sets or reps.
    const mapped=exact[key(e.name)];
    if(validPrescription(e)&&mapped&&getMasterExercise(mapped)){changed=true;return [writePrescription({...e,name:canonicalExercise(mapped)})];}
    return [line];
   }
   const names=choices(label,p,w.focus);if(!names.length)return [line];
   changed=true;
   return names.map(name=>format(e,name,p,w,index,line,names.length>1||!getMasterExercise(label)));
  });
  return {...w,exercises,guidance:changed&&owned?"Gym Log structured tracking adaptation. Use controlled technique and adjust resistance to the prescribed effort. "+w.guidance:w.guidance};
 });
}

/** Founder programs retain their actual offsets, targets and exercise choices. Only resolve
 * labels into canonical primaries, preserving compatible alternatives and original instructions. */
export function normalizeFounderWorkouts(workouts:ProgramWorkout[]):ProgramWorkout[]{
 const options:Record<string,{primary:string;alternatives?:string[];note?:string}>={
 "weighted pull-up / lat pulldown":{primary:"Pull-up",alternatives:["Cable lat pulldown"],note:"Optional external weight on pull-ups only if the target is comfortably achievable."},
 "hack squat / leg press":{primary:"Hack squat (machine)",alternatives:["Leg press"]},
 "leg press / hack squat":{primary:"Leg press",alternatives:["Hack squat (machine)"]},
 "reverse hack squat / leg press":{primary:"Reverse hack squat",alternatives:["Leg press"]},
 "leg curl attachment":{primary:"Leg curl (machine)",note:"Use the available leg curl attachment."},
 "leg extension attachment":{primary:"Leg extension (machine)",note:"Use the available leg extension attachment."},
 "hanging knee / leg raise":{primary:"Hanging knee raise",alternatives:["Hanging leg raise"]},
 "cable rear-delt fly / face pull":{primary:"Cable rear delt fly",alternatives:["Cable face pull"]},
 "dumbbell hammer curl":{primary:"Hammer curl (dumbbell)"},
 "cable crunch or plank":{primary:"Cable crunch",note:"Alternative: plank for 30–60 seconds per set."},
 "walking reverse lunge":{primary:"Reverse lunge",note:"Alternate legs; prescribed reps per leg."},
 "dumbbell/cable curl":{primary:"Bicep curl (dumbbell)",alternatives:["Biceps curl (cable)"]},
 "ab wheel or cable crunch":{primary:"Ab wheel rollout",alternatives:["Cable crunch"]}
 };
 return workouts.map(w=>({...w,exercises:w.exercises.map(line=>{
  const e=readPrescription(line);if(getMasterExercise(e.name))return line;
  const option=options[key(e.name)];if(!option||!validPrescription(e))return line;
  const primary=getMasterExercise(option.primary);if(!primary)return line;
  return writePrescription({...e,name:primary.name,alternatives:pick(option.alternatives||[]),notes:[e.notes,option.note].filter(Boolean).join(" / ")});
 })}));
}
