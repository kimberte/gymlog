import {ADDITIONAL_ENRICHED_EXERCISES,ENRICHED_EXERCISES} from "./exerciseEnrichment";
import {MIND_BODY_EXERCISES} from "./mindBodyExercises";
// One exercise identity registry, backed by the existing authored source records.
// Exact/explicit aliases only. Do not infer ambiguous equipment or movement variants.
import {EXERCISES} from "./exercises";
import {EXERCISE_DATABASE,type Exercise} from "./exerciseDatabase";
import {CORE_EXERCISES} from "./exerciseCore";
import {CORE_EXERCISES_2} from "./exerciseCore2";
const key=(name:string)=>name.trim().toLowerCase();
export const EXERCISE_ALIAS_GROUPS:readonly (readonly string[])[]=[
  [
    "Back squat",
    "Barbell Back Squat",
    "Squat"
  ],
  [
    "Barbell bench press",
    "Bench Press"
  ],
  [
    "Barbell deadlift",
    "Deadlift",
    "Deadlift (conventional)",
    "Conventional Deadlift"
  ],
  [
    "Barbell overhead press",
    "Overhead Press (barbell)",
    "Overhead Press"
  ],
  [
    "Barbell row",
    "Row (barbell)"
  ],
  [
    "Band pull-apart",
    "Banded pull-apart"
  ],
  [
    "Banded face pull",
    "Face pull (band)",
    "Band Face Pull"
  ],
  [
    "Banded good morning",
    "Good morning (band)",
    "Band Good Morning"
  ],
  [
    "Cable fly",
    "Cable Chest Fly",
    "Chest fly (cable)"
  ],
  [
    "Cable face pull",
    "Face pull (cable)"
  ],
  [
    "Cable row (seated)",
    "Row (seated cable)",
    "Seated row (cable)",
    "Seated Cable Row"
  ],
  [
    "Cable overhead triceps extension",
    "Overhead triceps extension (cable)",
    "Overhead Cable Triceps Extension"
  ],
  [
    "Cable woodchop",
    "Woodchop (cable)",
    "Cable Wood Chop"
  ],
  [
    "Chest-supported dumbbell row",
    "Chest-supported row (dumbbell)"
  ],
  [
    "Chest-supported T-bar row",
    "Chest-supported row (T-bar)"
  ],
  [
    "Chin-up (assisted)",
    "Assisted Chin-Up"
  ],
  [
    "Close-grip bench press",
    "Close-Grip Bench"
  ],
  [
    "Deadlift (trap bar)",
    "Trap bar deadlift",
    "Trap-Bar Deadlift"
  ],
  [
    "Deficit deadlift",
    "Deadlift (deficit)"
  ],
  [
    "Deadlift (sumo)",
    "Sumo deadlift"
  ],
  [
    "Dumbbell bench press",
    "Flat Dumbbell Bench Press"
  ],
  [
    "Dumbbell Romanian deadlift",
    "Dumbbell RDL",
    "RDL (dumbbell)",
    "Romanian Deadlift (moderate dumbbells)"
  ],
  [
    "Dumbbell lateral raise",
    "Lateral raise (dumbbell)",
    "Dumbbell Shoulder Lateral Raise"
  ],
  [
    "Dumbbell hip thrust",
    "Hip thrust (dumbbell)"
  ],
  [
    "EZ-bar curl",
    "Biceps curl (EZ-bar)"
  ],
  [
    "External rotation (band)",
    "Band External Rotation"
  ],
  [
    "External rotation (cable)",
    "Cable External Rotation"
  ],
  [
    "Floor press (dumbbell)",
    "Dumbbell Floor Press"
  ],
  [
    "Floor press (barbell)",
    "Barbell Floor Press"
  ],
  [
    "Glute bridge (single-leg)",
    "Single-leg glute bridge"
  ],
  [
    "Barbell glute bridge",
    "Glute bridge (barbell)"
  ],
  [
    "Barbell hip thrust",
    "Hip thrust (barbell)"
  ],
  [
    "Glute kickback (machine)",
    "Machine Glute Kickback"
  ],
  [
    "High row (machine)",
    "Machine high row"
  ],
  [
    "Hip abduction (machine)",
    "Abductor Machine"
  ],
  [
    "Adductor machine",
    "Hip adduction (machine)"
  ],
  [
    "Hip thrust (machine)",
    "Machine Hip Thrust",
    "Hip Thrust Machine"
  ],
  [
    "Hollow body hold",
    "Hollow Hold"
  ],
  [
    "Incline dumbbell bench press",
    "Incline bench press (dumbbell)",
    "Incline Dumbbell Press"
  ],
  [
    "Incline push-up",
    "Push-up (incline)"
  ],
  [
    "Lat pulldown (neutral grip)",
    "Neutral-Grip Lat Pulldown"
  ],
  [
    "Lat pulldown (wide grip)",
    "Wide-grip lat pulldown"
  ],
  [
    "Lateral raise (machine)",
    "Lat raise (machine)",
    "Lateral Raise Machine",
    "Machine Lateral Raise"
  ],
  [
    "Cable lateral raise",
    "Lateral raise (cable)"
  ],
  [
    "Leg extension (machine, pause)",
    "Paused Leg Extension"
  ],
  [
    "Leg press (single-leg)",
    "Machine Leg Press Single-Leg"
  ],
  [
    "Machine shoulder press",
    "Shoulder press (machine)"
  ],
  [
    "Machine pullover",
    "Pullover (machine)",
    "Pullover Machine"
  ],
  [
    "Neutral-grip pull-up",
    "Pull-up (neutral)"
  ],
  [
    "One-arm row (cable)",
    "Row (single-arm cable)",
    "Single-Arm Cable Row"
  ],
  [
    "Pause bench press",
    "Barbell bench press (paused)",
    "Paused Bench"
  ],
  [
    "Pause deadlift",
    "Deadlift (paused)"
  ],
  [
    "Pause squat",
    "Paused Squat"
  ],
  [
    "Power clean",
    "Clean (power)"
  ],
  [
    "Power snatch",
    "Snatch (power)"
  ],
  [
    "Pull-up (assisted)",
    "Assisted Pull-Up"
  ],
  [
    "Pull-through (cable)",
    "Cable Pull-Through"
  ],
  [
    "Push-up",
    "Standard Push-Up"
  ],
  [
    "Push-up (diamond)",
    "Diamond push-up"
  ],
  [
    "Push-up (decline)",
    "Decline Push-Up"
  ],
  [
    "Romanian deadlift",
    "RDL (barbell)",
    "RDL"
  ],
  [
    "Rowing (erg)",
    "Row (erg)",
    "Rowing Machine"
  ],
  [
    "Row (TRX)",
    "TRX Row"
  ],
  [
    "Safety bar squat",
    "Squat (safety bar)",
    "Squat (SSB)"
  ],
  [
    "Seated dumbbell press",
    "Seated Dumbbell Shoulder Press"
  ],
  [
    "Dumbbell shoulder press (standing)",
    "Standing Dumbbell Shoulder Press"
  ],
  [
    "Seated leg curl",
    "Hamstring curl (seated machine)"
  ],
  [
    "Hamstring curl (lying machine)",
    "Lying Leg Curl"
  ],
  [
    "Side plank",
    "Plank (side)"
  ],
  [
    "Lateral lunge",
    "Side lunge"
  ],
  [
    "Single-arm dumbbell row",
    "One-Arm Dumbbell Row"
  ],
  [
    "Smith machine bench press",
    "Bench press (Smith machine)"
  ],
  [
    "Smith machine incline press",
    "Incline bench press (Smith machine)"
  ],
  [
    "Split squat (dumbbell)",
    "Dumbbell Split Squat"
  ],
  [
    "Split squat (barbell)",
    "Barbell Split Squat"
  ],
  [
    "Air squat",
    "Squat (bodyweight)",
    "Bodyweight Squat"
  ],
  [
    "Front squat",
    "Squat (front)"
  ],
  [
    "Goblet squat",
    "Squat (goblet)"
  ],
  [
    "Elliptical",
    "Elliptical Trainer"
  ],
  [
    "Cycling (stationary bike)",
    "Stationary Bike"
  ],
  [
    "Triceps pushdown (rope)",
    "Pushdown (triceps rope)",
    "Rope Triceps Pushdown"
  ],
  [
    "Walking lunge (dumbbell)",
    "Dumbbell Walking Lunge"
  ],
  [
    "Walking lunge (barbell)",
    "Barbell Walking Lunge"
  ],
  [
    "Calf raise (donkey)",
    "Donkey Calf Raise"
  ],
  [
    "Calf raise (hack squat machine)",
    "Hack Squat Calf Raise"
  ],
  [
    "Dumbbell shrug",
    "Shrug (dumbbell)"
  ],
  [
    "Shrug (barbell)",
    "Barbell Shrug",
    "Barbell Shrugs"
  ],
  [
    "Dumbbell fly",
    "Chest fly (dumbbell)"
  ],
  [
    "Front rack carry (kettlebell)",
    "Kettlebell Front Rack Carry"
  ],
  [
    "Hanging leg raise",
    "Leg raise (hanging)"
  ],
  [
    "Safety bar good morning",
    "Good morning (safety bar)",
    "Good Morning with Safety Bar"
  ],
  [
    "Leg extension (single-leg)",
    "Single-Leg Leg Extension"
  ],
  [
    "Cable triceps pushdown",
    "Triceps Pressdown"
  ],
  [
    "Cable lat pulldown",
    "Lat Pulldown"
  ],
  [
    "Plank",
    "Front plank",
    "Plank (forearm)"
  ],
  [
    "Bicep curl (dumbbell)",
    "Dumbbell Curl"
  ],
  [
    "Leg extension (machine)",
    "Leg Extension"
  ],
  [
    "Calf raise (seated)",
    "Seated calf raise"
  ],
  [
    "Cable rear delt fly",
    "Rear delt fly (cable)"
  ],
  [
    "Dumbbell rear delt fly",
    "Rear delt fly (dumbbell)"
  ],
  [
    "Machine chest press",
    "Bench press (machine)"
  ],
  [
    "Reverse lunge (dumbbell)",
    "Dumbbell Reverse Lunge"
  ],
  [
    "Reverse lunge (barbell)",
    "Barbell Reverse Lunge"
  ],
  [
    "Lat pulldown (single-arm)",
    "Single-arm lat pulldown (cable)",
    "Single-Arm Lat Pulldown"
  ]
];
const aliases=new Map<string,string>();
for(const [name,...other] of EXERCISE_ALIAS_GROUPS)for(const a of [name,...other])aliases.set(key(a),name);
const rawPublic=Array.from(new Map([...EXERCISE_DATABASE,...CORE_EXERCISES,...CORE_EXERCISES_2,...MIND_BODY_EXERCISES].map(e=>[e.slug,e])).values());
const names=new Map<string,string>();
for(const n of EXERCISES)names.set(key(n),n);
for(const e of rawPublic)if(!names.has(key(e.name)))names.set(key(e.name),e.name);
export function canonicalExercise(name:string){const clean=name.trim();return aliases.get(key(clean))||names.get(key(clean))||clean;}
export const exerciseIdentityKey=(name:string)=>key(canonicalExercise(name));
export type MasterExercise={id:string;name:string;aliases:string[];primaryMuscles:string[];equipment:string[];slug?:string;details?:Exercise};
const records=new Map<string,MasterExercise>();
const ensure=(label:string)=>{const name=canonicalExercise(label),id=exerciseIdentityKey(name);let row=records.get(id);if(!row){row={id,name,aliases:[],primaryMuscles:[],equipment:[]};records.set(id,row);}if(label!==name&&!row.aliases.includes(label))row.aliases.push(label);return row;};
for(const n of EXERCISES)ensure(n);
const oldSlugs=new Map<string,string>();
for(const e of rawPublic){const row=ensure(e.name);oldSlugs.set(e.slug,row.id);
 // Prefer the directly corresponding authored record; otherwise keep the first real record.
 if(!row.details||key(e.name)===key(row.name)&&key(row.details.name)!==key(row.name)){row.details=e;row.slug=e.slug;row.primaryMuscles=[...e.primaryMuscles];row.equipment=[...e.equipment];}
}
// Preserve existing detailed records and public slugs; only enrich name-only identities.
for(const e of [...ENRICHED_EXERCISES,...ADDITIONAL_ENRICHED_EXERCISES]){
 const row=records.get(exerciseIdentityKey(e.name))||(e.name==="Reverse hack squat"?ensure(e.name):undefined);if(!row||row.details)continue;
 const slug=oldSlugs.has(e.slug)&&oldSlugs.get(e.slug)!==row.id?"gym-log-"+e.slug:e.slug;
 row.details={...e,slug,name:row.name};row.slug=slug;row.primaryMuscles=[...e.primaryMuscles];row.equipment=[...e.equipment];oldSlugs.set(slug,row.id);
}
for(const [name,...other] of EXERCISE_ALIAS_GROUPS){const row=ensure(name);for(const a of other)if(a!==name&&!row.aliases.includes(a))row.aliases.push(a);}
// Explicitly verified setup requirements: keep the exercise identity and URL intact.
const setupRequirements:Record<string,string[]>={
 "Barbell bench press":["Barbell","Bench","Rack"],
 "Incline barbell bench press":["Barbell","Incline bench","Rack"],
 "Close-grip bench press":["Barbell","Bench","Rack"],
 "Pause bench press":["Barbell","Bench","Rack"],
 "Chest-supported dumbbell row":["Dumbbells","Incline bench"],
 "Band Pull Through":["Resistance bands","Band anchor"],
 "Banded face pull":["Resistance bands","Band anchor"],
 "Pallof press":["Cable machine or resistance bands + band anchor"],
 "Band Row":["Resistance bands","Band anchor"],
 "Band Lat Pulldown":["Resistance bands","Band anchor"],
 "Band Chest Press":["Resistance bands","Band anchor"],
 "Band Triceps Pressdown":["Resistance bands","Band anchor"],
 "Band External Rotation":["Resistance bands","Band anchor"],
 "External rotation (band)":["Resistance bands","Band anchor"],
 "Band Internal Rotation":["Resistance bands","Band anchor"],
 "Internal rotation (band)":["Resistance bands","Band anchor"],
 "Dead bug (banded)":["Resistance bands","Mat","Band anchor"],
 "Glute kickback (band)":["Resistance bands","Band anchor"],
 "Tibialis raise (band)":["Resistance bands","Band anchor"],
 "Prone T Raise":["Bodyweight"],
 "Prone W Raise":["Bodyweight"]
};
for(const [name,equipment] of Object.entries(setupRequirements)){
 const row=records.get(exerciseIdentityKey(name));if(!row?.details)continue;
 row.equipment=[...equipment];row.details={...row.details,equipment:[...equipment]};
}
const reverseNordic=records.get(exerciseIdentityKey("Reverse Nordic Curl"));if(reverseNordic?.details)reverseNordic.details={...reverseNordic.details,movementPattern:"Knee Extension"};
export const MASTER_EXERCISES=Array.from(records.values()).sort((a,b)=>a.name.localeCompare(b.name));
export const MASTER_EXERCISE_NAMES=MASTER_EXERCISES.map(e=>e.name);
export const LEGACY_EXERCISE_SLUGS=Array.from(oldSlugs.keys());
export function getMasterExercise(name:string){return records.get(exerciseIdentityKey(name));}
export function getMasterExerciseBySlug(slug:string){const id=oldSlugs.get(slug);return id?records.get(id):undefined;}
export function exerciseMatches(name:string,query:string){const q=key(query);if(!q)return true;const row=getMasterExercise(name);return [name,row?.name||"",...(row?.aliases||[])].some(n=>key(n).includes(q));}
export function canonicalProgramLine(line:string){const i=line.search(/\s+(?:—|–|·|:)\s+/);if(i<0)return canonicalExercise(line);const name=line.slice(0,i);return canonicalExercise(name)+line.slice(i);}
