import type { Program } from "./programs";
import type { SpecificProgram } from "../workout-programs/specificPrograms";
import { writePrescription, type SetTarget } from "./structuredCoaching";

// Each movement carries its own rep or time target and recovery between sets.
type Movement = [name: string, target: string, restSeconds: number, cue?: string];
const moves = {
  lp: ["Leg press", "8-12", 90],
  cp: ["Machine chest press", "8-12", 90],
  mr: ["Machine row", "8-12", 90],
  lc: ["Seated leg curl", "8-12", 90],
  pd: ["Machine lat pulldown", "8-12", 90],
  le: ["Leg extension (machine)", "10-15", 60],
  sp: ["Machine shoulder press", "8-12", 90],
  sc: ["Calf raise (seated machine)", "10-15", 60],
  gs: ["Dumbbell goblet squat", "8-12", 90],
  fp: ["Floor press (dumbbell)", "8-12", 90],
  dr: ["Single-arm dumbbell row", "8-12", 90, "Complete both sides before resting. Targets are per side."],
  db: ["Dead bug", "6-8", 60, "Complete both sides before resting. Targets are per side."],
  rd: ["Dumbbell Romanian deadlift", "8-12", 90],
  ss: ["Split squat (dumbbell)", "8-12", 90, "Complete both sides before resting. Targets are per side."],
  oh: ["Dumbbell shoulder press (standing)", "8-12", 90],
  gb: ["Glute bridge", "8-12", 90],
  bp: ["Barbell bench press", "5-8", 120],
  sq: ["Back squat", "5-8", 120],
  dl: ["Barbell deadlift", "5-8", 120],
  cr: ["Calf raise (standing)", "10-15", 60],
  pl: ["Plank", "15-25 sec", 60],
  sr: ["Standing cable row", "8-12", 90],
  cf: ["Cable fly", "8-12", 90],
  cc: ["Biceps curl (cable)", "10-15", 60],
  sa: ["Straight-arm pulldown", "8-12", 90],
  face: ["Cable face pull", "10-15", 60],
  tri: ["Cable triceps pushdown", "10-15", 60],
  rl: ["Reverse lunge (dumbbell)", "8-12", 90, "Complete both sides before resting. Targets are per side."],
  fs: ["Front squat (dumbbell)", "8-12", 90],
  dp: ["Dumbbell bench press", "8-12", 90],
  hc: ["Hammer curl (dumbbell)", "10-15", 60],
  lr: ["Dumbbell lateral raise", "10-15", 60],
  bc: ["Bicep curl (dumbbell)", "10-15", 60],
  br: ["Barbell row", "5-8", 120],
  op: ["Barbell overhead press", "5-8", 120],
  rh: ["Romanian deadlift", "5-8", 120],
  side: ["Side plank", "15-25 sec", 60, "Complete both sides before resting. Targets are per side."],
  air: ["Air squat", "8-12", 90],
  kp: ["Knee Push-Up", "5-8", 90],
  rev: ["Reverse lunge", "8-12", 90, "Complete both sides before resting. Targets are per side."],
  bird: ["Bird dog", "6-8", 60, "Complete both sides before resting. Targets are per side."],
  split: ["Split squat", "8-12", 90, "Complete both sides before resting. Targets are per side."],
  pu: ["Push-up", "5-8", 90],
  sg: ["Glute bridge (single-leg)", "8-12", 90, "Complete both sides before resting. Targets are per side."],
  dg: ["Dumbbell glute bridge", "8-12", 90],
  ip: ["Incline dumbbell bench press", "8-12", 90],
  csr: ["Chest-supported dumbbell row", "8-12", 90],
  rf: ["Dumbbell rear delt fly", "10-15", 60],
  step: ["Dumbbell step-up", "8-12", 90, "Complete both sides before resting. Targets are per side."],
  ht: ["Hip thrust (machine)", "8-12", 90],
  ab: ["Hip abduction (machine)", "10-15", 60],
  curl: ["Hamstring curl (lying machine)", "8-12", 90],
  pec: ["Pec deck fly", "8-12", 90],
  rear: ["Rear delt fly (machine)", "10-15", 60],
  sup: ["Chest-supported row (machine)", "8-12", 90],
  lat: ["Lateral raise (machine)", "10-15", 60],
  pc: ["Preacher curl (machine)", "10-15", 60],
  hack: ["Hack squat (machine)", "8-12", 90],
  down: ["Box step-down", "8-12", 90, "Complete both sides before resting. Targets are per side."],
  bike: ["Cycling (stationary bike)", "300 sec", 90, "Easy conversational pace."],
  erg: ["Rowing (erg)", "300 sec", 90, "Easy conversational pace."],
  pall: ["Cable pallof press", "6-8", 60, "Complete both sides before resting. Targets are per side."],
} satisfies Record<string, Movement>;

