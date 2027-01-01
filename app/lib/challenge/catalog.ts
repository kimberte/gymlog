import {type Capabilities,type CapabilityOverrides,validCapabilities,normalizeCapabilities,GENERAL_CAPABILITIES,effectiveCapabilities} from './capabilities';
export const LEVELS = ['beginner', 'intermediate', 'advanced', 'expert'] as const;
export type Level = typeof LEVELS[number];
export const EQUIPMENT = ['bands','dumbbells','pullup_bar'] as const;
export type Equipment = typeof EQUIPMENT[number];
export const LIMITS = ['floor','jumping','knees','wrists','overhead','standing'] as const;
export type Limit = typeof LIMITS[number];
export type Preference = {level:Level;equipment:Equipment[];limits:Limit[];excluded:string[];capabilities?:CapabilityOverrides};
export type Activity = {id:string;family:string;name:string;target:string;seconds:number;equipment:Equipment[];limits:Limit[];ability?:{key:'pushup'|'squat'|'lunge'|'plank'|'pullup'|'impact';mode:string}};
// Keep previously assigned and completed challenge snapshots readable without rewriting history.
export function activityDisplayName(activity:Pick<Activity,'family'|'name'>):string{
 if(activity.family==='seated-leg'&&activity.name==='Seated leg extension')return 'Seated knee straightening (no weights)';
 if(activity.family==='calf'){
  if(activity.name==='Seated calf raise')return 'Seated heel raise (no weights)';
  if(activity.name==='Standing calf raise')return 'Bodyweight standing calf raise';
  if(activity.name==='Slow calf raise')return 'Slow bodyweight calf raise';
 }
 return activity.name;
}
type Family = {id:string;category:'upper'|'lower'|'core'|'cardio'|'mobility';name:string;options: Record<Level,Activity[]>};
type Pattern = [string,string,string,string];
function family(id:string,category:Family['category'],name:string,names:Pattern,targets:Pattern,limits:Limit[],equipment:Equipment[]=[],beginnerLimits?:Limit[]):Family {
 return {id,category,name,options:Object.fromEntries(LEVELS.map((level,i)=>[level,[{id:`${id}-${level}`,family:id,name:names[i],target:targets[i],seconds:[40,45,50,60][i],equipment,limits:i===0&&beginnerLimits?beginnerLimits:limits}]])) as Family['options']};
}
const same=(s:string):Pattern=>[s,s,s,s];
// Moderate, time-bounded prescriptions; variants are reviewed through the schedule manager.
export const CATALOG: Family[] = [
 family('pushup','upper','Push-ups',['Wall push-up','Incline push-up','Push-up','Slow push-up'],['8 reps','10 reps','12 reps','15 controlled reps'],['wrists','floor'],[],['wrists','standing']),
 family('wall-press','upper','Wall presses',same('Wall press'),['8 reps','12 reps','15 reps','20 reps'],['wrists','standing']),
 family('arm-sweep','upper','Arm sweeps',same('Seated arm sweep'),['20 sec','30 sec','40 sec','45 sec'],[]),
 family('scapular','upper','Shoulder blade squeezes',same('Seated shoulder blade squeeze'),['8 reps','10 reps','12 reps','15 reps'],[]),
 family('wall-slide','upper','Wall slides',same('Wall slide'),['6 reps','8 reps','10 reps','12 reps'],['overhead','standing']),
 family('pullup','upper','Pull-ups',['Band-assisted pull-up','Assisted pull-up','Pull-up','Controlled pull-up'],['3 reps','4 reps','5 reps','8 reps'],['overhead','wrists'],['pullup_bar','bands']),
 family('band-row','upper','Band rows',same('Seated resistance band row'),['8 reps','10 reps','12 reps','15 reps'],['wrists'],['bands']),
 family('curl','upper','Biceps curls',same('Seated dumbbell curl'),['8 reps','10 reps','12 reps','15 reps'],['wrists'],['dumbbells']),
 family('squat','lower','Squats',['Chair sit-to-stand','Bodyweight squat','Pause squat','Tempo squat'],['8 reps','10 reps','12 reps','15 reps'],['knees','standing']),
 family('calf','lower','Calf raises',['Seated heel raise (no weights)','Bodyweight standing calf raise','Slow bodyweight calf raise','Single-leg calf raise with support'],['10 reps','12 reps','15 reps','8 per side'],['standing'],[],[]),
 family('glute','lower','Glute bridges',same('Glute bridge'),['8 reps','10 reps','12 reps','15 reps'],['floor']),
 family('stepback','lower','Reverse lunges',['Supported reverse step','Supported reverse lunge','Reverse lunge','Controlled reverse lunge'],['5 per side','6 per side','8 per side','10 per side'],['knees','standing']),
 family('hinge','lower','Hip hinge',same('Bodyweight hip hinge'),['8 reps','10 reps','12 reps','15 reps'],['standing']),
 family('side-leg','lower','Side leg raises',same('Supported standing side leg raise'),['5 per side','8 per side','10 per side','12 per side'],['standing']),
 family('seated-leg','lower','Seated knee straightening',same('Seated knee straightening (no weights)'),['6 per side','8 per side','10 per side','12 per side'],['knees']),
 family('plank','core','Planks',['Wall forearm plank','Knee forearm plank','Forearm plank','Forearm plank'],['20 sec','25 sec','35 sec','45 sec'],['floor'],[],['standing']),
 family('deadbug','core','Dead bugs',same('Dead bug'),['4 per side','6 per side','8 per side','10 per side'],['floor']),
 family('bird-dog','core','Bird dogs',same('Bird dog'),['4 per side','6 per side','8 per side','10 per side'],['floor','wrists','knees']),
 family('seated-core','core','Seated core brace',same('Seated core brace with normal breathing'),['20 sec','25 sec','35 sec','45 sec'],[]),
 family('standing-core','core','Standing knee taps',same('Standing opposite hand to knee'),['5 per side','8 per side','10 per side','12 per side'],['standing','knees']),
 family('side-bend','core','Side bends',same('Seated side bend'),['5 per side','6 per side','8 per side','10 per side'],[]),
 family('balance','core','Balance',same('Supported single-leg balance'),['10 sec per side','15 sec per side','20 sec per side','25 sec per side'],['standing']),
 family('march','cardio','Marching',['Seated march','March in place','Brisk march in place','Brisk march with arm swing'],['30 sec','40 sec','45 sec','60 sec'],['standing','knees'],[],['knees']),
 family('step-touch','cardio','Step touches',same('Side step-touch'),['30 sec','40 sec','45 sec','60 sec'],['standing']),
 family('jacks','cardio','Jacks',['Seated arm-and-leg jack','Step jack','Jumping jack','Jumping jack'],['20 sec','30 sec','30 sec','40 sec'],['jumping','standing','knees','overhead'],[],['knees','overhead']),
 family('burpee','cardio','Burpees',['Wall step-back','Elevated step-back burpee (stable surface)','Step-back burpee (no jump)','Controlled burpee (no jump)'],['5 reps','6 reps','8 reps','10 reps'],['floor','wrists','knees','standing'],[],['standing','wrists']),
 family('shadow','cardio','Shadow boxing',same('Seated shadow boxing'),['30 sec','40 sec','45 sec','60 sec'],[]),
 family('walk','cardio','Walking',same('Comfortable walk'),['40 sec','45 sec','50 sec','60 sec'],['standing']),
 family('ankle','mobility','Ankle circles',same('Seated ankle circles'),['5 per side','8 per side','10 per side','12 per side'],[]),
 family('shoulder','mobility','Shoulder rolls',same('Seated shoulder rolls'),['8 reps','10 reps','12 reps','15 reps'],[]),
 family('chest','mobility','Chest opening',same('Gentle seated chest opener'),['20 sec','25 sec','30 sec','40 sec'],[]),
 family('rotation','mobility','Gentle rotations',same('Gentle seated trunk rotation'),['4 per side','6 per side','8 per side','10 per side'],[]),
 family('wrist','mobility','Wrist mobility',same('Gentle wrist circles'),['5 per side','8 per side','10 per side','12 per side'],['wrists']),
 family('breath','mobility','Breathing reset',same('Relaxed seated breathing'),['30 sec','40 sec','45 sec','60 sec'],[]),
 family('seated-heel','mobility','Heel-toe taps',same('Seated heel and toe taps'),['10 reps','12 reps','15 reps','20 reps'],[]),
];
// Each assessed movement has explicit options at each experience level.
// Capability selects the comfortable MOVE; experience controls the modest dose.
function change(id:string,level:Level,patch:Partial<Activity>){Object.assign(CATALOG.find(f=>f.id===id)!.options[level][0],patch);}
function assessFamily(id:string,key:NonNullable<Activity['ability']>['key'],variants:{mode:string;names:Pattern;targets:Pattern;limits:Limit[];equipment?:Equipment[]}[]){
 const f=CATALOG.find(f=>f.id===id)!;
 for(const [i,level] of LEVELS.entries())f.options[level]=variants.map(v=>({id:`${id}-${v.mode}-${level}`,family:id,name:v.names[i],target:v.targets[i],seconds:[40,45,50,60][i],equipment:v.equipment??[],limits:v.limits,ability:{key,mode:v.mode}}));
}
assessFamily('pushup','pushup',[
 {mode:'wall',names:same('Wall push-up'),targets:['8 reps','10 reps','12 reps','15 reps'],limits:['wrists','standing']},
 {mode:'incline',names:same('Incline push-up (stable counter)'),targets:['5 reps','8 reps','10 reps','12 reps'],limits:['wrists','standing']},
 {mode:'knee',names:same('Knee push-up'),targets:['5 reps','8 reps','10 reps','12 reps'],limits:['wrists','floor','knees']},
 {mode:'full',names:['Push-up','Push-up','Push-up','Slow push-up'],targets:['4 reps','8 reps','10 reps','12 controlled reps'],limits:['wrists','floor']},
]);
assessFamily('squat','squat',[
 {mode:'chair',names:same('Chair sit-to-stand'),targets:['6 reps','8 reps','10 reps','12 reps'],limits:['knees','standing']},
 {mode:'full',names:['Bodyweight squat','Bodyweight squat','Pause squat','Tempo squat'],targets:['6 reps','10 reps','12 reps','15 reps'],limits:['knees','standing']},
]);
assessFamily('stepback','lunge',[
 {mode:'supported',names:same('Supported reverse step'),targets:['4 per side','5 per side','6 per side','8 per side'],limits:['knees','standing']},
 {mode:'full',names:same('Reverse lunge'),targets:['4 per side','6 per side','8 per side','10 per side'],limits:['knees','standing']},
]);
assessFamily('plank','plank',[
 {mode:'wall',names:same('Wall forearm plank'),targets:['15 sec','20 sec','25 sec','30 sec'],limits:['standing']},
 {mode:'knee',names:same('Knee forearm plank'),targets:['15 sec','20 sec','25 sec','35 sec'],limits:['floor','knees']},
 {mode:'full',names:same('Forearm plank'),targets:['15 sec','25 sec','35 sec','45 sec'],limits:['floor']},
]);
assessFamily('pullup','pullup',[
 {mode:'assisted',names:same('Band-assisted pull-up'),targets:['2 reps','3 reps','4 reps','5 reps'],limits:['overhead','wrists'],equipment:['pullup_bar','bands']},
 {mode:'full',names:same('Pull-up'),targets:['1 rep','3 reps','5 reps','6 reps'],limits:['overhead','wrists'],equipment:['pullup_bar']},
]);
assessFamily('jacks','impact',[
 {mode:'seated',names:same('Seated arm-and-leg jack'),targets:['20 sec','30 sec','35 sec','40 sec'],limits:['knees','overhead']},
 {mode:'low',names:same('Step jack'),targets:['20 sec','30 sec','40 sec','45 sec'],limits:['standing','knees','overhead']},
 {mode:'yes',names:same('Jumping jack'),targets:['15 sec','25 sec','30 sec','40 sec'],limits:['jumping','standing','knees','overhead']},
]);
change('burpee','intermediate',{limits:['wrists','knees','standing']});
const fallbackModes:Record<NonNullable<Activity['ability']>['key'],Record<string,string[]>>={
 pushup:{unsure:['wall'],wall:['wall'],incline:['incline','wall'],knee:['knee','incline','wall'],full:['full','knee','incline','wall'],avoid:[]},
 squat:{unsure:['chair'],chair:['chair'],full:['full','chair'],avoid:[]},
 lunge:{unsure:['supported'],supported:['supported'],full:['full','supported'],avoid:[]},
 plank:{unsure:['wall'],wall:['wall'],knee:['knee','wall'],full:['full','knee','wall'],avoid:[]},
 pullup:{unsure:[],assisted:['assisted'],full:['full','assisted'],avoid:[]},
 impact:{unsure:['low','seated'],low:['low','seated'],yes:['yes','low','seated']},
};
// Missing overrides follow experience. Changing experience updates future defaults,
 // but never discards a user's deliberate movement restrictions.
