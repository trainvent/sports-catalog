# Sports Catalog

A curated, open exercise catalogue that separates exercises, equipment and the
variants people actually perform. Structured data is the product; an Astro
website makes it searchable and browsable.

Planned address: **https://trnvnt.com**.

The catalogue and its website belong in this repository. The Sports Obsidian
plugin and other applications consume versioned, offline-capable exports.
JSON records in Git are the source of truth for one shared catalogue.
Imported exercises and variants are stored alongside our own records and can be
edited directly. Free Exercise DB is retained as historical provenance; its
snapshot does not generate records during builds.

The optional [Sports Plan CLI](docs/dev/sports-plan-cli.md) uses the current online catalogue and processes workbooks locally.

The [resource guide](docs/dev/Resources.md) covers movement demonstrations, calisthenics progressions, training plans, program builders and classification references in German.

The [spec](tasks/spec.md) defines the agreed behaviour and the
[glossary](GLOSSARY.md) defines the shared terms. [Tasks](tasks/README.md) tracks
the current state. The catalogue, website, API and request intake are live at
[trnvnt.com](https://trnvnt.com) ([launch notes](docs/dev/launch.md)).

```sh
npm install
npm run dev      # on-demand preview at http://localhost:4321
npm run check    # typecheck, validate, tests, build, routing
```

The preview loads local catalogue data and serves the JSON downloads without
building the whole site. For contribution forms and Cloudflare routing, set up
[`.dev.vars`](docs/dev/setup.md) and run `npm run dev:worker` on port 8787.

Developer docs: [setup](docs/dev/setup.md), [API contract](docs/dev/api.md),
[operations](docs/dev/operations.md), [launch](docs/dev/launch.md).

## Movement patterns

Each active exercise has one primary pattern, optional secondary patterns and a typical execution mode in [movement-patterns.json](data/movement-patterns.json). Variants inherit the family profile. The exercise detail page and current catalogue export show the full profile. Custom Workout Flow spreadsheets use only the primary pattern. Legacy Force columns retain their original meaning.

These assignments are editorial suggestions. Review complex lifts, jumps, stretches and variants with different execution modes first. For example, a muscle-up starts with a pull and also involves pushing and trunk control. A plank or a passive hang belongs to Core, while a pull-up belongs to Pull. The upstream force, static flags and muscle data remain independent.

## Workbooks

The Export page completes an existing XLSX in the browser: catalogue Library
rows are refreshed and Scoring is rebuilt from Daily and Library. The file stays
on the device. Ambiguous exercises require an exact selection before download.
The same generator is available through the
[completion CLI](docs/dev/workbook-completion.md); no private authoring runtime
is needed. The [training plan page](https://trnvnt.com/en/export/#plan) offers blank XLSX and ODS starters. In LibreOffice, save the filled ODS as XLSX before step one. Both steps process XLSX locally.

## Help build the catalogue

Know an exercise we're missing? Spotted an unclear instruction? We'd love your
help. New movements, equipment and variants, corrections, translations and
improvements to the muscle map are all welcome.

You don't need to write code or prepare JSON. Open an issue describing your idea,
or send a small pull request. A useful contribution can be as simple as a better
name or a clearer description of how a movement is performed.
The website offers a form for new entries and corrections.
Submissions go to private triage; an optional reply email stays private. Accepted
ideas can be published after review without their private contact details.
For bigger ideas—new features, model changes or larger imports—the site links
directly to GitHub Issues so we can discuss them together.

The JSON API is public and cached, with no account, token or CAPTCHA
required for reads. Access restrictions can be revisited if load or abuse warrants it.
On-site contribution forms are protected by hCaptcha and feed maintainer review.

Hosting uses one Cloudflare Worker for the static Astro site, generated
JSON API and request intake, with assets-first delivery for matching static reads.
Data remains JSON in Git, with append-only versioned
release snapshots; Durable Objects hold operational request state only.

See [Contributing](CONTRIBUTING.md) for a short guide. If a detail is uncertain,
say so—we can work it out together.

## License

The shared exercise terminology and translation review workflow, calisthenics progressions, squat family and its progression options, the bodyweight and weighted sissy squat records, movement pattern assignments, catalogue planning-time defaults, exercise naming and the English name toggle, catalogue layout, movement map grid, pattern directions, exercise ordering and category filters, muscle defaults for configurable exercises, configuration controls and consolidation, exercise detail layouts, tempo and hold duration controls, interactive exercise previews, athlete asset packaging and motion selection, push-up animation timing, one-arm adaptation and grip posing, session export lists, the workbook export interface, the website’s About page and source credits, the bilingual support page and GitHub Sponsors links, online CLI, workbook integration shared by the CLI and website, the local preview, parallel builds, the release deployment workflow, tests and documentation including the resource guide were created or revised with AI assistance from OpenAI.

Original project code, documentation and catalogue contributions are available
under the [MIT License](LICENSE). Imported material keeps its original licence
notices and source attribution. We do not import upstream exercise photographs.


### Exercise animations

The exercise tuner loads a shared athlete and a separate movement for each selected setup. A preset can demonstrate a movement while some settings remain open. The preview does not certify training technique or simulate the entered mass. Unsupported combinations retain the muscle map.

To refresh the web assets, build the athletes in the adjacent `sports-animations` checkout, then run `node scripts/import-animations.mjs` here. Run `npx vitest run --project node test/exercise-motion.test.ts` to verify the presets and clip bindings. The adapted armature credits [Chris (A Wayward Waffle)](https://awaywardwaffle.gumroad.com/l/Male_Skeleton) and [Diego Luján García](https://sketchfab.com/3d-models/skeleton-4de7b96a351a4a35b1b6e5415277ff07) under CC BY. The original OpenGym3D reference remains available for combined push-up accessories.
