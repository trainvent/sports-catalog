# Request v1 and Library format v2

Status: approved first milestone implemented; later API delivery and plugin
integration remain separate. Updated: 2026-12-07.

## User decisions

The user explicitly requested **only the Library tab**, superseding the earlier
complete-workbook/custom-only-Library proposal for this export. They then
requested supplying an existing workbook plus exercise/workout request and
having its Library populated, through an API or terminal. The implemented first
entry point is a local terminal command. The user approved merging selected
exercises while preserving unrelated rows, reporting conflicting IDs and never
overwriting those conflicts. Always write a new output file.

The initially approved catalogue download flow (current configuration plus JSON
request import/review) remains an optional web convenience. No generation server
endpoint, private plugin modification, score formula migration or new release
is implied by this implementation.

## Request and shared preparation

`lib/workbook/request.ts` owns the strict version `1` request and bounds. It has
`catalogRelease`, `language: "en" | "de"`, `exercises` and optional `workouts`. Read a
pinned published catalogue snapshot, verify release/schema, then prepare it.
An exercise reference has a unique request-local `key` and exactly one form:

- `{ key, variantId, setupId }`: an active exact compatible pair.
- `{ key, exerciseId, selections }`: a complete permitted composition.

A workout is `{ key, name, rounds?, stations }`; stations reference exercise keys
and may include sets, repetitions, work/rest seconds, load kg/mode and notes.
Alternatively `{ key, compositeId, rounds? }` expands catalogue station
references. Repeated stations retain order during validation; export deduplicates
their referenced definitions. A per-session round count need not be invented to
extract composite dependencies. Prescriptions, results and personal notes are
not written to this Library-only export or provenance.

Reject unknown fields, wrong versions/releases/languages, duplicate keys,
unknown/retired references, incompatible pairs, incomplete/invalid compositions
and invalid numeric prescriptions. Replacement candidates require explicit user
selection. Bounds: 512 KiB request, 100 exercise references/resolved definitions,
20 workouts, 500 total/expanded stations, 1000 characters per user text field.
Issues identify request location, code, error/warning severity and readable
message. Errors block writing. Optional unknown metadata produces warnings.

`prepareWorkbook(snapshot, request)` returns `ok`, issues, resolved exercises,
ordered stations and version pins. Exact pair/configuration metadata comes from
`lib/audit/workbook-coverage.ts`. A permitted novel combination has no invented
muscles, instructions, planning assumptions or source preset. Ambiguous source
matches are not silently selected.

## Standalone Library output

`generateWorkbook(preparation)` returns a deterministic browser-compatible XLSX
with exactly one sheet named Library (English) or Übungsbibliothek (German). It is not a training-plan workbook. The
first eight columns preserve the existing ExerciseArsenal convention, with the
matching German headings when requested:

1. Exercise
2. Unit
3. Exercise ID
4. Force
5. Default difficulty (0–10)
6. Default weight factor (% per kg)
7. Primary muscles
8. Secondary muscles

Visible additional columns are Setup, Count basis and Load convention.
Instructions and raw identity, configuration, review/value-state and provenance
columns remain hidden and inspectable. Standard rows stay compact; hidden
instruction length does not inflate them. Catalogue row IDs combine exact
variant/setup identity or a composition key in the `catalog:` namespace.

Numbers remain typed; `0.02` displays as `2.0%`. Unknown numeric inputs are text
`unknown`, distinct from numeric zero. Explicit empty lists display `none` and
raw null/unknown/empty values remain in hidden state metadata. Every name/text
cell is a literal string even if it starts with a formula character. No scoring,
workout, result, custom-entry or helper sheet is added. There are no calculation
formulas to verify or recalculate in the new single-sheet export.

Custom workbook properties retain request, catalogue/schema, assumptions/level
mapping, generator/template and calculation (`none`) versions. No full user
request, notes or workout prescriptions are stored in those properties.

## Existing-workbook terminal population

`scripts/populate-workbook.py` accepts resolved row payloads from the shared
Node command and requires Python 3 standard library only. It supports the known
English Library or German Übungsbibliothek sheet and ExerciseArsenal table
whose first eight headers match the worksheet language. Shared layout definitions
live in `lib/workbook/layouts.json`. It does not import, migrate or translate arbitrary workbooks.

Fill wholly empty table rows first. A selected existing ID is unchanged only
when all eight typed values match. Duplicate/conflicting selected IDs stop the
operation without overwriting. Preserve unrelated rows and extra table columns.
If needed, extend the table into empty rows only; refuse growth into other cell
content, formulas, merged ranges or tables. Never shift existing worksheet rows.
Original workbook/table capacity can therefore limit a request.

Write only the first eight selected row values. Preserve all unrelated OOXML
parts byte-for-byte in content, including other sheets, formulas, validations,
relationships and named ranges. ZIP member metadata and archive comment are
retained where possible; recompression may change container bytes. Add scoped
custom provenance properties for the selected catalogue rows only; do not imply
that unrelated existing rows came from the selected release.

The input is opened read-only. The output must be a new exclusive path. Reject
unsupported/encrypted/oversized packages, duplicate ZIP paths, unsafe XML
entities and malformed required structures. XML is edited with a namespace-aware
DOM, not regular-expression replacements. Requests and workbook contents stay
local, with no routine logging of personal values.

## Verified scope and limits

Meaningful tests cover validation, exact pins, repeated station order and
deduplication, composite dependencies, null/zero, typed percentage coefficients,
literal formula-like source names, novel configurations without borrowed facts,
new-output-only merging, idempotent rows, ID conflicts, safe table growth and
preservation of unrelated parts. Artifact Tool independently imported and
rendered representative generated/populated files; underlying 0.04, numeric 0
and unknown values remained distinct and no formula errors were found.

The actual blank private template was used read-only as a local compatibility
fixture. Only its Library XML and necessary package properties/relationships
changed; all other original parts retained identical contents. No private
workbook or plan data was copied into the public repository. LibreOffice's snap
cannot start in this environment, so native Excel/LibreOffice behavior is not
claimed verified. Existing formulas are preserved, not certified score-compatible.

German support uses existing approved catalogue translations, with English
fallback and missing-translation warnings. Technical values/IDs and unknown
states remain traceable in their original form. The CLI recognizes either
worksheet layout independently of the requested data language.

### Counterweight amounts

Composition selections may include a `kilograms` tuner such as
`counterweight-kg`. The browser request and the Library's existing
Configuration selections JSON retain the entered amount. It is optional load
context, not part of the exercise ID, and is not copied into recorded Daily
results or used to change catalogue coefficients. Conflicting amounts for the
same configuration in one Library request fail with `conflicting_weight`.
The existing first eight Library columns and request version remain unchanged.
