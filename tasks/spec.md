# Sports Catalog specification

Status: agreed scope; ready for implementation through [the task plan](implementation-plan.md).
Concrete schemas are validated in the first implementation step before publication.
Created: 2026-12-03.

## Purpose

Create an independent exercise catalogue and browsing website in one repository,
`sports-catalog`. Use Astro for the frontend and publish it at
`https://trnvnt.com`, linked from the existing `sports.trainvent.com` site.
The canonical catalogue host is the apex domain, not a catalogue subdomain.
Use one shared site-origin configuration for canonical URLs, API documentation,
cross-links and request endpoints. Local/preview origins are configured separately.

Keep the catalogue useful outside the Sports Obsidian plugin. Applications must
be able to consume a versioned JSON export offline without using the website,
calling a server or sharing training records.

## Scope

The first release provides curated exercise data, equipment, performed variants,
source mappings, validation, a deterministic export and an Astro browsing site.
Import the entire pinned upstream dataset, without its exercise photographs,
and add the reviewed Sports calisthenics entries. Account for every upstream
record in the import manifest. An unresolved classification or family mapping
remains explicitly unresolved; do not omit the record or invent equivalence to
achieve full coverage. Validate the model on a small representative set first,
then complete the full import before the initial implementation is accepted.

Use [free-exercise-db](https://github.com/yuhonas/free-exercise-db) as an initial
source. Build our own data model rather than retaining its flat exercise list as
the public contract. Preserve upstream identities as source references.

There is one shared catalogue, with no user-specific catalogue copies, personal
customisation or account system. A training journal, personal results database
and mutable catalogue API are outside scope. Catalogue reads are public, static
and cached. A small submission endpoint accepts CAPTCHA-protected contribution
proposals. No API credentials, issuance page or credential registry are needed.
Operational submission state may use Durable Object storage; the catalogue itself
remains JSON in Git. GitHub hosting, DNS changes, publication and
Sports workbook/plugin migrations are separate steps requiring an explicit request.

## Core model

An exercise describes the movement. Equipment describes the apparatus. Following
the selected **option C**, a performed variant combines a movement variant
(execution, range and grip) with a reusable setup profile (equipment and resistance
device/effect). Consumers retain both references, plus session-specific amounts.

| Entity | Example | Responsibility |
| --- | --- | --- |
| Exercise | Muscle-up | Shared identity, description and applicable common metadata |
| Equipment | Straight bar; gymnastic rings | Reusable apparatus definitions |
| Movement variant | Muscle-up / strict / standard range / neutral grip | Exercise reference, execution, range and grip |
| Setup profile | Rings / no resistance device | Reusable equipment and resistance-device/effect choices |
| Source reference | free-exercise-db / Muscle_Up | Provenance and reviewed import mapping |
| Composite workout | Cal-Intervals | Station variant references and timing rules |

Bar and ring muscle-ups share the Muscle-up exercise and may reuse a movement
variant with different setup profiles. Strict and kipping remain distinct movement
variants. Store reviewed compatible movement/setup pairs; do not generate a
Cartesian product or imply identical performance across equipment choices.

Push-up and bench press are different base exercises even though they share a
pushing pattern. Shared muscles, tags or movement classification alone do not
justify merging exercise families.

An equipment setup can require multiple pieces of apparatus. Bodyweight describes
the resistance context, not a physical apparatus; a no-equipment setup can have an
empty equipment list. Session-specific band placement, box height, assistance
amount or added kilograms remain setup/load records in the consuming application.
Merely doing fewer repetitions does not define a different variant.

### Seven variant categories

Expose exactly **seven variant categories**. Laterality and Tempo were added by
user decision on 2026-12-05; their stored representation is part of the pending
[composition-model migration](exercise-tuners.md). The first five retain their
existing ownership until that migration:

| Category | Examples | Stored on |
| --- | --- | --- |
| Equipment | Straight bar; rings; machine apparatus | Reusable setup profile |
| Execution | Strict; kipping | Movement variant |
| Range | Standard pull-up; chest-to-bar | Movement variant |
| Grip | Underhand; neutral; overhand | Movement variant |
| Resistance device | None; band; weighted vest; dip belt; machine counterweight | Reusable setup profile, including assisting/resisting effect |
| Laterality | Bilateral; unilateral | Exercise configuration (planned; migration pending) |
| Tempo | Concentric and eccentric duration in seconds; either can be unspecified | Exercise configuration (planned; migration pending) |

Body angle is an optional configuration filter, not another execution setting.
It narrows compatible support arrangements and named presets without changing
the selected configuration or its identity. Support choices remain explicit;
unknown support geometry is not replaced with a guessed angle. Target muscles,
difficulty, available equipment and review status can likewise aid discovery,
while actual equipment, grip, execution, laterality and tempo remain settings.

Keep the catalogue's filter sidebar on exercise pages, with Body angle in that
same sidebar. There, all filters narrow the open exercise's choices and presets.
Carry the discovery context between catalogue and exercise navigation, preserving
actual settings separately. Filtering never silently changes a selected setup;
retain excluded selections and show a compact notice. Keep the body preview on
the right, without duplicating it in the exercise sidebar.

Derive the exercise sidebar from its available configurations and preset facts.
Hide irrelevant muscles, equipment, force choices and other unavailable options;
omit groups that cannot narrow anything. Saved catalogue filters that do not
apply to this exercise are ignored here and retained for catalogue navigation.
An Apply filters switch above the exercise settings bypasses the relevant
filters without clearing them or changing the selected configuration.

Use a compact searchable preset dropdown. Qualify repeated names by the actual
setup choices, including explicitly unspecified support. Group identical choices
for display without deleting source records or published identities.

Use **Equipment**, rather than Setup, for the first group. Setup retains its
session-specific meaning: band placement, box height, grip width where relevant
and similar recorded conditions. A reusable setup profile can supply shared
descriptive defaults, while a session retains what was actually used. The profile's
equipment and device/effect choices are part of comparison identity; per-session
kilograms are not another category. Not every category applies to every exercise.
Distinguish an inapplicable dimension from one not yet classified.

Grip is independent of Execution. Use the user's proposed optional 0–1
scale: 0 underhand, 0.5 neutral, 1 overhand. Start with those named positions;
do not invent intermediate precision when the source gives no angle. Missing
grip remains unknown or inapplicable. Do not average mixed left/right grips into
neutral or flatten a rotating grip into a fixed position; retain the explicit
description and review its representation before assigning a scalar.

Resistance device identifies the method and its assisting/resisting effect,
separately from its session-specific amount. Effect is a property of the device
selection, **not another category**. No device means neither added resistance
nor assistance. Reference reusable equipment
records for a band, vest, belt or machine, rather than duplicating their definitions.
An assisted-machine pull-up remains in the Pull-up exercise family, with a
compatible movement variant and machine setup profile. A resistance band may be
used for assistance or added resistance; its equipment identity alone does not
determine the direction of the adjustment.

Keep the resistance method and setup available for comparison and calculations.
Do not treat a machine's displayed counterweight as interchangeable with a band's
nominal rating or assign either an invented equivalent assistance in kilograms.
The initial load adjustment is a planning convention; method-specific modelling
must be specified and reviewed before applying different calculations. The catalogue
can describe both methods without pretending their adjustment models are settled.

Describe range through concrete endpoints appropriate to the exercise. A normal
pull-up and chest-to-bar pull-up can share a base exercise while differing in
range. Do not introduce a generic Partial option or offer incomplete repetitions
as an easier catalogue progression. If upstream explicitly describes a partial
movement, retain that source record for coverage and flag its treatment for
review; do not silently relabel it as the standard movement. Existing training
records remain outside this catalogue change.

Do not create separate Test exercises. A test is session context; a recorded zero
can represent failure at an ordinary variant. Missing results do not imply failure.

### Fields and inheritance

- Exercises: stable ID, translated names/descriptions, search aliases, default
  pull/push balance, separate static classification and source references.
- Equipment: stable ID, translated names/descriptions and source references where available.
- Movement variants: stable ID, exercise ID, execution/range references, optional
  grip orientation, measurement unit, instructions, optional pull/push balance
  override, derived force classification,
  level, primary/secondary muscles and source references.
- Setup profiles: stable ID, equipment references, resistance-device references
  and assisting/resisting effect. Session-specific quantities remain outside them.
- Compatibility records: reviewed movement-variant/setup-profile pairs. Preserve
  source-specific metadata on the pair when it differs from shared defaults;
  do not assume one apparatus's level or muscles describe every compatible setup.
- Sports assumptions: movement-variant/setup references, optional default difficulty and optional default
  weight factor. Keep consumer-specific coefficients separate from upstream facts.
- Composite workouts: stable ID and ordered stations with movement-variant/setup references, work/rest
  seconds and any explicit repetition/round rules.

Schemas also carry the measurement unit and count convention, the applicable load
convention (added load, total external including bar, or combined pair), level and
the versioned 2/6/9 mapping, finite difficulty within 0–10 and nonnegative finite
weight factor. Validate translation keys/coverage and explicit unknowns. Do not
infer complete measurement semantics from an exercise name or equipment alone.

Common instructions and muscle metadata may live on an exercise when they apply
to all its variants. Variant-specific values take precedence. Export resolved
metadata for simple consumers while retaining its provenance. Define one
consistent rule for absent/inherited fields versus an explicitly empty list;
unknown must not silently become zero, a guessed muscle or a guessed force.

Force classification presents **Pull, Push, Static or Mixed**, independently of
muscle lists and Library group IDs. Store a curated **pull/push balance from 0
to 1 in 0.1 steps on the base exercise** (decided 2026-12-03, replacing the
earlier integer 0–10 scale to match the grip scale): 0 is entirely pull, 1
entirely push, and intermediate values express a rough balance. The Muscle-up
base value is 0.3, representing the user's approximate 70% pull / 30% push estimate. This is
editorial classification, not measured activation, force, work or time.

Movement variants and their reviewed setup combinations inherit their exercise's
balance by default. A variant or reviewed combination may optionally
store a different balance when a meaningful difference is reviewed; no variant
overrides are required for the initial releases. Do not duplicate the base value
onto every variant or create artificial differences to populate a field. Omission
means inherit, explicit null means unknown, and zero is a valid known pull value.
Exports expose the resolved value and whether it was inherited or overridden.

Derive the spectrum marker and dynamic labels from that one resolved value:
0 is Pull, 1 is Push, and 0.1–0.9 are Mixed. A mixed movement appears in both pull
and push filters as well as Mixed browsing. Missing balance has no marker and
remains unclassified; do not silently place it at 0.5. Retain Static as a separate
movement property/classification, never the midpoint of the pull/push spectrum.
Do not also maintain a redundant movement-component list for this classification.

Do not automatically allocate training volume from the balance or interpret it
as a muscle-activation percentage. Existing Sports analytics remain unchanged
until their separately approved integration defines how to use this metadata.

Level uses beginner, intermediate or expert. Translated labels never change
stored values or IDs.

### Identity and comparison

Use separate IDs for exercises, equipment, movement variants, reusable setup
profiles and composite workouts. A performed combination is identified by its
movement-variant ID plus setup-profile ID, rather than a new ID for every pairing.
Proposed new IDs are readable lowercase hyphenated strings, such as `muscle-up`,
`gymnastic-rings`, `muscle-up-strict-standard-neutral` and `rings-unassisted`.
Once published, IDs remain stable
when names, translations or descriptive metadata change. Finalise the ID and
schema conventions before the first published data release.

Published IDs are never reassigned or silently deleted when entries are regrouped.
Retire an entry with `status: deprecated` and an explicit `replacedBy` list of
same-kind successor IDs; preserve its source references and make the old endpoint
return the deprecated record rather than a misleading 404 or ambiguous redirect.
Support several successors for splits. Review full movement/setup pair migrations
explicitly; replacement links alone do not authorise merging recorded history.

### Provisional imports

Every upstream record must have a valid searchable/exportable representation
before family curation is complete. Default to one provisional exercise, one
provisional movement variant, one setup and their compatibility record, identified
deterministically from the exact source identity. Use `reviewStatus: unreviewed`
and `familyStatus: unresolved`; keep the original English name and instructions
with source provenance. Do not equate separately named curls, presses or other
records just because a family seems plausible.

Carry known source equipment, muscles and level through explicit source mappings.
Execution, range, grip, unit, load convention, resistance device/effect and any
other unsupported values remain unknown, not invented defaults or empty lists
meaning none. Source category alone does not establish a measurement unit.
The representation must validate with these unknowns and still appear in search,
indexes and full exports with its review status. Consumer calculations requiring
missing fields remain unavailable. Deduplicate setup definitions only where
equivalence is explicit; never fabricate a complete configuration.

Keep raw `sourceForce` when present. Do not turn upstream pull/push into numeric
balance 0/1: those labels do not establish an entirely one-sided curated ratio.
The curated balance stays unknown until reviewed. Preserve provenance for every
derived assumption, including the agreed Sports level-to-difficulty mapping.

Reviewed refinements of provisional imports (decided 2026-12-04) live in
`data/sources/free-exercise-db/overrides.json`: a specific setup where the source
only says "machine" (generic machine types such as Smith machine, leg press or
treadmill, never brand names), and English names without the machine words
("Smith Machine Squat" becomes "Squat" on the Smith machine setup). The source
name stays as an alias. Overrides refine a record; they do not review or merge it.

Setup names are generated from the setup's equipment list (decided 2026-12-04):
"Barbell, squat rack", "Straight bar, resistance band", "2 × Kettlebell". Only
equipment names need translation; German appears once every part has approved
German. Body position (feet on a box) and bar height belong to the variant, not
the setup.

Before first publication, provisional IDs can be consolidated through an audited
mapping. After publication, regroup using preserved IDs and explicit deprecation/
replacement records, retaining old references and immutable release snapshots.

Consumers record **movement-variant ID plus setup-profile ID** and may group
related combinations by exercise ID. Progress comparison also retains the actual
session setup and signed load. Shared exercise identity does not make bar/rings,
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

The earlier Sports workbook allows editing difficulty and weight factor while
retaining catalogue references. The new catalogue direction is uniform updates
to metadata and coefficients, without a per-user acceptance or opt-in workflow.
Do not reintroduce personal-override/effective column pairs. Define the treatment
of earlier workbook-edited values during the separately scoped consumer integration,
rather than promising they are permanently shielded from catalogue updates.
During consumer integration, **recalculate completed-session scores in active,
non-archived plans too**, using updated catalogue coefficients. This supersedes
the earlier score-freezing requirement for active plans. Keep raw recorded
results, session loads, times, dates and protocols unchanged. Retain the
catalogue/calculation version used so recalculated outputs can be traced.
Apply one current policy uniformly rather than per-user acceptance.

**Archived plans remain frozen snapshots**, including the metadata, coefficients
and scores captured at archival. Merely viewing or exporting an archive must not
resolve its records against newer catalogue defaults. Archive snapshots must be
self-contained enough to retain that meaning when catalogue entries change.
Restoring an archive to active training must make its return to the current
calculation policy explicit.

Represent the weight factor as a nonnegative fractional coefficient per kilogram:
`0.04` means 4% per kg. Retain the existing Sports adjustment:

- Added load: `base × (1 + kg × factor)`.
- Quantified assistance: `base ÷ (1 + abs(kg) × factor)`.
- Preserve the existing upper difficulty bound of 10.

The confirmed load conventions are added kilograms for bodyweight movements,
total external kilograms including the bar for barbell movements, and combined
external kilograms for paired kettlebells/dumbbells. Make the applicable load
convention explicit per variant so a consumer does not confuse added load with
total external load or one implement with a pair.

These are planning conventions, not measured biomechanics. A named assistance
setup may have unknown kilograms. Do not invent band conversions or treat blank
load/difficulty as measured zero. Signed load and setup belong to session records,
not to a new catalogue entry for each weight or band.

### Measurement convention

For unilateral and alternating exercises, repetitions are **always per side**.
Label prescriptions/results accordingly; an alternating total must be converted
only when its source convention is explicit. Do not guess left/right values from
an ambiguous total or double bilateral repetitions. Ordinary bilateral movements
retain their normal repetition count. Preserve an explicit source count convention
in import mappings and keep ambiguous legacy records unresolved for migration.
Time and distance retain their own units; a side convention does not multiply them.

## Tags and related exercises

Use a controlled vocabulary of stable tag IDs with translated labels. Derive
equipment, execution, range, grip, resistance-device/effect, force and muscle facets from their authoritative
fields rather than storing independently editable duplicates. Curated movement
tags may add meaningful groupings not represented by those fields.

Generate related-exercise suggestions from shared exercise identity and explicit
facets/tags. Present a short reason, such as same movement or shared primary
muscles. Derive these lists from the current dataset so maintaining a record does
not require manually updating incoming and outgoing relationship links.

Related does not mean equivalent, easier or harder. Do not generate a directed
progression ladder from tag overlap or a coarse beginner/intermediate/expert
level. Manually maintained easier/harder links are not required for the initial
release. Grouping and search must also work for records awaiting classification.

## Curation and provenance

Pin imported source revisions and record source IDs, URLs, applicable licences
and import checksums. Original project code, documentation and catalogue
contributions use **MIT**. Retain the upstream Unlicense and any other applicable
notices for imported material; do not erase provenance or imply exclusive
authorship of source records. Do not download,
bundle or hotlink upstream exercise photographs. Preserve source attribution and
the provenance of imported text and metadata.

## Community contributions

Make it welcoming to add exercises, equipment, variants, corrections, translations
and muscle-map improvements. The README prominently invites contributions and
links to a short CONTRIBUTING guide. Provide simple GitHub issue forms; a useful
suggestion must not require code, JSON, imagery or fully researched metadata.

The Astro site includes a visible Contribute link, an entry-specific Suggest a
correction action and a Suggest an exercise action in browsing/empty results.
Visitors can describe a request in a form on the site, with the entry ID/URL
prefilled for corrections. Requests become pending proposals for maintainer
review; they never directly change the published catalogue or create a personal
copy. The maintainer reviews, edits and adds accepted changes to the JSON records,
then validation and publication update the shared catalogue.

On-site submissions enter a **private GitHub triage repository**, not the public
catalogue repository. Passing CAPTCHA is not publication approval. Add an optional
reply email, clearly marked private; keep the structured address only in private
operational storage, not GitHub issues, catalogue JSON, exports or logs.
Anonymous submissions remain allowed, with no promise of an individual reply.
The maintainer can reply manually using the provided contact address. On the form
and in the privacy text, say: “If you provide an email, we may contact you within
30 days of submission. Replies aren't guaranteed; your contact address is deleted
afterward.” This is a contact window, not a response-time promise. Automated
replies to submitters are not required for the initial release.

After review, the maintainer may publish a cleaned-up proposal to the public
repository and prepare the accepted JSON change. Public copies exclude contact
details and other private material. State this moderation/contact policy on the
form before submission. A success receipt contains an opaque request reference,
not the private repository URL or private issue contents.

Use a GitHub App installed only on the private triage repository, with Issues
read/write and GitHub's required metadata access. Keep its credentials and
installation access tokens server-side; do not use a broad personal access token.
Publishing accepted items is a separate maintainer action, not an extra permission
silently granted to the intake App. Final repository creation/installation remains
a deployment step requiring approval.

All on-site proposal submissions require server-validated hCaptcha
CAPTCHA protection, including feature requests when submitted through the site.
Apply the submission checks described under Abuse protection and hosting.

For larger requests, show a **Discuss on GitHub** link on the contribution page
and beside the site request forms. Route feature proposals, model changes and
larger imports to GitHub Issues for an open discussion before implementation.
Use the actual public repository URL once created; keep it in one shared site
configuration value. Small entry requests and corrections retain the on-site flow.
Requests submitted directly on GitHub use GitHub's own sign-in and abuse controls;
our CAPTCHA cannot be inserted into a GitHub-hosted issue form.

Accept small pull requests and explain larger model changes through issues.
Document validation commands when they exist. Keep uncertainty explicit during
review, preserve stable identities, and welcome corrections from non-developers.
Original contributions use MIT; third-party imports retain applicable notices.

Review every proposed replacement for current Sports exercises. If no clear fit
exists or a movement description is ambiguous, **ask the user before assigning
an equivalent or merging identities**. Keep explicit local entries when needed.
Do not make our own entry appear to be an upstream-authored record.

Initial review cases include bar muscle-up, strict/ordinary handstand walking,
full wall HSPU, Mike Tyson push-up, double kettlebell snatch, inverted ring pike,
pistol variations, sliding hamstring curl, bear crawl and wrist/shoulder mobility.
Reuse the reviewed descriptions in the existing Sports project; do not restart
those decisions or infer equivalence from similar names.

Read-only development inputs come from a configurable `SPORTS_SOURCE_ROOT`,
defaulting to the sibling checkout `../obsidian-sports-plugin` relative to this
repository's root. The source repository is private; do not assume public GitHub
links to its contents work. No developer home path is part of the public contract.

| Path relative to SPORTS_SOURCE_ROOT | Purpose |
| --- | --- |
| `templates/exercise-references.json` | Final canonical IDs, aliases and local metadata |
| `tasks/archive/exercise-catalog-matches.md` | Approved movement descriptions and historical qualifications |
| `docs/dev/exercise-catalog.md` | Implementation context |
| `templates/exercise-groups.json` | Existing group definitions |
| `src/model/composite-exercise-ids.json` | Existing composite identities |
| `src/data/exercise-catalog-source.json` | Pinned upstream revision/checksum and snapshot entry count |
| `templates/de.json` | Existing German wording to draft and review |

Some historical review prose predates later consolidation. Use current references
for identity, preserve the reviewed movement meaning, and ask about contradictions
rather than applying superseded historical IDs or undoing this catalogue's newer
decisions. These paths are read-only; copy needed provenance into this repository
so published builds do not depend on a sibling checkout. Record the source commit
and relative file locator when transferring approved metadata; use public pinned
links only for material actually published under its applicable licence. Include
the needed reviewed inputs in this repository rather than requiring public
contributors or CI to access the private project.
Transfer movement definitions/metadata only, not personal goals, schedules,
recorded results or private plugin source code.

Cal-Intervals remains a composite workout. Its current four stations are pull-up,
Mike Tyson push-up, double kettlebell snatch and inverted ring pike, with 30 seconds
work and 20 seconds rest per station. Resolve each to an approved variant. Do not
apply an extra loaded-exercise multiplier to the whole composite.

## Data delivery

Keep human-reviewable source records in JSON, validated against versioned schemas.
**JSON in Git is the confirmed source of truth**, with one shared reviewed dataset.
Generate the site's data and versioned consumer exports from those records. No SQL
database or S3 storage service is required for the initial catalogue; requests are
review inputs, not a second editable copy of its data.
Proposed directories are `data/exercises/`, `data/equipment/`, `data/variants/`,
`data/setups/`, `data/composites/`, `data/sources/` and `data/sports-assumptions/`.
Keep controlled facet/tag vocabularies and muscle-region mappings as reviewed
data alongside these records, with stable references and validation.
Use `schemas/` for schemas, `scripts/` for import/validation/export commands and
`site/` for the Astro frontend. Keep developer documentation in `docs/dev/`,
architecture decisions in `docs/adr/` and active work in `tasks/`.

Generate a deterministic combined export with a schema version, catalogue release
version and source-revision metadata. Publish immutable, versioned data artifacts
that the plugin can pin and bundle. Catalogue releases must not trigger automatic
network requests or metadata updates in consuming applications.

Development snapshots may use `0.x`; the first stable public release is **1.0.0**,
without a leading `v`. Public consumers are not asked to rely on development
snapshots as a stable contract. API/schema major versioning is separate.
Fixes/metadata corrections increment patch, additive
entries/compatible fields increment minor, and breaking export-schema changes
require a new schema major/API prefix as well as an appropriate data release.
Every release remains identifiable even when later curation changes classifications.

Store publication snapshots in Git at `releases/{version}/catalog.json` and
`releases/{version}/manifest.json`. These are intentional release records, not
disposable `dist/` output. A release-cut command only creates a new version; it
refuses an existing version. Every deployment copies all committed snapshots to
their API release paths without parsing/reserialising their bytes. Retain every
published snapshot during ordinary builds, deploys and rollbacks.

CI compares all already-published release files against a trusted published
revision/base inventory, not merely a candidate's own manifest, rejecting changes,
deletions or renames and checking their recorded
checksums. Release history is append-only. Current-release aliases are updated
together with the matching site; old release responses stay byte-identical across
new builds. Tests must include deploying a newer release while retrieving an older
snapshot. Do not rely on fetching mutable latest assets or an ephemeral CI workspace
to reconstruct release history.
Rollback packages combine the selected known-good application code with the full
currently published release inventory; redeploying an old asset package that drops
newer published snapshots is not a valid rollback.
CI checks every assembled static asset against Cloudflare's 25 MiB per-file limit,
including each retained `catalog.json`. Stop release preparation before an asset
exceeds the limit; explicitly design and review sharding or alternate distribution
before it is needed. Never delete or rewrite old releases to make a deployment fit.

Publish shared Sports defaults in a namespaced `sportsAssumptions` block of the
complete export, with its own profile/calculation version, movement/setup references,
default difficulty, weight factor and provenance. Expose the same public block as
`/api/v1/sports-assumptions.json`. It contains no personal ratings, recorded workouts
or private workbook data. Keep these coefficients distinguishable from upstream facts.

Validation covers unique IDs, valid cross-references, supported units/classifications,
nonnegative weight factors, difficulty bounds, translation coverage, source
provenance and duplicate or contradictory mappings. Fail unresolved references
instead of silently dropping entries. Generated exports are reproducible from
reviewed source records; the website and consumers use the same release data.

## Read API

Provide a documented, read-only JSON API under
`https://trnvnt.com/api/v1/`. The public website and API describe
the same validated catalogue release. **Catalogue API reads are public**, without
accounts, API tokens or CAPTCHA. Reconsider access restrictions only if observed
load, cost or abuse makes them necessary; token issuance is not initial work.

| Route | Response |
| --- | --- |
| `GET /api/v1/exercises.json` | Compact exercise index with stable IDs and entry references |
| `GET /api/v1/exercises/{id}.json` | One exercise with its movement variants and reviewed setup references |
| `GET /api/v1/equipment.json` | Equipment catalogue |
| `GET /api/v1/variants.json` | Movement variants |
| `GET /api/v1/setups.json` | Reusable equipment/resistance profiles |
| `GET /api/v1/composites.json` | Composite workout definitions, including Cal-Intervals |
| `GET /api/v1/sports-assumptions.json` | Shared, versioned Sports coefficients, separate from source facts |
| `GET /api/v1/manifest.json` | Data release, schema version, source revisions, checksums and download locations |
| `GET /api/v1/releases/{release}/catalog.json` | Immutable complete export for a specific data release |
| `GET /api/v1/releases/{release}/manifest.json` | Immutable release metadata/checksums |

`v1` identifies the API/schema major version, independently of catalogue data
releases. The current routes move together to a new validated release; immutable
release paths never change contents. Document additive versus breaking changes.
Consumers may fetch an index and entries or cache a complete release offline.
Do not silently enable catalogue network updates in the Sports plugin.

Generate the JSON bodies at build time and serve them as public cached static
files. No authentication gateway or mutable catalogue database is needed. The
site build and API exports read the same repository data.

A single Cloudflare Worker serves the Astro build, generated API assets and
`POST /api/requests` on the same origin. **Prefer assets-first routing**: matching
GET/HEAD JSON files are served directly as Static Assets, without invoking the
Worker or consuming its request quota. Unmatched paths and requests requiring
code fall through to the Worker. It returns JSON 404/405/OPTIONS responses and
handles the proposal POST route; pages may have HTML 404s outside `/api/`.

Step 0 must prove that behaviour in local Wrangler, including unsupported methods
to an existing JSON path and direct browser navigation to a missing API path.
Do not let SPA/404 navigation fallback turn an API miss into HTML. Prefer no
global asset not-found fallback and let the Worker choose JSON versus page 404s;
check the relevant navigation compatibility setting. Use `run_worker_first` only
for narrow routes proved to need it, not `/` or all `/api/*`. If the matrix fails,
resolve the minimal routing exception before proceeding rather than silently
sending every successful read through billed Worker code.

Serve JSON content types, stable machine-readable errors, appropriate cache
validators and browser CORS support. Return 404 for unknown entries/releases and,
where rate limits are applied, 429 with Retry-After. No HTML challenge pages or
CAPTCHA gates in JSON responses.
Generate `_headers` for successful static responses and `_redirects` for the
root 308. Set corresponding headers separately on Worker-generated errors and
OPTIONS responses; `_headers` does not apply to them. Test effective cache headers
for overlapping rules so short current-data caching cannot override release caching.
Read responses allow cross-origin GET/HEAD/OPTIONS without cookies. Same-origin
site forms do not need a separate cross-origin submission flow. Use named cache
policy constants: immutable versioned data has one-year browser caching with
`immutable`; moving indexes/manifests have a short revalidation policy. API errors
and submission responses are not cached as successful catalogue content.
Initial filtering/search is local over the index; no unimplemented query endpoint
or query-string behaviour should be implied by the API documentation.

Public repository data, API responses, published release downloads and information
displayed on the site retain their documented access/licence terms.

## Abuse protection and hosting

### Public reads

Use CDN caching and the host's available traffic/abuse controls for public reads.
Document caching, bulk downloads and offline use to reduce repeat requests.
Monitor aggregate traffic, error rates, bandwidth/cost and cache behaviour. Add
stricter read rate limits or reconsider access policy if real load/abuse warrants
it. Prefer a compatible Cloudflare WAF rule for read protection rather than adding
a Worker invocation to every successful read. Verify the actual plan/rule supports
the required machine-readable response and Retry-After contract before enabling it.
Do not build an API-token service or credential store pre-emptively. Missing paths,
form submissions and other code-handled requests still consume Worker resources.

### Contribution submissions

For on-site entry, correction and feature-request submissions, require a fresh
hCaptcha response verified server-side with a form-encoded POST to
`https://api.hcaptcha.com/siteverify`, including the secret, response and expected
sitekey. Accept the proposal only when verification reports success. Configure
domain allowlisting for the sitekey; do not use the returned hostname as an
authentication check. Keep the secret server-side and use official test keys in
development. Reject missing, invalid, expired or already-used responses; obtain a
fresh response after submission, expiry or an error. hCaptcha enforces single-use
proof validation; mocks must imitate that behaviour. Do not add a separate global
registry of used CAPTCHA tokens in the Worker.
These short-lived CAPTCHA proofs are not reusable API access credentials.
Validate payload shape/size, bound text fields, prevent
duplicate issues on retries, and rate-limit before creating a private triage issue.
Reject invalid proofs and make verifier/delivery failure recoverable without
discarding the user's draft or accepting an unverified submission. No proposal
updates catalogue JSON automatically.

### Idempotency and uncertain delivery

`POST /api/requests` accepts a request kind, optional catalogue entry ID, bounded
proposal text, optional private reply email, hCaptcha response and idempotency key.
Route each key to a Durable Object with strongly consistent persistent state.
Bind it to a hash of the canonical logical submission, including contact details
but excluding the ephemeral CAPTCHA response. A key reused with different content
returns 409; a retry of the same accepted intent returns its saved receipt.

Serialize concurrent attempts, recording states such as received, verified,
delivery-in-progress, delivered and outcome-unknown. Verify hCaptcha before first
acceptance; do not revalidate its already-used proof merely to acknowledge a
previously accepted identical request. New/unverified attempts need a valid proof.
The record stores only data needed for private delivery/recovery; do not log
plaintext email, payload or proof. See the fixed retention policy below.

Add an opaque request marker to private triage issues. Save the returned issue
reference after a confirmed GitHub response. A timeout/crash after sending a
creation request is **outcome unknown**, not permission to send another POST.
Keep the intent recoverable and suspend automatic re-creation. A bounded background
reconciler can list the private repository's normal issue endpoint with `state=all`,
an overlapping `since` window and complete pagination, excluding pull requests.
Match the exact request marker. A positive match repairs the saved issue reference
and marks delivery confirmed; absence is not proof that no issue was created and
must not trigger another creation POST. Do not use the delayed search endpoint
or Workers KV as a uniqueness guarantee. The triage repository is dedicated to
intake issues; a marker match remains required even if another issue appears there.

Register each intent in a small operational queue-index Durable Object before
sending any GitHub creation request. The index contains opaque IDs/timestamps,
not contact data; per-request state remains authoritative. This makes outstanding
intents discoverable even if a process crashes before updating the index's status.
Schedule reconciliation through Durable Object alarms with bounded backoff.

Provide a maintainer-only authenticated admin tool to list pending/unknown states,
retry a read-only reconciliation, attach a positively verified issue reference,
cancel an intent or explicitly requeue it after investigation. Resolution actions
check the current state and are recorded without private payloads. Keep this
interface under `/api/admin/*`, protected by Cloudflare Access with an explicit
maintainer identity allowlist. Verify the authenticated Access identity in the
Worker before every admin operation; do not trust an unverified email header.
Reject requests without valid authorization, including through alternate domains,
workers.dev and preview URLs. Admin authentication does not introduce catalogue
user accounts or API read tokens. Test denied identities and bypass attempts.

Document the admin workflow and daily queue check. Send unresolved-delivery and
approaching-expiry alerts through Cloudflare's email-sending binding to the
maintainer's configured, verified address. Include only an opaque request reference,
the alert reason and an Access-protected admin link, never proposal text or contact
details. Deduplicate alerts, bound retries, and expose failed notification attempts
in the admin queue. A private-repo label may help organization but cannot replace
alerts: an unknown delivery may have no GitHub issue. Verified recipient/sender
configuration and an actual alert-delivery check are launch gates; use mocks locally.

The public pending response is 202 with
an opaque reference and “Request received; delivery confirmation pending.” A
confirmed response may say the request was received for private review; neither
response exposes the private issue URL. No distributed exactly-once claim is made.

### Retention

Durable Object request records, payloads, optional emails and index entries have
a **30-day maximum lifetime from first acceptance**, including undelivered and
outcome-unknown requests. Retries do not extend it. Use alarms for reconciliation
and expiry, alert the maintainer seven days before unresolved data expires, and
purge the record at the deadline. The receipt states its expiry; retry deduplication
is bounded by this retention window. After expiry, the UI explains that a genuinely
new submission needs a fresh proof and request key rather than promising an old
receipt can be recovered indefinitely. Raw CAPTCHA proofs are never persisted.

Store the structured optional reply email only in private operational state,
not in the GitHub issue. Maintainers can retrieve it through the authenticated
tool during that 30-day window. Private triage issues contain proposal text and
the opaque request marker, and follow a separate policy: retain while under review,
then delete 30 days after closure through the maintainer's administrative workflow.
Deleting DO records does not delete GitHub issues. Explain GitHub's separate service/
backup retention in the privacy information; do not promise end-to-end hard deletion
from all provider copies after 30 days. Keep this workflow out of the intake App's
minimal permissions rather than silently granting repository administration.

Keep thresholds, allowed origins, sitekey/domain configuration and body-size
limits in named configuration. Treat edge rate limits as abuse mitigation rather
than an exact global quota unless a strongly coordinated counter is implemented.
Record operational limits and necessary log retention; describe hCaptcha/GitHub
processing in the site's privacy information before enabling those services.

### Planned hosting boundary

Use **one Cloudflare Worker with Static Assets** for the public site, public read
API and private-triage submission handler on `https://trnvnt.com`. Astro still
builds static files; Worker routing supplies the JSON errors, response headers,
same-origin POST and optional rate limits required by the contract. Choose this
before scaffolding; GitHub Pages and a split Pages/Worker origin are not deployment
targets for this plan. Keep read data public and token-free.

Use a SQLite-backed Durable Object namespace for operational submission state,
with its strongly consistent storage APIs. This is not a catalogue SQL database,
does not replace JSON records and does not create per-user catalogues. No Workers
KV dependency is needed for submission deduplication. Use Wrangler configuration
for assets-first routing, `_headers`, `_redirects`, minimal code-required routes,
Durable Object bindings/migrations,
environment secrets and custom-domain deployment. Test the actual routing in
Wrangler locally before launch, including missing assets, API errors and redirects.

Technical references:
[Astro static endpoints](https://docs.astro.build/en/guides/endpoints/),
[hCaptcha integration and server validation](https://docs.hcaptcha.com/),
[Worker assets and routing](https://developers.cloudflare.com/workers/static-assets/binding/),
[Static asset routing](https://developers.cloudflare.com/workers/static-assets/routing/worker-script/),
[Static headers](https://developers.cloudflare.com/workers/static-assets/headers/),
[Static redirects](https://developers.cloudflare.com/workers/static-assets/redirects/),
[Static asset billing](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/),
[Static asset limits](https://developers.cloudflare.com/workers/platform/limits/),
[Durable Object storage](https://developers.cloudflare.com/durable-objects/api/sqlite-storage-api/),
[GitHub App permissions](https://docs.github.com/en/apps/creating-github-apps/about-creating-github-apps/about-creating-github-apps),
[Repository issue listing](https://docs.github.com/en/rest/issues/issues#list-repository-issues),
[Semantic versioning](https://semver.org/),
[Worker rate-limit behaviour](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/).

## Astro website

The primary experience is a searchable catalogue, with documentation alongside it.
Provide English and German names and interface text from the start.

Use `/en/` and `/de/` for localized pages, including contribution, API-documentation
and legal pages. The language-neutral API remains `/api/v1/`. Redirect `/` to
`/en/` without guessing a locale from each request; provide a visible language
switcher, self-canonical URLs and language-alternate links. Set this before layout
implementation so canonical links and entry URLs do not change later.
Serve the root HTTP 308 through `_redirects`, not an HTML-only redirect or a
Worker invocation for every homepage visit. Verify it in the step-0 matrix.

Launch requires reviewed German names/descriptions for the core Sports exercise
set and all shared interface text. Define that set from the current exercise
references and save it as an explicit review manifest; the rest of the full import
may launch with the missing-translation state. Translations of technique meaning
need **the user's approval**, not merely automated completion or agent self-review.
Begin review with representative fixtures, in batches of no more than ten core
entries, and keep a manifest of pending/approved wording and source revisions.
An agent can draft from the existing German dictionary and check consistency;
only user confirmation marks new or changed text approved. Reuse an existing
explicit approval only where its wording and movement meaning are unchanged.
Request the first batch before the full import, continue independent work while
waiting, and invalidate affected approvals when material wording changes. Unapproved
core German is a publication stop, not a reason to block unrelated local work.

When a selected-language name or description is missing, display a concise,
localized missing-translation label in the corresponding place. Keep the entry
available and its ID stable; do not silently substitute English and make it appear
translated. Preserve original-language source text separately for reference and
curation. Translation completeness must not block importing the whole dataset.

Exercise-name language (decided 2026-12-04): German pages show approved German
exercise and variant names by default. A switch, remembered on the device, shows
the English names instead, because German exercise terms are often hard to search
for. Detail pages show the other-language name beneath the title when both exist.
Equipment, muscle and interface text stay German, search matches either name, and
approved German core names remain a launch requirement.

- Browse and search exercises by translated name and aliases.
- Filter by equipment, execution, range, grip, resistance-device/effect, force, level and muscles.
- Open an exercise page showing its shared description and available variants.
- Select a variant to see equipment, technique, muscles, instructions and source.
- Browse equipment and its related variants; expose downloadable versioned JSON.
- Show Cal-Intervals as a composite with links to its stations.
- Generate related-exercise groups using the shared identity and controlled tags.
- Explore exercises by selecting regions on a front/back muscle map.

### Interactive muscle map

Create an original front/back body diagram as SVG with independently selectable
muscle regions. The supplied Strava screenshot is a reference for the interaction
idea, not artwork to copy. Do not extract its silhouettes, shapes, styling or assets.

Start with recognisable regions: chest, shoulders, biceps, triceps, forearms,
upper back, lats, lower back, abs, glutes, quads, hamstrings and calves. Retain
finer source muscle detail underneath without requiring individual muscle-head
regions in the first release.
Map source traps and middle back to the coarse upper-back region while retaining
their distinct text labels. Add neck and inner/outer-thigh regions for neck,
adductors and abductors. Keep all canonical/source muscle labels reachable from
the text selector even when their coarse drawn region is shared. Review these
region mappings in the layout/muscle-map gate; do not silently drop unmatched labels.

On an exercise/variant page, highlight primary and secondary muscles distinctly.
On the browse page, selecting a region filters the catalogue to exercises using
that muscle; allow choosing primary only or primary plus secondary involvement.
Show the selected muscle name and a clear way to clear the filter. Support
keyboard operation and an equivalent text-based muscle selector.

Keep canonical muscle IDs independent of SVG region IDs. Review the mapping
between source muscle terminology, catalogue muscles and displayed body regions.
Highlight both sides when the metadata is bilateral/unspecified; do not imply
that unilateral involvement was measured. Muscles without a suitable drawn region
remain available through the text selector. Missing muscle data must read as
unknown, not as evidence that the region is uninvolved.

Use categorical primary/secondary highlights, not an invented activation percentage,
training-load heatmap or measured recruitment intensity. Both the diagram and
filters read the same resolved variant metadata used in the JSON export.

Keep uncertainty visible without clutter. Unknown level or muscle metadata has a
clear empty state. Exercise photographs are outside the initial release.
Distinguish shared information from variant-specific differences.
Use keyboard-accessible controls and layouts that work on phones and desktops.
Before implementing an open visual choice, present 2–3 rough options for review.

Build the site statically and deploy its output together with the generated API
files through the single Worker boundary. Keep it separate from the existing
Sports website and link between them. The Worker does not render catalogue data
on demand or require accounts for reads.
Production deployment, account changes and domain changes require a separate request.

### Legal pages and submission privacy

Provide Impressum/legal-notice and privacy pages in both languages, reachable from
the footer and request forms. Obtain the operator's confirmed identity, address,
contact and other applicable details before launch; do not invent them or copy
unverified personal details from another project. Assess the applicable information
requirements, including [DDG §5](https://www.gesetze-im-internet.de/ddg/__5.html).
The launch gate must resolve required information; a placeholder is not a finished
legal page. Document hosting, hCaptcha, private GitHub triage, optional email,
operational storage, manual follow-up and actual retention/deletion rules.

## Integration boundary

Do not change the existing Sports plugin, XLSX/ODS files or recorded training as
part of creating this repository. Later integration needs an explicit mapping
from current exact upstream IDs and `local:` IDs to catalogue movement-variant
and setup-profile references.

Preview and audit ambiguous, one-to-many and many-to-one migrations. Preserve
session identity, raw result associations, signed loads, setup and protocols.
The new uniform-update direction supersedes the earlier requirement to keep
all active-plan coefficients fixed. Catalogue updates recalculate derived scores
for completed sessions in non-archived plans while preserving raw recordings.
Archived plans retain their snapshot coefficients and scores. Actual adoption
remains a separately requested integration; this spec task does not modify any
existing workbook, active plan or archive. ODS work remains in the Sports
deployment queue until separately requested.

## Implementation sequence and acceptance

Build a representative end-to-end slice first: model, exports/release retention,
Worker read contract, localized browsing/muscle map and protected private triage.
Then run the full import using the provisional shape and continue curation without
blocking unrelated implementation. Complete full coverage and core German review
before acceptance. Prepare publication last; Sports consumer migration remains a
separate task. Use the implementation plan for actions and verification gates,
rather than maintaining a second detailed sequence here.

The actionable sequence, verification gates and runtime work are maintained in
[Implementation plan](implementation-plan.md).

The initial implementation is ready when a developer can build and validate the
catalogue and site locally; navigate from Muscle-up to distinct ring/bar variants;
trace entries to their sources; inspect all Cal-Intervals stations; and consume
the same versioned JSON offline. Every upstream record is accounted for, no source
exercise photographs are shipped, and selecting a muscle region filters the same
catalogue as the text selector. No existing training data changes to demonstrate it.
API acceptance additionally requires public JSON access without credentials or
CAPTCHA, immutable release responses, browser CORS and correct cache behaviour.
Verify host rate-limit behaviour when configured. Proposal acceptance requires server-validated
CAPTCHA, private contact handling, strongly coordinated retry deduplication and
recoverable outcome-unknown delivery without automatic duplicate issue creation.
