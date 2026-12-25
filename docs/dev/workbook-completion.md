# Complete a training workbook

On `/en/export/` or `/de/export/`, choose an XLSX workbook, select **Prepare
workbook**, resolve any exact exercise/setup choices, then download the completed
file. The current Export screen uses English copy on both routes, as before.
An optional catalogue selection/request adds its exercises and one supported
fixed workout. Daily is the source of the session plan; importing a workout does
not append sessions to Daily.

The file is processed in a dedicated browser Web Worker. It is never posted to
the site, stored in browser storage, or sent to an external service. The browser
fetches catalogue JSON and verifies it against the API manifest's byte counts and
SHA-256 hashes. Current build data is available as `/api/v1/catalog.json`;
retained release requests still use their immutable snapshots. Only current
builds supply `/api/v1/workbook-mappings.json`, the approved Sports ID mapping.
No new release snapshot is cut by building this feature.

## Equipment

With an Equipment table, **Required equipment** uses the device names in that
table, preserving custom names and adding missing devices in the workbook language.
Separate names with commas and combine repeated devices as `Kettlebell (2×)`.
A known empty setup gives `None` or `Keine`. Missing information gives `Unknown`
or `Unbekannt`. Files without an Equipment table retain ID references.

Configured exercises without an
exact preset use the equipment options of the active configuration.

In the **Equipment** section, add an **Equipment ID** heading to enable ID
matching and automatic additions. Completion retains existing names, weights
and notes, fills missing IDs for unambiguous names, and adds each missing
device once. The Equipment ID column uses `catalog:straight-bar` for catalogue
entries. Completion recognizes legacy bare keys and leaves custom IDs unchanged.
English and German workbooks share IDs. Device names use the
catalogue translation where available and otherwise fall back to English.

## Shared engine and CLI

Node 24 or newer:

```sh
npm run complete:workbook -- \
  --workbook input.xlsx --output completed.xlsx \
  --catalog dist/api/v1/catalog.json \
  --mappings dist/api/v1/workbook-mappings.json
```

Optional `--request`, `--choices` and `--bindings` accept JSON files. A review
result exits with code 2 and contains choices with stable keys and exact candidate
IDs. Pass those selections back as a flat `--choices` object, for example:

```json
{"daily:8:A":"catalog:pull-up|straight-bar"}
```

The original and existing outputs are never overwritten. A `.completion.json`
sidecar records catalogue version, resolved rows, warnings and input hash. The
Scoring-only `fill:scoring` CLI uses the same writer. Neither requires Python,
WASM, a private spreadsheet runtime, or a generation server. `export-library.ts`
retains its strict, conflict-checking Library-only merge interface.

`lib/workbook/complete.ts` orchestrates the portable package reader, Library
completion, fixed-workout adapter and Scoring generator. Website and CLI call
this function; Scoring-only callers use `xlsx/scoring.ts`. The existing parser,
formula builder and initial-value evaluator live in `workbook/scoring/`.
Business rules are shared; a later MCP adapter only needs an I/O wrapper.

## Supported workbook

Use an `ExerciseArsenal` table with the core Library columns, optional planning
seconds, two or three Daily heading rows and optional fixed-workout tables, in English or German. Catalogue rows
with exact pair IDs or approved single-target legacy mappings are refreshed.
Several legacy IDs mapping to the same exact definition become one Library row,
with the old labels retained as aliases. Ambiguous legacy mappings require a
choice. Custom rows remain unchanged. Configuration IDs need an explicit
configuration request to refresh their source metadata.

Workbook labels distinguish the strict bar muscle-up setups: **Bar muscle-up**
means the unassisted straight-bar setup and **Bar muscle-up assisted** means the
band-assisted setup. Both retain their exact catalogue IDs and strict variant
metadata. Legacy copies of the unqualified label are removed from the assisted
entry's aliases, so a Daily line using either explicit name resolves directly.
This normalization also applies when reopening older generated workbooks.

IDs, units, counting basis, difficulty and load factor for Scoring come from
Library. Daily contributes prescription quantities and recorded results, flags
and loads. Unit suffixes are checked for consistency, never used to guess a
unit or convert quantities. No previous Scoring cell supplies generation input.
Scoring has exercise and session tables side by side, without an extraction or
reference table. Missing values block download or produce explicit incomplete
intensity warnings, retaining zero as a valid result.

The legacy fixed-workout template supports one timed circuit. Tables with a
Workout ID on each station support multiple independent workout definitions;
refreshing one definition retains the others, descriptions and default rounds. Catalogue
composites have exact station provenance; existing circuits are refreshed only
when their ID or retained provenance identifies the composite. Custom timed
requests support work/rest seconds without extra set/load/notes prescriptions.
Unsupported requests fail explicitly. Adding exercises or stations grows tables
only into empty space; occupied space requires editing the template first.
Station scoring remains linked to Library through short lookup formulas.

## Preservation and limits

