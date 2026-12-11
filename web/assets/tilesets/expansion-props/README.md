# Environment expansion art

Open **[/dev/environment-art.html](../../../dev/environment-art.html)** on the development server to inspect the new pieces with the four approved character sheets. This standalone page is not a production build entry and does not change the Dev hub, campaign or saves.

## Contents

| Frames | Intended scene | Composition |
| --- | --- | --- |
| `waterwheel_x`, `waterwheel_y` | M47 foundry | Large rim, paddles, eight spokes, axle, supports and base |
| `bunk_x`, `bunk_y` | M45/M46 barracks | Two mattresses, blankets, pillows, posts, rails and ladder |
| `bridge_deck` | M26 stone bridge | One 128×64 diamond with a shallow stone fascia |
| `bridge_arch_x`, `bridge_arch_y` | M26 stone bridge | Two-cell stone arch underneath the deck, with transparent opening |
| `bridge_parapet_x`, `bridge_parapet_y` | M26 stone bridge | Separate stone railing along one cell edge |

Nine frames, each 512×512, in a 1536×1536 transparent PNG. The anchor is `(256,320)`, tile projection is 128×64 and elevation step is 32. X/Y orientations are authored from world-space geometry, not a screen-space rotation.

## Scale and joins

- Preview actors use `0.52 × cameraZoom`, matching the battle sheet-rendering ratio. Scene artwork uses the same camera zoom. The preview does not resize or replace character assets.
- The page measures alpha bounds of idle sprites, excluding transparent margins but **including equipment**. These are not anatomical body measurements; visually inspect head/feet, doors and furniture proportions.
- The bridge demonstration assembles four-by-two deck cells, arches at two-cell intervals and separate rails. Neighboring top diamonds share an edge. Rails are drawn separately so the deck is not an oversized blocking prop.
- Frame `contentBounds` is measured from rendered alpha, not guessed from frame size. Native scale and both battle zoom limits are available without CSS shrink-to-fit; narrow windows scroll.
- Guide colors: gold anchors, purple image bounds, orange suggested blocking footprints, green deck surfaces and actor feet.

## Geometry is a future authoring contract

`footprint`, `walkSurface` and `topCorners` describe intended placement. They do **not** register collision, movement, line of sight or a new map format. A future map must author actual ground cells and blocking footprints explicitly using existing content APIs.

The deck anchor is its walking plane. Arches extend below that plane and are support artwork, not a walkable level or an automatic ground-level blocker. Bunks and the wheel are solid scenery, not climbable furniture. Parapets occupy boundary geometry; do not mark the whole deck cell blocked simply because the rail's `blocksMovement` hint is true.

No under-bridge traversal, machinery animation, new battle rules, campaign-map replacement or shared pack registration is included. These assets are not yet wired into the 50 encounters.

## Rebuild and checks

Run `node scripts/author-expansion-props.mjs` from the repository. It writes only `expansion_props.png` and `expansion_props.json` in this directory. It uses the installed Playwright Chromium rasterizer; no new dependency is required. Fixed geometry and seeded texture marks are reproducible within the same browser version; browser upgrades may change PNG bytes.

The authoring source is programmatic geometry and color/texture marks, not hand-painted art or a reused image of a winch, bedroll or wooden bridge. The style is simpler than the supplied painted atlas; visual acceptance remains a separate decision.

Focused checks: `npm test -- tests/expansionProps.test.ts`, `npm run typecheck:web`, and `npm run test:browser -- tests/browser/environmentArt.e2e.ts`. Browser captures cover both orientations, original actors, joins, clipping, scale, guides and unchanged storage. Functional checks do not constitute artistic approval.
