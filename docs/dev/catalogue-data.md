# Catalogue-owned records

Every exercise and variant lives in its own JSON file in `data/exercises/` or
`data/variants/`. This includes imported records with `fedb-` IDs and deprecated
records retained for old references. Edit these files directly, then run
`npm run check`.

The loader reads native files, generates setup display names from equipment, and
sorts exercises and variants by ID. It never imports, refreshes or recreates
records from Free Exercise DB. Exercise families, variants and composition rules
can evolve through our own records without matching the source's organisation.

## Historical sources

Reusable body positions live in `data/positions/`, independently of exercises
and variants. They use the shared lifecycle, source attribution and German review
rules. The movement map reads active positions directly; it does not create
workout prescriptions from them. See the [position API](api.md#positions-schema-130).

For gymnastic elements, use FIG as the classification reference, with the
relevant discipline and code edition. Push-up elements follow Floor Elements →
Dynamic Strength → Push-Up in Aerobic Gymnastics 2025–2028. See the
[classification decision](../adr/0004-fig-gymnastic-classification.md) before
adding groupings or element mappings.

`data/sources/free-exercise-db/` retains:

- `source.json` and `LICENSE.md`: source identity, pinned revision and licence.
- `mapping.json`: the frozen import treatments and targets, retained in the
  public export's `sourceMappings` field as provenance.
- `exercises.json`: the original snapshot, including source wording and fields
  that the catalogue did not adopt.
- `overrides.json` and `retired.json`: historical import decisions. Their changes
  have already been incorporated into native files.

Builds use the source metadata and frozen mapping for attribution. The original
snapshot and historical override files are not loaded or validated during a
build. Editing them cannot change current records. Do not treat the frozen map's
old targets or its `provisional` treatment as current exercise ownership or
approval; consult the native records and their replacement links instead.

Source references retain their exact original IDs. Attribution validation checks
them against the historical source-ID index. It does not impose source record
counts, equipment mappings or exclusive claims on native variants. Several
variants may cite the same source when their evidence warrants it.

`data/sources/references.json` registers additional evidence such as rulebooks.
Each entry pins a public document's revision, checksum and checked date. Native
references to those documents are validated and exported, without introducing
another data importer. See [the API contract](api.md#registered-reference-evidence-schema-120).

## Detachment on 2026-12-06

The existing resolved catalogue was materialized before removing its import
pipeline: 868 generated exercises and 868 generated variants became native
files. Existing authored files were checked for equality and left unchanged.
The resulting catalogue still has 955 exercises and 1,195 variants, including
retired records. Its combined public catalogue and all 962 per-endpoint exports
were compared byte for byte with the captured pre-migration output.

Tests load, validate and export a copy without the original snapshot or old
override files, and verify that an edit to a native imported record is retained.
Released snapshots, IDs, unknown values, licences and German approvals remain
intact. Retire obsolete IDs with replacements rather than deleting them.

## Pistol squat naming

User-approved consolidation on 20 December 2026: the primary choices are
Pistol squat, Pistol squat with support, Pistol squat to a box and Pistol squat
with counterweight (German: Pistol Squat, Pistol Squat mit Halt, Pistol Squat
auf eine Box and Pistol Squat mit Gegengewicht). Exact setup labels are shared
by the website tuner and workbook exports in `lib/model/display-names.ts`.
Box plus counterweight remains a supported combination; Smith-machine apparatus
retains its existing unreviewed configuration.

The controlled, full-depth and target-depth variant IDs are deprecated with
`pistol-squat` as successor and are absent from current presets. Control, depth,
tempo and box height describe execution rather than separate exercise names.
Depth and tempo remain configuration settings; combinations without an exact
active source preset retain unknown metadata instead of borrowing coefficients.
Current Sports source mappings use the canonical variant with the same setup.

Released snapshots and existing recorded workbook IDs are unchanged. During
completion, an exact pair already present in Library may retain a deprecated
variant and its original reviewed coefficients. New selections and requests
still reject deprecated variants; no recorded definitions are silently merged.

A further user decision on 20 December 2026 makes full depth the standard pistol
range. Current depth choices are only `full-depth` and `box`. The Box option
under Range identifies both the depth target and its equipment; the separate
`depth-target` tuner and its No box/Box pair are removed. Selecting Box again
restores Full depth, via the optional `toggleDefault` choice-tuner UI setting. The ambiguous `controlled-depth` and `target` options
are removed, and current non-box presets select full depth. The canonical
variant also declares full depth and its instructions agree. Box height (such
as 20 cm) is execution/setup context; a future height selector must identify the
actual target rather than reintroducing an unspecified target option.

Old composition queries containing the removed values are invalid and require
a fresh depth selection; they are not silently reinterpreted as full depth.
Immutable released snapshots and recorded workbook values remain unchanged.

Optional equipment and resistance controls use `emptyOption` to identify their
known absence value. The website hides that option and selecting an active
button again returns to it, leaving no button selected. This covers support,
resistance, racks and targets throughout the catalogue. It also permits turning
off an initially selected wall support. Preset labels omit absence qualifiers.
Required movement settings such as Full depth keep a visible default.

This is presentation metadata: existing explicit `none` values, configuration
keys, conditions, search facets and workbook exports retain their meanings.
A missing source fact (`null`) remains unknown and is never inferred as absent.

Configuration warnings appear at each affected tuner, with a warning icon and
short text linked by `aria-describedby`. When two selected choices conflict,
the warning names both choices rather than only naming the field. This also marks an invalid hidden
absence value, even when no button is selected. Warnings clear after correction;
the result panel stays hidden until the configuration is valid. Selections are
preserved for the user to correct rather than automatically rewritten.

Choice options remain selectable regardless of compatibility, conditional
activation or discovery filters. The user can choose equipment and resistance
in either order; incompatible combinations show inline warnings instead of
blocking the next choice. Optional selections can always be cleared.
A selected conditional accessory whose prerequisite is absent is invalid and
remains in the share URL so the unfinished selection survives a reload.

Counterweight configurations can select the existing weight-plate equipment
record. The apparatus selector and a separate Weight row remain visible.
Inactive weight displays 0 kg and discards the previous amount; reactivating
Counterweight starts at 5 kg in the website tuner, as requested by the user.
Existing non-empty amounts are preserved, and manually clearing an active amount
leaves it unknown. Source presets and catalogue coefficients are unchanged.
When it is active, a concrete
apparatus is required; the empty selection is invalid and has an inline
warning. The user can clear the apparatus selection to reconsider it. Weight uses the optional `kilograms` tuner type in the
Load category: blank is unknown; entered amounts must be finite and positive.
The 5 kg value is a UI starting value, not a recommended training load.

Mass is load context, not a new exercise identity or a movement classification.
It is included in share URLs and exported Configuration selections, but omitted
from the canonical configuration key and ignored when matching source presets.
It does not change planning coefficients or recorded workout loads. A Library
request with conflicting amounts for the same configuration is rejected rather
than silently keeping the first. Inactive weight values are excluded from the URL and configuration.


The website's export list is scoped to the current browser session and stored in
`sessionStorage`. Adding an exercise keeps the user on its page. A configuration's
canonical key identifies its list entry, so different variants coexist while
re-adding the same movement updates its weight and display details. Invalid
configurations cannot be added. Variant/setup pairs and composite workouts also
have distinct identities. Each entry can be removed from the list page.

The navigation shows the number of selected entries. Exporting the list creates
one existing-format workbook request with unique per-entry keys and hands it to
the established export page for review and download. The list survives that
handoff and page reloads. Entries from different catalogue releases are not mixed.

## Squat controls

The [squat controls](../../site/src/components/SquatControls.astro) start with
both legs and a parallel stance. The stance row offers Parallel, Side Split
and Front Split. Front Split has optional bench and suspension strap controls.
The existing `rear-foot` key stores `side` for Side Split or `floor`, `bench`
and `strap` for Front Split. The two stances remember their settings separately.
The side split with a barbell keeps the imported variant and setup
IDs under `split-squat`. Its former exercise URL opens that preset directly.
Choosing one leg offers Pistol and Shrimp. The list and movement map link to
one Squat page. The `legs` and `form` URL parameters select the controls for
the current configuration. Existing direct links also open the matching controls.

The [selection mapping](../../site/src/lib/squat-family.ts) keeps catalogue and
workbook IDs stable. Each configuration retains its own settings while the
page stays open. Search and filters run on each configuration separately.
Switching clears the name search and keeps the facet filters. The old
“Split Squats” import describes alternating jumps and retains its original ID.

The [squat progression](https://www.reddit.com/r/bodyweightfitness/wiki/exercises/squat/)
defines the supported squat, split stance, elevated rear foot and three shrimp
stages. Its registered checksum covers the Recommended Progression section
through Weighted Shrimp Squats, including both headings. For the digest, use
the rendered text with Markdown headings and bullets, retain link labels only,
trim each line, omit blank lines and join with LF without a trailing newline.
The pole and weighted vest are local equipment choices. Stage names describe
this sequence and do not assign scoring coefficients.

The Sit Squat preset uses a box, no external load, shoulder-width parallel
feet, controlled execution and target depth. The old Free Exercise DB entry
named “Sit Squats” reverses above parallel without a box. Its original variant
ID and setup now open the Partial Squat preset. Both live under Squat.

## Sissy squat

The Sissy squat has its own catalogue entry under the squat pattern. It defaults
to bodyweight. The original Weighted Sissy Squat import specified a barbell
in the equipment field but described a plate held at the chest. The retired
pair retains that history. Its exercise link selects the weight plate.

The [Muscle & Strength entry](https://www.muscleandstrength.com/node/3967)
describes the bodyweight movement and optional plate. The registered digest
uses the rendered Markdown from Exercise Profile through the secondary muscle
list and from Sissy Squat Instructions through the final tip. Keep headings
and list markers, replace links with labels, trim lines, omit blank lines and
join with LF without a trailing newline.