function caps(p:Preference){return effectiveCapabilities(p.level,p.capabilities);}
export const DEFAULT: Preference = {level:'beginner',equipment:[],limits:[],excluded:[]};
function familyAllowed(a:Activity,c:Capabilities){
 if(c.floor!=='yes'&&a.limits.includes('floor'))return false;
 if(c.impact!=='yes'&&a.limits.includes('jumping'))return false;
 if(c.balance==='avoid'&&(a.family==='balance'||a.name.startsWith('Single-leg calf')))return false;
 if(c.pushup==='avoid'&&['wall-press','burpee'].includes(a.family))return false;
 if(c.plank==='avoid'&&a.family==='burpee')return false;
 if(c.squat==='avoid'&&a.family==='burpee')return false;
 if(a.family==='burpee'&&a.limits.includes('floor')&&(c.pushup!=='full'||c.plank!=='full'||c.squat!=='full'||c.lunge!=='full'))return false;
 if(a.family==='burpee'&&a.name.startsWith('Elevated')&&(['wall','unsure'].includes(c.pushup)||c.squat==='unsure'||c.lunge==='avoid'))return false;
 if(a.ability&&!fallbackModes[a.ability.key][c[a.ability.key]]?.includes(a.ability.mode))return false;
 return true;
}
function fitsRestrictions(activity:Activity,p:Preference,c:Capabilities){return !p.excluded.includes(activity.family)&&activity.equipment.every(e=>p.equipment.includes(e))&&!activity.limits.some(l=>p.limits.includes(l))&&familyAllowed(activity,c);}
export function eligible(activity:Activity,p:Preference){return fitsRestrictions(activity,p,caps(p));}
// A same-movement daily swap can deliberately go above or below the experience
// default. Explicit capability overrides, equipment and exclusions still apply.
export function eligibleReplacement(activity:Activity,p:Preference,current:Activity){return activity.family===current.family?fitsRestrictions(activity,p,{...GENERAL_CAPABILITIES,...normalizeCapabilities(p.capabilities)}):eligible(activity,p);}

