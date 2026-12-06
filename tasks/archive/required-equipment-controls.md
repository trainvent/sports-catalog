# Required equipment in configuration controls

2026-12-06. The user requested wall support in the Handstand push-up controls
and other exercises with wall options.

The shared visibility predicate hid selected settings whenever only one option
was available. A regression using the real Handstand push-up definition failed
with `back-to-wall: expected false to be true`. This establishes the display rule
as the cause, rather than missing equipment or a filter mismatch; further ranked
hypotheses and instrumentation were unnecessary for this deterministic failure.

Keep a single concrete equipment option visible in the configuration controls.
Apply the same helper during initial rendering and client updates. Wall support
therefore remains visible alongside hand support and after narrowing filters.
Non-equipment fixed settings and empty equipment lists keep the existing compact
presentation. No stored records, classifications or translations change.

Validation: regression red before the fix, then all 114 Node tests passed;
typechecks and production build passed. Chrome verified the original saved-wall
URL, Floor/Raised blocks changes, both Wall handstand orientations, English and
German routes, and mobile layout without overflow or runtime errors. Restarted
Wrangler after the build and visually checked the desktop result.
