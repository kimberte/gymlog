import {MASTER_EXERCISES} from "./exerciseRegistry";
// Each array entry is a required item; explicit "or" within an entry is an alternative.
// Unknown equipment is not silently treated as bodyweight, nor does a generic bench imply incline.
const aliases:Record<string,string>={"dumbbell":"dumbbells","db":"dumbbells","kettlebell":"kettlebells","resistance band":"resistance bands","band":"resistance bands","bands":"resistance bands","mini band":"mini bands","mini-band":"mini bands","pullup bar":"pull-up bar","pull up bar":"pull-up bar","yoga mat":"mat","exercise mat":"mat","flat bench":"bench","weight bench":"bench","squat rack":"rack","power rack":"rack","cable":"cable machine","cables":"cable machine","stationary bicycle":"stationary bike","exercise bike":"stationary bike","floor":"bodyweight","body weight":"bodyweight","none":"bodyweight","no equipment":"bodyweight","ez-bar":"ez bar","weight plates":"weight plate","plates":"weight plate"};
const normal=(s:string)=>s.trim().toLowerCase().replace(/\s+/g," ");
export const equipmentKey=(s:string)=>aliases[normal(s)]||normal(s);
// Alternative setups may themselves require several items, separated by +.
const alternatives=(s:string)=>s.split(/\s+or\s+/i).map(branch=>branch.split(/\s*\+\s*/).map(equipmentKey).filter(Boolean)).filter(branch=>branch.length>0);
const common=["barbell","weight plate","rack","bench","adjustable bench","incline bench","decline bench","dumbbells","kettlebells","cable machine","pull-up bar","resistance bands","mini bands","band anchor","leg press machine","hack squat machine","leg curl machine","leg extension machine","smith machine","mat","treadmill","stationary bike","rowing machine","box","ab wheel"];
const catalog=MASTER_EXERCISES.flatMap(e=>e.equipment.flatMap(item=>alternatives(item).flat()));
export const exactEquipmentOptions=[...common,...[...new Set(catalog)].filter(x=>x!=="bodyweight"&&!common.includes(x)).sort((a,b)=>a.localeCompare(b))];
const valid=new Set(exactEquipmentOptions);
export function parseExactEquipment(value:unknown):string[]{
 if(!Array.isArray(value)||value.length>25||value.some(x=>typeof x!=="string"||!valid.has(equipmentKey(x))))throw Error("Review your available equipment.");
 return [...new Set(value.map(equipmentKey))];
}
export function exactEquipmentCompatible(required:readonly string[],selected:readonly string[]){
 const have=new Set(["bodyweight",...selected.map(equipmentKey)]);
 if(have.has("adjustable bench")){have.add("bench");have.add("incline bench");}
 // An incline bench need not adjust to flat. A decline bench is a separate capability.
 if(have.has("barbell"))have.add("weight plate"); // a selectable barbell setup includes plates
 if(have.has("rack")){have.add("squat rack");have.add("power rack");}
 return required.length>0&&required.every(item=>alternatives(item).some(branch=>branch.every(x=>have.has(x))));
}
