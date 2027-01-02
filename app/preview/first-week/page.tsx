import {notFound} from "next/navigation";
import FirstWeekDemo from "./FirstWeekDemo";
export const dynamic="force-dynamic";
export const metadata={title:"First week preview",robots:{index:false,follow:false}};
export default function Preview(){
 if(process.env.VERCEL_ENV!=="preview")notFound();
 return <FirstWeekDemo/>;
}
