# Workbook data resolution and coverage

`lib/audit/workbook-coverage.ts` resolves a pinned exported catalogue. It does not
fetch current API data or change catalogue records. The generator and audit use
the same exact variant/setup resolver.

`resolveWorkbookPair` requires an active variant, active parent exercise, active
setup and an explicit compatibility pair. It reports deprecated IDs and their
replacement candidates without selecting a successor. Source IDs remain
case-sensitive. Display names are not identity matching rules.

The returned row preserves the exported pair’s resolved metadata and inheritance
origins, localized variant instructions and their origin, the already-resolved
Sports assumptions with per-value provenance, review states and source
references. It does not recompute assumptions with a different fallback rule.
Explicit zero coefficients and empty muscle lists remain known values; null and
`unknown` remain unavailable. Missing translations are separate gaps, allowing
an explicit English fallback without fabricating German text.

`resolveWorkbookConfiguration` runs the existing pure composition resolver.
A permitted configuration with no exact preset returns `unverified` and no
source row. Multiple distinct exact preset pairs return `ambiguous_evidence`;
the caller must resolve them rather than use the first. Only one exact active
pair can supply source facts. Session prescriptions never alter these facts.

The initial standalone Library export carries readable data and provenance, with
no workout or score formulas. Populating Library in an existing workbook must
retain unrelated sheets/formulas and must not imply score compatibility. Missing optional facts can remain unavailable; a
resolved identity does not certify complete metadata or score compatibility.
The broader hidden-database/custom-Library workbook architecture is follow-up
work, separate from this standalone sheet export.

## Reproduce the inventory audit

The approved native Sports mapping is the audit inventory, not personal plans:

```sh
node scripts/audit-workbook.ts \
  --catalog releases/0.4.0/catalog.json \
  --output /home/leonmarq/Dokumente/Agenten/sports-catalog/workbook-exercise-coverage-0.4.0.md
```

This produces Markdown and a companion JSON report preserving each candidate’s
resolved values and provenance. Multiple compatible mapping targets are
ambiguous until an exact setup is supplied; composite dependencies preserve
station occurrences. A flagged mapping remains a review decision even when it
has a target. Reports distinguish identity resolution, review status and
missing metadata instead of claiming coverage from record counts.

Deployed coverage must be checked separately against the public manifest’s
advertised download and its exact bytes. The local release is not proof of what
an external consumer currently receives. Do not deploy as part of an audit.
