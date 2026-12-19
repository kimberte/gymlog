import {parseExactEquipment,exactEquipmentCompatible} from "./aiEquipment";
import {MASTER_EXERCISES,getMasterExercise} from "./exerciseRegistry";
import {writePrescription,readPrescription,validatePrescriptionLines,validTargetRange,isTimedTarget} from "./structuredCoaching";
export type AiMode="trainer"|"individual";
export type AiSession={offset:number;title:string;exercises:string[]};
export type AiProgram={name:string;weeks:number;sessions:AiSession[];review?:{warnings:string[];progression:string;requirements:string[];movementVolume?:Partial<Record<Movement,number>>;substitutions?:{exercise:string;alternatives:string[]}[]}};
export type AiInput={goal:string;level:string;equipment:string;weeks:number;days:number;minutes:number;instructions:string;source:string;mandatory?:string[];excluded?:string[];limitations?:string;availableEquipment?:string[];scheduleNote?:string};
export const goals=["Strength","Hypertrophy","General fitness","Endurance","Mobility","Pilates","Yoga"];
export const levels=["Beginner","Intermediate","Advanced"];
export const equipmentOptions=["Full gym","Dumbbells","Bodyweight","Resistance bands","Custom equipment"];
export const creditsFor=(weeks:number)=>weeks===1?1:weeks<=4?2:weeks<=8?3:4;
// Current Gateway model; reserve at full non-promotional list price.
export const model="google/gemini-3.1-flash-lite";
export const MODEL_INPUT_MICROUSD=0.25;
export const MODEL_OUTPUT_MICROUSD=1.5;
export const MAX_INPUT_BYTES=12000,MAX_OUTPUT_TOKENS=6500;
const text=(x:unknown,max:number)=>typeof x==="string"&&x.length<=max&&!/[\r\n·]/.test(x)&&x.trim().length>0;
// Only resolve clearly stated total program schedules; lift frequencies and existing routines
// must not silently change the number of workouts. The server and form share this resolution.
export function resolveSchedulePreference(days:number,instructions:string):{days:number;note?:string}{
 const numbers:Record<string,number>={one:1,two:2,three:3,four:4,five:5,six:6,seven:7};
 const exact:number[]=[],caps:number[]=[];
 for(const clause of instructions.toLowerCase().replace(/[‐‑‒–—−]/g,"-").split(/[\n;.!?,]+/)){
  const q=clause.trim().replace(/-/g," ").replace(/\s+/g," ");
  const m=q.match(/^(?:(this is|this should be|make (?:it|this)|give me|build(?: me)?|create(?: me)?|design(?: me)?|i (?:want|need)(?: to train)?|i can train|i can only train|i only have|train|training|work out)\s+)?(?:a\s+)?(?:(at most|up to|no more than|maximum(?: of)?|max(?:imum)?|only)\s+)?(one|two|three|four|five|six|seven|[1-7])\s+days?\s*(?:(?:a|per|each)\s+week|\/\s*week)\b(?:\s+(max(?:imum)?|at most|only)\b)?/i);
  if(!m)continue;
  // Avoid scoped activity counts such as "two days a week of deadlifts".
  const tail=q.slice(m[0].length).trim();
  if(/^(?:of|for)\s+(?:my\s+|the\s+)?(?:deadlifts?|squats?|bench|leg press|lifting|strength training|cardio|running|cycling|yoga|pilates)\b/.test(tail))continue;
  const value=numbers[m[3]]||Number(m[3]);
  if(m[2]||m[4]||/only/.test(m[1]||""))caps.push(value);else exact.push(value);
 }
 const unique=[...new Set(exact)],cap=caps.length?Math.min(...caps):7;
 // Don't guess between incompatible explicit instructions.
 if(unique.length>1||unique.length===1&&unique[0]>cap)return {days};
 const resolved=unique[0]??Math.min(days,cap);
 return resolved===days?{days}:{days:resolved,note:"Your written instructions requested "+resolved+" training day"+(resolved===1?"":"s")+" per week, so Gym Log will use "+resolved+" instead of the selected "+days+"."};
}
export function parseInput(x:unknown):AiInput{
 if(!x||typeof x!=="object")throw Error("Invalid request");
 const a=x as AiInput;
 if(!goals.includes(a.goal)||!levels.includes(a.level)||!equipmentOptions.includes(a.equipment)||!Number.isInteger(a.weeks)||a.weeks<1||a.weeks>12||!Number.isInteger(a.days)||a.days<1||a.days>7||![20,30,45,60,75,90].includes(a.minutes)||typeof a.instructions!=="string"||a.instructions.length>600||typeof a.source!=="string"||a.source.length>150)throw Error("Review your program choices.");
 const ids=new Set(MASTER_EXERCISES.map(e=>e.id));
 const list=(v:unknown)=>{if(v===undefined)return [] as string[];if(!Array.isArray(v)||v.length>8||v.some(id=>typeof id!=="string"||!ids.has(id)))throw new AiValidationError("incompatible_requirements");return [...new Set(v as string[])];};
 const mandatory=list(a.mandatory),excluded=list(a.excluded);
 if(mandatory.some(id=>excluded.includes(id)))throw new AiValidationError("incompatible_requirements");
 const limitations=a.limitations??"";if(typeof limitations!=="string"||limitations.length>300)throw Error("Review movement limitations.");
 const availableEquipment=a.equipment==="Custom equipment"?parseExactEquipment(a.availableEquipment):undefined;
 const schedule=resolveSchedulePreference(a.days,a.instructions);
 return {goal:a.goal,level:a.level,equipment:a.equipment,weeks:a.weeks,days:schedule.days,minutes:a.minutes,instructions:a.instructions,source:a.source,mandatory,excluded,limitations,...(availableEquipment!==undefined?{availableEquipment}:{}),...(schedule.note?{scheduleNote:schedule.note}:{})};
}
// Deterministic checks for supported explicit exercise-frequency instructions.
type LiftFamily="deadlift"|"squat"|"bench"|"leg press";
type WeeklyRequirement={family:LiftFamily;days:number;split:boolean;excluded:boolean;focus?:boolean};
const counts:Record<string,number>={one:1,once:1,two:2,twice:2,three:3,four:4,five:5,six:6,seven:7};
const countOf=(s:string)=>counts[s]||Number(s);
export function weeklyRequirements(instructions:string):WeeklyRequirement[]{
 const q=instructions.toLowerCase().replace(/[–—]/g,"-");
 const results:WeeklyRequirement[]=[];
 // Recognize affirmative strength-focus clauses without pretending a frequency was specified.
 const focus=q.match(/\b(?:focus(?:ed)? on|prioritiz(?:e|ing))\s+(?:improving|building|developing|increasing)\s+([^.!?;]{1,180})/i)?.[1]||q.match(/(?:^|[.!?;]\s*)\s*improve\s+(?:(?:my|our|the)\s+)?([^.!?;]{1,180})/i)?.[1]||"";
 for(const family of ["deadlift","squat","bench","leg press"] as const){
 const term=family==="bench"?"bench(?:\\s+press(?:es)?)?":family+"s?";
 const excluded=new RegExp("\\b(?:no|avoid|exclude|without|do not include|don't include)\\s+(?:any\\s+)?"+term+"\\b").test(q);
 const prefix=q.match(new RegExp("\\b(one|two|three|four|five|six|seven|[1-7])\\s+"+term+"(?:\\s+(?:variations?|variants?|sessions?|days?))?\\s*(?:a week|per week|weekly|each week)\\b"));
 const suffix=q.match(new RegExp("\\b"+term+"\\s+(once|twice|one|two|three|four|five|six|seven|[1-7])(?:\\s+times?)?\\s*(?:a week|per week|weekly|each week)\\b"));
 const count=prefix?.[1]||suffix?.[1];
 const split=family==="deadlift"&&Boolean(count)&&countOf(count!)===2&&/\b(?:traditional|conventional|standard)\b/.test(q)&&/\b(?:variation|variant)\b/.test(q);
 if(excluded&&!count)results.push({family,days:0,split:false,excluded:true});
 else if(count&&!excluded)results.push({family,days:countOf(count),split,excluded:false});
 else if(!excluded&&family!=="leg press"&&focus&&!/\b(?:avoid|no|without|except|rather than|instead of|not)\b/.test(focus)&&new RegExp("\\b"+term+"\\b").test(focus))results.push({family,days:1,split:false,excluded:false,focus:true});
 // Conflicting text is left for user clarification rather than silently inventing a rule.
 }
 return results;
}
const normalized=(name:string)=>name.toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
function liftMatches(name:string,family:LiftFamily){
 const n=normalized(name);
 return family==="deadlift"?/\bdeadlift\b/.test(n)||n==="rack pull":family==="squat"?/\bsquat\b/.test(n)&&!/\bsplit squat\b/.test(n):family==="bench"?/\bbench press\b/.test(n):/\bleg press\b/.test(n);
}
function conventionalDeadlift(name:string){return /^(?:deadlift|barbell deadlift|conventional deadlift|deadlift conventional|barbell conventional deadlift|conventional barbell deadlift)$/.test(normalized(name));}
export function requirementRefs(a:AiInput,allowed:ReturnType<typeof candidates>){
 return weeklyRequirements(a.instructions).map(r=>{
 const refs=allowed.flatMap((e,i)=>liftMatches(e.name,r.family)?[i+1]:[]);
 const conventional=r.split?allowed.flatMap((e,i)=>conventionalDeadlift(e.name)?[i+1]:[]):[];
 return {...r,refs,conventional,variants:r.split?refs.filter(n=>!conventional.includes(n)):[]};
 });
}
export function validateWeeklyRequirements(a:AiInput,week:AiSession[]){
 for(const rule of weeklyRequirements(a.instructions)){
 const names=week.map(w=>w.exercises.map(line=>line.split(" · ")[0]));
 const days=names.filter(items=>items.some(n=>liftMatches(n,rule.family)));
 if(days.length!==rule.days)throw new AiValidationError(rule.excluded?"excluded_"+rule.family:"required_"+rule.family+"_frequency");
 if(rule.split){
 const conventionalDays=names.map((items,i)=>items.some(conventionalDeadlift)?i:-1).filter(i=>i>=0);
 const variationDays=names.map((items,i)=>items.some(n=>liftMatches(n,"deadlift")&&!conventionalDeadlift(n))?i:-1).filter(i=>i>=0);
 if(conventionalDays.length!==1||variationDays.length!==1||conventionalDays[0]===variationDays[0]||names.flat().filter(n=>conventionalDeadlift(n)).length!==1||names.flat().filter(n=>liftMatches(n,"deadlift")&&!conventionalDeadlift(n)).length!==1)throw new AiValidationError("required_deadlift_split");
 }
 }
}
type Movement="horizontal push"|"vertical push"|"horizontal pull"|"vertical pull"|"knee dominant"|"hip dominant"|"hamstring curl"|"shoulder isolation"|"biceps"|"triceps"|"calves"|"core"|"other";
type Master=typeof MASTER_EXERCISES[number];
const masterByName=new Map(MASTER_EXERCISES.map(e=>[normalized(e.name),e]));
export function movementGroup(e:Master):Movement{
 const p=(e.details?.movementPattern||"").toLowerCase(),n=normalized(e.name);
 if(/^(horizontal pull|vertical pull)$/.test(p))return p as Movement;
 if(/^(horizontal push|vertical push|horizontal adduction)$/.test(p))return p==="horizontal adduction"?"horizontal push":p as Movement;
 if(/^(squat|knee dominant|single-leg squat|lunge|knee extension|single-leg press|lateral squat)$/.test(p)||/leg press/.test(n))return "knee dominant";
 if(/^(hinge|hip hinge|hip dominant|hip extension|loaded hinge|spinal extension|isometric hinge|isometric extension)$/.test(p))return "hip dominant";
 if(p==="knee flexion")return "hamstring curl";
 if(p==="elbow flexion")return "biceps";
 if(p==="elbow extension")return "triceps";
 if(/shoulder abduction|horizontal abduction|external rotation/.test(p))return "shoulder isolation";
 if(p==="ankle plantarflexion"||/calf raise/.test(n))return "calves";
 if(e.details?.category==="Core")return "core";
 return "other";
}
const resistanceGoal=(a:AiInput)=>a.goal==="Strength"||a.goal==="Hypertrophy";
// V1.3: narrow, explicitly steady beginner cardio mode, not a generic replacement for all endurance plans.
export const simpleAerobic=(a:AiInput)=>a.goal==="Endurance"&&a.level==="Beginner"&&a.minutes<=45&&!(a.mandatory||[]).length&&!a.limitations?.trim()&&!/\b(?:strength|resistance training|hybrid|weights|lifting|muscle building|intervals|sprints|sprinting|hiit)\b/i.test(a.instructions.replace(/\bno\s+(?:high.intensity\s+)?(?:sprints?|sprinting|intervals|hiit)\b/gi,""));
export function requestedAerobic(a:AiInput){
 if(!simpleAerobic(a))return [];
 const q=a.instructions.toLowerCase(),out:string[]=[];
 for(const [pattern,name] of [[/\btreadmill walk(?:ing)?\b/i,"Treadmill walk"],[/\b(?:stationary cycl(?:ing|e)|stationary bik(?:e|ing)|exercise bike)\b/i,"Cycling (stationary bike)"]] as const){
  if(pattern.test(q)&&!(new RegExp("(?:no|avoid|exclude|without|do not use)\\s+(?:the\\s+)?"+pattern.source,"i")).test(q)){const id=getMasterExercise(name)?.id;if(id)out.push(id);}
 }
 return out;
}
const mindBody=(e:Master)=>/^(pilates|yoga)-/.test(e.details?.slug||"")||/reformer|pilates|yoga|cadillac|wunda chair|springboard|ladder barrel/i.test([e.name,...e.equipment].join(" "));
const balancedRequested=(a:AiInput)=>resistanceGoal(a)&&a.days>=3&&/\b(?:balanced|powerbuilding|full.body)\b/i.test(a.instructions)&&!/\b(?:only|no upper body|no lower body|no back|avoid back|no arms|avoid arms|no shoulders|avoid shoulders|no pull|avoid pull|no biceps|no triceps)\b/i.test(a.instructions);
const movementPriority:Movement[]=["horizontal pull","vertical pull","horizontal push","vertical push","knee dominant","hip dominant","hamstring curl","shoulder isolation","biceps","triceps","calves","core"];
const conventionalNames:Partial<Record<Movement,string[]>>={
 "horizontal pull":["chest supported dumbbell row","cable row seated","barbell row","single arm dumbbell row","cable row"],
 "vertical pull":["cable lat pulldown","lat pulldown neutral grip","pull up","chin up","pull up assisted"],
 "horizontal push":["barbell bench press","dumbbell bench press","incline dumbbell bench press","machine chest press","push up","knee push up","push up incline","band chest press"],
 "vertical push":["seated dumbbell press","barbell overhead press","machine shoulder press","dumbbell shoulder press standing"],
 "knee dominant":["back squat","front squat","bulgarian split squat","leg extension machine","goblet squat","air squat","bodyweight squat","band squat","split squat"],
 "hip dominant":["romanian deadlift","barbell hip thrust","barbell deadlift","glute bridge","back extension","bodyweight good morning","band romanian deadlift"],
 "hamstring curl":["seated leg curl","hamstring curl lying machine","cable leg curl"],
 "shoulder isolation":["dumbbell lateral raise","cable lateral raise","cable rear delt fly","dumbbell rear delt fly","prone t raise","prone w raise","band pull apart"],
 "biceps":["bicep curl dumbbell","ez bar curl","dumbbell hammer curl","bayesian cable curl"],
 "triceps":["cable triceps pushdown","triceps pushdown rope","cable overhead triceps extension"],
 "calves":["calf raise seated","standing calf raise","bodyweight calf raise"],
 "core":["ab wheel rollout","plank","cable crunch","pallof press"]
};
function standardRank(e:Master){const i=conventionalNames[movementGroup(e)]?.indexOf(normalized(e.name))??-1;return i<0?0:20-i;}
export function candidates(a:AiInput,source:string){
 const words=(a.instructions+" "+source+" "+a.goal).toLowerCase().split(/[^a-z]+/).filter(x=>x.length>3).map(x=>x.replace(/s$/,""));const rules=weeklyRequirements(a.instructions);
 const isMind=["Pilates","Yoga","Mobility"].includes(a.goal);
 const gymBeginner=a.goal==="General fitness"&&a.level==="Beginner";
 const aerobicOnly=a.goal==="Endurance"&&!/\b(?:strength|resistance training|hybrid|weights|lifting|muscle building)\b/i.test(a.instructions);
 const ranked=MASTER_EXERCISES.filter(e=>!(a.excluded||[]).includes(e.id)&&e.details&&e.equipment.length&& (a.equipment==="Custom equipment"?exactEquipmentCompatible(e.equipment,a.availableEquipment||[]):a.equipment==="Full gym"||e.equipment.every(q=>a.equipment==="Dumbbells"?/dumbbell|bodyweight|bench|mat/i.test(q):a.equipment==="Resistance bands"?/band|bodyweight|mat/i.test(q)&&!/anchor/i.test(q):/bodyweight|mat|none/i.test(q)))).filter(e=>a.level!=="Beginner"||e.details?.difficulty!=="Advanced").filter(e=>!aerobicOnly||e.details?.exerciseType==="Cardio"||(a.mandatory||[]).includes(e.id)).filter(e=>!resistanceGoal(a)||!mindBody(e)||/\b(?:pilates|yoga|reformer)\b/i.test(a.instructions)).filter(e=>!rules.some(r=>r.excluded&&liftMatches(e.name,r.family))).filter(e=>!gymBeginner||!/(?:archer|pistol|muscle.up|handstand|planche|human flag|front lever|back lever|reformer)/i.test(e.name)||a.instructions.toLowerCase().includes(e.name.toLowerCase())).map(e=>({e,score:(resistanceGoal(a)||gymBeginner?standardRank(e):0)+rules.reduce((n,r)=>n+(!r.excluded&&liftMatches(e.name,r.family)?(r.split&&conventionalDeadlift(e.name)?10000:1000):0),0)+words.reduce((n,w)=>n+(e.name.toLowerCase().includes(w)?5:e.primaryMuscles.join(" ").toLowerCase().includes(w)?2:0),0)+(isMind&&/pilates|yoga|mobility|stretch/i.test(JSON.stringify(e.details?.category))?8:0)})).sort((a,b)=>b.score-a.score);
 const result:Master[]=[];const seen=new Set<string>();
 const add=(e:Master)=>{if(!seen.has(e.id)&&result.length<125){seen.add(e.id);result.push(e);}};
 // Requested aerobic modalities are protected from candidate truncation.
 for(const id of requestedAerobic(a)){const entry=ranked.find(({e})=>e.id===id);if(!entry)throw new AiValidationError("incompatible_requirements");add(entry.e);}
 // Exact selected requirements take priority over general ranking and truncation.
 for(const id of a.mandatory||[]){const entry=ranked.find(({e})=>e.id===id);if(!entry)throw new AiValidationError("incompatible_requirements");add(entry.e);}
 // Preserve required lift families first, then round-robin across movement patterns.
 if(resistanceGoal(a)||gymBeginner){
 for(const r of rules.filter(r=>!r.excluded)){const pool=ranked.filter(({e})=>liftMatches(e.name,r.family));if(r.split){pool.filter(({e})=>conventionalDeadlift(e.name)).slice(0,2).forEach(({e})=>add(e));pool.filter(({e})=>!conventionalDeadlift(e.name)).slice(0,8).forEach(({e})=>add(e));}else pool.slice(0,8).forEach(({e})=>add(e));}
 const buckets=movementPriority.map(g=>ranked.filter(({e})=>movementGroup(e)===g).map(({e})=>e));
 for(let i=0;i<8;i++)for(const b of buckets)if(b[i])add(b[i]);
 }
 ranked.forEach(({e})=>add(e));
 return result.map(e=>({id:e.id,name:e.name,muscles:e.primaryMuscles,equipment:e.equipment,movement:movementGroup(e),kind:e.details?.exerciseType||"Compound"}));
}
export const outputSchema={type:"object",additionalProperties:false,required:["name","workouts"],properties:{name:{type:"string"},workouts:{type:"array",items:{type:"object",additionalProperties:false,required:["day","title","exercises"],properties:{day:{type:"integer"},title:{type:"string"},exercises:{type:"array",items:{type:"string"}}}}}}} as const;
export class AiValidationError extends Error {
 constructor(public readonly code:string){super(code);this.name="AiValidationError";}
}
const reject=(code:string):never=>{throw new AiValidationError(code);};
export function normalizeAiTarget(value:unknown):string{
 if(typeof value!=="string"||value.length>32)return reject("target_format");
 // Normalize only equivalent numeric targets, never infer a missing repetition count or unit.
 const raw=value.trim().toLowerCase().replace(/[‐‑‒–—−]/g,"-").replace(/\s+to\s+/g,"-");
 const m=raw.match(/^(\d+)\s*(reps?|repetitions?|s|secs?|seconds?|m|mins?|minutes?)?(?:\s*-\s*(\d+)\s*(reps?|repetitions?|s|secs?|seconds?|m|mins?|minutes?)?)?$/);
 if(!m)return reject("target_format");
 const unit=(u:string|undefined)=>!u?"":/^rep/.test(u)?"reps":/^s/.test(u)?"sec":"min";
 const first=unit(m[2]),second=unit(m[4]);if(first&&second&&first!==second)return reject("target_format");
 const chosen=second||first,lo=Number(m[1]),hi=Number(m[3]||m[1]);
 if(!Number.isSafeInteger(lo)||!Number.isSafeInteger(hi)||lo<1||hi<lo||hi>(chosen==="sec"?600:chosen==="min"?30:100))return reject("target_range");
 const target=String(lo)+(m[3]?"-"+hi:"")+(chosen==="sec"||chosen==="min"?" "+chosen:"");
 if(!validTargetRange(target))return reject("target_format");
 return target;
}
type JsonObject=Record<string,unknown>;
const object=(v:unknown):JsonObject|null=>v!==null&&typeof v==="object"&&!Array.isArray(v)?v as JsonObject:null;
const own=(v:JsonObject,key:string)=>Object.prototype.hasOwnProperty.call(v,key)?v[key]:undefined;
function pick(v:JsonObject,keys:string[]):unknown{for(const key of keys){const x=own(v,key);if(x!==undefined)return x;}return undefined;}
const workoutKeys=["workouts","sessions","days","training_days","trainingDays","weekly_workouts","weeklyWorkouts","weekly_plan","weeklyPlan"];
const wrapperKeys=["gym_log_program","program","workout_program","workoutProgram","plan","result","data","weekly_plan","weeklyPlan","week"];
const nameKeys=["name","program_name","programName","title","plan_name","planName","program_title"];
/** Normalize bounded, known envelope variants only; never synthesize exercise prescriptions. */
export function normalizeProgramEnvelope(raw:unknown,a:AiInput):{name:unknown;workouts:unknown[]}{
 let node=raw;let inheritedName:unknown;
 for(let depth=0;depth<4;depth++){
 if(Array.isArray(node))return {name:inheritedName===undefined?a.weeks+"-week "+a.goal+" program":inheritedName,workouts:node};
 const v=object(node);if(!v)return reject("program_object");
 const name=pick(v,nameKeys);if(name!==undefined&&inheritedName===undefined)inheritedName=name;
 const workouts=pick(v,workoutKeys);
 if(Array.isArray(workouts))return {name:inheritedName===undefined?a.weeks+"-week "+a.goal+" program":inheritedName,workouts};
 if(own(v,"properties")!==undefined&&own(v,"type")!==undefined)return reject("schema_echo");
 const next=pick(v,wrapperKeys);if(next===undefined)return reject("workouts_missing");node=next;
 }
 return reject("program_envelope");
}
export function describeProgramShape(raw:unknown){
 const known=[...new Set([...nameKeys,...workoutKeys,...wrapperKeys,"type","properties","required","weeks","exercises","day","title"])];
 const info=(x:unknown)=>Array.isArray(x)?{kind:"array",count:x.length}:object(x)?{kind:"object",keys:known.filter(k=>own(object(x)!,k)!==undefined),keyCount:Object.keys(object(x)!).length}:{kind:x===null?"null":typeof x};
 const root=object(raw);
 return {root:info(raw),nested:root?wrapperKeys.filter(k=>own(root,k)!==undefined).map(k=>({key:k,shape:info(own(root,k))})):[]};
}
/** Compact wire format: one-based candidate index | sets | reps/time | rest seconds | RPE. */
export function decodeAiExercise(value:unknown,allowed:ReturnType<typeof candidates>):{id:string;sets:number;target:string;rest:number;rpe:number}{
 if(typeof value==="string"){
 if(value.length>65)return reject("exercise_format");
 const parts=value.split("|").map(x=>x.trim());
 if(parts.length!==5||![parts[0],parts[1],parts[4]].every(x=>/^\d{1,3}$/.test(x)))return reject("exercise_format");
 const restMatch=parts[3].match(/^(\d{1,3})(?:\s*(?:s|sec|secs|second|seconds))?$/i);if(!restMatch)return reject("exercise_format");
 const ref=Number(parts[0]);if(ref<1||ref>allowed.length)return reject("exercise_id");
 return {id:allowed[ref-1].id,sets:Number(parts[1]),target:parts[2],rest:Number(restMatch[1]),rpe:Number(parts[4])};
 }
 // Compatibility with the previously validated, verbose format. The same checks below still apply.
 if(!object(value))return reject("exercise_format");return value as {id:string;sets:number;target:string;rest:number;rpe:number};
}
type LockedLift={ref:number;name:string;sets:number;target:string;rest:number;rpe:number;family:LiftFamily|"exact"};
export type PlannedSlot={slot:number;day:number;main:LockedLift[]};
const dayPatterns:number[][]=[[],[0],[0,3],[0,2,4],[0,1,3,5],[0,1,2,4,5],[0,1,2,3,4,5],[0,1,2,3,4,5,6]];
const distance=(a:number,b:number)=>Math.min(Math.abs(a-b),7-Math.abs(a-b));
function combinations<T>(items:T[],n:number):T[][]{if(n===0)return [[]];return items.flatMap((x,i)=>combinations(items.slice(i+1),n-1).map(t=>[x,...t]));}
export function planRequiredWeek(a:AiInput,allowed:ReturnType<typeof candidates>):PlannedSlot[]|null{
 const rules=requirementRefs(a,allowed).filter(r=>!r.excluded);
 if(!rules.length&&!(a.mandatory||[]).length)return null;
 if(!resistanceGoal(a)&&!(a.mandatory||[]).length)return null;
 const slots:PlannedSlot[]=dayPatterns[a.days].map((day,slot)=>({slot,day,main:[]}));
 for(const r of rules){
 if(r.days>a.days||!r.refs.length||r.split&&(!r.conventional.length||!r.variants.length))return reject("incompatible_requirements");
 const lower=r.family!=="bench";
 const score=(group:PlannedSlot[])=>{
 const lowerDays=new Set([...slots.filter(s=>s.main.some(m=>m.family!=="bench")).map(s=>s.day),...(lower?group.map(s=>s.day):[])]);
 const days=[...lowerDays];let cost=0;
 if(lower)for(let i=0;i<days.length;i++)for(let j=i+1;j<days.length;j++)if(distance(days[i],days[j])===1)cost+=20;
 for(let i=0;i<group.length;i++){cost+=group[i].main.length*3;for(let j=i+1;j<group.length;j++)cost+=distance(group[i].day,group[j].day)===1?12:distance(group[i].day,group[j].day)===2?2:0;}
 return cost;
 };
 const chosen=combinations(slots,r.days).sort((x,y)=>score(x)-score(y))[0];
 if(!chosen)return reject("incompatible_requirements");
 const pref=r.family==="deadlift"?["deadlift","barbell deadlift","deadlift conventional"]:r.family==="squat"?["back squat","barbell back squat","front squat","goblet squat"]:r.family==="bench"?["barbell bench press","bench press","dumbbell bench press"]:["leg press","leg press machine"];
 const select=(refs:number[],preferred:string[])=>[...refs].sort((x,y)=>{
 const rank=(n:number)=>{if(a.mandatory?.includes(allowed[n-1].id))return -1;const i=preferred.indexOf(normalized(allowed[n-1].name));return i<0?99:i;};return rank(x)-rank(y);
 })[0];
 chosen.forEach((slot,i)=>{
 const refs=r.split?(i===0?r.conventional:r.variants):r.refs;
 const variantPref=["romanian deadlift","pause deadlift","deadlift sumo","deadlift trap bar","dumbbell romanian deadlift"];
 const ref=select(refs,r.split&&i===1?variantPref:pref);
 const secondary=i>0||slot.main.length>0;
 const sets=a.minutes<=30?2:3;
 const target=a.goal==="Strength"?(secondary?"6-8":"3-5"):"8-10";
 const rest=a.goal==="Strength"?(r.family==="deadlift"&&!secondary?240:150):120;
 slot.main.push({ref,name:allowed[ref-1].name,sets,target,rest,rpe:a.level==="Beginner"?6:secondary?6:7,family:r.family});
 });
 }
 // Schedule exact selected exercises server-side; no need for the model to remember them.
 for(const id of a.mandatory||[]){
 const ref=allowed.findIndex(e=>e.id===id)+1;if(!ref)return reject("incompatible_requirements");
 if(slots.some(s=>s.main.some(m=>m.ref===ref)))continue;
 const e=allowed[ref-1],family=rules.find(r=>liftMatches(e.name,r.family));
 if(family)return reject("incompatible_requirements");
 const lower=["knee dominant","hip dominant","hamstring curl","calves"].includes(e.movement);
 const slot=[...slots].sort((x,y)=>{
 const score=(s:PlannedSlot)=>s.main.length*3+(lower&&s.main.some(m=>m.family==="bench")?4:0);
 return score(x)-score(y)
 })[0];
 if(!slot||slot.main.length>=8)return reject("incompatible_requirements");
 const timed=/hold|plank|stretch|pose|breathing/i.test(e.name);
 slot.main.push({ref,name:e.name,sets:a.minutes<=30?2:3,target:timed?"30 sec":a.goal==="Strength"&&e.kind==="Compound"?"5-8":"8-12",rest:timed?45:a.goal==="Strength"&&e.kind==="Compound"?150:90,rpe:a.level==="Beginner"?6:7,family:"exact"});
 }
 for(const slot of slots)if(estimatedSeconds(slot.main.map(m=>prescriptionWithRpe(m.name,m.sets,m.target,m.rest,m.rpe)))>a.minutes*60)return reject("incompatible_requirements");
 return slots;
}
export function estimatedSeconds(lines:string[]){
 if(lines.length&&lines.every(line=>readPrescription(line).notes.includes("Gym Log aerobic phases"))){return lines.reduce((sum,line)=>{const e=readPrescription(line);return sum+60+(e.targets||[]).reduce((n,t)=>n+parseInt(t.reps,10)*(/min$/i.test(t.reps)?60:1),0);},0);}
 return lines.reduce((seconds,line)=>{const e=readPrescription(line),n=Number(e.sets),m=e.reps.match(/^(\d+)(?:\s*[-–]\s*(\d+))?/);const count=Number(m?.[2]||m?.[1]||10);
 const unilateral=/\b(?:single.arm|single.leg|one.arm|one.leg|split squat|lunge|step.up|pallof press)\b/i.test(e.name);
 const work=(isTimedTarget(e.reps)?count*(/min$/i.test(e.reps)?60:1):Math.max(20,count*3))*(unilateral?2:1);
 return seconds+n*work+Math.max(0,n-1)*(parseInt(e.rest,10)||0)+60;},8*60);
}
const groupOfLine=(line:string)=>{const e=masterByName.get(normalized(readPrescription(line).name));return e?movementGroup(e):"other";};
const setsOf=(line:string)=>Number(readPrescription(line).sets);
const upperPull=(g:Movement)=>g==="horizontal pull"||g==="vertical pull";
const upperPush=(g:Movement)=>g==="horizontal push"||g==="vertical push";
const lowerBody=(g:Movement)=>g==="knee dominant"||g==="hip dominant"||g==="hamstring curl";
export function weeklyMovementVolume(week:AiSession[]){
 const counts:Partial<Record<Movement,number>>={};
 for(const w of week)for(const l of w.exercises){const group=groupOfLine(l);counts[group]=(counts[group]||0)+setsOf(l);}
 return counts;
}
export function balanceStrengthWeek(a:AiInput,week:AiSession[],allowed:ReturnType<typeof candidates>,planned:PlannedSlot[]|null){
 if(!balancedRequested(a))return [] as string[];
 const rules=weeklyRequirements(a.instructions),notes:string[]=[];
 const fixedCount=(w:AiSession)=>planned?.find(p=>p.day===w.offset)?.main.length||0;
 const isLocked=(w:AiSession,i:number)=>i<fixedCount(w)||rules.some(r=>!r.excluded&&liftMatches(readPrescription(w.exercises[i]).name,r.family));
 const pools=(g:Movement)=>allowed.filter(e=>e.movement===g&&!rules.some(r=>liftMatches(e.name,r.family))).filter(e=>!mindBody(masterByName.get(normalized(e.name))!)).sort((x,y)=>standardRank(masterByName.get(normalized(y.name))!)-standardRank(masterByName.get(normalized(x.name))!));
 const count=(g:Movement)=>weeklyMovementVolume(week)[g]||0;
 const desired:Partial<Record<Movement,number>>={"horizontal pull":a.minutes>=45?6:3,"vertical pull":a.minutes>=45?6:3,"shoulder isolation":3,"biceps":3,"triceps":3,"hamstring curl":3};
 const explicit=(g:Movement)=>g==="biceps"||g==="triceps"?/\b(?:arms?|biceps|triceps)\b/i.test(a.instructions):g==="shoulder isolation"?/\bshoulders?\b/i.test(a.instructions):true;
 const volumeGoals=movementPriority.filter(g=>desired[g]&&explicit(g));
 const totalPush=()=>count("horizontal push")+count("vertical push");
 const totalPull=()=>count("horizontal pull")+count("vertical pull");
 const groupCeiling=(g:Movement)=>g==="hip dominant"?12:g==="horizontal push"||g==="vertical push"?Math.max(9,totalPull()+3):g==="other"?3:12;
 let edits=0;
 // Correct missing movements by replacing redundant, unlocked accessories; otherwise add when time permits.
 function addMovement(g:Movement){
 const candidates=pools(g);if(!candidates.length)return false;
 const options=week.flatMap(w=>{
 const lower=w.exercises.some(l=>lowerBody(groupOfLine(l))&&setsOf(l)>=3);
 const upper=w.exercises.some(l=>upperPush(groupOfLine(l))||upperPull(groupOfLine(l)));
 const affinity=g==="hamstring curl"?(lower?0:8):(upper&&!lower?0:lower?8:2);
 const used=new Set(w.exercises.map(l=>normalized(readPrescription(l).name)));
 const picked=candidates.find(e=>!used.has(normalized(e.name))&&!week.some(v=>v.exercises.some(l=>normalized(readPrescription(l).name)===normalized(e.name))))||candidates.find(e=>!used.has(normalized(e.name)));
 if(!picked)return [];
 const l=prescriptionWithRpe(picked.name,3,upperPull(g)?"8-12":"10-15",upperPull(g)?90:60,7);
 const result:{w:AiSession;lines:string[];score:number}[]=[];
 const consider=(lines:string[],score:number)=>{if(lines.length<=10&&lines.reduce((n,x)=>n+setsOf(x),0)<=40&&estimatedSeconds(lines)<=a.minutes*60)result.push({w,lines,score:score+affinity});};
 for(let i=fixedCount(w);i<w.exercises.length;i++){
 if(isLocked(w,i))continue;
 const old=groupOfLine(w.exercises[i]);if(old===g)continue;
 const minimum=desired[old]||0;
 if(count(old)-setsOf(w.exercises[i])<minimum)continue;
 const same=w.exercises.filter(x=>groupOfLine(x)===old).length;
 const excess=count(old)>groupCeiling(old)||same>1||upperPush(old)&&totalPush()>totalPull()+3;
 if(!excess&&old!=="other")continue;
 const lines=w.exercises.slice();lines[i]=l;consider(lines,excess?0:5);
 }
 consider([...w.exercises,l],10+w.exercises.length);
 return result;
 }).sort((x,y)=>x.score-y.score);
 if(!options.length)return false;
 options[0].w.exercises=options[0].lines;edits++;return true;
 }
 for(const g of volumeGoals){let loops=0;while(count(g)<(desired[g]||0)&&loops++<3)if(!addMovement(g))break;}
 // If pressing volume remains excessive, exchange redundant pressing for actual pulls.
 for(let i=0;i<4&&totalPush()>totalPull()+6;i++)if(!addMovement(count("horizontal pull")<=count("vertical pull")?"horizontal pull":"vertical pull"))break;
 for(const w of week){
 const lock=fixedCount(w),base=w.exercises.slice(0,lock),support=w.exercises.slice(lock);
 const rank=(l:string)=>{const m=masterByName.get(normalized(readPrescription(l).name));return m?.details?.exerciseType==="Compound"&&groupOfLine(l)!=="core"?0:1;};
 w.exercises=[...base,...support.sort((x,y)=>rank(x)-rank(y))];
 }
 if(edits)notes.push("Gym Log adjusted "+edits+" supporting exercise selections to improve movement balance and session fit.");
 for(const g of volumeGoals)if(count(g)<(desired[g]||0))notes.push("Review "+g+" volume: "+count(g)+" sets; the available time, equipment or exercise restrictions limited the balance adjustment.");
 if(totalPush()>totalPull()+6)notes.push("Review upper-body push/pull balance: "+totalPush()+" pressing sets versus "+totalPull()+" pulling sets.");
 return notes;
}
const mindBodyGoal=(a:AiInput)=>["Pilates","Yoga","Mobility"].includes(a.goal);
const mindBodyProgression=(a:AiInput)=>mindBodyGoal(a)&&a.weeks>=3&&!a.source&&!a.limitations?.trim()&&!/\b(?:same|identical|unchanged|fixed|restorative|recovery.only|no progression)\b/i.test(a.instructions);
export function progressionPhase(a:AiInput,week:number){
 if(mindBodyProgression(a))return {label:week===0?"Foundation":week%4===3?"Consolidate technique":"Controlled practice",deload:false,rpeDelta:0};
 const active=(a.goal==="Strength"||a.goal==="Hypertrophy")&&a.weeks>=3;
 if(!active)return {label:simpleAerobic(a)?week===0?"Aerobic foundation":week<3?"Duration build":"Consolidation":a.goal==="General fitness"&&a.weeks>=3?week===0?"Foundation":"Practice and progress":"Base week",deload:false,rpeDelta:0};
 const phase=week%4;
 if(phase===3)return {label:"Recovery week",deload:true,rpeDelta:-2};
 return {label:phase===0?"Foundation":phase===1?"Build":a.goal==="Hypertrophy"?"Rep progression":"Build intensity",deload:false,rpeDelta:phase*0.5};
}
function prescriptionWithRpe(name:string,sets:number,reps:string,rest:number,rpe:number){
 const restText=rest+" sec";
 return writePrescription({name,sets:String(sets),reps,load:"",rest:restText,notes:""})+" · Uniform set target: "+JSON.stringify(["normal",reps,"",restText,String(rpe)]);
}
export function normalizeAerobicWeek(a:AiInput,week:AiSession[],allowed:ReturnType<typeof candidates>){
 if(!simpleAerobic(a))return [];
 const required=requestedAerobic(a),pool=allowed.filter(e=>e.kind==="Cardio"),selected:string[]=[];
 if(required.length>a.days)return reject("incompatible_requirements");
 for(let i=0;i<week.length;i++){
  const e=week[i].exercises.map(readPrescription).find(x=>pool.some(p=>p.id===getMasterExercise(x.name)?.id));
  const pick=e&&pool.find(p=>p.id===getMasterExercise(e.name)?.id);
  if(!pick)return reject("exercise_id");
  selected.push(pick.id);
 }
 for(const id of required)if(!selected.includes(id)){
  const idx=selected.findIndex((old,i)=>!required.includes(old)||selected.indexOf(old)!==i);
  if(idx<0||!pool.some(e=>e.id===id))return reject("incompatible_requirements");
  selected[idx]=id;
 }
 for(let i=0;i<week.length;i++){
  const picked=pool.find(e=>e.id===selected[i])!;
  const raw=week[i].exercises.map(readPrescription).find(e=>getMasterExercise(e.name)?.id===picked.id);
  const rawMinutes=raw?.reps.endsWith("min")?parseInt(raw.reps,10):15;
  const max=Math.min(30,a.minutes-9),base=Math.max(5,Math.min(rawMinutes||15,max-(a.weeks>=3?2:0)));
  week[i].title=picked.name+" — aerobic";
  week[i].exercises=[prescriptionWithRpe(picked.name,1,base+" min",0,5)];
 }
 return ["Gym Log scheduled requested aerobic modalities and explicit gradual warm-up, steady work and cooldown phases."];
}
// Keep explicitly requested loading and imported source targets intact. Change only
// the range's lower bound for rep progression; its upper bound and time cost stay bounded.
export function progressedRepTarget(a:AiInput,name:string,target:string,week:number){
 if(a.source||/\b\d+\s*(?:[-–]\s*\d+\s*)?reps?\b|\b\d+\s*[x×]\s*\d+\b/i.test(a.instructions))return target;
 if(mindBodyGoal(a)){
  if(!mindBodyProgression(a)||/\b\d+\s*(?:[-–]\s*\d+\s*)?(?:s|sec|seconds?|min|minutes?)\b/i.test(a.instructions))return target;
  const phase=week%4===3?0:Math.min(2,week%4),m=target.match(/^(\d+)\s*[-–]\s*(\d+)(?:\s+(sec|min))?$/);
  if(!m||!phase||m[3]==="min")return target;
  const lo=Number(m[1]),hi=Number(m[2]);if(m[3]&&(lo<10||hi>60)||!m[3]&&(lo<4||hi>20))return target;
  const next=Math.min(hi,lo+phase*(m[3]?5:1)),unit=m[3]?" "+m[3]:"";
  return next===hi?String(hi)+unit:next+"-"+hi+unit;
 }
 if(isTimedTarget(target))return target;
 const m=target.match(/^(\d+)\s*[-–]\s*(\d+)$/);if(!m)return target;
 const low=Number(m[1]),high=Number(m[2]),phase=week%4;
 if((a.goal==="Hypertrophy"||a.goal==="General fitness"&&a.level==="Beginner")&&a.weeks>=3&&low>=5&&high<=20&&phase!==3){
  const next=Math.min(high,low+phase);return next===high?String(high):next+"-"+high;
 }
 const master=getMasterExercise(name);
 if(a.goal==="Strength"&&a.level!=="Beginner"&&a.weeks>=8&&week>=4&&phase!==3&&master?.details?.exerciseType==="Compound"&&low>=3&&high<=8){
  const shift=Math.min(2,Math.floor(week/4));return Math.max(2,low-shift)+"-"+Math.max(3,high-shift);
 }
 return target;
}
export function expandAiWeek(a:AiInput,week:AiSession[]){
 return Array.from({length:a.weeks},(_,i)=>{
 const phase=progressionPhase(a,i);
 return week.map(w=>({...w,offset:w.offset+i*7,exercises:w.exercises.map(line=>{
 const e=readPrescription(line),base=Number(e.targets?.[0]?.rpe||7);
 if(simpleAerobic(a)&&getMasterExercise(e.name)?.details?.exerciseType==="Cardio"&&e.reps.endsWith("min")){
  const main=Math.min(30,a.minutes-9,parseInt(e.reps,10)+Math.min(i,2));
  const rest="0 sec",target=main+" min";
  return writePrescription({...e,sets:"3",reps:target,rest,notes:"Gym Log aerobic phases: 5 min gradual warm-up, "+main+" min conversational main work, 3 min easy cooldown. Reduce intensity if speaking comfortably is difficult.",targets:[{type:"warm-up",reps:"5 min",rest,load:"",rpe:"3"},{type:"normal",reps:target,rest,load:"",rpe:"5"},{type:"normal",reps:"3 min",rest,load:"",rpe:"2"}]});
 }
 const cap=mindBodyGoal(a)&&a.level==="Beginner"?5:a.level==="Beginner"?7:8;
 const rpe=Math.max(1,Math.min(cap,base+phase.rpeDelta));
 const sets=phase.deload?Math.max(1,Math.ceil(Number(e.sets)*0.6)):Number(e.sets);
 return prescriptionWithRpe(e.name,sets,phase.deload?e.reps:progressedRepTarget(a,e.name,e.reps,i),parseInt(e.rest,10)||0,rpe);
 })}));
 }).flat().sort((x,y)=>x.offset-y.offset);
}
export function validateExactExercises(a:AiInput,week:AiSession[]){
 const ids=new Set(week.flatMap(w=>w.exercises.map(line=>getMasterExercise(readPrescription(line).name)?.id)));
 if((a.mandatory||[]).some(id=>!ids.has(id)))throw new AiValidationError("required_exercise_missing");
 if((a.excluded||[]).some(id=>ids.has(id)))throw new AiValidationError("excluded_exercise_present");
}
// Preserve required movements; trim nonrequired accessories only when a session exceeds the estimate.
export function fitSessionTime(a:AiInput,week:AiSession[],planned:PlannedSlot[]|null){
 let edits=0;const rules=weeklyRequirements(a.instructions).filter(r=>!r.excluded);
 for(const w of week){
  const fixed=planned?.find(p=>p.day===w.offset)?.main.length||0;
  const protectedLine=(line:string,i:number)=>i<fixed||(a.mandatory||[]).includes(getMasterExercise(readPrescription(line).name)?.id||"")||rules.some(r=>liftMatches(readPrescription(line).name,r.family));
  while(estimatedSeconds(w.exercises)>a.minutes*60){
   let idx=-1;for(let i=w.exercises.length-1;i>=0;i--)if(!protectedLine(w.exercises[i],i)){idx=i;break;}
   if(idx<0)return reject("session_time");
   const e=readPrescription(w.exercises[idx]),n=Number(e.sets),rpe=Number(e.targets?.[0]?.rpe||6);
   if(n>1)w.exercises[idx]=prescriptionWithRpe(e.name,n-1,e.reps,parseInt(e.rest,10)||0,rpe);
   else if(w.exercises.length>1)w.exercises.splice(idx,1);
   else return reject("session_time");
   edits++;
  }
 }
 return edits?["Gym Log reduced "+edits+" nonrequired set or accessory selections to fit the estimated session time."]:[];
}
export function fillBeginnerPush(a:AiInput,week:AiSession[],allowed:ReturnType<typeof candidates>){
 if(a.goal!=="General fitness"||a.level!=="Beginner"||!/\b(?:full.body|balanced)\b/i.test(a.instructions)||/\b(?:no|avoid|exclude)\s+(?:push|press|upper.body)/i.test(a.instructions)||a.limitations?.trim())return [];
 if(week.some(w=>w.exercises.some(l=>upperPush(groupOfLine(l)))))return [];
 const move=allowed.find(e=>/^(?:knee push up|push up|push up incline|band chest press|dumbbell bench press|machine chest press)$/.test(normalized(e.name))&&upperPush(e.movement));if(!move)return ["Available equipment or exercise restrictions limited upper-body pushing options."];
 const line=prescriptionWithRpe(move.name,2,"6-10",60,6);let edits=0;
 for(const w of week){if(w.exercises.length<10&&estimatedSeconds([...w.exercises,line])<=a.minutes*60){w.exercises.push(line);edits++;}}
 return edits?["Gym Log added "+edits+" beginner upper-body push exposures."]:[];
}
// Curated, conservative alternatives. Never silently replace the programmed lift.
const SUBSTITUTION_GROUPS=[
 ["Dumbbell bench press","Dumbbell bench press (neutral grip)","Floor press (dumbbell)"],
 ["Cable row (seated)","Machine row","Chest-supported dumbbell row","Single-arm dumbbell row"],
 ["Cable lat pulldown","Lat pulldown (neutral grip)"],
 ["Dumbbell lateral raise","Cable lateral raise","Lateral raise (machine)"],
 ["Bicep curl (dumbbell)","Biceps curl (cable)","Hammer curl (dumbbell)"],
 ["Seated leg curl","Hamstring curl (lying machine)","Cable Leg Curl"],
 ["Cable rear delt fly","Dumbbell rear delt fly","Rear delt fly (machine)"],
 ["Goblet squat","Front squat (dumbbell)"],
 ["Glute bridge","Bodyweight Hip Thrust"],
 ["Push-up","Knee Push-Up","Push-up (incline)"]
];
export function safeSubstitutionSuggestions(a:AiInput,week:AiSession[],allowed:ReturnType<typeof candidates>){
 if(!resistanceGoal(a)||a.limitations?.trim()||a.source||/\b(?:no|avoid|exclude|without|except|only|do not|must not)\b/i.test(a.instructions))return [];
 const ids=new Set(allowed.map(e=>e.id)),required=new Set(a.mandatory||[]),rules=weeklyRequirements(a.instructions);
 const protectedName=(name:string)=>required.has(getMasterExercise(name)?.id||"")||rules.some(r=>liftMatches(name,r.family));
 const used=[...new Set(week.flatMap(w=>w.exercises.map(l=>readPrescription(l).name)))];
 return used.flatMap(name=>{
  const e=getMasterExercise(name);if(!e||protectedName(name))return [];
  const group=SUBSTITUTION_GROUPS.find(names=>names.some(n=>getMasterExercise(n)?.id===e.id));if(!group)return [];
  const alternatives=group.map(getMasterExercise).filter((x):x is Master=>!!x&&x.id!==e.id&&ids.has(x.id)&&!protectedName(x.name)&&movementGroup(x)===movementGroup(e)).map(x=>x.name);
  return alternatives.length?[{exercise:e.name,alternatives:[...new Set(alternatives)].slice(0,2)}]:[];
 }).slice(0,12);
}
// In a floor-only beginner plan, light prone shoulder work can address the
// otherwise missing posterior upper-body work. It is not equivalent to loaded rows.
export function fillBeginnerPosterior(a:AiInput,week:AiSession[],allowed:ReturnType<typeof candidates>){
 if(a.goal!=="General fitness"||a.level!=="Beginner"||a.days<2||a.source||a.limitations?.trim()||!/\b(?:full.body|balanced|repeatable)\b/i.test(a.instructions)||/\b(?:no|avoid|exclude)\s+(?:back|shoulders?|upper.body|prone)/i.test(a.instructions))return [];
 if(week.some(w=>w.exercises.some(l=>upperPull(groupOfLine(l))||/prone [tw] raise|band pull.apart|reverse fly|rear delt/i.test(readPrescription(l).name))))return [];
 const move=allowed.find(e=>/^(prone [tw] raise)$/i.test(e.name));if(!move)return [];
 const line=prescriptionWithRpe(move.name,2,"8-12",45,5);let edits=0;
 for(const w of week){
  if(edits>=2)break;
  if(estimatedSeconds([...w.exercises,line])<=a.minutes*60){w.exercises.push(line);edits++;continue;}
  const i=w.exercises.findIndex(l=>{const e=readPrescription(l),id=getMasterExercise(e.name)?.id||"";return !(a.mandatory||[]).includes(id)&&!a.instructions.toLowerCase().includes(e.name.toLowerCase())&&(groupOfLine(l)==="core"||groupOfLine(l)==="hip dominant"&&w.exercises.some(x=>x!==l&&groupOfLine(x)==="hip dominant"));});
  if(i<0)continue;
  const next=w.exercises.map((l,j)=>j===i?line:l);
  if(estimatedSeconds(next)<=a.minutes*60){w.exercises=next;edits++;}
 }
 return edits?["Gym Log included floor-based posterior shoulder/upper-back control work where loaded pulling was unavailable."]:["Floor-only equipment limits loaded upper-body pulling; consider a safe pulling setup when available."];
}
export function qualityReview(a:AiInput,week:AiSession[]){
 const warnings:string[]=[];
 if(a.scheduleNote)warnings.push(a.scheduleNote);
 if(a.limitations?.trim())warnings.push("Review movement limitations before training. Use comfortable, pain-free movements and adjust or omit any exercise that aggravates symptoms. The AI does not assess injuries.");
 const ordered=[...week].sort((x,y)=>x.offset-y.offset);
 const heavyLower=ordered.filter(w=>w.exercises.some(line=>{const e=readPrescription(line);return (liftMatches(e.name,"deadlift")||liftMatches(e.name,"squat"))&&Number(e.targets?.[0]?.rpe||0)>=7&&Number(e.sets)>=3;}));
 if(heavyLower.some((w,i)=>heavyLower.some((v,j)=>i!==j&&((v.offset-w.offset+7)%7===1))))warnings.push("Heavy squat or deadlift sessions fall on consecutive days. Review lower-body recovery and rest-day placement.");
 const deadliftDays=ordered.filter(w=>w.exercises.some(l=>liftMatches(readPrescription(l).name,"deadlift")));
 if(deadliftDays.some((w,i)=>deadliftDays.some((v,j)=>i!==j&&((v.offset-w.offset+7)%7===1))))warnings.push("Deadlift sessions are adjacent across the repeating week; consider an intervening recovery day.");
 for(const w of ordered){
 const seconds=estimatedSeconds(w.exercises);
 if(seconds>a.minutes*60)warnings.push("Day "+(w.offset+1)+" may exceed "+a.minutes+" minutes including warm-up, work, rest and transitions (estimated "+Math.ceil(seconds/60)+" min).");
 }
 const muscles=new Map<string,number>();
 for(const w of ordered)for(const line of w.exercises){const e=readPrescription(line);const master=MASTER_EXERCISES.find(x=>x.name===e.name);for(const muscle of master?.primaryMuscles||[]){const k=muscle.toLowerCase();muscles.set(k,(muscles.get(k)||0)+Number(e.sets));}}
 if(a.goal==="Strength"||a.goal==="Hypertrophy"){const high=[...muscles].filter(([m,n])=>n>22&&!["core","back"].includes(m)).map(([m,n])=>m+" ("+n+" sets)");if(high.length)warnings.push("Review high weekly primary-muscle volume: "+high.join(", ")+". Compound sets can overlap.");}
 return {warnings,movementVolume:weeklyMovementVolume(week),progression:mindBodyProgression(a)?"Gym Log prioritizes controlled breathing, technique and comfortable movement. Where an eligible rep or hold range was prescribed, its lower bound may increase modestly without raising the upper limit or effort; every fourth week returns to the foundation range. Fixed targets are retained. Never force range or hold duration.":simpleAerobic(a)?"Gym Log increases conversational main-work duration gradually across the first three weeks, then consolidates at a comfortable effort within the time limit. Each workout includes explicit warm-up and cooldown targets.":a.goal==="Hypertrophy"&&a.weeks>=3?"Gym Log progresses within the original rep ranges and effort limits, with reduced sets and RPE every fourth week. Increase load only after reaching the top of the range with controlled form.":a.goal==="Strength"&&a.weeks>=3?"Gym Log applies a conservative four-week effort cycle, with reduced sets and RPE every fourth week. Longer intermediate/advanced blocks may shift eligible compound rep ranges lower. No fixed load increases.":a.goal==="General fitness"&&a.level==="Beginner"&&a.weeks>=3?"Build repeatable technique and gradually progress within eligible rep ranges. Keep effort comfortable and avoid forced load increases.":"Repeating base week; adjust targets to the trainee's needs.",requirements:[...(a.mandatory||[]).map(id=>"Include "+(MASTER_EXERCISES.find(e=>e.id===id)?.name||id)+" each week"),...(a.excluded||[]).map(id=>"Exclude "+(MASTER_EXERCISES.find(e=>e.id===id)?.name||id)),...weeklyRequirements(a.instructions).map(r=>r.excluded?"Exclude "+r.family:r.focus?"Include "+r.family+" (one planned training day/week)":r.days+" "+r.family+" training days/week"+(r.split?" (one conventional, one variation)":""))]};
}
/** Accept only complete, unambiguous numbering conventions for a locked schedule.
 * Map by the entire set, not by each individual number. Keep server-owned recovery days.
 */
