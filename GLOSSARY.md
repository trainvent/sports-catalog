# Sports catalogue

The shared vocabulary for exercises, their equipment and their performed variants.

## Language

**Exercise**:
A recognisable movement independent of its apparatus, such as a muscle-up.
A support change that changes the movement pattern can define a separate
exercise: Bench dip remains distinct from Dip. Added weight alone does not.
_Avoid_: Using a particular apparatus as the identity of the entire exercise.

**Exercise family**:
A grouping within a named movement classification; for gymnastic elements,
follow the relevant FIG discipline and edition, such as Dynamic Strength in
Aerobic Gymnastics. Membership does not make movements or results equivalent.
_Avoid_: An invented push-up family, a variant, a training progression.

**Pull-up**:
A vertical pulling exercise whose configurations include overhand, underhand
(Chin-up), neutral and mixed grips. Grip and assistance distinguish performances
within the exercise. Rocky pull-up alternates chest-to-bar and behind-the-neck
repetitions within this exercise.
_Avoid_: Chin-up as a separate exercise identity, mixed grip as an ambiguous category.

**FIG base name**:
A named element type within a FIG family, such as Push-Up within Dynamic Strength
in Aerobic Gymnastics. A related catalogue movement is not automatically a
recognised competition element.
_Avoid_: Exercise family, automatic competition recognition.

**Composite exercise**:
An exercise whose repetition combines an ordered sequence of movement phases.
The sequence has its own identity, and its phases need not be complete repetitions
of other exercises.
_Avoid_: A workout circuit, an equipment variant, counting each phase as a separate repetition.

**Position**:
A defined body arrangement, such as Tabletop or Downward-facing dog, that may be
held or approached during a movement. It does not by itself prescribe a counted
exercise or a transition to another position.
_Avoid_: An exercise variant, a training progression, an entire movement sequence.

**Equipment**:
The apparatus used to perform a movement, such as gymnastic rings or a straight bar.
_Avoid_: Tool, exercise.

**Support surface**:
The floor or equipment supporting the hands or feet during a movement. Floor
means no extra apparatus at that contact point, rather than no support.
_Avoid_: An unspecified support, treating the floor as an equipment item.

**Variant**:
A defined performance of an exercise combining a movement variant with an
equipment/resistance setup, such as a strict muscle-up on unassisted rings.
_Avoid_: A separate base exercise for every apparatus, arbitrary combinations.

**Variant category**:
A property through which an exercise can vary, with exercise-specific options
and constraints. The category groups are equipment, execution, range, grip,
resistance device, laterality and tempo.
_Avoid_: A list of complete named variants.

**Laterality**:
Whether a movement uses both working limbs together (bilateral) or one working
limb (unilateral), where applicable to the exercise.
_Avoid_: Grip, alternating repetition order, repetition count convention.

**Tempo**:
The requested duration of a movement's concentric and eccentric phases, where
applicable. Either duration can remain unspecified.
_Avoid_: Muscle tension versus release, a universal timing default.

**Exercise configuration**:
An exercise with selected values for its applicable variant categories.
A permitted configuration can exist before its specific details are reviewed.
_Avoid_: Assuming that every combination is permitted or that missing details are known.

**Exercise tuner**:
A control for choosing one property of an exercise configuration. Several tuners
can describe independent aspects within a variant category.
_Avoid_: A filter that can only find premade variants.

**Configuration filter**:
A criterion that narrows possible choices and presets without changing the
selected configuration or its identity. Body angle is one such filter.
_Avoid_: An additional performance setting, an automatically measured property.

**Variant preset**:
A named configuration that can populate the exercise tuners. A preset's
existence or absence does not define all permitted configurations.
_Avoid_: A requirement to enumerate every combination in advance.

**Movement variant**:
An exercise with defined execution, range and grip. Different equipment/resistance
setups can be compatible without producing equivalent performances.
_Avoid_: A session weight, a complete equipment setup.

**Setup profile**:
A reusable choice of apparatus and resistance device with its assisting or
resisting effect, independent of the amount used in a session. It may combine
several pieces of equipment; its name is generated from them.
_Avoid_: A variant category, a new exercise family.

**Execution**:
The defined movement technique, such as strict or kipping.
_Avoid_: Session effort, weight or repetition count.

**Grip orientation**:
The hand orientation during a movement: underhand, neutral or overhand. Width,
left/right asymmetry and rotation are distinct details.
_Avoid_: Pull/push balance, averaged mixed grips.

**Resistance device**:
Equipment supplying added resistance or assistance, such as a band, weighted
vest, belt or machine counterweight. Its selected effect is separate from the
amount recorded during a session.
_Avoid_: A separate exercise family for every assistance method, equipment rating as measured assistance.

**Range**:
The defined endpoints of a movement, such as a standard pull-up or chest-to-bar.
_Avoid_: A generic partial-repetition difficulty level.

**Tag**:
A controlled label used to group and discover related movements. Shared tags do
not establish equivalent performance or a universal progression order.
_Avoid_: An easier/harder link, an exercise identity.

**Muscle region**:
A selectable area of the body diagram associated with one or more catalogue
muscles. Its highlight indicates listed involvement, not measured activation.
_Avoid_: A measured training-load heatmap.

**Setup**:
The specific arrangement used during a session, such as a named assistance band
attached under the foot. A setup can affect comparability even when its
assistance cannot be expressed in kilograms.
_Avoid_: Treating a band colour as a known kilogram value.

**Load**:
The external weight or estimated assistance used during a session, interpreted
according to the variant's load convention. Bodyweight movements use added
weight, barbell movements include the bar, and paired implements use their
combined weight; quantified assistance is negative.
_Avoid_: Treating an unrecorded load as zero.

**Force**:
The catalogue's visible movement classification: pull, push, static or mixed.
Dynamic classifications follow the pull/push balance; static remains separate.
_Avoid_: Muscle group, Library group.

**Pull/push balance**:
A rough movement estimate from 0 (entirely pull) to 1 (entirely push) in 0.1 steps, shared by
an exercise's variants unless a variant explicitly differs. An unknown balance
is distinct from a balanced movement.
_Avoid_: Measured muscle activation, a training-volume allocation, static as a midpoint.

**Difficulty**:
A planning coefficient for a variant, distinct from a person's reported effort
and from the load used in a particular session.
_Avoid_: RPE, measured strength.

**Weight factor**:
The coefficient describing how a variant's planning difficulty changes with
added load or quantified assistance.
_Avoid_: A physiological measurement or a band-to-kilogram conversion.

**Composite workout**:
A sequence of defined movements and timing rules, such as Cal-Intervals.
_Avoid_: A single exercise or an exercise variant.

**Archived plan**:
A frozen training snapshot whose recorded results, catalogue assumptions and
scores retain their meaning at archival, independently of later catalogue updates.
_Avoid_: An active plan containing completed sessions.

**Provisional entry**:
A source-backed exercise representation whose family or variant details have not
been reviewed. Its unknown fields remain explicit while it is searchable.
_Avoid_: An omitted record, a guessed equivalent.

**Deprecated entry**:
A published identity retained for existing references after a reviewed replacement
or split. It points to its successors without silently changing old results.
_Avoid_: A deleted or reassigned ID.

**Triage request**:
A privately submitted proposal awaiting maintainer review, with optional private
reply details. Acceptance and public publication are separate actions.
_Avoid_: A catalogue edit, an immediately public issue.
