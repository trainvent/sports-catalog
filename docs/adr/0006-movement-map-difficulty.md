# Let difficulty generally increase outwards on the movement map

Superseded by [ADR 0007](0007-movement-map-specialisation.md).

When placing an exercise, use its primary movement pattern to choose the
direction. Within that direction, place easier standard exercises closer to
the centre and more demanding exercises farther out. For example, Squat sits
closer to the centre than Pistol squat.

This gives people a familiar starting point when they explore a movement
pattern. Individual variants can differ in difficulty, so distance is a rough
guide. It implies neither a precise difficulty score nor a required training
sequence.

The [map layout](../../site/src/lib/map-grid.ts) defines the positions.
The [layout tests](../../test/positions.test.ts) check representative pairs.
