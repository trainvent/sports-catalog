# Family proposal: Olympic lifts and kettlebell cleans and jerks

Imported barbell cleans, snatches and jerks, and kettlebell cleans and jerks. The start position (floor, hang, blocks), the catch (full squat, power, split) and the pulls and balances are variants of the lift they train.

**Built 2026-12-04 without approval** (the user was away and asked me to go on
alone). Everything new is "not yet checked" until reviewed. Decisions to check:

- Pulls, shrugs and balances are variants of their lift (clean pull → clean, snatch balance → snatch), as the Romanian deadlift is a deadlift variant.
- **Clean and jerk** is its own exercise, because it is the competition lift.
- The jerk exercise's main variant is the split jerk, the most common style.
- Kettlebell cleans and jerks are their own exercises (**Kettlebell clean**, **Kettlebell jerk**): the bell is swung, not pulled, so the technique differs from the barbell lift.
- The dumbbell clean is a clean setup.
- Confirmed 2026-12-05: **Kettlebell snatch** is the parent of the double, one-arm and one-arm split variants. The old exercise ID is deprecated and points to `kettlebell-snatch`; the reviewed double variant keeps its ID and wording. New variant details still await review.

## Clean → variants

| Variant | What defines it | Imports merged in |
|---|---|---|
| **Clean** | From the floor, caught in a full squat | Clean · Dumbbell Clean |
| **Power clean** | Caught above parallel | Power Clean |
| **Hang clean** | Started from the thighs | Hang Clean |
| **Hang clean below the knees** | Started with the bar just below the knees | Hang Clean - Below the Knees |
| **Hang power clean** | Started from the thighs, caught above parallel | Smith Machine Hang Power Clean |
| **Clean from blocks** | Started from blocks | Clean from Blocks |
| **Power clean from blocks** | Started from blocks, caught above parallel | Power Clean from Blocks |
| **Split clean** | Caught in a split stance | Split Clean |
| **Clean pull** | The pull only, without the catch | Clean Pull |
| **Clean shrug** | A shrug from the top of the pull | Clean Shrug |

## Snatch → variants

| Variant | What defines it | Imports merged in |
|---|---|---|
| **Snatch** | From the floor, caught in a full squat | Snatch |
| **Power snatch** | Caught above parallel | Power Snatch |
| **Hang snatch** | Started from the thighs | Hang Snatch |
| **Hang snatch below the knees** | Started with the bar just below the knees | Hang Snatch - Below Knees |
| **Snatch from blocks** | Started from blocks | Snatch from Blocks |
| **Power snatch from blocks** | Started from blocks, caught above parallel | Power Snatch from Blocks |
| **Split snatch** | Caught in a split stance | Split Snatch |
| **Muscle snatch** | Pressed out overhead without moving the feet or dropping under | Muscle Snatch |
| **Snatch pull** | The pull only, without the catch | Snatch Pull |
| **Snatch shrug** | A shrug from the top of the pull | Snatch Shrug |
| **Snatch balance** | Dropping from standing under the bar into an overhead squat | Snatch Balance |
| **Heaving snatch balance** | Snatch balance with a dip and drive first | Heaving Snatch Balance |

## Jerk → variants

| Variant | What defines it | Imports merged in |
|---|---|---|
| **Split jerk** | Caught in a split stance | Split Jerk |
| **Power jerk** | Caught with bent knees, feet parallel | Power Jerk |
| **Squat jerk** | Caught in a full squat | Squat Jerk |
| **Jerk balance** | Stepping into the split under the bar | Jerk Balance |
| **Jerk dip squat** | The dip and drive only | Jerk Dip Squat |

## Clean and jerk → variants

| Variant | What defines it | Imports merged in |
|---|---|---|
| **Clean and jerk** | Barbell | Clean and Jerk |

## Kettlebell clean → variants

| Variant | What defines it | Imports merged in |
|---|---|---|
| **Kettlebell clean** | Two kettlebells together | Two-Arm Kettlebell Clean |
| **One-arm kettlebell clean** | One kettlebell | One-Arm Kettlebell Clean |
| **Kettlebell hang clean** | Started from a hang between the legs | Kettlebell Hang Clean |
| **Alternating kettlebell hang clean** | Two kettlebells, one after the other | Alternating Hang Clean · Double Kettlebell Alternating Hang Clean |
| **Kettlebell dead clean** | Started from the floor without a swing | Kettlebell Dead Clean |
| **Open-palm kettlebell clean** | Caught on the open palm | Open Palm Kettlebell Clean · One-Arm Open Palm Kettlebell Clean |
| **Bottoms-up kettlebell clean** | Caught with the bell upside down | Bottoms-Up Clean From The Hang Position |

## Kettlebell jerk → variants

| Variant | What defines it | Imports merged in |
|---|---|---|
| **Kettlebell jerk** | Two kettlebells together | Two-Arm Kettlebell Jerk · Double Kettlebell Jerk |
| **One-arm kettlebell jerk** | One kettlebell | One-Arm Kettlebell Jerk |
| **One-arm kettlebell split jerk** | One kettlebell, caught in a split stance | One-Arm Kettlebell Split Jerk |

## Kettlebell snatch → variants

| Variant | Imports merged in |
|---|---|
| **Double kettlebell snatch** | Double Kettlebell Snatch (existing reviewed variant) |
| **One-arm kettlebell snatch** | One-Arm Kettlebell Snatch |
| **One-arm kettlebell split snatch** | One-Arm Kettlebell Split Snatch |

## Separate (not merged)

| Import | Why |
|---|---|
| One-Arm Kettlebell Clean and Jerk, Clean and Press | complexes |
| Kettlebell Sumo High Pull | may fit the existing high pull, which is a band drill |
| Power Partials, Power Stairs, Standing Olympic Plate Hand Squeeze | unrelated, only the name matches |