export function resolvePlannedDays(workouts:unknown[],planned:PlannedSlot[]):Map<number,number>{
 const days=workouts.map(w=>object(w)?.day);
 if(days.length!==planned.length||days.some(d=>typeof d!=="number"||!Number.isInteger(d)||d<0||d>7))return reject("day_offset");
 const nums=days as number[];
 if(new Set(nums).size!==nums.length)return reject("day_offset");
 const sorted=[...nums].sort((x,y)=>x-y);
 const conventions=[planned.map(p=>p.slot),planned.map(p=>p.slot+1),planned.map(p=>p.day),planned.map(p=>p.day+1)];
 const matches=conventions.filter(c=>c.length===sorted.length&&[...c].sort((x,y)=>x-y).every((n,i)=>n===sorted[i]));
 if(!matches.length)return reject("day_offset");
 const mappings=matches.map(c=>new Map(c.map((n,i)=>[n,i])));
 const mapping=mappings[0];
 if(mappings.some(m=>nums.some(n=>m.get(n)!==mapping.get(n))))return reject("day_offset");
 return mapping;
}
export function validateProgram(raw:unknown,a:AiInput,allowed:ReturnType<typeof candidates>,planned:PlannedSlot[]|null=null):AiProgram{
 const v=normalizeProgramEnvelope(raw,a);
 if(!text(v.name,100))return reject("program_name");
 if(v.workouts.length!==a.days)return reject("day_count");
 const plannedDays=planned?resolvePlannedDays(v.workouts,planned):null;
 const ids=new Map(allowed.map(e=>[e.id,e.name]));const offsets=new Set<number>();const week:AiSession[]=[];let adjusted=0;
 for(const w0 of v.workouts){
 const w=w0 as {day:number;title:string;exercises:{id:string;sets:number;target:string;rest:number;rpe:number}[]};
 if(!w||!Number.isInteger(w.day)||w.day<0||(!planned&&w.day>6)||(plannedDays&&!plannedDays.has(w.day))||offsets.has(w.day))return reject("day_offset");
 if(!text(w.title,100)||!Array.isArray(w.exercises)||w.exercises.length<1||w.exercises.length>10)return reject("workout_shape");
 offsets.add(w.day);let sets=0;
 let lines=w.exercises.map(rawExercise=>{
 const e=decodeAiExercise(rawExercise,allowed);
 if(!e||typeof e.id!=="string")return reject("exercise_id");
 const name=ids.get(e.id.trim());if(!name)return reject("exercise_id");
 if(!Number.isInteger(e.sets)||e.sets<1||e.sets>8)return reject("set_count");
 const target=normalizeAiTarget(e.target);
 if(!Number.isInteger(e.rest)||e.rest<0||e.rest>300)return reject("rest_range");
 if(!Number.isInteger(e.rpe)||e.rpe<1||e.rpe>9)return reject("rpe_range");
 sets+=e.sets;return prescriptionWithRpe(name,e.sets,target,e.rest,Math.min(a.level==="Beginner"?7:8,e.rpe));
 });
 if(sets>40)return reject("session_volume");
 if(!validatePrescriptionLines(lines))return reject("prescription_format");
 if(planned){
 const slot=planned[plannedDays!.get(w.day)!],rules=weeklyRequirements(a.instructions);
 const fixed=slot.main.map(m=>prescriptionWithRpe(m.name,m.sets,m.target,m.rest,m.rpe));
 const seen=new Set(fixed.map(l=>readPrescription(l).name.toLowerCase()));
 const supporting=lines.filter(l=>{const n=readPrescription(l).name;const k=n.toLowerCase();if(rules.some(r=>liftMatches(n,r.family))||seen.has(k)){adjusted++;return false;}seen.add(k);return true;});
 lines=[...fixed];
 for(const l of supporting){if(lines.length>=10||lines.reduce((n,x)=>n+Number(readPrescription(x).sets),0)+Number(readPrescription(l).sets)>40||estimatedSeconds([...lines,l])>a.minutes*60){adjusted++;continue;}lines.push(l);}
 if(!lines.length||!validatePrescriptionLines(lines))return reject("supporting_exercises_missing");
 if(estimatedSeconds(fixed)>a.minutes*60)return reject("incompatible_requirements");
 const title=slot.main.length?slot.main.map(m=>m.name).join(" + ").slice(0,100):"Support — "+readPrescription(lines[0]).name.slice(0,85);
 week.push({offset:slot.day,title,exercises:lines});
 }else week.push({offset:w.day,title:w.title.trim(),exercises:lines});
 }
 week.sort((x,y)=>x.offset-y.offset);
 const aerobicNotes=normalizeAerobicWeek(a,week,allowed);
 const timeNotes=fitSessionTime(a,week,planned);
 const balanceNotes=[...aerobicNotes,...timeNotes,...fillBeginnerPush(a,week,allowed),...fillBeginnerPosterior(a,week,allowed),...balanceStrengthWeek(a,week,allowed,planned)];
 // Titles are never proof of lift inclusion. Repair misleading titles after all exercise adjustments.
 let titleCorrections=0;
 for(const w of week){
 const names=w.exercises.map(l=>readPrescription(l).name);
 const mismatched=(["deadlift","squat","bench","leg press"] as const).some(f=>liftMatches(w.title,f)&&!names.some(n=>liftMatches(n,f)));
 const verticalMismatch=/\bvertical pull\b/i.test(w.title)&&!w.exercises.some(l=>groupOfLine(l)==="vertical pull");
 const horizontalMismatch=/\bhorizontal pull\b/i.test(w.title)&&!w.exercises.some(l=>groupOfLine(l)==="horizontal pull");
 if(mismatched||verticalMismatch||horizontalMismatch){w.title=names.slice(0,2).join(" + ").slice(0,100);titleCorrections++;}
 }
 if(titleCorrections)balanceNotes.push("Gym Log corrected "+titleCorrections+" workout titles to match the actual exercises.");
 validateWeeklyRequirements(a,week);
 validateExactExercises(a,week);
 if(week.some(w=>!validatePrescriptionLines(w.exercises)))return reject("balance_format");
 const sessions=expandAiWeek(a,week);
 for(let w=0;w<a.weeks;w++){const trainingWeek=sessions.filter(s=>Math.floor(s.offset/7)===w);validateExactExercises(a,trainingWeek);validateWeeklyRequirements(a,trainingWeek);}
 if(sessions.some(w=>!validatePrescriptionLines(w.exercises)))return reject("progression_format");
 if(sessions.some(w=>estimatedSeconds(w.exercises)>a.minutes*60))return reject("session_time");
 if(new TextEncoder().encode(JSON.stringify(sessions)).length>60000)return reject("program_size");
 const review={...qualityReview(a,week),substitutions:safeSubstitutionSuggestions(a,week,allowed)};if(a.goal==="Endurance")review.warnings.unshift("Allow about 5 minutes to warm up gradually and 3 minutes to cool down in each session; these are included in the time estimate.");review.warnings.push(...balanceNotes);if(planned)review.warnings.unshift("Required lifts were scheduled by Gym Log; the AI supplied the supporting exercises."+(adjusted?" "+adjusted+" duplicate, conflicting or over-budget accessory selections were omitted from the base week.":""));return {name:String(v.name).trim(),weeks:a.weeks,sessions,review};
}
