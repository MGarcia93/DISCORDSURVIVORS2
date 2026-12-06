# Story-driven battle map redesign
Objective: implement story-aligned locations, playable elevation and varied deployments for fights 2–50; preserve fight 1. Branch: `feat/story-map-redesign`; baseline: `42babd895160074e0ebef98667934bff1500ba07`.
Delivery: `ask-on-risk`, `feature-branch-chain` (user selected); forecast 1,500–2,500 authored changed lines plus generated map data. Runners: Vitest, TypeScript and Playwright; RDD on (global).

## Specs

### S1 — Scope and preserved first fight
User: "si yo palantaria mas a repensasar todos con la histio y ver donde cambiar el primer mapa de la priemra pelea me parece correcto pero ya lso otros no".
Implementation authorized by "si" in response to "¿Arranco a implementar el rediseño de las peleas 2–50 con estos criterios, dejando la primera intacta?".
Preserve `data/maps/c1/road-ambush.json`, encounter `c1-s1-ambush`, its terrain, deployment and chest behavior. Keep encounter identities, combatants, abilities, story and progression unchanged. Check baseline hashes and first-fight public composition.

### S2 — Narrative locations and recognizable approaches
User: "si ademas sie stpamos en el la batalla antes de entrar a la cueva o castillo que pasresca que estamos ahi no en un plano cualquiera o cosas asi por eso esteo que que te pase ya tira mas a eos poer no tiene que ser el  final si necesitas algun tile mas decimelo o si queres hacelo vos".
Use the authored scene to choose exterior/interior and landmarks. Show the castle or cave at its approach, not a generic board. Correct street/interior, Nothic cavern and road/castle map mismatches. Check all encounter-to-location assignments and representative visual captures.

### S3 — Meaningful elevation and varied deployment
User: "y fijate si hgregas elevaciones porque por ejemplo pelea en la ciudad nopuede ser que no halla elevaciones enboscada de los aldrones*sindicalista".
User: "si  porque estan mas basado a lo que pasa en cada unon como por eejemloo que aparesca el castilolo que eaparezaca la cueva que no sea siepre de dera a izaquierda sino que capaz< de arrivba a a abjo o de abajo a rriba o en diagonales".
Design terrain, heights and both sides' starting cells together, varying approach direction according to the scene. Verify free, unique spawns and reachable routes using the existing movement rules. Do not add automatic combat bonuses for height.

### S4 — References and environment assets
User: "\\wsl.localhost\Ubuntu-24.04\home\max\ds2_50_mapas_v3 mira estos como referencias y fijate que ahi mas tileset que agrege".
Use `/home/max/ds2_50_mapas_v3` as visual/layout references, not final maps or runtime assets. Integrate the supplied `ds2_architecture.png/json` environment atlas, preserving the user's source files. Prefer existing assets; additional environment tiles are authorized if needed. Preserve approved characters and HUD. Check asset equality, atlas frame resolution, footprints, drawing and clipping.

### S5 — Compatibility and proof
The requested redesign must retain the first fight and unrelated existing fixture behavior. Add optional map/atlas capabilities rather than silently changing legacy inputs. Observe RED → GREEN for deterministic rules; run focused tests and applicable suite. Independently verify shared renderer/content-contract changes (Risk item 3). Functional tests do not replace visual inspection; disclose pending visual approval.

### S6 — Development encounter preview
User: "che podes poner en el dev los bichos donde apareceb y los personajes".
Show actual encounter allies and enemies at authored starting cells in the development map viewer. Allow choosing among encounters sharing a map; keep the manual sandbox available. Use exact character sprite references and clearly mark missing/provisional enemy art rather than substitute other creatures. The viewer must not change battle data or saves.

## Tasks

