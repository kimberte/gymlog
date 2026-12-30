// Experience provides the normal defaults. A saved key is an explicit override, not a medical assessment.
export const CAPABILITY_QUESTIONS = [
 {key:'pushup',label:'Push-ups',hint:'Which version can you comfortably do?',options:[['wall','Wall'],['incline','Incline (on a stable counter)'],['knee','From knees'],['full','Full push-ups'],['avoid','Avoid push-ups']]},
 {key:'squat',label:'Squats',hint:'Choose your comfortable range.',options:[['chair','Chair sit-to-stand'],['full','Bodyweight squat'],['avoid','Avoid squats']]},
 {key:'lunge',label:'Lunges',hint:'Can you step back comfortably?',options:[['supported','Supported step-back'],['full','Reverse lunges'],['avoid','Avoid lunges']]},
 {key:'plank',label:'Planks',hint:'Which version feels manageable?',options:[['wall','Standing wall plank'],['knee','Knee plank'],['full','Full forearm plank'],['avoid','Avoid planks']]},
 {key:'pullup',label:'Pull-ups',hint:'Only asked if a pull-up bar is selected.',options:[['assisted','Band-assisted'],['full','Unassisted pull-ups'],['avoid','Avoid pull-ups']]},
 {key:'impact',label:'Jumping',hint:'Choose whether to include impact.',options:[['low','Low-impact steps only'],['yes','Comfortable jumping']]},
 {key:'floor',label:'Floor movements',hint:'Are you comfortable getting down onto and up from the floor?',options:[['yes','Comfortable on the floor'],['no','Prefer staying off the floor']]},
 {key:'balance',label:'Single-leg balance',hint:'A stable support is always allowed.',options:[['supported','With support'],['yes','Comfortable'],['avoid','Avoid balance drills']]},
] as const;
export type CapabilityKey=typeof CAPABILITY_QUESTIONS[number]['key'];
export type Capabilities=Record<CapabilityKey,string>;
export type CapabilityOverrides=Partial<Capabilities>;
export const GENERAL_CAPABILITIES:Capabilities={pushup:'full',squat:'full',lunge:'full',plank:'full',pullup:'full',impact:'yes',floor:'yes',balance:'yes'};
export function validCapabilities(value:unknown):value is Partial<Capabilities>{
 if(!value||typeof value!=='object'||Array.isArray(value))return false;
 return Object.entries(value).every(([key,v])=>{const q=CAPABILITY_QUESTIONS.find(q=>q.key===key);return !!q&&(v==='unsure'||q.options.some(([option])=>option===v));});
}
export function normalizeCapabilities(value:unknown):CapabilityOverrides{
 return validCapabilities(value)?{...value}:{};
}
export function capabilityDefaults(level:'beginner'|'intermediate'|'advanced'|'expert'):Capabilities{
 if(level==='beginner')return {...GENERAL_CAPABILITIES,pushup:'wall',squat:'chair',lunge:'supported',plank:'wall',pullup:'assisted',impact:'low',balance:'supported'};
 if(level==='intermediate')return {...GENERAL_CAPABILITIES,pushup:'knee',lunge:'supported',plank:'knee',pullup:'assisted',impact:'low',balance:'supported'};
 return {...GENERAL_CAPABILITIES};
}
export function effectiveCapabilities(level:'beginner'|'intermediate'|'advanced'|'expert',overrides?:CapabilityOverrides):Capabilities{
 return {...capabilityDefaults(level),...normalizeCapabilities(overrides)};
}
