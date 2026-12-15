# Exercise database and workbook: missing data and integration work

Status: pinned core-inventory and deployed-API audit complete; Library export and terminal population implemented. Full workbook/scoring validation remains separate.
Checked: 2026-12-07 against immutable catalogue release `0.4.0` and the public API.

Follow-up: [Ready-made XLSX export](xlsx-workbook-export.md) records the shared
generator, request contract, Library download and existing-workbook population.
The broader scoring gaps remain prerequisites for later full-workbook integration.

## Current delivery scope and audit result

The user subsequently requested a standalone **Library tab only**, and then an
existing workbook plus a structured request that populates Library while keeping
unrelated sheets and formulas. Those requests supersede the hidden `_Database`
requirement for this first Library export/population milestone. They do not
approve migration of personal session records or establish score compatibility.
The broader architecture below remains follow-up context for a complete workbook.

The reproducible audit is implemented in `lib/audit/workbook-coverage.ts` and
`scripts/audit-workbook.ts`; see [resolution rules](../docs/dev/workbook-coverage.md).
Generated reports are saved under `~/Dokumente/Agenten/sports-catalog/`:
`workbook-exercise-coverage-0.4.0.md`, its provenance-rich JSON companion, and
`workbook-api-freshness-2026-12-07.json`.

- The already-approved native Sports inventory has **41 entries**: 38 single
  exact identities, one composite (Cal-Intervals), one ambiguous bar-muscle-up
  reference (straight bar versus band assistance), and one flagged partial wall
  HSPU decision. There are no invalid retained references. The 40 current generic
  template-reference IDs introduce no new IDs; the native inventory additionally
  carries the composite separately. No personal plans were inspected or copied.
- Across **38 distinct variant/setup pairs**, missing English metadata includes:
  unit/count basis 4 each, balance 17, level 32, default difficulty 28, weight
  factor 34, primary muscles 1, secondary muscles 2, and instructions 2. These
  are per-field gaps, not missing-exercise counts. Execution/range/grip gaps
  remain separately recorded in the full matrix.
- Double kettlebell snatch resolves to `reps`, bilateral counting and combined
  pair load; its default difficulty is **9** from level mapping version 1 and
  its weight factor is **null**, not the screenshot's unverified 2% per kg.
  Mike Tyson push-up retains unknown unit/counting, difficulty **4** and an
  explicit known factor **0**. No catalogue values were changed.
- The deployed manifest advertises **0.2.0 / schema 1.0.0**. Its advertised
  immutable catalogue matches local 0.2.0 bytes exactly (SHA-256
  `2ce3851eaaf32c87522227a50eabb0363919eff21bf2880ebbb731ed60bf4834`).
  It is not local 0.4.0 (SHA-256
  `9cbc74e7ff6db3c7f64bb52265c50a24491d87223e23ca600c502873fa51df6e`),
  and the deployed 0.4.0 manifest route returns 404. Use a pinned release snapshot
  for the generator; current public endpoints cannot certify latest coverage.
- Agile Company Knowledge had no relevant Sports source. Source freshness was
  attempted with `omnigraph-ingest --project trainvent-it`; the result is
  **unverified** because this workstation lacks the reviewed project map. No
  imported evidence was relied on as current project state.

Missing optional facts may remain unavailable in a Library export. The unresolved
session-score formula and broader workbook migration questions below do not
block this first Library-only milestone; they still block a claim of equivalent
workbook/session scoring.

## Agreed architecture

- Maintain curated exercise definitions centrally in the Sports Catalog. Its existing JSON records in Git are the source of truth; “DB” does not require introducing a separate database service.
- At XLSX generation time, resolve the selected catalogue version and embed the exercise data needed by the workbook in a hidden `_Database` sheet. Workbook lookups and calculations use that embedded snapshot. Opening or recalculating the workbook must not depend on live API calls.
- Reserve the visible `Library` sheet for user-created exercises unavailable in the central catalogue. Do not copy the central catalogue there for manual maintenance.
- Use the same logical exercise model and validation rules for catalogue and custom exercises. Resolve both into the same calculation input shape; retain their distinct origin and stable IDs. The exact workbook column layout and custom ID convention still need definition.
- Keep catalogue metadata separate from session facts such as recorded repetitions, work time, load, date and protocol. A weight or timed prescription does not create a new exercise identity.
- Embed catalogue/schema/assumption/calculation versions and provenance so workbook results can be traced. Define the snapshot columns and refresh procedure during consumer integration.

