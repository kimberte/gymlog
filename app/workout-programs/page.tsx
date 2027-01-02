import {GymIcon} from "../components/GymIcon";
import type { Metadata } from "next";
import Link from "next/link";
import { PROGRAM_COLLECTIONS, collectionHref } from "./programCollections";
import ProgramLibraryV2 from "./ProgramLibraryV2";
import ProgramThemeShell from "./ProgramThemeShell";
import { FEATURED_PROGRAM, PROGRAMS } from "../lib/programs";

export const metadata: Metadata = {
  title: `${PROGRAMS.length} Free Workout Programs & Training Plans`,
  alternates: { canonical: "/workout-programs" },
  openGraph: { type: "website", url: "/workout-programs", title: `${PROGRAMS.length} Free Workout Programs & Training Plans | Gym Log`, description: "Find free strength, Pilates, yoga and other training plans by goal, equipment, experience and weekly schedule, and track them in Gym Log." },
  twitter: { card: "summary", title: `${PROGRAMS.length} Free Workout Programs & Training Plans | Gym Log`, description: "Find a free training plan and track it in Gym Log." },
  description: `Browse ${PROGRAMS.length} free workout programs for strength, muscle building, home workouts, running, conditioning, Pilates and yoga. Filter by goal, schedule, experience and equipment. Import a routine into your free workout calendar, set training times, get reminders and track progress with Gym Log.`,
};

export default function WorkoutProgramsPage() {
  const featuredFirst = [...PROGRAMS].sort((a,b) => Number(b.slug === FEATURED_PROGRAM.slug) - Number(a.slug === FEATURED_PROGRAM.slug));
  return <ProgramThemeShell><ProgramLibraryV2 programs={featuredFirst} /><section aria-label="Use Gym Log on any device" style={{maxWidth:1120,margin:"0 auto",padding:"22px 20px"}}><h2>Take your training plan to the gym.</h2><p style={{color:"var(--program-muted)"}}>Browse free routines on any device. Import your chosen program into Gym Log on the phone you train with, and log every set right in your browser. No app-store download required.</p><Link href="/install" style={{color:"var(--accent)",fontWeight:600}}>Add Gym Log to your home screen <GymIcon name="forward"/></Link></section><section aria-labelledby="program-collections" style={{maxWidth:1120,margin:"0 auto",padding:"24px 20px 48px"}}><h2 id="program-collections">Browse workout plans by goal or schedule</h2><p style={{color:"var(--program-muted)"}}>Explore curated collections of free programs, with complete routines and progression guidance.</p><div style={{display:"flex",flexWrap:"wrap",gap:10}}>{PROGRAM_COLLECTIONS.map(c=><Link key={c.slug} href={collectionHref(c.slug)} style={{padding:"10px 14px",border:"1px solid var(--program-border)",borderRadius:10,background:"var(--program-surface)",color:"var(--program-text)"}}>{c.title}</Link>)}</div></section></ProgramThemeShell>;
}
