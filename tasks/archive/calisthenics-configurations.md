# Calisthenics and Streetlifting configurations

2026-12-06. Extend the Push-up configuration model to all 18 active exercises
originally tagged Calisthenics or Streetlifting. The user subsequently merged
Chin-up into Pull-up, leaving 17 active exercises. Push-up and Muscle-up already
had definitions; add 15 more within the existing composition format.
Keep exercise identities intact except for the explicitly approved Chin-up merge;
retain variant IDs, releases and German approvals.

FIG is the selected classification reference, not yet a stored classification
catalogue. Do not equate catalogue membership with a FIG element, and do not
force Streetlifting or training drills into Aerobic Gymnastics families.
FIG hierarchy storage and persisted graph relationships remain separate format
decisions. Calistree is not a reference.

## Coverage

| Exercise | Independent settings to recover from records |
| --- | --- |
| Push-up | Existing hand/foot support, technique, grip, resistance, laterality, tempo |
| Muscle-up | Existing apparatus, technique, range, grip, resistance, laterality, tempo |
| Pull-up | Apparatus, assistance/load, grip orientation/width, execution, achieved endpoint versus high-pull intention |
| Chin-up presets within Pull-up | Underhand grip, assistance/load, width and hands on bar; towel assistance does not become an unassisted one-arm claim |
| Dip | Apparatus, torso lean, endpoint, assistance/load, tempo |
| Bench dip | Hand/foot support, resistance, endpoint, tempo; preserve separate exercise |
| Pike push-up | Hand support, foot support, endpoint, tempo |
| Handstand push-up | Wall orientation/support, hand support, endpoint, tempo |
| Wall handstand | Wall orientation and support; no concentric/eccentric tempo for a hold |
| Handstand walk | Body line and surface; no concentric/eccentric tempo for walking |
| Inverted row | Hand apparatus, foot support, grip width, body line, tempo |
| Scapular pull-up | Bar support, grip, straight-arm scapular movement, tempo |
| Inverted ring pike | Rings, straight arms, hip endpoint, tempo |
| Muscle-up transition | Bar support, band versus feet support, transition-only versus press-to-support, tempo |
| Pistol squat | Support, counterweight, depth/box target, execution, tempo |
| Squat | Apparatus, load placement, stance, endpoint/target, execution, tempo |
| Bear crawl | Floor support, forward direction, opposing hand/foot steps; no fake variation choices |
| Mike Tyson push-up | Floor support, rocking sequence; do not invent exact Downward-dog phases or wall requirements |

Options and compatibility scopes must be supported by native instructions or
their pinned source definitions. Missing classifications stay absent from preset
selections. Add no universal seven-control form, variant-name selector disguised
as technique, guessed muscle/difficulty facts, or unsupported apparatus choices.

## Approved source/setup corrections

The user approved all five corrections in chat before they were applied.
Existing exercise and variant IDs, unknown facts and source evidence are retained.

| Current record | Evidence | Proposed correction |
| --- | --- | --- |
| `chin-up-one-arm` uses only `straight-bar` | Instructions explicitly use the other hand on a towel | Retain the ID; label the English preset Towel-assisted chin-up, add towel equipment and a bar/towel setup, and map assisted arm use explicitly. Keep English wording pending German review. Do not create an unassisted one-arm preset. |
| `pull-up-neutral` uses `straight-bar` | Instructions explicitly use V-bar handles placed over the bar | Add the confirmed handle apparatus to a dedicated compatible setup and use it in the preset; retain the ID and grip orientation. |
| `pike-push-up-deficit` uses `no-equipment` | Instructions explicitly raise the hands on blocks | Add hand-support blocks and a dedicated setup, retaining the existing range and ID. |
| `handstand-push-up-wall-deeper` uses only `wall` | Instructions explicitly raise the hands on blocks | Add a wall/blocks setup, retaining the existing range and ID. |
| `fedb-bench-dips` uses `source-body-only` | Instructions explicitly place hands on a bench | Add the confirmed bench hand support to a dedicated setup; leave foot support unclassified where not established. Preserve the weighted source disagreement. |

All corrections retain provenance, status and IDs. They do not modify released
snapshots or approve German wording. Preserve the old setup records for existing
references; correcting a current pairing does not rewrite archived results.

## Validation

Check coverage of all 17 remaining active exercises and every active variant/setup preset,
independent settings, incompatible arrangements, partial presets, static versus
dynamic timing, and unknown metadata. Run the full project checks and verify
representative exercise pages and the map in Chrome. Re-export German review,
restart a running Wrangler server after the build, then commit the coherent
change on main without pushing.


## Latest identity decision

The user explicitly changed their mind about Chin-up during this rollout:
underhand (Chin-up), overhand, neutral and mixed grips belong to Pull-up. Both
Chin-up variant IDs stay active under Pull-up; the exercise and earlier retired
import exercise IDs point directly to Pull-up. The new, unpublished standalone
Chin-up composition was folded into Pull-up. Explicit variant balance `null`
preserves the old unknown value after reparenting. See
[the decision](../../docs/adr/0005-pull-up-grip-variants.md).

## Evidence boundaries

All 97 active variant/setup pairs in this scope are preserved as presets. Of
these, 61 remain explicitly partial because the source does not establish every
independent setting consistently. These remain selectable starting points and
link to the original variant, but do not certify a complete configuration or
borrow its instructions into newly chosen settings. Examples:

- Ordinary Pull-up instructions allow several widths without selecting one;
  high-pull descriptions do not establish grip or a guaranteed chest contact.
- Ring Dip sources and the generic inherited instructions disagree on depth.
- Bench dip foot support is not established by its base instructions, and its
  weighted source still disagrees about the load device.
- Pistol squat records distinguish controlled pacing from ordinary repetitions
  without specifying pacing for every depth/support combination.
- Squat variants aggregate several original techniques, depths, targets and
  apparatus arrangements. Their names alone cannot fill the missing fields.

New configurations are permitted within the authored option rules without
creating exercise records for every combination. Their muscles, instructions and
planning facts stay unknown without exact evidence. Holds, walking, crawling
and the unphased Mike Tyson sequence do not acquire concentric/eccentric tempo.
Single fixed properties are hidden by the shared controls rather than padded
with invented variations.

The discovery layer distinguishes an omitted equipment identity (unspecified
apparatus) from an explicit empty equipment list (no additional apparatus).
Geometric load positions declare the latter explicitly; generic hand support
must not match a no-equipment filter.


## Completed verification

Type checking and catalogue validation passed. All 108 Node tests and 24 Worker
tests passed; the build, release retention and routing checks passed. All 968
current API files match the final native catalogue export. Released snapshots
and all published exercise/variant IDs remain intact.

Chrome verified all 17 exercise pages, underhand/mixed/towel-assisted selection,
partial presets without default filling, combined raised hands/feet, squat load
placement and hand use, wall orientation, English/German routes, mobile layouts,
the retained Chin-up page and Chin-up search selecting Pull-up in the map.
No runtime exceptions were observed. Wrangler was restarted after the build.

German review was re-exported. A pending batch covers the three new equipment
records and corrected towel-assisted name/description; it contains four targets
and no approval. Tuner labels also remain English until reviewed. The review
exporter now includes explicitly queued pending wording even when the underlying
record's exercise facts are still unreviewed.

FIG hierarchy storage and persisted graph phases/relationships remain separate
work. This rollout uses the existing composition format and does not create
unverified FIG element mappings or extend the set of exercises tagged with these
sports. Untagged source records listed in the category audit still need review.
