// Only explicitly attached workout highlights are eligible. Journal buckets are never read.
export type HighlightKind="image"|"video";
export type SharedHighlight={kind:HighlightKind;path:string;etag:string;mime:string;size:number};
export const HIGHLIGHT_BUCKET="workout-media";
const MIME={"webp":"image/webp","mp4":"video/mp4","mov":"video/quicktime"} as const;
export function highlightPath(input:unknown,owner:string,date:string,entry:string):{kind:HighlightKind;path:string;mime:string}|null{
 if(!/^[0-9a-f-]{36}$/i.test(owner)||!/^\d{4}-\d{2}-\d{2}$/.test(date)||!/^[A-Za-z0-9_-]{1,180}$/.test(entry)||!input||typeof input!=="object")return null;
 const v=input as Record<string,unknown>;if(typeof v.path!=="string"||(v.kind!=="image"&&v.kind!=="video"))return null;
 const ext=v.path.split(".").pop();if(ext!=="webp"&&ext!=="mp4"&&ext!=="mov")return null;
 if(v.path!==owner+"/"+date+"/"+entry+"."+ext||v.kind!==(ext==="webp"?"image":"video"))return null;
 return {kind:v.kind,path:v.path,mime:MIME[ext]};
}
export function normalizeEtag(v:unknown){return typeof v==="string"?v.trim().replace(/^"|"$/g,""):"";}
export function verifiedHighlight(input:unknown,owner:string,date:string,entry:string,metadata:unknown):SharedHighlight|null{
 const expected=highlightPath(input,owner,date,entry);if(!expected||!metadata||typeof metadata!=="object")return null;
 const m=metadata as Record<string,unknown>,etag=normalizeEtag(m.eTag??m.etag),size=Number(m.size);
 if(!/^[A-Za-z0-9_-]{1,128}$/.test(etag)||m.mimetype!==expected.mime||!Number.isSafeInteger(size)||size<=0||size>(expected.kind==="image"?10:25)*1024*1024)return null;
 return {...expected,etag,size};
}
export function storedHighlight(input:unknown,owner:string,date:string,entry:string):SharedHighlight|null{
 if(!input||typeof input!=="object")return null;const v=input as Record<string,unknown>;
 return verifiedHighlight(v,owner,date,entry,{eTag:v.etag,mimetype:v.mime,size:v.size});
}
export function validMediaRange(value:string|null){return value===null||/^bytes=(?:\d{1,12}-\d{0,12}|-\d{1,12})$/.test(value);}
