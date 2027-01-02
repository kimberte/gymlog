import {notFound} from "next/navigation";
import Demo from "./Demo";
export const dynamic="force-dynamic";
export const metadata={title:"Workout editor preview",robots:{index:false,follow:false}};
export default function Preview(){
 if(process.env.VERCEL_ENV!=="preview")notFound();
 return <Demo/>;
}
