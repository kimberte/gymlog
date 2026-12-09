import type {AiInput,AiMode,AiProgram} from "./aiBuilder";
export const supportDraftKey="gl-ai-support-draft-v1";
export const supportUuid=(v:unknown):v is string=>typeof v==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
export type SupportDraft={userId:string;createdAt:number;mode:AiMode;requestId:string|null;diagnosticText:string};
export function describeAttempt(mode:AiMode,input:AiInput,requestId:string|null,time:string,error:string,program:AiProgram|null,remaining:number|null,code?:string){
 const text=JSON.stringify({mode,requestId,time,result:error||"Program generated",validationCode:code||undefined,remainingCredits:remaining,settings:input,generatedProgram:program?{name:program.name,weeks:program.weeks,firstWeek:program.sessions.filter(s=>s.offset<7).map(s=>({title:s.title,offset:s.offset,exercises:s.exercises})),review:program.review}:undefined},null,2);
 return text.slice(0,5500);
}
