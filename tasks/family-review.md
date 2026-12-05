# Merge imported duplicates into exercise families

Imported records that repeat a curated exercise are retired into it
(`data/sources/free-exercise-db/retired.json`). Their old IDs stay and point to
the replacement. Decided 2026-12-04: retire the clear duplicates, draft new
variants for the rest, and then go through the imports family by family.

## Done: clear duplicates (approved 2026-12-04)

| Import | Now |
|---|---|
| Band Assisted Pull-Up | Pull-up, straight bar with band assistance |
| Weighted Pull Ups | Pull-up, straight bar with dip belt |
| Parallel Bar Dip | Parallel-bar dip (upright torso) |
| Kettlebell Pistol Squat | Pistol squat with counterweight |

## To review: drafted variants and setups

These are live but marked "not yet checked" until approved. Check the name,
grip, level and muscles; instructions are the source's.

| Import | Draft | Grip | Level | Muscles (primary; secondary) |
|---|---|---|---|---|
| Chin-Up | new exercise **Chin-up** → variant **Chin-up** (`chin-up`) ² | underhand | beginner | lats; biceps, forearms, middle back |
| V-Bar Pullup | Pull-up → **Neutral-grip pull-up** (`pull-up-neutral`) | neutral | beginner | lats; biceps, middle back, shoulders |
| Mixed Grip Chin | Pull-up → **Mixed-grip pull-up** (`pull-up-mixed-grip`) | one over, one under | expert | lats; biceps, middle back ¹ |
| Wide-Grip Rear Pull-Up | Pull-up → **Behind-the-neck pull-up** (`pull-up-behind-neck`) | overhand | intermediate | lats; biceps, middle back, shoulders |
| One Arm Chin-Up | Chin-up → **One-arm chin-up** (`chin-up-one-arm`), counted per side | underhand | expert | lats; biceps, middle back, forearms ¹ |
| Dips - Chest Version | Dip → **Parallel-bar dip (forward lean)** (`dip-forward-lean`) | – | intermediate | chest; shoulders, triceps |
| Ring Dips | Parallel-bar dip (upright torso) + setup **gymnastic rings** | | | |
| Inverted Row with Straps | Inverted row + setup **suspension trainer** | | | |
| Smith Machine Pistol Squat | Pistol squat + setup **Smith machine** | | | |

¹ The source lists middle back as primary; aligned with the pull-up instead.

² Chin-up is its own exercise (user decision 2026-12-04), not a pull-up variant.
Its pull/push balance is left unknown until reviewed; the pull-up has 0 (pure
pull). Please also confirm that the neutral-grip, mixed-grip and behind-the-neck
versions belong to the pull-up rather than the chin-up.

On approval: set `reviewStatus: reviewed` on these variants and setup pairs,
drop "awaiting review" from their source notes, and add German names to the
next German review export.

## Next: families among the imports

One family at a time, each as a table of what merges into what, approved before
any change: squat, deadlift, bench press, curl, row, shoulder press, …

## Confirmed decisions applied (2026-12-05)

The user confirmed the answer recorded in `agent-handoff.md` in chat before
these stored records and translations were changed.

- Hip thrust stays a glute bridge variant; split jump stays a split squat variant.
- Straight-arm pulldown and reverse crunch stay separate exercises.
- One-arm movements belong under the corresponding exercise as variants,
  including one-arm push-ups and kettlebell snatches.
- **Kettlebell snatch** now contains double, one-arm and one-arm split variants.
- **Hamstring curl** now contains lying, seated, standing, sliding and ball variants.
- Old exercise IDs are retained as deprecated records with successors. Existing
  variant IDs, setups and workout references remain intact.
- Family placement approval does not approve every imported muscle, instruction
  or setup detail; new variants remain unreviewed.
- The 191 interface strings and 72 vocabulary terms were approved and imported.
  The approved sheet is archived in `archive/german-review-2026-12-05.md`.
  New parent descriptions are in `german-review.md` for a fresh review.

## Built while the user was away (2026-12-04, not approved)

The user asked me to go on alone. Each file lists the decisions I made under
"Decisions to check"; everything is "not yet checked" and can be changed or
undone, because none of these IDs is released.

| Family | File | Open questions |
|---|---|---|
| Raises and flyes | [raise.md](families/raise.md) | reverse fly as one exercise, incline shoulder raise on its own |
| Push-ups, lunges, shrugs, pulldowns, pullovers | [push-up-lunge-shrug-pulldown.md](families/push-up-lunge-shrug-pulldown.md) | straight-arm pulldown placement confirmed; remaining details await review |
| Olympic lifts, kettlebell clean and jerk | [olympic-lifts.md](families/olympic-lifts.md) | snatch grouping applied; remaining lift details await review |
| Core | [core.md](families/core.md) | reverse crunch placement confirmed; remaining details await review |
| Leg machines, bridges, back extensions | [legs-and-hips.md](families/legs-and-hips.md) | bridge placement and hamstring curl grouping applied; remaining details await review |
| Wrist curls and jumps | [wrist-and-jumps.md](families/wrist-and-jumps.md) | split jump placement confirmed; remaining details await review |

Left for later: stretches and foam rolling (about 65 records, mostly one per
muscle), strongman (see [strongman-mode.md](strongman-mode.md)) and single
records with nothing to merge.

German names for new variants come after detail review. The German sheet only
lists checked records; interface and vocabulary approval is now recorded.
