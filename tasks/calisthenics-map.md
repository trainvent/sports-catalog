# Calisthenics map

2026-12-06. Throwaway interface prototype; no relationship schema or catalogue
records have changed.

Selected layout: A, Constellation. The user rejected variants appearing as
exercise dots. Only separate exercises and contextual positions belong on the
map; variants belong inside their exercise’s details.

Run `npm run prototype:map`, then open
http://127.0.0.1:8790/en/map-prototype/.
The preview builds into ignored `.astro/map-preview/`, separately from `dist/`.
The map route is enabled only by this preview command or
development mode; ordinary production builds omit the route.

The selected constellation has hover labels and a floating exercise panel. It
supports selection, exercise links, search, category filters, zoom, pan and
temporary connection creation. The exercise panel contains a collapsed Variants
list with links to the catalogue's variant pages. No interaction persists links
or updates catalogue records.

The original three rough layouts are retained in commit `ff8dee6`; the losing
layouts and layout switcher have been removed from the current page.

The small sample contains active calisthenics exercises and Push-up, plus a
contextual downward-dog position. Wide, close-grip and one-arm push-ups do not
get dots; they stay under Push-up. High pulls stay under Pull-up. The sample
contains no gym exercises.
Names and exercise links come from the current catalogue. The downward-dog
position is a sketch-only node, without an invented catalogue ID or exercise page.

Mike Tyson push-up remains a separate exercise in Calisthenics. Its Push-up and
downward-dog connections illustrate the user's phase/transition example. A link
to a Yoga position does not change Mike Tyson's category. Other demonstration
movement links are illustrative; variant lists come from existing catalogue
parent relationships. No edge represents a progression or prerequisite.

Next: settle which relationship meanings are useful, then propose a concrete stored representation before persisting relationships.
Keep the full sketches as design evidence when replacing them with a production
page. User instructions require commits directly to main; the preview remains
gated rather than being published as a production route.

Verified: TypeScript and Chrome checks for the selected constellation confirm
17 exercise/position dots, no variant dots, and no layout switcher. Searching
“wide” selects Push-up and opens its variant list; searching “high pull” selects
Pull-up. Chin-up and Mike Tyson stay separate. Mobile has no horizontal overflow.
Earlier checks covered production route exclusion, exercise links, category
membership, temporary links, reload reset, zoom and drag-to-pan.
