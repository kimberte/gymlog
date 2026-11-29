import type {SpecificProgram} from "./specificPrograms";
import {writePrescription,type SetTarget} from "../lib/structuredCoaching";
type Movement=[string,number,string,number,string?];
type Block={slug:string;name:string;category:string;days:number;level:string;goal:string;equipment:string;duration:string;progression:string;sessions:{focus:string;offset:number;ex:Movement[]}[]};
const blocks:Block[]=[
  {
    "slug": "gym-log-beginner",
    "name": "Gym Log Beginner Program",
    "category": "Gym Log Originals",
    "days": 3,
    "level": "Beginner",
    "goal": "Foundational strength and muscle",
    "equipment": "Full gym",
    "duration": "4 weeks · 12 sessions · about 35–50 minutes per session",
    "progression": "Weeks 1–3: learn the movements, then add reps within the range while maintaining the prescribed effort. Increase weight only once all working sets reach the top of the range with good form. Week 4 reduces sets and effort; repeat or progress after recovery.",
    "sessions": [
      {
        "focus": "Full body A",
        "offset": 0,
        "ex": [
          [
            "Leg press",
            2,
            "8-12",
            120
          ],
          [
            "Dumbbell bench press",
            2,
            "8-12",
            120
          ],
          [
            "Cable row (seated)",
            2,
            "10-12",
            90
          ],
          [
            "Dumbbell Romanian deadlift",
            2,
            "8-10",
            120
          ],
          [
            "Dead bug",
            2,
            "8-10",
            45,
            "Per side."
          ]
        ]
      },
      {
        "focus": "Full body B",
        "offset": 2,
        "ex": [
          [
            "Goblet squat",
            2,
            "8-12",
            120
          ],
          [
            "Cable lat pulldown",
            2,
            "8-12",
            90
          ],
          [
            "Dumbbell shoulder press",
            2,
            "8-12",
            90
          ],
          [
            "Glute bridge",
            2,
            "10-15",
            90
          ],
          [
            "Plank",
            2,
            "20-40 sec",
            45
          ]
        ]
      },
      {
        "focus": "Full body C",
        "offset": 4,
        "ex": [
          [
            "Leg press",
            2,
            "10-12",
            120
          ],
          [
            "Machine chest press",
            2,
            "8-12",
            120
          ],
          [
            "Chest-supported dumbbell row",
            2,
            "10-12",
            90
          ],
          [
            "Seated leg curl",
            2,
            "10-15",
            75
          ],
          [
            "Calf raise (standing)",
            2,
            "12-15",
            60
          ]
        ]
      }
    ]
  },
  {
    "slug": "gym-log-2-day-dumbbell-foundations",
    "name": "Gym Log 2-Day Dumbbell Foundations",
    "category": "Gym Log Originals",
    "days": 2,
    "level": "Beginner",
    "goal": "Strength and muscle with limited equipment and time",
    "equipment": "Dumbbells and floor space",
    "duration": "4 weeks · 8 sessions · about 30–40 minutes per session",
    "progression": "Leave at least two days between sessions. Add reps before load in weeks 1–3. Use a lighter dumbbell or shorter range when needed to maintain control. Week 4 reduces sets and effort. Choose a load that leaves the prescribed reps in reserve; no fixed weight is assumed.",
    "sessions": [
      {
        "focus": "Full body A · squat and push",
        "offset": 0,
        "ex": [
          [
            "Dumbbell goblet squat",
            3,
            "8-12",
            120
          ],
          [
            "Push-up",
            2,
            "6-12",
            90,
            "Use incline push-ups if needed."
          ],
          [
            "Single-arm dumbbell row",
            3,
            "8-12",
            90,
            "Per side."
          ],
          [
            "Dumbbell Romanian deadlift",
            2,
            "8-12",
            120
          ],
          [
            "Dead bug",
            2,
            "8-10",
            45,
            "Per side."
          ]
        ]
      },
      {
        "focus": "Full body B · hinge and press",
        "offset": 3,
        "ex": [
          [
            "Dumbbell Romanian deadlift",
            3,
            "8-12",
            120
          ],
          [
            "Reverse lunge (dumbbell)",
            2,
            "8-10",
            90,
            "Per leg."
          ],
          [
            "Dumbbell shoulder press (standing)",
            2,
            "8-12",
            90
          ],
          [
            "Dumbbell row",
            2,
            "10-12",
            90
          ],
          [
            "Side plank",
            2,
            "20-40 sec",
            45,
            "Per side."
          ]
        ]
      }
    ]
  },
  {
    "slug": "gym-log-3-day-glute-strength-foundations",
    "name": "Gym Log 3-Day Glute Strength Foundations",
    "category": "Gym Log Originals",
    "days": 3,
    "level": "Intermediate",
    "goal": "Glute hypertrophy and balanced full-body strength",
    "equipment": "Full gym",
    "duration": "4 weeks · 12 sessions · about 45–60 minutes per session",
    "progression": "Train on nonconsecutive days. Weeks 1–3 use double progression with a gradual increase in effort. Increase weight only once all target reps are achieved with control. Week 4 lowers volume and effort; repeat only if recovered. Avoid taking heavy compound sets to failure.",
    "sessions": [
      {
        "focus": "Glute strength · hip thrust and squat",
        "offset": 0,
        "ex": [
          [
            "Barbell hip thrust",
            3,
            "6-10",
            150
          ],
          [
            "Leg press",
            3,
            "8-12",
            150
          ],
          [
            "Seated leg curl",
            2,
            "10-15",
            75
          ],
          [
            "Dumbbell bench press",
            2,
            "8-12",
            90
          ],
          [
            "Cable row (seated)",
            2,
            "10-12",
            90
          ]
        ]
      },
      {
        "focus": "Upper body and unilateral glutes",
        "offset": 2,
        "ex": [
          [
            "Dumbbell step-up",
            3,
            "8-12",
            120,
            "Per leg."
          ],
          [
            "Cable lat pulldown",
            3,
            "8-12",
            90
          ],
          [
            "Dumbbell shoulder press",
            2,
            "8-12",
            90
          ],
          [
            "Cable kickback",
            2,
            "12-15",
            60,
            "Per leg."
          ],
          [
            "Side plank",
            2,
            "20-40 sec",
            45,
            "Per side."
          ]
        ]
      },
      {
        "focus": "Posterior chain and glute volume",
        "offset": 4,
        "ex": [
          [
            "Dumbbell Romanian deadlift",
            3,
            "8-12",
            150
          ],
          [
            "Reverse lunge (dumbbell)",
            3,
            "8-12",
            120,
            "Per leg."
          ],
          [
            "Hip thrust (machine)",
            2,
            "10-15",
            120
          ],
          [
            "Leg extension (machine)",
            2,
            "10-15",
            75
          ],
          [
            "Chest-supported dumbbell row",
            2,
            "10-12",
            90
          ]
        ]
      }
    ]
  },
{"slug":"gym-log-2-day-machine-strength","name":"Gym Log 2-Day Machine Strength","category":"Gym Log Originals","days":2,"level":"Beginner","goal":"Low-complexity full-body strength","equipment":"Machines and cable station","duration":"4 weeks · 8 sessions · about 35–50 minutes per session","progression":"Leave at least two days between sessions. Adjust machine seats and start with a comfortable range. Weeks 1–3: add reps before adding the smallest practical load increment while respecting effort targets. Week 4: reduce sets and load as needed; leave at least 4 reps in reserve on resistance movements.","sessions":[{"focus":"Full body A","offset":0,"ex":[["Leg press",3,"8-12",120],["Machine chest press",3,"8-12",120],["Cable row (seated)",3,"10-12",90],["Hamstring curl (seated machine)",2,"10-15",75],["Calf raise (standing machine)",2,"12-15",60]]},{"focus":"Full body B","offset":3,"ex":[["Hack squat (machine)",3,"8-12",120],["Machine lat pulldown",3,"8-12",90],["Machine chest press",2,"10-12",90],["Hip thrust (machine)",3,"8-12",120],["Leg extension (machine)",2,"12-15",75]]}]},
{"slug":"gym-log-3-day-barbell-strength-base","name":"Gym Log 3-Day Barbell Strength Base","category":"Gym Log Originals","days":3,"level":"Intermediate","goal":"Squat, bench and deadlift strength","equipment":"Barbell, rack, bench and plates","duration":"4 weeks · 12 sessions · about 45–65 minutes per session","progression":"Keep heavy repetitions technically consistent; never grind. Use safeties for squats and bench. Weeks 1–3: add reps before adding the smallest practical load increment while respecting effort targets. Week 4: reduce sets and load as needed; leave at least 4 reps in reserve on resistance movements.","sessions":[{"focus":"Squat and bench","offset":0,"ex":[["Back squat",4,"4-6",180],["Barbell bench press",4,"4-6",180],["Barbell row",3,"6-8",120],["Plank",2,"30-45 sec",60]]},{"focus":"Deadlift and press","offset":2,"ex":[["Barbell deadlift",3,"3-5",210],["Barbell overhead press",3,"5-8",150],["Barbell Bulgarian split squat",2,"8-10",120,"Per leg; use a stable setup."],["Barbell curl",2,"10-12",75]]},{"focus":"Technique and volume","offset":4,"ex":[["Pause squat",3,"5-6",150,"Controlled pause; use less load than day one."],["Pause bench press",3,"6-8",150,"Pause each rep."],["Barbell row",3,"8-10",120],["Barbell glute bridge",2,"10-12",90]]}]},
{"slug":"gym-log-4-day-upper-lower-muscle","name":"Gym Log 4-Day Upper Lower Muscle","category":"Gym Log Originals","days":4,"level":"Intermediate","goal":"Balanced hypertrophy with two upper and two lower sessions","equipment":"Full gym","duration":"4 weeks · 16 sessions · about 45–65 minutes per session","progression":"Use controlled reps and maintain a day off between the first and second pair of workouts. Weeks 1–3: add reps before adding the smallest practical load increment while respecting effort targets. Week 4: reduce sets and load as needed; leave at least 4 reps in reserve on resistance movements.","sessions":[{"focus":"Upper A · horizontal","offset":0,"ex":[["Barbell bench press",3,"6-10",150],["Cable row (seated)",3,"8-12",120],["Incline dumbbell bench press",3,"8-12",90],["Dumbbell lateral raise",2,"12-18",60],["Cable triceps pushdown",2,"10-15",60]]},{"focus":"Lower A · quads","offset":1,"ex":[["Back squat",3,"6-10",150],["Leg press",3,"10-12",120],["Hamstring curl (seated machine)",3,"10-15",75],["Calf raise (standing)",3,"12-15",60]]},{"focus":"Upper B · vertical","offset":3,"ex":[["Cable lat pulldown",3,"8-12",120],["Dumbbell shoulder press (standing)",3,"8-12",120],["Chest-supported dumbbell row",3,"10-12",90],["Pec deck fly",2,"12-15",75],["Hammer curl (dumbbell)",2,"10-15",60]]},{"focus":"Lower B · posterior chain","offset":4,"ex":[["Dumbbell Romanian deadlift",3,"8-10",150],["Barbell hip thrust",3,"8-12",120],["Bulgarian split squat (dumbbell)",2,"8-12",120,"Per leg."],["Leg extension (machine)",2,"12-15",75],["Calf raise (seated machine)",2,"12-18",60]]}]},
{"slug":"gym-log-3-day-kettlebell-fundamentals","name":"Gym Log 3-Day Kettlebell Fundamentals","category":"Gym Log Originals","days":3,"level":"Beginner","goal":"Full-body strength and controlled conditioning","equipment":"One kettlebell and floor space","duration":"4 weeks · 12 sessions · about 30–40 minutes per session","progression":"Use a bell you can control throughout; no ballistic swings required. On unilateral work complete both sides before resting. Weeks 1–3: add reps before adding the smallest practical load increment while respecting effort targets. Week 4: reduce sets and load as needed; leave at least 4 reps in reserve on resistance movements.","sessions":[{"focus":"Squat and row","offset":0,"ex":[["Kettlebell goblet squat",3,"8-12",90],["Kettlebell row",3,"8-12",90,"Per side."],["Push-up",2,"6-12",90,"Use incline push-ups if needed."],["Plank",2,"20-40 sec",45]]},{"focus":"Hinge and unilateral","offset":2,"ex":[["Kettlebell deadlift",3,"8-12",120],["Lunge",2,"8-10",90,"Per leg; bodyweight or hold the kettlebell at chest."],["Kettlebell row",2,"10-12",75,"Per side."],["Glute bridge",2,"12-15",60]]},{"focus":"Squat and trunk","offset":4,"ex":[["Kettlebell goblet squat",3,"10-12",90],["Kettlebell deadlift",2,"10-12",90],["Push-up",3,"6-12",90],["Plank (side)",2,"20-30 sec",45,"Per side."]]}]},
{"slug":"gym-log-3-day-bodyweight-no-equipment","name":"Gym Log 3-Day Bodyweight No Equipment","category":"Gym Log Originals","days":3,"level":"Beginner","goal":"Strength and movement without equipment","equipment":"Floor space and stable wall or counter","duration":"4 weeks · 12 sessions · about 25–35 minutes per session","progression":"Use easier variations until controlled; progress range or leverage after the top rep target. Pulling strength is limited without equipment. Weeks 1–3: add reps before adding the smallest practical load increment while respecting effort targets. Week 4: reduce sets and load as needed; leave at least 4 reps in reserve on resistance movements.","sessions":[{"focus":"Squat and push","offset":0,"ex":[["Air squat",3,"10-15",75],["Incline push-up",3,"6-12",75,"Use a sturdy counter or wall."],["Glute bridge",3,"10-15",60],["Dead bug",2,"8-10",45,"Per side."]]},{"focus":"Single-leg and trunk","offset":2,"ex":[["Lunge",3,"8-12",75,"Per leg."],["Push-up",3,"6-12",75,"Use incline version as needed."],["Glute bridge (single-leg)",2,"8-12",60,"Per side."],["Plank (side)",2,"20-30 sec",45,"Per side."]]},{"focus":"Full body","offset":4,"ex":[["Air squat",3,"12-18",75],["Incline push-up",3,"8-15",75],["Calf raise (standing)",3,"12-20",60],["Plank",3,"20-40 sec",45]]}]},
{"slug":"gym-log-3-day-bench-emphasis","name":"Gym Log 3-Day Bench Emphasis","category":"Gym Log Originals","days":3,"level":"Intermediate","goal":"Improve bench press while maintaining balanced strength","equipment":"Barbell gym and cable station","duration":"4 weeks · 12 sessions · about 45–60 minutes per session","progression":"Separate heavy, moderate and technique bench sessions by rest days. Use a spotter or safeties. Weeks 1–3: add reps before adding the smallest practical load increment while respecting effort targets. Week 4: reduce sets and load as needed; leave at least 4 reps in reserve on resistance movements.","sessions":[{"focus":"Heavy bench","offset":0,"ex":[["Barbell bench press",4,"4-6",180],["Barbell row",3,"6-8",120],["Back squat",3,"6-8",150],["Cable triceps pushdown",2,"10-15",75]]},{"focus":"Bench volume","offset":2,"ex":[["Barbell bench press",3,"8-10",150],["Cable lat pulldown",3,"8-12",120],["Dumbbell Romanian deadlift",3,"8-10",120],["Dumbbell lateral raise",2,"12-15",60]]},{"focus":"Paused bench and upper back","offset":4,"ex":[["Pause bench press",3,"5-6",150,"Lighter load; pause each repetition."],["Chest-supported dumbbell row",3,"10-12",90],["Leg press",3,"10-12",120],["Cable face pull",2,"12-15",75]]}]},
{"slug":"gym-log-4-day-glute-upper-balance","name":"Gym Log 4-Day Glute and Upper Balance","category":"Gym Log Originals","days":4,"level":"Intermediate","goal":"Glute hypertrophy with complete upper-body training","equipment":"Full gym","duration":"4 weeks · 16 sessions · about 45–65 minutes per session","progression":"Separate lower sessions by at least two days. Control unilateral movement; reduce glute accessory volume if recovery suffers. Weeks 1–3: add reps before adding the smallest practical load increment while respecting effort targets. Week 4: reduce sets and load as needed; leave at least 4 reps in reserve on resistance movements.","sessions":[{"focus":"Lower A · hip thrust","offset":0,"ex":[["Barbell hip thrust",4,"6-10",150],["Leg press",3,"8-12",120],["Hamstring curl (seated machine)",3,"10-15",75],["Cable kickback",2,"12-15",60,"Per leg."]]},{"focus":"Upper A","offset":1,"ex":[["Dumbbell bench press",3,"8-12",120],["Cable row (seated)",3,"8-12",90],["Dumbbell lateral raise",3,"12-15",60],["Cable triceps pushdown",2,"10-15",60]]},{"focus":"Lower B · hinge","offset":3,"ex":[["Dumbbell Romanian deadlift",3,"8-10",150],["Bulgarian split squat (dumbbell)",3,"8-12",120,"Per leg."],["Hip thrust (machine)",3,"10-15",120],["Leg extension (machine)",2,"12-15",75]]},{"focus":"Upper B","offset":4,"ex":[["Cable lat pulldown",3,"8-12",120],["Incline dumbbell bench press",3,"8-12",90],["Chest-supported dumbbell row",3,"10-12",90],["Hammer curl (dumbbell)",2,"10-15",60],["Cable face pull",2,"12-15",60]]}]},
{"slug":"gym-log-3-day-express-25","name":"Gym Log 3-Day Express 25","category":"Gym Log Originals","days":3,"level":"Beginner","goal":"Efficient full-body training in short sessions","equipment":"Full gym","duration":"4 weeks · 12 sessions · about 25–35 minutes per session","progression":"Use two work sets per exercise and prioritize the first three movements. Do not rush loaded reps or skip warm-up to meet the clock. Weeks 1–3: add reps before adding the smallest practical load increment while respecting effort targets. Week 4: reduce sets and load as needed; leave at least 4 reps in reserve on resistance movements.","sessions":[{"focus":"Express A","offset":0,"ex":[["Leg press",2,"8-12",90],["Machine chest press",2,"8-12",90],["Cable row (seated)",2,"10-12",90],["Plank",2,"20-40 sec",45]]},{"focus":"Express B","offset":2,"ex":[["Dumbbell Romanian deadlift",2,"8-12",120],["Cable lat pulldown",2,"8-12",90],["Dumbbell shoulder press (standing)",2,"8-12",90],["Dead bug",2,"8-10",45,"Per side."]]},{"focus":"Express C","offset":4,"ex":[["Goblet squat",2,"8-12",90],["Incline dumbbell bench press",2,"8-12",90],["Chest-supported dumbbell row",2,"10-12",90],["Calf raise (standing)",2,"12-15",60]]}]},
{"slug":"gym-log-5-day-bodybuilding-balanced","name":"Gym Log 5-Day Balanced Bodybuilding","category":"Gym Log Originals","days":5,"level":"Advanced","goal":"Hypertrophy with a body-part split and upper accessory day","equipment":"Full gym","duration":"4 weeks · 20 sessions · about 45–65 minutes per session","progression":"Manage fatigue across consecutive sessions. Use consistent range of motion, no forced reps, and rest on days 4 and 7. Weeks 1–3: add reps before adding the smallest practical load increment while respecting effort targets. Week 4: reduce sets and load as needed; leave at least 4 reps in reserve on resistance movements.","sessions":[{"focus":"Chest and triceps","offset":0,"ex":[["Barbell bench press",3,"6-10",150],["Incline dumbbell bench press",3,"8-12",120],["Pec deck fly",3,"10-15",75],["Cable triceps pushdown",3,"10-15",60]]},{"focus":"Back and biceps","offset":1,"ex":[["Cable lat pulldown",3,"8-12",120],["Barbell row",3,"8-10",120],["Chest-supported dumbbell row",3,"10-12",90],["EZ-bar curl",3,"10-15",75]]},{"focus":"Quads and calves","offset":2,"ex":[["Back squat",3,"6-10",180],["Leg press",3,"10-12",120],["Leg extension (machine)",3,"12-15",75],["Calf raise (standing)",4,"10-15",60]]},{"focus":"Shoulders and arms","offset":4,"ex":[["Dumbbell shoulder press (standing)",3,"8-12",120],["Dumbbell lateral raise",3,"12-18",60],["Cable face pull",3,"12-15",75],["Hammer curl (dumbbell)",2,"10-15",60],["Cable overhead triceps extension",2,"10-15",60]]},{"focus":"Posterior chain","offset":5,"ex":[["Dumbbell Romanian deadlift",4,"8-10",150],["Barbell hip thrust",3,"8-12",120],["Hamstring curl (lying machine)",3,"10-15",75],["Calf raise (seated machine)",3,"12-18",60]]}]},
{"slug":"gym-log-2-day-weekend-full-body","name":"Gym Log 2-Day Weekend Full Body","category":"Gym Log Originals","days":2,"level":"Intermediate","goal":"Two adjacent days with complementary emphasis","equipment":"Full gym","duration":"4 weeks · 8 sessions · about 40–55 minutes per session","progression":"Designed for consecutive training days. Day one emphasizes squat and push; day two emphasizes hinge and pull. Keep accessory effort moderate if sore. Weeks 1–3: add reps before adding the smallest practical load increment while respecting effort targets. Week 4: reduce sets and load as needed; leave at least 4 reps in reserve on resistance movements.","sessions":[{"focus":"Day A · squat and push","offset":0,"ex":[["Back squat",3,"5-8",150],["Dumbbell bench press",3,"8-12",120],["Cable row (seated)",2,"10-12",90],["Leg extension (machine)",2,"12-15",75],["Cable triceps pushdown",2,"10-15",60]]},{"focus":"Day B · hinge and pull","offset":1,"ex":[["Dumbbell Romanian deadlift",3,"8-10",150],["Cable lat pulldown",3,"8-12",120],["Dumbbell shoulder press (standing)",2,"8-12",90],["Hamstring curl (seated machine)",2,"10-15",75],["Hammer curl (dumbbell)",2,"10-15",60]]}]},
{"slug":"gym-log-3-day-deadlift-technique","name":"Gym Log 3-Day Deadlift Technique","category":"Gym Log Originals","days":3,"level":"Intermediate","goal":"Deadlift technique and posterior-chain strength","equipment":"Barbell gym","duration":"4 weeks · 12 sessions · about 45–60 minutes per session","progression":"Use lighter paused reps to refine positioning; keep heavy pulls well short of failure. Rest at least one day between sessions. Weeks 1–3: add reps before adding the smallest practical load increment while respecting effort targets. Week 4: reduce sets and load as needed; leave at least 4 reps in reserve on resistance movements.","sessions":[{"focus":"Conventional strength","offset":0,"ex":[["Barbell deadlift",3,"3-5",210],["Barbell bench press",3,"6-8",150],["Barbell row",3,"8-10",120],["Plank",2,"30-45 sec",60]]},{"focus":"Squat and upper strength","offset":2,"ex":[["Back squat",3,"5-8",180],["Barbell overhead press",3,"6-8",120],["Barbell curl",2,"10-12",75],["Glute bridge",2,"12-15",60]]},{"focus":"Paused pull and hinge volume","offset":4,"ex":[["Pause deadlift",3,"4-6",180,"Use a lighter load, pause just off floor."],["Barbell glute bridge",2,"8-10",120],["Close-grip bench press",3,"6-10",120],["Barbell row",2,"8-12",90]]}]},
{"slug":"gym-log-4-day-dumbbell-home-muscle","name":"Gym Log 4-Day Dumbbell Home Muscle","category":"Gym Log Originals","days":4,"level":"Intermediate","goal":"Home hypertrophy with a compact upper/lower split","equipment":"Dumbbells, stable bench and floor space","duration":"4 weeks · 16 sessions · about 35–50 minutes per session","progression":"Use adjustable dumbbells if available. Keep two rest days between sessions for the same body region; progress reps before weight. Weeks 1–3: add reps before adding the smallest practical load increment while respecting effort targets. Week 4: reduce sets and load as needed; leave at least 4 reps in reserve on resistance movements.","sessions":[{"focus":"Upper A","offset":0,"ex":[["Dumbbell bench press",3,"8-12",120],["Single-arm dumbbell row",3,"8-12",90,"Per side."],["Dumbbell lateral raise",3,"12-18",60],["Overhead triceps extension (dumbbell)",2,"10-15",60]]},{"focus":"Lower A","offset":1,"ex":[["Dumbbell goblet squat",3,"8-12",120],["Dumbbell Romanian deadlift",3,"8-12",120],["Dumbbell step-up",2,"8-10",90,"Per leg; use a sturdy low platform."],["Calf raise (standing)",3,"12-20",60]]},{"focus":"Upper B","offset":3,"ex":[["Dumbbell shoulder press (standing)",3,"8-12",120],["Chest-supported dumbbell row",3,"10-12",90],["Push-up",3,"8-15",75],["Hammer curl (dumbbell)",3,"10-15",60]]},{"focus":"Lower B","offset":4,"ex":[["Bulgarian split squat (dumbbell)",3,"8-12",120,"Per leg."],["Dumbbell hip thrust",3,"10-15",90],["Dumbbell Romanian deadlift",2,"10-12",120],["Plank (side)",2,"20-40 sec",45,"Per side."]]}]},
{"slug":"full-body-beginner-2-day","name":"Beginner Full Body 2-Day","category":"Beginners","days":2,"level":"Beginner","goal":"Strength and fitness","equipment":"Full gym","duration":"4 weeks · 8 sessions · about 35–45 minutes per session","progression":"Train on nonconsecutive days. Practice controlled range before adding load. Weeks 1–3: choose a load matching the prescribed effort, progress reps before the smallest practical load increase. Week 4: reduce sets and load as needed. For timed movements increase duration only within the target range.","sessions":[{"focus":"Foundations A","offset":0,"ex":[["Goblet squat",2,"8-12",120],["Machine chest press",2,"8-12",90],["Cable row (seated)",2,"10-12",90],["Dumbbell Romanian deadlift",2,"8-12",120],["Dead bug",2,"6-10",45,"Per side."]]},{"focus":"Foundations B","offset":3,"ex":[["Leg press",2,"10-12",120],["Cable lat pulldown",2,"8-12",90],["Dumbbell shoulder press",2,"8-12",90],["Glute bridge",2,"12-15",60],["Plank",2,"20-40 sec",45]]}]},
{"slug":"full-body-beginner-4-day","name":"Beginner Full Body 4-Day","category":"Beginners","days":4,"level":"Beginner","goal":"Strength and muscle","equipment":"Full gym","duration":"4 weeks · 16 sessions · about 25–40 minutes per session","progression":"Keep low set counts; rest on days 3, 6 and 7. If recovery is poor remove the fourth session. Weeks 1–3: choose a load matching the prescribed effort, progress reps before the smallest practical load increase. Week 4: reduce sets and load as needed. For timed movements increase duration only within the target range.","sessions":[{"focus":"A · squat and push","offset":0,"ex":[["Goblet squat",2,"8-12",90],["Dumbbell bench press",2,"8-12",90],["Cable row (seated)",2,"10-12",90]]},{"focus":"B · hinge and pull","offset":1,"ex":[["Dumbbell Romanian deadlift",2,"8-12",120],["Cable lat pulldown",2,"8-12",90],["Dumbbell shoulder press",2,"8-12",90]]},{"focus":"C · leg and chest","offset":3,"ex":[["Leg press",2,"10-12",90],["Machine chest press",2,"8-12",90],["Chest-supported dumbbell row",2,"10-12",90],["Dead bug",2,"6-10",45,"Per side."]]},{"focus":"D · movement practice","offset":4,"ex":[["Glute bridge",2,"12-15",60],["Incline push-up",2,"8-12",75],["Cable lat pulldown",2,"10-12",90],["Calf raise (standing)",2,"12-15",60]]}]},
{"slug":"upper-lower-beginner-3-day","name":"Beginner Upper Lower 3-Day","category":"Beginners","days":3,"level":"Beginner","goal":"Strength and muscle","equipment":"Full gym","duration":"4 weeks · 12 sessions · about 35–50 minutes per session","progression":"Two upper sessions and one lower session; rotate to two lower and one upper in the next block if desired. Weeks 1–3: choose a load matching the prescribed effort, progress reps before the smallest practical load increase. Week 4: reduce sets and load as needed. For timed movements increase duration only within the target range.","sessions":[{"focus":"Upper A","offset":0,"ex":[["Dumbbell bench press",3,"8-12",120],["Cable row (seated)",3,"10-12",90],["Dumbbell lateral raise",2,"12-15",60],["Cable triceps pushdown",2,"10-15",60]]},{"focus":"Lower","offset":2,"ex":[["Leg press",3,"8-12",120],["Dumbbell Romanian deadlift",3,"8-12",120],["Hamstring curl (seated machine)",2,"10-15",75],["Calf raise (standing)",2,"12-15",60]]},{"focus":"Upper B","offset":4,"ex":[["Cable lat pulldown",3,"8-12",90],["Machine chest press",3,"8-12",90],["Dumbbell shoulder press",2,"8-12",90],["Hammer curl (dumbbell)",2,"10-15",60]]}]},
{"slug":"beginner-machine-full-body","name":"Beginner Machine Full Body","category":"Beginners","days":3,"level":"Beginner","goal":"Strength and fitness","equipment":"Machines","duration":"4 weeks · 12 sessions · about 35–45 minutes per session","progression":"Adjust seat and pad positions. Maintain controlled range and avoid painful movements. Weeks 1–3: choose a load matching the prescribed effort, progress reps before the smallest practical load increase. Week 4: reduce sets and load as needed. For timed movements increase duration only within the target range.","sessions":[{"focus":"Machine A","offset":0,"ex":[["Leg press",2,"10-12",120],["Machine chest press",2,"8-12",90],["Machine row",2,"10-12",90],["Hamstring curl (seated machine)",2,"10-15",75]]},{"focus":"Machine B","offset":2,"ex":[["Hack squat (machine)",2,"8-12",120],["Machine lat pulldown",2,"10-12",90],["Pec deck fly",2,"10-15",75],["Hip thrust (machine)",2,"10-12",90]]},{"focus":"Machine C","offset":4,"ex":[["Leg press",2,"10-12",120],["Machine chest press",2,"10-12",90],["Machine high row",2,"10-12",90],["Calf raise (seated machine)",2,"12-15",60]]}]},
{"slug":"beginner-cable-full-body","name":"Beginner Cable Full Body","category":"Beginners","days":3,"level":"Beginner","goal":"Strength and muscle","equipment":"Cable gym","duration":"4 weeks · 12 sessions · about 35–50 minutes per session","progression":"Use adjustable pulleys and stable stance. Check attachments and start lightly. Weeks 1–3: choose a load matching the prescribed effort, progress reps before the smallest practical load increase. Week 4: reduce sets and load as needed. For timed movements increase duration only within the target range.","sessions":[{"focus":"Cable A","offset":0,"ex":[["Pull-through (cable)",3,"10-12",90],["Cable row (seated)",3,"10-12",90],["Cable fly",2,"10-15",75],["Air squat",2,"10-15",75]]},{"focus":"Cable B","offset":2,"ex":[["Reverse lunge",2,"8-12",90,"Per leg; bodyweight."],["Cable lat pulldown",3,"8-12",90],["Cable lateral raise",2,"12-15",60,"Per arm."],["Cable crunch",2,"10-15",60]]},{"focus":"Cable C","offset":4,"ex":[["Pull-through (cable)",3,"10-12",90],["Incline push-up",3,"8-12",90],["One-arm row (cable)",3,"10-12",90,"Per arm."],["Cable triceps pushdown",2,"10-15",60],["Cable pallof press",2,"8-12",60,"Per side."]]}]},
{"slug":"novice-powerbuilding-3-day","name":"Novice Powerbuilding 3-Day","category":"Powerbuilding","days":3,"level":"Beginner","goal":"Strength and muscle","equipment":"Full gym","duration":"4 weeks · 12 sessions · about 45–60 minutes per session","progression":"Alternate compound practice and moderate-rep assistance; use safeties and avoid maximal efforts. Weeks 1–3: choose a load matching the prescribed effort, progress reps before the smallest practical load increase. Week 4: reduce sets and load as needed. For timed movements increase duration only within the target range.","sessions":[{"focus":"Squat and chest","offset":0,"ex":[["Back squat",3,"5-7",150],["Barbell bench press",3,"6-8",150],["Cable row (seated)",3,"10-12",90],["Dumbbell lateral raise",2,"12-15",60]]},{"focus":"Hinge and back","offset":2,"ex":[["Barbell deadlift",2,"4-6",180],["Cable lat pulldown",3,"8-12",120],["Dumbbell shoulder press",3,"8-12",90],["Hamstring curl (seated machine)",2,"10-15",75]]},{"focus":"Volume","offset":4,"ex":[["Leg press",3,"10-12",120],["Incline dumbbell bench press",3,"8-12",120],["Chest-supported dumbbell row",3,"8-12",90],["Cable triceps pushdown",2,"10-15",60],["Hammer curl (dumbbell)",2,"10-15",60]]}]},
{"slug":"women-glute-hypertrophy-3-day","name":"Women Glute Hypertrophy 3-Day","category":"Hypertrophy","days":3,"level":"All Levels","goal":"Glute and lower-body development","equipment":"Full gym","duration":"4 weeks · 12 sessions · about 45–60 minutes per session","progression":"Glute-focused routine suitable for any lifter with these goals. Space sessions apart and adjust volume to recovery. Weeks 1–3: choose a load matching the prescribed effort, progress reps before the smallest practical load increase. Week 4: reduce sets and load as needed. For timed movements increase duration only within the target range.","sessions":[{"focus":"Glutes · hip extension","offset":0,"ex":[["Barbell hip thrust",3,"8-12",150],["Leg press",3,"10-12",120],["Cable kickback",2,"12-15",60,"Per leg."],["Dumbbell bench press",2,"8-12",90]]},{"focus":"Glutes · unilateral","offset":2,"ex":[["Bulgarian split squat (dumbbell)",3,"8-12",120,"Per leg."],["Cable lat pulldown",3,"8-12",90],["Hamstring curl (seated machine)",2,"10-15",75],["Standing hip abduction (cable)",2,"12-15",60,"Per side."]]},{"focus":"Glutes · hinge","offset":4,"ex":[["Dumbbell Romanian deadlift",3,"8-12",150],["Hip thrust (machine)",3,"10-15",120],["Dumbbell step-up",2,"8-12",90,"Per leg."],["Cable row (seated)",2,"10-12",90]]}]},
{"slug":"women-glute-hypertrophy-4-day","name":"Women Glute Hypertrophy 4-Day","category":"Hypertrophy","days":4,"level":"Intermediate","goal":"Glute and lower-body development","equipment":"Full gym","duration":"4 weeks · 16 sessions · about 45–65 minutes per session","progression":"Two lower and two upper sessions, suitable for any lifter. Keep two rest days between similar lower sessions. Weeks 1–3: choose a load matching the prescribed effort, progress reps before the smallest practical load increase. Week 4: reduce sets and load as needed. For timed movements increase duration only within the target range.","sessions":[{"focus":"Lower A · glute and quad","offset":0,"ex":[["Barbell hip thrust",3,"6-10",150],["Back squat",3,"8-10",150],["Leg extension (machine)",2,"12-15",75],["Standing hip abduction (cable)",2,"12-15",60,"Per side."]]},{"focus":"Upper A","offset":1,"ex":[["Machine chest press",3,"8-12",120],["Cable row (seated)",3,"8-12",90],["Dumbbell lateral raise",2,"12-15",60],["Cable triceps pushdown",2,"10-15",60]]},{"focus":"Lower B · glute and hamstring","offset":3,"ex":[["Dumbbell Romanian deadlift",3,"8-12",150],["Hip thrust (machine)",3,"10-15",120],["Reverse lunge (dumbbell)",2,"8-12",120,"Per leg."],["Hamstring curl (seated machine)",2,"10-15",75]]},{"focus":"Upper B","offset":4,"ex":[["Cable lat pulldown",3,"8-12",120],["Incline dumbbell bench press",3,"8-12",120],["Chest-supported dumbbell row",2,"10-12",90],["Hammer curl (dumbbell)",2,"10-15",60]]}]},
{"slug":"over-60-strength-2-day","name":"Over 60 Strength 2-Day","category":"Strength","days":2,"level":"All Levels","goal":"Strength and mobility","equipment":"Full gym","duration":"4 weeks · 8 sessions · about 30–45 minutes per session","progression":"Use comfortable ranges, stable support and moderate effort. General fitness, not rehabilitation; adapt to individual ability. Weeks 1–3: choose a load matching the prescribed effort, progress reps before the smallest practical load increase. Week 4: reduce sets and load as needed. For timed movements increase duration only within the target range.","sessions":[{"focus":"Stable full body A","offset":0,"ex":[["Leg press",2,"8-12",120],["Machine chest press",2,"8-12",90],["Machine row",2,"10-12",90],["Calf raise (standing)",2,"10-15",75,"Hold a stable support."]]},{"focus":"Stable full body B","offset":3,"ex":[["Leg press",2,"10-12",120],["Machine lat pulldown",2,"8-12",90],["Hamstring curl (seated machine)",2,"10-12",90],["Glute bridge",2,"10-12",75,"Only if getting to and from floor is comfortable."]]}]},
{"slug":"hotel-dumbbell-3-day","name":"Hotel Dumbbell 3-Day","category":"Home & Bodyweight","days":3,"level":"All Levels","goal":"Strength and fitness","equipment":"Dumbbells","duration":"4 weeks · 12 sessions · about 25–40 minutes per session","progression":"Dumbbells and floor space only; keep effort moderate during travel. Weeks 1–3: choose a load matching the prescribed effort, progress reps before the smallest practical load increase. Week 4: reduce sets and load as needed. For timed movements increase duration only within the target range.","sessions":[{"focus":"Floor press and squat","offset":0,"ex":[["Dumbbell goblet squat",3,"8-12",90],["Floor press (dumbbell)",3,"8-12",90],["Single-arm dumbbell row",3,"10-12",90,"Per side."]]},{"focus":"Hinge and shoulders","offset":2,"ex":[["Dumbbell Romanian deadlift",3,"8-12",120],["Dumbbell shoulder press (standing)",3,"8-12",90],["Reverse lunge (dumbbell)",2,"8-10",90,"Per leg."],["Plank",2,"20-40 sec",45]]},{"focus":"Maintenance","offset":4,"ex":[["Dumbbell goblet squat",2,"10-15",90],["Dumbbell row",3,"10-12",90],["Push-up",2,"6-12",75],["Hammer curl (dumbbell)",2,"10-15",60]]}]},
{"slug":"travel-workout-2-day","name":"Travel Workout 2-Day","category":"General Fitness","days":2,"level":"All Levels","goal":"Fitness and consistency","equipment":"Minimal equipment","duration":"4 weeks · 8 sessions · about 20–30 minutes per session","progression":"Use a sturdy wall or counter for incline push-ups; no gym required. Prioritize consistency over records. Weeks 1–3: choose a load matching the prescribed effort, progress reps before the smallest practical load increase. Week 4: reduce sets and load as needed. For timed movements increase duration only within the target range.","sessions":[{"focus":"Travel A","offset":0,"ex":[["Air squat",3,"12-18",75],["Incline push-up",3,"8-15",75],["Glute bridge",2,"12-15",60],["Dead bug",2,"8-10",45,"Per side."]]},{"focus":"Travel B","offset":3,"ex":[["Reverse lunge",3,"8-12",75,"Per leg."],["Push-up",3,"6-12",75,"Use incline if needed."],["Calf raise (standing)",2,"15-20",60],["Plank (side)",2,"20-30 sec",45,"Per side."]]}]},
{"slug":"resistance-band-full-body","name":"Resistance Band Full Body","category":"Home & Bodyweight","days":3,"level":"All Levels","goal":"Strength and fitness","equipment":"Resistance bands","duration":"4 weeks · 12 sessions · about 25–40 minutes per session","progression":"Inspect bands and avoid unverified anchors. Adjust band tension to match effort. Weeks 1–3: choose a load matching the prescribed effort, progress reps before the smallest practical load increase. Week 4: reduce sets and load as needed. For timed movements increase duration only within the target range.","sessions":[{"focus":"Band A","offset":0,"ex":[["Air squat",3,"10-15",75],["Band pull-apart",3,"12-20",60],["Push-up",3,"6-12",75],["Good morning (band)",2,"10-15",75]]},{"focus":"Band B","offset":2,"ex":[["Reverse lunge",3,"8-12",75,"Per leg."],["Banded lateral walk",2,"10-15",60,"Each direction."],["Incline push-up",3,"8-15",75],["Banded face pull",2,"12-15",75,"Use properly installed anchor or substitute band pull-apart."]]},{"focus":"Band C","offset":4,"ex":[["Good morning (band)",3,"10-15",75],["Band pull-apart",3,"12-20",60],["Glute bridge",3,"12-15",60],["Plank",2,"20-40 sec",45]]}]},
{"slug":"gym-log-2-day-squat-strength","name":"Gym Log 2-Day Squat Strength","category":"Gym Log Originals","days":2,"level":"Intermediate","goal":"Squat strength and technique with balanced upper training","equipment":"Barbell rack, bench, plates","duration":"4 weeks · 8 sessions · about 45–60 minutes per session","progression":"Use safeties and at least two days between sessions. Weeks 1–3: choose a load matching the prescribed effort, progress reps before the smallest practical load increase. Week 4: reduce sets and load as needed. For timed movements increase duration only within the target range.","sessions":[{"focus":"Squat strength","offset":0,"ex":[["Back squat",4,"4-6",180],["Barbell bench press",3,"6-8",150],["Barbell row",3,"8-10",120]]},{"focus":"Squat technique","offset":3,"ex":[["Pause squat",3,"5-7",150],["Barbell deadlift",2,"4-6",180],["Barbell overhead press",3,"6-10",120],["Plank",2,"30-45 sec",45]]}]},
{"slug":"gym-log-3-day-pull-up-base","name":"Gym Log 3-Day Pull-Up Base","category":"Gym Log Originals","days":3,"level":"Beginner","goal":"Build pulling strength and controlled bodyweight skill","equipment":"Pull-up bar, assisted pull-up machine, full gym","duration":"4 weeks · 12 sessions · about 35–50 minutes per session","progression":"Use sufficient assistance for controlled reps. Reduce assistance only after reaching the rep target with reserve. Weeks 1–3: choose a load matching the prescribed effort, progress reps before the smallest practical load increase. Week 4: reduce sets and load as needed. For timed movements increase duration only within the target range.","sessions":[{"focus":"Vertical pull","offset":0,"ex":[["Pull-up (assisted)",3,"5-8",120],["Dumbbell bench press",3,"8-12",90],["Leg press",3,"8-12",120],["Plank",2,"20-40 sec",45]]},{"focus":"Upper back","offset":2,"ex":[["Cable lat pulldown",3,"8-12",120],["Cable row (seated)",3,"10-12",90],["Dumbbell Romanian deadlift",3,"8-12",120],["Hammer curl (dumbbell)",2,"10-15",75]]},{"focus":"Pull-up practice","offset":4,"ex":[["Pull-up (assisted)",3,"6-10",120],["Machine chest press",3,"8-12",90],["Goblet squat",3,"8-12",90],["Cable face pull",2,"12-15",60]]}]},
{"slug":"gym-log-3-day-push-up-foundations","name":"Gym Log 3-Day Push-Up Foundations","category":"Gym Log Originals","days":3,"level":"Beginner","goal":"Progressive push-up skill and balanced bodyweight strength","equipment":"Floor space, sturdy counter, resistance band","duration":"4 weeks · 12 sessions · about 25–40 minutes per session","progression":"Choose incline height or floor variation that allows controlled repetitions with reserve. Reduce incline gradually; avoid training to failure. Weeks 1–3: choose a load matching the prescribed effort, progress reps before the smallest practical load increase. Week 4: reduce sets and load as needed. For timed movements increase duration only within the target range.","sessions":[{"focus":"Push-up practice A","offset":0,"ex":[["Incline push-up",3,"6-12",90],["Air squat",3,"10-15",75],["Band pull-apart",3,"12-20",60],["Dead bug",2,"8-10",45,"Per side."]]},{"focus":"Trunk and legs","offset":2,"ex":[["Push-up",2,"5-10",90,"Use incline if needed."],["Reverse lunge",3,"8-12",75,"Per leg."],["Glute bridge",3,"10-15",60],["Plank",2,"20-40 sec",45]]},{"focus":"Push-up practice B","offset":4,"ex":[["Incline push-up",3,"8-15",90],["Band pull-apart",3,"12-20",60],["Air squat",3,"12-18",75],["Plank (side)",2,"20-30 sec",45,"Per side."]]}]},
{"slug":"gym-log-4-day-shoulder-arm-emphasis","name":"Gym Log 4-Day Shoulder and Arm Emphasis","category":"Gym Log Originals","days":4,"level":"Intermediate","goal":"Shoulder and arm hypertrophy with balanced maintenance training","equipment":"Full gym","duration":"4 weeks · 16 sessions · about 40–60 minutes per session","progression":"Keep shoulder and elbow movements pain-free. Maintain lower-body training and avoid excessive isolation volume if recovery suffers. Weeks 1–3: choose a load matching the prescribed effort, progress reps before the smallest practical load increase. Week 4: reduce sets and load as needed. For timed movements increase duration only within the target range.","sessions":[{"focus":"Upper A","offset":0,"ex":[["Dumbbell shoulder press",3,"8-12",120],["Cable row (seated)",3,"8-12",90],["Dumbbell lateral raise",3,"12-18",60],["Cable triceps pushdown",3,"10-15",60],["Hammer curl (dumbbell)",3,"10-15",60]]},{"focus":"Lower","offset":1,"ex":[["Back squat",3,"6-10",150],["Dumbbell Romanian deadlift",3,"8-12",120],["Leg press",2,"10-12",90],["Hamstring curl (seated machine)",2,"10-15",75]]},{"focus":"Upper B","offset":3,"ex":[["Incline dumbbell bench press",3,"8-12",120],["Cable lat pulldown",3,"8-12",90],["Cable face pull",3,"12-15",60],["Dumbbell lateral raise",2,"12-18",60]]},{"focus":"Arms and trunk","offset":5,"ex":[["EZ-bar curl",3,"8-12",90],["Overhead triceps extension (cable)",3,"10-15",75],["Incline dumbbell curl",2,"10-15",60],["Cable triceps pushdown",2,"12-15",60],["Plank",2,"30-45 sec",45]]}]},
{"slug":"home-dumbbell-2-day","name":"Home Dumbbell 2-Day","category":"Home & Bodyweight","days":2,"level":"All Levels","goal":"Strength and muscle","equipment":"Dumbbells","duration":"4 weeks · 8 sessions · about 30–45 minutes per session","progression":"Two nonconsecutive days; dumbbells and floor space. Weeks 1–3: add reps before load, matching the prescribed effort. Week 4 reduces sets and effort. For timed work progress duration only within the target range.","sessions":[{"focus":"Squat and push","offset":0,"ex":[["Dumbbell goblet squat",3,"8-12",120],["Floor press (dumbbell)",3,"8-12",90],["Single-arm dumbbell row",3,"8-12",90,"Per side."],["Dumbbell Romanian deadlift",2,"10-12",120]]},{"focus":"Hinge and press","offset":3,"ex":[["Dumbbell Romanian deadlift",3,"8-12",120],["Reverse lunge (dumbbell)",2,"8-10",90,"Per leg."],["Dumbbell shoulder press (standing)",3,"8-12",90],["Dumbbell row",3,"10-12",90],["Dead bug",2,"8-10",45,"Per side."]]}]},
{"slug":"home-dumbbell-3-day","name":"Home Dumbbell 3-Day","category":"Home & Bodyweight","days":3,"level":"All Levels","goal":"Strength and muscle","equipment":"Dumbbells","duration":"4 weeks · 12 sessions · about 35–45 minutes per session","progression":"Train on nonconsecutive days. No bench required. Weeks 1–3: add reps before load, matching the prescribed effort. Week 4 reduces sets and effort. For timed work progress duration only within the target range.","sessions":[{"focus":"Full body A","offset":0,"ex":[["Dumbbell goblet squat",3,"8-12",120],["Floor press (dumbbell)",3,"8-12",90],["Single-arm dumbbell row",3,"8-12",90,"Per side."],["Dumbbell lateral raise",2,"12-15",60]]},{"focus":"Full body B","offset":2,"ex":[["Dumbbell Romanian deadlift",3,"8-12",120],["Dumbbell shoulder press (standing)",3,"8-12",90],["Reverse lunge (dumbbell)",2,"8-12",90,"Per leg."],["Hammer curl (dumbbell)",2,"10-15",60]]},{"focus":"Full body C","offset":4,"ex":[["Dumbbell goblet squat",3,"10-15",90],["Push-up",3,"6-12",90],["Dumbbell row",3,"10-12",90],["Dumbbell glute bridge",2,"12-15",75],["Plank",2,"20-40 sec",45]]}]},
{"slug":"home-dumbbell-5-day","name":"Home Dumbbell 5-Day","category":"Home & Bodyweight","days":5,"level":"Intermediate","goal":"Muscle building","equipment":"Dumbbells","duration":"4 weeks · 20 sessions · about 30–45 minutes per session","progression":"Push/pull/lower/upper/lower split, rest on days 4 and 7. Weeks 1–3: add reps before load, matching the prescribed effort. Week 4 reduces sets and effort. For timed work progress duration only within the target range.","sessions":[{"focus":"Push","offset":0,"ex":[["Floor press (dumbbell)",3,"8-12",120],["Dumbbell shoulder press (standing)",3,"8-12",90],["Dumbbell lateral raise",3,"12-18",60],["Overhead triceps extension (dumbbell)",2,"10-15",60]]},{"focus":"Pull","offset":1,"ex":[["Single-arm dumbbell row",4,"8-12",90,"Per side."],["Dumbbell rear delt fly",3,"12-15",60],["Hammer curl (dumbbell)",3,"10-15",60]]},{"focus":"Lower squat","offset":2,"ex":[["Dumbbell goblet squat",4,"8-12",120],["Reverse lunge (dumbbell)",3,"8-12",90,"Per leg."],["Calf raise (standing)",3,"12-20",60]]},{"focus":"Upper","offset":4,"ex":[["Floor press (dumbbell)",3,"10-12",90],["Dumbbell row",3,"10-12",90],["Dumbbell lateral raise",2,"12-18",60],["Bicep curl (dumbbell)",2,"10-15",60]]},{"focus":"Lower hinge","offset":5,"ex":[["Dumbbell Romanian deadlift",4,"8-12",120],["Dumbbell glute bridge",3,"10-15",90],["Dumbbell lunge",2,"8-12",90,"Per leg."],["Plank (side)",2,"20-40 sec",45,"Per side."]]}]},
{"slug":"resistance-band-upper-lower","name":"Resistance Band Upper Lower","category":"Home & Bodyweight","days":4,"level":"All Levels","goal":"Strength and muscle","equipment":"Resistance bands","duration":"4 weeks · 16 sessions · about 25–40 minutes per session","progression":"Inspect bands. Use a secure manufacturer-approved anchor or substitute pull-aparts. Weeks 1–3: add reps before load, matching the prescribed effort. Week 4 reduces sets and effort. For timed work progress duration only within the target range.","sessions":[{"focus":"Upper A","offset":0,"ex":[["Push-up",3,"6-12",90],["Band pull-apart",3,"12-20",60],["Banded face pull",2,"12-15",60,"Secure anchor only."],["Dead bug (banded)",2,"8-10",45,"Per side."]]},{"focus":"Lower A","offset":1,"ex":[["Air squat",3,"12-18",75],["Banded good morning",3,"10-15",90],["Banded lateral walk",2,"10-15",60,"Each direction."],["Calf raise (standing)",2,"12-20",60]]},{"focus":"Upper B","offset":3,"ex":[["Incline push-up",3,"8-15",75],["Band pull-apart",3,"12-20",60],["External rotation (band)",2,"12-15",60,"Per side; light resistance."],["Plank",2,"20-40 sec",45]]},{"focus":"Lower B","offset":4,"ex":[["Reverse lunge",3,"8-12",90,"Per leg."],["Glute bridge",3,"12-15",75],["Glute kickback (band)",2,"12-15",60,"Per leg."],["Good morning (band)",2,"10-15",75]]}]},
{"slug":"no-equipment-5-day","name":"No Equipment 5-Day","category":"Home & Bodyweight","days":5,"level":"Intermediate","goal":"Fitness and conditioning","equipment":"Bodyweight","duration":"4 weeks · 20 sessions · about 20–35 minutes per session","progression":"Alternate harder and lighter days. No equipment means limited pulling options. Weeks 1–3: add reps before load, matching the prescribed effort. Week 4 reduces sets and effort. For timed work progress duration only within the target range.","sessions":[{"focus":"Legs","offset":0,"ex":[["Air squat",3,"12-20",75],["Reverse lunge",3,"8-12",75,"Per leg."],["Calf raise (standing)",3,"15-20",60]]},{"focus":"Push and core","offset":1,"ex":[["Push-up",3,"6-12",90],["Pike push-up",2,"5-10",90],["Dead bug",2,"8-10",45,"Per side."]]},{"focus":"Easy trunk and hips","offset":2,"ex":[["Glute bridge",2,"12-15",60],["Bird dog",2,"8-10",45,"Per side."],["Plank (side)",2,"20-30 sec",45,"Per side."]]},{"focus":"Full body","offset":4,"ex":[["Air squat",3,"10-15",75],["Incline push-up",3,"8-15",75,"Sturdy wall or counter."],["Glute bridge (single-leg)",2,"8-12",60,"Per side."]]},{"focus":"Conditioning","offset":5,"ex":[["Air squat",2,"12-18",60],["Reverse lunge",2,"8-10",60,"Per leg."],["Plank jacks",2,"15-25 sec",60,"Step feet out if needed."],["Plank",2,"20-40 sec",45]]}]},
{"slug":"general-fitness-2-day","name":"General Fitness 2-Day","category":"General Fitness","days":2,"level":"All Levels","goal":"Fitness and consistency","equipment":"Full gym","duration":"4 weeks · 8 sessions · about 40–55 minutes per session","progression":"Two nonconsecutive full-body days with conversational-pace cardio. Weeks 1–3: add reps before load, matching the prescribed effort. Week 4 reduces sets and effort. For timed work progress duration only within the target range.","sessions":[{"focus":"Full body and bike","offset":0,"ex":[["Leg press",3,"8-12",120],["Machine chest press",3,"8-12",90],["Cable row (seated)",3,"10-12",90],["Cycling (stationary bike)",1,"10-15 min",60,"Comfortable conversational pace."]]},{"focus":"Full body and walk","offset":3,"ex":[["Dumbbell Romanian deadlift",3,"8-12",120],["Cable lat pulldown",3,"8-12",90],["Dumbbell shoulder press",2,"8-12",90],["Treadmill walk",1,"10-15 min",60,"Comfortable conversational pace."]]}]},
{"slug":"masters-strength-3-day","name":"Masters Strength 3-Day","category":"Strength","days":3,"level":"All Levels","goal":"Strength and consistency","equipment":"Full gym","duration":"4 weeks · 12 sessions · about 35–55 minutes per session","progression":"Use stable technique, conservative loading and recovery days. Adjust to individual tolerance. Weeks 1–3: add reps before load, matching the prescribed effort. Week 4 reduces sets and effort. For timed work progress duration only within the target range.","sessions":[{"focus":"Squat and push","offset":0,"ex":[["Goblet squat",3,"6-10",150],["Dumbbell bench press",3,"8-12",120],["Cable row (seated)",3,"8-12",90],["Dead bug",2,"8-10",45,"Per side."]]},{"focus":"Hinge and pull","offset":2,"ex":[["Dumbbell Romanian deadlift",3,"8-10",150],["Cable lat pulldown",3,"8-12",120],["Machine chest press",2,"10-12",90],["Calf raise (standing)",2,"12-15",60]]},{"focus":"Full body","offset":4,"ex":[["Leg press",3,"8-12",120],["Dumbbell shoulder press",2,"8-12",90],["Chest-supported dumbbell row",3,"10-12",90],["Hamstring curl (seated machine)",2,"10-15",75]]}]},
{"slug":"strength-mobility-3-day","name":"Strength + Mobility 3-Day","category":"General Fitness","days":3,"level":"All Levels","goal":"Strength and mobility","equipment":"Full gym","duration":"4 weeks · 12 sessions · about 35–50 minutes per session","progression":"Strength through comfortable ranges and controlled movement practice; no forced stretching. Weeks 1–3: add reps before load, matching the prescribed effort. Week 4 reduces sets and effort. For timed work progress duration only within the target range.","sessions":[{"focus":"Squat and trunk","offset":0,"ex":[["Goblet squat",3,"8-12",120],["Dumbbell bench press",3,"8-12",90],["Cable row (seated)",2,"10-12",90],["Bird dog",2,"8-10",45,"Per side; slow reach."]]},{"focus":"Hinge and shoulder","offset":2,"ex":[["Dumbbell Romanian deadlift",3,"8-12",120],["Cable lat pulldown",3,"8-12",90],["Dumbbell shoulder press",2,"8-12",90],["External rotation (band)",2,"12-15",60,"Per side; light resistance."]]},{"focus":"Unilateral and core","offset":4,"ex":[["Reverse lunge (dumbbell)",3,"8-10",120,"Per leg."],["Incline push-up",3,"8-12",90],["Chest-supported dumbbell row",3,"10-12",90],["Dead bug",2,"8-10",45,"Per side."],["Plank (side)",2,"20-30 sec",45,"Per side."]]}]},
{"slug":"novice-powerbuilding-4-day","name":"Novice Powerbuilding 4-Day","category":"Powerbuilding","days":4,"level":"Beginner","goal":"Strength and muscle","equipment":"Full gym","duration":"4 weeks · 16 sessions · about 40–55 minutes per session","progression":"Practice compounds with safeties and no grinding. Rest days 3, 6 and 7. Weeks 1–3: add reps within the range before a small load increase. Week 4: reduce volume and effort. For timed work, increase duration only within the target range.","sessions":[{"focus":"Upper strength","offset":0,"ex":[["Barbell bench press",3,"5-7",150],["Cable row (seated)",3,"8-12",90],["Dumbbell shoulder press",2,"8-12",90],["Cable triceps pushdown",2,"10-15",60]]},{"focus":"Lower strength","offset":1,"ex":[["Back squat",3,"5-7",150],["Dumbbell Romanian deadlift",2,"8-10",120],["Leg press",2,"10-12",90],["Calf raise (standing)",2,"12-15",60]]},{"focus":"Upper muscle","offset":3,"ex":[["Incline dumbbell bench press",3,"8-12",120],["Cable lat pulldown",3,"8-12",90],["Dumbbell lateral raise",2,"12-15",60],["Hammer curl (dumbbell)",2,"10-15",60]]},{"focus":"Lower hinge","offset":4,"ex":[["Barbell deadlift",2,"4-6",180],["Goblet squat",3,"8-12",90],["Hamstring curl (seated machine)",2,"10-15",75],["Plank",2,"20-40 sec",45]]}]},
{"slug":"intermediate-powerbuilding-3-day","name":"Intermediate Powerbuilding 3-Day","category":"Powerbuilding","days":3,"level":"Intermediate","goal":"Strength and size","equipment":"Full gym","duration":"4 weeks · 12 sessions · about 50–65 minutes per session","progression":"Alternate the main lift focus. Leave a day between sessions; use safeties and avoid maximal attempts. Weeks 1–3: add reps within the range before a small load increase. Week 4: reduce volume and effort. For timed work, increase duration only within the target range.","sessions":[{"focus":"Squat focus","offset":0,"ex":[["Back squat",4,"4-6",180],["Barbell bench press",3,"6-8",150],["Cable row (seated)",3,"8-12",120],["Leg extension (machine)",2,"12-15",75]]},{"focus":"Bench focus","offset":2,"ex":[["Barbell bench press",4,"4-6",180],["Dumbbell Romanian deadlift",3,"8-10",120],["Cable lat pulldown",3,"8-12",90],["Dumbbell lateral raise",2,"12-18",60],["Cable triceps pushdown",2,"10-15",60]]},{"focus":"Deadlift focus","offset":4,"ex":[["Barbell deadlift",3,"3-5",210],["Leg press",3,"10-12",120],["Incline dumbbell bench press",3,"8-12",90],["Chest-supported dumbbell row",3,"8-12",90],["Hammer curl (dumbbell)",2,"10-15",60]]}]},
{"slug":"hypertrophy-beginner-3-day","name":"Beginner Hypertrophy 3-Day","category":"Hypertrophy","days":3,"level":"Beginner","goal":"Muscle building","equipment":"Full gym","duration":"4 weeks · 12 sessions · about 35–50 minutes per session","progression":"Keep movement practice consistent. No need to reach failure. Weeks 1–3: add reps within the range before a small load increase. Week 4: reduce volume and effort. For timed work, increase duration only within the target range.","sessions":[{"focus":"Full body A","offset":0,"ex":[["Leg press",3,"10-12",120],["Machine chest press",3,"8-12",90],["Cable row (seated)",3,"10-12",90],["Hamstring curl (seated machine)",2,"10-15",75]]},{"focus":"Full body B","offset":2,"ex":[["Goblet squat",3,"8-12",120],["Cable lat pulldown",3,"8-12",90],["Dumbbell shoulder press",2,"8-12",90],["Dumbbell hip thrust",2,"10-15",75]]},{"focus":"Full body C","offset":4,"ex":[["Dumbbell Romanian deadlift",3,"8-12",120],["Incline dumbbell bench press",3,"8-12",90],["Chest-supported dumbbell row",3,"10-12",90],["Calf raise (standing)",2,"12-18",60]]}]},
{"slug":"hypertrophy-beginner-4-day","name":"Beginner Hypertrophy 4-Day","category":"Hypertrophy","days":4,"level":"Beginner","goal":"Muscle building","equipment":"Full gym","duration":"4 weeks · 16 sessions · about 35–50 minutes per session","progression":"Alternate upper and lower sessions. Prioritize repeatable technique. Weeks 1–3: add reps within the range before a small load increase. Week 4: reduce volume and effort. For timed work, increase duration only within the target range.","sessions":[{"focus":"Upper A","offset":0,"ex":[["Machine chest press",3,"8-12",90],["Cable row (seated)",3,"10-12",90],["Dumbbell lateral raise",2,"12-15",60],["Cable triceps pushdown",2,"10-15",60]]},{"focus":"Lower A","offset":1,"ex":[["Leg press",3,"10-12",120],["Hamstring curl (seated machine)",3,"10-15",75],["Calf raise (standing)",2,"12-18",60]]},{"focus":"Upper B","offset":3,"ex":[["Cable lat pulldown",3,"8-12",90],["Incline dumbbell bench press",3,"8-12",90],["Dumbbell shoulder press",2,"8-12",90],["Hammer curl (dumbbell)",2,"10-15",60]]},{"focus":"Lower B","offset":4,"ex":[["Dumbbell Romanian deadlift",3,"8-12",120],["Goblet squat",3,"8-12",90],["Leg extension (machine)",2,"12-15",75],["Plank",2,"20-40 sec",45]]}]},
{"slug":"women-strength-3-day","name":"Women Strength 3-Day","category":"Strength","days":3,"level":"All Levels","goal":"Strength and muscle","equipment":"Full gym","duration":"4 weeks · 12 sessions · about 40–55 minutes per session","progression":"Suitable for any lifter seeking general strength. Train on nonconsecutive days. Weeks 1–3: add reps within the range before a small load increase. Week 4: reduce volume and effort. For timed work, increase duration only within the target range.","sessions":[{"focus":"Squat and push","offset":0,"ex":[["Back squat",3,"5-8",150],["Dumbbell bench press",3,"8-10",120],["Cable row (seated)",3,"8-12",90],["Dead bug",2,"8-10",45,"Per side."]]},{"focus":"Hinge and pull","offset":2,"ex":[["Barbell deadlift",2,"4-6",180],["Cable lat pulldown",3,"8-12",90],["Dumbbell shoulder press",3,"8-12",90],["Reverse lunge (dumbbell)",2,"8-10",90,"Per leg."]]},{"focus":"Full body volume","offset":4,"ex":[["Barbell hip thrust",3,"8-12",120],["Leg press",3,"8-12",120],["Incline dumbbell bench press",3,"8-12",90],["Chest-supported dumbbell row",3,"10-12",90]]}]},
{"slug":"no-equipment-3-day","name":"No Equipment 3-Day","category":"Home & Bodyweight","days":3,"level":"Beginner","goal":"Strength and fitness","equipment":"Bodyweight","duration":"4 weeks · 12 sessions · about 20–30 minutes per session","progression":"Use a sturdy counter or wall for incline push-ups. Improve leverage or range before adding difficulty. No-equipment training has limited pulling options. Weeks 1–3: add reps within the range before a small load increase. Week 4: reduce volume and effort. For timed work, increase duration only within the target range.","sessions":[{"focus":"Squat and push","offset":0,"ex":[["Air squat",3,"10-15",75],["Incline push-up",3,"6-12",75],["Glute bridge",2,"12-15",60],["Dead bug",2,"8-10",45,"Per side."]]},{"focus":"Unilateral and core","offset":2,"ex":[["Reverse lunge",3,"8-12",75,"Per leg."],["Push-up",3,"6-12",75,"Use incline if needed."],["Calf raise (standing)",2,"12-20",60],["Plank (side)",2,"20-30 sec",45,"Per side."]]},{"focus":"Hips and trunk","offset":4,"ex":[["Air squat",3,"12-18",75],["Glute bridge (single-leg)",2,"8-12",60,"Per leg."],["Incline push-up",3,"8-15",75],["Bird dog",2,"8-10",45,"Per side."]]}]},
{"slug":"gym-log-2-day-hip-hinge","name":"Gym Log 2-Day Hinge Strength","category":"Gym Log Originals","days":2,"level":"Intermediate","goal":"Hip hinge strength and balanced full-body training","equipment":"Full gym","duration":"4 weeks · 8 sessions · about 35–50 minutes per session","progression":"Two nonconsecutive sessions; improve hinge technique with moderate loads and reserve. Weeks 1–3: add reps within the range before a small load increase. Week 4: reduce volume and effort. For timed work, increase duration only within the target range.","sessions":[{"focus":"Hinge and push","offset":0,"ex":[["Dumbbell Romanian deadlift",3,"8-10",150],["Dumbbell bench press",3,"8-12",120],["Cable row (seated)",3,"10-12",90],["Hamstring curl (seated machine)",2,"10-15",75]]},{"focus":"Hinge and squat","offset":3,"ex":[["Barbell deadlift",3,"4-6",180],["Goblet squat",3,"8-12",120],["Cable lat pulldown",3,"8-12",90],["Barbell hip thrust",2,"10-12",120],["Plank",2,"30-45 sec",45]]}]},
{"slug":"gym-log-3-day-machine-hypertrophy","name":"Gym Log 3-Day Machine Hypertrophy","category":"Gym Log Originals","days":3,"level":"Intermediate","goal":"Machine-based muscle growth","equipment":"Machines","duration":"4 weeks · 12 sessions · about 40–55 minutes per session","progression":"Use stable machine setups and consistent range. No free weights required. Weeks 1–3: add reps within the range before a small load increase. Week 4: reduce volume and effort. For timed work, increase duration only within the target range.","sessions":[{"focus":"Horizontal emphasis","offset":0,"ex":[["Leg press",3,"10-15",120],["Machine chest press",3,"8-12",120],["Machine row",3,"8-12",90],["Pec deck fly",2,"12-15",75]]},{"focus":"Posterior emphasis","offset":2,"ex":[["Hip thrust (machine)",3,"8-12",120],["Hamstring curl (seated machine)",3,"10-15",90],["Machine lat pulldown",3,"8-12",90],["Calf raise (seated machine)",2,"12-18",60]]},{"focus":"Full body volume","offset":4,"ex":[["Hack squat (machine)",3,"8-12",120],["Machine chest press",3,"10-12",90],["Machine high row",3,"10-12",90],["Leg extension (machine)",2,"12-15",75]]}]},
{"slug":"advanced-powerbuilding-4-day","name":"Advanced Powerbuilding 4-Day","category":"Powerbuilding","days":4,"level":"Advanced","goal":"Strength and size","equipment":"Full gym","duration":"4 weeks · 16 sessions · about 55–75 minutes per session","progression":"Use safeties and conservative loading. Leave one full rest day between lower sessions. Weeks 1–3: add reps within the range before a small load increase, respecting effort targets. Week 4: reduce volume and effort. For timed work, increase duration only within the target range.","sessions":[{"focus":"Squat strength","offset":0,"ex":[["Back squat",4,"3-5",210],["Barbell hip thrust",3,"6-8",150],["Leg extension (machine)",3,"10-15",75],["Calf raise (standing)",3,"10-15",60]]},{"focus":"Bench strength","offset":1,"ex":[["Barbell bench press",4,"3-5",210],["Barbell row",4,"6-8",150],["Close-grip bench press",2,"8-10",120],["Cable face pull",3,"12-18",60]]},{"focus":"Deadlift and legs","offset":3,"ex":[["Barbell deadlift",3,"3-5",240],["Front squat",3,"6-8",150],["Hamstring curl (seated machine)",3,"10-15",75],["Plank",2,"30-45 sec",60]]},{"focus":"Upper hypertrophy","offset":4,"ex":[["Incline dumbbell bench press",3,"8-12",120],["Cable lat pulldown",3,"8-12",120],["Dumbbell shoulder press",3,"8-12",90],["Dumbbell lateral raise",3,"12-18",60],["Hammer curl (dumbbell)",2,"10-15",60],["Cable triceps pushdown",2,"10-15",60]]}]},
{"slug":"hypertrophy-intermediate-5-day","name":"Intermediate Hypertrophy 5-Day","category":"Hypertrophy","days":5,"level":"Intermediate","goal":"Muscle building","equipment":"Full gym","duration":"4 weeks · 20 sessions · about 40–60 minutes per session","progression":"Upper/lower followed by push/pull/legs, with rest on days 3 and 7. Adjust volume if recovery is poor. Weeks 1–3: add reps within the range before a small load increase, respecting effort targets. Week 4: reduce volume and effort. For timed work, increase duration only within the target range.","sessions":[{"focus":"Upper","offset":0,"ex":[["Dumbbell bench press",3,"8-12",120],["Chest-supported dumbbell row",3,"8-12",120],["Cable lat pulldown",3,"10-12",90],["Dumbbell lateral raise",2,"12-18",60]]},{"focus":"Lower","offset":1,"ex":[["Back squat",3,"6-10",150],["Dumbbell Romanian deadlift",3,"8-12",120],["Calf raise (standing)",3,"12-15",60]]},{"focus":"Push","offset":3,"ex":[["Incline dumbbell bench press",3,"8-12",120],["Dumbbell shoulder press",3,"8-12",90],["Cable fly",2,"12-15",60],["Cable triceps pushdown",3,"10-15",60]]},{"focus":"Pull","offset":4,"ex":[["Cable lat pulldown",3,"8-12",120],["Cable row (seated)",3,"10-12",90],["Cable face pull",2,"12-18",60],["Incline dumbbell curl",3,"10-15",60]]},{"focus":"Legs","offset":5,"ex":[["Leg press",3,"10-15",120],["Barbell hip thrust",3,"8-12",120],["Hamstring curl (seated machine)",3,"10-15",75],["Calf raise (seated machine)",3,"12-18",60]]}]},
{"slug":"women-strength-4-day","name":"Women Strength 4-Day","category":"Strength","days":4,"level":"Intermediate","goal":"Strength and muscle","equipment":"Full gym","duration":"4 weeks · 16 sessions · about 40–60 minutes per session","progression":"Balanced upper/lower strength training suitable for any lifter. Keep compound reps controlled. Weeks 1–3: add reps within the range before a small load increase, respecting effort targets. Week 4: reduce volume and effort. For timed work, increase duration only within the target range.","sessions":[{"focus":"Lower squat","offset":0,"ex":[["Back squat",3,"5-8",180],["Barbell hip thrust",3,"8-10",120],["Hamstring curl (seated machine)",2,"10-15",75],["Calf raise (standing)",2,"12-15",60]]},{"focus":"Upper press","offset":1,"ex":[["Barbell bench press",3,"5-8",150],["Cable row (seated)",3,"8-12",90],["Dumbbell shoulder press",2,"8-12",90],["Cable triceps pushdown",2,"10-15",60]]},{"focus":"Lower hinge","offset":3,"ex":[["Barbell deadlift",3,"4-6",180],["Reverse lunge (dumbbell)",3,"8-10",120,"Per leg."],["Leg extension (machine)",2,"10-15",75],["Dead bug",2,"8-10",45,"Per side."]]},{"focus":"Upper pull","offset":4,"ex":[["Pull-up (assisted)",3,"6-10",120],["Incline dumbbell bench press",3,"8-12",120],["Chest-supported dumbbell row",3,"8-12",90],["Dumbbell lateral raise",2,"12-18",60]]}]},
{"slug":"women-hypertrophy-4-day","name":"Women Hypertrophy 4-Day","category":"Hypertrophy","days":4,"level":"Intermediate","goal":"Muscle building","equipment":"Full gym","duration":"4 weeks · 16 sessions · about 45–60 minutes per session","progression":"Balanced muscle building with slightly more lower-body work, suitable for any lifter. Weeks 1–3: add reps within the range before a small load increase, respecting effort targets. Week 4: reduce volume and effort. For timed work, increase duration only within the target range.","sessions":[{"focus":"Glutes and quads","offset":0,"ex":[["Barbell hip thrust",4,"8-12",120],["Leg press",3,"10-15",120],["Reverse lunge (dumbbell)",2,"10-12",90,"Per leg."],["Leg extension (machine)",2,"12-15",75]]},{"focus":"Upper horizontal","offset":1,"ex":[["Dumbbell bench press",3,"8-12",120],["Cable row (seated)",3,"10-12",90],["Cable fly",2,"12-15",60],["Dumbbell lateral raise",3,"12-18",60]]},{"focus":"Hamstrings and glutes","offset":3,"ex":[["Dumbbell Romanian deadlift",3,"8-12",120],["Bulgarian split squat (dumbbell)",3,"8-12",120,"Per leg."],["Hamstring curl (seated machine)",3,"10-15",75],["Calf raise (standing)",2,"12-18",60]]},{"focus":"Upper vertical","offset":4,"ex":[["Cable lat pulldown",3,"8-12",120],["Dumbbell shoulder press",3,"8-12",90],["Cable face pull",2,"12-18",60],["Hammer curl (dumbbell)",2,"10-15",60],["Cable triceps pushdown",2,"10-15",60]]}]},
{"slug":"masters-strength-4-day","name":"Masters Strength 4-Day","category":"Strength","days":4,"level":"Intermediate","goal":"Strength and muscle","equipment":"Full gym","duration":"4 weeks · 16 sessions · about 35–50 minutes per session","progression":"Moderate volume and stable positions. Age does not dictate ability; adapt range and loading to individual tolerance. Weeks 1–3: add reps within the range before a small load increase, respecting effort targets. Week 4: reduce volume and effort. For timed work, increase duration only within the target range.","sessions":[{"focus":"Upper A","offset":0,"ex":[["Dumbbell bench press",3,"6-10",120],["Chest-supported dumbbell row",3,"8-12",90],["Dumbbell lateral raise",2,"12-15",60]]},{"focus":"Lower A","offset":1,"ex":[["Leg press",3,"8-12",120],["Dumbbell Romanian deadlift",3,"8-10",120],["Calf raise (standing)",2,"12-15",60]]},{"focus":"Upper B","offset":3,"ex":[["Cable lat pulldown",3,"8-12",90],["Machine chest press",3,"8-12",90],["Cable face pull",2,"12-15",60]]},{"focus":"Lower B","offset":4,"ex":[["Goblet squat",3,"8-12",120],["Hip thrust (machine)",3,"8-12",120],["Hamstring curl (seated machine)",2,"10-15",75],["Bird dog",2,"8-10",45,"Per side."]]}]},
{"slug":"adjustable-dumbbell-full-body","name":"Adjustable Dumbbell Full Body","category":"Home & Bodyweight","days":3,"level":"All Levels","goal":"Strength and fitness","equipment":"Dumbbells","duration":"4 weeks · 12 sessions · about 30–45 minutes per session","progression":"Use one adjustable dumbbell pair and floor space. Set weights securely before lifting. Weeks 1–3: add reps within the range before a small load increase, respecting effort targets. Week 4: reduce volume and effort. For timed work, increase duration only within the target range.","sessions":[{"focus":"Squat and floor press","offset":0,"ex":[["Dumbbell goblet squat",3,"8-12",120],["Floor press (dumbbell)",3,"8-12",90],["Single-arm dumbbell row",3,"8-12",90,"Per arm."],["Dumbbell lateral raise",2,"12-18",60]]},{"focus":"Hinge and overhead","offset":2,"ex":[["Dumbbell Romanian deadlift",3,"8-12",120],["Dumbbell shoulder press (standing)",3,"8-12",90],["Reverse lunge (dumbbell)",2,"8-12",90,"Per leg."],["Hammer curl (dumbbell)",2,"10-15",60]]},{"focus":"Full body volume","offset":4,"ex":[["Dumbbell deadlift",3,"10-12",120],["Dumbbell goblet squat",2,"12-15",90],["Floor press (dumbbell)",3,"10-15",90],["Dumbbell row",3,"10-15",90],["Plank",2,"20-40 sec",45]]}]},
{"slug":"travel-workout-3-day","name":"Travel Workout 3-Day","category":"General Fitness","days":3,"level":"All Levels","goal":"Fitness and consistency","equipment":"Minimal equipment","duration":"4 weeks · 12 sessions · about 20–30 minutes per session","progression":"Bodyweight and stable floor or wall space; prioritize consistency rather than load. Pulling options are limited without equipment. Weeks 1–3: add reps within the range before a small load increase, respecting effort targets. Week 4: reduce volume and effort. For timed work, increase duration only within the target range.","sessions":[{"focus":"Travel A","offset":0,"ex":[["Air squat",3,"12-18",75],["Incline push-up",3,"8-15",75,"Use a stable counter or wall."],["Glute bridge",3,"12-15",60],["Dead bug",2,"8-10",45,"Per side."]]},{"focus":"Travel B","offset":2,"ex":[["Reverse lunge",3,"8-12",75,"Per leg."],["Push-up",2,"6-12",75,"Use incline if needed."],["Calf raise (standing)",3,"12-20",60],["Plank (side)",2,"20-30 sec",45,"Per side."]]},{"focus":"Travel C","offset":4,"ex":[["Air squat",2,"15-20",75],["Incline push-up",3,"8-15",75],["Glute bridge (single-leg)",2,"8-12",60,"Per leg."],["Bird dog",2,"8-10",45,"Per side."]]}]},
{"slug":"general-fitness-3-day","name":"General Fitness 3-Day","category":"General Fitness","days":3,"level":"All Levels","goal":"Fitness and consistency","equipment":"Full gym","duration":"4 weeks · 12 sessions · about 35–50 minutes per session","progression":"Strength plus moderate conversational-pace aerobic work. The cardio targets are minutes, not reps. Weeks 1–3: add reps within the range before a small load increase, respecting effort targets. Week 4: reduce volume and effort. For timed work, increase duration only within the target range.","sessions":[{"focus":"Full body + bike","offset":0,"ex":[["Leg press",3,"8-12",120],["Machine chest press",3,"8-12",90],["Cable row (seated)",3,"10-12",90],["Cycling (stationary bike)",1,"10-15 min",60,"Easy to moderate conversational pace."]]},{"focus":"Full body + walk","offset":2,"ex":[["Dumbbell Romanian deadlift",3,"8-12",120],["Cable lat pulldown",3,"8-12",90],["Dumbbell shoulder press",2,"8-12",90],["Treadmill walk",1,"10-15 min",60,"Comfortable conversational pace."]]},{"focus":"Full body + trunk","offset":4,"ex":[["Goblet squat",3,"8-12",90],["Incline dumbbell bench press",3,"8-12",90],["Chest-supported dumbbell row",3,"10-12",90],["Plank",2,"20-40 sec",45],["Cycling (stationary bike)",1,"10-15 min",60,"Easy pace."]]}]},
{"slug":"gym-log-2-day-upper-focus","name":"Gym Log 2-Day Upper-Body Emphasis","category":"Gym Log Originals","days":2,"level":"Intermediate","goal":"Upper-body hypertrophy with lower-body maintenance","equipment":"Full gym","duration":"4 weeks · 8 sessions · about 35–50 minutes per session","progression":"Two full-body sessions with additional upper-body work, suitable for lifters with limited gym time. Weeks 1–3: add reps within the range before a small load increase, respecting effort targets. Week 4: reduce volume and effort. For timed work, increase duration only within the target range.","sessions":[{"focus":"Upper push and squat","offset":0,"ex":[["Barbell bench press",3,"6-10",150],["Cable row (seated)",3,"8-12",120],["Leg press",3,"8-12",120],["Dumbbell lateral raise",3,"12-18",60],["Cable triceps pushdown",2,"10-15",60]]},{"focus":"Upper pull and hinge","offset":3,"ex":[["Cable lat pulldown",3,"8-12",120],["Incline dumbbell bench press",3,"8-12",120],["Dumbbell Romanian deadlift",3,"8-12",120],["Chest-supported dumbbell row",2,"10-12",90],["Hammer curl (dumbbell)",2,"10-15",60]]}]},
{"slug":"gym-log-3-day-cable-and-dumbbell","name":"Gym Log 3-Day Cable & Dumbbell Strength","category":"Gym Log Originals","days":3,"level":"Intermediate","goal":"Balanced strength and hypertrophy in a compact gym","equipment":"Cable station and dumbbells","duration":"4 weeks · 12 sessions · about 35–50 minutes per session","progression":"For compact gyms with a cable station and dumbbells. Train on nonconsecutive days. Weeks 1–3: add reps within the range before a small load increase, respecting effort targets. Week 4: reduce volume and effort. For timed work, increase duration only within the target range.","sessions":[{"focus":"Squat and horizontal","offset":0,"ex":[["Dumbbell goblet squat",3,"8-12",120],["Floor press (dumbbell)",3,"8-12",90],["Cable row (seated)",3,"10-12",90],["Cable lateral raise",2,"12-18",60,"Per arm."]]},{"focus":"Hinge and vertical","offset":2,"ex":[["Dumbbell Romanian deadlift",3,"8-12",120],["Cable lat pulldown",3,"8-12",90],["Dumbbell shoulder press (standing)",3,"8-12",90],["Cable pallof press",2,"10-12",60,"Per side."]]},{"focus":"Unilateral and arms","offset":4,"ex":[["Reverse lunge (dumbbell)",3,"8-12",120,"Per leg."],["Cable fly",3,"10-15",75],["Single-arm dumbbell row",3,"10-12",90,"Per side."],["Cable triceps pushdown",2,"10-15",60],["Hammer curl (dumbbell)",2,"10-15",60]]}]},
{"slug":"gym-log-3-day-posterior-chain","name":"Gym Log 3-Day Posterior Chain","category":"Gym Log Originals","days":3,"level":"Intermediate","goal":"Glutes, hamstrings and back with balanced strength","equipment":"Full gym","duration":"4 weeks · 12 sessions · about 40–55 minutes per session","progression":"Posterior-chain emphasis with balanced pushing and pulling. No consecutive heavy hinge days. Weeks 1–3: add reps within the range before a small load increase, respecting effort targets. Week 4: reduce volume and effort. For timed work, increase duration only within the target range.","sessions":[{"focus":"Hip extension","offset":0,"ex":[["Barbell hip thrust",4,"6-10",150],["Dumbbell bench press",3,"8-12",90],["Cable row (seated)",3,"8-12",90],["Hamstring curl (seated machine)",3,"10-15",75]]},{"focus":"Squat and trunk","offset":2,"ex":[["Back squat",3,"6-10",150],["Cable lat pulldown",3,"8-12",90],["Dumbbell shoulder press",2,"8-12",90],["Plank",3,"25-45 sec",45]]},{"focus":"Hinge and unilateral","offset":4,"ex":[["Dumbbell Romanian deadlift",4,"8-10",150],["Reverse lunge (dumbbell)",3,"8-12",90,"Per leg."],["Incline dumbbell bench press",3,"8-12",90],["Chest-supported dumbbell row",3,"10-12",90]]}]},
{"slug":"gym-log-4-day-short-session","name":"Gym Log 4-Day Express Upper/Lower","category":"Gym Log Originals","days":4,"level":"Beginner","goal":"Time-efficient strength and muscle building","equipment":"Full gym","duration":"4 weeks · 16 sessions · about 25–35 minutes per session","progression":"Four short sessions. Prioritize the first two lifts; keep rest periods intact rather than rush. Weeks 1–3: add reps within the range before a small load increase, respecting effort targets. Week 4: reduce volume and effort. For timed work, increase duration only within the target range.","sessions":[{"focus":"Upper A","offset":0,"ex":[["Machine chest press",3,"8-12",90],["Cable row (seated)",3,"8-12",90],["Dumbbell lateral raise",2,"12-15",60]]},{"focus":"Lower A","offset":1,"ex":[["Leg press",3,"8-12",120],["Hamstring curl (seated machine)",3,"10-15",75],["Calf raise (standing)",2,"12-18",60]]},{"focus":"Upper B","offset":3,"ex":[["Cable lat pulldown",3,"8-12",90],["Dumbbell shoulder press",3,"8-12",90],["Cable triceps pushdown",2,"10-15",60]]},{"focus":"Lower B","offset":4,"ex":[["Dumbbell Romanian deadlift",3,"8-12",120],["Goblet squat",3,"8-12",90],["Plank",2,"20-40 sec",45]]}]}
];
/** Explicit four-week original blocks; actual loading is always chosen by the lifter. */
export const ORIGINAL_PROGRAM_BLOCKS:Record<string,SpecificProgram>=Object.fromEntries(blocks.map(b=>[b.slug,{
 duration:b.duration,progression:b.progression,accuracyNote:"Gym Log original program. Suggested effort and rest targets are starting points, not individualized medical or coaching advice.",
 workouts:Array.from({length:4},(_,week)=>b.sessions.map((s,i)=>({day:"Week "+(week+1)+" — Day "+(i+1),focus:s.focus,offsetDays:week*7+s.offset,guidance:"Warm up for 5–8 minutes and perform lighter ramp-up sets before the first loaded compound. "+(week===3?"Recovery week: reduce load as needed, leave 4 reps in reserve.":"Choose loads that leave "+(week===0?3:2)+" reps in reserve. Maintain good form; rest longer if needed.")+" "+s.ex.filter(x=>x[4]).map(x=>x[0]+": "+x[4]).join(" "),exercises:s.ex.map(([name,count,reps,seconds,note])=>{const sets=week===3?Math.max(1,count-1):count;const rest=seconds+" sec";const timed=/(?:sec|min)$/.test(reps);const targets:SetTarget[]=Array.from({length:sets},()=>({type:"normal",reps,load:"",rest,...(!timed?{rir:String(week===3?4:week===0?3:2)}:{})}));return writePrescription({name,sets:String(sets),reps,load:"",rest,notes:note||"",targets});})}))).flat()
}]));
