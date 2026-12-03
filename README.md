# Sports Catalog

A curated, open exercise catalogue that separates exercises, equipment and the
variants people actually perform. Structured data is the product; an Astro
website makes it searchable and browsable.

Planned address: **https://trnvnt.com**.

The catalogue and its website belong in this repository. The Sports Obsidian
plugin and other applications consume versioned, offline-capable exports.
JSON records in Git are the source of truth for one shared catalogue.

Start with the [implementation plan](tasks/implementation-plan.md), which is ready
to execute locally. The [spec](tasks/spec.md) defines the agreed behaviour and the
[glossary](GLOSSARY.md) defines the shared terms. [Tasks](tasks/README.md) tracks
the entry point and scope.
This repository currently contains the specification only; implementation,
upstream import, hosting and consumer migrations have not started.

## Help build the catalogue

Know an exercise we're missing? Spotted an unclear instruction? We'd love your
help. New movements, equipment and variants, corrections, translations and
improvements to the muscle map are all welcome.

You don't need to write code or prepare JSON. Open an issue describing your idea,
or send a small pull request. A useful contribution can be as simple as a better
name or a clearer description of how a movement is performed.
The planned website will also offer forms for new entries and corrections.
Submissions go to private triage; an optional reply email stays private. Accepted
ideas can be published after review without their private contact details.
For bigger ideas—new features, model changes or larger imports—the site will link
directly to GitHub Issues so we can discuss them together.

The planned JSON API is public and cached, with no account, token or CAPTCHA
required for reads. Access restrictions can be revisited if load or abuse warrants it.
On-site contribution forms are protected by hCaptcha and feed maintainer review.

Planned hosting uses one Cloudflare Worker for the static Astro site, generated
JSON API and request intake, with assets-first delivery for matching static reads.
Data remains JSON in Git, with append-only versioned
release snapshots; Durable Objects hold operational request state only.

See [Contributing](CONTRIBUTING.md) for a short guide. If a detail is uncertain,
say so—we can work it out together.

## License

Original project code, documentation and catalogue contributions are available
under the [MIT License](LICENSE). Imported material keeps its original licence
notices and source attribution. We do not import upstream exercise photographs.
