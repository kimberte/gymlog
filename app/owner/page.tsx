import {notFound} from "next/navigation";
import OwnerDashboard from "./OwnerDashboard";
export const dynamic="force-dynamic";
export const metadata={title:"Gym Log owner dashboard",robots:{index:false,follow:false}};
export default function Page(){if(process.env.VERCEL_ENV!=="preview"||process.env.VERCEL_GIT_COMMIT_REF!=="preview/ai-builder-v1")notFound();return <OwnerDashboard/>;}
