export const LEVELS = ['beginner', 'intermediate', 'advanced', 'expert'] as const;
export type Level = typeof LEVELS[number];
export const EQUIPMENT = ['bands','dumbbells','pullup_bar'] as const;
export type Equipment = typeof EQUIPMENT[number];
export const LIMITS = ['floor','jumping','knees','wrists','overhead','standing'] as const;
export type Limit = typeof LIMITS[number];
export type Preference = {level:Level;equipment:Equipment[];limits:Limit[];excluded:string[]};
export type Activity = {id:string;family:string;name:string;target:string;seconds:number;equipment:Equipment[];limits:Limit[]};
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
 family('calf','lower','Calf raises',['Seated calf raise','Standing calf raise','Slow calf raise','Single-leg calf raise with support'],['10 reps','12 reps','15 reps','8 per side'],['standing'],[],[]),
 family('glute','lower','Glute bridges',same('Glute bridge'),['8 reps','10 reps','12 reps','15 reps'],['floor']),
 family('stepback','lower','Reverse lunges',['Supported reverse step','Supported reverse lunge','Reverse lunge','Controlled reverse lunge'],['5 per side','6 per side','8 per side','10 per side'],['knees','standing']),
 family('hinge','lower','Hip hinge',same('Bodyweight hip hinge'),['8 reps','10 reps','12 reps','15 reps'],['standing']),
 family('side-leg','lower','Side leg raises',same('Supported standing side leg raise'),['5 per side','8 per side','10 per side','12 per side'],['standing']),
 family('seated-leg','lower','Seated leg extensions',same('Seated leg extension'),['6 per side','8 per side','10 per side','12 per side'],['knees']),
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
// Equipment/impact tags apply to the actual variant, not the family. Optional kit is never essential.
function change(id:string,level:Level,patch:Partial<Activity>){Object.assign(CATALOG.find(f=>f.id===id)!.options[level][0],patch);}
change('pushup','intermediate',{name:'Knee push-up',limits:['wrists','floor','knees']});
CATALOG.find(f=>f.id==='pushup')!.options.intermediate.push({id:'pushup-intermediate-incline',family:'pushup',name:'Incline push-up (stable wall or counter)',target:'10 reps',seconds:45,equipment:[],limits:['wrists','standing']});
change('jacks','intermediate',{limits:['standing','knees','overhead']});
change('burpee','intermediate',{limits:['wrists','knees','standing']});
change('pullup','advanced',{equipment:['pullup_bar']});change('pullup','expert',{equipment:['pullup_bar']});
export const DEFAULT: Preference = {level:'beginner',equipment:[],limits:[],excluded:[]};
export function eligible(activity:Activity,p:Preference){return !p.excluded.includes(activity.family)&&activity.equipment.every(e=>p.equipment.includes(e))&&!activity.limits.some(l=>p.limits.includes(l));}
export function compatible(familyId:string,p:Preference){return CATALOG.find(f=>f.id===familyId)?.options[p.level].find(x=>eligible(x,p));}
export function alternatives(p:Preference,used:string[],category?:Family['category']){return CATALOG.filter(f=>!used.includes(f.id)).sort((a,b)=>Number(b.category===category)-Number(a.category===category)).flatMap(f=>{const a=compatible(f.id,p);return a?[a]:[]});}
export function tailor(families:string[],p:Preference):Activity[]{const chosen:Activity[]=[];for(const id of families){const a=compatible(id,p);const used=chosen.map(x=>x.family);const next=a&&!used.includes(id)?a:alternatives(p,[...used,...families.filter(x=>x!==id)],CATALOG.find(f=>f.id===id)?.category)[0]??alternatives(p,used)[0];if(next)chosen.push(next);}return chosen;}
export function validPreference(x:unknown): x is Preference {if(!x||typeof x!=='object')return false;const p=x as Preference;return LEVELS.includes(p.level)&&Array.isArray(p.equipment)&&p.equipment.every(e=>EQUIPMENT.includes(e))&&Array.isArray(p.limits)&&p.limits.every(l=>LIMITS.includes(l))&&Array.isArray(p.excluded)&&p.excluded.length<=CATALOG.length&&p.excluded.every(e=>CATALOG.some(f=>f.id===e))&&alternatives(p,[]).length>=5;}
export function validFamilies(ids:unknown):ids is string[]{return Array.isArray(ids)&&ids.length===5&&new Set(ids).size===5&&ids.every(id=>CATALOG.some(f=>f.id===id));}
export function estimateMinutes(activities:Activity[]){return Math.ceil((activities.reduce((n,a)=>n+a.seconds,0)+activities.length*20)/60);}
