"use client";
import {useEffect,useState} from "react";
import Link from "next/link";
import {aiFetch} from "../components/AiBuilder";
type Status={configured:boolean;active:boolean;paidAccess?:boolean;status:string;periodEnd?:string;cancelAtEnd?:boolean};
export default function SandboxCheckout({mode,returned}:{mode:"trainer"|"individual";returned?:string}){
 const [s,setS]=useState<Status|null>(null),[msg,setMsg]=useState(""),[busy,setBusy]=useState(false);
 useEffect(()=>{let active=true;setS(null);setMsg("");aiFetch("/api/ai-billing?mode="+mode).then(r=>{if(active)setS(r)}).catch(e=>{if(active)setMsg(e.message)});return()=>{active=false}},[mode,returned]);
 async function open(action:"checkout"|"portal"){setBusy(true);setMsg("");try{const r=await aiFetch("/api/ai-billing",{mode,action});if(typeof r.url!=="string"||!/^https:\/\/(checkout|billing)\.stripe\.com\//.test(r.url))throw Error("Invalid sandbox link.");window.location.assign(r.url);}catch(e){setMsg(e instanceof Error?e.message:"Unable to open checkout");}finally{setBusy(false)}}
 return <>{returned==="success"&&<p role="status">Checkout returned. Subscription status is verified directly with Stripe.</p>}{s?.configured?<><button type="button" className="ai-demo-button" disabled={busy} onClick={()=>open(s.active?"portal":"checkout")}>{busy?"Opening…":s.active?"Manage sandbox subscription":"Subscribe in Stripe sandbox →"}</button><p style={{fontSize:12}}>Status: {s.status}{s.periodEnd?" · period ends "+new Date(s.periodEnd).toLocaleDateString():""}{s.cancelAtEnd?" · cancels at period end":""}</p>{s.paidAccess&&<p role="status">Sandbox subscription active. No production entitlements have changed.</p>}</>:<><button type="button" className="ai-demo-button" disabled>Subscribe — sandbox setup pending</button><p style={{fontSize:12}}><Link href={"/account?mode=signin&next="+encodeURIComponent("/ai-upgrade?mode="+mode)}>Sign in with the owner account</Link> to test payments.</p></>}{msg&&<p role="status" style={{fontSize:12}}>{msg}</p>}</>;
}
