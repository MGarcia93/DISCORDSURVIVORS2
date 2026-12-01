# Mobile play without a separate interface

Touch-primary devices use one 1280 × 720 game frame, uniformly scaled to the safe
available area. Desktop windows keep their dynamic layout. Combat rules, saves,
characters, and artwork are unchanged.

## Playing

1. Open the game in landscape. In portrait, a rotation notice blocks controls
   without replacing the screen or resetting the run.
2. Start a fixture or load a slot. The game fits the available `100dvh` area.
3. Tap menu actions and highlighted movement cells. For abilities, tap a target
   to preview the area, then **Confirm target**, or **Cancel**. Mouse targeting
   still executes with one click; hover, keyboard, and context-menu cancellation
   remain available.
4. Drag the board to pan; **Center** restores the camera. **Map** hides the HUD;
   **Return to battle** restores it without requiring a keyboard.

Page scrolling and pinch zoom are disabled inside the portable game. Map routes,
long text, and menus can still scroll internally where needed.

## Extending the interface

`gameViewport.ts` owns the physical viewport and its logical `.game-frame`.
Mount future screen roots inside that frame. Use frame-relative sizing or
`--game-vw` / `--game-vh`, and `@container game-frame` for layout breakpoints;
physical viewport units/media queries must not shrink a logical mobile screen
before it is scaled again. Existing desktop breakpoints use the same frame size.

Canvas layout pixels and drawing coordinates remain logical. The tactical
`ResizeObserver` resizes its backing store from untransformed layout dimensions;
pointer coordinates already convert the visual bounding rectangle to logical
coordinates. Do not divide pointer positions by the outer scale a second time.

## Verification

```sh
npm run typecheck:web
npm run build:web
npm test
npm run test:browser
```

The mobile browser regressions cover landscape sizing, rotation continuity,
canvas proportions, touch hit testing, drag/cancel, target preview, mouse
compatibility, safe areas, and unchanged state after cancelled commands. Device
testing is still needed for notches and browser chrome.
