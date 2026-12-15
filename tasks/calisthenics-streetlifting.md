# Calisthenics and Streetlifting

2026-12-06. Today's user goal is clean exercise/variant separation for
Calisthenics and Streetlifting. “Street type” was explicitly clarified as
Streetlifting, rather than street-workout skill coverage.

The user approved the [first batch](archive/streetlifting-first-batch.md),
including native category membership, belt-loaded setups and additive registered
rulebook evidence in schema 1.2.0.

## Configuration rollout

All 17 remaining active category exercises now have Push-up-style configuration
definitions, including underhand and mixed grips within Pull-up. See the
[completed rollout](archive/calisthenics-configurations.md) for the approved setup
corrections, preserved partial evidence and verification.

## Scope and invariants

- Chin-up is now an underhand Pull-up variation, alongside neutral and mixed
  grips. The old exercise ID redirects to Pull-up. High pulls remain Pull-up variants.
- Mike Tyson remains a separate composite Calisthenics movement. Its connection
  to a downward-dog position does not make it Yoga.
- Bench dip remains separate from parallel-bar Dip: the support arrangement and
  movement pattern define the boundary. Weighted bench dip is a setup under Bench
  dip. This supersedes the briefly selected merge into Dip.
- Hand spacing, added resistance and other settings do not become exercise dots.
- Category membership can overlap; sport context never certifies all variants
  as competition legal.
- Keep IDs, snapshots, source evidence and unknown facts intact. No new German
  wording is approved automatically.

## First batch

- Push-up has a native Calisthenics tag. Pull-up, Chin-up, Dip and Muscle-up
  also have Streetlifting; Squat has Streetlifting membership.
- Belt-loaded Chin-up, parallel-bar Dip, and strict bar/ring Muscle-up use setup
  pairings on existing variants. Back squat includes the existing rack setup.
  New pairings remain unreviewed with explicit unknown level, balance and muscles.
- Muscle-up's resistance control includes a dip belt and two weighted presets.
- The map derives category membership from catalogue tags and keeps variants
  inside their exercise. It has no separate weighted-exercise nodes.
- Bench dip stays separate from Dip and appears as its own Calisthenics dot,
  with a related-movement connection. The weighted import retires to Bench dip;
  its loaded setup retains its own source level and unresolved source note.
- The combined close/wide Push-up import is retired to the existing close and
  wide variants; its original record remains, and its name finds Push-up.
- Registered evidence cites USASL V7, updated 2026-02-10, with document checksum
  and section references. Federation rules are not universal movement rules.

The [source review](/home/leonmarq/Dokumente/Agenten/sports-catalog/streetlifting-source-review.md)
records first-party evidence and version caveats. The German review sheet has
been re-exported. Adding the new vocabulary ID invalidates the UI digest even
though no existing German wording changed; user review remains pending.

## Next identity review

Do not silently apply the earlier broad merge proposal. Still to settle:

- Jump squat, Clock push-up and Push-up to side plank: distinct movements with
  extra motion, with family/phase connections rather than width-like variants.
- Kipping versus strict muscle-up: confirm the boundary consistently before
  changing the existing execution choices.
- Persisted family/phase/map relations need a separate stored-format decision.
  The [movement-relationship proposal](proposals/movement-relationships.md) needs revision
  around the accepted [FIG classification reference](../docs/adr/0004-fig-gymnastic-classification.md);
  the custom push-up family is withdrawn. Native positions are implemented;
  persisted phases and general relations remain proposed.

The weighted bench-dip source is internally inconsistent: its original photos
show a plate on the lap; its written instructions say dumbbell. Retain the plate
setup and the original evidence; do not silently substitute a dumbbell. The
source photos were viewed on request, and are not imported into the catalogue.
This setup is not used by the Streetlifting Dip definition.

## Verification

`npm run check` passed: schema validation, type checking, 92 Node tests, 24
Worker tests, released snapshot integrity, production build and routing matrix.
Chrome checks covered overlapping map categories, the five Streetlifting
identities, belt-selected Muscle-up evidence, public rulebook citations, retired
width-only name search and mobile overflow. Bench dip remains a separate map
node and retains its loaded setup rather than becoming a second weighted node.

## Coverage audit awaiting later classification

Native tags currently include the agreed upper-body identities, Pistol squat,
Bear crawl and Bench dip. The remaining source-backed bodyweight records have
not all been classified as Calisthenics. A body-only upstream equipment label
cannot decide category membership: it appears on stretches, jumps, core work,
and records whose instructions actually require apparatus.

Examples to review after the current boundary questions:

- Plank, Side bridge, Hanging pike and Body-up are active standalone source
  records without Calisthenics tags. Side bridge has no source instructions, so
  do not infer a defined side-plank movement or use it as a verified phase target.
- Gorilla Chin/Crunch combines pulling and knee motion; it is not merely another
  grip label. Its instructions require a bar although its setup says body-only.
- Bodyweight mid row describes a tucked hanging body row; do not merge it into
  ordinary Inverted row solely from its name.
- Gironda sternum chins, Side-to-side chins and Rocky pull-ups need boundary
  review from their actual sequence and endpoints, rather than the word “chin”.
  The Side-to-side source explicitly describes an overhand grip.
- Bodyweight triceps extension currently sits under Lying triceps extension,
  although the source describes leaning on a rack bar. This conflicts with a
  literal lying-only identity and needs explicit review before moving it.
- Leg raise currently groups lying and hanging variants. Confirm the support
  boundary before extending that group’s Calisthenics membership.

No edits were made to these records during the audit. Retained source setup
mismatches are evidence gaps, not permission to invent missing equipment facts.
