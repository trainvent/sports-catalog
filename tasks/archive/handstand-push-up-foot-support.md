# Handstand push-up foot support

On 2026-12-06 the user corrected the Wall support label to Foot support and
reported that wall contact could not be switched off. They explicitly approved
Foot support: None / Wall, with wall orientation shown only for Wall.

The preceding visibility fix exposed the sole wall-orientation option, but the
configuration itself still required wall contact. A regression against the real
definition failed because no foot-support tuner existed. Add that independent
choice, defaulting to Wall to preserve the default source preset. Keep the
existing wall-orientation ID and back-to-wall option; label it Wall orientation
and activate it only with wall foot support. Existing wall presets explicitly
select wall foot support. Retain all variant IDs and original source facts.

Freestanding floor and raised-block configurations are permitted combinations,
not new source-backed presets. They do not inherit wall instructions or count
as using a wall in equipment discovery. Depth still depends on hand support.
German wording remains pending; only English configuration text was added.

Validation: regression failed before the change, then `npm run check` passed
(115 Node tests, 24 Worker tests, typechecks, catalogue validation, releases,
build and routing). Chrome verified switching None/Wall, orientation visibility,
URL reload, freestanding floor and blocks, wall-source evidence restoration,
English/German routes and mobile layout without runtime errors or overflow.
Restarted Wrangler after building and visually checked the freestanding view.
