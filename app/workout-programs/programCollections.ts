import { PROGRAMS, type Program } from "../lib/programs";

type Collection = { slug: string; title: string; description: string; guidance: string; question?: string; answer?: string; related?: string[]; picks?: string[]; matches: (p: Program) => boolean };
const dayCollections: Collection[] = Array.from(new Set(PROGRAMS.map(p=>p.days))).sort((a,b)=>a-b).map(days=>({
  slug: `${days}-day-workout-plans`, title: `${days}-Day Workout Plans`,
  description: `Compare free ${days}-day-per-week workout programs by training goal, equipment and experience. View the complete routines before choosing one to track.`,
  guidance: days<=2?"A short weekly schedule can work well when time is limited or you are balancing resistance training with another sport. Prioritize compound movements, consistent technique and recovery between sessions.":days<=4?"Choose training days that fit your actual schedule. Allow recovery between demanding sessions for the same muscle groups, and select a routine whose equipment and experience requirements match your circumstances.":"Higher-frequency schedules suit people who can consistently recover between sessions. Compare training splits and total volume, not just the number of training days, and choose a plan you can sustain.",
  matches: p=>p.days===days,
}));
const focus = (p:Program)=>[p.name,p.category,p.goal].join(" ");
const goalCollections: Collection[] = [
 {slug:"pilates-workout-plans",title:"Pilates Programs",description:"Explore four-week mat, wall and supervised reformer Pilates programs for core control, balance, mobility and muscular endurance.",guidance:"Choose a plan that matches your experience and equipment. Follow the timed holds and repetitions, keep breathing and use a qualified instructor for reformer setup and practice.",matches:p=>p.category==="Pilates"||p.category==="Yoga & Pilates"},
 {slug:"yoga-workout-plans",title:"Yoga Programs",description:"Find four-week yoga routines including Hatha, Vinyasa, Yin, power, chair and restorative yoga, with pose instructions and timed holds.",guidance:"Use a comfortable range, stable supports where needed and gradual practice. Avoid forcing flexibility or holding your breath.",matches:p=>p.category==="Yoga"||p.category==="Yoga & Pilates"},
 {slug:"reformer-pilates-programs",title:"Reformer Pilates Programs",description:"Compare supervised four-week reformer Pilates plans for footwork, hip stability, core control and upper-body endurance.",guidance:"These plans require a qualified instructor who selects equipment-specific spring resistance, adjusts the apparatus and supervises transitions.",matches:p=>p.category==="Pilates"&&/reformer/i.test(p.equipment)},
 {slug:"chair-yoga-programs",title:"Chair Yoga Programs",description:"Explore seated and chair-supported yoga routines for gentle mobility, balance and regular movement practice.",guidance:"Use a sturdy nonrolling chair. Keep feet supported when seated and brace the chair against a wall for supported standing practice.",matches:p=>/chair yoga/i.test(p.name)},

 {slug:"beginner-workout-plans",title:"Beginner Workout Plans",description:"Free beginner-friendly routines for building strength, learning movements and establishing a consistent training schedule.",guidance:"Start with manageable loads and repeatable technique. Two or three strength sessions per week may be enough initially; add frequency only as you recover and gain confidence.",matches:p=>p.level==="Beginner"},
 {slug:"muscle-building-workout-plans",title:"Muscle Building Workout Plans",description:"Compare free hypertrophy routines for building muscle, including full-body and split training programs.",guidance:"With three gym days, compare full-body programs that train several muscle groups each visit. With four days, an upper/lower split lets you spend more time on each area. Choose a specialization only if its extra work fits your week.",question:"How do I know when to increase the weight?",answer:"Follow the progression in your chosen plan. For a rep range such as 8–12, record each working set. Once every set reaches 12 with the intended effort and technique, try the next small weight increase.",related:["3-day-full-body-workout-plans","4-day-upper-lower-splits","push-pull-legs-workout-plans"],matches:p=>/hypertrophy|muscle building|bodybuilding|muscle growth/i.test(focus(p))},
 {slug:"strength-workout-plans",title:"Strength Training Workout Plans",description:"Explore free strength routines with structured training days, exercise prescriptions and progression guidance.",guidance:"Select exercises and loading appropriate to your experience. Prioritize technique and progressive loading rather than maximal attempts every session.",matches:p=>/strength|powerlifting|powerbuilding/i.test(focus(p))},
 {slug:"dumbbell-workout-plans",title:"Dumbbell Workout Plans",description:"Explore free workout routines that use dumbbells, comparing additional equipment requirements before choosing a plan.",guidance:"Check each program's equipment list: some require only dumbbells and floor space, while others include benches or machines. Choose a plan that matches what you actually have.",matches:p=>/dumbbell/i.test(p.equipment)&&!/full gym|barbell|cable|machine/i.test(p.equipment)},
 {slug:"home-workout-plans",title:"Home Workout Plans",description:"Find free home-friendly workout routines using bodyweight, bands, dumbbells or other compact equipment.",guidance:"Make sure your space and equipment meet the listed requirements. Select a routine that fits your schedule, and use controlled movements on a stable surface.",matches:p=>/home|bodyweight|no equipment|floor space|resistance band/i.test(p.equipment+" "+p.name)&&!/full gym|barbell rack|cable station|machines/i.test(p.equipment)},
 {slug:"powerlifting-workout-plans",title:"Powerlifting Workout Plans",description:"Compare powerlifting-focused routines for developing squat, bench press and deadlift strength.",guidance:"Match the program to your training experience and recovery capacity. Named routines may have official loading instructions; consult the original source where indicated.",matches:p=>/powerlifting/i.test(focus(p))},
 {slug:"glute-workout-plans",title:"Glute Workout Plans",description:"Browse free glute-focused programs with lower-body exercises, training schedules and progression guidance.",guidance:"Compare hip-extension, squat and single-leg movement patterns as well as weekly volume. Choose a routine whose equipment and experience requirements suit your training.",matches:p=>/\bglute|\bglutes/i.test(focus(p))},
 {slug:"running-workout-plans",title:"Running and Runner Strength Plans",description:"Compare running and strength-support programs for runners, with weekly schedules and equipment requirements.",guidance:"Balance strength work with your running schedule. Increase training demands gradually and choose a plan suited to your existing running experience.",matches:p=>/\brunn(?:ing|er|ers)|\bmarathon|\b5k\b|\b10k\b/i.test(focus(p))},
];