- T1 [S1,S4,S5] inline; complete — optional architecture atlas, explicit map props, shared painter/sandbox integration, regression tests and schema docs. Risk: item 3 (shared renderer and map consumers). Commit: `6968bb7`; independent verifier passed; native review declined for this candidate.
- T2 [S1,S2,S3,S4,S5] inline; partial, needs scope decision on pre-existing dead-party preparation bug — chapter 1 fights 2–10, cave approach and interior variants, deployments and loot invariants. Risk: none for current map/authoring changes; any battle-preparation fix would be item 3. Commit: pending.
- T3 [S2,S3,S4,S5] inline; pending — chapter 2 fights 11–23, city streets, Tresendar approach/interiors, Nothic cavern and deployments. Risk: assess actual diff. Commit: pending.
- T4 [S2,S3,S4,S5] inline; pending — chapter 3 fights 24–41, stream/bridge/outpost, castle, ruins/dragon, Wyvern Tor and mine road. Risk: assess actual diff. Commit: pending.
- T5 [S2,S3,S4,S5] inline; pending — chapter 4 fights 42–50, mine rooms, forge, Mormesk and temple with deployments. Risk: assess actual diff. Commit: pending.
- T6 [S1–S5] inline checks plus independent verifier; pending — all-fight composition/connectivity, baseline differential checks, representative visual captures and bounded review. Risk: item 3. Commit: pending.
- T7 [S6] inline; verified, commit pending — actual encounter deployment preview, shared-map selector, honest missing-art markers and manual-mode preservation. Small contained dev-only addition; no writer or independent-verifier trigger. Risk: none. Commit: pending.

## Log

### L1 — Original redesign request
"si yo palantaria mas a repensasar todos con la histio y ver donde cambiar el primer mapa de la priemra pelea me parece correcto pero ya lso otros no"

### L2 — Scope clarification
"no solo esos pero esos son lso que se me viene a la mente de utima dame todas las peleas que ahi en una lsita para ver que mapas ahi que ahcer"

### L3 — References and later requirements
S2–S4 preserve the user's subsequent clarification verbatim. Latest authorization: "si" to implementation of fights 2–50 with fight 1 intact.

### L4 — Exploration and baseline
- 50 encounter definitions share 22 maps; all currently used map cells have elevation 0. First fight is `c1-s1-ambush` using `c1.road-ambush` (12×10), with chest at (5,4).
- Six runtime terrain/props packs exist. Supplied architecture atlas has 36 frames and is not registered. Source JSON/PNG are pre-existing untracked user files, not disposable scratch.
- V3 reference JSON is not directly importable. It has tile arrays, explicit heights and mixed environment decorations; runtime uses rows/legend and one terrain pack. Reference heights span 0–3; 48 maps contain height 1.
- Narrative spot checks: C2 stage02 venganza_redbrands line 7 is a city street; C2 stage03 nothic line 7 is a cavern with a deep central fissure; C3 stage04 mercenaries line 13 is a road. Do not infer location from misleading encounter IDs or blindly copy reference mismatches.
- Existing board movement limits height delta by unit.maxStep; architecture visuals do not create collision or traversal. Collision must be authored separately from presentation footprints.
- Route: direct inline implementation. A read-only explorer compressed the integration map because it exceeded the inline evidence budget. No writer trigger holds; infrastructure and map deliveries are dependent, not parallel writer units.
- Default branch was `master`; created `feat/story-map-redesign` from the baseline above. No tracked user changes. RDD mode observed on, global source.

