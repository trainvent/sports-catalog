# Ready-made XLSX export for exercises and workouts

Status: approved Library-only export and existing-workbook terminal population implemented; broader planning/plugin work remains separate.
Updated: 2026-12-07.

## Goal

A user selects exercises and workouts, or supplies a structured list, and downloads a ready-to-use XLSX workbook. They should not need Obsidian or manually copy catalogue rows into a spreadsheet.

This extends [Exercise database and workbook: missing data and integration work](exercise-database-missing-data.md). That note owns the missing-field audit, scoring questions and workbook snapshot rules; this task owns generation and delivery.

## Original full-workbook proposal (superseded for this milestone)

The sections through the original evidence describe the earlier complete-workbook
proposal. The user-approved Library-only and terminal implementation is recorded
in the final section and the current v1 contract.

Keep the agreed foundation:

- Curated JSON records in this catalogue remain the central exercise source of truth.
- Resolve a pinned catalogue snapshot when generating the XLSX. Embed the selected exercises and the dependencies needed by selected workouts in hidden `_Database`.
- Keep visible `Library` custom-only. A catalogue-only export starts with an empty custom Library.
- Catalogue and custom exercises use the same logical exercise model and calculation inputs, with distinct origins and stable identities.
- Opening, editing and recalculating the generated workbook works offline.

Proposed responsibility split:

| Part | Responsibility |
| --- | --- |
| Sports Catalog | Curated records, configuration resolution, provenance and versioned exports |
| Shared XLSX generator | Validate a request, resolve its data, populate one supported template and return workbook bytes plus validation results |
| Catalogue website and download interface | Accept selections or a structured request, show issues and deliver the workbook |
| Sports plugin | Later consume the same generator through its existing planning workflow |

Make the catalogue download the first entry point. The plugin should reuse the generator rather than own a second implementation of spreadsheet layout, formulas and validation. Decide package ownership and browser/server execution after inspecting the existing workbook tooling; no new public endpoint or dependency is selected by this note.

## First release scope

- One explicitly versioned workbook template and supported language selection.
- Exercise selections alone, or selections with ordered workout prescriptions.
- Catalogue references and existing composite workout references, resolved to exact configurations.
- Populated `_Database`, empty custom `Library`, and populated workout sheets when requested.
- Actionable validation before download, identifying the affected exercise or workout station.

“Library sheet export” is the user's desired convenience, not a change to sheet ownership: central records belong in `_Database`. A standalone sheet may not carry the workbook's named ranges, formulas and dependencies. Start with a complete workbook; evaluate a sheet-only export separately after inspecting those dependencies.

Free-text lists may help find candidates, but ambiguous names must be resolved by the user before generation. Do not silently substitute a similar exercise. Editing existing workbooks, migrating user data, and refreshing archived plans are separate work.

## Request contract to define

The following is a field checklist, not an approved JSON schema or public API:

| Area | Required decision |
| --- | --- |
| Versions | Request format, catalogue release, assumptions/calculation versions, generator and workbook template versions |
| Language | Supported languages, approved translations and explicit fallback behavior |
| Exercise references | Stable exercise ID and exact variant/setup or composition selection; resolution of deprecated and legacy IDs |
| Workouts | Ordered workout/station entries, repeated occurrences, composite references and how overrides are represented |
| Prescriptions | Sets, rounds, repetitions or work duration, rest, load/assistance and load/count conventions; distinguish absent from explicit zero |
| Custom exercises | Whether first release accepts them; if supported, the shared model, minimum fields, origin and collision rules |
| Validation output | Request location, issue type and readable explanation; distinguish blocking errors from metadata warnings |

Keep workout prescriptions separate from catalogue exercise defaults. Reuse existing composite definitions where they fit; do not assume composites already represent arbitrary training plans. Unknown scoring inputs must stay unknown. Decide which missing fields block a useful workbook and which allow download with unavailable scores.

## Implementation tasks

1. **Inspect existing generation and export paths.** Read the Sports plugin's current workbook tooling, template structure, formulas, validations, named ranges, localization and hidden sheets. Record reusable parts and differences from the agreed architecture. Inspect the catalogue's resolver and JSON exports. Do not assume the existing export already produces XLSX.
2. **Agree the contract and template.** Define the request and validation result shapes, first-release prescription types, language behavior and required scoring fields. Obtain approval before changing public APIs, workbook formats or stored data. Show 2–3 rough flow options before implementing an open UX choice.
3. **Implement one shared generator.** Separate catalogue resolution and validation from workbook writing. Include selected workout dependencies, deduplicate embedded definitions while preserving repeated stations, and retain version/provenance information. Preserve template formulas and validations. Treat user-supplied names and text as cell values, never executable formulas.
4. **Add catalogue download.** Let users review resolved selections and validation issues before download. Define request limits and execution location based on runtime and workbook size. Keep submitted plans out of catalogue Git records, public exports and routine logs; do not assume the existing contribution intake is a workbook-generation service.
5. **Integrate the plugin.** Use the same generator and template contract from the plan workflow. Verify supported runtimes and offline use before selecting how code or data is shared. Keep this step separate from the first catalogue download milestone.

## Acceptance and verification

