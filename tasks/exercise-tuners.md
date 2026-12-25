# Composable exercise tuners

Updated 2026-12-06. The production resolver, export and interface now cover all
17 active Calisthenics and Streetlifting exercises, including Chin-up as a
Pull-up grip variation. See the [category rollout](archive/calisthenics-configurations.md)
for source gaps, corrections and verification. The original Push-up/Muscle-up
implementation and design history follow below.

## Confirmed direction

The user expected exercises to be composed through variant categories rather
than selected from premade variant cards. Confirmed in chat:

- Show all applicable tuners together, rather than a guided sequence.
- Permit compositions satisfying the exercise's rules even without a reviewed
  catalogue record. Unverified details remain unknown.
- Add **Laterality** as the sixth variant category, independent of Execution.
  Bilateral and unilateral describe working-limb use; alternating repetitions
  remain an execution choice.
- Add **Tempo** as the seventh category, with its own icon and separate
  concentric/eccentric durations in seconds. Leave either duration unspecified
  until selected; do not make 1 second / 2 seconds a universal default.
- Keep the controls compact. Put optional presets below the tuners; selecting
  one fills those same controls. Remove scenario walkthroughs and their step
  buttons from the result.
- Give each of the seven categories a small, consistent icon beside its name.
- Push-up equipment includes Floor, Bench and **Push-up handles** (push-up bars).
- Hand and foot support remain visible with **Floor** as their explicit default.
  Floor means no extra apparatus at that contact point. Unknown support in an
  imported preset stays unclassified.
- **Body angle** is a filter above the tuners, not a second setting to keep in
  sync with support choices. It narrows possible arrangements and presets,
  including new combinations. It never silently changes existing selections.

## What exists

