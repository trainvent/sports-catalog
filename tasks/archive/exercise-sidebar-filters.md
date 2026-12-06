# Exercise sidebar choices

2026-12-06. Fix the user's reported Pull-up sidebar: unsupported/internal filter
values remained visible, including unknown execution and force classifications.
The user also explicitly withdrew the towel-assisted Chin-up variation.

## Reproduction and cause

`npx vitest run --project node test/exercise-sidebar.test.ts` initially failed:
Pull-up offered execution `[strict, explosive, unknown]`. The sidebar reused raw
discovery scope from permitted configurations and partial source presets, where
unknown buckets are legitimate factual states. Those buckets were incorrectly
presented as choices and counted as alternatives, making fixed groups look
useful. The client also reused the raw available scope after filter changes.

The Towel entry came from the previously active towel-assisted variant under
Pull-up. Its presence was data membership, not another exercise's leaked filter.
Following the user's new instruction, retire `chin-up-one-arm`, retain its ID
and provenance, flatten older replacement links to the active ordinary Chin-up,
and remove its active preset/options and pending German wording. Do not recast
the towel source as an unassisted one-arm movement.

## Fix

One shared UI projection removes classification states and fixed groups from
exercise filter scopes. Use it for both initial rendering and client updates,
including legacy exercise pages. Keep catalogue-wide discovery and underlying
unknown facts unchanged. Preserve irrelevant saved filters for navigation while
ignoring them on the current exercise. Give Mixed grip an explicit composition
facet so its real choice remains available instead of the generic Described
bucket.

## Verification

Regression coverage checks unknown buckets, fixed groups, dynamic narrowing,
withdrawn Towel membership and carried filter state. `npm run check` passed:
112 Node tests, 24 Worker tests, typechecks, catalogue validation, release checks,
build and routing matrix.

Chrome verified all 17 category exercise sidebars and the legacy Biceps curl
page. The saved Towel/unknown URL retains its query while ignoring those filters
locally. Selecting assisted-machine equipment narrows available choices; clearing
restores alternatives. Mixed grip remains available. English/German routes and
390px mobile layout passed without runtime errors or horizontal overflow.
Wrangler was restarted after the build.
