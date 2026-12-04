# Agent notes

- `../obsidian-sports-plugin` is private and read-only. Copy only approved
  definitions with provenance, never personal training data.
- German wording on records needs the user's approval in
  `data/translations/review.json`, in batches of at most ten entries. Never
  approve on the user's behalf. Changing `site/src/i18n/de.json` or German
  vocabulary labels invalidates the approved `ui` batch digest. The user may
  approve a whole edited `tasks/german-review.md`; run `german-sheet.ts import`
  only after they say it is done, and re-export after adding records.
- Released snapshots in `releases/` are append-only; never edit them. IDs are never
  removed or reused; retire them with `deprecated` and `replacedBy`.
- Upstream force labels are never converted into a balance. Unknown stays
  `"unknown"` or `null`, never a guessed value.
- No upstream exercise photographs.
- After `npm run build`, restart a running `wrangler dev`. Locally the Worker sees
  `Host`/`Origin` rewritten to `trnvnt.com` (see `docs/dev/setup.md`).
- Deploys, DNS, secrets, live GitHub issues and releases happen only on an
  explicit request.
