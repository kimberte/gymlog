import type { Metadata } from "next";
import type { ReactNode } from "react";
export const metadata:Metadata={
 title:"Exercise Library: Instructions, Muscles Worked and Training Tips",
 description:"Explore the Gym Log exercise library. Learn exercise technique, equipment, muscles worked, common mistakes and alternatives.",
 alternates:{canonical:"/exercises"},
 openGraph:{type:"website",url:"/exercises",title:"Exercise Library | Gym Log",description:"Explore exercise instructions, training tips and alternatives."},
 twitter:{card:"summary",title:"Exercise Library | Gym Log",description:"Explore exercise instructions, training tips and alternatives."}
};
export default function ExercisesLayout({children}:{children:ReactNode}){return children;}
