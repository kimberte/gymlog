"use client";
import {useEffect} from "react";
import {usePathname} from "next/navigation";
import {trackEngagement} from "../lib/engagement";
export default function EngagementHeartbeat(){
 const path=usePathname();
 useEffect(()=>{
 if(!path||!(["/","/welcome","/progress","/settings","/tools","/community","/trainers/live"].includes(path)||path.startsWith("/progress/")||path.startsWith("/trainers/live/")||path.startsWith("/import-template/")))return;
 const record=()=>{if(document.visibilityState==="visible")void trackEngagement("active");};
 record();window.addEventListener("focus",record);document.addEventListener("visibilitychange",record);document.addEventListener("pointerdown",record,{passive:true});document.addEventListener("keydown",record);
 return()=>{window.removeEventListener("focus",record);document.removeEventListener("visibilitychange",record);document.removeEventListener("pointerdown",record);document.removeEventListener("keydown",record)};
 },[path]);return null;
}
