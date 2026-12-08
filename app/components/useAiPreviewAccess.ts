"use client";
import {useEffect,useState} from "react";
import {aiFetch} from "./AiBuilder";
import type {AiMode} from "../lib/aiBuilder";
/** Fail closed outside the authorized private preview. Server-side session checks remain authoritative. */
export default function useAiPreviewAccess(mode:AiMode,userId:string|null|undefined){
 const [allowed,setAllowed]=useState(false);
 useEffect(()=>{let active=true;setAllowed(false);if(!userId||!window.location.hostname.endsWith(".vercel.app"))return;aiFetch("/api/ai-builder?mode="+mode).then(r=>{if(active)setAllowed(r.admin===true);}).catch(()=>{});return()=>{active=false;};},[mode,userId]);
 return allowed;
}

/** This feature is advertised only in the private preview build until release. */
export function useAiOfferVisibility(){const [visible,setVisible]=useState(false);useEffect(()=>{setVisible(window.location.hostname.endsWith(".vercel.app"))},[]);return visible;}