- [ ] An exercise-only request downloads a complete workbook with the selected resolved data in hidden `_Database` and an empty custom `Library`.
- [ ] A workout request preserves exercise configuration, station order, repeated stations and supported prescriptions; all referenced exercises are embedded.
- [ ] Unknown IDs, ambiguous matches, unsupported configurations, invalid numbers and missing required data produce specific issues before download.
- [ ] Missing optional metadata and scoring inputs are visible as unavailable; blanks never silently become zero or invented values.
- [ ] Generated files open and recalculate offline in supported spreadsheet applications; formulas, dropdowns, references and percentage storage work.
- [ ] Catalogue and custom entries, when supported, feed the same calculation path without identity collisions.
- [ ] Workbook metadata traces the catalogue, assumptions, calculations, template and generator versions used. The same pinned inputs produce equivalent workbook content.
- [ ] Representative generated calculations match the agreed scoring definitions. Unresolved scoring semantics in the missing-data task remain explicit blockers for claiming score compatibility.
- [ ] The exercise inventory and API coverage audit is completed separately before claiming coverage. A successful export proves only the tested selections.
- [ ] Once plugin integration is implemented, equivalent requests through catalogue and plugin yield equivalent workbook content.

## Evidence and limits

Inspected local catalogue sources on 2026-12-07: [README](../README.md), [API contract](../docs/dev/api.md), [spec: fields and inheritance](spec.md#fields-and-inheritance), `lib/export/`, and the [existing integration note](exercise-database-missing-data.md). These document JSON exports and composite workout definitions. This task does not establish a deployed XLSX service, inspected template compatibility or verified exercise coverage.

Context: the user's continuation of [Exercise API Prüfung](chatgpt-conversation://6b15c901-de8c-83ea-9301-9a137c58b56a), requesting ready-made XLSX output from exercise/workout lists and asking whether it belongs in the plugin. Shared generation with catalogue-first delivery is the proposal to review, not an already implemented or separately approved public contract.


## Implementation investigation (2026-12-07)

The current read-only Sports plugin source includes English blank/example XLSX
and generated German/ODS templates. The blank `Training-Template.xlsx` contains
six visible sheets: Strategy, Recurring, Daily, Weekly, Scoring and Library.
It has no `_Database` sheet, defined names or external workbook links. Scoring
contains 840 formulas tied to the Library `ExerciseArsenal` table; Library also
contains equipment, Cal-Intervals, exercise groups/resources and nine formulas.
Therefore a copied Library sheet cannot be an independent ready-made workbook,
and the current format does not yet satisfy custom-only Library ownership.

The plugin's runtime bundles existing workbooks and adjusts their start date;
its developer scripts use Artifact Tool to modify the templates. It is not a
standalone catalogue-request XLSX generator. No private template or plan content
has been copied into this repository.

A concrete new-format proposal is in
[workbook-request-v1.md](../docs/dev/workbook-request-v1.md), including exact references,
request limits, workbook sheets, unknown/custom handling, basic offline load
adjustment and three catalogue download options. The proposed browser-local
generator consumes a pinned exported catalogue and does not upload submitted
workouts. The coverage audit owns the shared exact-pair/configuration resolver.

Artifact Tool is available in the workstation's bundled runtime for independent
sample import, recalculation and rendering. The installed LibreOffice snap
cannot start in this environment (`snap-confine` confinement/AppArmor failure),
so native LibreOffice recalculation is not verified by this investigation.

## Approved scope and implemented first milestone

The user subsequently requested **just the Library tab, nothing else**, then
asked to provide an existing workbook plus a request and populate its Library
through an API or terminal. These explicit instructions supersede the earlier
full-workbook and custom-only-Library requirements **for this export feature**.
The terminal-first flow is implemented; no public generation endpoint is added.
The user approved merging selected entries, preserving unrelated rows and never
overwriting a conflicting exercise ID. Always write a new output file.

The implemented contract is
[workbook-request-v1.md](../docs/dev/workbook-request-v1.md), with operational examples in
[Library export](../docs/dev/library-export.md). Shared pure request/preparation
and standalone Library generation live in `lib/workbook/`. The command wrapper
uses a standard-library Python companion for namespace-aware edits to an
existing English ExerciseArsenal table. It preserves unrelated package content,
formulas, validations and workbook sections, and safely refuses blocked table
growth. No private template or plugin code was copied into the repository.

Validation covers invalid references/numbers, duplicates, version pins, explicit
zero versus unknown, literal formula-like text, novel configuration isolation,
composite dependencies, repeated station order, conflict refusal, idempotent
merges and safe table growth. Artifact Tool independently imported, inspected
and rendered representative output. A read-only local blank-template fixture
retained all unrelated OOXML part contents. Native LibreOffice could not start
because the installed snap lacks its confinement support in this environment.

The earlier complete-workbook scoring, hidden `_Database`, custom Library model,
active-plan migration, API endpoint and plugin integration are **not implemented
or claimed complete** by this narrower, user-requested Library export milestone.

Final integrated verification: `npm run check` passed with 133 Node tests and 24
Worker tests, typechecks, catalogue/release validation, build and routing. Chrome
verified configuration, exact variant/setup and composite selection, invalid-ID
review, actual one-sheet XLSX download, English/German routes and mobile layout.
The CLI also passed new-output, original-preservation, idempotent-merge and
malformed-request privacy checks.

German XLSX support (2026-12-07): requested by the user after the initial
English milestone. Existing Übungsbibliothek/ExerciseArsenal layouts are
recognized without renaming or rewriting other sheets. Requests accept `de`,
use existing catalogue translations and report English fallbacks; standalone
German exports use the same localized library headings. No new catalogue
translations were approved or stored.

German verification: all 161 tests, typechecks, release checks, build and routing
passed. Focused exporter/CLI/population tests passed again after final localization
changes. The actual read-only Training-Vorlage.xlsx was populated into a temporary
new copy; original bytes, all sheet names and unrelated OOXML part contents were
unchanged. Artifact Tool independently imported/rendered German output, and Chrome
verified German request transfer, translated review and actual XLSX download.