export function compatible(familyId:string,p:Preference){
 const f=CATALOG.find(f=>f.id===familyId);if(!f)return undefined;
 const c=caps(p),i=LEVELS.indexOf(p.level);
 // First prefer an assessed variant at the selected experience dose; then step down.
 for(let j=i;j>=0;j--){
  const options=f.options[LEVELS[j]].filter(x=>eligible(x,p));
  if(!options.length)continue;
  if(options[0].ability){const key=options[0].ability.key,order=fallbackModes[key][c[key]]??[];return options.sort((a,b)=>order.indexOf(a.ability!.mode)-order.indexOf(b.ability!.mode))[0];}
  return options[0];
 }
 return undefined;
}
export function alternatives(p:Preference,used:string[],category?:Family['category']){return CATALOG.filter(f=>!used.includes(f.id)).sort((a,b)=>Number(b.category===category)-Number(a.category===category)).flatMap(f=>{const a=compatible(f.id,p);return a?[a]:[]});}
export function tailor(families:string[],p:Preference):Activity[]{const chosen:Activity[]=[];for(const id of families){const a=compatible(id,p);const used=chosen.map(x=>x.family);const next=a&&!used.includes(id)?a:alternatives(p,[...used,...families.filter(x=>x!==id)],CATALOG.find(f=>f.id===id)?.category)[0]??alternatives(p,used)[0];if(next)chosen.push(next);}return chosen;}
export function validPreference(x:unknown): x is Preference {if(!x||typeof x!=='object')return false;const p=x as Preference;return LEVELS.includes(p.level)&&Array.isArray(p.equipment)&&p.equipment.every(e=>EQUIPMENT.includes(e))&&Array.isArray(p.limits)&&p.limits.every(l=>LIMITS.includes(l))&&Array.isArray(p.excluded)&&p.excluded.length<=CATALOG.length&&p.excluded.every(e=>CATALOG.some(f=>f.id===e))&&(p.capabilities===undefined||validCapabilities(p.capabilities))&&alternatives(p,[]).length>=5;}
export function validFamilies(ids:unknown):ids is string[]{return Array.isArray(ids)&&ids.length===5&&new Set(ids).size===5&&ids.every(id=>CATALOG.some(f=>f.id===id));}
export function estimateMinutes(activities:Activity[]){return Math.ceil((activities.reduce((n,a)=>n+a.seconds,0)+activities.length*20)/60);}

