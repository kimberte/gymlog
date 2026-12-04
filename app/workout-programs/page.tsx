import type { Metadata } from "next";
import ProgramLibraryV2 from "./ProgramLibraryV2";
import ProgramThemeShell from "./ProgramThemeShell";
import { PROGRAMS } from "../lib/programs";

export const metadata: Metadata = {
  title: `${PROGRAMS.length} Free Workout Programs & Training Plans`,
  alternates: { canonical: "/workout-programs" },
  openGraph: { type: "website", url: "/workout-programs", title: `${PROGRAMS.length} Free Workout Programs & Training Plans | Gym Log`, description: "Find free training plans by goal, equipment, experience and weekly schedule, and track them in Gym Log." },
  twitter: { card: "summary", title: `${PROGRAMS.length} Free Workout Programs & Training Plans | Gym Log`, description: "Find a free training plan and track it in Gym Log." },
  description: `Browse ${PROGRAMS.length} free workout programs for strength, muscle building, home workouts, running and conditioning. Filter by goal, schedule, experience and equipment. Import a routine into your free workout calendar, set training times, get reminders and track progress with Gym Log.`,
};

export default function WorkoutProgramsPage() {
  return <ProgramThemeShell><ProgramLibraryV2 programs={PROGRAMS} /></ProgramThemeShell>;
}
