import {notFound} from 'next/navigation';
import {challengeMode} from '../lib/challenge/access';
import DailyChallenge from './DailyChallenge';
import './challenge.css';
export const dynamic='force-dynamic';
export function generateMetadata(){return {title:'Daily Fitness Challenge',description:'Five bite-sized fitness activities, a new surprise every day. Free, personalized and designed for anywhere.',alternates:{canonical:'/challenge'},robots:{index:challengeMode()==='live',follow:challengeMode()==='live'}};}
export default async function Page({searchParams}:{searchParams:Promise<{demo?:string}>}){const mode=challengeMode();if(!mode)notFound();const {demo}=await searchParams;return <DailyChallenge demo={mode==='preview'&&demo==='1'} preview={mode==='preview'}/>;}
