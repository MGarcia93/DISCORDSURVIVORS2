# Mobile game viewport
Objective: portable-console presentation without changing combat rules, artwork, or desktop composition. Branch: `feat/mobile-game-viewport` (base `710ad09`).
Delivery: ask-on-risk → feature-branch-chain (user selected); forecast 650–900 authored lines; no publishing. Runners: Vitest, Playwright, TypeScript, Vite. Engram mirror uses `odd/mobile-game-viewport/tasks`.

## Specs
- S1: "Mantener el diseño, distribución y comportamiento actuales." "Conservar la resolución dinámica." "No introducir barras negras innecesarias." "Mantener los controles mediante mouse y teclado." Check desktop geometry, navigation, and existing tactical behavior.
- S2: "Utilizar una resolución virtual de referencia, inicialmente 1280 × 720." "Escalar proporcionalmente toda la interfaz." "Centrar el juego en el espacio disponible." "Utilizar bandas negras únicamente cuando sean necesarias para conservar las proporciones." "El sistema debe contemplar tanto el canvas como los componentes HTML que forman parte de la interfaz." Check common frame, safe areas, and equal-axis scale.
- S3: "Evitar escalados independientes en los ejes X e Y." "Garantizar que la selección de casillas coincida con su posición visual." "Resolver correctamente los cambios de orientación sin reiniciar la partida." Check resize, real cell interaction, and unchanged turn/unit state across rotation.
- S4: "Aplicar el sistema global a todas las pantallas:" "No crear versiones independientes de cada pantalla para PC y móviles." "Primero comprobar si el escalado global resuelve los problemas actuales. Realizar ajustes particulares únicamente cuando sean necesarios." Check existing menu, chapter/stage/step maps, narrative, battle, result/rest, and item/status menus. Character selection is not currently implemented and is not added by this work.
- S5: "Permitir seleccionar casillas, personajes y habilidades mediante toque." "Adaptar las acciones que actualmente dependen del hover." "Permitir desplazamiento de cámara mediante arrastre." "Evitar el scroll y zoom accidental del navegador dentro del juego." Check real touch taps, drag/cancel, and preview without changing desktop click semantics. Assumption: touch ability aim is previewed on first tap and confirmed explicitly; movement stays one tap.
- S6: "Priorizar la orientación horizontal." "Solicitar pantalla completa al presionar Jugar." "Intentar bloquear la orientación horizontal cuando el navegador lo permita." "Mostrar un aviso para girar el dispositivo si está en vertical." "Utilizar `100dvh` para gestionar la altura disponible cuando no se pueda activar fullscreen." Check request during start/load gesture, rejection/unsupported fallback, rotate overlay without remounting. Assumption: vertical notice blocks interaction, not session/domain timers.
- S7: "Incorporar soporte PWA para permitir instalar el juego y ejecutarlo sin la barra de direcciones del navegador." Installation metadata and existing artwork only; offline is not requested or promised. Verify built manifest/icon and standalone mode metadata.
- S8: "No modificar la lógica de combate." "No modificar los recursos gráficos." "No duplicar componentes." "No rediseñar la interfaz innecesariamente." "Priorizar una solución centralizada, reutilizable y extensible." Preserve pre-existing dirty changes and assets; no new combat/content/persistence behavior.

## Tasks
- T1 [S1–S4,S8] inline — complete — viewport and canvas regressions RED → GREEN; independent desktop differential passed. Risk: item 3 (shared presentation/input used by desktop). Commit `3b6cdc3` (with T2); native assessment high, candidate review explicitly declined.
- T2 [S5,S8] inline — complete — touch preview/map-exit RED → GREEN; independent state-hash and touch probes passed. Risk: item 3 (shared tactical input). Commit `3b6cdc3` (with T1); isolated index snapshot web typecheck and 11 browser cases passed; native candidate review explicitly declined.
- T3 [S2,S6–S8] inline — complete — fullscreen/manifest RED → GREEN; built-resource and exact-artwork probes passed. Risk: item 5 (published web build assets). Commit `8caf969`; isolated snapshot unit/type/build checks passed and 14 selected browser cases passed across initial run and one targeted harness correction; native candidate review explicitly declined.
- T4 [S1–S8] delegated verification — complete, no candidate-caused blockers — 9/9 independent probes, each spec met within emulated-browser scope; physical-device checks unverified. Commit N/A.

## Log
- L1 User original request (verbatim):

