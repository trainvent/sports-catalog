# Local development

Requires Node 24 or newer, which runs the TypeScript scripts directly.

```sh
npm install
npm run dev                      # http://localhost:4321
```

Astro renders pages as you open them. Changes to site code and catalogue JSON
refresh the preview. The first JSON request prepares the same API files as the
static build in memory. The preview leaves `dist/` alone and needs no secrets.
Run `npm run validate` to check the data.

For contribution submissions, admin endpoints and Cloudflare routing, start the
full Worker separately.

```sh
npm run dev-vars                 # .dev.vars from Bitwarden; or: cp .dev.vars.example .dev.vars
npm run dev:worker               # build, then wrangler dev on http://localhost:8787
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
| `npm run validate` | Schema, reference, attribution and translation checks on native records in `data/`. |
| `npm run build` | Validate, build the Astro site and JSON API into `dist/`, write `_headers`/`_redirects`, check asset sizes. |
| `npm run typecheck` | Root, Worker and site TypeScript. |
| `npm test` | Node tests (model, exports, site helpers), then Worker tests in workerd. |
| `npm run check:releases` | Released snapshots are unchanged and IDs are retained. Pass `-- --base <ref>` to compare against another commit (default `HEAD`). |
| `npm run check:routing` | Starts wrangler dev and checks the assets-first routing matrix. |
| `npm run check:launch` | Lists launch blockers; exits non-zero while any remain. |
| `node scripts/german-sheet.ts export` | Writes pending German suggestions to `tasks/german-review.md` for the maintainer to edit. `import <date> "<approval>"` records the returned file. |
| `node scripts/export-library.ts --help` | Export a standalone Library XLSX or merge selected catalogue definitions into a new copy of an existing workbook; see [Library export](library-export.md). |
| `npm run release:cut` | Freezes `DATA_RELEASE` into `releases/<version>/`. |
| `npm run check` | Everything above except the launch check and cutting a release. |

## Layout

- `data/`: native catalogue records. Edit exercises and variants directly in
  `data/exercises/` and `data/variants/`, including records with `fedb-` IDs.
  Free Exercise DB snapshots and old import overrides are historical evidence;
  they do not generate or update records. See [catalogue data](catalogue-data.md).
- `schemas/`: JSON Schemas, also served for API consumers.
- `lib/model`: load, validate and resolve the catalogue. `lib/export`: API files and releases.
- `site/`: Astro site. Interface text lives in `site/src/i18n/{en,de}.json`.
- `worker/`: the Worker for intake, admin and API fallbacks. Durable Objects hold
  request state only.

## Local quirks

- `npm run build` replaces `dist/`. A running `wrangler dev` then serves 404s
  until it is restarted.
- The static build uses Astro's experimental parallel prerendering on multicore
  machines. The four-worker cap limits the number of copies of the catalogue in memory.
- `wrangler dev` rewrites the `Host` header and an `Origin` matching its own
  address to the route host, keeping the local scheme. The contribute form
  therefore arrives as `http://trnvnt.com`, which `.dev.vars.example` allows, and
  `/api/admin` answers 403 locally, never 404.
- Without GitHub settings, local submissions stay pending ("delivery-failed"), which is expected.
- The hCaptcha test sitekey shows a "for testing only" note in the widget.
