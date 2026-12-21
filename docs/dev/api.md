# API contract

Base path `/api/v1/`. Static JSON, no authentication, `Access-Control-Allow-Origin: *`.
The site's API page lists the files; this page records the rules behind them.

- **Caching.** Current files: `public, max-age=300, must-revalidate`. Release
  files under `releases/<version>/`: `public, max-age=31536000, immutable`.
  Unknown API paths return a JSON 404 from the Worker, never HTML.
- **Releases.** `releases/<version>/catalog.json` and `manifest.json` are copied
  byte-for-byte from the repository. A published release never changes
  (`check:releases`). `manifest.json` at the base names the current release and
  holds checksums for every current file.
- **Versions.** `schemaVersion` follows semver for the record shapes; `apiVersion`
  is the path version. A breaking change needs `/api/v2/`.
- **IDs.** Never reused or removed. Retired records stay with
  `status: "deprecated"` and `replacedBy`. Schema 1.3.1 permits an empty
  `replacedBy: []` for retirement without an equivalent successor. Existing imported IDs retain their
  `fedb-` prefix and any collision suffix; native editing does not rename them.
- **Explicit states.** `"unknown"` means not known yet; `"inapplicable"` means it
  does not apply. An absent field inherits (pair → variant → exercise); `null` or
  `"unknown"` stops inheritance; `[]` means explicitly none.
- **Balance.** 0 to 1 in 0.1 steps on the exercise (0 pull, 1 push, between is
  mixed and appears in all three filters). Upstream force labels stay in
  `sourceForce` and never become a balance.
- **Setup names** are generated from the equipment list, in each language
  where every part has a name.
- **German.** A `de` value appears only after approval in
  `data/translations/review.json`.
- **Sports assumptions.** Planning conventions with provenance per value, not
  measurements. Missing values are `null`, never 0.
- **Import provenance.** `sources` retains source identity, revision and licence.
  `sourceMappings` preserves the historical import treatments and targets at
  detachment from Free Exercise DB. Current exercise/variant relationships come
  from the native records; source mappings never reconstruct them. Multiple
  native variants can cite one source record.

## Positions (schema 1.3.0)

`positions.json` contains reusable body positions; `positions/<id>.json` contains
one under `position`. The combined catalogue also includes `positions`. Records
use `id`, `status`, `reviewStatus`, localized `name` and `description`, category
`tags`, `sources`, and lifecycle `replacedBy` when deprecated. Position IDs are
retained independently of exercise IDs. These endpoints use the current-file
cache and CORS policy.

Positions describe body arrangements without exercise variants, repetition units
or planning coefficients. The map namespaces their endpoints as `position:<id>`;
its exercise endpoints retain their exercise IDs. The first five are Yoga
positions: Downward-facing dog, Child's pose, Cobra, Tabletop and High plank.
High plank is distinct from the existing imported forearm Plank exercise.

The map derives position nodes from native records. Its illustrative exercise
connections and user-created session links are not persisted by these endpoints.
No transition, prerequisite or progression can be inferred from position or
category membership. FIG classifications remain a separate reference.

## Registered reference evidence (schema 1.2.0)

Source references can name IDs registered in `data/sources/references.json`,
alongside the retained `free-exercise-db` and private `sports` sources. The
existing reference fields remain unchanged: `source`, `sourceId`, `relation`,
and optional `revision`, `path` and `note`. A registered reference must pin the
registry's revision. The registry records a public HTTPS document URL, checksum
and checked date; it is local metadata and is never fetched during a build.

The exported `sources` array includes registered sources with `public: true`.
`sourceId` identifies the cited part and `path` can identify a document section.
The website links to that document. Registration does not import records, make
the source authoritative over exercise identity, or imply competition legality.

The Streetlifting tag describes relevance to the sport, including its four-lift
formats. Pull-up, Dip and Muscle-up can belong to both Calisthenics and
Streetlifting. Squat's Streetlifting membership includes its back-squat setup;
it does not certify every Squat variant for a meet. Added load remains a session
value attached to a setup, rather than a new exercise identity.
Chin-up and mixed grip are configurations of Pull-up. The former Chin-up exercise
ID remains deprecated with Pull-up as its replacement; named variant IDs remain.

## Composable configurations (schema 1.1.0)

`compositions.json` contains exercise-owned tuner definitions. The combined
catalogue includes the same `compositions` array; each exercise response has a
`composition` object or `null`. Existing variant/setup IDs and endpoints retain
their meanings. Retained 0.1.0 and 0.2.0 snapshots remain unchanged.

A definition's `id` is its exercise ID. It declares choice and seconds tuners,
options, applicability (`when`), option dependencies (`requires`), and mappings
from legacy variant/setup pairs to preset selections. The seven category IDs
are `equipment`, `execution`, `range`, `grip`, `resistance`, `laterality`, `tempo`.
Equipment options can reference multiple equipment IDs. Definitions, including
those belonging to later-deprecated exercises, are retained after release.

`lib/model/composition.ts` is the pure resolver used by the website and usable
offline. `resolveConfiguration(definition, selections)` returns active choices,
problems, permission, matching evidence references and a deterministic key.
Unspecified values are `null`; positive finite seconds are optional. Invalid
option IDs, impossible dependencies and invalid durations are rejected.
Selections in inactive tuners do not contribute to identity. Keys sort active
tuner IDs and encode their values as a query string after the exercise ID.
The website's query string uses the same keys, retaining the selected page
language and independently saved body-model preference.

