import type {Metadata} from "next";
import Playground from "./Playground";
export const metadata:Metadata={title:"Workout UX preview",robots:{index:false,follow:false}};
export default function Page(){return <Playground/>;}
