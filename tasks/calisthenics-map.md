# Calisthenics map

2026-12-06. Interface prototype using native exercise/category records.
Relationships still use an in-code fixture; no relationship schema is stored.

Selected layout: A, Constellation. The user rejected variants appearing as
exercise dots. Only separate exercises and contextual positions belong on the
map; variants belong inside their exercise’s details.

Category membership now comes from native tags. Streetlifting includes Pull-up,
Chin-up, Dip, Muscle-up and Squat; categories overlap without duplicating dots.
Mike Tyson remains Calisthenics. See [the current scope](calisthenics-streetlifting.md).

The Exercises view has a List/Map switch. The map is available at
`/en/map/` and `/de/map/` in normal builds, with Exercises remaining the active
main navigation section. Switching views preserves the catalogue filter query
for returning to the list. Map labels use English pending German review.

For the normal site, run `npm run dev`. The separate `npm run prototype:map`
preview remains available at http://127.0.0.1:8790/en/map/ and builds into ignored
`.astro/map-preview/`, separately from `dist/`.

The selected constellation has hover labels and a floating exercise panel. It
supports selection, exercise links, search, category filters, zoom, pan and
temporary connection creation. The exercise panel contains a collapsed Variants
list with links to the catalogue's variant pages. No interaction persists links
or updates catalogue records.

The original three rough layouts are retained in commit `ff8dee6`; the losing
layouts and layout switcher have been removed from the current page.

The sample contains active Calisthenics and Streetlifting exercises, plus a
contextual downward-dog position. Wide, close-grip and one-arm push-ups do not
get dots; they stay under Push-up. High pulls stay under Pull-up. The sample
does not expand general gym exercise coverage.
Names and exercise links come from the current catalogue. The downward-dog
position is a sketch-only node, without an invented catalogue ID or exercise page.

Mike Tyson push-up remains a separate exercise in Calisthenics. Its Push-up and
downward-dog connections illustrate the user's phase/transition example. A link
to a Yoga position does not change Mike Tyson's category. Other demonstration
movement links are illustrative; variant lists come from existing catalogue
parent relationships. No edge represents a progression or prerequisite.

Next: revise the [native relationship proposal](proposals/movement-relationships.md)
around the accepted [FIG classification reference](../docs/adr/0004-fig-gymnastic-classification.md)
before persisting relationships. Push-up elements use Floor Elements → Dynamic
Strength → Push-Up; the proposed custom push-up family is withdrawn.
The first five Yoga positions are approved in scope; see the
[position-only storage proposal](basic-yoga-positions.md) before implementation.
Keep the full sketches as design evidence when replacing them with a production
page. User instructions require commits directly to main. The selected map is now
accessible from Exercises, while connection editing still affects only the
current page session.

Verified: TypeScript and Chrome checks for the selected constellation confirm
the exercise/position dots, no variant dots, and no layout switcher. Searching
“wide” selects Push-up and opens its variant list; searching “high pull” selects
Pull-up. Chin-up and Mike Tyson stay separate. Mobile has no horizontal overflow.
Earlier checks covered exercise links, category
membership, temporary links, reload reset, zoom and drag-to-pan.

Verified the Exercises → Map navigation in Chrome on both language routes,
including active navigation, preserved return filters and the mobile view switch.
