# Sports Catalog implementation plan

Status: ready for a representative local build; implementation has not started.
Updated: 2026-12-03. Origin: **https://trnvnt.com**.
Contract: [spec](spec.md). Vocabulary: [glossary](../GLOSSARY.md).

## Stop points and settled decisions

- Ask for the layout choice after showing 2–3 rough options; independent data/API
  work can continue while that choice is pending.
- Ask before assigning an unclear exercise fit, merging identities or resolving
  contradictory Sports review cases. Keep affected imports provisional and continue
  independent work. Do not reopen already confirmed movements unnecessarily.
- Stop before publication if core German review, operator/legal details, private
  triage settings, real repository URLs or production credentials are missing.
- DNS/account changes, live issue creation, push/release, production deployment and
  Sports workbook/vault migrations require a separate request.

Hosting is decided: **one Cloudflare Worker with Static Assets**, including the
Astro build, generated API and `POST /api/requests`. Public reads have no tokens;
hCaptcha protects forms. Intake goes to a private GitHub triage repo through a
repository-scoped GitHub App. Reply email is optional/private. Catalogue JSON
stays in Git; Durable Objects hold only operational request state.

Work in `/home/leonmarq/Code/sports-catalog`. Use current supported Node LTS, npm,
TypeScript and Astro. Commit working changes on main; no push or deployment here.
All steps before launch must work with fixtures, mocks and local Wrangler.

## 0. Scaffold and pin the contracts

- [ ] Create the workspace, shared model/validation tools, Astro site, Worker,
  Durable Object test harness, lockfile and local/CI check commands.
- [ ] Configure origin, `/en/` and `/de/`, `/` → `/en/`, `/api/v1/`,
  `/api/requests`, schema/data/profile versions and public/private repository URLs.
- [ ] Add Wrangler assets/routing/DO configuration, placeholder environment settings,
  secret exclusions and developer setup notes. No real credentials required.

Gate: clean install and local checks work; API routing cannot fall back to HTML.
The root redirect is an actual HTTP redirect, not only a static HTML refresh.

## 1. Model a representative set

- [ ] Implement the spec's schemas/reference checks and provisional import shape.
  Include lifecycle/replacedBy, source provenance and known/unknown/inapplicable states.
- [ ] Validate the five categories, compatibility pairs, grip, unit/count basis,
  load convention, level → 2/6/9, difficulty 0–10, factor ≥ 0, inherited balance and
  optional overrides. Add translation-key and core-coverage checks.
- [ ] Seed bar/ring muscle-ups, normal/chest-to-bar pull-ups, band/machine assistance,
  paired kettlebells, static/unilateral examples, unreviewed curls and Cal-Intervals.
- [ ] Read the Sports inputs linked in the spec, preserve their confirmed movement
  definitions, and record a portable core-set manifest. Never modify the sibling repo.

Gate: fixtures cover the actual edge cases without guessed measurements or a
Cartesian explosion; unresolved records validate and remain searchable/exportable.

## 2. Build exports, retained releases and the read API

- [ ] Implement the spec's route bodies, combined JSON with public sportsAssumptions,
  indexes, source/checksum manifests and deterministic resolution.
- [ ] Add SemVer release cutting from 0.1.0, append-only snapshots in `releases/`,
  byte-preserving asset assembly and CI checks against modified/deleted releases.
- [ ] Implement Worker GET/HEAD/OPTIONS handling, JSON errors, CORS/cache policy and
  configured rate-limit responses. Document the contract using the representative set.

Gate: local Wrangler returns JSON 404/405, correct headers and public reads. Two
release fixtures prove that deploying the newer data retains the older bytes.

## 3. Build the localized browsing slice

- [ ] Show rough layouts and obtain the selection. Build search, category filters,
  exercise/variant/setup pages, related groups and public API docs from fixture exports.
- [ ] Implement the original front/back SVG and text muscle selector, including the
  reviewed coarse-region mappings and unmapped-label handling specified in the spec.
- [ ] Add language routing/canonical/alternate links, missing-translation states,
  contribution forms, Discuss on GitHub and Impressum/privacy page shells.

Gate: keyboard/phone/desktop checks pass; map and text filters agree. Unknown
metadata is explicit, and no placeholder legal page is represented as launch-ready.

## 4. Implement private proposal intake

- [ ] Follow the spec's `/api/requests` payload, private contact policy, hCaptcha
  siteverify checks and same-origin validation/input/rate limits.
- [ ] Add per-idempotency-key Durable Objects bound to logical-content hashes,
  saved receipts and delivery state. Mocks enforce hCaptcha single-use behaviour.
- [ ] Use a repo-scoped GitHub App installation credential for private triage.
  Test normal delivery, concurrent retries, different-body key reuse, GitHub timeout
  and crash windows. Persist uncertain outcomes and require reconciliation before
  re-creation; do not use issue search or Workers KV as a uniqueness guarantee.
- [ ] Implement draft recovery, opaque public receipts, manual private reply and
  sanitized public publication instructions. Keep secrets/PII out of public output.

Gate: no submission publishes publicly on CAPTCHA success; invalid proofs cannot
bypass checks. Retries reuse one intent, and uncertain writes are not blindly repeated.

## 5. Import everything and finish core review

- [ ] Pin/download the full upstream snapshot and licence, import all records through
  the now-tested provisional shape, and report coverage/unresolved mappings.
- [ ] Add the reviewed Sports set, classify only supported details and retain source
  force separately from curated numeric balance. No imported photographs.
- [ ] Complete reviewed German names/descriptions for the core manifest and shared UI;
  other records may retain the agreed missing-translation state.
- [ ] Run the same schema/export/site/intake checks against the complete dataset.
  Ask about affected ambiguities without blocking unrelated work.

Gate: every upstream record is accounted for, all references validate and core
German passes review. Full family curation is not required to expose provisional entries.

## 6. Verify and prepare launch

- [ ] Run all CI checks plus browser and Wrangler integration flows: API errors,
  CORS, caching/rate limits, retained-release bytes, provisional/deprecated IDs,
  localized pages, muscle filters and private submission recovery.
- [ ] Verify actual hCaptcha/host/GitHub processing and retention against legal text;
  obtain confirmed operator/Impressum details. Do not infer identity or address.
- [ ] Prepare production App installation/private triage, hCaptcha domain settings,
  domain/asset routing, public repository URLs, release workflow and rollback steps.
  Rollbacks must also retain all published release snapshots.
- [ ] Record checks actually run and outstanding launch blockers. Publish only on
  request. Move completed task docs into `tasks/archive/` after implementation finishes.

Gate: one deployable Worker package, documented setup, reviewed core data and
repeatable builds. Production services remain untouched until explicitly requested.

## Separate follow-up

Sports consumer adoption needs reviewed movement/setup mappings, recalculation of
active plans with raw results preserved, and frozen archived snapshots. Existing
plugin workbooks, personal vaults and queued ODS work are outside this build.
