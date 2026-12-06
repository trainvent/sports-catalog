# Rocky pull-up variation

On 2026-12-06 the user approved moving Rocky Pull-Ups/Pulldowns under Pull-up.
The retained source instructions describe wide-overhand bar pull-ups alternating
upper-chest contact and behind-the-neck repetitions, rather than cable pulldowns.

Retain the active variant ID `fedb-rocky-pull-ups-pulldowns`, its instructions,
setup, muscles and attribution. Retire the separate exercise ID with Pull-up as
its replacement. Preserve unknown variant classifications and an explicit null
balance, rather than inheriting the base exercise's balance.

The named Rocky pull-up preset uses an alternating-target option, wide overhand
grip and straight bar. Its technique remains unspecified. This option is
separate from either individual endpoint and requires the source-backed grip
and apparatus. Existing IDs and released snapshots remain intact.

German review export includes the new English tuner option without approving
or inventing German wording.

Validation: `npm run check` passed (113 Node tests, 24 Worker tests, typechecks,
catalogue validation, released-snapshot checks, build and routing matrix).
Chrome verified the old exercise replacement link, retained variant page,
Rocky preset selection and range filter in English and German, unchanged source
instructions, Rocky map search selecting Pull-up without a duplicate node, and
mobile layout. Wrangler was restarted after building.
