# Data structure review

## Pull-up identity update — 2026-12-06

The user's latest decision supersedes the earlier separate Chin-up identity:
Chin-up is an underhand Pull-up variation, alongside overhand, neutral and mixed
grips. Retain its old exercise ID as deprecated, keep both named variants under
Pull-up, and preserve their explicit unknown balance. See the
[decision](../docs/adr/0005-pull-up-grip-variants.md).

## FIG classification reference — 2026-12-06

After reviewing existing systems, the user chose FIG as the reference for
gymnastic elements: Floor Elements → Dynamic Strength → Push-Up for the push-up
elements in Aerobic Gymnastics. This supersedes the custom `push-up-family`
proposal and the grouping terminology below; separate movement identities and
the phase example remain. See the
[decision](../docs/adr/0004-fig-gymnastic-classification.md). Classification
storage and map integration remain pending; no FIG mapping for Mike Tyson
push-up has been verified.

## Movement identity and families — 2026-12-06

Confirmed by the user after the calisthenics merge proposal:

- Chin-up remains its own exercise.
- High pull can join Pull-up. Both existing high-pull variants now belong to
  Pull-up; the former exercise ID is retained as deprecated. Their unknown
  balance remains explicit rather than inheriting Pull-up's balance.
- A distinct movement sequence should retain its own exercise identity. Mike
  Tyson push-up stays separate from Push-up and belongs to the broader push-up
  family. The user's example combines a push-up phase with a rocking transition
  towards a downward-dog position.
- A composite exercise combines phases within a repetition. This differs from
  the existing Composite workout, which describes timed stations and rounds.

Proposed implementation, still requiring a stored-format decision: represent
family membership separately from the exercise/variant relationship, and let an
exercise describe ordered movement phases. A phase may reference a movement or
position without claiming that a complete repetition of another exercise was
performed. Transitions and their order belong to the composite exercise's own
definition. Do not equate the user's example with an independently counted,
fully specified Downward dog exercise.

Keep the existing Mike Tyson ID, planning assumptions, translations and
Cal-Intervals references. Do not add a timed workout station for each phase.
No family or movement-phase fields have been added to stored records or exports.
The previous broad merge proposal is superseded; its other rows remain unapproved.

## Earlier structure proposal

The broader data-structure review is a draft. The user clarified on 2026-12-06
that current priorities are preset fitting, exercise-scoped filters and an option
to bypass filters without clearing them. Combined resistance devices are not a
current priority.
Exercise-by-exercise animation expansion is deferred in
[GitHub #1](https://github.com/trainvent/sports-catalog/issues/1);
handle-grip refinement is deferred in
[GitHub #2](https://github.com/trainvent/sports-catalog/issues/2).
Keep the existing preview as a limited consumer of catalogue configurations.

## Current structure

- `lib/model/types.ts`: exercise, variant, compatible variant/setup pair,
  equipment, setup profile, source references and planning assumptions.
- `lib/model/composition.ts`: exercise-owned tuners, applicability/dependencies,
  actual selections, preset mappings, filter scopes and exact evidence matching.
- Composition definitions now cover all 17 active Calisthenics and Streetlifting
  exercises. Their presets reference legacy variant/setup pairs for names,
  instructions and factual data, with unclassified settings left partial.
  Other categories still use variants directly.
- Discovery and animation consume these records. Filter state is already separate
  from configuration identity; animation support is not catalogue validity.

The main structural question is which representation becomes authoritative as
composition expands. Keeping both variant/setup records and composition options
independently authored would leave two places defining the same movement.

## Proposed direction — not an approved migration

1. Exercise: movement identity and facts explicitly applicable to the whole
   exercise.
2. Configurable properties: stable semantic IDs, categories, allowed values,
   applicability and compatibility constraints. A property can be rendered as a
   tuner without making an HTML control the domain concept.
3. Equipment roles: distinguish hand support, foot support and resistance use.
   Floor is an explicit support surface. Resistance has a device and its effect;
   a band is not intrinsically assisting or resisting.
4. Configuration: selected values for an exercise. Page defaults, filters and
   animation availability do not define its validity or identity.
5. Preset: a named selection or explicitly partial source classification. Presets
   are starting points and evidence references, not the set of possible exercises.
6. Evidence: facts with provenance, review status and an explicit applicability
   scope. A selectable combination is not automatically reviewed, and missing
   facts stay unknown. Broader applicability must be authored, not guessed.
7. Consumers: search facets, labels and animation bindings are derived from or
   mapped to the domain records, with explicit support limits.

## Cases to settle before changing the stored format

- A plate and a band can coexist; does the model support several resistance
  devices instead of one exclusive resistance choice?
- One working arm and elevated feet are independent properties. Laterality must
  not imply a particular supporting-foot arrangement.
- Two benches do not establish relative support heights. Apparatus identity,
  actual arrangement and a Body angle discovery filter remain distinct.
- A known configuration with unspecified tempo must not silently approve a new
  tempo prescription. Fact scopes should say which facts remain applicable.
- An incomplete source preset must retain unknown fields rather than inherit
  display defaults.

Next step: draft one concrete push-up definition and configuration that exercise
these cases, then check muscle-up and one loaded exercise against the same shape.
Review that proposed format before changing stored records or public exports.
Retain published IDs and append-only release snapshots during any migration.