type Plan = {
  slug: string; name: string; goal: string; equipment: string;
  bestFor: string; description: string; level: Program["level"];
  sessions: { focus: string; moves: Movement[] }[];
};

const plans: Plan[] = [
  {
    slug: "gym-log-back-to-gym-machines-after-a-break",
    name: "Back to Gym Machines After a Break",
    goal: "Machine strength",
    equipment: "Gym machines",
    bestFor: "Returning lifters rebuilding a twice-weekly habit",
    description: "Relearn your seat settings on two short visits using familiar machines. Keep a record of the settings alongside your starting weights.",
    level: "Beginner",
    sessions: [
      { focus: "Press and row", moves: [moves.lp, moves.cp, moves.mr, moves.lc] },
      { focus: "Pull and extend", moves: [moves.pd, moves.le, moves.sp, moves.sc] },
    ],
  },
  {
    slug: "gym-log-beginner-gym-machines-for-a-busy-lunch-hour",
    name: "Beginner Gym Machines for a Busy Lunch Hour",
    goal: "Full-body strength",
    equipment: "Gym machines",
    bestFor: "New gym members with short lunch breaks",
    description: "Begin at a different station each visit so you can get comfortable with the leg press, chest press and row over three lunch breaks.",
    level: "Beginner",
    sessions: [
      { focus: "Leg press first", moves: [moves.lp, moves.mr, moves.cp] },
      { focus: "Chest first", moves: [moves.cp, moves.lc, moves.pd] },
      { focus: "Row first", moves: [moves.mr, moves.le, moves.sp] },
    ],
  },
  {
    slug: "gym-log-two-day-dumbbell-return-without-a-bench",
    name: "Two-Day Dumbbell Return Without a Bench",
    goal: "Home strength",
    equipment: "Dumbbells and mat",
    bestFor: "People returning to lifting at home",
    description: "Keep a pair of dumbbells beside a mat and use the floor for presses and bridges. The second day introduces a split stance without needing a bench.",
    level: "Beginner",
    sessions: [
      { focus: "Floor press and squat", moves: [moves.gs, moves.fp, moves.dr, moves.db] },
      { focus: "Hinge and balance", moves: [moves.rd, moves.ss, moves.oh, moves.gb] },
    ],
  },
  {
    slug: "gym-log-first-barbell-sessions-with-machine-assistance",
    name: "First Barbell Sessions With Machine Assistance",
    goal: "Barbell strength",
    equipment: "Full gym with rack",
    bestFor: "Beginners learning one barbell lift at a time",
    description: "Learn one barbell setup per visit. Start each day with an unloaded practice set and use machines for the remaining work.",
    level: "Beginner",
    sessions: [
      { focus: "Bench setup", moves: [moves.bp, moves.lp, moves.mr] },
      { focus: "Squat setup", moves: [moves.sq, moves.cp, moves.lc] },
      { focus: "Pull setup", moves: [moves.dl, moves.pd, moves.le] },
    ],
  },
  {
    slug: "gym-log-beginner-strength-between-walking-days",
    name: "Beginner Strength Between Walking Days",
    goal: "Walking and strength",
    equipment: "Dumbbells and mat",
    bestFor: "Walkers with two non-walking days available",
    description: "Put a short strength workout between walks. Use calf raises and split squats to practise controlling weight on your feet.",
    level: "Beginner",
    sessions: [
      { focus: "Squat and calf", moves: [moves.gs, moves.dr, moves.cr, moves.pl] },
      { focus: "Hinge and split stance", moves: [moves.rd, moves.fp, moves.ss, moves.db] },
    ],
  },
  {
    slug: "gym-log-20-minute-push-and-pull-at-one-cable-station",
    name: "20-Minute Push and Pull at One Cable Station",
    goal: "Upper-body strength",
    equipment: "Dual adjustable cable station",
    bestFor: "Lifters adding upper-body work during short visits",
    description: "Move the pulley from chest height to a lower setting for curls on day one. Start high for pulldowns on your second visit.",
    level: "Beginner",
    sessions: [
      { focus: "Row and curl", moves: [moves.sr, moves.cf, moves.cc] },
      { focus: "Pulldown and extension", moves: [moves.sa, moves.face, moves.tri] },
    ],
  },
  {
    slug: "gym-log-20-minute-leg-work-with-one-pair-of-dumbbells",
    name: "20-Minute Leg Work With One Pair of Dumbbells",
    goal: "Leg strength",
    equipment: "Dumbbells",
    bestFor: "Home lifters adding two short lower-body sessions",
    description: "Stay on your feet for both workouts. Pair squat and hinge work on the first day, then use lunges to compare left and right control.",
    level: "Beginner",
    sessions: [
      { focus: "Squat and hinge", moves: [moves.gs, moves.rd, moves.cr] },
      { focus: "Lunge and balance", moves: [moves.rl, moves.fs, moves.cr] },
    ],
  },
  {
    slug: "gym-log-20-minute-upper-body-with-a-flat-bench",
    name: "20-Minute Upper Body With a Flat Bench",
    goal: "Upper-body muscle building",
    equipment: "Dumbbells and flat bench",
    bestFor: "People sharing a small home gym",
    description: "Keep the bench flat for both visits. Pair presses and rows first, then train shoulders and arms without an incline setting.",
    level: "Beginner",
    sessions: [
      { focus: "Horizontal push and pull", moves: [moves.dp, moves.dr, moves.hc] },
      { focus: "Shoulders and arms", moves: [moves.oh, moves.lr, moves.bc] },
    ],
  },
  {
    slug: "gym-log-25-minute-barbell-rack-sessions",
    name: "25-Minute Barbell Rack Sessions",
    goal: "Barbell strength",
    equipment: "Rack, barbell and plates",
    bestFor: "Intermediate lifters using one rack",
    description: "Stay inside one rack for squats, overhead presses and rows. Each session prioritizes a different barbell movement before a short trunk exercise.",
    level: "Intermediate",
    sessions: [
      { focus: "Squat practice", moves: [moves.sq, moves.br, moves.pl] },
      { focus: "Press practice", moves: [moves.op, moves.rh, moves.db] },
      { focus: "Row practice", moves: [moves.br, moves.sq, moves.side] },
    ],
  },
  {
    slug: "gym-log-25-minute-no-jump-apartment-strength",
    name: "25-Minute No-Jump Apartment Strength",
    goal: "Home strength",
    equipment: "Bodyweight and mat",
    bestFor: "Apartment residents who prefer quiet workouts",
    description: "Train without jumping or moving furniture. Use push-ups and controlled lower-body movements to keep each session quiet.",
    level: "Beginner",
    sessions: [
      { focus: "Legs and trunk", moves: [moves.air, moves.gb, moves.db, moves.pl] },
      { focus: "Push and balance", moves: [moves.kp, moves.rev, moves.bird, moves.side] },
      { focus: "Split stance", moves: [moves.split, moves.pu, moves.sg, moves.db] },
    ],
  },
  {
    slug: "gym-log-dumbbell-strength-with-no-weight-changes",
    name: "Dumbbell Strength With No Weight Changes",
    goal: "Full-body strength",
    equipment: "One fixed pair of dumbbells",
    bestFor: "Home lifters with a single light pair",
    description: "Choose a pair you can press comfortably. Use one leg at a time for lower-body work and add reps before making the lowering phase slower.",
    level: "Beginner",
    sessions: [
      { focus: "Press and lunge", moves: [moves.oh, moves.rl, moves.dr, moves.cr] },
      { focus: "Floor and split stance", moves: [moves.fp, moves.ss, moves.rd, moves.db] },
      { focus: "Row and bridge", moves: [moves.dr, moves.dg, moves.gs, moves.hc] },
    ],
  },
  {
    slug: "gym-log-dumbbell-training-for-a-small-hotel-room",
    name: "Dumbbell Training for a Small Hotel Room",
    goal: "Travel strength",
    equipment: "Dumbbells and floor space",
    bestFor: "Travellers training without a hotel bench",
    description: "Use the width of a mat for stationary split squats, floor presses and short trunk holds. Both days fit a room without a clear walking lane.",
    level: "Beginner",
    sessions: [
      { focus: "Floor and hinge", moves: [moves.fp, moves.rd, moves.dr, moves.side] },
      { focus: "Standing and core", moves: [moves.gs, moves.oh, moves.ss, moves.pl] },
    ],
  },
  {
    slug: "gym-log-dumbbell-chest-and-back-with-an-incline-bench",
    name: "Dumbbell Chest and Back With an Incline Bench",
    goal: "Upper-body muscle building",
    equipment: "Dumbbells and adjustable bench",
    bestFor: "Lifters prioritizing chest and upper back",
    description: "Pair an incline press with a supported row, then switch to a flat press and a one-arm row on your second day. Log the bench angle for repeat visits.",
    level: "Beginner",
    sessions: [
      { focus: "Incline pairing", moves: [moves.ip, moves.csr, moves.rf, moves.hc] },
      { focus: "Flat pairing", moves: [moves.dp, moves.dr, moves.lr, moves.bc] },
    ],
  },
  {
    slug: "gym-log-dumbbell-strength-for-hilly-walks",
    name: "Dumbbell Strength for Hilly Walks",
    goal: "Leg strength",
    equipment: "Dumbbells and stable step",
    bestFor: "Walkers preparing for hills",
    description: "Practise weighted steps on one day and controlled reverse lunges on the other. Keep the step height consistent as you add reps.",
    level: "Beginner",
    sessions: [
      { focus: "Step and brace", moves: [moves.step, moves.rd, moves.cr, moves.db] },
      { focus: "Lunge and bridge", moves: [moves.rl, moves.dg, moves.gs, moves.side] },
    ],
  },
  {
    slug: "gym-log-four-day-dumbbell-floor-push-and-standing-pull",
    name: "Four-Day Dumbbell Floor Push and Standing Pull",
    goal: "Muscle building",
    equipment: "Dumbbells and mat",
    bestFor: "Intermediate home lifters without a bench",
    description: "Separate floor pressing and standing rows across four shorter visits. Alternate upper and lower days to give each area time between sessions.",
    level: "Intermediate",
    sessions: [
      { focus: "Floor press", moves: [moves.fp, moves.oh, moves.lr] },
      { focus: "Legs", moves: [moves.gs, moves.ss, moves.cr] },
      { focus: "Standing pull", moves: [moves.dr, moves.rf, moves.hc] },
      { focus: "Hips", moves: [moves.rd, moves.rl, moves.dg] },
    ],
  },
  {
    slug: "gym-log-machine-glute-training-without-a-barbell",
    name: "Machine Glute Training Without a Barbell",
    goal: "Glute strength",
    equipment: "Gym machines",
    bestFor: "Lifters who prefer supported lower-body exercises",
    description: "Learn the hip thrust machine and compare it with a leg press on your second visit. Include seated curls and abduction work across the week.",
    level: "Beginner",
    sessions: [
      { focus: "Thrust and curl", moves: [moves.ht, moves.lc, moves.ab] },
      { focus: "Press and abduct", moves: [moves.lp, moves.ab, moves.curl] },
    ],
  },
  {
    slug: "gym-log-two-day-machine-chest-and-back",
    name: "Two-Day Machine Chest and Back",
    goal: "Upper-body muscle building",
    equipment: "Gym machines",
    bestFor: "Lifters adding upper-body sessions to an existing leg routine",
    description: "Alternate which muscle group gets the first set. Start with a chest press on one day and a pulldown on the other.",
    level: "Beginner",
    sessions: [
      { focus: "Chest priority", moves: [moves.cp, moves.mr, moves.pec, moves.rear] },
      { focus: "Back priority", moves: [moves.pd, moves.cp, moves.sup, moves.lat] },
    ],
  },
  {
    slug: "gym-log-three-day-machine-push-pull-legs-for-beginners",
    name: "Three-Day Machine Push Pull Legs for Beginners",
    goal: "Muscle building",
    equipment: "Gym machines",
    bestFor: "Beginners who want a simple body-part split",
    description: "Use three stations per visit to learn a push, pull and legs schedule. Record seat height and range of motion before adding weight.",
    level: "Beginner",
    sessions: [
      { focus: "Push", moves: [moves.cp, moves.sp, moves.pec] },
      { focus: "Pull", moves: [moves.pd, moves.mr, moves.rear] },
      { focus: "Legs", moves: [moves.lp, moves.lc, moves.le] },
    ],
  },
  {
    slug: "gym-log-four-day-machine-upper-lower-without-cables",
    name: "Four-Day Machine Upper Lower Without Cables",
    goal: "Muscle building",
    equipment: "Gym machines",
    bestFor: "Intermediate lifters avoiding cable changes",
    description: "Use fixed-path presses, supported rows, leg presses and hack squats to alternate upper and lower training without adjusting a pulley.",
    level: "Intermediate",
    sessions: [
      { focus: "Chest and row", moves: [moves.cp, moves.sup, moves.lat, moves.pc] },
      { focus: "Leg press", moves: [moves.lp, moves.lc, moves.le, moves.sc] },
      { focus: "Shoulders and back", moves: [moves.sp, moves.pd, moves.pec, moves.rear] },
      { focus: "Hack squat", moves: [moves.hack, moves.curl, moves.ht, moves.ab] },
    ],
  },
  {
    slug: "gym-log-machine-arms-and-shoulders-for-short-sessions",
    name: "Machine Arms and Shoulders for Short Sessions",
    goal: "Shoulder and arm strength",
    equipment: "Gym machines",
    bestFor: "Lifters adding focused work around a full-body schedule",
    description: "Learn how the shoulder press, preacher curl and lateral raise machines feel at a consistent seat height. Switch to a rear-delt focus on day two.",
    level: "Beginner",
    sessions: [
      { focus: "Press and curl", moves: [moves.sp, moves.pc, moves.lat] },
      { focus: "Rear shoulder", moves: [moves.rear, moves.pc, moves.lat] },
    ],
  },
  {
    slug: "gym-log-two-day-strength-for-first-time-5k-runners",
    name: "Two-Day Strength for First-Time 5K Runners",
    goal: "Running strength",
    equipment: "Dumbbells and mat",
    bestFor: "New runners keeping two easy strength days",
    description: "Fit two brief workouts around your running days, leaving room before the longest run. Alternate split squats and hinges with calf and trunk work.",
    level: "Beginner",
    sessions: [
      { focus: "Single-leg support", moves: [moves.ss, moves.cr, moves.db] },
      { focus: "Hinge and trunk", moves: [moves.rd, moves.gb, moves.side] },
    ],
  },
  {
    slug: "gym-log-hill-running-strength-with-a-step",
    name: "Hill Running Strength With a Step",
    goal: "Running strength",
    equipment: "Stable step and dumbbells",
    bestFor: "Trail runners working on climbing and descending",
    description: "Train the drive up a step separately from the controlled step down. Keep both sessions away from demanding hill repeats.",
    level: "Beginner",
    sessions: [
      { focus: "Uphill", moves: [moves.step, moves.rd, moves.cr] },
      { focus: "Downhill", moves: [moves.down, moves.rl, moves.side] },
    ],
  },
  {
    slug: "gym-log-upper-body-for-high-mileage-runners",
    name: "Upper Body for High-Mileage Runners",
    goal: "Running and upper-body strength",
    equipment: "Gym machines",
    bestFor: "Runners keeping leg work separate from gym visits",
    description: "Leave your legs out of the lifting plan during a busy running block. Use supported rows and machine presses for two short upper-body visits.",
    level: "Beginner",
    sessions: [
      { focus: "Horizontal work", moves: [moves.sup, moves.cp, moves.rear] },
      { focus: "Vertical work", moves: [moves.pd, moves.sp, moves.pc] },
    ],
  },
  {
    slug: "gym-log-bike-and-dumbbell-strength-for-beginners",
    name: "Bike and Dumbbell Strength for Beginners",
    goal: "Cycling and strength",
    equipment: "Stationary bike and dumbbells",
    bestFor: "Beginners combining indoor riding with lifting",
    description: "Open with a conversational spin before three dumbbell exercises. Keep the ride easy enough to repeat the same lifting technique on both days.",
    level: "Beginner",
    sessions: [
      { focus: "Ride and squat", moves: [moves.bike, moves.gs, moves.dr, moves.fp] },
      { focus: "Ride and hinge", moves: [moves.bike, moves.rd, moves.oh, moves.cr] },
    ],
  },
  {
    slug: "gym-log-two-day-rowing-and-cable-strength",
    name: "Two-Day Rowing and Cable Strength",
    goal: "Rowing and strength",
    equipment: "Rowing ergometer and dual cable station",
    bestFor: "Indoor rowers who want short strength sessions",
    description: "Practise an easy rowing rhythm before moving to the pulley. Compare horizontal pulling on day one with straight-arm pulldowns on day two.",
    level: "Beginner",
    sessions: [
      { focus: "Row and brace", moves: [moves.erg, moves.sr, moves.pall, moves.cf] },
      { focus: "Pull and extend", moves: [moves.erg, moves.sa, moves.tri, moves.face] },
    ],
  },
];