// These selections depend on the actual exercise lists, not keyword matches.
function curated(info: Omit<Collection, "matches"> & { picks: string[] }): Collection {
  const selected = new Set(info.picks);
  return { ...info, matches: p => selected.has(p.slug) };
}

const focused: Collection[] = [
  curated({
    slug: "beginner-gym-workout-plans", title: "Beginner Gym Workout Plans",
    description: "Compare two- and three-day beginner gym routines using machines, cables or a barbell. See the full first week before you choose a schedule.",
    guidance: "For two visits, start with the machine return plan. With three days, choose full-body sessions to practise several movements each visit or a push/pull/legs split to focus on one group at a time.",
    question: "What should I record on my first visit?",
    answer: "Note the machine seat position, the weight and how many clean reps you completed. On your next visit, repeat the setup before deciding whether to add weight.",
    related: ["3-day-full-body-workout-plans","30-minute-gym-workouts","push-pull-legs-workout-plans","muscle-building-workout-plans"],
    picks: [
      "gym-log-back-to-gym-machines-after-a-break",
      "beginner-machine-full-body",
      "gym-log-beginner-gym-machines-for-a-busy-lunch-hour",
      "beginner-cable-full-body",
      "gym-log-first-barbell-sessions-with-machine-assistance",
      "gym-log-three-day-machine-push-pull-legs-for-beginners",
      "women-beginner-strength-3-day",
    ],
  }),
  curated({
    slug: "3-day-full-body-workout-plans", title: "3-Day Full-Body Workout Plans",
    description: "Train your upper and lower body in each of three weekly workouts. Compare machine, cable, free-weight and squat-rack-free routines.",
    guidance: "Try Monday, Wednesday and Friday. Read across the first week and look for a change in emphasis, such as a squat on Monday and a hinge on Wednesday. Pick a plan whose busiest day fits your schedule.",
    question: "What if I miss Wednesday?",
    answer: "Do the second workout on your next available day, then continue in order. If Friday is your next visit, you can move the third workout to the weekend or the following week.",
    related: ["beginner-gym-workout-plans","4-day-upper-lower-splits","dumbbell-only-workout-plans","muscle-building-workout-plans"],
    picks: [
      "full-body-3-day",
      "beginner-machine-full-body",
      "beginner-cable-full-body",
      "female-full-body-3-day",
      "evidence-based-full-body",
      "intermediate-full-body-3",
      "gym-log-3-day-full-body-hypertrophy-without-a-squat-rack",
    ],
  }),
  curated({
    slug: "4-day-upper-lower-splits", title: "4-Day Upper/Lower Workout Splits",
    description: "Compare four-day programs with two upper-body sessions and two lower-body sessions each week, including dumbbell and machine options.",
    guidance: "A Monday and Tuesday pair followed by Thursday and Friday leaves a break in the middle. Check whether the first pair uses heavier sets and the second pair adds reps, or whether the exercises change instead.",
    question: "Can I start with lower body?",
    answer: "Yes. Put the session you most want to improve after a rest day. Keep alternating upper and lower sessions so you have time to recover between similar lifts.",
    related: ["3-day-full-body-workout-plans","push-pull-legs-workout-plans","strength-training-for-women","muscle-building-workout-plans"],
    picks: [
      "upper-lower-split",
      "gym-log-four-day-machine-upper-lower-without-cables",
      "dumbbell-upper-lower",
      "30-minute-upper-lower",
      "gym-log-4-day-upper-lower-muscle",
      "intermediate-upper-lower-4",
      "women-strength-4-day",
      "upper-lower-strength-hypertrophy",
    ],
  }),
  curated({
    slug: "dumbbell-only-workout-plans", title: "Dumbbell-Only Workout Plans",
    description: "Train with dumbbells and floor space. These routines use floor presses, standing lifts and bodyweight work without a bench, rack or machines.",
    guidance: "With one fixed pair, check the shoulder exercises first. A weight that works for squats may be too heavy for presses. With adjustable dumbbells, log the weight per hand for each lift.",
    question: "Do I need a bench for chest exercises?",
    answer: "The pressing routines here use the floor. Allow room to lie down and lower your upper arms gently to the floor between reps. A mat is optional.",
    related: ["3-day-full-body-workout-plans","30-minute-gym-workouts","hybrid-training-programs","muscle-building-workout-plans"],
    picks: [
      "gym-log-dumbbell-strength-with-no-weight-changes",
      "gym-log-two-day-dumbbell-return-without-a-bench",
      "adjustable-dumbbell-full-body",
      "gym-log-dumbbell-training-for-a-small-hotel-room",
      "gym-log-beginner-strength-between-walking-days",
      "gym-log-four-day-dumbbell-floor-push-and-standing-pull",
      "gym-log-20-minute-leg-work-with-one-pair-of-dumbbells",
    ],
  }),
  curated({
    slug: "strength-training-for-women", title: "Strength Training Programs for Women",
    description: "Compare three- and four-day strength plans for women, from first machine sessions to upper/lower splits built around squats, presses, hinges and rows.",
    guidance: "If you are learning the lifts, the three-day beginner plan starts with machine practice. If you already track your working weights, compare the three-day squat and hinge sessions with the four-day split.",
    question: "How do I choose my starting weights?",
    answer: "Use a light practice set for each lift. Choose a working weight that lets you reach the lower end of the target range with a few good reps left. Log each exercise separately.",
    related: ["beginner-gym-workout-plans","4-day-upper-lower-splits","3-day-full-body-workout-plans","muscle-building-workout-plans"],
    picks: [
      "women-beginner-strength-3-day",
      "women-strength-3-day",
      "women-strength-4-day",
      "female-full-body-3-day",
      "female-bodybuilding-upper-lower",
    ],
  }),
  curated({
    slug: "30-minute-gym-workouts", title: "30-Minute Gym Workouts",
    description: "Find short gym routines with estimated sessions of 20 to 30 minutes. Compare a single cable station, machine splits and compact barbell workouts.",
    guidance: "For a busy gym, choose a routine that keeps you at one station. Check the first workout for equipment changes and include warm-up and setup time in your lunch break.",
    question: "Will every workout take exactly 30 minutes?",
    answer: "Times are estimates. If a station is occupied or you need extra rest, allow more time. The 20-minute routines leave more room for setup than the longer sessions.",
    related: ["beginner-gym-workout-plans","dumbbell-only-workout-plans","push-pull-legs-workout-plans","muscle-building-workout-plans"],
    picks: [
      "gym-log-beginner-gym-machines-for-a-busy-lunch-hour",
      "gym-log-20-minute-push-and-pull-at-one-cable-station",
      "gym-log-25-minute-barbell-rack-sessions",
      "gym-log-three-day-machine-push-pull-legs-for-beginners",
      "gym-log-first-barbell-sessions-with-machine-assistance",
      "gym-log-machine-glute-training-without-a-barbell",
      "gym-log-machine-arms-and-shoulders-for-short-sessions",
      "gym-log-20-minute-upper-body-with-a-flat-bench",
      "gym-log-four-day-dumbbell-floor-push-and-standing-pull",
    ],
  }),
  curated({
    slug: "push-pull-legs-workout-plans", title: "Push Pull Legs Workout Plans",
    description: "Compare three- to six-day push pull legs routines. See which plans repeat the split and which add full-body or upper/lower sessions.",
    guidance: "Three days gives you one push, one pull and one leg workout. The four-day version adds a full-body day. The five-day option adds upper and lower sessions, while the six-day strength plan repeats the split.",
    question: "Which split uses machines?",
    answer: "Choose the three-day machine plan for a push, pull and legs rotation without free weights. Look through the machine list before your first visit so you know where each session starts.",
    related: ["4-day-upper-lower-splits","30-minute-gym-workouts","beginner-gym-workout-plans","muscle-building-workout-plans"],
    picks: [
      "gym-log-three-day-machine-push-pull-legs-for-beginners",
      "push-pull-legs-3-day",
      "push-pull-legs-4-day",
      "push-pull-legs-5-day",
      "6-day-push-pull-legs-strength",
      "gym-log-6-day-push-pull-legs-with-shoulder-priority",
      "calisthenics-push-pull-legs",
      "dumbbell-ppl",
    ],
  }),
  curated({
    slug: "hybrid-training-programs", title: "Hybrid Training Programs",
    description: "Combine strength and conditioning in one session. Compare lifting with treadmill walks, running, cycling, rowing or ski erg work across two to four days.",
    guidance: "Choose a machine or activity you can repeat each week. For easy work, start with a walking or cycling plan. For intervals, compare the running and rowing options and check which day includes the faster efforts.",
    question: "How does the conditioning progress?",
    answer: "In these four-week plans, steady efforts grow from eight to ten to twelve minutes. Interval sessions build from three to five rounds. Week four drops to six minutes or two rounds.",
    related: ["sport-specific-strength-training","dumbbell-only-workout-plans","30-minute-gym-workouts","running-workout-plans"],
    picks: [
      "gym-log-walk-and-lift-with-dumbbells-for-beginners",
      "gym-log-3-day-hybrid-running-and-trap-bar-strength",
      "gym-log-stationary-bike-and-machine-workouts-for-beginners",
      "gym-log-3-day-rowing-and-kettlebell-conditioning",
      "gym-log-4-day-hybrid-ski-erg-and-bike-split",
      "gym-log-low-impact-elliptical-and-cable-strength",
      "gym-log-incline-walking-and-loaded-carries",
      "gym-log-air-bike-intervals-and-full-body-strength",
      "gym-log-jump-rope-and-bodyweight-strength-at-home",
      "gym-log-4-day-run-and-row-hybrid-with-free-weights",
    ],
  }),
  curated({
    slug: "sport-specific-strength-training", title: "Sport-Specific Strength Training Plans",
    description: "Find strength workouts for court, field, winter and outdoor sports, including badminton, baseball, rugby, hockey, kayaking and mountain biking.",
    guidance: "Put practices and competitions on your calendar first. Choose a two-day plan when practice already takes up most of the week. Check the grip, leg and conditioning work against your hardest sport sessions.",
    question: "How should I schedule lifting around practice?",
    answer: "For a technical ride, avoid putting heavy carries immediately before it. For a court match, leave a recovery day after hard lunges. Start with the most important practice and work backwards.",
    related: ["hybrid-training-programs","4-day-upper-lower-splits","3-day-full-body-workout-plans","strength-workout-plans"],
    picks: [
      "gym-log-badminton-strength-for-recreational-doubles",
      "gym-log-squash-strength-for-repeated-lunges",
      "gym-log-baseball-offseason-strength-for-position-players",
      "gym-log-softball-strength-with-dumbbells-and-a-step",
      "gym-log-rugby-offseason-strength-and-sled-pushes",
      "gym-log-lacrosse-midfield-strength-and-bike-conditioning",
      "gym-log-flag-football-strength-without-a-barbell",
      "gym-log-ice-hockey-goalie-strength-off-the-ice",
      "gym-log-curling-strength-for-delivery-and-sweeping",
      "gym-log-cross-country-ski-strength-and-ski-erg-intervals",
      "gym-log-snowboard-strength-for-long-descents",
      "gym-log-kayak-strength-with-one-dumbbell",
      "gym-log-mountain-bike-strength-for-technical-trails",
      "gym-log-surf-strength-for-paddling-and-stance",
      "gym-log-obstacle-race-grip-and-carry-conditioning",
    ],
  }),
];

export const PROGRAM_COLLECTIONS = [...dayCollections,...goalCollections,...focused].filter(c=>PROGRAMS.some(c.matches));
export const collectionHref=(slug:string)=>`/workout-programs/collections/${slug}`;
export function getCollectionPrograms(collection:Collection){
  const matches = new Map(PROGRAMS.filter(collection.matches).map(p=>[p.slug,p]));
  return collection.picks
    ? collection.picks.flatMap(slug => matches.get(slug) ?? [])
    : Array.from(matches.values());
}
