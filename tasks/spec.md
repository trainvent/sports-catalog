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
and mutable catalogue API are outside scope. A small gateway protects catalogue
reads with CAPTCHA-issued API tokens and accepts protected contribution proposals.
A minimal credential/abuse-control registry is operational state, not personal
catalogues or a database containing the catalogue. GitHub hosting, DNS changes, publication and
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

### Five variant categories

Expose exactly **five variant categories**. Their ownership follows option C:

| Category | Examples | Stored on |
| --- | --- | --- |
| Equipment | Straight bar; rings; machine apparatus | Reusable setup profile |
| Execution | Strict; kipping | Movement variant |
| Range | Standard pull-up; chest-to-bar | Movement variant |
| Grip | Underhand; neutral; overhand | Movement variant |
| Resistance device | None; band; weighted vest; dip belt; machine counterweight | Reusable setup profile, including assisting/resisting effect |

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
selection, **not a sixth category**. No device means neither added resistance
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

Common instructions and muscle metadata may live on an exercise when they apply
to all its variants. Variant-specific values take precedence. Export resolved
metadata for simple consumers while retaining its provenance. Define one
consistent rule for absent/inherited fields versus an explicitly empty list;
unknown must not silently become zero, a guessed muscle or a guessed force.

Force classification presents **Pull, Push, Static or Mixed**, independently of
muscle lists and Library group IDs. Store a curated integer **pull/push balance
from 0 to 10 on the base exercise**: 0 is entirely pull, 10 entirely push, and
intermediate values express a rough balance. The proposed Muscle-up base value
is 3, representing the user's approximate 70% pull / 30% push estimate. This is
editorial classification, not measured activation, force, work or time.

Movement variants and their reviewed setup combinations inherit their exercise's
balance by default. A variant or reviewed combination may optionally
store a different balance when a meaningful difference is reviewed; no variant
overrides are required for the initial releases. Do not duplicate the base value
onto every variant or create artificial differences to populate a field. Omission
means inherit, explicit null means unknown, and zero is a valid known pull value.
Exports expose the resolved value and whether it was inherited or overridden.

Derive the spectrum marker and dynamic labels from that one resolved value:
0 is Pull, 10 is Push, and 1–9 are Mixed. A mixed movement appears in both pull
and push filters as well as Mixed browsing. Missing balance has no marker and
remains unclassified; do not silently place it at 5. Retain Static as a separate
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

Use the repository's issue queue for review where practical. The existing GitHub
issue forms remain an alternative route. Fully on-site submission can use a small
server-side/serverless endpoint that creates pending issues, with credentials
kept off the client and basic abuse controls. Choose its hosting during site
implementation; the static site itself does not store submissions or secret tokens.
Catalogue accounts, personalisation and a SQL database are not required for this flow.

All on-site proposal submissions require server-validated Cloudflare Turnstile
CAPTCHA protection, including feature requests when submitted through the site.
Apply the submission checks described under API access and abuse protection.

For larger requests, show a **Discuss on GitHub** link on the contribution page
and beside the site request forms. Route feature proposals, model changes and
larger imports to GitHub Issues for an open discussion before implementation.
Use the actual public repository URL once created; keep it in one shared site
configuration value. Small entry requests and corrections retain the on-site flow.
Requests submitted directly on GitHub use GitHub's own sign-in and abuse controls;
our CAPTCHA cannot be inserted into a GitHub-hosted issue form. No site token is
required to follow the Discuss on GitHub link.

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

Validation covers unique IDs, valid cross-references, supported units/classifications,
nonnegative weight factors, difficulty bounds, translation coverage, source
provenance and duplicate or contradictory mappings. Fail unresolved references
instead of silently dropping entries. Generated exports are reproducible from
reviewed source records; the website and consumers use the same release data.

## Read API

Provide a documented, read-only JSON API under
`https://catalog.sports.trainvent.com/api/v1/`. The public website and API describe
the same validated catalogue release. The service is available without a catalogue
account, but **catalogue API reads require a token issued after CAPTCHA**.
This is the user's selected access policy, replacing the initial unauthenticated
read proposal.

| Route | Response |
| --- | --- |
| `GET /api/v1/exercises.json` | Compact exercise index with stable IDs and entry references |
| `GET /api/v1/exercises/{id}.json` | One exercise with its movement variants and reviewed setup references |
| `GET /api/v1/equipment.json` | Equipment catalogue |
| `GET /api/v1/variants.json` | Movement variants |
| `GET /api/v1/setups.json` | Reusable equipment/resistance profiles |
| `GET /api/v1/composites.json` | Composite workout definitions, including Cal-Intervals |
| `GET /api/v1/manifest.json` | Data release, schema version, source revisions, checksums and download locations |
| `GET /api/v1/releases/{release}/catalog.json` | Immutable complete export for a specific data release |

`v1` identifies the API/schema major version, independently of catalogue data
releases. The current routes move together to a new validated release; immutable
release paths never change contents. Document additive versus breaking changes.
Consumers may fetch an index and entries or cache a complete release offline.
Do not silently enable catalogue network updates in the Sports plugin.

Generate the JSON bodies at build time. The runtime gateway authenticates and
rate-limits access rather than querying a mutable catalogue database. Keep API
files behind that gateway; emitting an identical unprotected API path through
the public static origin would bypass the chosen access policy. The public site
build can read repository data directly without embedding an API credential.