[The spec](spec.md#seven-variant-categories) originally named five category groups:
Equipment, Execution, Range, Grip and Resistance device; it now adds Laterality
and Tempo.
The implementation
stores execution/range/grip on a complete movement variant and compatible
equipment/resistance setups beneath it. The page lists those variants.

Consequently, a dropdown over current variants would still only select premade
combinations. Some family merges also left defining choices in prose:
`bench-press-incline` combines sources including a neutral-grip dumbbell press,
but its structured grip is unknown. `push-up-one-arm` describes one arm in text,
while execution and count basis are unknown. Recover these distinctions from
the pinned source records before migrating them; names alone are insufficient.

Sources: `data/variants/bench-press-incline.json`,
`data/variants/push-up-one-arm.json`, `lib/model/types.ts`,
`lib/model/resolve.ts`, `site/src/pages/[lang]/exercises/[id].astro`.

## Proposed model

An exercise declares applicable tuners, their options and explicit constraints.
The selected option values form an exercise configuration. Named variants act
as presets and evidence for configurations, rather than an exhaustive allowlist.

Use seven category groups: Equipment, Execution, Range, Grip, Resistance device,
**Laterality** and **Tempo**, with independent sub-tuners where needed. Execution
contains technique; Laterality contains bilateral/unilateral
limb use; Grip can contain orientation, width and grip method. These are
proposed classifications, to verify with the prototype before migration.
Do not force one-arm, incline and explosive technique into a single exclusive
Execution choice. Laterality is separate from the convention used to count
repetitions. Exercise-specific tuners should not require empty controls
on every other exercise.

Body angle is separate filter context. Declared scopes express compatible
support arrangements rather than deducing a measured angle from equipment
names. A given support can suit more than one filter where its height is not
specified. A filter may narrow choices without an existing named variant;
existing selections remain visible and unchanged even when outside it.
Known preset angle classifications are retained as filter facts, including
when the source does not establish its exact support apparatus.

Other filter candidates include target muscles, difficulty, available equipment
and review status. These do not replace the actual equipment, execution, grip,
laterality or tempo choices of a configuration.

The website shows editable planning defaults of 1 second concentric and
2 seconds eccentric for simple repetitions. The explosive pull-up uses its
existing 0.5 / 2 second estimate. Static exercises show one 30-second hold
instead. The defaults do not change a preset's identity or review status.
Explicit changes to existing tempo tuners still create a custom configuration.
Additional timing fields on pages without tempo tuners stay in the page URL
and do not change the workbook format.

Rules govern combinations of selections, including dependencies involving more
than two choices. Absence of a contradictory rule is insufficient: each option
must be declared applicable to that exercise, and any required compatibility
scope must be covered. Unknown source classifications are not wildcards.

Selection rules and evidence are separate:

- A conflicting selection explains the conflict and retains the user's other
  choices; never silently replace grip or execution when apparatus changes.
- A permitted configuration without exact evidence remains selectable.
- Unknown instructions, muscles, difficulty and coefficients stay unknown.
- Exact configuration evidence can supply specific details. Broader facts apply
  only when their stated scope covers the configuration, not merely because a
  similar preset exists. Do not copy bar instructions to rings or compose
  difficulty by adding arbitrary option scores.
- Review status belongs to facts and rules as well as presets; selecting a
  reviewed option does not approve every combination containing it.

Use one pure resolver for the website and offline consumers: given an exercise
and selections, return available choices, any conflicts and facts with their
provenance. Do not implement different combination logic in each interface.

## Migration after model approval

1. Validate the composition model with muscle-up and push-up, including new
   combinations, equipment-dependent grip, and independent arm/support choices.
2. Specify and approve the new stored format, configuration identity and public
   export. Keep session weight separate from catalogue configuration identity.
3. Implement and verify the shared resolver and rule validation.
4. Recover each family's choices from source records; flag ambiguous mappings.
   Preserve source wording and configuration-specific instructions separately.
5. Map old IDs to their exact configurations where known. Retain every published
   ID, snapshot and historical reference. Do not reinterpret past results or
   guess mappings for records with unknown fields.
6. Replace variant cards with tuners and the selected configuration's details.
   Existing named variants remain usable as optional starting presets.

## Prototype

Open [exercise-tuner-prototype.html](prototypes/exercise-tuner-prototype.html)
directly in a browser. It uses in-memory illustrative rules and fixtures only;
its newly composed combinations are not catalogue approvals. It asks whether
the selection model works before storage, exports or live pages are changed.
It is a historical sketch; the real page now uses a separate Body angle filter.

## Implemented for the first two exercises

- `data/compositions/` stores explicit tuner definitions and preset mappings,
  validated by `schemas/composition.schema.json` and reference checks.
- `lib/model/composition.ts` resolves permission independently of exact evidence,
  retaining partial source classifications and excluding inactive selections.
- Real exercise pages use compact tuner rows and presets, share their selections
  through the URL, and retain the body preview on the right. The existing sex
  switch continues to work; source highlights clear for unverified combinations.
- Push-up handles are an equipment record and appear in equipment filters and
  exports. Raised-foot push-ups can separately select a bench or exercise ball.
- The additive schema is 1.1.0; the next data version is 0.3.0, still unreleased.
  Existing IDs, variant/setup references and release snapshots remain intact.
- Nested tuner names and explanations participate in German review. English
  remains the fallback until the user approves those translations.

Before enabling another family, recover its axes from the pinned source
records, preserve unclassified values, and review its compatibility rules.
In particular, bench-press grip distinctions mentioned above are not repaired
by this first implementation.

Verified: 60 Node tests, 24 Worker tests, the production build, release integrity
and routing (including the compositions endpoint). Browser checks cover
independent choices, preserved conflicts, unknown metadata, presets, partial
source classifications, tempo, shareable URLs, language and body-model
preferences, the right-side preview and mobile overflow.
Filter checks also verify that view context never changes configuration identity
or silently replaces selections, and that previously unnamed combinations remain
available under matching filters.

The catalogue and exercise pages now share the left filter sidebar, including
Body angle. Inside an exercise it narrows possible choices and presets, with
selected settings preserved even when excluded. Explicit option facets support
discovery over unnamed combinations; factual filters never infer unknown
muscles or difficulty. Filters use separate `filter-*` query parameters and
follow navigation without leaking configuration settings into catalogue filters.
Legacy exercise pages filter their existing variant cards. The right-side body
preview stays in place. Browser checks cover shared controls, filter intersection,
URL and language persistence, catalogue transfer and mobile overflow.

## Preset and filter fitting

Exercise sidebars now show only the exercise's available facet values and custom
filters. Groups that cannot narrow its configurations are omitted. The scope is
derived from permitted compositions and source presets; legacy families use
their existing variant facts. Saved catalogue values outside the exercise remain
in the URL and are ignored here. Editing scoped controls preserves those values.

Apply filters bypasses discovery for settings and presets, retaining actual
settings, tempo and saved filters. Its off state is shareable through
`apply-filters=off` and follows language/related-exercise navigation. Catalogue
navigation retains filters without configuration settings or the bypass flag.

Presets use a searchable dropdown with the current choice in its summary.
Repeated names are qualified on every choice, so Floor, Suspension trainer,
Bench and unspecified foot support are distinguishable. Identical selection and
filter mappings are grouped only for display. Choosing an incomplete preset
still leaves its unspecified fields unknown. Browser checks cover scoping,
preserved hidden filters, bypass/reload, preset search and selection, keyboard
handling, legacy pages and mobile overflow.

## Future animation

Deferred on 2026-12-06: catalogue-wide animation/configuration coverage stays in
[GitHub #1](https://github.com/trainvent/sports-catalog/issues/1), with grip detail
in [GitHub #2](https://github.com/trainvent/sports-catalog/issues/2). Current work
focuses on [data structure](data-model-structure.md).

A first push-up reference animation now runs locally in the right-side preview,
with 3D / Muscles switching, orbit/zoom, play/pause and seeking. Selecting Plate
adds a plate that follows the back through playback and seeking. It uses the
same reference clip with fixed push-up handles when selected; the arms reach
the grips and fingers curl around them. Handles can be combined with the plate.
Removing them restores a flat-hand floor-contact pose. Feet are grounded using
their skin surfaces, toes bend onto the floor, and body tilt follows hand-support
height. The eccentric and concentric fields set the lowering and pressing
times during playback. The trial uses the
OpenGym3D CC0 push-up export, with original model/motion license checks and local
asset notices. The preview shows a two-arm or one-arm push-up with the selected
tempo, optional plate and optional handles. The laterality heading identifies
the relevant limbs or hand placement for each exercise. Muscle-map
preferences remain in the Muscles view. See
[animation-preview.md](../docs/dev/animation-preview.md) for provenance,
limitations and implementation. No paid pack is required for this trial.

[GitHub task #1](https://github.com/trainvent/sports-catalog/issues/1) records
the future 3D model that performs the configured exercise. The preview should
follow tuner selections and the selected body model, with explicit support
coverage rather than silently showing a different movement.
