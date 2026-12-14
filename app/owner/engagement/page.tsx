import {notFound} from "next/navigation";
import {engagementPreview} from "../../lib/engagementSession";
import {ownerEnvironment} from "../../lib/ownerSession";
import {EngagementStandalone} from "../EngagementPanel";
import "../owner.css";
export const dynamic="force-dynamic";
export const metadata={title:"Gym Log owner engagement",robots:{index:false,follow:false}};
export default function Page(){if(!engagementPreview()&&!ownerEnvironment())notFound();return <main className="owner-shell"><header className="owner-header"><div><small>GYM LOG / PRIVATE OWNER{engagementPreview()?" PREVIEW":""}</small><h1>Engagement dashboard</h1><p>Account activation, coaching and retention.</p></div></header><EngagementStandalone/></main>}
