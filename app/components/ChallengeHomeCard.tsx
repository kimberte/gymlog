"use client";
import Link from "next/link";
import AppNavIcon from "./AppNavIcon";
import {useAppLanguage} from "../lib/interfaceLanguage";
import "./ChallengeHomeCard.css";

export default function ChallengeHomeCard(){
 const {uiText}=useAppLanguage();
 if(process.env.NEXT_PUBLIC_GYMLOG_CHALLENGE_ENABLED!=="true")return null;
 return <section className="gl-home-challenge" aria-label={uiText("Daily Challenge")}>
  <Link href="/challenge" className="gl-home-challenge-link">
   <span className="gl-home-challenge-icon"><AppNavIcon view="programming"/></span>
   <span className="gl-home-challenge-copy"><span className="gl-home-challenge-title"><strong>{uiText("Daily Challenge")}</strong><span className="gl-home-challenge-beta" title="Beta — work in progress">Beta</span></span><small>{uiText("5 moves · 5–10 min · No gym required")}</small></span>
   <span className="gl-home-challenge-arrow" aria-hidden="true"/>
  </Link>
 </section>;
}
