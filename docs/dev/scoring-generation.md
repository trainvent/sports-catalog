# Generate Scoring from Daily and Library

```sh
npm run fill:scoring -- --workbook input.xlsx --output scored.xlsx \
  --bindings selections.json --json
```

Node 24+ is required. The feature uses the same portable XLSX writer as the
[website completion flow](workbook-completion.md), without Python or a private
authoring runtime. The feature runs locally. It does not query an API, change catalogue
records, publish anything, or overwrite inputs/outputs. `--check` resolves and
validates without saving a workbook. Exit codes: 0 success, 1 validation, I/O or runtime failure. JSON output includes counts, completeness and warnings.

The supported input is the compact two-header-row Daily layout and Library v2,
in English or German. `ExerciseArsenal` supplies IDs, units, difficulty and load
factor. Optional `FixedWorkouts` supplies named round-based workouts, validated
station intensity and set multiplier. Existing catalogue provenance and custom
properties are retained. Exercise names may repeat across exact setups.

The generator replaces only the Scoring build and its managed score links:
one exercise row per Daily prescription, and one session row per Daily row,
side by side at A:Q and S:X. It creates neither a Daily extraction table nor a
duplicate Library/reference table. No old Scoring value, exercise ID, row count,
set count or summary is read as generation input. An empty Scoring sheet works.
Adding/removing Daily rows or changing sets changes the build on the next run.
Existing entered dates, results, flags, loads, notes and other worksheet inputs
are checked for preservation. Direct CLI generation never rebases dates.

## Prescription grammar

Use one line per exercise:

```text
A) Exact Library ID or declared label: 3 x 8
B) Hold: 2 × 30 sec
C) Distance drill: 3 x 4 m
D) Variable repetitions: 8/6/4
Intervals: 5 rounds
```

The exact shorthand `Cal-Intervals` means five rounds. Explicit targets such as
`Cal-Intervals: 3 rounds` retain their meaning for historical plans. Other bare
exercise or workout names remain invalid; they do not receive guessed targets.

Units and per-side counting conventions come exclusively from Library, including
rounds from FixedWorkouts. Daily only supplies identities, sets and quantities.
Unit suffixes are optional and used solely to reject contradictions: for a
seconds-based Library exercise, write `2 x 90` or `2 x 90 sec`, not `2 x 1.5 min`.
The tool never converts or guesses a unit from Daily. Repetitions per side retain
the Library counting convention;
there is no automatic doubling. Result slots must be numbered consecutively and
have sufficient capacity. Numeric results use the prescribed unit; arbitrary
time strings, tempo/rest prose and malformed lines fail instead of disappearing.

Formula-based Daily Plan text uses its loaded value. After changing prescription
text, run the CLI again. Editing results, completion flags, loads or Library
coefficients updates ordinary spreadsheet formulas without regenerating the build.
Scoring IDs and target totals are generation output and should be regenerated,
rather than edited as a second planning source.

## Exact selections

Resolution order is explicit row selection, explicit label binding, exact ID,
declared workbook alias, then unique display name. Whitespace/case normalization
is allowed; fuzzy matches and guessing a setup are not. Duplicate IDs are errors.

```json
{
  "version": 1,
  "labels": { "Pull practice": "catalog:pull-up|straight-bar" },
  "rows": [
    { "dailyRow": 8, "group": "A", "exerciseId": "catalog:pull-up|straight-bar-band-assisted" }
  ],
  "skipRows": [12]
}
```

Bindings are optional when IDs/aliases are unambiguous. Row selections are tied
to Daily row/group; stale selections fail validation. `skipRows` explicitly
excludes non-scored sessions. No selection is inferred from old Scoring cells.
The `.scoring.json` sidecar records resolved IDs, per-set targets, source row links,
formula version, input hash and binding hash; it contains no notes or copied plan
prose. Preserve bindings alongside their source workbook for replay.

## Calculations and missing values

Targets and quantities are extracted once. Short formulas then calculate recorded
total, target achievement, loaded difficulty, set weight and contribution.
Unconfirmed result placeholders never count as training. A confirmed numeric zero
is a real result. A named setup without numeric load remains unavailable and is
reported as a warning; blank load plus blank setup means bodyweight (0 kg).
Negative kg requires an explicitly named assistance setup.

Loaded difficulty is capped at 10. Added kg multiplies difficulty by
`1 + kg × factor`; assistance divides by `1 + abs(kg) × factor`. Set weight is
the number of sets, or rounds × workout multiplier. Session planned intensity is
the set-weighted mean, rounded to one decimal, only when every contribution is
available. Performance is the median of available exercise percentages, retaining
zero. The build looks up Library IDs dynamically, so sorting Library rows does
not reassign coefficients. Missing/duplicate live references keep affected
intensities unavailable instead of reducing the denominator silently.

## Reuse and verification

`lib/workbook/scoring/plan.ts` exposes `buildScoringPlan` over bounded worksheet
snapshots, table metadata and optional bindings; it has no filesystem or runtime
dependency. `formulas.ts` builds the worksheet relationships and `values.ts`
supplies initial formula caches. `lib/workbook/xlsx/scoring.ts` patches the
package, formatting and managed links for both the browser and CLI. A later MCP adapter can call this
same planning API; no workbook-specific logic needs to move into the plugin.

Public tests use synthetic definitions and schedules only. They cover empty or
corrupt prior Scoring, exact setup resolution, aliases, growing Daily sessions,
units, variable targets, completion/results, signed loads and localized headers.
Private Sports examples stay in the consumer repository. Their completion command
first creates Library through the catalogue CLI, then calls this CLI to generate
Scoring from scratch and verifies the final import.
