# Phandalin V7 development scene

Open `/dev/phandalin.html`, or choose **Phandalin V7** from the Dev hub/navigation.
This is an isolated development page, not a replacement campaign encounter.
Like the other Dev pages, it is served by the development server, not included
in the production build inputs.

Choose **Walk with**, click the scene, then use WASD or arrow keys. All four
existing heroes are present; only the selected hero moves. Positions stay in
page memory. **Reset preview** returns the cast to free entrance cells.
**Show characters** can be disabled to inspect the original scene alone;
**Walkable grid** and **Zoom** help inspect its authored routes.

The three source files below were copied unchanged from the user-provided
`phandalin_v7_tiles_only` package. External originals remain untouched.

| File | SHA-256 |
| --- | --- |
| `map.json` | `214690070421ecf86298ff1b9a733fdfb5c518824dcea1c3ffaac7a549607e21` |
| `tiles.json` | `d1e984292abaf0bc1dbd69434c3cf8e292d89ac7144d18b2b7a19fad3b914458` |
| `tiles.png` | `cc21685321e54f0d688686433b440853961cc89a04b48b20b0b843fb00471f05` |

The 478 placements retain their exact crops, anchors, layers, scale and dx/dy.
Only the 126 authored walkable cells and reciprocal neighbor links allow movement.
Pitched roofs remain blocked; wall artwork does not create an interior or a
second floor. This preview does not change kits, combat rules, saves or the
50 canonical encounters. Actors may share a cell here; this is not combat.

Checks: `npm test -- tests/phandalinMap.test.ts` and
`npm run test:browser -- tests/browser/phandalin.e2e.ts tests/browser/devHub.e2e.ts`.
Inspect captures of the entrance, upper street and narrower viewport before
judging visual quality. Passing movement tests is not visual approval.
