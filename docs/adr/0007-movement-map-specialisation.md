# Place familiar exercises near the centre and specialised exercises farther out

Supersedes [ADR 0006](0006-movement-map-difficulty.md).

Use the primary movement pattern to choose a direction. Within that direction,
start with familiar standard exercises, then place established variations and
finally niche movements or drills for a specific phase. This gives people
recognisable starting points for exploring related exercises.

For example, Pull-up belongs near the centre even though many people find it
difficult. Scapular pull-up sits farther out because it isolates one part of
the movement. Likewise, Muscle-up sits closer in than Muscle-up transition.

Use difficulty only to break ties between similarly specialised exercises,
placing the easier one closer to the centre. Individual variants can differ in
difficulty. Distance does not prescribe a training sequence.

Judge familiarity when [placing exercises](../../site/src/lib/map-grid.ts).
Use popularity as a guide and keep positions stable as usage trends change.
The [layout tests](../../test/positions.test.ts) cover representative pairs.
