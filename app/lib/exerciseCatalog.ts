import {MASTER_EXERCISES,getMasterExerciseBySlug,getMasterExercise,LEGACY_EXERCISE_SLUGS} from "./exerciseRegistry";
import type {Exercise} from "./exerciseDatabase";
export {LEGACY_EXERCISE_SLUGS};
/** Only real, authored instructions are published. Picker-only identities remain available to both editors. */
export const EXERCISE_CATALOG:Exercise[]=MASTER_EXERCISES.flatMap(row=>row.details?[{...row.details,name:row.name,alternatives:[...row.details.alternatives]}]:[]);
const bySlug=new Map(EXERCISE_CATALOG.map(e=>[e.slug,e]));
function resolveAlternative(value:string){return getMasterExerciseBySlug(value)?.slug||getMasterExercise(value)?.slug;}
for(const e of EXERCISE_CATALOG){
 const explicit=Array.from(new Set(e.alternatives.map(resolveAlternative).filter((s):s is string=>!!s&&s!==e.slug&&bySlug.has(s))));
 const extra=EXERCISE_CATALOG.filter(x=>x.slug!==e.slug&&!explicit.includes(x.slug)).map(x=>({slug:x.slug,score:(x.movementPattern===e.movementPattern?4:0)+(x.category===e.category?2:0)+(x.exerciseType===e.exerciseType?1:0)+x.primaryMuscles.filter(m=>e.primaryMuscles.includes(m)).length*2})).sort((a,b)=>b.score-a.score).map(x=>x.slug);
 e.alternatives=[...explicit,...extra].slice(0,3);
}
export const EXERCISE_CATEGORIES=["All",...Array.from(new Set(EXERCISE_CATALOG.map(x=>x.category))).sort()];
export const EXERCISE_EQUIPMENT=["All",...Array.from(new Set(MASTER_EXERCISES.flatMap(x=>x.equipment))).sort()];
export function getCatalogExercise(slug:string){return bySlug.get(getMasterExerciseBySlug(slug)?.slug||slug);}
