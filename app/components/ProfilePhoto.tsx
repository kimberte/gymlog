"use client";
import {useAppLanguage} from "../lib/interfaceLanguage";
import {useEffect,useRef,useState} from "react";
import {supabase} from "../lib/supabaseClient";
import "./profile-photo.css";
const EVENT="gym-log:profile-photo-changed";
const validPhoto=(v:unknown):v is string=>typeof v==="string"&&v.length<=85000&&/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(v);
export function useProfilePhotos(ids:(string|null|undefined)[]){
 const key=[...new Set(ids.filter((id):id is string=>!!id))].sort().join(",");
 const [result,setResult]=useState<{key:string;photos:Record<string,string>}>({key:"",photos:{}});
 useEffect(()=>{let alive=true;let version=0;setResult({key,photos:{}});if(!key)return;
 const refresh=async()=>{const request=++version;try{const {data,error}=await supabase.from("user_profile_photos").select("user_id,image_data").in("user_id",key.split(","));if(alive&&request===version)setResult({key,photos:error?{}:Object.fromEntries((data||[]).filter(r=>validPhoto(r.image_data)).map(r=>[r.user_id,r.image_data]))});}catch{if(alive&&request===version)setResult({key,photos:{}})}};
 void refresh();const reset=()=>{setResult({key,photos:{}});void refresh()};const {data:{subscription}}=supabase.auth.onAuthStateChange((event)=>{if(event==="SIGNED_OUT"||event==="SIGNED_IN"){version++;setResult({key,photos:{}});if(event==="SIGNED_IN")queueMicrotask(()=>{if(alive)void refresh()})}});
 window.addEventListener(EVENT,reset);window.addEventListener("focus",reset);return()=>{alive=false;subscription.unsubscribe();window.removeEventListener(EVENT,reset);window.removeEventListener("focus",reset)};
 },[key]);return result.key===key?result.photos:{};
}
export function ProfileAvatar({photo,name="Profile",className="",size=36}:{photo?:string;name?:string;className?:string;size?:number}){
 return <span className={"profile-avatar "+className} style={{width:size,height:size}} aria-label={name+" profile picture"} role="img">{validPhoto(photo)?<img src={photo} alt="" draggable={false}/>:<svg viewBox="0 0 24 24" width="60%" height="60%" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><circle cx="12" cy="8" r="3.5"/><path d="M4.5 21v-1.5a7.5 7.5 0 0 1 15 0V21" strokeLinecap="round"/></svg>}</span>;
}
async function thumbnail(file:File){
 if(!["image/jpeg","image/png","image/webp"].includes(file.type)||file.size>10*1024*1024)throw Error("Choose a JPG, PNG or WebP image under 10 MB.");
 const url=URL.createObjectURL(file);try{
 const image=new Image();image.src=url;await image.decode();
 const side=Math.min(image.naturalWidth,image.naturalHeight);if(!side)throw Error("Unable to read image.");
 const canvas=document.createElement("canvas");canvas.width=192;canvas.height=192;const ctx=canvas.getContext("2d");if(!ctx)throw Error("Unable to resize image.");
 ctx.fillStyle="#fff";ctx.fillRect(0,0,192,192);ctx.drawImage(image,(image.naturalWidth-side)/2,(image.naturalHeight-side)/2,side,side,0,0,192,192);
 for(const quality of [.85,.7,.5,.3]){const data=canvas.toDataURL("image/jpeg",quality);if(validPhoto(data))return data;}
 throw Error("Unable to resize photo.");
 }finally{URL.revokeObjectURL(url);}
}
export default function ProfilePhotoSettings({userId}:{userId:string}){const {uiText}=useAppLanguage();
 const photos=useProfilePhotos([userId]);const photo=photos[userId];const [busy,setBusy]=useState(false),[message,setMessage]=useState(""),[pending,setPending]=useState<string|null>(null);const file=useRef<HTMLInputElement>(null);
 async function choose(f:File){setMessage("");setBusy(true);try{setPending(await thumbnail(f))}catch(e){setMessage(e instanceof Error?e.message:"Unable to read photo.")}finally{setBusy(false);if(file.current)file.current.value=""}}
 async function save(remove=false){setBusy(true);setMessage("");try{const {data,error}=await supabase.auth.getUser();if(error||data.user?.id!==userId)throw Error("Your session changed. Sign in again.");if(remove){const {error}=await supabase.from("user_profile_photos").delete().eq("user_id",userId);if(error)throw error;}else{if(!pending)return;const {error}=await supabase.from("user_profile_photos").upsert({user_id:userId,image_data:pending,updated_at:new Date().toISOString()},{onConflict:"user_id"});if(error)throw error;}setPending(null);window.dispatchEvent(new Event(EVENT));setMessage(remove?"Profile photo removed.":"Profile photo saved.");}catch{setMessage("Unable to save your profile photo. Please try again.")}finally{setBusy(false)}}
 return <section className="profile-photo-settings" aria-label={uiText("Profile picture")}><ProfileAvatar photo={pending||photo} size={72}/><div><strong>{uiText("Profile picture")}</strong><p>{uiText("Visible to you and your approved coaching connections. Free for all accounts.")}</p><div className="profile-photo-actions"><input hidden ref={file} type="file" accept="image/jpeg,image/png,image/webp" aria-label={uiText("Choose profile picture")} onChange={e=>{const f=e.target.files?.[0];if(f)void choose(f)}}/><button type="button" disabled={busy} onClick={()=>file.current?.click()}>{uiText(photo?"Change photo":"Add photo")}</button>{pending?<><button type="button" disabled={busy} onClick={()=>void save()}>{uiText("Save photo")}</button><button type="button" disabled={busy} onClick={()=>setPending(null)}>{uiText("Cancel")}</button></>:photo?<button type="button" disabled={busy} onClick={()=>void save(true)}>{uiText("Remove")}</button>:null}</div>{message&&<small role="status">{uiText(message||"")}</small>}</div></section>;
}
