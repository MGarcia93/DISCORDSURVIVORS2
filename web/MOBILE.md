# Mobile play without a separate interface

Touch-primary devices use one 1280 × 720 game frame, uniformly scaled to the safe
available area. Desktop windows keep their dynamic layout. Combat rules, saves,
characters, and artwork are unchanged.

## Playing

1. Open the game in landscape. In portrait, a rotation notice blocks controls
   without replacing the screen or resetting the run. Choose **Play rotated** to
   play anyway when the device rotation is locked: the landscape frame turns to
   fill the portrait screen, and touch input follows the rotation. Turning the
   device back to landscape restores the normal view.
2. Start a fixture or load a slot. On mobile, that gesture requests fullscreen,
   then attempts landscape lock. Unsupported or denied APIs do not block play;
   the viewport uses `100dvh` instead.
3. Tap menu actions and highlighted movement cells. For abilities, tap a target
   to preview the area, then **Confirm target**, or **Cancel**. Mouse targeting
   still executes with one click; hover, keyboard, and context-menu cancellation
   remain available.
4. Drag the board to pan; **Center** restores the camera. **Map** hides the HUD;
   **Return to battle** restores it without requiring a keyboard.

Page scrolling and pinch zoom are disabled inside the portable game. Map routes,
long text, and menus can still scroll internally where needed.

## Installation and browser limits

- On a deployed HTTPS origin, use the browser's install / Add to Home Screen
  action. The manifest requests standalone display and landscape. Installation
  UI and orientation/fullscreen support vary by browser; iOS may require manual
  rotation and Home Screen launch rather than browser fullscreen.
- The app icon proportionally reuses an existing portrait, without changing the
  source image. Vite serves and builds the manifest and embedded SVG icon.
- Installation is **not offline support**. No service worker, asset cache,
  install prompt interception, or new save format is introduced. Loading still
  needs connectivity.
- Fullscreen denial has a working landscape fallback. Browser chrome and device
  safe areas may reduce available space; unused space is black only in portable
  mode. Rotating does not remount the current screen.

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
compatibility, fullscreen rejection, and manifest/icon delivery. Device testing
is still needed for actual installation, notches, browser chrome, and native
fullscreen/orientation permissions; emulated APIs do not prove those behaviors.
