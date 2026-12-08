import {notFound} from "next/navigation";
import Lab from "./Lab";
export const dynamic="force-dynamic";
export const metadata={title:"AI Builder private test",robots:{index:false,follow:false}};
export default function Page(){if(process.env.VERCEL_ENV!=="preview")notFound();return <Lab/>;}