Serve JSON content types, stable machine-readable errors, appropriate cache
validators and browser CORS support, including Authorization-header preflight.
Allow preflight without a bearer token; authenticate the actual catalogue request.
Return 401 for missing/invalid/revoked credentials, 404 for unknown entries/releases,
and 429 with Retry-After for rate limits. No HTML challenge pages in JSON responses.
Initial filtering/search is local over the index; no unimplemented query endpoint
or query-string behaviour should be implied by the API documentation.

The authenticated service manages hosted API access; it does not make an open
MIT catalogue secret. Public repository data, published release downloads and
information displayed on the site retain their documented access/licence terms.

## API access and abuse protection

### Token acquisition

Provide a public **Get API token** page. The visitor completes Cloudflare Turnstile
once; `POST /access/token` verifies that short-lived challenge proof server-side
before issuing a separate reusable, read-only API credential. Applications then
send `Authorization: Bearer ...`; they do not solve CAPTCHA for every read.
An API credential and a Turnstile challenge token are different token types.

Validate the expected hostname and action for issuance. Keep the Turnstile secret
server-side, reject missing/invalid/expired proofs, and handle replay/concurrent
redemption explicitly. Turnstile validation is required on the server; its tokens
expire after five minutes and replay detection is eventually consistent, so
local issuance idempotency must prevent repeated issuance from the same proof.
Use official testing keys in development rather than disabling the checks.

Issue cryptographically random opaque credentials, return the full credential
only at issuance, and retain hashes plus minimal lifecycle/abuse metadata in a
small server-side registry. Do not log full credentials or accept them in URL
query strings. Support maintainer revocation and document configured lifetime,
renewal and recovery behaviour before launch. No account or per-user catalogue
is introduced. Browser-only integrations must not treat a bundled shared token
as secret; document a developer backend/proxy or end-user token acquisition path.

### Reads and submissions

Apply configurable rate limits to token issuance, catalogue reads and proposal
submissions. Check authentication before serving cached catalogue content, so a
warm cache cannot bypass the token requirement. Cached JSON can be shared across
authorised callers without caching credentials or personal response data.

For on-site entry, correction and feature-request submissions, require a fresh
Turnstile proof verified for the proposal action. An API read credential does not
authorise posting requests. Validate payload shape/size, bound text fields, prevent
duplicate issues on retries, and rate-limit before creating a pending GitHub issue.
Reject invalid proofs and make verifier/delivery failure recoverable without
discarding the user's draft or accepting an unverified submission. No proposal
updates catalogue JSON automatically.

Keep thresholds, allowed origins/hostnames, actions, token lifetime and body-size
limits in named configuration. Treat edge rate limits as abuse mitigation rather
than an exact global quota unless a strongly coordinated counter is implemented.
Record operational limits and necessary log retention; describe Turnstile/GitHub
processing in the site's privacy information before enabling those services.

### Planned hosting boundary

Keep the Astro site static; GitHub Pages remains an option for its public pages.
The protected API and form/token endpoints require a runtime: plan a small
Cloudflare Worker with generated asset access and a minimal credential registry.
Ensure protected routes run the Worker before static-asset serving, and protect
or disable alternate origin/preview routes that could skip authentication.
The exact domain routing, registry service and limits are deployment choices to
finalise before launch, without changing JSON-in-Git as the source of truth.

Technical references:
[Astro static endpoints](https://docs.astro.build/en/guides/endpoints/),
[Turnstile server validation](https://developers.cloudflare.com/turnstile/get-started/server-side-validation/),
[Worker asset routing](https://developers.cloudflare.com/workers/static-assets/binding/),
[Worker rate-limit behaviour](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/).

## Astro website

The primary experience is a searchable catalogue, with documentation alongside it.
Provide English and German names and interface text from the start.

When a selected-language name or description is missing, display a concise,
localized missing-translation label in the corresponding place. Keep the entry
available and its ID stable; do not silently substitute English and make it appear
translated. Preserve original-language source text separately for reference and
curation. Translation completeness must not block importing the whole dataset.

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

Build the site statically. GitHub Pages is the intended initial publishing route;
keep it separate from the current Sports website and link between the two.
Host token issuance, protected API reads and on-site proposal submissions through
the runtime boundary above; a static Pages deployment alone cannot enforce them.
Hosting and custom-domain configuration are not part of this specification task.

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

1. Validate the model with a small reviewed set, including bar/ring muscle-up
   variants and all four Cal-Intervals stations. Finalise schemas and ID rules.
2. Implement source validation, explicit upstream mappings and deterministic export.
   Import every pinned upstream record without photographs, account for unresolved
   mappings, and add the reviewed local entries. Include cases for unknown metadata,
   duplicate IDs and invalid references.
3. Add the Astro catalogue using the same export; review rough layouts before
   building the selected design. Include the original interactive muscle diagram,
   generated related groups and five variant categories with reusable setups.
   Verify search, filters,
   translations and accessibility.
4. Document release/hosting steps and consumer pinning. Publish only when requested.
5. Plan Sports integration separately, including a reviewed historical ID migration.

The actionable sequence, verification gates and runtime work are maintained in
[Implementation plan](implementation-plan.md).

The initial implementation is ready when a developer can build and validate the
catalogue and site locally; navigate from Muscle-up to distinct ring/bar variants;
trace entries to their sources; inspect all Cal-Intervals stations; and consume
the same versioned JSON offline. Every upstream record is accounted for, no source
exercise photographs are shipped, and selecting a muscle region filters the same
catalogue as the text selector. No existing training data changes to demonstrate it.
API acceptance additionally requires successful CAPTCHA-to-credential issuance,
authorised JSON access, rejected unauthorised reads, immutable release responses,
browser CORS and rate-limit checks. Proposal acceptance requires server-validated
CAPTCHA and exactly one pending review item for a successful submission/retry.
