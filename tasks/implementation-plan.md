# Sports Catalog implementation plan

Status: ready for implementation; no implementation or deployment in this task.
Basis: [spec](spec.md), including option C, five variant categories, JSON in Git,
MIT, public cached JSON access and CAPTCHA-protected maintainer-reviewed requests.

## 1. Define and validate the model

- [ ] Add JSON schemas and typed loaders for exercises, movement variants,
  equipment, reusable setups, compatible pairs, muscles, translations, provenance,
  Sports assumptions and composite workouts.
- [ ] Validate IDs and cross-record references, the five categories, grip values,
  device/effect compatibility, per-side counts, missing/inherited/explicit-zero
  fields and base pull/push balance with optional overrides.
- [ ] Exercise the model with bar/ring muscle-ups, normal/chest-to-bar pull-ups,
  band versus counterweight assistance, paired kettlebells and Cal-Intervals.

Gate: representative cases fit without duplicated equipment definitions or
automatic generation of every possible combination. Ask about ambiguous fits.

## 2. Import and curate the complete dataset

- [ ] Pin the upstream revision/checksum and preserve licences/source IDs.
  Import every record without photographs; emit a coverage/unresolved-mapping report.
- [ ] Add the already reviewed local Sports movements and explicit source mappings.
  Retain uncertainty instead of inventing missing muscles, equivalence or difficulty.
- [ ] Resolve English/German text where available; show missing-translation labels
  otherwise. Add controlled tags and muscle-region mappings.

Gate: every upstream record is accounted for, references validate, reviewed pairs
are reproducible and no exercise photographs are copied or hotlinked.

## 3. Generate versioned data and API bodies

- [ ] Build deterministic resolved exports, compact indexes, individual entries
  and manifests/checksums from the JSON source.
- [ ] Add the specified v1 route bodies and immutable data-release exports.
  Keep schema version and catalogue release version distinct.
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

Gate: browsing works at phone/desktop widths and with keyboard controls; filters
and muscle-map selection agree; apps can read the API without credentials or CAPTCHA.

## 5. Implement protected proposal delivery

- [ ] Add a small Cloudflare Worker for proposal submissions, with server-side
  hCaptcha/GitHub secrets and configurable input/rate limits. Keep the catalogue
  API static and public; no credential issuance, access gateway or token registry.
- [ ] Protect all on-site proposals with fresh server-validated hCaptcha responses,
  expected-sitekey verification, domain allowlisting and development test keys,
  input limits and retry deduplication; deliver exactly one pending GitHub issue.
  Direct GitHub submissions retain GitHub's own protections.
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
- [ ] Check phone/desktop layouts, keyboard operation, translation gaps and muscle
  filter results; verify immutable release and unknown-ID/error responses.

Gate: tests prove the chosen contracts, not only successful page rendering.
No live external issue creation or account changes during local checks.

## 7. Prepare publication and later integration

- [ ] Finalise domain routing, public cache policy, submission limits and the
  public repository URL. Prepare CI release/site workflows and deployment docs.
- [ ] Prepare production hCaptcha and GitHub credentials, a Wrangler configuration,
  routing/origin checks and a rollback procedure. Deploy/publish only when requested.
- [ ] Plan Sports consumer adoption separately: explicit variant/setup mappings,
  current-plan recalculation with unchanged raw results, frozen archived snapshots.
  Leave personal vaults, existing workbooks and queued ODS work untouched here.

Deliverable: one validated shared catalogue, a browsable static site, versioned
public cached JSON access and a CAPTCHA-protected, reviewed contribution workflow.
