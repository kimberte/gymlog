"use client";
import {useEffect} from "react";
import {usePathname} from "next/navigation";
import {trackEngagement} from "../lib/engagement";
export default function EngagementHeartbeat(){
 const path=usePathname();
 useEffect(()=>{
 if(!path||!(["/","/welcome","/progress","/settings","/tools","/community","/trainers/live"].includes(path)||path.startsWith("/progress/")||path.startsWith("/trainers/live/")||path.startsWith("/import-template/")))return;
 const record=()=>{if(document.visibilityState==="visible")void trackEngagement("active");};
 record();window.addEventListener("focus",record);document.addEventListener("visibilitychange",record);const timer=window.setInterval(record,300000);
 return()=>{window.removeEventListener("focus",record);document.removeEventListener("visibilitychange",record);window.clearInterval(timer)};
 },[path]);return null;
}
