import type {Metadata} from 'next';
import {notFound} from 'next/navigation';
import {challengeMode} from '../lib/challenge/access';
import {FIRST_CHALLENGE_DAY} from '../lib/challenge/launch';
import DailyChallenge from './DailyChallenge';
import './challenge.css';
export const dynamic='force-dynamic';
const title='Free Daily Fitness Challenge – 5–10 Min, No Gym';
const description='Join a free daily fitness challenge: five short bodyweight activities in 5–10 minutes, personalized for beginners to experts. Build streaks and earn badges.';
export function generateMetadata():Metadata {
 const live=challengeMode()==='live';
 return {title,description,alternates:{canonical:'/challenge'},robots:{index:live,follow:live},openGraph:{type:'website',siteName:'Gym Log',url:'/challenge',title,description},twitter:{card:'summary',title,description}};
}
export default async function Page({searchParams}:{searchParams:Promise<{demo?:string}>}){
 const mode=challengeMode();if(!mode)notFound();const {demo}=await searchParams;
 const now=new Date(),newYear=now>=new Date('2026-12-31T00:00:00Z')&&now<new Date('2027-02-01T00:00:00Z');
 const launchNotice=now<new Date(FIRST_CHALLENGE_DAY+'T17:00:00Z');
 return <DailyChallenge launchNotice={launchNotice} demo={mode==='preview'&&demo==='1'} preview={mode==='preview'} newYear={newYear}/>;
}
