# Calisthenics map

2026-12-06. Interface prototype using native exercise/category records.
Positions are native records; exercise relationships still use an in-code
fixture, with no stored relationship schema.

Selected layout: A, Constellation. The user rejected variants appearing as
exercise dots. Only separate exercises and contextual positions belong on the
map; variants belong inside their exercise’s details.

Calisthenics, Streetlifting and Yoga use native tags. Streetlifting includes Pull-up,
Dip, Muscle-up and Squat; categories overlap without duplicating dots. Chin-up
is an underhand variation inside Pull-up, following the user's latest decision.
Mike Tyson remains Calisthenics. See [the current scope](calisthenics-streetlifting.md).

The Exercises view has a List/Map switch. The map is available at
`/en/map/` and `/de/map/` in normal builds, with Exercises remaining the active
main navigation section. Switching views preserves the catalogue filter query
for returning to the list. Map labels use English pending German review.

For the normal site, run `npm run dev`. The separate `npm run prototype:map`
preview opens at http://127.0.0.1:8790/en/map/ and renders on demand.

The selected constellation has hover labels and a floating exercise panel. It
supports selection, exercise links, search, category filters, zoom, pan and
temporary connection creation. The exercise panel contains a collapsed Variants
list with links to the catalogue's variant pages. No interaction persists links
or updates catalogue records.

The original three rough layouts are retained in commit `ff8dee6`; the losing
layouts and layout switcher have been removed from the current page.

The map shows all twelve primary movement patterns as radial guides.
By default, [specialisation increases outwards](../docs/adr/0007-movement-map-specialisation.md).
The [editorial tiers](../site/src/lib/map-order.ts) use difficulty to break ties.
The alternative order puts harder exercises farther out and uses specialisation
to break ties. Difficulty uses the easiest known level among active variants.
Unknown levels sort in the middle and remain unknown in the data.

Popularity and professional usage are nullable map fields. Neither has a data
source yet. The map collects no clicks and exposes only the two supported orders.
The grid and guides move with the graph while pattern names stay at the viewport edge.
The map uses the theme's secondary colour for fully reviewed movements and muted
grey for pending reviews. An exercise requires review of the exercise itself,
every active variant, each compatible setup and its pairing with the variant.
Positions use their own review status. The selected dot uses the accent colour
and its panel retains the review status. Direct neighbours keep their status
colour with an accent ring and matching connection line. Categories appear in
the filter and detail panel and have no colour of their own.

Knowledge capture is pending until project resolution is available. ADR 0007 supersedes ADR 0006.

The unfiltered map includes all active exercises and the five native Yoga
positions. Larger groups extend farther along their bearing. Search and category
filters hide points without moving the others. Counts reflect the current search.
The [map categories](../site/src/lib/map-categories.ts) also use the pinned Free
Exercise DB categories through the catalogue's import mappings. Gym represents
strength training. Powerlifting and Olympic weightlifting include assistance
work. Strongman, Cardio, Plyometrics and Stretching follow the same mappings.
The locally authored wrist and shoulder routine also belongs to Stretching.

A matching active variant includes its parent exercise once in that category.
The filters describe training contexts and make no claim about competition
eligibility. Wide, close-grip and one-arm push-ups stay under Push-up.
High pulls stay under Pull-up.
Names and exercise links come from the current catalogue. Position dots read
active records from `data/positions/`; their endpoints use
`position:<id>` and do not imply an exercise page or workout prescription.

Mike Tyson push-up remains a separate exercise in Calisthenics. Its Push-up and
downward-dog connections illustrate the user's phase/transition example. A link
to a Yoga position does not change Mike Tyson's category. Other demonstration
movement links are illustrative; variant lists come from existing catalogue
parent relationships. No edge represents a progression or prerequisite.

Next: revise the [native relationship proposal](proposals/movement-relationships.md)
around the accepted [FIG classification reference](../docs/adr/0004-fig-gymnastic-classification.md)
before persisting relationships. Push-up elements use Floor Elements → Dynamic
Strength → Push-Up; the proposed custom push-up family is withdrawn.
The first five Yoga positions are implemented; see the
[completed position batch](archive/basic-yoga-positions.md). Their API and native
records use schema 1.3.0. User-created connections still reset on reload.
Keep the full sketches as design evidence when replacing them with a production
page. User instructions require commits directly to main. The selected map is now
accessible from Exercises, while connection editing still affects only the
current page session.

Verified: TypeScript and Chrome checks for the selected constellation confirm
the exercise/position dots, no variant dots, and no layout switcher. Searching
“wide” selects Push-up and opens its variant list; searching “high pull” selects
Pull-up. Chin-up now belongs inside Pull-up; Mike Tyson stays separate.
Mobile has no horizontal overflow.
Earlier checks covered exercise links, category
membership, temporary links, reload reset, zoom and drag-to-pan.

Verified the Exercises → Map navigation in Chrome on both language routes,
including active navigation, preserved return filters and the mobile view switch.
