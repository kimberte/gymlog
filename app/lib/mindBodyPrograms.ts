import type { Program } from "./programs";
import type { SpecificProgram } from "../workout-programs/specificPrograms";
import {writePrescription} from "./structuredCoaching";

type Movement=[string,number,string,number,string?];
type Definition={slug:string;name:string;category:string;level:Program["level"];goal:string;equipment:string;sessions:{focus:string;ex:string[]}[];tip:string};
const moves:Record<string,Movement>={
  "breath": [
    "Pilates lateral breathing",
    1,
    "90 sec",
    15
  ],
  "pelvis": [
    "Pilates pelvic clock",
    1,
    "8-10",
    20
  ],
  "hundred": [
    "Pilates hundred",
    2,
    "30-50 sec",
    30
  ],
  "single": [
    "Pilates single leg stretch",
    2,
    "8-12",
    30,
    "Alternate legs; count total repetitions."
  ],
  "double": [
    "Pilates double leg stretch",
    2,
    "6-10",
    30,
    "Shorten the reach as needed."
  ],
  "circle": [
    "Pilates single leg circle",
    2,
    "6-8",
    20,
    "One set per leg; split reps between directions."
  ],
  "rollback": [
    "Pilates half roll back",
    2,
    "6-10",
    25
  ],
  "spine": [
    "Pilates spine stretch forward",
    2,
    "6-8",
    20
  ],
  "saw": [
    "Pilates saw",
    2,
    "6-10",
    25,
    "Alternate sides; count total repetitions."
  ],
  "swan": [
    "Pilates swan prep",
    2,
    "6-10",
    30
  ],
  "swim": [
    "Pilates swimming prep",
    2,
    "8-12",
    30,
    "Alternate sides; count total repetitions."
  ],
  "kick": [
    "Pilates side kick",
    2,
    "8-12",
    20,
    "One set per side."
  ],
  "lift": [
    "Pilates side leg lift",
    2,
    "10-14",
    20,
    "One set per side."
  ],
  "heel": [
    "Pilates prone heel squeeze",
    2,
    "10-14",
    25
  ],
  "bridge": [
    "Glute bridge",
    2,
    "8-12",
    30
  ],
  "march": [
    "Glute bridge march",
    2,
    "8-12",
    30,
    "Alternate sides; count total repetitions."
  ],
  "bird": [
    "Bird dog",
    2,
    "8-12",
    25,
    "Alternate sides; count total repetitions."
  ],
  "dead": [
    "Dead bug",
    2,
    "8-12",
    25,
    "Alternate sides; count total repetitions."
  ],
  "clam": [
    "Clamshell",
    2,
    "10-14",
    20,
    "One set per side."
  ],
  "plank": [
    "Plank",
    2,
    "20-35 sec",
    30,
    "Use knees down if needed."
  ],
  "side": [
    "Side plank",
    2,
    "15-25 sec",
    25,
    "One set per side; bend knees if needed."
  ],
  "cat": [
    "Cat-cow",
    1,
    "8-10",
    15
  ],
  "child": [
    "Child's pose",
    1,
    "45-60 sec",
    15
  ],
  "dog": [
    "Downward dog",
    1,
    "30-45 sec",
    20,
    "Bend knees or use tabletop instead."
  ],
  "mount": [
    "Mountain pose",
    1,
    "45-60 sec",
    10
  ],
  "chair": [
    "Chair pose",
    2,
    "20-35 sec",
    20
  ],
  "w1": [
    "Warrior I pose",
    2,
    "30-45 sec",
    15,
    "One set per side."
  ],
  "w2": [
    "Warrior II pose",
    2,
    "30-45 sec",
    15,
    "One set per side."
  ],
  "rev": [
    "Reverse warrior pose",
    2,
    "20-30 sec",
    15,
    "One set per side."
  ],
  "tri": [
    "Triangle pose",
    2,
    "30-45 sec",
    15,
    "One set per side."
  ],
  "angle": [
    "Extended side angle pose",
    2,
    "30-45 sec",
    15,
    "One set per side."
  ],
  "tree": [
    "Tree pose",
    2,
    "20-40 sec",
    15,
    "One set per side; use a wall."
  ],
  "lunge": [
    "Low lunge pose",
    2,
    "30-45 sec",
    15,
    "One set per side; pad the knee."
  ],
  "split": [
    "Half split pose",
    2,
    "30-45 sec",
    15,
    "One set per side."
  ],
  "cobra": [
    "Cobra pose",
    2,
    "15-25 sec",
    20
  ],
  "sphinx": [
    "Sphinx pose",
    1,
    "45-60 sec",
    15
  ],
  "fold": [
    "Seated forward fold",
    1,
    "45-60 sec",
    15
  ],
  "bound": [
    "Bound angle pose",
    1,
    "60-90 sec",
    15
  ],
  "twist": [
    "Supine spinal twist",
    2,
    "45-60 sec",
    15,
    "One set per side."
  ],
  "fig": [
    "Supine figure four stretch",
    2,
    "45-60 sec",
    15,
    "One set per side."
  ],
  "baby": [
    "Happy baby pose",
    1,
    "45-60 sec",
    15
  ],
  "wall": [
    "Legs up the wall",
    1,
    "3-5 min",
    15
  ],
  "rest": [
    "Supported savasana",
    1,
    "3-5 min",
    0
  ],
  "thread": [
    "Thread the needle pose",
    2,
    "30-45 sec",
    15,
    "One set per side."
  ],
  "schild": [
    "Supported child's pose",
    1,
    "2-3 min",
    15
  ],
  "sbound": [
    "Supported bound angle pose",
    1,
    "3-4 min",
    15
  ],
  "bend": [
    "Seated side bend",
    2,
    "30-45 sec",
    15,
    "One set per side."
  ],
  "sunA": [
    "Sun salutation A (modified)",
    2,
    "2-3",
    30,
    "One repetition is a complete flow; step rather than jump."
  ],
  "sunB": [
    "Sun salutation B (modified)",
    2,
    "1-2",
    30,
    "One repetition includes both Warrior I sides."
  ],
  "ham": [
    "Reclined hamstring stretch",
    2,
    "45-60 sec",
    15,
    "One set per side."
  ],
  "sfold": [
    "Supported standing forward fold",
    1,
    "45-60 sec",
    15
  ],
  "knee": [
    "Supine knee to chest",
    2,
    "30-45 sec",
    15,
    "One set per side."
  ],
  "rh": [
    "Reformer parallel heel footwork",
    2,
    "8-12",
    40,
    "Instructor-selected springs; keep the carriage controlled."
  ],
  "rt": [
    "Reformer parallel toe footwork",
    2,
    "8-12",
    40,
    "Keep heel position steady."
  ],
  "rw": [
    "Reformer wide heel footwork",
    2,
    "8-12",
    40,
    "Comfortable hip width; do not force turnout."
  ],
  "rc": [
    "Reformer calf raise",
    2,
    "8-12",
    40,
    "Move slowly; do not lock knees."
  ],
  "ra": [
    "Reformer supine arm press",
    2,
    "8-12",
    40,
    "Instructor-fitted straps; feet supported."
  ],
  "rac": [
    "Reformer supine arm circles",
    2,
    "6-8",
    40,
    "Reverse direction halfway; feet supported."
  ],
  "rf": [
    "Reformer feet in straps frog",
    2,
    "8-10",
    45,
    "Instructor assists entry and exit; keep pelvis steady."
  ],
  "rfc": [
    "Reformer feet in straps circles",
    2,
    "6-8",
    45,
    "Split repetitions between directions; keep straps taut."
  ],
  "rfo": [
    "Reformer feet in straps openings",
    2,
    "8-10",
    45,
    "Open only through a small comfortable range."
  ],
  "rtr": [
    "Reformer supine triceps press",
    2,
    "8-12",
    40,
    "Keep elbows supported near torso."
  ],
  "wh": [
    "Wall Pilates heel slide",
    2,
    "8-12",
    25,
    "Alternate legs; count total repetitions."
  ],
  "wb": [
    "Wall Pilates bridge",
    2,
    "8-12",
    30,
    "Use a sturdy wall and nonslip mat."
  ],
  "wl": [
    "Wall Pilates standing side leg lift",
    2,
    "8-12",
    25,
    "One set per side; light hand support."
  ],
  "we": [
    "Wall Pilates standing hip extension",
    2,
    "8-12",
    25,
    "One set per side; avoid arching."
  ],
  "wd": [
    "Wall Pilates dead bug",
    2,
    "8-12",
    25,
    "Alternate legs; count total repetitions."
  ],
  "ws": [
    "Wall sit",
    2,
    "20-40 sec",
    30,
    "Use a shallow comfortable knee angle."
  ],
  "wa": [
    "Wall Angel",
    2,
    "8-12",
    25,
    "Keep arms within pain-free range."
  ],
  "wp": [
    "Wall Push-Up",
    2,
    "8-12",
    30,
    "Use stable wall, elbows comfortable."
  ],
  "tap": [
    "Pilates toe taps",
    2,
    "8-12",
    25,
    "Alternate feet; count total repetitions."
  ],
  "inner": [
    "Pilates side lying inner thigh lift",
    2,
    "8-12",
    25,
    "One set per side."
  ],
  "reach": [
    "Pilates kneeling arm reach",
    2,
    "8-12",
    25,
    "Alternate arms; count total repetitions."
  ],
  "sknee": [
    "Pilates seated knee lift",
    2,
    "8-12",
    25,
    "Alternate legs; count total repetitions."
  ],
  "half": [
    "Yoga half lift",
    2,
    "15-25 sec",
    15
  ],
  "high": [
    "High lunge pose",
    2,
    "20-35 sec",
    20,
    "One set per side; use a wall if needed."
  ],
  "goddess": [
    "Goddess pose",
    2,
    "25-40 sec",
    20
  ],
  "w3": [
    "Warrior III pose (supported)",
    2,
    "20-30 sec",
    20,
    "One set per side; maintain hand support."
  ],
  "pyramid": [
    "Pyramid pose (supported)",
    2,
    "30-45 sec",
    15,
    "One set per side."
  ],
  "fish": [
    "Supported fish pose",
    1,
    "2-3 min",
    15,
    "Support the head and neck."
  ],
  "butter": [
    "Supported butterfly forward fold",
    1,
    "1-2 min",
    15,
    "Use cushions beneath thighs and torso."
  ],
  "dragon": [
    "Supported dragon pose",
    2,
    "45-90 sec",
    20,
    "One set per side; mild stretch only."
  ],
  "rtwist": [
    "Supported reclining twist",
    2,
    "1-2 min",
    15,
    "One set per side; support knees."
  ],
  "sbridge": [
    "Supported bridge pose",
    1,
    "1-2 min",
    20,
    "Use a low stable block below the sacrum; lift to remove."
  ],
  "wide": [
    "Supported seated wide leg fold",
    1,
    "1-2 min",
    15
  ],
  "med": [
    "Seated meditation",
    1,
    "2-4 min",
    15
  ],
  "shoulder": [
    "Yoga shoulder rolls",
    1,
    "8-12",
    15,
    "Split repetitions between directions."
  ],
  "standside": [
    "Yoga standing side stretch",
    2,
    "30-45 sec",
    15,
    "One set per side."
  ],
  "yinfig": [
    "Supine figure four stretch",
    2,
    "60-90 sec",
    15,
    "One set per side; mild sensation only."
  ],
  "yinham": [
    "Reclined hamstring stretch",
    2,
    "60-90 sec",
    15,
    "One set per side; soften knee."
  ],
  "yinchild": [
    "Supported child's pose",
    1,
    "2-3 min",
    15
  ],
  "yinfold": [
    "Seated forward fold",
    1,
    "1-2 min",
    15,
    "Use support and soften knees."
  ]
};
const definitions:Definition[]=[
  {
    "slug": "gym-log-pilates-beginner-foundations",
    "name": "Beginner Mat Pilates Foundations",
    "category": "Pilates",
    "level": "Beginner",
    "goal": "Breathing, pelvic awareness and foundational mat control",
    "equipment": "Mat",
    "sessions": [
      {
        "focus": "Breathing and core",
        "ex": [
          "breath",
          "pelvis",
          "dead",
          "bridge",
          "cat",
          "child"
        ]
      },
      {
        "focus": "Hip and spine control",
        "ex": [
          "breath",
          "circle",
          "clam",
          "rollback",
          "bird",
          "spine"
        ]
      }
    ],
    "tip": "Keep the head supported and choose small ranges while learning coordination."
  },
  {
    "slug": "gym-log-pilates-full-body-mat",
    "name": "Full Body Mat Pilates",
    "category": "Pilates",
    "level": "Beginner",
    "goal": "Balanced trunk, hip and upper-back endurance",
    "equipment": "Mat",
    "sessions": [
      {
        "focus": "Core and hips",
        "ex": [
          "breath",
          "hundred",
          "bridge",
          "circle",
          "clam",
          "spine"
        ]
      },
      {
        "focus": "Back and sides",
        "ex": [
          "cat",
          "swan",
          "swim",
          "kick",
          "bird",
          "side",
          "child"
        ]
      },
      {
        "focus": "Whole body",
        "ex": [
          "breath",
          "rollback",
          "single",
          "lift",
          "heel",
          "bridge",
          "spine"
        ]
      }
    ],
    "tip": "Use slow transitions and keep one foot down during challenging abdominal work."
  },
  {
    "slug": "gym-log-pilates-core-control",
    "name": "Pilates Core Control",
    "category": "Pilates",
    "level": "Intermediate",
    "goal": "Abdominal endurance and stable limb movement",
    "equipment": "Mat",
    "sessions": [
      {
        "focus": "Abdominal control",
        "ex": [
          "breath",
          "hundred",
          "single",
          "dead",
          "rollback",
          "plank"
        ]
      },
      {
        "focus": "Anti-rotation",
        "ex": [
          "breath",
          "bird",
          "side",
          "circle",
          "double",
          "march",
          "spine"
        ]
      },
      {
        "focus": "Core endurance",
        "ex": [
          "breath",
          "hundred",
          "double",
          "single",
          "plank",
          "side",
          "child"
        ]
      }
    ],
    "tip": "Keep a comfortable neutral trunk; reduce limb reach before adding repetitions."
  },
  {
    "slug": "gym-log-pilates-glute-sculpt",
    "name": "Pilates Glutes and Hips",
    "category": "Pilates",
    "level": "Beginner",
    "goal": "Lateral hip endurance and controlled hip extension",
    "equipment": "Mat",
    "sessions": [
      {
        "focus": "Hip extension",
        "ex": [
          "breath",
          "bridge",
          "heel",
          "march",
          "clam",
          "fig"
        ]
      },
      {
        "focus": "Lateral hips",
        "ex": [
          "pelvis",
          "lift",
          "kick",
          "clam",
          "circle",
          "bridge",
          "child"
        ]
      },
      {
        "focus": "Hip stability",
        "ex": [
          "bird",
          "bridge",
          "side",
          "lift",
          "heel",
          "fig"
        ]
      }
    ],
    "tip": "Avoid rocking the pelvis on side-lying movements; add range only when stable."
  },
  {
    "slug": "gym-log-pilates-posture-upper-back",
    "name": "Pilates Upper Back and Posture",
    "category": "Pilates",
    "level": "Beginner",
    "goal": "Upper-back endurance and comfortable spinal mobility",
    "equipment": "Mat",
    "sessions": [
      {
        "focus": "Spinal mobility",
        "ex": [
          "breath",
          "cat",
          "spine",
          "saw",
          "swan",
          "child"
        ]
      },
      {
        "focus": "Posterior endurance",
        "ex": [
          "breath",
          "bird",
          "swim",
          "swan",
          "thread",
          "bend"
        ]
      },
      {
        "focus": "Shoulder and trunk control",
        "ex": [
          "cat",
          "bird",
          "side",
          "swan",
          "saw",
          "spine"
        ]
      }
    ],
    "tip": "Keep the neck long and use small extensions; no forced posture correction."
  },
  {
    "slug": "gym-log-pilates-quick-mat",
    "name": "Quick Mat Pilates for Busy Days",
    "category": "Pilates",
    "level": "Beginner",
    "goal": "Short repeatable sessions without equipment",
    "equipment": "Mat",
    "sessions": [
      {
        "focus": "Core express",
        "ex": [
          "breath",
          "dead",
          "bridge",
          "rollback",
          "spine"
        ]
      },
      {
        "focus": "Hip express",
        "ex": [
          "pelvis",
          "clam",
          "lift",
          "bird",
          "child"
        ]
      },
      {
        "focus": "Back express",
        "ex": [
          "cat",
          "swan",
          "swim",
          "saw",
          "bend"
        ]
      }
    ],
    "tip": "Keep sessions compact; finish the prescribed movements rather than rushing."
  },
  {
    "slug": "gym-log-pilates-side-body",
    "name": "Pilates Side Body and Obliques",
    "category": "Pilates",
    "level": "Intermediate",
    "goal": "Lateral trunk and hip stability",
    "equipment": "Mat",
    "sessions": [
      {
        "focus": "Side stability",
        "ex": [
          "breath",
          "side",
          "kick",
          "lift",
          "saw",
          "bend"
        ]
      },
      {
        "focus": "Rotation and control",
        "ex": [
          "cat",
          "bird",
          "saw",
          "circle",
          "side",
          "twist"
        ]
      }
    ],
    "tip": "Perform equal work on both sides; use a bent-knee side plank as needed."
  },
  {
    "slug": "gym-log-pilates-low-impact-start",
    "name": "Gentle Low-Impact Pilates",
    "category": "Pilates",
    "level": "Beginner",
    "goal": "Gentle movement practice and foundational coordination",
    "equipment": "Mat",
    "sessions": [
      {
        "focus": "Supine control",
        "ex": [
          "breath",
          "pelvis",
          "dead",
          "bridge",
          "knee"
        ]
      },
      {
        "focus": "Side lying and tabletop",
        "ex": [
          "cat",
          "clam",
          "lift",
          "bird",
          "child"
        ]
      },
      {
        "focus": "Seated mobility",
        "ex": [
          "breath",
          "rollback",
          "spine",
          "bend",
          "bound"
        ]
      }
    ],
    "tip": "Keep the head down, rest freely and avoid movements that cause discomfort."
  },
  {
    "slug": "gym-log-pilates-athletic-stability",
    "name": "Athletic Mat Pilates Stability",
    "category": "Pilates",
    "level": "Intermediate",
    "goal": "Trunk and hip control alongside sport or lifting",
    "equipment": "Mat",
    "sessions": [
      {
        "focus": "Anterior stability",
        "ex": [
          "breath",
          "hundred",
          "dead",
          "plank",
          "single",
          "circle"
        ]
      },
      {
        "focus": "Posterior stability",
        "ex": [
          "cat",
          "bird",
          "swim",
          "march",
          "heel",
          "bridge"
        ]
      },
      {
        "focus": "Lateral stability",
        "ex": [
          "breath",
          "side",
          "kick",
          "lift",
          "saw",
          "fig"
        ]
      }
    ],
    "tip": "Schedule away from exhausting training if needed; no work to failure."
  },
  {
    "slug": "gym-log-pilates-spine-mobility",
    "name": "Pilates Spine Mobility",
    "category": "Pilates",
    "level": "Beginner",
    "goal": "Controlled spinal articulation and thoracic rotation",
    "equipment": "Mat",
    "sessions": [
      {
        "focus": "Flexion and breath",
        "ex": [
          "breath",
          "pelvis",
          "rollback",
          "spine",
          "cat",
          "child"
        ]
      },
      {
        "focus": "Rotation and extension",
        "ex": [
          "cat",
          "saw",
          "thread",
          "swan",
          "swim",
          "bend"
        ]
      }
    ],
    "tip": "Move through comfortable ranges only; avoid forcing spinal flexion or extension."
  },
  {
    "slug": "gym-log-pilates-intermediate-flow",
    "name": "Intermediate Mat Pilates Flow",
    "category": "Pilates",
    "level": "Intermediate",
    "goal": "Continuous controlled full-body mat sequences",
    "equipment": "Mat",
    "sessions": [
      {
        "focus": "Supine sequence",
        "ex": [
          "breath",
          "hundred",
          "circle",
          "single",
          "double",
          "rollback",
          "spine"
        ]
      },
      {
        "focus": "Prone and lateral sequence",
        "ex": [
          "cat",
          "swan",
          "swim",
          "heel",
          "kick",
          "lift",
          "side",
          "child"
        ]
      },
      {
        "focus": "Integrated mat flow",
        "ex": [
          "breath",
          "bridge",
          "march",
          "bird",
          "hundred",
          "saw",
          "plank",
          "spine"
        ]
      }
    ],
    "tip": "Maintain the order and pause when breathing or alignment deteriorates."
  },
  {
    "slug": "gym-log-pilates-balance-control",
    "name": "Pilates Balance and Coordination",
    "category": "Pilates",
    "level": "Beginner",
    "goal": "Coordinated limb movement and pelvic stability",
    "equipment": "Mat",
    "sessions": [
      {
        "focus": "Cross-body coordination",
        "ex": [
          "breath",
          "dead",
          "bird",
          "circle",
          "rollback"
        ]
      },
      {
        "focus": "Hip and trunk control",
        "ex": [
          "pelvis",
          "march",
          "clam",
          "side",
          "kick",
          "spine"
        ]
      }
    ],
    "tip": "Use slower repetitions and stable contact points; do not sacrifice control for range."
  },
  {
    "slug": "gym-log-pilates-core-endurance",
    "name": "Pilates Abdominal Endurance",
    "category": "Pilates",
    "level": "Intermediate",
    "goal": "Sustainable abdominal work with recovery between sets",
    "equipment": "Mat",
    "sessions": [
      {
        "focus": "Anterior endurance",
        "ex": [
          "breath",
          "hundred",
          "single",
          "dead",
          "double",
          "spine"
        ]
      },
      {
        "focus": "Trunk stability",
        "ex": [
          "cat",
          "plank",
          "side",
          "bird",
          "rollback",
          "child"
        ]
      },
      {
        "focus": "Mixed endurance",
        "ex": [
          "breath",
          "hundred",
          "circle",
          "single",
          "march",
          "side",
          "twist"
        ]
      }
    ],
    "tip": "Stop each set before shaking compromises control; keep breathing continuously."
  },
  {
    "slug": "gym-log-yoga-beginner-foundations",
    "name": "Beginner Yoga Foundations",
    "category": "Yoga",
    "level": "Beginner",
    "goal": "Basic poses, balance and comfortable transitions",
    "equipment": "Mat; optional blocks and wall",
    "sessions": [
      {
        "focus": "Grounding and floor poses",
        "ex": [
          "mount",
          "cat",
          "child",
          "lunge",
          "cobra",
          "bound",
          "rest"
        ]
      },
      {
        "focus": "Standing foundations",
        "ex": [
          "mount",
          "chair",
          "w2",
          "tree",
          "dog",
          "sfold",
          "rest"
        ]
      },
      {
        "focus": "Gentle integration",
        "ex": [
          "cat",
          "lunge",
          "w1",
          "tri",
          "fig",
          "twist",
          "rest"
        ]
      }
    ],
    "tip": "Learn each pose before linking them; use blocks and a wall."
  },
  {
    "slug": "gym-log-yoga-morning-flow",
    "name": "Morning Yoga Flow",
    "category": "Yoga",
    "level": "Beginner",
    "goal": "Gentle energizing morning mobility",
    "equipment": "Mat; optional blocks",
    "sessions": [
      {
        "focus": "Wake-up flow",
        "ex": [
          "mount",
          "cat",
          "sunA",
          "lunge",
          "w1",
          "dog",
          "rest"
        ]
      },
      {
        "focus": "Morning hips and back",
        "ex": [
          "mount",
          "sunA",
          "w2",
          "angle",
          "split",
          "cat",
          "rest"
        ]
      },
      {
        "focus": "Morning balance",
        "ex": [
          "mount",
          "chair",
          "tree",
          "sunA",
          "tri",
          "fold",
          "rest"
        ]
      }
    ],
    "tip": "Begin with easy ranges and move slowly when first getting up."
  },
  {
    "slug": "gym-log-yoga-evening-unwind",
    "name": "Evening Yoga Unwind",
    "category": "Yoga",
    "level": "Beginner",
    "goal": "Gentle end-of-day relaxation",
    "equipment": "Mat, cushions and wall",
    "sessions": [
      {
        "focus": "Evening release",
        "ex": [
          "cat",
          "child",
          "fig",
          "twist",
          "wall",
          "rest"
        ]
      },
      {
        "focus": "Quiet hips and back",
        "ex": [
          "bend",
          "bound",
          "sphinx",
          "ham",
          "sbound",
          "rest"
        ]
      },
      {
        "focus": "Supported reset",
        "ex": [
          "schild",
          "knee",
          "twist",
          "wall",
          "sbound",
          "rest"
        ]
      }
    ],
    "tip": "Use low effort throughout; never chase a deeper stretch before sleep."
  },
  {
    "slug": "gym-log-yoga-hips-flexibility",
    "name": "Yoga for Hip Flexibility",
    "category": "Yoga",
    "level": "Beginner",
    "goal": "Comfortable hip mobility in multiple directions",
    "equipment": "Mat; optional blocks and strap",
    "sessions": [
      {
        "focus": "Hip flexors and hamstrings",
        "ex": [
          "cat",
          "lunge",
          "split",
          "ham",
          "fig",
          "rest"
        ]
      },
      {
        "focus": "Hip rotation",
        "ex": [
          "bound",
          "fig",
          "baby",
          "lunge",
          "twist",
          "rest"
        ]
      },
      {
        "focus": "Standing hips",
        "ex": [
          "mount",
          "w2",
          "angle",
          "tri",
          "split",
          "bound",
          "rest"
        ]
      }
    ],
    "tip": "Support knees and avoid pressing joints to end range."
  },
  {
    "slug": "gym-log-yoga-hamstring-mobility",
    "name": "Yoga for Hamstring Mobility",
    "category": "Yoga",
    "level": "Beginner",
    "goal": "Gradual posterior-chain mobility",
    "equipment": "Mat, strap and blocks",
    "sessions": [
      {
        "focus": "Supported hinge",
        "ex": [
          "mount",
          "sfold",
          "split",
          "ham",
          "fold",
          "rest"
        ]
      },
      {
        "focus": "Standing and reclined",
        "ex": [
          "cat",
          "lunge",
          "tri",
          "dog",
          "ham",
          "twist",
          "rest"
        ]
      }
    ],
    "tip": "Keep a soft knee and use a strap rather than forcing straight legs."
  },
  {
    "slug": "gym-log-yoga-desk-break",
    "name": "Yoga for Desk Workers",
    "category": "Yoga",
    "level": "Beginner",
    "goal": "Movement breaks for hips, upper back and shoulders",
    "equipment": "Mat, stable chair and wall",
    "sessions": [
      {
        "focus": "Desk reset",
        "ex": [
          "mount",
          "bend",
          "thread",
          "cat",
          "lunge",
          "rest"
        ]
      },
      {
        "focus": "Standing reset",
        "ex": [
          "mount",
          "sfold",
          "w1",
          "tri",
          "tree",
          "bend",
          "rest"
        ]
      },
      {
        "focus": "Floor reset",
        "ex": [
          "cat",
          "sphinx",
          "thread",
          "fig",
          "twist",
          "rest"
        ]
      }
    ],
    "tip": "Use a stable chair for support; treat this as movement, not treatment for pain."
  },
  {
    "slug": "gym-log-yoga-vinyasa-foundations",
    "name": "Vinyasa Yoga Foundations",
    "category": "Yoga",
    "level": "Intermediate",
    "goal": "Breath-aware standing flows and transitions",
    "equipment": "Mat; optional blocks",
    "sessions": [
      {
        "focus": "Sun A foundations",
        "ex": [
          "mount",
          "sunA",
          "lunge",
          "w1",
          "dog",
          "cobra",
          "rest"
        ]
      },
      {
        "focus": "Standing sequence",
        "ex": [
          "mount",
          "sunA",
          "w2",
          "rev",
          "angle",
          "tri",
          "rest"
        ]
      },
      {
        "focus": "Flow and balance",
        "ex": [
          "mount",
          "sunB",
          "chair",
          "tree",
          "dog",
          "fold",
          "rest"
        ]
      }
    ],
    "tip": "Step between poses and use knees-down transitions; avoid holding the breath."
  },
  {
    "slug": "gym-log-yoga-power-standing",
    "name": "Power Yoga Standing Strength",
    "category": "Yoga",
    "level": "Intermediate",
    "goal": "Standing leg endurance and trunk stability",
    "equipment": "Mat; optional blocks and wall",
    "sessions": [
      {
        "focus": "Standing strength",
        "ex": [
          "mount",
          "sunB",
          "chair",
          "w1",
          "w2",
          "angle",
          "plank",
          "rest"
        ]
      },
      {
        "focus": "Balance and endurance",
        "ex": [
          "mount",
          "sunA",
          "tree",
          "chair",
          "rev",
          "tri",
          "side",
          "rest"
        ]
      },
      {
        "focus": "Integrated power flow",
        "ex": [
          "mount",
          "sunB",
          "w2",
          "angle",
          "chair",
          "dog",
          "plank",
          "rest"
        ]
      }
    ],
    "tip": "Keep effort moderate; reduce hold time before sacrificing alignment."
  },
  {
    "slug": "gym-log-yoga-balance-foundations",
    "name": "Yoga Balance Foundations",
    "category": "Yoga",
    "level": "Beginner",
    "goal": "Single-leg balance and stable standing transitions",
    "equipment": "Mat, wall and optional blocks",
    "sessions": [
      {
        "focus": "Standing control",
        "ex": [
          "mount",
          "chair",
          "tree",
          "w1",
          "tri",
          "rest"
        ]
      },
      {
        "focus": "Lateral balance",
        "ex": [
          "mount",
          "w2",
          "angle",
          "tree",
          "rev",
          "sfold",
          "rest"
        ]
      }
    ],
    "tip": "Practice near a wall and look at a fixed point; step down before losing balance."
  },
  {
    "slug": "gym-log-yoga-restorative-supported",
    "name": "Supported Restorative Yoga",
    "category": "Yoga",
    "level": "Beginner",
    "goal": "Low-effort supported relaxation",
    "equipment": "Mat, bolster or cushions, wall",
    "sessions": [
      {
        "focus": "Supported hips",
        "ex": [
          "sbound",
          "schild",
          "wall",
          "rest"
        ]
      },
      {
        "focus": "Supported back and twist",
        "ex": [
          "schild",
          "sphinx",
          "twist",
          "sbound",
          "rest"
        ]
      },
      {
        "focus": "Quiet recovery",
        "ex": [
          "knee",
          "sbound",
          "wall",
          "rest"
        ]
      }
    ],
    "tip": "Use cushions to remove strain; change position if numbness or discomfort occurs."
  },
  {
    "slug": "gym-log-yoga-recovery-athletes",
    "name": "Yoga Recovery for Strength Training",
    "category": "Yoga",
    "level": "Beginner",
    "goal": "Low-intensity mobility between lifting sessions",
    "equipment": "Mat, strap and blocks",
    "sessions": [
      {
        "focus": "Lower-body recovery",
        "ex": [
          "cat",
          "lunge",
          "split",
          "ham",
          "fig",
          "rest"
        ]
      },
      {
        "focus": "Upper-body recovery",
        "ex": [
          "cat",
          "thread",
          "sphinx",
          "bend",
          "child",
          "rest"
        ]
      },
      {
        "focus": "Whole-body recovery",
        "ex": [
          "dog",
          "bound",
          "knee",
          "twist",
          "wall",
          "rest"
        ]
      }
    ],
    "tip": "Use gentle intensity and avoid stretching a sore muscle aggressively."
  },
  {
    "slug": "gym-log-yoga-pilates-hybrid",
    "name": "Yoga and Pilates Core and Mobility",
    "category": "Yoga & Pilates",
    "level": "Beginner",
    "goal": "Mat stability plus gentle yoga mobility",
    "equipment": "Mat; optional blocks",
    "sessions": [
      {
        "focus": "Pilates core and yoga hips",
        "ex": [
          "breath",
          "dead",
          "bridge",
          "bird",
          "lunge",
          "fig",
          "rest"
        ]
      },
      {
        "focus": "Yoga standing and Pilates sides",
        "ex": [
          "mount",
          "w2",
          "tree",
          "kick",
          "lift",
          "side",
          "rest"
        ]
      },
      {
        "focus": "Mixed recovery and core",
        "ex": [
          "cat",
          "rollback",
          "circle",
          "spine",
          "thread",
          "twist",
          "rest"
        ]
      }
    ],
    "tip": "Keep Pilates movements precise and yoga holds comfortable; take breaks as needed."
  },
  {
    "slug": "gym-log-pilates-reformer-foundations",
    "name": "Beginner Reformer Pilates Foundations",
    "category": "Pilates",
    "level": "Beginner",
    "goal": "Safe equipment familiarization and controlled basic footwork",
    "equipment": "Pilates reformer; qualified instructor",
    "sessions": [
      {
        "focus": "Footwork basics",
        "ex": [
          "rh",
          "rt",
          "rw",
          "ra",
          "rtr"
        ]
      },
      {
        "focus": "Footwork and upper body",
        "ex": [
          "rh",
          "rw",
          "rt",
          "rtr",
          "ra"
        ]
      }
    ],
    "tip": "For supervised reformer practice only. Instructor selects model-specific springs, adjusts footbar and headrest, and manages strap entry and exit. No fixed spring loads."
  },
  {
    "slug": "gym-log-pilates-reformer-lower-body",
    "name": "Reformer Pilates Lower Body",
    "category": "Pilates",
    "level": "Intermediate",
    "goal": "Controlled lower-body spring resistance and ankle mobility",
    "equipment": "Pilates reformer; qualified instructor",
    "sessions": [
      {
        "focus": "Parallel footwork",
        "ex": [
          "rh",
          "rt",
          "rc",
          "rw"
        ]
      },
      {
        "focus": "Wide stance and hips",
        "ex": [
          "rw",
          "rh",
          "rf",
          "rfo"
        ]
      },
      {
        "focus": "Lower-body control",
        "ex": [
          "rt",
          "rc",
          "rf",
          "rfc"
        ]
      }
    ],
    "tip": "Requires prior reformer instruction. Have an instructor select springs and secure straps; stabilize carriage before changing setup. Do not force hip range or lock knees."
  },
  {
    "slug": "gym-log-pilates-reformer-core",
    "name": "Reformer Pilates Core and Stability",
    "category": "Pilates",
    "level": "Intermediate",
    "goal": "Trunk stability during supported arm and leg movements",
    "equipment": "Pilates reformer; qualified instructor",
    "sessions": [
      {
        "focus": "Supine trunk stability",
        "ex": [
          "rh",
          "ra",
          "rtr",
          "rac"
        ]
      },
      {
        "focus": "Hip and trunk coordination",
        "ex": [
          "rh",
          "rf",
          "rfc",
          "rfo"
        ]
      },
      {
        "focus": "Integrated control",
        "ex": [
          "rw",
          "rt",
          "ra",
          "rac",
          "rf"
        ]
      }
    ],
    "tip": "For supervised participants familiar with reformer footwork and straps. Keep feet supported during arm work; shorten range before adding reps. Instructor selects spring settings."
  },
  {
    "slug": "gym-log-pilates-reformer-upper-body",
    "name": "Reformer Pilates Arms and Shoulders",
    "category": "Pilates",
    "level": "Intermediate",
    "goal": "Controlled shoulder and elbow movement with spring resistance",
    "equipment": "Pilates reformer; qualified instructor",
    "sessions": [
      {
        "focus": "Arm press and control",
        "ex": [
          "rh",
          "ra",
          "rtr",
          "rac"
        ]
      },
      {
        "focus": "Shoulder endurance",
        "ex": [
          "rt",
          "rac",
          "ra",
          "rtr"
        ]
      },
      {
        "focus": "Balanced upper body",
        "ex": [
          "rw",
          "rtr",
          "ra",
          "rac"
        ]
      }
    ],
    "tip": "Instructor must fit hand straps and select springs. Keep feet supported and wrists neutral; work within a comfortable shoulder range."
  },
  {
    "slug": "gym-log-pilates-reformer-full-body",
    "name": "Full Body Reformer Pilates",
    "category": "Pilates",
    "level": "Intermediate",
    "goal": "Balanced footwork, hip mobility and upper-body spring control",
    "equipment": "Pilates reformer; qualified instructor",
    "sessions": [
      {
        "focus": "Footwork and arms",
        "ex": [
          "rh",
          "rt",
          "rw",
          "ra",
          "rtr"
        ]
      },
      {
        "focus": "Hip control",
        "ex": [
          "rh",
          "rc",
          "rf",
          "rfc",
          "rfo"
        ]
      },
      {
        "focus": "Whole-body practice",
        "ex": [
          "rw",
          "rt",
          "ra",
          "rac",
          "rf"
        ]
      }
    ],
    "tip": "Supervised reformer practice for people already familiar with the apparatus. Ask instructor to adjust springs and straps for each movement; never use fixed spring counts from another model."
  },
  {
    "slug": "gym-log-pilates-wall-beginner",
    "name": "Beginner Wall Pilates",
    "category": "Pilates",
    "level": "Beginner",
    "goal": "Supported mat and standing Pilates fundamentals",
    "equipment": "Mat and sturdy wall",
    "sessions": [
      {
        "focus": "Wall-supported core",
        "ex": [
          "breath",
          "wh",
          "wd",
          "wb",
          "spine"
        ]
      },
      {
        "focus": "Standing support",
        "ex": [
          "mount",
          "wp",
          "wl",
          "we",
          "ws",
          "bend"
        ]
      },
      {
        "focus": "Integrated foundations",
        "ex": [
          "pelvis",
          "wb",
          "wd",
          "wl",
          "wa",
          "child"
        ]
      }
    ],
    "tip": "Use a nonslip surface and a fixed wall; keep foot pressure light and avoid holding your breath."
  },
  {
    "slug": "gym-log-pilates-wall-core",
    "name": "Wall Pilates Core Control",
    "category": "Pilates",
    "level": "Beginner",
    "goal": "Trunk coordination with wall-supported feet",
    "equipment": "Mat and sturdy wall",
    "sessions": [
      {
        "focus": "Supine control",
        "ex": [
          "breath",
          "wh",
          "wd",
          "tap",
          "wb",
          "spine"
        ]
      },
      {
        "focus": "Core and alignment",
        "ex": [
          "pelvis",
          "wd",
          "dead",
          "rollback",
          "reach",
          "bend"
        ]
      }
    ],
    "tip": "Keep one foot supported whenever needed and reduce leg range before increasing repetitions."
  },
  {
    "slug": "gym-log-pilates-wall-glutes",
    "name": "Wall Pilates Glutes and Legs",
    "category": "Pilates",
    "level": "Beginner",
    "goal": "Hip extension, lateral hip endurance and supported squat holds",
    "equipment": "Mat and sturdy wall",
    "sessions": [
      {
        "focus": "Posterior hips",
        "ex": [
          "breath",
          "wb",
          "we",
          "clam",
          "heel",
          "fig"
        ]
      },
      {
        "focus": "Standing legs",
        "ex": [
          "mount",
          "ws",
          "wl",
          "we",
          "chair",
          "standside"
        ]
      },
      {
        "focus": "Lateral hip control",
        "ex": [
          "pelvis",
          "wb",
          "lift",
          "wl",
          "inner",
          "child"
        ]
      }
    ],
    "tip": "Keep hips level during single-leg movements and use shallow squat holds if knees are sensitive."
  },
  {
    "slug": "gym-log-pilates-wall-posture",
    "name": "Wall Pilates Upper Body and Alignment",
    "category": "Pilates",
    "level": "Beginner",
    "goal": "Supported shoulder movement and trunk control",
    "equipment": "Mat and sturdy wall",
    "sessions": [
      {
        "focus": "Wall upper body",
        "ex": [
          "mount",
          "shoulder",
          "wa",
          "wp",
          "bend",
          "child"
        ]
      },
      {
        "focus": "Mat and wall control",
        "ex": [
          "breath",
          "wd",
          "reach",
          "bird",
          "swan",
          "thread"
        ]
      }
    ],
    "tip": "Avoid forcing arms against the wall; maintain comfortable shoulder range."
  },
  {
    "slug": "gym-log-pilates-inner-thigh-sculpt",
    "name": "Mat Pilates Inner Thigh and Hip Control",
    "category": "Pilates",
    "level": "Intermediate",
    "goal": "Adductor endurance and balanced lateral hip control",
    "equipment": "Mat",
    "sessions": [
      {
        "focus": "Adductor and hip sequence",
        "ex": [
          "breath",
          "inner",
          "clam",
          "lift",
          "circle",
          "spine"
        ]
      },
      {
        "focus": "Hip stability",
        "ex": [
          "pelvis",
          "kick",
          "inner",
          "bridge",
          "heel",
          "fig"
        ]
      },
      {
        "focus": "Integrated sides",
        "ex": [
          "cat",
          "side",
          "inner",
          "lift",
          "bird",
          "bound"
        ]
      }
    ],
    "tip": "Use small controlled leg lifts without rotating the pelvis. Work both sides evenly."
  },
  {
    "slug": "gym-log-pilates-low-impact-core-sculpt",
    "name": "Low-Impact Pilates Core Sculpt",
    "category": "Pilates",
    "level": "Intermediate",
    "goal": "Controlled abdominal endurance without jumping",
    "equipment": "Mat",
    "sessions": [
      {
        "focus": "Supine abdominal work",
        "ex": [
          "breath",
          "tap",
          "single",
          "hundred",
          "rollback"
        ]
      },
      {
        "focus": "Seated and quadruped",
        "ex": [
          "cat",
          "sknee",
          "reach",
          "bird",
          "side",
          "spine"
        ]
      },
      {
        "focus": "Mixed trunk endurance",
        "ex": [
          "breath",
          "double",
          "tap",
          "plank",
          "rollback",
          "child"
        ]
      }
    ],
    "tip": "Sculpt refers to muscular endurance, not targeted fat loss. Keep the head down when needed and stop before technique breaks down."
  },
  {
    "slug": "gym-log-pilates-seated-mat",
    "name": "Seated and Supine Pilates",
    "category": "Pilates",
    "level": "Beginner",
    "goal": "Floor-based coordination with minimal wrist loading",
    "equipment": "Mat",
    "sessions": [
      {
        "focus": "Seated control",
        "ex": [
          "breath",
          "sknee",
          "rollback",
          "spine",
          "saw",
          "bend"
        ]
      },
      {
        "focus": "Supine control",
        "ex": [
          "pelvis",
          "tap",
          "wh",
          "dead",
          "bridge",
          "fig"
        ]
      }
    ],
    "tip": "For the wall heel slide, use a sturdy wall; alternatively slide the heel on the mat. Sit on a cushion if needed."
  },
  {
    "slug": "gym-log-pilates-hip-core-flow",
    "name": "Pilates Hip and Core Flow",
    "category": "Pilates",
    "level": "Intermediate",
    "goal": "Coordinated hip mobility and trunk stability",
    "equipment": "Mat",
    "sessions": [
      {
        "focus": "Trunk and hips",
        "ex": [
          "breath",
          "hundred",
          "circle",
          "tap",
          "single",
          "bridge"
        ]
      },
      {
        "focus": "Lateral flow",
        "ex": [
          "cat",
          "kick",
          "lift",
          "inner",
          "side",
          "saw"
        ]
      },
      {
        "focus": "Posterior and core",
        "ex": [
          "pelvis",
          "march",
          "heel",
          "swim",
          "bird",
          "spine"
        ]
      }
    ],
    "tip": "Move deliberately between exercises; pause when needed and maintain natural breathing."
  },
  {
    "slug": "gym-log-yoga-hatha-foundations",
    "name": "Hatha Yoga Foundations",
    "category": "Yoga",
    "level": "Beginner",
    "goal": "Steady foundational poses with mindful breathing",
    "equipment": "Mat; optional blocks and wall",
    "sessions": [
      {
        "focus": "Standing alignment",
        "ex": [
          "med",
          "mount",
          "chair",
          "w1",
          "tri",
          "tree",
          "rest"
        ]
      },
      {
        "focus": "Grounded poses",
        "ex": [
          "cat",
          "lunge",
          "cobra",
          "bound",
          "fold",
          "twist",
          "rest"
        ]
      },
      {
        "focus": "Hatha integration",
        "ex": [
          "mount",
          "w2",
          "angle",
          "dog",
          "sphinx",
          "fig",
          "rest"
        ]
      }
    ],
    "tip": "Hold each pose at an easy intensity, returning to a neutral stance between standing poses."
  },
  {
    "slug": "gym-log-yoga-hatha-intermediate",
    "name": "Intermediate Hatha Yoga Balance and Strength",
    "category": "Yoga",
    "level": "Intermediate",
    "goal": "Standing endurance, controlled balance and grounded mobility",
    "equipment": "Mat, wall and blocks",
    "sessions": [
      {
        "focus": "Standing endurance",
        "ex": [
          "mount",
          "high",
          "w2",
          "goddess",
          "angle",
          "tri",
          "rest"
        ]
      },
      {
        "focus": "Supported balance",
        "ex": [
          "mount",
          "tree",
          "w3",
          "pyramid",
          "chair",
          "half",
          "rest"
        ]
      },
      {
        "focus": "Grounded integration",
        "ex": [
          "cat",
          "dog",
          "cobra",
          "lunge",
          "sphinx",
          "twist",
          "rest"
        ]
      }
    ],
    "tip": "Use support for balance poses; do not sacrifice breathing or joint alignment for longer holds."
  },
  {
    "slug": "gym-log-yoga-yin-hips",
    "name": "Yin Yoga for Hips",
    "category": "Yoga",
    "level": "Beginner",
    "goal": "Gentle longer supported holds for hip mobility",
    "equipment": "Mat, blocks and cushions",
    "sessions": [
      {
        "focus": "Hip opening",
        "ex": [
          "med",
          "butter",
          "yinfig",
          "yinchild",
          "rest"
        ]
      },
      {
        "focus": "Hip flexors and rotation",
        "ex": [
          "med",
          "dragon",
          "yinfig",
          "rtwist",
          "rest"
        ]
      },
      {
        "focus": "Quiet hip sequence",
        "ex": [
          "butter",
          "wide",
          "yinfig",
          "sbound",
          "rest"
        ]
      }
    ],
    "tip": "Keep stretches mild and passive with plenty of support. Come out slowly; never persist through joint pain or numbness."
  },
  {
    "slug": "gym-log-yoga-yin-hamstrings",
    "name": "Yin Yoga for Hamstrings and Back",
    "category": "Yoga",
    "level": "Beginner",
    "goal": "Supported posterior-chain holds and gentle spinal mobility",
    "equipment": "Mat, strap and cushions",
    "sessions": [
      {
        "focus": "Supported hamstrings",
        "ex": [
          "med",
          "yinham",
          "yinfold",
          "rtwist",
          "rest"
        ]
      },
      {
        "focus": "Back and hips",
        "ex": [
          "yinchild",
          "wide",
          "yinham",
          "fish",
          "rest"
        ]
      }
    ],
    "tip": "Use bent knees and cushions; longer holds are optional and should remain comfortable."
  },
  {
    "slug": "gym-log-yoga-yin-full-body",
    "name": "Full Body Yin Yoga",
    "category": "Yoga",
    "level": "Beginner",
    "goal": "Slow supported holds with quiet transitions",
    "equipment": "Mat, blocks and cushions",
    "sessions": [
      {
        "focus": "Front and sides",
        "ex": [
          "med",
          "dragon",
          "fish",
          "butter",
          "rest"
        ]
      },
      {
        "focus": "Back and hips",
        "ex": [
          "yinchild",
          "yinham",
          "rtwist",
          "wall",
          "rest"
        ]
      },
      {
        "focus": "Full-body stillness",
        "ex": [
          "wide",
          "yinfig",
          "sbound",
          "fish",
          "rest"
        ]
      }
    ],
    "tip": "Take a few easy breaths in neutral after each hold; do not increase stretch intensity over the four weeks."
  },
  {
    "slug": "gym-log-yoga-restorative-chest",
    "name": "Restorative Yoga Chest and Shoulder Release",
    "category": "Yoga",
    "level": "Beginner",
    "goal": "Supported chest opening and low-effort shoulder mobility",
    "equipment": "Mat, bolster and cushions",
    "sessions": [
      {
        "focus": "Supported upper body",
        "ex": [
          "shoulder",
          "fish",
          "yinchild",
          "rtwist",
          "rest"
        ]
      },
      {
        "focus": "Quiet chest and back",
        "ex": [
          "med",
          "bend",
          "fish",
          "sbound",
          "rest"
        ]
      }
    ],
    "tip": "Support the neck in neutral and avoid overhead positions that cause shoulder symptoms."
  },
  {
    "slug": "gym-log-yoga-legs-standing",
    "name": "Yoga for Standing Leg Strength",
    "category": "Yoga",
    "level": "Intermediate",
    "goal": "Standing leg endurance with controlled transitions",
    "equipment": "Mat, blocks and wall",
    "sessions": [
      {
        "focus": "Standing strength",
        "ex": [
          "mount",
          "chair",
          "goddess",
          "w2",
          "angle",
          "rest"
        ]
      },
      {
        "focus": "Split stance",
        "ex": [
          "mount",
          "high",
          "w1",
          "w3",
          "pyramid",
          "rest"
        ]
      },
      {
        "focus": "Balanced legs",
        "ex": [
          "mount",
          "sunB",
          "goddess",
          "tree",
          "tri",
          "rest"
        ]
      }
    ],
    "tip": "Hold shallow stances if needed; rest between poses and never lock knees."
  },
  {
    "slug": "gym-log-yoga-runner-mobility",
    "name": "Yoga Mobility for Runners",
    "category": "Yoga",
    "level": "Beginner",
    "goal": "Gentle hip, hamstring and ankle-adjacent mobility",
    "equipment": "Mat, blocks and strap",
    "sessions": [
      {
        "focus": "Post-run hips",
        "ex": [
          "cat",
          "lunge",
          "split",
          "ham",
          "fig",
          "rest"
        ]
      },
      {
        "focus": "Standing mobility",
        "ex": [
          "mount",
          "pyramid",
          "w1",
          "dog",
          "sfold",
          "rest"
        ]
      },
      {
        "focus": "Recovery floor",
        "ex": [
          "yinchild",
          "knee",
          "bound",
          "twist",
          "wall",
          "rest"
        ]
      }
    ],
    "tip": "Use gentle recovery effort; avoid forcing mobility immediately after a hard run."
  },
  {
    "slug": "gym-log-yoga-gentle-spine",
    "name": "Gentle Yoga for Spinal Mobility",
    "category": "Yoga",
    "level": "Beginner",
    "goal": "Comfortable thoracic rotation and spinal movement",
    "equipment": "Mat and cushions",
    "sessions": [
      {
        "focus": "Thoracic rotation",
        "ex": [
          "cat",
          "thread",
          "bend",
          "rtwist",
          "rest"
        ]
      },
      {
        "focus": "Gentle extension",
        "ex": [
          "shoulder",
          "sphinx",
          "cobra",
          "fish",
          "child",
          "rest"
        ]
      },
      {
        "focus": "Spinal movement",
        "ex": [
          "mount",
          "standside",
          "cat",
          "twist",
          "yinchild",
          "rest"
        ]
      }
    ],
    "tip": "Move only through comfortable ranges; this is general mobility practice, not a back-pain treatment."
  },
  {
    "slug": "gym-log-yoga-beginner-sun-salutation",
    "name": "Sun Salutation Yoga Practice",
    "category": "Yoga",
    "level": "Beginner",
    "goal": "Learn repeatable modified sun salutations with breath awareness",
    "equipment": "Mat and optional blocks",
    "sessions": [
      {
        "focus": "Learn the pieces",
        "ex": [
          "mount",
          "sfold",
          "half",
          "cat",
          "cobra",
          "dog",
          "rest"
        ]
      },
      {
        "focus": "Link the sequence",
        "ex": [
          "mount",
          "sunA",
          "lunge",
          "dog",
          "child",
          "rest"
        ]
      },
      {
        "focus": "Practice fluency",
        "ex": [
          "mount",
          "sunA",
          "chair",
          "half",
          "tree",
          "rest"
        ]
      }
    ],
    "tip": "Use slow step-back transitions, knees down as needed, and skip any uncomfortable position."
  },
  {
    "slug": "gym-log-yoga-flexibility-full-body",
    "name": "Full Body Yoga Flexibility",
    "category": "Yoga",
    "level": "Beginner",
    "goal": "Balanced mobility for hips, hamstrings, chest and sides",
    "equipment": "Mat, blocks, strap and cushions",
    "sessions": [
      {
        "focus": "Standing mobility",
        "ex": [
          "mount",
          "standside",
          "pyramid",
          "tri",
          "angle",
          "rest"
        ]
      },
      {
        "focus": "Floor flexibility",
        "ex": [
          "cat",
          "lunge",
          "split",
          "ham",
          "bound",
          "twist",
          "rest"
        ]
      },
      {
        "focus": "Supported release",
        "ex": [
          "fish",
          "wide",
          "yinfig",
          "wall",
          "rest"
        ]
      }
    ],
    "tip": "Use props and mild stretching sensation; flexibility is not measured by how far you can force a pose."
  },
  {
    "slug": "gym-log-yoga-mindful-rest",
    "name": "Yoga and Mindful Relaxation",
    "category": "Yoga",
    "level": "Beginner",
    "goal": "Gentle movement followed by seated and supported rest",
    "equipment": "Mat, cushions and wall",
    "sessions": [
      {
        "focus": "Ground and settle",
        "ex": [
          "med",
          "shoulder",
          "cat",
          "yinchild",
          "rest"
        ]
      },
      {
        "focus": "Supported quiet",
        "ex": [
          "med",
          "sbound",
          "rtwist",
          "wall",
          "rest"
        ]
      },
      {
        "focus": "Easy full-body reset",
        "ex": [
          "mount",
          "standside",
          "knee",
          "fish",
          "med",
          "rest"
        ]
      }
    ],
    "tip": "Breathe normally without breath retention; use a chair or side-lying rest if preferred."
  }
];
export const MIND_BODY_PROGRAMS:Program[]=definitions.map(d=>({slug:d.slug,name:d.name,category:d.category,days:d.sessions.length,level:d.level,goal:d.goal,equipment:d.equipment,description:`${d.name} is a free four-week ${d.category.toLowerCase()} program with ${d.sessions.length} sessions per week, focused on ${d.goal.toLowerCase()}. Follow the individual movement prescriptions and progress at a comfortable pace.`,bestFor:`${d.level} participants looking for ${d.goal.toLowerCase()}.`,structure:d.sessions.map(s=>s.focus),notes:d.tip+" Stop if you experience sharp pain, dizziness or unusual symptoms."}));
export const MIND_BODY_BLOCKS:Record<string,SpecificProgram>=Object.fromEntries(definitions.map(d=>[d.slug,{duration:`4 weeks · ${d.sessions.length*4} sessions`,progression:"Week 1: use the low end of every target and learn the movements. Week 2: add repetitions or hold time within the range only if breathing and control are comfortable. Week 3: consolidate at a manageable target, without forcing range. Week 4: return to the low end and focus on quality and recovery. "+d.tip,accuracyNote:"Original Gym Log movement program; general fitness guidance, not individualized treatment or a substitute for an instructor.",workouts:Array.from({length:4},(_,week)=>d.sessions.map((s,i)=>({day:`Week ${week+1} — Day ${i+1}`,focus:s.focus,offsetDays:week*7+(d.sessions.length===2?i*3:i*2),guidance:["Start at the lower end of each target. Move slowly and breathe naturally.","Increase within the target range only if comfortable.","Consolidate technique at a comfortable target; no forced range.","Easy week: return to the low end of the targets."][week]+" "+d.tip+" Rest longer as needed and stop for sharp pain or dizziness.",exercises:s.ex.map(k=>{const [name,count,reps,rest,note]=moves[k];return writePrescription({name,sets:String(count),reps,load:"",rest:rest+" sec",notes:note||"Maintain comfortable breathing and controlled movement."});})}))).flat()}]));
