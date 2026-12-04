# API contract

Base path `/api/v1/`. Static JSON, no authentication, `Access-Control-Allow-Origin: *`.
The site's API page lists the files; this page records the rules behind them.

- **Caching.** Current files: `public, max-age=300, must-revalidate`. Release
  files under `releases/<version>/`: `public, max-age=31536000, immutable`.
  Unknown API paths return a JSON 404 from the Worker, never HTML.
- **Releases.** `releases/<version>/catalog.json` and `manifest.json` are copied
  byte-for-byte from the repository. A published release never changes
  (`check:releases`). `manifest.json` at the base names the current release and
  holds checksums for every current file.
- **Versions.** `schemaVersion` follows semver for the record shapes; `apiVersion`
  is the path version. A breaking change needs `/api/v2/`.
- **IDs.** Never reused or removed. Retired records stay with
  `status: "deprecated"` and `replacedBy`. Provisional imports use the `fedb-`
  prefix; a collision adds a hash suffix.
- **Explicit states.** `"unknown"` means not known yet; `"inapplicable"` means it
  does not apply. An absent field inherits (pair → variant → exercise); `null` or
  `"unknown"` stops inheritance; `[]` means explicitly none.
- **Balance.** 0 to 1 in 0.1 steps on the exercise (0 pull, 1 push, between is
  mixed and appears in all three filters). Upstream force labels stay in
  `sourceForce` and never become a balance.
- **Setup names** are generated from the equipment list, in each language
  where every part has a name.
- **German.** A `de` value appears only after approval in
  `data/translations/review.json`.
- **Sports assumptions.** Planning conventions with provenance per value, not
  measurements. Missing values are `null`, never 0.
