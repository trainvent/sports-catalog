# Sports planning defaults

Profile `1.1.0`, development data `0.4.1`, completes the 38 exact definitions
selected by the Sports example inventory, including all four Cal-Intervals
stations. This is coverage of that explicit inventory, not the whole catalogue.

The coefficients are editable planning assumptions, not measured physiological
intensity, RPE, training recommendations or an ordinal skill classification.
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
of those units. Bear crawl and the combined wrist/shoulder mobility block use
duration. High-pull execution is explicitly explosive, following its existing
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