function schedule(days: number) {
  if (days === 2) return [0, 3];
  if (days === 3) return [0, 2, 4];
  if (days === 4) return [0, 1, 3, 4];
  throw new Error("Missing compact plan schedule");
}

export const compactPrograms: Program[] = plans.map(({ sessions, ...plan }) => ({
  ...plan, category: "Gym Log Originals", days: sessions.length,
  structure: sessions.map((s, i) => `Day ${i + 1}: ${s.focus}`),
  notes: "Four weeks including a lighter fourth week. Session times are estimates. Allow extra time for setup and recovery.",
}));

function prescription([name, reps, seconds, notes = ""]: Movement, week: number) {
  const timed = reps.endsWith("sec");
  const sets = week === 4 || reps === "300 sec" ? 1 : 2;
  const rest = seconds + " sec";
  const targets: SetTarget[] = Array.from({ length: sets }, () => ({
    type: "normal", reps, rest, load: "",
    ...(!timed ? { rir: week === 4 ? "4" : week === 1 ? "3" : "2" } : {}),
  }));
  return writePrescription({ name, sets: String(sets), reps, rest, notes, load: "", targets });
}

export const compactBlocks: Record<string, SpecificProgram> = Object.fromEntries(plans.map(p => {
  const offsets = schedule(p.sessions.length);
  const minutes = p.name.startsWith("20-Minute") ? "20" : p.name.startsWith("25-Minute") ? "25" :
    p.sessions.some(s => s.moves.length === 4) ? "25–35" : "20–30";
  const progression = "Week 1: choose an easy starting load and the low end of each range. Weeks 2–3: add a rep or a few seconds within the range while keeping technique steady. Increase resistance only when all sets reach the top comfortably. With fixed weights, slow the lowering phase instead. Keep any warm-up cardio easy. Week 4: use one easy set per exercise.";
  return [p.slug, {
    duration: `4 weeks · ${4 * offsets.length} sessions · about ${minutes} minutes per session`,
    progression,
    accuracyNote: "Original Gym Log training plan. Adjust effort and rest to your experience.",
    workouts: [1, 2, 3, 4].flatMap(week => p.sessions.map((s, i) => ({
      day: `Week ${week} — Day ${i + 1}`, focus: s.focus, offsetDays: (week - 1) * 7 + offsets[i],
      guidance: "Warm up for 5 minutes, using the opening ride or row if scheduled. Practise loaded movements with a light set first. " +
        (week === 4 ? "Recovery week. Reduce load and keep holds comfortable." :
          week === 1 ? "Start near the bottom of each range and leave three reps in reserve." :
          "Add reps within the target range only if you can leave two reps in reserve."),
      exercises: s.moves.map(move => prescription(move, week)),
    }))),
  }];
}));
