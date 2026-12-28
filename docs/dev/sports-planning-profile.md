# Sports planning defaults

Profile `1.2.0`, development data `0.4.2`, completes the 37 active exact definitions
selected by the Sports example inventory, including all four Cal-Intervals
stations. This is coverage of that explicit inventory, not the whole catalogue.

The coefficients are editable planning assumptions, not measured physiological
intensity, RPE, training recommendations or an ordinal skill classification.

Dead Bug and the one-leg glute bridge use a zero weight factor for the
bodyweight-only setup. Difficulty still follows the level mapping. The
one-leg bridge uses the push classification for this setup.

Standard pull-ups use 1 second up and 2 seconds down. Explosive pull-ups use
0.5 seconds up and 2 seconds down. The workbook receives the full repetition
time (3 or 2.5 seconds). Explicit setup or variant times take precedence.

Planning time defaults to 3 seconds per repetition and 2 seconds per metre,
approved on 2026-12-15. An assumption entry can specify `planningSecondsPerUnit`;
an exact setup overrides the variant-wide value, which overrides the shared
`planningTime` defaults. Seconds retain their literal duration; unknown units stay
unknown. These estimates do not prescribe movement tempo. Timed workouts retain
their explicit station work and rest durations. Per-side targets must include both
sides when calculating total work. Set rests and block transitions are workbook
strategy settings, applied only between performed sets or blocks, with no trailing
pause and no additional set rests inside fixed timed workouts.
Existing exercise-only defaults were extracted from the private Sports Library
at revision `061c5d942654606105e48ac8ebd89ad316293e36`. The public evidence copy
is `data/sources/sports/planning-defaults.json`; no plans, dates, results or
workbook package were imported. Each active assumption retains exact setup scope
and provenance in `data/sports-assumptions/assumptions.json`.

Two decisions were explicitly approved by the user on 2026-12-07:

- Strict handstand walk: difficulty 4, factor 0.
- Unassisted pistol, including cluster prescriptions: shared base difficulty 8,
  factor 0.03. Assisted and counterweight setups retain their separate defaults.

All selected definitions now have a canonical unit, count basis, load convention,
difficulty and factor. Mike Tyson push-up and inverted ring pike use repetitions;
the circuit's 30-second work / 20-second rest prescription remains independent
of those units. Bear crawl uses duration. High-pull execution is explicitly explosive, following its existing
instructions. Grip is inapplicable for the selected crawl, mobility and sliding
curl definitions; no grip angle is inferred.

Library exports can show an explicitly sourced qualitative pull/push label when
numerical balance is unavailable. The raw balance and resolved quantitative force
remain unknown; this display fallback must never create a numeric balance.
Known quantitative force takes precedence. Source references remain in row
provenance, rather than a second reference table.

Library format v2 omits skill levels entirely. Upstream skill classifications remain catalogue source metadata and are not reverse-engineered from planning difficulty. Unclear muscle
roles, incomplete movement ranges and instructions for nonspecific mobility
blocks remain unknown until their definitions are reviewed. This is separate
from scoring completeness. `--require-scoring` enforces only scoring inputs;
`test/sports-scoring-coverage.test.ts` checks every mapped Sports definition and
composite station against the current data, keeping arbitrary configurations
without exact evidence distinct.

Retained release 0.4.0 and its consumer fixtures stay unchanged. Current CLI
snapshots include the new defaults without a release cut or deployment.

## Force review, 2026-12-08

The user approved Inverted ring pike as a hanging/pull pattern (balance 0),
and ordinary/strict Handstand walk as supporting/push patterns (balance 1).
These are catalogue movement-pattern conventions, not measured force or muscle
activation shares. Approval and rationale are retained in
`data/sources/sports/force-review.json` and the exercise source references.
Both handstand-walk variants inherit the same exercise-level convention.

The former 38th definition, Wrist/shoulder mobility, is an open-ended block rather
than one reproducible exercise. It is retired without a successor, excluded from
active Sports mappings and scoring. Example plans retain the intention as an
optional free note. Historic snapshots, IDs and historical planning assumptions
remain available; specific wrist/shoulder drills can be selected independently.
