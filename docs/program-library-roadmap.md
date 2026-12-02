# Program library roadmap — November 28, 2026

Goal: 500+ genuinely distinct importable programs. Baseline source audit: 343 unique catalog slugs, 112 dedicated definitions, 231 generated adaptations; 35 additional unique SEO templates. These are source counts, not proof that all are fully structured.

## Batch 1
- Upgrade gym-log-beginner to a four-week, 12-session original block.
- Add gym-log-2-day-dumbbell-foundations (8 sessions) and gym-log-3-day-glute-strength-foundations (12 sessions).
- All 32 sessions use explicit offsets, rest and individual RIR targets for resistance work. Timed core work uses duration, not invented RIR. Actual weight stays blank. Week 4 reduces volume/effort. Guidance includes warm-up and progression.
- Canonical name validation against exercises.ts completed before commit; check scheduled day counts and set target shape. Full browser and production import QA pending. Source count expected 345 catalog entries and 115 dedicated definitions, 230 adaptations; verify actual deployed counts.
- Readable display for canonical serialized prescriptions; structured importer retains readable instructions and avoids mapping distance prescriptions as reps in personal imports.

## Next priorities
1. Verify production build and import these exact blocks in personal Notes/Structured and trainer builder. Add automated round-trip validation for serialization, dates and targets. Make duration/distance/percentage parsing consistent across all entry points. Ensure whole-program guidance remains available.
2. Enrich existing dedicated and generated programs in small batches, prioritizing distinct original plans and high-value training goals. Label third-party adaptations; never reproduce paid plans or invent official loading rules.
3. Consolidate SEO templates, preserve URLs and distinguish variants from duplicates. Expand originals only with clear differences in frequency, goal, equipment and experience. Maintain coverage counts and test results here.
4. Target 500+ verified useful entries, not superficial duplicates. Coordinate atomic main writes with daily blogs and other development tasks.

## Marketing alignment
- Trainer landing hero, library section, plan inclusions, FAQ and metadata highlight the actual unique main catalog count computed from PROGRAMS. Featured original cards link to real program pages. Consumer welcome page highlights direct calendar import with Notes or Structured choice. Counts grow automatically at deployment; copy distinguishes starter routines/adaptations from fully programmed blocks rather than claiming every entry has full multiweek detail. No pricing, import behavior or program data changes in this marketing pass.

## Batch 2 — manual expansion
- Added 12 distinct four-week originals: gym-log-2-day-machine-strength, gym-log-3-day-barbell-strength-base, gym-log-4-day-upper-lower-muscle, gym-log-3-day-kettlebell-fundamentals, gym-log-3-day-bodyweight-no-equipment, gym-log-3-day-bench-emphasis, gym-log-4-day-glute-upper-balance, gym-log-3-day-express-25, gym-log-5-day-bodybuilding-balanced, gym-log-2-day-weekend-full-body, gym-log-3-day-deadlift-technique, gym-log-4-day-dumbbell-home-muscle.
- 156 scheduled sessions and 1591 programmed set targets. Verified exact exercise names, new slug uniqueness within primary catalog and originals, days and offsets, rep/time format, set/rest limits. Uses the existing four-week generator with 3/2/2/4 RIR for rep-based movements, recovery week, no fixed loads. Full importer round-trip and browser QA remain outstanding.
- Expected main catalog 357; dedicated definitions 127; remaining adaptations 230. Continue existing-program quality upgrades as well as expansion.

## Batch 3 — manual existing-program enrichment and originals
- Upgraded 12 previously generated catalog entries and added 4 originals: full-body-beginner-2-day, full-body-beginner-4-day, upper-lower-beginner-3-day, beginner-machine-full-body, beginner-cable-full-body, novice-powerbuilding-3-day, women-glute-hypertrophy-3-day, women-glute-hypertrophy-4-day, over-60-strength-2-day, hotel-dumbbell-3-day, travel-workout-2-day, resistance-band-full-body, gym-log-2-day-squat-strength, gym-log-3-day-pull-up-base, gym-log-3-day-push-up-foundations, gym-log-4-day-shoulder-arm-emphasis.
- 188 scheduled sessions and 1678 set prescriptions; source name, rep/time, set and offset validation passed. Personal calendar import now prefers catalog plans over overlapping legacy SEO templates, consistent with trainer imports.
- Added test:programs for real serialization, dates, canonical names, trainer/personal set parity, hidden notes round-trip and blank actuals. Runs before Vercel production build; execution results pending. Catalog expected 361, dedicated definitions 143, remaining adaptations 218.