### L5 — Verification plan
- T1 focused RED/GREEN tests: map decoder, atlas resolution/painter, existing fixture compatibility. Reuse existing `loadBattleMap`, `atlasPack`, `drawAtlasFrame`, depth ordering and movement helpers.
- Per-chapter focused checks: `npx vitest run tests/storyBattleMaps.test.ts tests/storyBattleLoot.test.ts tests/campaignContent.test.ts tests/tilesetPacks.test.ts` plus new regression tests.
- Feature-end suite/build forecast before launch; run once through a fresh command worker if long: `npm test`, `npm run typecheck`, `npm run typecheck:web`, `npm run build:web`.
- Representative browser checks and captures for city, cave approach, castle approach, Nothic and forge/temple. Existing fixture checks include `tests/browser/firstStage.e2e.ts` and `tests/browser/tileset.e2e.ts`.
- Independent verifier receives this entire document and baseline, probes immutable baseline/current copies in system scratch, validates first-fight equality, all 50 compositions, reachable deployments, architecture rendering and unrelated fixture behavior. No test artifacts in workspace.
- Normalization precedes functional verification and candidate review. Run `git diff --check`; no source-mutating normalizer after native review START.
- Review boundary starts at baseline; assess each work-unit commit and follow native risk/consent transitions. No push, PR or merge is authorized.

### L6 — Pending delivery decision
Forecast exceeds about 400 authored lines. Ask once for `stacked-to-main` versus `feature-branch-chain` before the first implementation commit. This determines local slice boundaries only; remote publication still requires separate authorization.
Engram mirror topic: `odd/story-map-redesign/tasks`; local locator: `odd/tasks/story-map-redesign.md`.

### L7 — Delivery choice
User selected "Conjunto al final (recomendado)": `feature-branch-chain`. Keep reviewable local work units; no remote publication authorized. T1 started. Mirror update pending until T1 checkpoint.

### L8 — T1 implementation and observed proof
- Added optional explicit map props with validated atlas/layer/visual footprint, preserving legacy legend output and input bytes. Architecture is opt-in via `withArchitecture`, not added to original pack objects. Shared screen and sandbox resolve the separate image channel; collision remains authored in terrain.
- Supplied PNG/JSON copied unchanged into production assets; user source files preserved. Original fixtures retain the exact public-controller baseline hash and first-fight composition. No map or encounter changed in T1.
- RED: five new architecture tests failed before implementation. GREEN: 20 focused tests and web typecheck passed. Initial global atlas attachment changed fixture serialization; corrected to optional opt-in before full verification.
- External command checks: `npm test` 119 files / 941 tests passed; both typechecks and web build passed; 14 legacy browser tests passed. New architecture browser probe initially used the wrong module URL, corrected, targeted recheck passed.
- Independent verifier reproduced sandbox architecture clipping (frame y=-196). One correction batch added exact framing and its browser regression; bounded recheck passed web typecheck and the unchanged clipping assertions. Original sandbox framing calculations remain intact for legacy maps. No remaining T1 verifier blocker.
- Parent spot check: `npx vitest run tests/architectureProps.test.ts` passed 5 tests in the independent scratch candidate after the final correction.
- User selected "Mantener la restricción y devolver al padre la adaptación de los comandos/configuración para cachés externas." All later checks use external snapshots with real external node_modules/cache directories, not a whole node_modules symlink. No source configuration or dependency changes needed.
- Retained scratch for active proof/captures: `/tmp/opencode/story-map-verification.JiNSu2`, `/tmp/opencode/t1-verify-t2JwQP`. Parent cleanup due after evidence use.
- T1 is a cohesive shared-contract unit; supplied atlas descriptor/image copies are imported asset data, not authored code. Keep this high-risk unit separate from chapter edits even if its authored diff exceeds the advisory slice size.
- Remaining: native commit assessment/review as applicable; T2–T5 implementation; final representative map approval. Risk: item 3 (shared renderer and map consumer compatibility).

### L9 — T1 commit and native review choice
T1 commit `6968bb7`: 495 authored additions/deletions including tracking/docs, plus 5,394 supplied atlas JSON lines and image copies. Native assessment high (explicit item 3 escalation); review due. User selected "Omitir esta vez"; exact native decline returned `action: declined`, `consent: declined_this_candidate`, target `sha256:45068dca6eed6c29a3fe60b4d6c72a26712646549d9f5c07bf852f6076b10401`. No review record or approval claimed; future review remains enabled. This unit remains separate from chapter content. T2 now in progress; mirror update due at checkpoint.

