# Library consumer contract

`contracts/library-v1.json` owns the vocabulary, ID namespace, missing-value
markers, and localized choices used by the Library exporter. Keep IDs opaque and
stable: display names do not identify configurations. Unknown metadata must remain
unknown; explicit zero and `none` have distinct meanings.

`contracts/library-v1-cases.json` contains public EN/DE rows produced by the real
exporter from the pinned 0.4.0 release, including a variant/setup pair and a default
configuration. Regenerate with `node scripts/export-consumer-fixtures.ts`; verify
without writing with `node scripts/export-consumer-fixtures.ts --check`. The
producer test rebuilds these cases and compares them with the committed file.
Never add private workbooks or personal training records to these fixtures.

Populated export provenance includes `versions.libraryContract` alongside the
template version. Standalone workbooks identify the contract through the
`SportsCatalog.Template` property. A consumer should reject unsupported versions,
retain source release/count/load metadata, and keep worksheet values authoritative.

Breaking field, ID, or missing-value semantics require a new contract version.
Update consumers explicitly before depending on it; never rewrite released
snapshots. Compatible exporter changes still require reviewing/regenerating cases.
The Sports consumer pins the contract and cases with hashes and tests both.
When working on both repositories, run its `npm run sync:catalog-contract`, review
the diff and run its compatibility/build/lint/test checks. Its normal tests detect
sibling-checkout drift when available; isolated CI uses the reviewed pinned copies.
This is an offline contract, not an automatic release or network synchronization.
