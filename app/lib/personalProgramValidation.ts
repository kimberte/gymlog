import type {AiProgram} from "./aiBuilder";
import {validatePrescriptionLines} from "./structuredCoaching";
export function cleanPersonalProgram(p:AiProgram):AiProgram{
 if(!p||typeof p.name!=="string"||!p.name.trim()||p.name.trim().length>100||!Number.isInteger(p.weeks)||p.weeks<1||p.weeks>12||!Array.isArray(p.sessions)||p.sessions.length<1||p.sessions.length>84)throw Error("Invalid saved program.");
 const seen=new Set<number>();const sessions=p.sessions.map(s=>{
 if(!s||!Number.isInteger(s.offset)||s.offset<0||s.offset>=p.weeks*7||seen.has(s.offset)||typeof s.title!=="string"||!s.title.trim()||s.title.length>100||!Array.isArray(s.exercises)||!s.exercises.length||s.exercises.length>10||s.exercises.some(x=>typeof x!=="string")||!validatePrescriptionLines(s.exercises))throw Error("Invalid workout in saved program.");
 seen.add(s.offset);return {offset:s.offset,title:s.title.trim(),exercises:[...s.exercises]};
 });
 if(new TextEncoder().encode(JSON.stringify(sessions)).length>60000)throw Error("Program exceeds storage limit.");
 return {name:p.name.trim(),weeks:p.weeks,sessions};
}