The package is patched rather than re-exported wholesale. Unrelated worksheets,
input cells, relationships, custom properties and opaque package parts retain
their content. Scoring and its managed Daily/aggregate links are replaced. Formula
caches for generated cells are supplied immediately and Excel/Calc is asked to
recalculate on open; other rewritten dependent formulas recalculate on open.
Selections can be replayed with `--choices` or `--bindings`.

Supported files are ordinary XLSX, up to 16 MiB compressed, 64 MiB expanded,
24 MiB per part, 2,000 parts and 500,000 cells. ZIP directory bounds, overlaps,
paths, duplicate entries and CRCs are checked; actual inflated output is bounded
independently of declared sizes. XML entities/DOCTYPE, encrypted/ZIP64 packages,
shared formulas, multi-cell array formulas and non-table objects attached to
Scoring are rejected. The browser terminates processing after one minute and
cancels work on input changes. XLSM, signatures, ODS and arbitrary spreadsheet
layouts are outside this adapter. No deployed service behavior changes until an
explicit deployment.

The worker announces readiness before receiving the file. A script-load failure
offers **Reload page**, while an unexpected failure after startup reports an
interrupted operation. A local rebuild removes old hashed assets; a tab left
open across that rebuild must reload before starting a new worker. This is a
page-loading problem, not an invalid workbook.

Synthetic tests cover round trips, confirmed zero, signed assistance, conflicting
units, English/German layouts, exact mapping review, circuit import and ZIP/XML
bounds. Native verification uses disposable copies of the private example; no
private plans or recordings belong in this public repository.

Daily scoring uses signed Weight values directly, without a separate free-text
Setup column or a required assistance description. In staged workbooks a blank
weight remains unknown; numeric zero is bodyweight. Older layouts retain their
existing blank-weight convention. Catalogue variant/setup IDs still identify the
exact exercise configuration.

## Dynamic workbooks

CLI and browser completion use the same `writeScoring` entry point. Workbooks
with structured numeric helpers or legacy live plan extraction retain their
calculation sheet, helper formulas, named ranges, native tables, weekly formulas,
formatting and recorded inputs. The summary keeps its existing position.

A disposable copy runs the established scoring planner to validate targets and
refresh core/summary caches. Its compact output is never delivered for dynamic
inputs. Helper caches are invalidated and automatic full recalculation is
requested, so Excel/Calc recalculates the retained formula graph on opening.
Recalculate and save before importing into Sports. Existing compact inputs remain
supported; they are no longer offered as new downloads.

The staged source ranges `TrainingVariants`, `TrainingTargets` and
`TrainingWeekStages` remain authoritative. Each stage's repeated occurrences
advance from step zero; numeric amounts stop at their ceiling. Website and CLI
completion retain the same exact identities and unknown/signed-load rules.

### Retired variants already in Library

Completion retains exact retired variant/setup IDs already present in Library
and resolves their own reviewed planning assumptions. It does not follow
`replacedBy` or merge their recorded definitions. This supports the December
2026 pistol squat naming consolidation without applying the current variant's
coefficients to older training. Deprecated exercises or setups remain rejected,
as do retired variants in new requests. New exports use the current canonical
Sports mapping and explicit setup names.

## First pass for a Strategy draft

Use the separate Custom Workout Flow starter in the Sports plugin repository.
Enter Plan, Goals and Parts on Strategy. In Goals column G, put the group name
with a trailing colon on its own line. List exercises below, easiest first.
Leave a blank line between groups. In Parts column D, list group names in
training order separated by commas. Keep goal IDs in E and weekdays in F.

Optionally fill StrategyCircuit and StrategyCircuitStations in Library. Use the
same ID and name in Parts and leave D blank for each fixed workout. Each
station references its workout ID. Number stations from 1 per workout. The
first run validates each workout’s interval times, station order and targets
independently. Station names remain local. Earlier drafts without these tables
or with a single workout and five station columns still work.

```sh
node scripts/export-current-catalog.ts --output current-catalog.json
node scripts/complete-workbook.ts --strategy-only --interactive \
  --catalog current-catalog.json --workbook input.xlsx --output output.xlsx
```

By default both steps run together. With `--strategy-only --step library`,
omit --catalog. This writes exercise names, groups, stages and group links even
for unknown names. Review Library column A and run `--strategy-only --step catalog`
on this linked workbook with --catalog and --interactive. Existing IDs and
display names survive refreshes.

The terminal asks for exact setups when names have multiple matches. Once
setups are resolved, it offers the original and catalogue workbook names for
each difference. For scripted runs keep the setup choices and add the returned
`display:catalog:…` keys with `own` or `catalog` in the same choices file.
Without --interactive a review exits with status 2. Supply a flat JSON map
of returned keys to candidate IDs via --choices to continue. Unknown names
must be corrected in the draft. A catalogue ID occupies one group and stage.
Reuse a whole group across goals with the same definition and across parts
by name. The new copy contains the Library and direct group references in
Strategy. Run the same command with the linked copy and a fresh output path
to refresh catalogue data. This mode skips Daily and Scoring.
