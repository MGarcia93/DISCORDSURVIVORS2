# Mage sprite set

Six battle states traced from the user-provided tactical reference sheet: `idle`, `selected`,
`prepare`, `attack`, `hurt` and `dead`.

- Shared canvas: `135x95`, feet baseline at `y=88`, body centre at `x=67`.
- Pixel art emitted as crisp `<rect>` runs with `shape-rendering="crispEdges"`.
- Presentation only: the files carry no combat rules or statistics.

Provenance: derived from the reference image supplied by the project owner, not from a third-party
asset pack. The tactical board now maps allies to procedural pixel-art SVG built from named body
parts (`web/battleSprites.ts`) and generates its walk poses from those parts; this mage set remains
a reference/preview asset until approved per-character pose sheets exist.
