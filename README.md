# Sports Catalog

A curated, open exercise catalogue that separates exercises, equipment and the
variants people actually perform. Structured data is the product; an Astro
website makes it searchable and browsable.

Planned address: **https://catalog.sports.trainvent.com**.

The catalogue and its website belong in this repository. The Sports Obsidian
plugin and other applications consume versioned, offline-capable exports.
JSON records in Git are the source of truth for one shared catalogue.

Start with the [implementation spec](tasks/spec.md) and [glossary](GLOSSARY.md).
The [implementation plan](tasks/implementation-plan.md) sets out the build sequence
and verification gates.
This repository currently contains the specification only; implementation,
upstream import, hosting and consumer migrations have not started.

## Help build the catalogue

Know an exercise we're missing? Spotted an unclear instruction? We'd love your
help. New movements, equipment and variants, corrections, translations and
improvements to the muscle map are all welcome.

You don't need to write code or prepare JSON. Open an issue describing your idea,
or send a small pull request. A useful contribution can be as simple as a better
name or a clearer description of how a movement is performed.
The planned website will also offer forms for new entries and corrections;
suggestions are reviewed before they are added to the shared catalogue.
For bigger ideas—new features, model changes or larger imports—the site will link
directly to GitHub Issues so we can discuss them together.

The planned JSON API is public and cached, with no account, token or CAPTCHA
required for reads. Access restrictions can be revisited if load or abuse warrants it.
On-site contribution forms are protected by hCaptcha and feed maintainer review.

See [Contributing](CONTRIBUTING.md) for a short guide. If a detail is uncertain,
say so—we can work it out together.

## License

Original project code, documentation and catalogue contributions are available
under the [MIT License](LICENSE). Imported material keeps its original licence
notices and source attribution. We do not import upstream exercise photographs.
