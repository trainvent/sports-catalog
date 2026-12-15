# First Calisthenics and Streetlifting batch

Status: implemented and verified on 2026-12-06 after approval in chat
(“Apply the first batch”). User clarified
that “street type” means Streetlifting. Implementation is tracked in
[Calisthenics and Streetlifting](../calisthenics-streetlifting.md).

## Record changes

- Keep Chin-up as a separate exercise, High pull under Pull-up, and Mike Tyson
  as its own composite movement in Calisthenics.
- Add the existing Calisthenics tag to Push-up. Add an English Streetlifting tag
  to Pull-up, Chin-up, Dip, Muscle-up and Squat. These tags describe sport
  relevance; they do not certify every variant as competition legal.
- Add a parallel-bars + dip-belt setup for Dip and a rings + dip-belt setup where
  the chosen evidence supports it. Reuse straight-bar + dip-belt for Chin-up and
  bar Muscle-up. Added weight stays a session value, never a new exercise ID.
- Expose dip-belt resistance on Muscle-up's existing configuration controls.
  Start new setup pairings as unreviewed and explicitly retain unknown factual
  metadata. Do not copy reviewed instructions or difficulty into new evidence.
- Make the map read category membership from catalogue tags, show Streetlifting
  alongside Calisthenics, and keep every variant inside its parent exercise.
- Retain all IDs and snapshots. No new German wording or changes to the approved
  German interface/vocabulary labels.

## Additive evidence format

The current source-reference schema hardcodes Free Exercise DB and Sports. Add
an explicit registry for first-party external evidence so Streetlifting facts
can cite the rulebook we actually consulted without pretending they came from
those old imports.

Proposed `data/sources/references.json` entry, using the verified USASL V7
rulebook (updated 2026-02-10):

```json
{
  "id": "usasl-rules-2026",
  "name": "USA Streetlifting rulebook",
  "revision": "V7-2026-02-10",
  "url": "https://usastreetlifting.org/download-rulebook"
}
```

A native record continues using the same source-reference fields:

```json
{
  "source": "usasl-rules-2026",
  "sourceId": "section-4.3",
  "relation": "related",
  "revision": "V7-2026-02-10",
  "path": "4.3",
  "note": "Equipment compatibility evidence; competition legality is not implied."
}
```

The public citation links to that exact rulebook; section 4.3 is its belt and
attachment equipment section. Pin the downloaded bytes by checksum when adding
the registry entry. The [source review](/home/leonmarq/Dokumente/Agenten/sports-catalog/streetlifting-source-review.md) records the federation/version caveats.

Validate the source ID against our registry, render its public citation, and
include the source metadata in the existing exported sources array. Existing
source IDs and reference shapes remain valid. Advance schemaVersion from 1.1.0
to 1.2.0 for the additive support. No upstream import or refresh is reintroduced.

## Deferred decisions

- Competition judging constraints belong in a later rule-profile model, separate
  from the general exercise definition. Federation terminology differs.
- Do not merge extra-motion movements such as Clock push-up or Push-up to side
  plank into the ordinary Push-up definition without a separate identity review.
- Family membership, per-repetition phases and persisted map relations still need
  their own concrete stored-format decision.
- Bench dip remains separate from Dip following the user’s final decision. Its
  weighted setup stays under Bench dip. The original source photos show a plate,
  but the written instructions say dumbbell: retain the plate setup and flag the
  source disagreement, rather than treating the prose as a correction.
