"use client";
import {supabase} from "./supabaseClient";
import {trialWindow} from "./individualTrial";
import {compressImageToWebp} from "./imageCompress";
export const JOURNAL={image:{bucket:"fitness-journal-photos",limit:500,max:2000000},video:{bucket:"fitness-journal-videos",limit:20,max:50000000}} as const;
export type JournalKind=keyof typeof JOURNAL;
export type JournalCategory="progress"|"physique"|"training";
export type JournalFile={id:string;name:string;path:string;kind:JournalKind;category:JournalCategory;date:string;bytes:number};
export const CATEGORY_LABELS={progress:"Progress",physique:"Physique & selfies",training:"Training"} as const;
export function journalToday(){const d=new Date();return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");}
export async function journalAccess(){
 const {data:{user},error}=await supabase.auth.getUser();if(error||!user?.email_confirmed_at)throw Error("Please sign in to your confirmed Gym Log account.");
 const {data:sub,error:subError}=await supabase.from("subscriptions").select("status,current_period_end,trial_end").eq("user_id",user.id).maybeSingle();if(subError)throw subError;
 const now=Date.now();
 const window=await supabase.rpc("gl_individual_trial_window");
 const trial=!window.error&&Boolean(trialWindow(typeof window.data==="string"?window.data:null,now)?.active);
 const paid=(sub?.status==="active"&&(!sub.current_period_end||Date.parse(sub.current_period_end)>now))||(sub?.status==="trialing"&&Date.parse(sub.trial_end||"")>now);
 if(paid||trial)return {uid:user.id,allowed:true,trial:trial&&!paid};
 // The server verifies the invoice and installs a short-lived storage-policy proof.
 try{
 const {data}=await supabase.auth.getSession(),session=data.session;
 if(session?.user.id===user.id&&session.access_token){
 const result=await fetch("/api/ai-billing/entitlement",{method:"POST",headers:{Authorization:"Bearer "+session.access_token},cache:"no-store",signal:AbortSignal.timeout(30000)});
 if(result.ok&&(await result.json()).isProPlus===true)return {uid:user.id,allowed:true,trial:false};
 }
 }catch{/* Existing media remains readable even when billing verification is unavailable. */}
 return {uid:user.id,allowed:false,trial:false};
}
export async function listJournal(uid:string):Promise<JournalFile[]>{
 const lists=await Promise.all((Object.keys(JOURNAL) as JournalKind[]).map(async kind=>{
  const {data,error}=await supabase.storage.from(JOURNAL[kind].bucket).list(uid,{limit:1000,sortBy:{column:"name",order:"desc"}});if(error)throw error;
  return (data||[]).flatMap(f=>{const m=f.name.match(/^(\d{4}-\d{2}-\d{2})_(progress|physique|training)_([0-9a-f-]{36})\.(webp|mp4|mov)$/);if(!m||!f.id)return [];return [{id:kind+":"+f.name,name:f.name,path:uid+"/"+f.name,kind,date:m[1],category:m[2] as JournalCategory,bytes:Number(f.metadata?.size)||0}];});
 }));
 return lists.flat().sort((a,b)=>b.date.localeCompare(a.date)||b.name.localeCompare(a.name));
}
export function readJournalVideo(file:File){return new Promise<number>((resolve,reject)=>{const video=document.createElement("video"),url=URL.createObjectURL(file);let done=false;const finish=(err?:Error)=>{if(done)return;done=true;clearTimeout(timer);const duration=video.duration;video.removeAttribute("src");video.load();URL.revokeObjectURL(url);if(err)reject(err);else resolve(duration);};const timer=window.setTimeout(()=>finish(Error("Could not read video. Try an MP4 clip.")),12000);video.preload="metadata";video.onloadedmetadata=()=>finish();video.onerror=()=>finish(Error("Could not read video. Try an MP4 clip."));video.src=url;});}
export async function addJournalFile(uid:string,file:File,date:string,category:JournalCategory){
 const isPhoto=file.type.startsWith("image/"),kind:JournalKind=isPhoto?"image":"video";
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!["progress","physique","training"].includes(category))throw Error("Choose a valid date and category.");
 let blob:Blob=file,ext="webp",contentType="image/webp";
 if(isPhoto){
  if(file.size>20_000_000)throw Error("Choose a photo smaller than 20 MB before compression.");
  for(const quality of [.86,.76,.66,.55]){blob=await compressImageToWebp(file,{maxLongEdge:2400,quality});if(blob.size<=JOURNAL.image.max)break;}
  if(blob.size>JOURNAL.image.max)throw Error("Photo is too large after compression. Try a smaller image.");
 }else{
  if(!["video/mp4","video/quicktime"].includes(file.type))throw Error("Videos must be MP4 or MOV.");
  if(file.size>JOURNAL.video.max)throw Error("Video exceeds the 50 MB limit.");
  const duration=await readJournalVideo(file);if(!Number.isFinite(duration)||duration<=0||duration>60.5)throw Error("Choose a video of 60 seconds or less.");
  ext=file.type==="video/quicktime"?"mov":"mp4";contentType=file.type;
 }
 const access=await journalAccess();if(access.uid!==uid||!access.allowed)throw Error("An active Pro or Pro+ membership is required to add journal media.");
 const path=uid+"/"+date+"_"+category+"_"+crypto.randomUUID()+"."+ext;
 const {error}=await supabase.storage.from(JOURNAL[kind].bucket).upload(path,blob,{upsert:false,contentType,cacheControl:"300"});if(error)throw error;
 return kind;
}
export async function journalUrl(f:JournalFile,download=false){
 const {data,error}=await supabase.storage.from(JOURNAL[f.kind].bucket).createSignedUrl(f.path,600,download?{download:f.name}:undefined);if(error||!data?.signedUrl)throw error||Error("Could not open media.");return data.signedUrl;
}
export async function deleteJournal(f:JournalFile){const {error}=await supabase.storage.from(JOURNAL[f.kind].bucket).remove([f.path]);if(error)throw error;}
