# Native movement relationships

Status: requires revision after the FIG reference decision; no stored-format
changes applied. The custom family entity is withdrawn. Classification storage
and map integration must follow the
[FIG decision](../../docs/adr/0004-fig-gymnastic-classification.md) and still need
a concrete proposal.

The first five native Yoga positions and their API endpoints are implemented in
schema 1.3.0; see the [completed batch](../archive/basic-yoga-positions.md).
Classification, phase and general relation changes below remain proposed.

## Purpose

Keep exercise identity, FIG classification and sport/category membership
separate. Represent Mike Tyson's movement phases without
turning Downward dog into an invented exercise or making Mike Tyson Yoga.
The map should derive its initial connections from native catalogue data rather
than an in-code demonstration fixture.

## Proposed additive schema 1.4.0

Keep API v1 and data release 0.4.0 (unreleased). Existing records and IDs remain.

- Reference the existing `data/positions/*.json` records for position phases.
  A position is not automatically a countable exercise.
- Add optional ordered `phases` to an exercise. Each phase has a stable local
  `id`, localized `name`, `reviewStatus`, `sources`, and a typed reference:
  `{ "kind": "exercise" | "position", "id": "..." }`. Its relation is
  `part-of-movement` for an exercise reference or `moves-toward` for a position.
  Neither relation claims a complete repetition or a fully attained pose.
  Array order describes the movement sketch; it specifies no timing or counts.
- Add `data/relations/*.json` for non-phase connections: `id`, `status`,
  `reviewStatus`, optional `replacedBy`, `kind: "related"`, two typed endpoints
  (`from`, `to`) and `sources`. Related is symmetric; endpoint order carries no
  easier/harder, prerequisite, technique-equivalence or category meaning.

`related` is deliberately the only general edge type in this draft. FIG
classification and phases have their own meanings, separate from generic edges.

## First records

- Reuse the native `downward-dog` position, already displayed as a Yoga node.
- Mike Tyson phases, both initially unreviewed: a Push-up movement phase, then
  a rocking phase that moves toward the downward-dog position. The user supplied
  this conceptual sequence; exact endpoints and timing remain unspecified.
  Existing descriptions, translations, identity, balance and workout references
  remain unchanged. No phase inherits a planning coefficient from its target.
- Retain the current illustrative related-movement links as unreviewed native
  records: Chin-up/Pull-up, Scapular pull-up/Pull-up, Muscle-up transition/Muscle-up,
  Pike push-up/Handstand push-up, Wall handstand/Handstand push-up,
  Handstand walk/Wall handstand, Inverted row/Pull-up, Pike push-up/Push-up,
  Bench dip/Dip. These are associations, never a progression chain.
- Native local definitions may have empty external `sources`; do not invent a
  citation. Retain the distinction between the user's accepted structure and
  independently verified movement facts.

## Dependent changes in the same batch

- Add schemas, loader/types, cross-reference validation and public export arrays
  for relations. Existing position exports remain. Export exercise phases unchanged.
- Reject dangling endpoints, active links to retired records, self-links,
  duplicate symmetric pairs, duplicate phase IDs,
  invalid category/source IDs and incompatible phase-reference kinds.
- Add corresponding read endpoints and include their IDs in future release
  retention checks. Never change existing released snapshots.
- Make the map read positions, phases and related links from the catalogue.
  Exercise and position dots stay distinct. Category filters continue to
  read only the dot's own tags; no category propagates across any link.
- English labels fall back on German routes until approved. Include new names
  and descriptions in the German review workflow, without approving a batch.
- Map connection clicks remain session sketches in this batch. Persisted public
  connections are maintained as native catalogue records; a public write API,
  account flow or browser-specific saved graph is outside this proposal.
- Test validation failures, ordered phase export, category independence,
  released-ID retention and map derivation; run the full project checks and
  verify the rendered map in Chrome.

## Remaining separate decisions

Movement identity choices (Jump squat, Clock push-up, Push-up to side plank,
kipping/jumping Muscle-up) are reviewed separately. This proposal cannot be used
to silently merge or split them.
