export const WORKOUT_COMPARISONS=[
  {
    "slug": "hevy",
    "brand": "Hevy",
    "description": "Compare Gym Log and Hevy for free workout tracking, routine limits, training history, web access and program planning.",
    "intro": "Hevy is a strong choice for social lifting and native mobile tracking. Gym Log is a calendar-first alternative for people who want to plan whole training blocks and log their actual results without paying for core tracking.",
    "rows": [
      [
        "Free workout logging",
        "Unlimited workout logs",
        "Free workout tracking"
      ],
      [
        "Free routines",
        "Unlimited calendar workouts; import programs",
        "Up to four saved routines"
      ],
      [
        "Progress history",
        "All-time structured workout progress and rep records",
        "Free history limited to three months; Pro unlocks unlimited history"
      ],
      [
        "Devices",
        "Responsive browser app; home-screen installation",
        "iOS, Android and web"
      ],
      [
        "Social and integrations",
        "Workout sharing; coach connections",
        "Social feed and supported device integrations"
      ],
      [
        "Personal cloud history",
        "Pro backup and restore; free history is device-local",
        "Multi-device syncing"
      ]
    ],
    "sections": [
      [
        "Planning a four-week block",
        "If you alternate upper and lower body days or mix strength with yoga, Gym Log lets you put the entire block on dated calendar slots and move incomplete personal workouts when your schedule changes. Hevy organizes workouts around saved routines and also offers preset plans."
      ],
      [
        "Logging at the gym",
        "Both support structured sets and progress review. Gym Log also offers notebook logging when you prefer free-form training notes. Hevy may be a better fit if its native app, social community or wearable support is central to your routine."
      ],
      [
        "Moving your training history",
        "Export or preserve your existing Hevy records before switching. Test a new program in Gym Log first. Optional Pro supports reviewed CSV import and export, but an arbitrary Hevy export is not guaranteed to import without formatting changes."
      ]
    ],
    "faq": [
      [
        "Is Gym Log a free Hevy alternative?",
        "Yes. Core logging, the workout calendar, the public program library and structured exercise progress are free. Optional Pro adds cloud backup and private media tools."
      ],
      [
        "Does Gym Log have the same social or watch features as Hevy?",
        "No. Gym Log is browser-first and focuses on calendar planning and logging rather than duplicating Hevy's social and wearable ecosystem."
      ],
      [
        "Can I use both apps on a computer?",
        "Yes. Hevy has a web interface and Gym Log runs in a supported browser. Gym Log's free personal workout history remains device-local; Pro provides backup and restore."
      ]
    ],
    "sources": [
      [
        "Hevy official feature guide",
        "https://help.hevyapp.com/hc/en-us/articles/33106320824727-Everything-You-Need-to-Know-About-the-Hevy-App-2026-Features-Guide"
      ],
      [
        "Hevy website",
        "https://www.hevyapp.com/"
      ]
    ]
  },
  {
    "slug": "strong",
    "brand": "Strong",
    "description": "Compare Gym Log vs Strong for free workout logging, routine limits, calendar scheduling, program selection and progress tracking.",
    "intro": "Strong is an established strength-training log with a streamlined native app. Gym Log offers a different approach: schedule your workouts in a calendar, choose a ready-made training block and log your progress from a browser.",
    "rows": [
      [
        "Free workout logging",
        "Unlimited workout logs",
        "Unlimited saved workouts"
      ],
      [
        "Free saved routines",
        "Unlimited calendar workouts; import programs",
        "Up to three custom routines"
      ],
      [
        "Training planning",
        "Dated workout calendar, scheduling and program imports",
        "Saved workout routines and scheduling features"
      ],
      [
        "Progress tools",
        "All-time structured results and rep records",
        "Advanced charts and training tools; some require Pro"
      ],
      [
        "Devices",
        "Responsive web app for phone and desktop",
        "Native iOS and Android apps; Apple Watch support"
      ],
      [
        "Data portability",
        "CSV import/export and cloud backup with Pro",
        "CSV export and Strong Cloud"
      ]
    ],
    "sections": [
      [
        "When your training week changes",
        "A calendar-first workflow makes it easy to see what is scheduled, what is completed and what needs moving. If you travel or shift a leg day, move incomplete personal workouts to another date rather than rebuilding your entire routine."
      ],
      [
        "When you want a plan, not only a log",
        "Gym Log offers a public program library organized by goals, equipment, experience and training frequency. Browse a starting plan, import it to your calendar and customize it. Strong is especially attractive if you already know your routine and want a focused lifting log."
      ],
      [
        "Switching without losing your records",
        "Keep an export of your Strong data. Start a new training block in Gym Log or review a compatible CSV with optional Pro import. Existing history is not automatically transferred between the apps."
      ]
    ],
    "faq": [
      [
        "Is Gym Log free to use instead of Strong?",
        "Yes. Core workout tracking, calendar planning, programs and all-time structured progress are free. Private media storage and backup are optional Pro features."
      ],
      [
        "Can I log supersets and personal records?",
        "Gym Log supports structured training including grouped exercises, individual set results and exercise personal records. Compare the logging workflow in each app before switching."
      ],
      [
        "Does Gym Log have an Apple Watch app?",
        "Gym Log is a responsive web app, not a native Apple Watch app. Strong may be preferable if watch-based logging is a priority."
      ]
    ],
    "sources": [
      [
        "Strong official website",
        "https://www.strong.app/"
      ],
      [
        "Strong official App Store listing",
        "https://apps.apple.com/ca/app/strong-workout-tracker-gym-log/id464254577"
      ]
    ]
  }
];
export const COMPARISON_PATHS=['/compare',...WORKOUT_COMPARISONS.map(c=>'/compare/'+c.slug)];
