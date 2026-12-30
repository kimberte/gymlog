import {notFound} from "next/navigation";
import {challengeMode} from "../lib/challenge/access";
import OwnerDashboard from "./OwnerDashboard";
import {ownerEnvironment} from "../lib/ownerSession";
export const dynamic="force-dynamic";
export const metadata={title:"Gym Log owner dashboard",robots:{index:false,follow:false}};
export default function Page(){const environment=ownerEnvironment();if(!environment)notFound();return <OwnerDashboard production={environment==="production"} challengeEnabled={!!challengeMode()}/>;}