These are integration requirements, not a claim that the existing workbook or generator already implements them. The original note changed documentation only; the Library export/population implementation is recorded in the current delivery scope above.

## Evidence and limits

The reference conversation is [Exercise API Prüfung](chatgpt-conversation://6b15c901-de8c-83ea-9301-9a137c58b56a). Its retrieved user messages confirm the central DB, custom-only Library and generation-time approach; its assistant messages are unavailable content references. The attached screenshot exposes only columns B–I and two rows. It is not a complete workbook specification or exercise inventory.

Inspected local sources:

- `README.md`, `docs/dev/catalogue-data.md` and `docs/dev/api.md`: catalogue ownership, exports, inheritance, provenance and configuration matching.
- `tasks/spec.md`, especially “Fields and inheritance”, “Difficulty and load” and “Measurement convention”: existing agreed semantics.
- `schemas/exercise.schema.json`, `schemas/variant.schema.json` and `schemas/sports-assumptions.schema.json`: fields and permitted unknown states.
- `lib/model/resolve.ts` and `data/sports-assumptions/assumptions.json`: resolution and load adjustment.
- Native exercise/variant files for Mike Tyson push-up and double kettlebell snatch: limited spot checks below.

The initial note did not inspect the live API or a complete workbook. The later scoped audit above now verifies deployed-version freshness and the retained core inventory; it does not claim coverage of every exercise in external plans or complete workbook score compatibility.

## Fields: already modeled versus missing work

The screenshot's visible Library columns are Unit, Exercise ID, Force, Level, Default difficulty (0–10), Default weight factor (% per kg), Primary muscles and Secondary muscles. Columns outside that crop remain unverified.

| Data needed | Existing catalogue support | Missing data or integration definition |
| --- | --- | --- |
| Stable identity and readable names | Exercise IDs, variant IDs, setup IDs, localized names and aliases | Specify workbook references for exercise + exact variant/setup or composition selection. Map legacy source IDs explicitly; never rely on display names alone. |
| Origin, lifecycle and evidence | Sources, review status, deprecation and replacement links | Embed origin/version/review metadata and define custom ID collision handling. Do not treat an upstream ID as a current catalogue ID. |
| Unit and counting | `unit`, `countBasis` | Audit unknown values. Distinguish a timed work interval from the movement's repetition unit; define how the workbook records either. |
| Equipment and load | Setups, compatibility pairs, `loadConvention` | Carry the exact setup and load basis into generation: added kg, total external kg including bar, or combined pair. Session load stays separate. |
| Force classification | Curated balance plus separate static state; resolved force classification | Define the workbook projection for dynamic and static classifications. Never convert an upstream push/pull label into a numerical balance. |
| Level and base difficulty | Variant/setup level; reviewed Sports assumptions or versioned level mapping | Audit unresolved defaults and show their provenance. A reviewed record can still contain unknown fields. |
| Load sensitivity | Nullable, nonnegative `weightFactor`, with provenance | Audit missing coefficients; define percentage formatting and fractional storage consistently. Blank is not zero. |
| Muscles and instructions | Exercise/variant metadata and pair-specific muscles | Resolve inheritance for the exact configuration; audit missing instructions, muscle lists and required translations. Do not borrow facts from a similar movement. |
| Configuration identity | Composition selections, resolver keys and exact preset evidence | Define the workbook representation. Permitted new combinations may have no reviewed muscles, instructions or coefficients. Leave those unknown. |
| Session and scoring context | Session facts are outside the catalogue | Specify work/rest, rounds, repetitions, per-side results, assistance and score inputs in the consumer model. Do not add these as exercise defaults without an explicit rule. |

Absence can mean inheritance; explicit `null`, `"unknown"` and empty lists have distinct meanings under the catalogue contract. Preserve those distinctions during export. Sports assumption resolution specifically prefers a non-null pair value, then a non-null variant-wide value; difficulty can then fall back to the versioned level mapping. Do not replace these rules with blanket spreadsheet blank-to-zero handling.

## Concrete local gaps and differences

- **Mike Tyson push-up:** native exercise and variant `mike-tyson-push-up` exist. The variant's `unit`, `countBasis`, `execution`, `range`, `grip` and `level` remain unknown. Its reviewed planning entry supplies difficulty **4** and weight factor **0**; the level does not need to be guessed to obtain that difficulty. Primary and secondary muscles are present. The screenshot's `seconds` is not proof of the catalogue's measurement semantics. Confirm whether it describes a timed station before changing catalogue data.
- **Double kettlebell snatch:** the active variant is `double-kettlebell-snatch` under exercise `kettlebell-snatch`, with setup `two-kettlebells`, `unit: reps`, bilateral counting and combined-pair load. The former exercise ID `double-kettlebell-snatch` is deprecated and points to `kettlebell-snatch`. Execution, range and grip remain unknown. The source reference preserves `Double_Kettlebell_Snatch` exactly. The screenshot's `seconds` again needs a movement-unit versus timed-station decision.
- The screenshot shows a double-snatch coefficient of **2% per kg**. Its provenance and resolution against current assumptions must be checked in the audit; the screenshot alone does not establish a current API value.

These examples identify field-level work, not a complete missing-exercise list. Leave other exercise matches unverified until the inventory audit.

## Scoring: existing definitions and unresolved decisions

Already recorded in `tasks/spec.md` and the local resolver:

- Difficulty is a planning scale from **0 to 10**, not measured biomechanics. The versioned level mapping is beginner **2**, intermediate **6**, expert **9**; reviewed local defaults can take precedence.
- Store the weight factor as a fractional coefficient per kg: `0.02` means **2% per kg**, not `2`.
- For base difficulty `d`, factor `f` and nonnegative added load `k`: adjusted difficulty is `min(10, d × (1 + k × f))`.
- For quantified assistance of magnitude `k`: adjusted difficulty is `min(10, d ÷ (1 + k × f))`.
- Unknown base difficulty, load or factor stays unavailable under the current adjustment function. Explicit zero and unknown are different. Do not invent kg equivalents for named bands or assistance devices.
- Repetition results for unilateral/alternating exercises are per side; ambiguous legacy totals need review. Time and distance are not multiplied by a side convention.
- Existing catalogue policy calls for updated derived scores in active plans, including completed sessions, while raw session facts remain unchanged. Archived plans retain their self-contained snapshot and scores. Workbook integration still needs to implement this policy and define treatment of earlier workbook-edited coefficients.

Still to define or validate before claiming score compatibility:

- The complete session score formula: how repetitions, seconds, distance, adjusted difficulty, sets and rounds combine; normalization between units; aggregation and rounding.
- Whether seconds mean hold duration, timed work, or a result measure for each relevant exercise; never equate a second to a repetition without an agreed conversion.
- Handling of partial completion, missing results, explicit zero/failure, unknown coefficients, unquantified assistance and bilateral versus per-side entries.
- The relationship between dynamic/static classification, pull/push balance, muscle summaries and any score. Do not infer numerical muscle contributions from primary/secondary labels.
- The minimal required fields for a custom Library exercise to be selectable versus eligible for scoring, including which unknown values block a calculation.
- Workbook update/version behavior, active-plan recalculation, archive freezing and migration of legacy references/edited defaults. Existing stored data changes remain separately scoped.

## Pending validation and API coverage audit

- [ ] Inspect the actual target workbook and generator, all Library columns, formulas, validations, named ranges, hidden sheets and exercise references. The screenshot cannot establish these.
- [x] Audit the retained core source inventory and exact variant/setup targets. A complete inventory of arbitrary external plans remains consumer input; session protocols are not inferred from aliases.
- [x] Pin release 0.4.0 and compare the deployed advertised release bytes; document that the public service still serves 0.2.0.
- [x] Record one audit row per retained core reference with exact/ambiguous/review status, resolved IDs, metadata gaps, provenance and action. New requests are checked by the same resolver.
- [x] Verify case-sensitive references and deprecated replacement reporting without automatic successor selection; distinguish identity support from metadata completeness.
- [x] Audit those fields against the pinned core inventory, preserving unknowns and explicit zeros. English is audited; missing requested translations are reported separately by the shared resolver.
- [ ] Run the catalogue's required checks if data or implementation changes follow. Documentation inspection here does not certify catalogue validity.
- [ ] Generate a workbook and verify it works offline using hidden `_Database`, with `Library` custom-only and both sources entering the same calculation path.
- [ ] Validate percentage storage, zero versus blank, missing references, duplicate custom IDs, invalid numbers, unsupported setups and unknown metadata. Cover added load, assistance, per-side reps and timed stations.
- [ ] Compare workbook calculations with the agreed formulas and representative recorded cases; verify version traceability, active recalculation and frozen archives before migration.

Completion requires the inventory, a source-linked coverage matrix, resolved scoring semantics and a validated generated workbook. None is marked complete by this note.
