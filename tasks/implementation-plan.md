# Sports Catalog implementation plan

Status: ready to execute locally. Implementation has not started.
Updated: 2026-12-03. Canonical origin: **https://trnvnt.com**.
Basis: [spec](spec.md), including option C, five variant categories, JSON in Git,
MIT, public cached JSON access and hCaptcha-protected maintainer-reviewed requests.

## Start here

Work in `/home/leonmarq/Code/sports-catalog` and complete the numbered steps in
order. Read [the spec](spec.md), [glossary](../GLOSSARY.md) and
[contribution guide](../CONTRIBUTING.md) first. Use current LTS Node, npm,
TypeScript and Astro; select supported current dependency versions when scaffolding.
Commit coherent working changes on main, without pushing or publishing.

Keep one shared JSON catalogue, reusable movement/setup definitions and the five
categories: Equipment, Execution, Range, Grip and Resistance device/effect. API
reads stay public; hCaptcha protects submissions only. No personal catalogue,
API token service, copied photographs or automatic progression ladder is in scope.

Implementation can start without production credentials or DNS access. Use
local fixtures and mocked external services until the deployment step. Do not
edit the Sports plugin, its workbooks, vaults or archives as part of this build.

### Working structure

- `data/`: reviewed JSON records, translations, provenance and compatibility pairs.
- `schemas/`, `src/`, `scripts/`, `tests/`: shared model, validation, import/export and checks.
- `site/`: Astro browsing site, original muscle map and generated public API files.
- `worker/`: hCaptcha-protected request delivery with server-side secrets.
- `docs/dev/`: developer setup, API contract, curation and deployment instructions.

## 0. Scaffold the local workflow

- [ ] Create the npm/TypeScript workspace, Astro site and request-worker test harness.
  Add focused validation, test and build scripts and a lockfile.
- [ ] Add shared configuration for site origin, API schema version, catalogue release,
  repository URL and submission endpoint. Production origin is `https://trnvnt.com`;
  API base is `/api/v1/`, and the protected proposal endpoint is `POST /requests`.
- [ ] Add `.env.example` with placeholder hCaptcha/GitHub settings, ignore real
  secrets/build output and document the local commands in `docs/dev/`.

Gate: a clean checkout can install and run the local checks. No cloud account,
real secret, public repository creation or production service call is required.

## 1. Define and validate the model

- [ ] Add JSON schemas and typed loaders for exercises, movement variants,
  equipment, reusable setups, compatible pairs, muscles, translations, provenance,
  Sports assumptions and composite workouts.
- [ ] Validate IDs and cross-record references, the five categories, grip values,
  device/effect compatibility, per-side counts, missing/inherited/explicit-zero
  fields and base pull/push balance with optional overrides.
- [ ] Exercise the model with bar/ring muscle-ups, normal/chest-to-bar pull-ups,
  band versus counterweight assistance, paired kettlebells and Cal-Intervals.
- [ ] Record explicit defaults and ownership: base pull/push balance inherited by
  variants, optional overrides, movement execution/range/grip, reusable equipment
  and device/effect profiles, per-session load. Keep named unknown states distinct
  from explicit zero and an inapplicable category.

Gate: representative cases fit without duplicated equipment definitions or
automatic generation of every possible combination. Ask about ambiguous fits.

## 2. Import and curate the complete dataset

- [ ] Pin the upstream revision/checksum and preserve licences/source IDs.
  Import every record without photographs; emit a coverage/unresolved-mapping report.
- [ ] Add the already reviewed local Sports movements and explicit source mappings.
  Retain uncertainty instead of inventing missing muscles, equivalence or difficulty.
- [ ] Resolve English/German text where available; show missing-translation labels
  otherwise. Add controlled tags and muscle-region mappings.
- [ ] Keep ambiguous family/variant/setup assignments unresolved and visible in
  the coverage report. Pause the affected mapping and ask the user about a fit;
  continue independent imports without inventing replacements or losing sources.

Gate: every upstream record is accounted for, references validate, reviewed pairs
are reproducible and no exercise photographs are copied or hotlinked.

## 3. Generate versioned data and API bodies

- [ ] Build deterministic resolved exports, compact indexes, individual entries
  and manifests/checksums from the JSON source.
- [ ] Add the specified v1 route bodies and immutable data-release exports.
  Keep schema version and catalogue release version distinct.
- [ ] Emit indexes, individual exercises, equipment, movement variants, setups,
  composites and a manifest with source revisions/checksums. Generate URLs from
  the shared origin rather than hardcoding a host in individual records.
- [ ] Document response fields, offline consumption, IDs and error contracts.
- [ ] Configure public JSON delivery, browser CORS and cache validators. Use
  available host abuse controls; revisit stricter restrictions only for observed load.

