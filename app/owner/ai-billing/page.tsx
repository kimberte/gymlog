import {notFound} from "next/navigation";
import Pilot from "./Pilot";
export const dynamic="force-dynamic";
export const metadata={title:"Private live billing test | Gym Log",robots:{index:false,follow:false}};
export default async function Page({searchParams}:{searchParams:Promise<{mode?:string}>}){if(process.env.VERCEL_ENV!=="production"||process.env.GYMLOG_AI_OWNER_BILLING_TEST!=="true")notFound();const p=await searchParams;const mode=p.mode==="individual"?"individual":"trainer";return <Pilot key={mode} mode={mode}/>;}
