import type { Metadata } from "next";
import WorkoutFinder from "../WorkoutFinder";
import ProgramThemeShell from "../ProgramThemeShell";
import Link from "next/link";
import { PROGRAM_METADATA } from "../programMetadata";

export const metadata: Metadata = {
  title: "Find the Best Workout Program for You | Gym Log",
  description: "Answer a few questions about your goal, experience, schedule and equipment to find workout programs that fit you.",
  alternates: { canonical: "/workout-programs/find" },
};

export default function FindWorkoutPage() {
  return <ProgramThemeShell><section className="programs-hero"><Link href="/workout-programs" className="program-breadcrumb">← All programs</Link><h1>Which workout program is right for you?</h1><p>Tell us what you're training for, how much experience you have and what your week looks like. We'll rank the best matches from our workout program library.</p></section><WorkoutFinder programs={PROGRAM_METADATA}/></ProgramThemeShell>;
}
