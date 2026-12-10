import {PROGRAMS,type Program} from "./programs";
import {MASTER_EXERCISES,getMasterExercise} from "./exerciseRegistry";
import {getProgramWorkouts,isSpecificProgram} from "../workout-programs/programWorkouts";
import {readPrescription,validatePrescriptionLines} from "./structuredCoaching";
import {estimatedSeconds,progressionPhase,weeklyMovementVolume,type AiInput,type AiProgram} from "./aiBuilder";

export const INTELLIGENCE_VERSION="1.6";
export const KNOWLEDGE_SOURCES=[
 "https://pubmed.ncbi.nlm.nih.gov/41843416/ (ACSM 2026 healthy-adult resistance training)",
 "https://www.who.int/europe/publications/i/item/9789240014886 (WHO physical activity guidelines)"
] as const;
// Coaching heuristics, not universal requirements or medical recommendations.
export function coachingGuidance(a:AiInput):string {
 const common="Prioritize adherence, controlled technique, realistic time, recoverable dose and gradual progression. Respect required/excluded movements and equipment before preferences; do not prescribe rehabilitation or training through pain.";
 const rules:Record<string,string>={
 Strength:"Put priority lifts first; use lower reps for heavy main lifts, moderate reps for support, adequate rest (often 2-4 min for heavy sets), avoid redundant high-fatigue work. Powerbuilding combines main-lift strength practice with balanced moderate-rep accessories.",
 Hypertrophy:"Distribute muscle work across the week where practical; count overlapping compound work, avoid redundant movements, use varied practical rep ranges and adequate rest. Prefer sustainable effort rather than mandatory failure.",
 "General fitness":"Cover major movement patterns over the week; prefer simple movements, manageable doses and a mix of strength and aerobic work where requested. Do not prescribe advanced skills without preparation.",
 Endurance:"Prioritize the relevant aerobic modality, duration and recoverable intensity; balance harder sessions with easier work. Use timed aerobic work. For a short aerobic-only session choose 1-2 cardio movements, not strength accessories. Reserve the first and final minutes for gradual warm-up and cooldown; do not force a fixed high intensity.",
 Mobility:"Favor controlled comfortable range of motion and targeted holds or repetitions. Do not force range, use painful positions or imply injury treatment.",
 Pilates:"Use appropriate mat or equipment movements, controlled breathing and stability. Begin with breathing and pelvic/rib control, then integrate controlled trunk and hip work, and finish with easy movement. Prefer manageable rep or hold ranges to support skill progression; do not force range, fatigue, or complex positions. Beginner effort should remain gentle to moderate.",
 Yoga:"Sequence gentle breathing or warm-up, appropriate poses and a restful cooldown; use comfortable ranges and realistic holds. Avoid advanced inversions or extreme positions for beginners. Keep beginner effort gentle to moderate; choose modest hold ranges where appropriate, with no forced progression."
 };
 return common+" "+(rules[a.goal]||rules["General fitness"])+" "+(a.level==="Beginner"?"Start conservatively with low-complexity exercises and submaximal effort.":"Adapt difficulty to experience; do not assume advanced skills or recovery capacity.");
}
const clean=(s:string)=>s.toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
function rankProgram(p:Program,a:AiInput):number {
 const hay=clean(p.name+" "+p.category+" "+p.goal+" "+p.bestFor);
 const goal=clean(a.goal);
 let score=hay.includes(goal)?30:0;
 if(a.goal==="Strength"&&/powerlifting|powerbuilding|strength/.test(hay))score+=22;
 if(a.goal==="Hypertrophy"&&/muscle|bodybuilding|powerbuilding/.test(hay))score+=20;
 if(a.goal==="General fitness"&&/general fitness|full body|beginner/.test(hay))score+=18;
 if(a.goal==="Endurance"&&/endurance|conditioning|aerobic/.test(hay))score+=20;
 if(a.goal==="Mobility"&&/mobility|flexibility|stretch/.test(hay))score+=20;
 if(score===0)return -1;
 const eq=clean(p.equipment+" "+p.name);
 if(a.equipment==="Bodyweight"&&!/bodyweight|mat|no equipment|equipment free/.test(eq))return -1;
 if(a.equipment==="Dumbbells"&&!/dumbbell|bodyweight|mat/.test(eq))return -1;
 if(a.equipment==="Resistance bands"&&!/band|bodyweight|mat/.test(eq))return -1;
 if(p.level===a.level)score+=15;else if(p.level==="All Levels")score+=6;else if(a.level==="Beginner"&&p.level==="Advanced")return -1;else score-=6;
 score+=p.days===a.days?18:-5*Math.abs(p.days-a.days);
 if(isSpecificProgram(p))score+=8;
 if(/gym log/.test(hay))score+=5;
 for(const word of new Set(clean(a.instructions).split(" ").filter(x=>x.length>=5)))if(hay.includes(word))score+=2;
 return score;
}
type Reference={name:string;kind:string;focus:string;prescriptions:string[]};
export function retrieveProgramReferences(a:AiInput,allowed:readonly {id:string}[],maxBytes=1200):Reference[]{
 const ids=new Set(allowed.map(e=>e.id)), refs:Reference[]=[];
 const ranked=PROGRAMS.map(p=>({p,score:rankProgram(p,a)})).filter(x=>x.score>=0).sort((x,y)=>y.score-x.score||x.p.slug.localeCompare(y.p.slug));
 for(const {p} of ranked.slice(0,35)){
  const workouts=getProgramWorkouts(p).filter(w=>w.offsetDays===undefined||w.offsetDays<7).slice(0,a.days);
  for(const w of workouts){
   const prescriptions:string[]=[];
   for(const line of w.exercises){
    if(!validatePrescriptionLines([line]))continue;
    const e=readPrescription(line),m=getMasterExercise(e.name);
    if(!m||!ids.has(m.id))continue;
    prescriptions.push([m.name,e.sets,e.reps,e.rest||"",e.targets?.[0]?.rpe||""].join("|"));
   }
   if(prescriptions.length<2)continue;
   const sample={name:p.name.slice(0,100),kind:isSpecificProgram(p)?"catalog sample":"Gym Log adaptation",focus:w.focus.slice(0,90),prescriptions:prescriptions.slice(0,5)};
   if(Buffer.byteLength(JSON.stringify([...refs,sample]),"utf8")>maxBytes)continue;
   refs.push(sample);break;
  }
  if(refs.length>=2)break;
 }
 return refs;
}
// Metadata stays attached to canonical IDs; no invented muscle labels or medical contraindications.
export function exerciseIntelligence(id:string){
 const e=MASTER_EXERCISES.find(x=>x.id===id);
 return {difficulty:e?.details?.difficulty||"unknown",secondary:e?.details?.secondaryMuscles?.slice(0,2)||[],kind:e?.details?.exerciseType||"unknown"};
}
export function auditIntelligenceLibrary(){
 let dedicated=0,adapted=0,sessions=0,prescriptions=0,invalid=0,unknown=0,withRest=0,withEffort=0;
 for(const p of PROGRAMS){
  if(isSpecificProgram(p))dedicated++;else adapted++;
  for(const w of getProgramWorkouts(p)){sessions++;for(const line of w.exercises){prescriptions++;const e=readPrescription(line);if(!validatePrescriptionLines([line]))invalid++;if(!getMasterExercise(e.name))unknown++;if(e.rest)withRest++;if(e.targets?.some(t=>t.rpe||t.rir))withEffort++;}}
 }
 return {programs:PROGRAMS.length,dedicated,adapted,sessions,prescriptions,invalid,unknown,withRest,withEffort,exercises:MASTER_EXERCISES.length,withDetails:MASTER_EXERCISES.filter(e=>e.details).length,withSecondary:MASTER_EXERCISES.filter(e=>e.details?.secondaryMuscles?.length).length,withAlternatives:MASTER_EXERCISES.filter(e=>e.details?.alternatives?.length).length};
}
// Encode every final session with deduplicated prescriptions, not raw repeated weeks.
function reviewLine(line:string){
 const e=readPrescription(line);
 if(e.notes.includes("Gym Log aerobic phases")&&e.targets?.length===3){
  const total=e.targets.reduce((n,t)=>n+parseInt(t.reps,10)*(/min$/i.test(t.reps)?60:1),0);
  return [e.name,"1",total%60===0?total/60+" min":total+" sec","0 sec",e.targets[1].rpe||"",e.notes+" One continuous activity with three separately tracked phases, plus one minute of transition/setup in the estimated session duration."].join("|");
 }
 return [e.name,e.sets,e.reps,e.rest,e.targets?.[0]?.rpe||""].join("|");
}
export function reviewPayload(a:AiInput,program:AiProgram){
 const entries:string[]=[], index=new Map<string,number>();
 const sessions=program.sessions.map(w=>({day:w.offset,exercises:w.exercises.map(line=>{
  const s=reviewLine(line);
  let i=index.get(s);if(i===undefined){i=entries.length;entries.push(s);index.set(s,i);}return i;
 })}));
 const schedule_facts=Array.from({length:a.weeks},(_,week)=>{const workouts=program.sessions.filter(w=>Math.floor(w.offset/7)===week);return {week:week+1,phase:progressionPhase(a,week).label,training_days:workouts.length,day_numbers:workouts.map(w=>w.offset%7+1),estimated_minutes:workouts.map(w=>Math.ceil(estimatedSeconds(w.exercises)/60)),exercise_counts:workouts.map(w=>w.exercises.length)};});
 const week_one=program.sessions.filter(w=>w.offset<7).map(w=>({day:w.offset+1,exercises:w.exercises.map(reviewLine)}));
 return JSON.stringify({calendar_days:a.weeks*7,calendar_offset_convention:"Offsets start at zero; week 4 is offsets 21 through 27.",schedule_facts,week_one,progression:program.review?.progression,validated_requirements:program.review?.requirements||[],week_one_movement_sets:weeklyMovementVolume(program.sessions.filter(w=>w.offset<7)),request:{goal:a.goal,level:a.level,equipment:a.equipment,available_equipment:a.availableEquipment,weeks:a.weeks,days:a.days,minutes:a.minutes,instructions:a.instructions,limitations:a.limitations||"",mandatory:(a.mandatory||[]).map(id=>MASTER_EXERCISES.find(e=>e.id===id)?.name||id),excluded:(a.excluded||[]).map(id=>MASTER_EXERCISES.find(e=>e.id===id)?.name||id)},guidance:coachingGuidance(a),entries,sessions,warnings:program.review?.warnings||[]});
}
