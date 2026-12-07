# Ready-made XLSX export for exercises and workouts

Status: proposed implementation plan; request contract, template and delivery mechanism need agreement before implementation.
Updated: 2026-12-07.

## Goal

A user selects exercises and workouts, or supplies a structured list, and downloads a ready-to-use XLSX workbook. They should not need Obsidian or manually copy catalogue rows into a spreadsheet.

This extends [Exercise database and workbook: missing data and integration work](exercise-database-missing-data.md). That note owns the missing-field audit, scoring questions and workbook snapshot rules; this task owns generation and delivery.

## Architecture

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
