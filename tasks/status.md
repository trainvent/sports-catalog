# Status (2026-12-03)

## Built

- Catalogue model, schemas and validation: 886 exercises, 903 variants, 31
  setups, 20 equipment, 1 composite. All 876 free-exercise-db records are
  accounted for (868 provisional, `fedb-` IDs).
- Sports core set: every reference in the Sports template is mapped
  (`data/sources/sports/mapping.json`); partial wall HSPU is flagged, not modelled.
- JSON API, release snapshots and the append-only release check.
- Website (layout B, sidebar filters) in English and German: search, filters,
  an original front/back muscle map with a matching text list, exercise,
  variant, setup, equipment and composite pages, related exercises, API page,
  contribute form, and imprint/privacy shells.
- Worker: private request intake with recoverable delivery, the admin queue and
  JSON/HTML 404s.

## Decisions applied (user, 2026-12-03)

- Layout B. Pull/push balance from 0 to 1 in 0.1 steps (values in the exercise records).
- Pullups = ordinary pull-up (standard range); chest-to-bar is the harder range.
- Bar muscle-up: strict, overhand. Sports entries grouped where the movement is obvious.
- German batches 1 and 2 (all nineteen core names) approved.
- German pages show German exercise names by default, with a switch to English names (2026-12-04).

## Imported equipment (2026-12-04)

All imported exercises have specific equipment except two (Atlas Stone
Trainer, Power Stairs), via `data/sources/free-exercise-db/overrides.json`.
New equipment German names await review in `tasks/german-review.md`.

## Checks run

`npm run check` passes: typecheck (root, Worker, site), validate, 28 Node and 24
Worker tests, release check, build (3,695 pages), routing matrix. Checked in
Chrome via local `wrangler dev`: desktop and phone, keyboard order, filters,
URL state, draft recovery, and a full submission with hCaptcha test keys
(pending receipt, since GitHub is not configured locally).

## Open

- German review: done 2026-12-04 (core names, equipment, variants, terms, interface; see `archive/german-review-2026-12-04.md`).
- Launch blockers from `npm run check:launch`: the three secrets
  (set on deploy) and release `0.1.0` not cut. See `docs/dev/launch.md`.
- `trnvnt.com` is active on Cloudflare (2026-12-04) with Email Routing on;
  `it@trainvent.com` is a verified alert destination.
- GitHub: `trainvent/sports-catalog` (private until launch, not pushed) and the
  private `trainvent/sports-catalog-triage` exist. The GitHub App "Sports Catalog"
  (ID 6058711) is installed on the triage repository only; its PKCS#8 key is in
  `~/.config/trainvent/sports-catalog/github-app.pem`, to be set as a secret on deploy.
- Cloudflare Access (team `holy-king-b301`) protects `trnvnt.com/api/admin` and
  `/api/admin/*` for the Maintainers policy (one-time PIN by email).
- Not done without a separate request: release cut, push, deploy, DNS, live
  issues, Sports workbook/vault migration.
