"use client";
import {useEffect,useState} from "react";
export type AiRelease={environment:"sandbox"|"live"|"disabled";offer:boolean;builder:boolean};
const disabled:AiRelease={environment:"disabled",offer:false,builder:false};
export async function readAiRelease():Promise<AiRelease>{
 try{const r=await fetch("/api/ai-billing/availability",{cache:"no-store"});if(!r.ok)return disabled;const j=await r.json();
 if(!["sandbox","live"].includes(j.environment))return disabled;
 return {environment:j.environment,offer:j.offer===true,builder:j.builder===true};
 }catch{return disabled;}
}
export function useAiRelease(){
 const [release,setRelease]=useState<AiRelease>(disabled);
 useEffect(()=>{let active=true;readAiRelease().then(r=>{if(active)setRelease(r)});return()=>{active=false}},[]);
 return release;
}
