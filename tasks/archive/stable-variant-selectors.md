# Stable variant selectors

2026-12-06. The user rejected disappearing variant selectors and asked to keep
everything visible. This supersedes hiding fixed choices and hiding inactive
wall orientation in the preceding UI decisions.

The local Chrome regression failed on the Handstand push-up page with
`Selector vanished: range`. The shared predicate hid a field once its sole
available option was selected; rendering also removed incompatible options and
conditionally inactive fields. This deterministic reproduction isolates the
visibility policy, so further hypotheses or instrumentation were unnecessary.

Remove the visibility predicate. Render all exercise-defined rows, fields and
options initially and after interaction. Compatibility, sidebar filters and
activation conditions govern enabled state only. Preserve selected values,
including disabled incompatible values, rather than silently editing them.
Stable field labels avoid layout changes after clicking. The discovery sidebar
continues to expose only choices relevant to the exercise; this change concerns
the configuration controls. No stored definitions, API formats or translations
change.

Validation: the original browser regression failed before the fix, then passed
for all 17 configured exercises. Chrome checked Head below hands remaining
visible/selected/focused after clicking, incompatible selections retained,
inactive wall orientation visible but disabled, equipment filter and clear
interactions, English/German routes, and mobile without horizontal overflow or
runtime errors. Visually inspected desktop/mobile screenshots. All 113 Node
tests, typechecks and production build passed. Restarted Wrangler after building.
