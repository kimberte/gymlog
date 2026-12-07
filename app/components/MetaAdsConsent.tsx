"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { metaConsent, setMetaConsent, prepareMetaPixel, suspendMetaPixel } from "../lib/metaPixel";

export default function MetaAdsConsent({ preferencesOnly = false }: { preferencesOnly?: boolean }) {
  const pathname = usePathname();
  const [choice, setChoice] = useState<"allow" | "deny" | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const refresh = () => { setChoice(metaConsent()); setReady(true); };
    refresh();
    window.addEventListener("storage", refresh);
    return () => window.removeEventListener("storage", refresh);
  }, []);
  useEffect(() => {
    if (!ready || preferencesOnly || choice !== "allow") return;
    prepareMetaPixel(pathname === "/" || pathname === "/trainers");
    return () => suspendMetaPixel();
  }, [choice, ready, pathname, preferencesOnly]);
  function choose(allow: boolean) {
    if (setMetaConsent(allow)) setChoice(allow ? "allow" : "deny");
    else setChoice("deny");
  }
  if (!ready || (!preferencesOnly && choice !== null)) return null;
  const buttons = <div style={{display:"flex",flexWrap:"wrap",gap:8}}>
    <button type="button" onClick={() => choose(false)} style={{padding:"8px 14px",border:"1px solid #888",borderRadius:8,background:"transparent",color:"inherit"}}>Decline</button>
    <button type="button" onClick={() => choose(true)} style={{padding:"8px 14px",border:0,borderRadius:8,background:"#ff6a00",color:"#fff",fontWeight:600}}>Allow advertising measurement</button>
  </div>;
  if (preferencesOnly) return <div><p>Meta advertising measurement: {choice === "allow" ? "Allowed" : choice === "deny" ? "Declined" : "Not selected"}.</p>{buttons}</div>;
  return <aside aria-label="Optional advertising measurement" style={{position:"fixed",bottom:16,left:16,right:16,maxWidth:460,zIndex:1000,padding:14,borderRadius:12,border:"1px solid #ddd",background:"#fff",color:"#222",boxShadow:"0 4px 20px #0002",fontSize:13}}>
    <strong>Optional advertising measurement</strong><p style={{margin:"6px 0 10px"}}>Allow Meta to measure visits and account registrations from our ads. You can decline and use Gym Log normally. Change your choice in our <Link href="/privacy#advertising-preferences">Privacy Policy</Link>.</p>{buttons}
  </aside>;
}
