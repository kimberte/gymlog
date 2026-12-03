# Exercise identity reconciliation — phase 1
Source snapshot d7bc0578bdf9eefbf8db2b8143c6b31747e4e125, audit: 500 programs, 5,570 workout entries and 19,578 slots; 565 editor labels, 528 public slugs.

- 104 explicit synonym groups; exact case matches unified. Combined unique case-insensitive labels 923 → 816; public detail identities 528 slug records → 526 distinct names.
- Registry preserves original detailed metadata and old public slug lookup; public listing and sitemap only expose canonical authored records. Picker-only records remain selectable and have no invented instructions.
- Both editors search the same registry, including aliases; trainer favorites/recent and both progress dashboards resolve aliases without rewriting saved workouts.
- Program output normalizes exact names/prefixes without changing prescription targets. Ambiguous names, alternative slots and historical generic movements remain for contextual review. No destructive DB migration. Existing public URLs still render with canonical metadata.
- The registry ID is initially the normalized canonical name; freeze this value if display names change later. Do not collapse seated/standing, paused/standard, machine/free weight or distinct cardio metrics.
- Future phases: resolve older ambiguous exercise slots, fill missing authored metadata, review remaining synonyms with movement/equipment details, and verify live import, history and favorites.
