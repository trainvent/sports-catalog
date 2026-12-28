# Library export and workbook population

Use Node 24 or newer. Populating an existing XLSX also requires Python 3; all
workbook processing stays local. No generation server or account is required.

```sh
node scripts/export-library.ts \
  --request request.json \
  --workbook existing.xlsx \
  --output populated.xlsx
```

The original and any existing output file are never overwritten. The command
merges the selected exercise definitions into the `Library` or German `Übungsbibliothek` sheet's
`ExerciseArsenal` table. Unrelated exercise rows, Library sections, worksheets,
formulas, validations and other package parts are preserved. Identical IDs and
values are idempotent; a conflicting or duplicated ID blocks output. Empty
slots are filled first. The table extends only into empty space without moving
other sections, merged cells or tables. A full table with occupied space below
requires more room in the input workbook before generation; the tool reports
that condition instead of changing its layout.

The supported first eight table columns are Exercise, Unit, Exercise ID, Force,
Default difficulty (0–10), Default weight factor (% per kg), Primary
muscles and Secondary muscles. Unsupported headers/structures are reported,
not silently migrated. ODS remains outside this XLSX feature. Library format v2 removes the redundant Level column; difficulty is the workbook’s numerical scoring input.
Unknown facts remain `unknown`; an explicit zero coefficient remains numeric
zero. Coefficients use fractional storage, such as `0.02` for 2% per kg.

Omit `--workbook` to create a standalone XLSX containing just a Library sheet.
Use `--check` to validate and test a merge without writing a final output, and
`--json` for machine-readable issues/results (exit 0 success, 2 validation/merge
issues, 1 command/file errors). `--python` selects a Python executable.

## Request v1

See the [complete v1 contract](workbook-request-v1.md) for supported fields and bounds.

```json
{
  "version": 1,
  "catalogRelease": "0.4.0",
  "language": "en",
  "exercises": [
    { "key": "pull", "variantId": "pull-up", "setupId": "straight-bar" }
  ]
}
```

The CLI reads the pinned snapshot from `releases/<version>/catalog.json`, or
from an explicit `--catalog /path/catalog.json` file. Its version must match the
request. A published GitHub snapshot does not imply the live API is deployed.

For current native data, first run
`node scripts/export-current-catalog.ts --output /new/path/catalog.json`, then
pass that file with `--catalog` and use its `release` in the request. This validates
native data and retained IDs, refuses existing files, and does not cut a release
or deploy anything. The current development data version is `0.4.2`.

Add `--require-scoring` to reject any selected definition missing a unit,
default difficulty or weight factor. This applies to composite stations too.
It returns `missing_scoring_data` errors before creating an output; explicit
zero coefficients pass. Without this option, general Library exports can still
carry incomplete research metadata. Optional gaps remain reported as warnings.
See [Sports planning defaults](sports-planning-profile.md) for coefficient sources.

Use `{ "key": "local-key", "exerciseId": "pull-up", "selections": { ... } }`
for a complete permitted composition. Missing or incompatible selections block
export; new combinations without exact preset evidence retain unknown facts.
Deprecated IDs return replacement candidates without silently substituting them.

Optional `workouts` can contain ordered stations referencing exercise keys, or
`{ "key": "intervals", "compositeId": "cal-intervals" }`. They collect and
deduplicate the referenced exercise definitions. This Library-only output does
not include prescriptions, results, station notes, score formulas or extra tabs.

The exported Exercise ID identifies an exact configuration, rather than a
legacy Sports ID or display name. Consumers must read the row's retained
catalogue identity/version provenance instead of guessing its parent exercise.
This tool does not migrate legacy workbook IDs or certify existing score logic.


For a German workbook, use `"language": "de"` in the same request. The command
automatically recognizes the existing German sheet/column layout and preserves
its names, formatting and formulas. Existing approved catalogue translations
provide exercise/setup names, muscles and instructions; missing translations
fall back to English and are reported. IDs and numeric coefficients never
change with language. Standalone German exports use `Übungsbibliothek` too.

The German workbook layout and defined choices match the read-only Sports
plugin's `src/workbook/de-labels.json`, revision
`2683eb7b1b6b37fce132cf4cfdf19a85d5002c4b`. No new catalogue translations or
translation approvals are created by this feature.

## Shared code and website

`lib/workbook/request.ts` validates the request. `prepareWorkbook` resolves a
pinned `WorkbookCatalog`; `generateWorkbook` creates the standalone Library XLSX.
The Python companion patches existing workbooks for the CLI. Keep this companion
with the CLI when integrating the command into another project.

The catalogue's Export page reviews JSON requests and downloads a standalone
Library. Exercise configuration controls, exact variant/setup rows and composite
pages link to that review flow. The browser verifies the immutable release's
manifest checksum before generating a file; it does not upload submitted plans.

See [coverage resolution](workbook-coverage.md) for audit rules. Full workbook
scoring, plan refresh, archive migration and Sports plugin integration remain
separate work. Library population does not claim compatibility with those paths.
