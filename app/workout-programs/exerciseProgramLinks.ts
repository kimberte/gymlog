import { PROGRAMS, type Program } from "../lib/programs";
import { getMasterExercise } from "../lib/exerciseRegistry";
import { getProgramWorkouts } from "./programWorkouts";
let index: Map<string,Program[]>|undefined;
function buildIndex(){
 const next=new Map<string,Program[]>();
 for(const program of PROGRAMS){
  const slugs=new Set<string>();
  for(const workout of getProgramWorkouts(program)){
   for(const line of workout.exercises){
    const separator=line.search(/\s+(?:—|–|·|:)\s+/);
    const record=getMasterExercise(separator<0?line:line.slice(0,separator));
    if(record?.details&&record.slug)slugs.add(record.slug);
   }
  }
  for(const slug of slugs){const list=next.get(slug)||[];list.push(program);next.set(slug,list);}
 }
 return next;
}
export function programsUsingExercise(slug:string){index??=buildIndex();return index.get(slug)||[];}
