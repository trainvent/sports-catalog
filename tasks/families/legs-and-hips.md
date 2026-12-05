# Family proposal: leg machines, bridges, glute-ham raises and back extensions

Imported leg presses, leg curls, leg extensions, glute bridges and hip thrusts, glute kickbacks, hip adductions, glute-ham raises and back extensions.

**Built 2026-12-04 without approval** (the user was away and asked me to go on
alone). Everything new is "not yet checked" until reviewed. Decisions to check:

- The hip thrust is a **Glute bridge** variant (shoulders on a bench instead of the floor), not its own exercise.
- The kneeling glute kickback (on all fours) and the standing cable and band kickbacks are one exercise, **Glute kickback**.
- The floor and natural glute-ham raises (knees down, lowering the body forward) are variants of the **Glute-ham raise**; they are also known as Nordic curls.
- Confirmed 2026-12-05: **Hamstring curl** is the parent of lying, seated, standing, sliding and ball variants. The old `leg-curl` and `sliding-hamstring-curl` exercise IDs are deprecated and point to `hamstring-curl`; existing variant IDs and reviewed sliding instructions stay intact. The ball variant keeps its own source instructions and awaits detail review.
- Confirmed 2026-12-05: hip thrust stays a glute bridge variant; other details above remain pending.

## Leg press → variants

| Variant | What defines it | Imports merged in |
|---|---|---|
| **Leg press** | Feet about hip width | Leg Press · Smith Machine Leg Press |
| **Narrow-stance leg press** | Feet close together | Narrow Stance Leg Press |

## Hamstring curl → variants

| Variant | What defines it | Imports merged in |
|---|---|---|
| **Lying leg curl** | Lying face down | Lying Leg Curls |
| **Seated leg curl** | Seated with the legs out in front | Seated Leg Curl · Seated Band Hamstring Curl |
| **Standing leg curl** | Standing, one leg at a time | Standing Leg Curl |
| **Sliding hamstring curl** | On the back, heels on sliders | Existing reviewed variant |
| **Hamstring curl on a ball** | On the back, heels on an exercise ball | Ball Leg Curl |

## Leg extension → variants

| Variant | What defines it | Imports merged in |
|---|---|---|
| **Leg extension** | Both legs together | Leg Extensions |
| **One-leg leg extension** | One leg at a time | Single-Leg Leg Extension |

## Glute bridge → variants

| Variant | What defines it | Imports merged in |
|---|---|---|
| **Glute bridge** | Shoulders on the floor | Butt Lift (Bridge) · Barbell Glute Bridge · Hip Lift with Band |
| **One-leg glute bridge** | One foot on the floor, the other leg raised | Single Leg Glute Bridge |
| **Glute bridge on a ball** | Shoulders or feet on an exercise ball | Physioball Hip Bridge |
| **Hip thrust** | Shoulders on a bench, the bar across the hips | Barbell Hip Thrust |

## Glute kickback → variants

| Variant | What defines it | Imports merged in |
|---|---|---|
| **Glute kickback** | Kneeling on all fours | Glute Kickback |
| **Standing glute kickback** | Standing, a cable or band at the ankle | One-Legged Cable Kickback · Hip Extension with Bands |

## Hip adduction → variants

| Variant | What defines it | Imports merged in |
|---|---|---|
| **Hip adduction** | At a machine, cable or band | Thigh Adductor · Cable Hip Adduction · Band Hip Adductions |

## Glute-ham raise → variants

| Variant | What defines it | Imports merged in |
|---|---|---|
| **Glute-ham raise** | On a glute-ham bench | Glute Ham Raise |
| **Natural glute-ham raise** | Kneeling, the feet held by a partner or a pad | Natural Glute Ham Raise · Floor Glute-Ham Raise |

## Back extension → variants

| Variant | What defines it | Imports merged in |
|---|---|---|
| **Back extension** | On a back extension bench, or on a flat bench with the legs held | Hyperextensions (Back Extensions) · Hyperextensions With No Hyperextension Bench |
| **Back extension on a ball** | Lying face down over an exercise ball | Weighted Ball Hyperextension |

## Separate (not merged)

| Import | Why |
|---|---|
| Reverse Hyperextension, Thigh Abductor | single records |
| Hip Raise (Smith machine), Hip Flexion with Band | different movements |
| Barbell Hack Squat, Jefferson Squats, Kneeling Squat, Weighted Sissy Squat, Single-Leg High Box Squat, Barbell Side Split Squat | squat-like lifts with their own technique; left for a later squat pass |
| Side Bridge, London Bridges | a side plank and a rope climb, only the name matches |
