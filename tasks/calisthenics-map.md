# Calisthenics map sketches

2026-12-06. Throwaway interface prototype; no relationship schema or catalogue
records have changed.

Question: which map makes it easiest to explore separate exercises, variants
and cross-movement connections while keeping category membership clear?

Run `npm run prototype:map`, then open
http://127.0.0.1:8790/en/map-prototype/?variant=A.
The preview builds into ignored `.astro/map-preview/`, separately from `dist/`.
The map route and sketch switcher are enabled only by this preview command or
development mode; ordinary production builds omit the route.

- A, Constellation: global dots and links, hover labels, floating exercise panel.
- B, Category atlas: category bands, movement labels and a detail area below.
- C, Local explorer: movement list, selected movement and its immediate neighbors.

All three support selection, exercise/variant links, search, category filters,
zoom, pan and temporary connection creation. The bottom arrows or keyboard left
and right switch sketches, preserving the layout in the URL. No interaction
persists links or updates catalogue records.

The small sample contains active calisthenics exercises, Push-up and five existing
variants, plus a contextual downward-dog position. It contains no gym exercises.
Names and exercise links come from the current catalogue. The downward-dog
position is a sketch-only node, without an invented catalogue ID or exercise page.

Mike Tyson push-up remains a separate exercise in Calisthenics. Its Push-up and
downward-dog connections illustrate the user's phase/transition example. A link
to a Yoga position does not change Mike Tyson's category. Other demonstration
movement links are illustrative; existing variant-parent edges come from the
catalogue. No edge represents a progression or prerequisite.

Next: choose or combine layouts, settle which relationship meanings are useful,
then propose a concrete stored representation before persisting relationships.
Keep the full sketches as design evidence when replacing them with a production
page. User instructions require commits directly to main; the preview remains
gated rather than being published as a production route.

Verified: TypeScript, ordinary production build exclusion, and Chrome checks for
selection, exercise links, variant-parent links, keyboard switching, search,
category membership, temporary links, reload reset, zoom, drag-to-pan and mobile
overflow in all three layouts. Screenshots are saved in the user's generated
documents folder under `sports-catalog/map-sketches/`.
