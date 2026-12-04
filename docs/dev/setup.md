# Local development

Requires Node 24 or newer, which runs the TypeScript scripts directly.

```sh
npm install
npm run dev-vars                 # .dev.vars from Bitwarden; or: cp .dev.vars.example .dev.vars
npm run dev                      # build, then wrangler dev on http://localhost:8787
```

Local secrets live in the Bitwarden item `sports-catalog .dev.vars`, one hidden
field per variable. `npm run dev-vars` writes `.dev.vars` from `.dev.vars.example`
plus those fields; it needs an unlocked vault (`BW_SESSION`). After changing a
secret in `.dev.vars`, run `npm run dev-vars -- store` to save every value that
differs from the example back to the item. Without Bitwarden, copy the example:
it has the hCaptcha test keys and leaves GitHub delivery off.

## Commands

| Command | What it does |
|---|---|
| `npm run validate` | Schema, reference, source-accounting and translation checks on `data/`. |
| `npm run build` | Validate, build the Astro site and JSON API into `dist/`, write `_headers`/`_redirects`, check asset sizes. |
| `npm run typecheck` | Root, Worker and site TypeScript. |
| `npm test` | Node tests (model, exports, site helpers), then Worker tests in workerd. |
| `npm run check:releases` | Released snapshots are unchanged and IDs are retained. Pass `-- --base <ref>` to compare against another commit (default `HEAD`). |
| `npm run check:routing` | Starts wrangler dev and checks the assets-first routing matrix. |
| `npm run check:launch` | Lists launch blockers; exits non-zero while any remain. |
| `node scripts/german-sheet.ts export` | Writes pending German suggestions to `tasks/german-review.md` for the maintainer to edit. `import <date> "<approval>"` records the returned file. |
| `npm run release:cut` | Freezes `DATA_RELEASE` into `releases/<version>/`. |
| `npm run check` | Everything above except the launch check and cutting a release. |

## Layout

- `data/`: source records (JSON in Git is the source of truth). Provisional
  free-exercise-db records are generated at build time, not stored. Reviewed setup
  and name refinements for them are in `data/sources/free-exercise-db/overrides.json`.
- `schemas/`: JSON Schemas, also served for API consumers.
- `lib/model`: load, validate and resolve the catalogue. `lib/export`: API files and releases.
- `site/`: Astro site. Interface text lives in `site/src/i18n/{en,de}.json`.
- `worker/`: the Worker for intake, admin and API fallbacks. Durable Objects hold
  request state only.

## Local quirks

- `npm run build` replaces `dist/`. A running `wrangler dev` then serves 404s
  until it is restarted.
- `wrangler dev` rewrites the `Host` header and an `Origin` matching its own
  address to the route host, keeping the local scheme. The contribute form
  therefore arrives as `http://trnvnt.com`, which `.dev.vars.example` allows, and
  `/api/admin` answers 403 locally, never 404.
- Without GitHub settings, local submissions stay pending ("delivery-failed"), which is expected.
- The hCaptcha test sitekey shows a "for testing only" note in the widget.