Muscle-up separates `grip` (`regular` or `false-grip`) from `hand-direction`
(`overhand`, `neutral` or `underhand`) on both the bar and rings.
For older links and workbook selections without `hand-direction`, the current
definition reads `grip=overhand` as regular overhand and `grip=false-grip` as
false grip with a neutral starting position. Retained definitions keep their original keys.

Permission follows the explicitly declared options and dependencies, never the
existence of a preset. Preset omissions stay unclassified rather than taking
page defaults. Metadata matches only complete, exact configurations with no
unreviewed tempo prescription; it is resolved through the referenced legacy
variant/setup pair. A new combination returns no matching evidence, rather
than borrowing muscles, instructions or planning coefficients from a neighbour.

Each configurable exercise defines its own primary and secondary muscles.
The website shows these groups in the preview and muscle filters whenever
the selection has no exact preset or a muscle group is unknown. A known
variant or setup list replaces the corresponding exercise list, including
an explicitly empty list. This display fallback leaves explicit unknowns in
the source metadata and workbook exports intact.

Definitions now cover all 17 active exercises currently tagged Calisthenics or
Streetlifting, including underhand, neutral and mixed grips within Pull-up.
All 97 active variant/setup pairs remain presets; incomplete classifications
stay partial. Other categories retain their existing source-backed variants.
Composition option equipment is included in browse facets and per-exercise
equipment responses, including newly supported push-up handles.
On an equipment tuner, an absent `equipmentIds` means the apparatus is
unspecified; an explicit `[]` means no additional apparatus. A geometric load
position can use `[]`, whereas unspecified hand support cannot imply no equipment.
Exercise sidebars expose meaningful choices only: classification states such as
`unknown`, `inapplicable` and generic `described` are omitted, and groups with
fewer than two distinct choices are hidden. The same projection applies on the
initial page and after changing filters. Saved out-of-scope filters remain in
the URL for navigation but do not constrain the current exercise. The raw
catalogue and missing facts retain their original explicit unknown values.
Configuration controls keep every exercise-defined setting and option visible,
including fixed choices. Compatibility, conditional activation and sidebar
filters disable options rather than removing controls. Selected values remain
visible even when incompatible; rows and field labels do not change after a
click. This policy applies both to initial rendering and client updates.
Handstand push-up separates foot support (`none` or `wall`) from wall
orientation. Orientation is enabled only with wall contact. Existing presets
select wall contact; freestanding combinations carry no wall-preset evidence.

Definitions can also declare `filters`: named options with alternative matching
scopes (OR between scopes, AND between each scope's conditions). These narrow
possible arrangement choices without requiring a preset. Presets can retain
source-known `filterValues` when their exact apparatus remains unclassified.
Filter facts are validated against the declared scopes where selections are known.

Body angle is a filter, not an `angle` tuner. The resolver's configuration key
and preset identity exclude filters. Website URLs may carry
`filter-body-angle=feet-elevated` as separate view context. Changing it neither
rewrites support choices nor invalidates an otherwise permitted configuration.
Nonmatching choices are hidden, while selected choices remain visible with an
outside-filter notice. Matching scopes express compatibility, not measured
inclination or inferred muscle activation.

Choice options may declare `facets` for execution, range, grip and resistance.
These are explicit search classifications, included in the exported index;
equipment classifications come from `equipmentIds`. Exercise-specific values
can use `composition:<exercise>/<tuner>/<option>` without adding a global term.
Their display names come from the corresponding option. This metadata does not
establish muscles, difficulty or review approval for new combinations.

The shared website sidebar uses `filter-*` URL parameters for every discovery
control, including `filter-q` and comma-separated facet values. Actual selections
retain their own parameters, for example `equipment=handles` alongside
`filter-equipment=push-up-handles`. Catalogue links published with the old
unprefixed filter parameters are read and normalized; exercise pages interpret
unprefixed parameters only as settings. Clearing discovery retains settings and
tempo. Catalogue navigation retains filters only; language navigation retains
both settings and filters.

Exercise sidebars are scoped to that exercise's possible configurations and
source presets. Unavailable options and groups that cannot narrow the exercise
are omitted. Catalogue filter values outside that scope remain in the URL but
are ignored inside the exercise. Editing the scoped controls preserves those
hidden catalogue values. The `apply-filters=off` view parameter bypasses discovery
for settings and presets without changing either selections or saved filters.
It follows language and related-exercise navigation; catalogue links retain the
saved filters and omit this exercise-only switch.

Presets appear in a searchable dropdown. Same-named choices get qualifiers from
their actual selections; unspecified support is labelled explicitly. Identical
configuration/filter mappings are grouped for display while every source
reference stays in the catalogue. Preset search is local to the picker and is
independent of catalogue search and the apply-filters switch.

`lib/model/discovery.ts` projects matching choices from permitted compositions,
including combinations without presets. It uses explicit option classifications,
exercise-wide facts and exact configuration evidence. Missing factual metadata
cannot match a requested muscle or difficulty. Existing selections stay visible
when filters exclude them, with an outside-filter notice. Exercises without a
composition definition use the same sidebar to narrow their existing variants.
