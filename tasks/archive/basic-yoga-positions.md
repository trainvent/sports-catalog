# Basic floor yoga positions

2026-12-06. The user approved this first set: Downward-facing dog, Child's pose,
Cobra, Tabletop and Plank as position nodes for the movement graph. The user subsequently approved the stored-format and API addition. Implemented
in schema 1.3.0; the approved plan and boundaries are retained below.

## First records

| Proposed ID | English label | Position boundary | Definition source |
| --- | --- | --- | --- |
| `downward-dog` | Downward-facing dog | Hands and feet support the body, hips lifted up and back; knees may remain bent. | [Yoga International](https://yogainternational.com/article/view/downward-facing-dog-pose/) |
| `childs-pose` | Child's pose | Kneeling with hips toward heels and torso folded forward; arms may extend forward or rest alongside the body. | [Yoga International](https://yogainternational.com/article/view/childs-pose/) |
| `cobra` | Cobra | Prone backbend with chest lifted and legs on the floor; distinct from Upward-facing dog. | [Yoga International](https://yogainternational.com/article/view/cobra-pose/) |
| `tabletop` | Tabletop | Hands and knees on the floor, shoulders above wrists and knees below hips. | [Tabletop setup in Yoga International's plank tutorial](https://yogainternational.com/article/view/plank-pose/) |
| `high-plank` | Plank | Straight-arm support on hands and toes; specifically a high plank. | [Yoga International's plank tutorial](https://yogainternational.com/article/view/plank-pose/) |

Definitions are original short summaries. Use cited teaching sources as evidence,
not as a blanket yoga classification authority. FIG remains the reference for
gymnastic elements; these poses do not gain FIG element recognition.

## Existing identities checked

- `fedb-plank` describes support on the forearms. Preserve that exercise and its
  variant; do not silently relabel it as a straight-arm plank.
- `fedb-childs-pose` is an existing unreviewed exercise whose instructions end
  with arms alongside the body. Preserve its ID and evidence. The position is a
  shared body arrangement, not a second workout prescription. The map currently
  excludes this exercise, so adding its position does not create two visible
  Child's pose nodes. Any later exercise/position deduplication needs an explicit
  display rule.
- `sketch:downward-dog` is a temporary map node, not a released catalogue ID.
  Replace it with the native `position:downward-dog` endpoint in the map.
- No Mike Tyson → Downward dog technique equivalence is established by this
  batch. Its existing conceptual `moves-toward` link remains a sketch.

## Approved stored format

Add `data/positions/*.json` and `schemas/position.schema.json`, using the existing
lifecycle and source-reference definitions. Required fields: `id`, `status`,
`reviewStatus`, `name`, `description`, `tags`, `sources`. Permit optional
`replacedBy` under the existing lifecycle rules. Require category IDs in `tags`
to resolve through the vocabulary. Add the Yoga category with English wording
only; German wording stays in the user review workflow.

Example record shape (the native records also pin the source revision):

```json
{
  "$schema": "../../schemas/position.schema.json",
  "id": "tabletop",
  "status": "active",
  "reviewStatus": "unreviewed",
  "name": { "en": "Tabletop" },
  "description": {
    "en": "Hands and knees on the floor, with shoulders above wrists and knees below hips."
  },
  "tags": ["yoga"],
  "sources": [{
    "source": "yoga-international-plank",
    "sourceId": "from-tabletop-to-plank",
    "relation": "exact"
  }]
}
```

Register the cited pages in the existing `data/sources/references.json` format,
with content checksum, retrieval date and a revision identifying the retrieved
page. Cite sections in each record. Existing source validation then resolves
position evidence without a second attribution format.

Extend `Catalog` with `positions`; add a `positions` array to the full catalogue
export, `positions.json`, and `positions/<id>.json` read endpoints under API v1.
Advance the additive schema version from 1.2.0 to 1.3.0; retain unreleased data
release 0.4.0. Extend release retention to position IDs. Released snapshots remain
append-only. No exercise or variant IDs are retired by this batch.

## Graph behaviour

- Feed these five native positions into the current map using typed position
  endpoints, distinct from exercise endpoints. Pose nodes have Yoga membership,
  their concise description, and the existing Connect action. They do not gain
  variants, repetition counts or planning coefficients merely by existing.
- Reuse the selected map layout, category filter, search and inspector. No new
  layout decision is needed. The map uses English labels pending German review.
- Keep user-created connections session-only, as they currently are. A connection
  does not assert a progression, prerequisite or complete exercise composition.
- Do not add a generic automatic all-to-all transition graph or prescribe a yoga
  flow. Reusable directed transitions and ordered movement phases require the
  separate movement-relationship proposal to be settled.
- Keep the existing Downward-dog sketch connection when replacing its endpoint;
  no new Mike Tyson phase claims are added.

## Validation

Validate position schemas, category/source references and lifecycle/replacement
links. Verify full/per-position exports, retention checks, and that workout
records and forearm Plank retain their identities. Run the project checks and
restart a running Wrangler development server after building. In Chrome, verify
the five Yoga nodes, search, inspector, session connection creation, reload reset
and mobile layout. German record wording remains pending user approval.

This proposal adds native position records only. The remaining FIG storage,
general relations and ordered movement phases stay in the
[movement-relationship proposal](../proposals/movement-relationships.md).


## Completed verification

Type checking and catalogue validation passed, with 955 exercises, 1,195 variants
and five positions. All 97 Node tests and the Worker suite passed. Released
snapshots remain unchanged. Production build and the routing matrix passed,
including GET/HEAD, cache/CORS and method handling for position endpoints.
Chrome checks passed for all five Yoga nodes, selection, search, session
connection creation and reload reset, both language routes and mobile overflow.
The existing Wrangler development server was restarted after the build.

The five names and descriptions were exported to `tasks/german-review.md` without
German wording or approval. Adding the Yoga vocabulary entry changes the UI
review digest; user review remains pending. Exercise IDs and workout prescriptions
were not changed. The display label is High plank to distinguish straight-arm
support from the existing forearm Plank.

Separate follow-up recommended: Wrangler warns that `env.test` inherits the
production custom-domain route. Add `routes: []` to that environment before
using it for a test deployment. No deployment configuration was changed here.