### L10 — T2 current implementation and open proof
- Added offline curated chapter-one authoring recipes and deterministic `--check` mode. Nine encounters now have distinct location geometry, explicit architecture, connected step-1 elevations and four deployment directions. Added a separate Sildar chamber. First ambush hash, deployment and chest are unchanged; later two chest positions are unchanged. No combatant identities, kits or counts changed.
- RED: redesign tests failed on missing elevations/architecture; they also exposed a previously disconnected open pocket in the old Klarg map. GREEN after authoring: 5 focused files / 13 tests, web typecheck and deterministic authoring check passed in an external snapshot.
- Browser: 2 passed, 1 failed across firstStage/storyMaps; cave approach capture shows the authored cave mouth and enclosing rock art. Full first-stage traversal failed opening step 4 (no dialogue continue; banner `ineligible: Unknown combatant`). No test assertion was weakened to hide it.
- Separate differential probe: initialize valid story resources; mark ally-1 sheet dead with hp=0; prepare `c1-s1-reinforcements`. Both original baseline `42babd8` and candidate return `invalid-roster / session / Unknown combatant`, with identical serialized inputs before/after. All-alive controls pass. The probe proves a pre-existing dead-party rejection, not by itself the exact state of the failed browser run.
- Root cause evidence: `prepareTacticalCampaignBattle` excludes dead combatants but passes unfiltered `setup.checks` into the strict session decoder, which rejects checks for excluded combatants. No changes to battle-preparation code have been made. Ask whether to include this existing-bug fix so full traversal can be verified, rather than silently expand map scope.
- New scratch retained for baseline proof: `/tmp/opencode/chapter1-death-baseline.5srHef`. Cave capture: `/tmp/opencode/story-map-verification.JiNSu2/output/browser-chapter1/storyMaps.e2e.ts-the-Cragm-70ea7-enclosing-rock-architecture/cragmaw-cave-approach.png`.
- T2 is uncommitted pending that decision and complete proof. T3–T6 remain pending. No push or PR created. User-facing visual approval remains pending.

### L11 — Development viewer request
User: "che podes poner en el dev los bichos donde apareceb y los personajes".
T7 is an independent viewer-only work unit, executed inline before resuming the chapter redesign. Preserve all uncommitted T2 work. Read raw encounter/map IDs and actor art references, with no battle-state construction or changes to shared tactical rendering. Three deterministic preview tests observed RED before implementation.

### L12 — T7 observed proof
- Actual placements, names and actor sprite references are projected from source encounters/actors, with terrain elevation authoritative. Multiple fights on a map have a selector and matching URL state. Default preview shows only encounter actors; disabling it restores the original walker/cast controls.
- Non-goblin actors borrowing goblin art are marked pending with a labeled position rather than drawn as goblins. No combat assets, encounter data or save contents changed for this viewer unit.
- RED: three deterministic projection tests failed against empty implementations. GREEN: all three passed after implementation; web typecheck passed. External full suite: 121 files / 947 tests passed (temporary differential probes excluded). Browser: 3 passed, covering actual rendered marker coordinates/sprites, no save mutation, shared-map selection, pending-art handling, manual mode and existing sandbox architecture bounds.
- Visual inspection: four allies and two goblins appear at the original first-fight start positions, with side rings and an accessible coordinate roster. Screenshot: `/tmp/opencode/dev-encounter-preview.lRGRpk/devEncounterPreview.e2e.ts-653dd-ells-without-altering-saves/encounter-deployment.png`.
- One initial test command used the scratch wrapper rather than its `snapshot` subdirectory: copy/no-test discovery failed and npx fetched a different cached runner outside the repository. Captured repository status unchanged, then switched to the explicit installed runner in the correct snapshot. No project dependency/config changes; all final checks above use the existing installed runner.
- Remaining chapter/campaign bug status from L10 is unchanged; this viewer task does not claim to close the full map feature. Risk: none (development viewer only; shared tactical renderer and domain untouched).
