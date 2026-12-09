"use client";
import {useEffect,useState} from "react";
import {aiFetch} from "./AiBuilder";
import {useAiRelease} from "../lib/aiReleaseClient";
import type {AiMode} from "../lib/aiBuilder";
export default function useAiPreviewAccess(mode:AiMode,userId:string|null|undefined){
 const release=useAiRelease(),[allowed,setAllowed]=useState(false);
 useEffect(()=>{let active=true;setAllowed(false);if(!userId||!release.builder)return;const endpoint=release.environment==="live"?"/api/ai-builder/live":"/api/ai-builder";
 aiFetch(endpoint+"?mode="+mode).then(r=>{if(active)setAllowed(release.environment==="live"?(r.paidEligible===true||r.admin===true):r.admin===true)}).catch(()=>{});return()=>{active=false};},[mode,userId,release.builder,release.environment]);
 return allowed;
}
export function useAiOfferVisibility(){const release=useAiRelease();return release.offer&&release.environment==="live";}