Gate: repeated builds of the same source produce matching data/checksums; one
release is internally consistent and immutable paths cannot be overwritten.

## 4. Build the Astro browsing site

- [ ] Present 2–3 rough layout options before implementing the chosen design.
- [ ] Build search, the five category filters, exercise/variant/setup pages,
  related groups and English/German interface with missing-translation states.
- [ ] Create the original front/back SVG muscle map and equivalent keyboard/text
  selector, using reviewed primary/secondary region mappings.
- [ ] Add public API docs, Suggest an exercise, Suggest a correction
  and Discuss on GitHub. Site forms submit proposals for review, not data changes.
- [ ] Keep unfinished repository/form delivery settings explicit in local previews;
  do not show a successful submission or link to a guessed public repository.

Gate: browsing works at phone/desktop widths and with keyboard controls; filters
and muscle-map selection agree; apps can read the API without credentials or CAPTCHA.

## 5. Implement protected proposal delivery

- [ ] Add a small Cloudflare Worker for proposal submissions, with server-side
  hCaptcha/GitHub secrets and configurable input/rate limits. Keep the catalogue
  API static and public; no credential issuance, access gateway or token registry.
- [ ] Protect all on-site proposals with fresh server-validated hCaptcha responses,
  expected-sitekey verification, domain allowlisting and development test keys,
  input limits and retry deduplication; deliver a pending GitHub issue.
  Direct GitHub submissions retain GitHub's own protections.
- [ ] Define `POST /requests` with a request kind, optional target entry ID,
  bounded proposal text, hCaptcha response and idempotency key. Retain the draft
  on failure. Reconcile uncertain delivery before retrying issue creation; don't
  claim success or blindly create duplicates when GitHub times out.
- [ ] Document provider processing, operational limits and short log retention.

Gate: CAPTCHA is required for on-site submissions only. Directly posting to the
endpoint cannot skip verification or directly modify catalogue records.

## 6. Verify the complete flow

- [ ] Run schema/reference/import/export checks and site/API builds in CI.
- [ ] Test public API reads without credentials, warm-cache access, CORS and
  host rate limits where configured. Test absent, invalid, expired and replayed
  submission CAPTCHA proofs, including concurrent/retried submissions.
- [ ] Test verifier and GitHub delivery failures, retained drafts, duplicate retries
  and maintainer acceptance into a validated JSON change using safe test fixtures.
- [ ] Use deterministic unit/integration checks for validation, mapping and export,
  plus browser checks for the muscle selector, forms and cross-origin API reads.
  Test the public JSON response type and missing-ID behaviour on the chosen host.
- [ ] Check phone/desktop layouts, keyboard operation, translation gaps and muscle
  filter results; verify immutable release and unknown-ID/error responses.

Gate: tests prove the chosen contracts, not only successful page rendering.
No live external issue creation or account changes during local checks.

## 7. Prepare publication and later integration

- [ ] Prepare CI validation and release/site workflows. Keep `https://trnvnt.com`
  canonical, including API URLs, metadata, form origins and production hCaptcha
  domain allowlisting. Keep `sports.trainvent.com` only as the existing Sports
  site cross-link. Configure preview origins separately.
- [ ] Before launch, choose the actual static host/runtime routing, verify browser
  CORS/cache behaviour and set the real public repository URL. GitHub Pages is
  the initial static-host candidate; the submission Worker is a separate runtime.
  Finalise submission limits, provider settings and privacy text using the
  actual configuration rather than assumed provider features.
- [ ] Prepare production hCaptcha and GitHub credentials, a Wrangler configuration,
  routing/origin checks and a rollback procedure. Deploy/publish only when requested.
- [ ] Plan Sports consumer adoption separately: explicit variant/setup mappings,
  current-plan recalculation with unchanged raw results, frozen archived snapshots.
  Leave personal vaults, existing workbooks and queued ODS work untouched here.

Deliverable: one validated shared catalogue, a browsable static site, versioned
public cached JSON access and a CAPTCHA-protected, reviewed contribution workflow.

## Completion and handoff

- [ ] A clean checkout passes the documented validation, test and production builds.
- [ ] The complete upstream import is accounted for, with unresolved decisions
  listed explicitly and no fabricated metadata or imported photographs.
- [ ] The five-category model, inherited defaults, muscle map, per-side counting
  and translation gaps behave as specified in both site and exported JSON.
- [ ] Public API examples work without tokens; contribution checks reject invalid
  hCaptcha responses, preserve failed drafts and do not duplicate delivered requests.
- [ ] Record checks actually run and any remaining launch blockers in this task.
  Move finished task documents to `tasks/archive/` when implementation is complete.

The domain change and this plan do not authorise DNS/account changes, live issue
creation, a push/release, production deployment or Sports data migration. Prepare
and verify those steps locally; perform them only when requested.