```text
mira en movil se ve horrrible y fui viendo y me dio esto no es la verdad absoluta si enonctras dudas o problemas decime # Adaptación móvil — Discord Survivors 2

## Objetivo

Adaptar el juego a dispositivos móviles manteniendo la experiencia visual actual de PC.

El juego toma como referencia Final Fantasy Tactics Advance, por lo que en móviles debe comportarse como un videojuego de consola portátil, no como una página web responsive tradicional.

## Modo escritorio

- Mantener el diseño, distribución y comportamiento actuales.
- Conservar la resolución dinámica.
- Aprovechar el espacio disponible de la ventana.
- No introducir barras negras innecesarias.
- Mantener los controles mediante mouse y teclado.

## Modo móvil

- Priorizar la orientación horizontal.
- Solicitar pantalla completa al presionar Jugar.
- Intentar bloquear la orientación horizontal cuando el navegador lo permita.
- Mostrar un aviso para girar el dispositivo si está en vertical.
- Utilizar una resolución virtual de referencia, inicialmente 1280 × 720.
- Escalar proporcionalmente toda la interfaz.
- Centrar el juego en el espacio disponible.
- Utilizar bandas negras únicamente cuando sean necesarias para conservar las proporciones.

## GameViewport

Implementar un contenedor global responsable de gestionar:

- Dimensiones disponibles.
- Resolución virtual.
- Factor de escala.
- Orientación.
- Pantalla completa.
- Cambios de tamaño de ventana.
- Áreas seguras del dispositivo.

En móviles, calcular el factor de escala mediante:

const scale = Math.min(
    availableWidth / virtualWidth,
    availableHeight / virtualHeight
);

Aplicar el mismo factor a ambos ejes.

El sistema debe contemplar tanto el canvas como los componentes HTML que forman parte de la interfaz.

## Canvas y renderizado

Actualmente se observa que los sprites y el tablero isométrico se deforman al cambiar la orientación del celular.

- Revisar la diferencia entre la resolución interna del canvas y su tamaño visual.
- Evitar escalados independientes en los ejes X e Y.
- Mantener las proporciones originales de sprites, tiles y tablero.
- Corregir las coordenadas de interacción considerando el factor de escala.
- Garantizar que la selección de casillas coincida con su posición visual.
- Resolver correctamente los cambios de orientación sin reiniciar la partida.

## Interfaz

Aplicar el sistema global a todas las pantallas:

- Menú principal.
- Selección de personajes.
- Mapa de capítulos.
- Mapa de stages y steps.
- Cinemáticas.
- Combate táctico.
- Menús de acciones.
- Inventario y estadísticas.
- Futuras pantallas.

No crear versiones independientes de cada pantalla para PC y móviles.

Primero comprobar si el escalado global resuelve los problemas actuales. Realizar ajustes particulares únicamente cuando sean necesarios.

## Controles táctiles

- Permitir seleccionar casillas, personajes y habilidades mediante toque.
- Adaptar las acciones que actualmente dependen del hover.
- Permitir desplazamiento de cámara mediante arrastre.
- Evitar el scroll y zoom accidental del navegador dentro del juego.

## Pantalla completa y PWA

- Implementar Fullscreen API.
- Gestionar las restricciones de orientación y fullscreen según el navegador.
- Utilizar `100dvh` para gestionar la altura disponible cuando no se pueda activar fullscreen.
- Incorporar soporte PWA para permitir instalar el juego y ejecutarlo sin la barra de direcciones del navegador.

## Criterios de aceptación

- La experiencia de escritorio conserva su diseño actual.
- Los sprites no se deforman en ninguna orientación.
- Los paneles no se superponen incorrectamente.
- Las cinemáticas muestran correctamente personajes, textos y botones.
- Todas las pantallas son accesibles en móvil horizontal.
- Las interacciones táctiles coinciden con las posiciones visuales.
- Cambiar de orientación no provoca pérdida de progreso.
- No existe scroll general de la página durante el juego.

## Restricciones

- No modificar la lógica de combate.
- No modificar los recursos gráficos.
- No duplicar componentes.
- No rediseñar la interfaz innecesariamente.
- Revisar la arquitectura y tecnología existente antes de implementar la solución.
- Priorizar una solución centralizada, reutilizable y extensible.
```
- L2 2026-12-01: User authorized implementation with "mandale", after proposed stages: viewport/canvas; screen/touch adjustments; fullscreen/PWA without offline by default.
- L3: Read-only audit found Canvas 2D (not Phaser), one-time dimensions and CSS stretch, two app roots, viewport-relative CSS and fixed overlays. Hit testing already converts visual to logical coordinates. No browser reproduction yet.
- L4: Preserve pre-existing tracked changes in `web/tactical/screen.ts`, `tests/browser/tacticalBattle.e2e.ts`, `tests/browser/tacticalPlay.ts`, plus untracked tileset source/assets/tests. Initial snapshot: `/tmp/opencode/mobile-viewport.TXwayh`. New feature branch starts at current `710ad09`; no reset/checkout of human work.
- L5: Routes remain inline because no independent parallel writer units or context backstop applies. Long suites and independent high-risk verification delegate. RDD is on (global); candidate consent remains separate.
- L6: Observed RED: canvas axis-scale mismatch 0.2197 after desktop resize; portable frame/rotate notice absent. Touch target had no explicit confirmation and map mode had no touch exit. Fullscreen and manifest tests failed before implementation.
- L7: Implemented shared frame, safe-area containment, coarse-pointer mobile detection, frame-relative CSS/container breakpoints, per-instance canvas dimensions with ResizeObserver, pointer capture/cancellation, touch-only preview/confirm, cancellation and map exit controls, start/load fullscreen gesture and graceful lock failure. Installation metadata reuses existing portrait in a square SVG without changing any source artwork; no offline cache.
- L8: Focused final check: 9/9 new Playwright tests passed; `npm run typecheck:web` passed. Fixed test-only innerText/textContent mismatch and made independent geometry reference use an off-board zero-elevation point. Existing port 4173 became occupied, so tests use external scratch configuration and isolated localhost port 4187; did not stop any existing server.
- L9: Other concurrent tileset work is appearing in the shared checkout (`app.ts`, `fixtures.ts`, tactical renderer/entry, environments and assets). Preserve it; no whole-file staging of shared tactical files. Commits and reviewed candidate must not include unrelated changes. Full suite, differential checks, independent verification and native assessment remain pending.
- L10: Closure checks observed by command worker: `npm test` 697/697 pass (76 files); `npm run typecheck:web` pass; Vite build pass with manifest/icon linked from all four built HTML entries; Playwright 82/83 pass in 7 minutes, including all nine mobile regressions. `npm run typecheck` has 17 diagnostics; existing campaignLayout full-height test fails at dialogue panel y-difference 683.609375px.
- L11: Baseline reproduction in `/tmp/opencode/mobile-baseline.pr1BRt` (archive 710ad09 + initial dirty patch, node_modules link and original untracked metadata link): same layout test fails with exactly 683.609375px difference; root typecheck log is byte-identical to changed version (17 diagnostics). These are confirmed existing failures, not fixes authorized by this feature. Parent reran the baseline probe; no source correction warranted.
- L12: Independent `gentle-ai-verify` used fresh scratch `/tmp/opencode/mobile-verifier.3wv1MW`: 9/9 probes pass, no candidate-caused blockers. Desktop geometry/control outputs match baseline at 1440×1000, 1100×650, 390×844; rejected/cancelled actions and rotation preserve SHA-256 state/save hashes. Actual mobile fixture traversal, item/status/result/rest controls, safe padding, touch/pinch behavior, display fallbacks and built resources checked. All S1–S8 met in browser-emulated scope. Parent spot-check `npm run typecheck:web` passed again.
- L13: Physical-device installation, native fullscreen/orientation permission, browser chrome and real notches remain unverified. No device or remote access authorized. New focused test suite and independent proof are not a substitute for a phone acceptance check.
- L14: Needs coordination before commits/review: concurrent tileset code was inserted even inside the mobile resize function, and both tasks change `screen.ts` / `tactical-battle.ts`. Do not whole-file stage or freeze a mixed review candidate. No commits, push, PR, review START, or native approval claimed. Delivery strategy ask-on-risk remains unselected for the >400-line feature and must be resolved before the next commit. Independent scratch regression bundle is retained for selective integration, not automatically copied wholesale.
- L15 2026-12-01: User clarification (verbatim): "mo en otro". Understood in response to the checkout question as the tileset task running elsewhere, not active work in this checkout. Git branch/status/diff statistics here remain unchanged since verification. Remove the wait-on-other-task assumption; retain unrelated dirty tileset changes and isolate only mobile hunks. No permission to commit unrelated tileset changes is inferred. Before the next work-unit commit, resolve the already-recorded >400-line delivery strategy; no remote publishing is authorized.
- L16: User selected "Rama de feature (recomendado)": feature-branch-chain, no push or PR. One slicing pass: first coherent unit is the portable viewport + touch controls (T1/T2, same presentation/input lifetime); second is fullscreen + installation (T3, build surface). Keep source/tests/docs together; do not split shared renderer merely to meet an advisory line count. Retain the best coherent split and report actual slice sizes before any future PR.
- L17: Integrate two readable regression probes derived from independent verification (asymmetric safe areas/campaign save hash, off-board/cancel/map state hashes). Remove the mobile hit-test regression's hardcoded tile-art dimensions so an isolated mobile commit does not depend on unrelated dirty geometry changes. No production behavior changed after independent verification.
- L18: First unit `3b6cdc3`: 485 additions + 49 deletions = 534 authored lines, T1/T2 with tests and docs. One honest slicing pass retained a coherent playable viewport/input unit rather than artificial renderer splits; a future PR for this unit needs a size-exception recommendation or maintainer-approved review boundary. No PR created. Selective index construction excluded all atlas imports, tile geometry changes and forest demo hooks. Fresh index snapshot `/tmp/opencode/mobile-core.AQT3bl`: web typecheck and all 11 selected browser cases passed (8 mobile + 3 original tactical), proving independence from dirty tilesets.
- L19: Native assessment over `710ad09..3b6cdc3` escalated item 3, high/review_due. Explicit untracked exclusion required canonical inventory; no unrelated files were selected. Exact preflight/start candidate `sha256:149fc40b00bf9e52373b9ef520da6bbc48a67b17139b5c16f7ff23f615165f3b`, lineage `review-9a27d8a4916f3269`. User chose "Omitir esta vez"; exact provider invocation returned `action: declined`, `consent: declined_this_candidate`, matching target. No review record/receipt claimed and global review mode unchanged. T3 will use `3b6cdc3` as its separate unit base, not re-offer the declined T1/T2 candidate.
- L20: Second unit `8caf969`: 155 additions + 4 deletions = 159 authored lines (cumulative 693 excluding tracking document), fullscreen/landscape attempts, PWA build metadata and documented limitations. Isolated index snapshot `/tmp/opencode/mobile-install.sVbOvZ` passed 696 unit tests (one unrelated uncommitted test excluded), web typecheck and web build. Browser run passed 13/14; remaining new safe-area test tried to resize a real fullscreen Chromium window and hit a CDP Browser.setWindowBounds restriction. One test-only correction makes that rotation probe explicitly use rejected-fullscreen fallback, matching the independent verifier's isolation; targeted recheck passed, as did parent web typecheck. No production correction or second sweep. All 14 selected cases have observed passing results; real-device fullscreen/rotation remains unverified.
- L21: Both source commits contain only mobile changes; remaining dirty renderer/entry/app/tests/tileset assets are preserved unrelated work. Source normalization has no configured mutating formatter; diff checks passed before both commits. No push/PR. Final tracking-document commit and T3 consent remain pending.
- L22 2026-12-02: Native assessment over `3b6cdc3..8caf969`, item 5 escalated, high/review_due. Exact preflight candidate `sha256:569703a1ae5295096003702fe547a31886d23e54962dd44963751bf72e05352e`, lineage `review-24bf8f793706e716`, lenses risk/resilience/readability. User again chose "Omitir esta vez"; exact provider invocation returned `action: declined`, `consent: declined_this_candidate`, matching target. No review record/receipt claimed; global mode untouched. Unrelated untracked files were excluded, never selected. Feature implementation and its declared checks are closed; delivery (push/PR) remains a separate human decision under ordinary repository policy.
- L23 2026-12-02: User reported on device that the Party/Log panel covered the action menu. Reproduced with a full log at 844×390, 915×412, 740×360 and 1280×600: panel↔menu overlap 3227–7639 px² and panel z-index 6 painted above menu z-index 3. Root cause: `.tactical-menu` and `.tactical-unit-card` each declared `z-index` twice (6 then 3), so the later declaration won. Fix: single coherent stacking (panel 4, unit card 6, menu 7, aim and map controls 8) plus a portable-only panel height cap of 45 logical vh that keeps the click-through panel clear of the menu; the panel keeps `overflow:auto`. Added a browser regression with eight log entries at three phone sizes asserting zero overlap and menu stacking above. Observed after fix: 16/16 mobile and tactical browser cases, web typecheck and web build pass; screenshot confirms the panel ends above the menu. Desktop composition and combat logic untouched.
