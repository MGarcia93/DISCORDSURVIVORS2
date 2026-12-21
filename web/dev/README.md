# Find a story map in Dev

Open `/dev/maps.html`. World and Encounter labels use the M01–M50 numbers from
`odd/design/story-map-layouts.md`, sorted in story order. For example,
**07 — Entrada de Cragmaw** opens `c1.cave-mouth`.

Several encounters still share one authored map. World lists all corresponding
numbers and marks these entries **(compartido)**; Encounter identifies each numbered
fight separately. Numbering does not mean that all 50 redesigns are implemented
or visually approved. The approved Phandalin V7 reference remains a separate
`/dev/phandalin.html` scene; numbering does not integrate it into the campaign.

Option values, map/encounter IDs and existing query parameters stay unchanged:
`/dev/maps.html?world=c1.cave-mouth&encounter=c1-s2-guards&preview=1`.
Hover an option to inspect its technical ID. Development-only maps without a
story number keep their technical label after the numbered campaign maps.

Presentation metadata lives in `web/dev/mapLabels.ts`. Keep its explicit numbers
in sync with the story briefs when adding or changing encounters; never derive
numbers from alphabetical map IDs.

## Campaign node map preview

Open `/dev/campaign-map.html`. It renders the authored story campaign definition
with a synthetic read-only view, so no save or progress is touched. Defaults to the
C3 Stage 2 fork at Step 7 (`c3.s2.step7`): stage route with `c3.s2.png` and its
7 authored steps (internal `story.gap.*` sentinel hidden); switch to the chapter map
to see the Thundertree / Wyvern Tor stage fork on `c3.png`. Select chapter,
stage, step and view (world map, chapter map or stage route) to inspect every
authored background (`global`, `c1`–`c4`, `c1.s1`–`c4.s3`); the header shows the
background key in use, or the generic SVG fallback if an image is missing. Query
parameters `?chapter=&stage=&step=&level=world|overview|stage` select the same
state directly.
