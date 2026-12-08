import {MASTER_EXERCISES} from "./exerciseRegistry";
import {writePrescription,readPrescription,validatePrescriptionLines,validTargetRange,isTimedTarget} from "./structuredCoaching";
export type AiMode="trainer"|"individual";
export type AiSession={offset:number;title:string;exercises:string[]};
export type AiProgram={name:string;weeks:number;sessions:AiSession[];review?:{warnings:string[];progression:string;requirements:string[]}};
export type AiInput={goal:string;level:string;equipment:string;weeks:number;days:number;minutes:number;instructions:string;source:string};
export const goals=["Strength","Hypertrophy","General fitness","Endurance","Mobility","Pilates","Yoga"];
export const levels=["Beginner","Intermediate","Advanced"];
export const equipmentOptions=["Full gym","Dumbbells","Bodyweight","Resistance bands"];
export const creditsFor=(weeks:number)=>weeks===1?1:weeks<=4?2:weeks<=8?3:4;
// Test-only free-credit candidate; do not merge as production model.
export const model="inception/mercury-3";
export const MODEL_INPUT_MICROUSD=0.1;
export const MODEL_OUTPUT_MICROUSD=0.35;
export const MAX_INPUT_BYTES=12000,MAX_OUTPUT_TOKENS=6500;
const text=(x:unknown,max:number)=>typeof x==="string"&&x.length<=max&&!/[\r\n·]/.test(x)&&x.trim().length>0;
export function parseInput(x:unknown):AiInput{
 if(!x||typeof x!=="object")throw Error("Invalid request");
 const a=x as AiInput;
 if(!goals.includes(a.goal)||!levels.includes(a.level)||!equipmentOptions.includes(a.equipment)||!Number.isInteger(a.weeks)||a.weeks<1||a.weeks>12||!Number.isInteger(a.days)||a.days<1||a.days>7||![20,30,45,60,75,90].includes(a.minutes)||typeof a.instructions!=="string"||a.instructions.length>600||typeof a.source!=="string"||a.source.length>150)throw Error("Review your program choices.");
 return {goal:a.goal,level:a.level,equipment:a.equipment,weeks:a.weeks,days:a.days,minutes:a.minutes,instructions:a.instructions,source:a.source};
}
// Deterministic checks for supported explicit exercise-frequency instructions.
type LiftFamily="deadlift"|"squat"|"bench"|"leg press";
type WeeklyRequirement={family:LiftFamily;days:number;split:boolean;excluded:boolean};
const counts:Record<string,number>={one:1,once:1,two:2,twice:2,three:3,four:4,five:5,six:6,seven:7};
const countOf=(s:string)=>counts[s]||Number(s);
export function weeklyRequirements(instructions:string):WeeklyRequirement[]{
 const q=instructions.toLowerCase().replace(/[–—]/g,"-");
 const results:WeeklyRequirement[]=[];
 for(const family of ["deadlift","squat","bench","leg press"] as const){
 const term=family==="bench"?"bench(?:\\s+press(?:es)?)?":family+"s?";
 const excluded=new RegExp("\\b(?:no|avoid|exclude|without|do not include|don't include)\\s+(?:any\\s+)?"+term+"\\b").test(q);
 const prefix=q.match(new RegExp("\\b(one|two|three|four|five|six|seven|[1-7])\\s+"+term+"(?:\\s+(?:variations?|variants?|sessions?|days?))?\\s*(?:a week|per week|weekly|each week)\\b"));
 const suffix=q.match(new RegExp("\\b"+term+"\\s+(once|twice|one|two|three|four|five|six|seven|[1-7])(?:\\s+times?)?\\s*(?:a week|per week|weekly|each week)\\b"));
 const count=prefix?.[1]||suffix?.[1];
 const split=family==="deadlift"&&Boolean(count)&&countOf(count!)===2&&/\b(?:traditional|conventional|standard)\b/.test(q)&&/\b(?:variation|variant)\b/.test(q);
 if(excluded&&!count)results.push({family,days:0,split:false,excluded:true});
 else if(count&&!excluded)results.push({family,days:countOf(count),split,excluded:false});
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
export function candidates(a:AiInput,source:string){
 const words=(a.instructions+" "+source+" "+a.goal).toLowerCase().split(/[^a-z]+/).filter(x=>x.length>3).map(x=>x.replace(/s$/,""));const rules=weeklyRequirements(a.instructions);
 const isMind=["Pilates","Yoga","Mobility"].includes(a.goal);
 return MASTER_EXERCISES.filter(e=>e.details&&e.equipment.length&& (a.equipment==="Full gym"||e.equipment.every(q=>a.equipment==="Dumbbells"?/dumbbell|bodyweight|bench|mat/i.test(q):a.equipment==="Resistance bands"?/band|bodyweight|mat/i.test(q):/bodyweight|mat|none/i.test(q)))).filter(e=>!rules.some(r=>r.excluded&&liftMatches(e.name,r.family))).map(e=>({e,score:rules.reduce((n,r)=>n+(!r.excluded&&liftMatches(e.name,r.family)?(r.split&&conventionalDeadlift(e.name)?10000:1000):0),0)+words.reduce((n,w)=>n+(e.name.toLowerCase().includes(w)?5:e.primaryMuscles.join(" ").toLowerCase().includes(w)?2:0),0)+(isMind&&/pilates|yoga|mobility|stretch/i.test(JSON.stringify(e.details?.category))?8:0)})).sort((a,b)=>b.score-a.score).slice(0,125).map(({e})=>({id:e.id,name:e.name,muscles:e.primaryMuscles,equipment:e.equipment}));
}
export const outputSchema={type:"object",additionalProperties:false,required:["name","workouts"],properties:{name:{type:"string"},workouts:{type:"array",items:{type:"object",additionalProperties:false,required:["day","title","exercises"],properties:{day:{type:"integer"},title:{type:"string"},exercises:{type:"array",items:{type:"string"}}}}}}} as const;
export class AiValidationError extends Error {
 constructor(public readonly code:string){super(code);this.name="AiValidationError";}
}
const reject=(code:string):never=>{throw new AiValidationError(code);};
export function normalizeAiTarget(value:unknown):string{
 if(typeof value!=="string"||value.length>32)return reject("target_format");
 const target=value.trim().toLowerCase().replace(/[–—]/g,"-").replace(/\s*-\s*/g,"-").replace(/\s+(?:reps?|repetitions?)$/,"").replace(/\s*(?:seconds?|secs?)$/," sec").replace(/\s*(?:minutes?|mins?)$/," min");
 if(!validTargetRange(target))return reject("target_format");
 const m=target.match(/^(\d+)(?:-(\d+))?(?:\s*(sec|min))?$/);
 if(!m)return reject("target_format");
 const max=Number(m[2]||m[1]);
 if(max>(m[3]==="sec"?600:m[3]==="min"?30:100))return reject("target_range");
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
 if(parts.length!==5||![parts[0],parts[1],parts[3],parts[4]].every(x=>/^\d{1,3}$/.test(x)))return reject("exercise_format");
 const ref=Number(parts[0]);if(ref<1||ref>allowed.length)return reject("exercise_id");
 return {id:allowed[ref-1].id,sets:Number(parts[1]),target:parts[2],rest:Number(parts[3]),rpe:Number(parts[4])};
 }
 // Compatibility with the previously validated, verbose format. The same checks below still apply.
 if(!object(value))return reject("exercise_format");return value as {id:string;sets:number;target:string;rest:number;rpe:number};
}
type LockedLift={ref:number;name:string;sets:number;target:string;rest:number;rpe:number;family:LiftFamily};
export type PlannedSlot={slot:number;day:number;main:LockedLift[]};
const dayPatterns:number[][]=[[],[0],[0,3],[0,2,4],[0,1,3,5],[0,1,2,4,5],[0,1,2,3,4,5],[0,1,2,3,4,5,6]];
const distance=(a:number,b:number)=>Math.min(Math.abs(a-b),7-Math.abs(a-b));
function combinations<T>(items:T[],n:number):T[][]{if(n===0)return [[]];return items.flatMap((x,i)=>combinations(items.slice(i+1),n-1).map(t=>[x,...t]));}
export function planRequiredWeek(a:AiInput,allowed:ReturnType<typeof candidates>):PlannedSlot[]|null{
 const rules=requirementRefs(a,allowed).filter(r=>!r.excluded);
 if(!rules.length||!(a.goal==="Strength"||a.goal==="Hypertrophy"))return null;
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
 const rank=(n:number)=>{const i=preferred.indexOf(normalized(allowed[n-1].name));return i<0?99:i;};return rank(x)-rank(y);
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
 return slots;
}
function estimatedSeconds(lines:string[]){
 return lines.reduce((seconds,line)=>{const e=readPrescription(line),n=Number(e.sets),m=e.reps.match(/^(\d+)(?:\s*[-–]\s*(\d+))?/);const count=Number(m?.[2]||m?.[1]||10);
 const work=isTimedTarget(e.reps)?count*(/min$/i.test(e.reps)?60:1):Math.max(20,count*3);
 return seconds+n*work+Math.max(0,n-1)*(parseInt(e.rest,10)||0)+60;},8*60);
}
export function progressionPhase(a:AiInput,week:number){
 const active=(a.goal==="Strength"||a.goal==="Hypertrophy")&&a.weeks>=3;
 if(!active)return {label:"Base week",deload:false,rpeDelta:0};
 const phase=week%4;
 if(phase===3)return {label:"Recovery week",deload:true,rpeDelta:-2};
 return {label:phase===0?"Foundation":phase===1?"Build":"Build intensity",deload:false,rpeDelta:phase*0.5};
}
function prescriptionWithRpe(name:string,sets:number,reps:string,rest:number,rpe:number){
 const restText=rest+" sec";
 return writePrescription({name,sets:String(sets),reps,load:"",rest:restText,notes:"",targets:Array.from({length:sets},()=>({type:"normal" as const,reps,load:"",rest:restText,rpe:String(rpe)}))});
}
export function expandAiWeek(a:AiInput,week:AiSession[]){
 return Array.from({length:a.weeks},(_,i)=>{
 const phase=progressionPhase(a,i);
 return week.map(w=>({...w,offset:w.offset+i*7,exercises:w.exercises.map(line=>{
 const e=readPrescription(line),base=Number(e.targets?.[0]?.rpe||7);
 const cap=a.level==="Beginner"?7:8;
 const rpe=Math.max(1,Math.min(cap,base+phase.rpeDelta));
 const sets=phase.deload?Math.max(1,Math.ceil(Number(e.sets)*0.6)):Number(e.sets);
 return prescriptionWithRpe(e.name,sets,e.reps,parseInt(e.rest,10)||0,rpe);
 })}));
 }).flat().sort((x,y)=>x.offset-y.offset);
}
export function qualityReview(a:AiInput,week:AiSession[]){
 const warnings:string[]=[];
 const ordered=[...week].sort((x,y)=>x.offset-y.offset);
 const heavyLower=ordered.filter(w=>w.exercises.some(line=>{const e=readPrescription(line);return (liftMatches(e.name,"deadlift")||liftMatches(e.name,"squat"))&&Number(e.targets?.[0]?.rpe||0)>=7&&Number(e.sets)>=3;}));
 if(heavyLower.some((w,i)=>heavyLower.some((v,j)=>i!==j&&((v.offset-w.offset+7)%7===1))))warnings.push("Heavy squat or deadlift sessions fall on consecutive days. Review lower-body recovery and rest-day placement.");
 const deadliftDays=ordered.filter(w=>w.exercises.some(l=>liftMatches(readPrescription(l).name,"deadlift")));
 if(deadliftDays.some((w,i)=>deadliftDays.some((v,j)=>i!==j&&((v.offset-w.offset+7)%7===1))))warnings.push("Deadlift sessions are adjacent across the repeating week; consider an intervening recovery day.");
 for(const w of ordered){
 let seconds=8*60;
 for(const line of w.exercises){const e=readPrescription(line),n=Number(e.sets),m=e.reps.match(/^(\d+)(?:\s*[-–]\s*(\d+))?/);const count=Number(m?.[2]||m?.[1]||10);
 const work=isTimedTarget(e.reps)?count*(/min$/i.test(e.reps)?60:1):Math.max(20,count*3);
 seconds+=n*work+Math.max(0,n-1)*(parseInt(e.rest,10)||0)+60;
 }
 if(seconds>a.minutes*60)warnings.push("Day "+(w.offset+1)+" may exceed "+a.minutes+" minutes including warm-up, work, rest and transitions (estimated "+Math.ceil(seconds/60)+" min).");
 }
 const muscles=new Map<string,number>();
 for(const w of ordered)for(const line of w.exercises){const e=readPrescription(line);const master=MASTER_EXERCISES.find(x=>x.name===e.name);for(const muscle of master?.primaryMuscles||[]){const k=muscle.toLowerCase();muscles.set(k,(muscles.get(k)||0)+Number(e.sets));}}
 if(a.goal==="Strength"||a.goal==="Hypertrophy"){const high=[...muscles].filter(([m,n])=>n>22&&!["core","back"].includes(m)).map(([m,n])=>m+" ("+n+" sets)");if(high.length)warnings.push("Review high weekly primary-muscle volume: "+high.join(", ")+". Compound sets can overlap.");}
 return {warnings,progression:(a.goal==="Strength"||a.goal==="Hypertrophy")&&a.weeks>=3?"Gym Log applies a conservative four-week effort cycle, with reduced sets and RPE every fourth week. No fixed load increases.":"Repeating base week; adjust targets to the trainee's needs.",requirements:weeklyRequirements(a.instructions).map(r=>r.excluded?"Exclude "+r.family:r.days+" "+r.family+" training days/week"+(r.split?" (one conventional, one variation)":""))};
}
export function validateProgram(raw:unknown,a:AiInput,allowed:ReturnType<typeof candidates>,planned:PlannedSlot[]|null=null):AiProgram{
 const v=normalizeProgramEnvelope(raw,a);
 if(!text(v.name,100))return reject("program_name");
 if(v.workouts.length!==a.days)return reject("day_count");
 const ids=new Map(allowed.map(e=>[e.id,e.name]));const offsets=new Set<number>();const week:AiSession[]=[];let adjusted=0;
 for(const w0 of v.workouts){
 const w=w0 as {day:number;title:string;exercises:{id:string;sets:number;target:string;rest:number;rpe:number}[]};
 if(!w||!Number.isInteger(w.day)||w.day<0||w.day>6||(planned&&w.day>=planned.length)||offsets.has(w.day))return reject("day_offset");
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
 const slot=planned[w.day],rules=weeklyRequirements(a.instructions);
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
 validateWeeklyRequirements(a,week);
 const sessions=expandAiWeek(a,week);
 if(sessions.some(w=>!validatePrescriptionLines(w.exercises)))return reject("progression_format");
 if(new TextEncoder().encode(JSON.stringify(sessions)).length>60000)return reject("program_size");
 const review=qualityReview(a,week);if(planned)review.warnings.unshift("Required lifts were scheduled by Gym Log; the AI supplied the supporting exercises."+(adjusted?" "+adjusted+" duplicate, conflicting or over-budget accessory selections were omitted from the base week.":""));return {name:String(v.name).trim(),weeks:a.weeks,sessions,review};
}