## Batch 4 — existing-catalog upgrades
- Upgraded 8 existing generic entries: home-dumbbell-2-day, home-dumbbell-3-day, home-dumbbell-5-day, resistance-band-upper-lower, no-equipment-5-day, general-fitness-2-day, masters-strength-3-day, strength-mobility-3-day. 108 sessions and 981 set targets; four-week progression, explicit offsets, rest, effort targets for resistance, no fixed loads. Minute-based cardio now treated as timed (no RIR). Existing catalog slugs preserved. Source validation passed; production test:programs and browser QA pending. Expected catalog 361, dedicated definitions 151, generated adaptations 210.

## Batch 5 — manual strength and hypertrophy enrichment
- Added 2 originals and upgraded 6 existing generated programs: novice-powerbuilding-4-day, intermediate-powerbuilding-3-day, hypertrophy-beginner-3-day, hypertrophy-beginner-4-day, women-strength-3-day, no-equipment-3-day, gym-log-2-day-hip-hinge, gym-log-3-day-machine-hypertrophy. 100 scheduled sessions, 970 programmed set targets. Exact exercise-name membership, offsets, set limits, target syntax and existing definition conflicts checked; existing dedicated definitions not overwritten. Four-week progression and recovery week, no fixed loads or invented actuals. Expected 363 catalog entries, 159 dedicated definitions, 204 adaptations. Production test and browser QA pending.

## Batch 6 — manual program-only expansion
- Added 4 originals and upgraded 8 existing generated programs: advanced-powerbuilding-4-day, hypertrophy-intermediate-5-day, women-strength-4-day, women-hypertrophy-4-day, masters-strength-4-day, adjustable-dumbbell-full-body, travel-workout-3-day, general-fitness-3-day, gym-log-2-day-upper-focus, gym-log-3-day-cable-and-dumbbell, gym-log-3-day-posterior-chain, gym-log-4-day-short-session. 168 scheduled sessions, 1647 programmed set targets. Exact exercise membership, unique slugs, offsets, set/rest and target syntax checked; no existing dedicated definitions overwritten. Four-week schedules, progression, recovery weeks, timed cardio where appropriate, no fixed user loads. Expected 367 catalog entries, 171 dedicated definitions, 196 generated adaptations. Production test and browser QA pending. No app feature or billing changes.


## December 2 — targeted original programs
- Added 12 distinct four-week originals: gym-log-court-tennis-strength, gym-log-soccer-in-season-strength, gym-log-swimmer-dryland-strength, gym-log-climber-antagonist-strength, gym-log-hiker-uphill-downhill, gym-log-basketball-offseason-base, gym-log-desk-break-strength, gym-log-barbell-no-bench, gym-log-one-dumbbell-asymmetrical, gym-log-low-impact-conditioning-strength, gym-log-arms-shoulders-two-day-addon, gym-log-four-day-glute-hamstring-machine.
- 120 scheduled sessions, 1161 set targets. Validated source-level catalog slug uniqueness, exercise names, weekly offsets, set counts, rest and target syntax. Production importer tests and browser QA pending. Catalog moves from 422 to 434. No unrelated changes.


## December 2 — second targeted batch
- Added 16 original four-week blocks: gym-log-hockey-offseason-strength, gym-log-volleyball-strength-base, gym-log-boxing-strength-support, gym-log-paddling-strength-endurance, gym-log-downhill-ski-preseason, gym-log-four-day-chest-priority, gym-log-three-day-arm-priority-full-body, gym-log-three-day-cable-only, gym-log-double-kettlebell-strength, gym-log-outdoor-park-calisthenics, gym-log-five-day-micro-workouts, gym-log-overhead-press-priority, gym-log-snatch-grip-posterior-chain, gym-log-dumbbell-bench-only-strength, gym-log-machine-quad-priority-four-day, gym-log-bodyweight-tempo-foundations.
- 192 scheduled sessions, 2052 set targets. Validated catalog slug uniqueness, distinct session prescriptions, canonical exercise names, weekly offsets, sets, rest and target syntax, and parsed complete block array. Catalog moves from 434 to 450; explicit original blocks 126 to 142. Production importer test and browser QA pending. No unrelated changes.
