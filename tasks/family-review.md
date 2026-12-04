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
