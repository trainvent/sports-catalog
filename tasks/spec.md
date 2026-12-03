# Sports Catalog specification

Status: agreed direction; proposed data contract to validate during implementation.
Created: 2026-12-03.

## Purpose

Create an independent exercise catalogue and browsing website in one repository,
`sports-catalog`. Use Astro for the frontend and publish it at
`catalog.sports.trainvent.com`, linked from `sports.trainvent.com`.

Keep the catalogue useful outside the Sports Obsidian plugin. Applications must
be able to consume a versioned JSON export offline without using the website,
calling a server or sharing training records.

## Scope

The first release provides curated exercise data, equipment, performed variants,
source mappings, validation, a deterministic export and an Astro browsing site.
Start with movements already used by Sports, including its local calisthenics
entries. Import additional upstream entries only with reviewed classifications;
catalogue size is not an acceptance criterion.

Use [free-exercise-db](https://github.com/yuhonas/free-exercise-db) as an initial
source. Build our own data model rather than retaining its flat exercise list as
the public contract. Preserve upstream identities as source references.

No account system, training journal, personal results database or live API server
is needed for the first release. GitHub hosting, DNS changes, publication and
Sports workbook/plugin migrations are separate steps requiring an explicit request.

## Core model

An exercise describes the movement. Equipment describes the apparatus. A variant
describes the specific combination a person performs and a consumer records.

| Entity | Example | Responsibility |
| --- | --- | --- |
| Exercise | Muscle-up | Shared identity, description and applicable common metadata |
| Equipment | Straight bar; gymnastic rings | Reusable apparatus definitions |
| Variant | Muscle-up / rings / strict | Explicit exercise reference, required equipment and technique |
| Source reference | free-exercise-db / Muscle_Up | Provenance and reviewed import mapping |
| Composite workout | Cal-Intervals | Station variant references and timing rules |

Bar and ring muscle-ups share the Muscle-up exercise. Strict and kipping versions
remain distinct variants. Equipment is not sufficient to describe technique, and
changing equipment does not automatically produce a valid variant. Store only
reviewed combinations; do not generate a Cartesian product.

A variant can require multiple pieces of equipment. Bodyweight describes the
resistance context, not a physical apparatus; a no-equipment variant can have an
empty equipment list. Session-specific band placement, box height, assistance or
added kilograms remain setup/load records in the consuming application.
Substantial movement changes, such as partial range of motion, can define a
separate variant; merely doing fewer repetitions does not.

Do not create separate Test exercises. A test is session context; a recorded zero
can represent failure at an ordinary variant. Missing results do not imply failure.

### Fields and inheritance

- Exercises: stable ID, translated names/descriptions, search aliases and source references.
- Equipment: stable ID, translated names/descriptions and source references where available.
- Variants: stable ID, exercise ID, equipment IDs, technique description, measurement
  unit, instructions, force, level, primary/secondary muscles and source references.
- Sports assumptions: variant ID, optional default difficulty and optional default
  weight factor. Keep consumer-specific coefficients separate from upstream facts.
- Composite workouts: stable ID and ordered stations with variant IDs, work/rest
  seconds and any explicit repetition/round rules.

Common instructions and muscle metadata may live on an exercise when they apply
to all its variants. Variant-specific values take precedence. Export resolved
metadata for simple consumers while retaining its provenance. Define one
consistent rule for absent/inherited fields versus an explicitly empty list;
unknown must not silently become zero, a guessed muscle or a guessed force.

Force supports pull, push and static, independently of muscle lists and Library
group IDs. Select a primary force only when supported by the movement definition;
leave ambiguous cases unclassified pending review. Level uses beginner,
intermediate or expert. Translated labels never change stored values or IDs.

### Identity and comparison

Use separate IDs for exercises, equipment, variants and composite workouts.
Proposed new IDs are readable lowercase hyphenated strings, such as `muscle-up`,
`gymnastic-rings` and `muscle-up-rings-strict`. Once published, IDs remain stable
when names, translations or descriptive metadata change. Finalise the ID and
schema conventions before the first published data release.

Consumers record the **variant ID** for performed movements and may group related
variants by exercise ID. Shared exercise identity does not make bar/rings,
strict/kipping, different assistance setups or different measurement protocols
interchangeable for progress calculations. Preserve continuous-set versus cluster
protocol context in consumer results.

Keep upstream IDs exact and case-sensitive in an explicit source mapping. One
upstream record may be ambiguous or relate to multiple variants; a source mapping
is not permission to migrate existing training records automatically.

## Difficulty and load

Preserve the agreed Sports level mapping: beginner **2**, intermediate **6**,
expert **9**, on its existing 0–10 planning scale. Variant-specific local defaults
are allowed when reviewed; an unrated movement remains unrated. Equipment alone
does not determine difficulty.

The workbook must allow users to adjust difficulty and weight factor for the
selected variant while retaining its catalogue reference and muscle metadata.
Do not reintroduce the removed personal-override/effective column pairs. The
catalogue supplies defaults; the workbook owns its chosen assumptions. A future
consumer update must not overwrite those choices on catalogue refresh.

Represent the weight factor as a nonnegative fractional coefficient per kilogram:
`0.04` means 4% per kg. Retain the existing Sports adjustment:

- Added load: `base × (1 + kg × factor)`.
- Quantified assistance: `base ÷ (1 + abs(kg) × factor)`.
- Preserve the existing upper difficulty bound of 10.

These are planning conventions, not measured biomechanics. A named assistance
setup may have unknown kilograms. Do not invent band conversions or treat blank
load/difficulty as measured zero. Signed load and setup belong to session records,
not to a new catalogue entry for each weight or band.

## Curation and provenance

Pin imported source revisions and record source IDs, URLs, applicable licences
and import checksums. Retain the upstream Unlicense for imported material and
choose a licence for our original data/code before publication. Review image
rights separately; missing imagery must not prevent a useful entry.

Review every proposed replacement for current Sports exercises. If no clear fit
exists or a movement description is ambiguous, **ask the user before assigning
an equivalent or merging identities**. Keep explicit local entries when needed.
Do not make our own entry appear to be an upstream-authored record.

Initial review cases include bar muscle-up, strict/ordinary handstand walking,
full wall HSPU, Mike Tyson push-up, double kettlebell snatch, inverted ring pike,
pistol variations, sliding hamstring curl, bear crawl and wrist/shoulder mobility.
Reuse the reviewed descriptions in the existing Sports project; do not restart
those decisions or infer equivalence from similar names.

Cal-Intervals remains a composite workout. Its current four stations are pull-up,
Mike Tyson push-up, double kettlebell snatch and inverted ring pike, with 30 seconds
work and 20 seconds rest per station. Resolve each to an approved variant. Do not
apply an extra loaded-exercise multiplier to the whole composite.

## Data delivery

Keep human-reviewable source records in JSON, validated against versioned schemas.
Proposed directories are `data/exercises/`, `data/equipment/`, `data/variants/`,
`data/composites/`, `data/sources/` and `data/sports-assumptions/`.
Use `schemas/` for schemas, `scripts/` for import/validation/export commands and
`site/` for the Astro frontend. Keep developer documentation in `docs/dev/`,
architecture decisions in `docs/adr/` and active work in `tasks/`.

Generate a deterministic combined export with a schema version, catalogue release
version and source-revision metadata. Publish immutable, versioned data artifacts
that the plugin can pin and bundle. Catalogue releases must not trigger automatic
network requests or metadata updates in consuming applications.

Validation covers unique IDs, valid cross-references, supported units/classifications,
nonnegative weight factors, difficulty bounds, translation coverage, source
provenance and duplicate or contradictory mappings. Fail unresolved references
instead of silently dropping entries. Generated exports are reproducible from
reviewed source records; the website and consumers use the same release data.

## Astro website

The primary experience is a searchable catalogue, with documentation alongside it.
Provide English and German names and interface text from the start.

- Browse and search exercises by translated name and aliases.
- Filter by equipment, force, level and muscles.
- Open an exercise page showing its shared description and available variants.
- Select a variant to see equipment, technique, muscles, instructions and source.
- Browse equipment and its related variants; expose downloadable versioned JSON.
- Show Cal-Intervals as a composite with links to its stations.

Keep uncertainty visible without clutter. A missing image or unknown level has a
clear empty state. Distinguish shared information from variant-specific differences.
Use keyboard-accessible controls and layouts that work on phones and desktops.
Before implementing an open visual choice, present 2–3 rough options for review.

Build the site statically. GitHub Pages is the intended initial publishing route;
keep it separate from the current Sports website and link between the two.
Hosting and custom-domain configuration are not part of this specification task.

## Integration boundary

Do not change the existing Sports plugin, XLSX/ODS files or recorded training as
part of creating this repository. Later integration needs an explicit mapping
from current exact upstream IDs and `local:` IDs to catalogue variant IDs.

Preview and audit ambiguous, one-to-many and many-to-one migrations. Preserve
session identity, result associations, signed loads, setup, protocols, selected
assumptions and historical scores. Never substitute newly computed defaults for
the coefficients used to score completed sessions. ODS work remains in the Sports
deployment queue until separately requested.

## Implementation sequence and acceptance

1. Validate the model with a small reviewed set, including bar/ring muscle-up
   variants and all four Cal-Intervals stations. Finalise schemas and ID rules.
2. Implement source validation, explicit upstream mappings and deterministic export.
   Include cases for unknown metadata, duplicate IDs and invalid references.
3. Add the Astro catalogue using the same export; review rough layouts before
   building the selected design. Verify search, filters, translations and accessibility.
4. Document release/hosting steps and consumer pinning. Publish only when requested.
5. Plan Sports integration separately, including a reviewed historical ID migration.

The initial implementation is ready when a developer can build and validate the
catalogue and site locally; navigate from Muscle-up to distinct ring/bar variants;
trace entries to their sources; inspect all Cal-Intervals stations; and consume
the same versioned JSON offline. No existing training data changes to demonstrate it.