// A compact list: change the movement or dose first, then substitute another
// compatible exercise. Each selection applies only to this unfinished slot.
function doseIndex(activity:Activity){const i=LEVELS.findIndex(level=>activity.id.endsWith('-'+level));return i<0?0:i;}
function difficulty(activity:Activity){
 const f=CATALOG.find(x=>x.id===activity.family),dose=doseIndex(activity);
 const mode=activity.ability?.mode,variant=mode&&f?f.options[LEVELS[dose]].findIndex(a=>a.ability?.mode===mode):0;
 return Math.max(0,variant)*LEVELS.length+dose;
}
export function adjustmentLabel(current:Activity,next:Activity){if(current.family!==next.family)return '';const delta=difficulty(next)-difficulty(current);return delta<0?'Easier':delta>0?'Harder':'Different variation';}
export function replacementOptions(p:Preference,tasks:Activity[],slot:number):Activity[]{
 const current=tasks[slot];if(!current)return [];
 const used=tasks.filter((_,i)=>i!==slot).map(a=>a.family);
 const f=CATALOG.find(x=>x.id===current.family);
 const sameFamily:Activity[]=[];
 if(f&&!used.includes(f.id)){
  const dose=doseIndex(current);
  const candidates=LEVELS.flatMap(level=>f.options[level]).filter(a=>a.id!==current.id&&eligibleReplacement(a,p,current));
  const unique=new Set([activityDisplayName(current)+'|'+current.target]);
  const add=(a:Activity)=>{const k=activityDisplayName(a)+'|'+a.target;if(!unique.has(k)&&sameFamily.length<6){sameFamily.push(a);unique.add(k);}};
  // Show simpler/harder forms at the current dose, plus one-step or lower/higher
  // prescriptions of the current form. No increase is automatic.
  for(const a of candidates.filter(a=>doseIndex(a)===dose))add(a);
  for(const a of candidates.filter(a=>a.ability?.mode===current.ability?.mode).sort((a,b)=>Math.abs(doseIndex(a)-dose)-Math.abs(doseIndex(b)-dose)))add(a);
  for(const a of candidates.sort((a,b)=>Math.abs(difficulty(a)-difficulty(current))-Math.abs(difficulty(b)-difficulty(current))))add(a);
  sameFamily.sort((a,b)=>difficulty(a)-difficulty(b));
 }
 const others=alternatives(p,[...used,current.family],f?.category).sort((a,b)=>{
  const category=(x:Activity)=>CATALOG.find(f=>f.id===x.family)?.category;
  return Number(category(b)===f?.category)-Number(category(a)===f?.category)||Number(a.equipment.length>0)-Number(b.equipment.length>0);
 });
 return [...sameFamily,...others].slice(0,8);
}
