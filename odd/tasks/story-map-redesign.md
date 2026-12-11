# Story-driven battle map redesign
Objective: implement story-aligned locations, playable elevation and varied deployments for fights 2–50; preserve fight 1. Branch: `feat/story-map-redesign`; baseline: `42babd895160074e0ebef98667934bff1500ba07`.
Delivery: `ask-on-risk`, `feature-branch-chain` (user selected); forecast 1,500–2,500 authored changed lines plus generated map data. Runners: Vitest, TypeScript and Playwright; RDD on (global).

Detailed spatial design: [50 numbered battlefield briefs](../design/story-map-layouts.md). Read the relevant M01–M50 brief and its open checks before resuming T2–T5. The briefs are proposed layouts, not proof of implementation.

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
User correction: "son todos planos fijates los de fftactic como son". Raised perimeter strips and decorative buildings do not satisfy the intended playable relief; T2's previous functional checks do not constitute approval of its spatial design.

### S4 — References and environment assets
User: "\\wsl.localhost\Ubuntu-24.04\home\max\ds2_50_mapas_v3 mira estos como referencias y fijate que ahi mas tileset que agrege".
Use `/home/max/ds2_50_mapas_v3` as visual/layout references, not final maps or runtime assets. Integrate the supplied `ds2_architecture.png/json` environment atlas, preserving the user's source files. Prefer existing assets; additional environment tiles are authorized if needed. Preserve approved characters and HUD. Check asset equality, atlas frame resolution, footprints, drawing and clipping.

### S5 — Compatibility and proof
The requested redesign must retain the first fight and unrelated existing fixture behavior. Add optional map/atlas capabilities rather than silently changing legacy inputs. Observe RED → GREEN for deterministic rules; run focused tests and applicable suite. Independently verify shared renderer/content-contract changes (Risk item 3). Functional tests do not replace visual inspection; disclose pending visual approval.

### S6 — Development encounter preview
User: "che podes poner en el dev los bichos donde apareceb y los personajes".
Show actual encounter allies and enemies at authored starting cells in the development map viewer. Allow choosing among encounters sharing a map; keep the manual sandbox available. Use exact character sprite references and clearly mark missing/provisional enemy art rather than substitute other creatures. The viewer must not change battle data or saves.

### S7 — Walkable-building vertical slice
User: "si ademas pens algo capaz un edicifio es subible es aprate el  mapra en lo nuestro que hicimos son objeto que meslesta eso campas tandiendesta mal y te flate tile".
User authorized "dale" to the proposed bounded four-allies-versus-two-enemies scene: climb a building, walk across its roof and descend, accessible from Dev before expanding the campaign redesign.
Acceptance: real roof cells with traversable access, correctly grounded figures, an actual 4v2 battle using existing character kits, and visible Dev access. Existing first fight, canonical encounter count, combat rules, character art and saved data stay unchanged. Automated checks must exercise ascending, roof traversal and descending through existing movement APIs; browser checks must inspect the scene and actor grounding. Visual approval remains the user's decision.
Design assumption for this slice: a flat-roof stone guardhouse with two stepped access routes, no interior or simultaneous under/over surfaces. Prefer existing atlas tiles; frame selection may be fixture-local to avoid turning masonry walls into rock cliffs. Do not implement a layered board or bulk-redesign the campaign for this task.

### S8 — Correct the prototype's visual construction
User: "como que queda raro" with a screenshot of the first building prototype.
User authorized "dale" to correcting this same prototype with a perspective-aligned facade, coherent proportions and recognizable stairs, preserving traversable cells and characters before other campaign maps.
User: "usa playwirght par ver leo antes de darmelo caundo este bien".
Acceptance: inspect actual Playwright captures of the battle and Dev stairs before delivery; correct the frontal oversized door/banner and block-like stair appearance. Keep terrain elevations, routes, combatants, rules and canonical campaign unchanged. Visual feedback remains the user's approval, not a test verdict.

### S9 — Use the supplied modular V4 kit on the prototype
User: "ok finae en \\wsl.localhost\Ubuntu-24.04\home\max\ds2_50_mapas_v3 una version 4 y unos tiles nuievos".
User authorized "dale" to applying the V4 kit first to the same prototype, replacing provisional artwork, then inspecting it with Playwright before campaign expansion.
Acceptance: use the supplied building pieces without modifying their source files; adapt the 256px atlas cells and anchor convention to the existing 128×64/32-height board. Keep both playable routes, combatants, rules and canonical campaign unchanged. Demonstrate facade, flat walkable roof and stairs with actual browser captures. Sloped/ridge roofs and layered traversal are not authorized by this bounded integration.

### S10 — Exact Phandalin V7 scene in Dev with the existing cast
User: "AHI PUSE OTRO QE ENTIENDOQUE  ESTE SI LO PODES USAR".
User authorized "DALE" to integrating `phandalin_v7_tiles_only` first in Dev with our characters, without replacing the campaign battle.
Acceptance: preserve the supplied scene's 478 placements, crop anchors, scales, offsets and depth order; use its 126 connected walkable cells and neighbor links for manual movement. Show the four existing approved hero sprites, allow selecting the walker, and inspect the actual Dev scene with Playwright before delivery. Preserve all campaign encounters, first battle, saves, kits and prior Dev pages. Pitched roofs remain non-walkable; do not add combat or layered traversal.

## Tasks

- T12 [S4,S5] inline; implemented and checked, visual approval pending — isolated expansion art for M26 stone bridge, M45/M46 bunks and M47 waterwheel, with an actor-scale Dev inspection page. User authorized "daoe" after the concrete asset-gap audit. Read-only mapping resolved the unfamiliar art pipeline; no writer trigger. Existing atlases, campaign, characters and shared renderer stay unchanged. Risk: none for new isolated assets/page. Base: `982647b`; commit: `d8347a6`; native medium / under_budget, no review due.

- T1 [S1,S4,S5] inline; complete — optional architecture atlas, explicit map props, shared painter/sandbox integration, regression tests and schema docs. Risk: item 3 (shared renderer and map consumers). Commit: `6968bb7`; independent verifier passed; native review declined for this candidate.
- T2 [S1,S2,S3,S4,S5] inline; implemented and functionally checked, independent verification passed after one M06 correction; visual approval and pre-existing dead-party campaign-traversal proof gap remain. Existing uncommitted data/scripts preserved before revision. Risk: item 3 (explicit void-material support in shared content validation and terrain planning/rendering, legacy materials unchanged). No writer trigger. Base: `d8347a6`; commit: `1b645ad`; native high with item 3 escalation; user declined review for this candidate.
- T3 [S2,S3,S4,S5] inline; pending — chapter 2 fights 11–23, city streets, Tresendar approach/interiors, Nothic cavern and deployments. Risk: assess actual diff. Commit: pending.
- T4 [S2,S3,S4,S5] inline; pending — chapter 3 fights 24–41, stream/bridge/outpost, castle, ruins/dragon, Wyvern Tor and mine road. Risk: assess actual diff. Commit: pending.
- T5 [S2,S3,S4,S5] inline; pending — chapter 4 fights 42–50, mine rooms, forge, Mormesk and temple with deployments. Risk: assess actual diff. Commit: pending.
- T6 [S1–S5] inline checks plus independent verifier; pending — all-fight composition/connectivity, baseline differential checks, representative visual captures and bounded review. Risk: item 3. Commit: pending.
- T7 [S6] inline; complete — actual encounter deployment preview, shared-map selector, honest missing-art markers and manual-mode preservation. Small contained dev-only addition; no writer or independent-verifier trigger. Risk: none. Commit: `4f3c0c0`; native medium / under_budget, no review due.
- T8 [S1,S3,S4,S5,S7] inline; functional checks and independent verification passed; user visual approval pending — isolated climbable-building 4v2, Dev preview and playable route, roof/stair regression proof. No independent writer units; work inline. Risk: item 3 (shared sandbox walker target/depth interpolation corrected after reproduced RED). Initial baseline `a10c081`; current unit base `771595e` includes unrelated narrative/overlay commits, all preserved. Commit: `b5ea59e`; native high / candidate review declined.
- T9 [S4,S5,S7,S8] inline; implemented and checked, user visual approval pending — fixture-local facade/stair artwork correction and Playwright visual inspection. Mapping worker needed because asset/render parity exceeded inline evidence budget; no writer trigger. T8 geometry and shared renderers preserved. Risk: none (fixture-local artwork/material selection). Base: `f4f1dcc`; commit: `ec22784`; native medium / under_budget, no review due.
- T10 [S4,S5,S7,S8,S9] inline; implemented and checked, user visual approval pending — isolated V4 atlas adapter and same-prototype artwork replacement. Understood within bounded inline source/metadata inspection; no writer trigger. Risk: none (fixture-only adapter; shared renderer and domain unchanged). Base: `149fcf7`; commit: `1495872`; native medium / under_budget, no review due.
- T11 [S4,S5,S8,S10] inline; implemented, checked and visually accepted in Dev — standalone Phandalin V7 Dev page, exact scene rendering and four-hero manual movement. Campaign integration remains pending. Read-only mapping selected isolated Dev-page wiring after inline evidence was insufficient; no writer trigger. Risk: none (isolated page and additive navigation entry; existing helpers unchanged). Base: `f3b6841`; commit: `4e80b5d`; native medium / under_budget, no review due.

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

### L13 — T7 commit and assessment
Committed only the six viewer/test/tracking files as `4f3c0c0`; all pending T2 data/scripts remain unstaged and intact. Native committed-range assessment initially required an explicit untracked declaration. Canonical inventory from selectorless STATUS allowed excluding the five pending T2 untracked files; corrected assessment returned medium, 6 paths / 322 changed lines, `review_due: false`, `review_due_reason: under_budget`. No START, authority or review approval was created. The viewer slice remains pending for any later accumulated review boundary. User can view `/dev/maps.html?world=c1.road-ambush` now; preview defaults on, Encounter chooses shared-map fights, and disabling Show encounter preview restores manual controls.

### L14 — Terrain correction and bounded authorization
User: "son todos planos fijates los de fftactic como son".
User: "si ademas pens algo capaz un edicifio es subible es aprate el  mapra en lo nuestro que hicimos son objeto que meslesta eso campas tandiendesta mal y te flate tile".
User: "dale" to the single climbable-building 4v2 proposal. This is the current implementation boundary, not permission to expand into simultaneous multi-floor traversal or rebuild all campaign maps before approval.
- Compared actual FFT images and current map data: chapter-one drafts only use heights 0/1, often a perimeter around one large floor. Authoring whole architecture footprints as blocked objects cannot create walkable roofs.
- Read project README and exploration read required context docs 01–05,09,13. Later tactical plan 13 supersedes old lateral-presentation notes. Preserve approved characters and existing kits; no speculative classes or game-system migration.
- Existing board can represent one elevated roof per XY. A flat-roof guardhouse with explicit stair cells is enough to prove the intended mechanic without a board-schema rewrite. Shared domain and tactical renderer should remain unchanged.
- Scope forecast: one cohesive local unit around 400–600 authored lines including data/tests/docs. Keep tests and docs with the behavior rather than split by file type. Delivery remains the previously chosen feature-branch chain; no publishing.
- T8 runner plan: deterministic RED/GREEN tests for 4v2 composition, routes and rejected wall-climbing; targeted browser controls/grounding and old-scene preservation; full suite/typechecks/build in external scratch only. If a shared manual-walker helper changes, add a regression and one independent verifier over that named item 3.

### L15 — T8 functional proof and bounded shared correction
- New development map/encounter remain outside the 50 canonical story imports. The flat roof has 16 open cells at height 6; two one-level stair chains connect it to the courtyard. The four authored hero kits and two goblins use real battle preparation and movement, without a new board schema or persistent saves.
- Reused existing dungeon crops with fixture-local masonry selection and facade anchor; original atlas descriptors and other demo packs are unchanged. No new character art or shared tactical renderer changes.
- RED: 4 deterministic slice assertions failed before implementation. GREEN: 4 passed, including ascending, roof traversal, descending, rejected facade-climbing without input mutation, and legacy demo/atlas compatibility.
- Additional RED: manual ArrowRight expected foot x=964 but remained x=900 after 350ms. The old animation overwrote its own destination. Keep the logical target intact, interpolate only drawing/depth, and use actual tile height for the new slice. Existing manual bounds/max-step checks remain authoritative. Named Risk: item 3 (shared sandbox helper), requiring one independent verifier.
- Parent focused proof: 12 tests, web typecheck and 3 browser tests passed. Inspected Dev screenshot on the rooftop and the real 4v2 battle. Browser path traversed heights 0→6→0 with actual feet projection, not just metadata.
- Fresh external command worker: 122 files / 951 unit tests; both typechecks; web build; 24 browser tests passed. Johnny's actual battle Move to (9,5), height 4, passed. Existing default/forest 2v2, six atlas boards, canonical 50 fights and original first-map bytes preserved. No original workspace caches written.
- Verification observed newer unrelated commits `bfe4cb3` (battle-comment portraits) and `771595e` (pause/audio overlays). They do not overlap T8 paths and remain intact. Independent verification/commit comparison base is `771595e484543a46412320fad6465efaf7b13a42`, not the earlier planning HEAD.
- Active scratch: `/tmp/opencode/climbable-building.m3mve4`, `/tmp/opencode/t8-verification.e16sdcym`; parent cleanup due after evidence use. The first-stage/full-campaign traversal gap from T2 is not fixed or claimed passed by this slice.

### L16 — T8 independent verdict and parent spot check
- Independent verifier passed S7 and the T8 portions of S1/S3/S4/S5 using baseline `771595e` plus only T8 paths, excluding all pending T2 data/scripts. Canonical content/preparation differential fingerprint matched: `ecf096ffa7681aedca7655d2dde7135c906b56354f83f4631645615fdd9f1b73`. No T8 blockers reproduced; user visual approval and campaign-wide redesign remain pending.
- Committed-test candidates now retain the verifier's cardinal-edge legality/input-immutability probe and legacy manual-control, bounds, obstacle, save, map-replacement and deterministic interpolation probes. Full canonical fingerprint remains external evidence because future authorized map changes intentionally change it.
- Parent spot check in `/tmp/opencode/high-riskitem3.9SUEry8J/candidate`: 5 unit tests and 6 browser tests passed, including both new regression files and the original rooftop battle checks. First browser launch mixed the workspace runner with scratch-installed modules and failed discovery; running the scratch's own existing runner passed all six. No dependencies, source or workspace caches changed to resolve it.
- Rollback boundary: the isolated Dev map/encounter, factory, gated scene/Dev access, shared walker correction, its tests and documentation; unrelated T2 and narrative/overlay work stay intact. Native assessment of this exact local unit remains pending. No push or PR authorized.

### L17 — T8 commit and candidate decision
- Local unit `b5ea59e`: 11 paths, 507 additions / 18 deletions. Native committed-only assessment against `771595e` returned high, with explicit item 3 escalation. The five unrelated untracked T2 files were explicitly excluded using the canonical inventory; no campaign drafts entered this candidate.
- User selected "Omitir esta vez". Executed the exact provider-owned decline once; response confirmed `action: declined`, `consent: declined_this_candidate`, target `sha256:a74b45aa505c59e219e3e5c36342b64cb61f842bb4e01f415f166548863a448a`. No review record/approval created; future review stays enabled.
- Dev URL returned HTTP 200. User can try `/dev/maps.html?world=dev.climbable-building&actor=papafrita&preview=0` and `/tactical-battle.html?scene=climbable-building`. Await visual feedback before extending this design across the campaign. Existing full-campaign dead-party proof gap remains unchanged.

### L18 — Visual correction authorization
User: "como que queda raro" (screenshot).
User: "dale" to the same-prototype visual correction proposal.
User: "usa playwirght par ver leo antes de darmelo caundo este bien".
- First facade reused frontal 256px props against 128px cells; adjusting their anchor did not fix perspective or proportions. Stair cells still displayed flat paving and tall cliffs, without smaller visible treads. Functional proof did not establish visual acceptance.
- Implement fixture-local baked environment images/frames with a perspective-aligned smaller door/banner and multi-tread stair surfaces. Preserve cell heights, walkability, routes, characters and all shared renderer code. Material names may change only in this Dev fixture to select its new stair art identically in Dev and battle.
- Checks: deterministic RED for fixture asset isolation and terrain preservation, then existing movement tests; Playwright before/after battle and both stair runs, at desktop and narrower viewport; inspect resulting images before reporting. All caches and captures stay in external scratch. Same feature-branch-chain delivery, no publication.

### L19 — Corrected artwork and observed Playwright proof
- Private atlas derivatives retain the original dungeon PNG/JSON and six registered packs unchanged. Baked the existing door/banner into the south-wall perspective, reduced their sizes, trimmed transparent margins to ground the doorway, and removed height-blind wood ground transitions that painted roof wood onto the courtyard. Added continuous stone courses, roof cornice and four pixel-textured treads per logical stair cell.
- The fixture's ten stair cells now select material `stairs`; the complete height/collision layout, both routes, actor cells, existing kits and gameplay are unchanged. No shared painter, camera, walker, HUD, character or campaign code changed. Optional `scripts/author-building-art.mjs` uses the already-installed Playwright browser to reproduce the private assets; no dependency/install changes.
- RED: new visual-isolation assertion failed against the original shared images; the independent full-board geometry assertion already passed. GREEN: 7 focused tests passed, including all movement/edge and new visual checks; web typecheck passed.
- Playwright before captures reproduced the oversized frontal props/flat stair appearance. First revised capture exposed transparent source margins leaving the smaller doorway floating; trimming `contentBounds` corrected it before final checks. Parent opened actual final east-stair, west-stair, full battle and narrow overview captures; inspected feet contact, facade perspective, proportions and the continuous ascent. This is observed visual inspection, not user approval.
- External command worker: 123 files / 951 unit tests passed; both typechecks and web build passed; 23 browser tests passed, including real battle Move, manual routes, save preservation, encounter preview and old atlas boards. Existing firstStage/storyMaps campaign traversal remains excluded for the previously documented dead-party bug; no campaign-wide completion claimed.
- Scratch/captures: `/tmp/opencode/building-visual.QzPSbF/{before,final-browser,verified-browser}`. Narrow battle HUD still covers part of the board as before; the Map overview exposes the scene without that HUD. No shared layout change is in this correction. Keep capture evidence for user feedback; parent cleanup after use. Native candidate assessment and local commit pending; no publication authorized.

### L20 — T9 local delivery evidence
- Commit `ec22784` contains only the visual correction, its reproducible source, tests and docs; pending T2 campaign data/scripts remain untouched. New atlas JSON is generated derivative data, not authored code; 232 authored additions/deletions plus 909 generated descriptor lines and PNGs keep this one coherent fixture-only unit.
- Native committed-only assessment against `f4f1dcc`, excluding the five unrelated T2 untracked paths with the canonical inventory, returned medium / `under_budget`, `review_due: false`. No review START or candidate consent was required; no review approval claimed.
- Parent spot check: both visual unit tests and generator syntax check passed. Opened the actual running localhost battle with Playwright and inspected `/tmp/opencode/building-visual.QzPSbF/live-corrected-battle.png`; it matches the tested artwork. All tool/build caches remained external. User visual feedback remains pending before campaign expansion.

### L21 — V4 integration authorization and bounded design
User: "ok finae en \\wsl.localhost\Ubuntu-24.04\home\max\ds2_50_mapas_v3 una version 4 y unos tiles nuievos".
User: "dale" to the bounded V4 prototype integration recommendation.
- Inspected `ds2_building_kit_v4`: 114 unique entries, atlas 2048×3840, materials 768×512, no frame out of bounds. README reports 65 previous and 49 new entries. Preserve supplied bytes in a separate project asset directory, with source provenance; never overwrite the external source.
- Adapt only the flat floor/roof, northward stair, stone wall and door/window pieces used by the existing scene. Explicitly translate source vertex-origin anchors into board-center, wall-top and facade-base anchors; atlas cell size 256 is not the tile projection width 128. Preserve all height/collision cells and actor identities. No pitched-roof walking, ramps, underpass or campaign expansion.
- Observe RED for V4 mapping/source integrity, then focused movement/art tests, typechecks/build/suite and actual Playwright stair/roof/battle captures. Keep caches external. Existing campaign traversal failure remains out of scope. Same feature-branch-chain strategy; no publishing.

### L22 — V4 integration and observed proof
- Copied the supplied JSON/PNG/materials unchanged, with recorded SHA-256 provenance. The private adapter uses V4 cobbles, plaza landings, flat roof, northward stairs, stone walls and door/window facade pieces; the six shared atlas packs, painter, camera, HUD, walker and combat domain stay unchanged. All height/collision cells and both 0→6→0 routes remain identical. Original placeholder assets remain historical, but the active scene no longer imports them.
- RED: the new V4 mapping assertion failed before adapter implementation; source-integrity assertion passed. GREEN: 9 focused tests, including movement, input immutability, full geometry equality and V4 mappings/checksums. Changed the old fixture-art expectations only where the requested replacement intentionally changes crop/anchor values.
- Playwright exposed an initial double-centering error: the fixed PNG already centers ground at (128,144), unlike the initial vertex-origin assumption in L21. Adding a half-tile offset made terrain cover actors' feet. Measured source alpha bounds and corrected flat anchor (128,144), wall-top (128,112), stair middle (128,144−32×2/3), facade (64,176). Added a browser regression comparing the actual drawn ground center at (12,11) to board projection.
- External command worker: 124 files / 953 unit tests, both typechecks, web build and 23 browser tests passed. All three imported assets match external originals, snapshot and workspace by SHA-256. Parent spot check: 4 V4/visual unit tests passed.
- Parent opened aligned battle, east/west stair and narrow-overview screenshots and the actual localhost V4 battle capture. Both stair runs keep feet on the visible treads; door/window meet the south facade; red roof is flat and walkable, not an unmodeled ridge. No claim that arbitrary V4 ramps/ridges are supported.
- Restarted the previously stopped localhost:5173 development server using an external temporary Vite cache; Playwright loaded its ready atlas. Proof/captures retained at `/tmp/opencode/building-v4.b4g7zo/{aligned-browser,verified-browser,live-v4-battle.png}` for user feedback. Campaign traversal gap remains unchanged. Native assessment/local commit pending; no publication authorized.

### L23 — V4 local delivery evidence
- Commit `1495872` contains only T10: 13 paths, 221 authored additions/deletions plus 7,172 supplied JSON lines and the original PNG/material images. Pending T2 campaign edits remain unstaged and untouched.
- Native committed-only assessment against `149fcf7`, excluding the five unrelated T2 untracked files with the canonical inventory, returned medium / `under_budget`, `review_due: false`. No START, consent prompt or review approval was created for this unit.
- User can try the existing Dev and battle URLs with the V4 artwork now; await visual feedback before campaign expansion. Tracking/memory retain the same feature identity and original campaign proof gap. No push or PR authorized.

### L24 — Exact V7 scene authorization and implementation boundary
User: "AHI PUSE OTRO QE ENTIENDOQUE  ESTE SI LO PODES USAR".
User: "DALE" to the standalone Dev integration recommendation, not campaign replacement.
- Inspected the supplied V7 artifact in Playwright: complete Phandalin scene, 44 atlas pieces, 478 placements, 177 authored cells with 126 connected walkable cells. All walkable heights are integers and graph links are cardinal with height delta at most one; original pitched roofs are blocked. No characters are embedded.
- Implement `/dev/phandalin.html` as an isolated Dev page with the exact imported map/atlas, reusing `mountNav`, `characterSheet` and `frameRect`. Add one navigation/hub entry without changing shared helper behavior, existing world viewer, battle renderer, board schema or Vite build inputs. Existing Dev pages are development-server tools, not production build entries.
- Render original placements sorted by depth, layer, z and x, retaining original canvas/projection/scale/dx/dy. Insert four existing hero sprites at free entry cells; selected hero walks the source's explicit neighbor graph with grounded interpolation. Positions stay in page memory, never saves or campaign resources.
- Checks: RED/GREEN for source integrity, movement graph and source drawing transforms; browser proof for all four sprites, blocked cells, stairs/height, selection and unchanged saves; source-only canvas differential against the supplied artifact plus actual visual inspection. Keep proof/caches outside the workspace. Same feature-branch-chain delivery; no publication.

### L25 — Exact scene and four-cast proof
- Copied original V7 map/atlas/PNG unchanged. Added isolated `/dev/phandalin.html`, pure projection/graph helpers and four approved sheets through the existing `characterSheet`/`frameRect` APIs. The only shared source edit is an additive navigation data entry; no helper function, existing map viewer, battle renderer, domain, save, encounter or build configuration changed.
- RED: three functional tests failed (movement, source transforms and four free spawns); source-integrity test passed. GREEN: all four unit tests passed after implementation. Initial typecheck found an implicit undefined-return path; corrected explicitly before the passing typecheck. Source inputs remain immutable, all 126 nodes are reachable and non-neighbor/blocked steps are rejected.
- Spawn cells are selected from unoccupied authored entrance cells, not guessed from visual props. Actors use layer 4.5 in the original depth order; source z grounds both idle and interpolated walking. Selected hero can change; reset restores entry cells. All positions are frontend-only. Source-only mode prevents invisible movement, and browser checks show localStorage unchanged after movement/selection/reset.
- Parent Playwright differential: original artifact and Dev scene with characters/grid disabled at original 2100×1250 resolution produce identical canvas PNG bytes, SHA-256 `519141282dd6e1e09e6ea0e61d89fa13408f23194cc72fc7e45c5c4169e14241`. This proves all source placements, layers, scales, anchors and offsets were preserved rather than visually approximated.
- Parent opened actual entrance/four-hero, upper-street height-5 and narrower-viewport captures. Browser walked the source graph, rejected a blocked exit, switched the moving hero and reset positions. Actual localhost scene is available through the Dev hub and navigation. Original campaign has not been replaced.
- External command worker: 125 files / 957 unit tests, both typechecks, web build and 28 browser tests passed. Imported source bytes match external originals/workspace/snapshot exactly. Existing Dev/maps, climbable building, manual movement, encounter previews and six atlas boards passed. Parent spot check: four Phandalin unit tests passed. FirstStage/storyMaps campaign traversal remains excluded for the previously documented dead-party failure.
- Retained evidence `/tmp/opencode/phandalin-dev.p9G17E/{red.log,first-browser,verified-browser,live-with-cast.png}`; caches/builds remain external. No new independent-verifier trigger (new isolated page, shared helper behavior unchanged); native assessment/commit pending. Keep code/tests/docs together as one reversible Dev-scene unit even if the advisory authored-line heuristic is exceeded. No publication authorized.

### L26 — Phandalin Dev local delivery evidence
- Commit `4e80b5d`: 12 paths, 372 authored additions/deletions plus 7,751 supplied JSON lines and original PNG. Source, behavior, tests and docs form one isolated Dev-scene rollback boundary. Pending T2 campaign edits remain unstaged and untouched.
- Native committed-only assessment against `f3b6841`, excluding the five unrelated T2 untracked paths with the canonical inventory, returned medium / `under_budget`, `review_due: false`. No START, consent prompt or review approval was created.
- `/dev/phandalin.html` is ready on localhost:5173, linked from the Dev hub and navigation. Click the scene to focus movement; select a hero and use WASD/arrows. User visual approval remains pending; campaign replacement and battle integration are not part of this delivery. No push or PR authorized.

### L27 — Durable spatial briefs before campaign implementation (2026-12-08)
User visual feedback: "ok esta bien que se puedse hacer  con esto se pueden repensar mas que utilizen estos".
User: "si replantea tdos los mapa basandote ene el 11 y el 1 acorsATE que no todos ienen que ser de izquiersa a deecha sino de abajo arriba  o en diagonal y cad 1 tendria que ser replesemtativo de done esta si estan en la etraa de lgo ahi tiene que estar en el borse eso y asi".
User: "si tendriams que describir cada map y si ahi que replicar o reusae uno esta bien primeo describamos deylladamente de horientacion que agi y despues hagamoslo y creamdo tiles si es necessario".
User: "detallalo mas paeque quew si lo pido despes siempre sepa que hace".
- Added `odd/design/story-map-layouts.md`: 50 stable M01–M50 briefs with canonical encounter/step IDs, screen orientation, boundary landmarks, approach/encounter/focal zones, paths, relative heights, deployment constraints, reuse and per-map checks. M01 remains protected. M11 visual acceptance applies to Dev only.
- The brief is the detailed design reference for T2–T5, not a second task tracker. Source of narrative truth remains the story modules/index and linked scripts. Proposed heights and paths are explicitly distinct from verified narrative facts and final cell coordinates.
- Correct earlier conversational numbering: M14/M15 are Phandalin streets; M18 is the reinforcements room; M19 is the Nothic cavern. Misleading encounter IDs remain unchanged. M43 must not spawn the party in its blocked southern tunnel; M50 retains the scripted table rather than an invented altar.
- Reuse is permitted: M11/M12 share the town and M31/M32 share Grol's room. Prefer existing six biome packs and architecture; create a tile only after documenting a concrete compositing gap. Geographic continuation does not add new interactive exits or gameplay.
- Documentation only in this step; no map, encounter, runtime, asset or pending T2 edit changed. Future campaign implementation follows the description-first sequence and must still inspect actual Playwright captures. No commit or publication performed for this documentation request.

### L28 — Footprints, built elevation and actor-relative scale (2026-12-10)
User: "lo hiciste pensando que no tienen que ser cadrados los mapas yy que tengan altura y que las altura se algo de amviente como casas y eso y que capas las cosas que tenemos ahora son muy chicas y capas tendeia que ser mas gransew poe los spriye".
User: "ok" to completing those missing design fields.
- Expanded all M01–M50 briefs in `odd/design/story-map-layouts.md` with playable silhouette, environmental/built volume and actor-relative scale. M01 remains unchanged; M11/M12 retain the approved source geometry. A rectangular data container does not require rectangular playable ground.
- Proposed built vertical spaces explicitly: flat roof with exterior stairs in M13, service terrace in M15, wall-side platform in M28, ruined-room foundation in M35, watch platform in M41 and industrial platform in M47. Other rooms may legitimately remain flat; do not fake relief with perimeter strips. No simultaneous playable interior beneath a roof is added.
- Scale must be measured from visible approved bodies, not transparent frame dimensions. Check doors, facades, furniture, major enemies, anchors and collision footprints together. No blanket enlargement, hero shrinking or global zoom fix; current assets have not been declared undersized without visual measurement.
- Documentation only. New shape/volume/scale fields and closure checks are implementation targets, not existing gameplay or visual proof. No runtime, map, sprite, external source or unrelated T2 work changed; no server restart, commit or publication performed.

### L29 — Author the three identified environment additions (2026-12-10)
User: "ok  ahota si ya pensaste si necesitas tiles que no ahi".
User: "daoe" to authoring the identified waterwheel, bunks and modular stone bridge.
- Build a separate programmatic expansion atlas and reproducible generator, not edits to old atlases or character art. Include an isolated Dev inspection page with existing approved actors at battle-relative scale, explicit anchor/footprint overlays and bridge assembly. No campaign integration or new movement rules in this unit.
- Reuse existing projection and atlas drawing helpers; new metadata documents future footprints and deck surfaces without changing the map decoder. Check descriptor/PNG bounds, separate walk surfaces from props, native bridge joins, visible character grounding, both asset orientations and actual Playwright captures.
- Art is programmatically authored, not claimed to be hand-painted or visually approved. Compare the new pieces with the existing material palette and actors; report remaining artistic differences honestly. Keep caches and proof outside the worktree.

### L30 — Expansion art proof and local preview (2026-12-11)
User continuation: "segi" (twice).
- Added 9 frames in an independent 1536×1536 atlas: waterwheel X/Y, bunk X/Y, deck, arch X/Y and parapet X/Y. The generator is deterministic programmatic canvas art, not a modified winch, bedroll or timber bridge. Asset metadata documents authoring footprints and walking planes; it does not add collision, movement, map-schema support or campaign integration.
- Added standalone `/dev/environment-art.html`, with all four approved characters, native and battle camera scales, two orientations and anchor/footprint/deck guides. It intentionally does not change the Dev hub, existing atlas registry or shared rendering helpers. Scene artwork scales with camera; actors use the battle sheet ratio `0.52 × camera`, not the older sandbox ratio 0.72.
- RED: 4 focused tests failed because new files did not exist. GREEN: all 4 passed after authoring. Browser corrections: explicit labels fixed selector ambiguity; the draw probe excludes offscreen alpha-measurement canvases; visual inspection caught insufficient sample-floor coverage under bunk actors, corrected and pinned with a ground-cell assertion.
- Command worker in isolated baseline snapshot: 126 files / 961 unit tests; both typechecks; web build; 22 browser tests passed. Parent reran the four focused tests and opened the live page successfully. Both-orientation wheel/bunk/bridge captures were opened and inspected; scale and complete actor silhouettes are visible. Visual style remains simpler than the supplied painted atlas and requires user acceptance.
- Regeneration produced identical bytes: PNG `aeac0f7f1cfafd3eb3582aba19dfd4fef5e0596264195c411608067f83525827`, JSON `b28e343c5630b78fe67c8f18d2157108663084cf9faebad1b9719f1d3f83cd51`. Alpha bounds reported by the preview include equipment and are not anatomical measurements.
- Proof retained at `/tmp/opencode/expansion-art.6Prd2A/{red.log,verified-browser,regression-browser,live-preview.png}`. Live development server restarted at `http://127.0.0.1:5173`, using an external cache. No changes to M01, campaign maps, sprites, existing atlases or pending T2 edits. Keep generator, art, preview, tests and docs together as one coherent asset unit (485 authored lines plus generated metadata/image), rather than split one behavior only to meet the advisory line heuristic.
- Commit `d8347a6` contains only the 8 new art/generator/page/test/doc paths. Initial assessment required declaring unrelated untracked files; reran with the returned canonical inventory explicitly excluded. Successful committed-only assessment against `982647b`: medium / under_budget, `review_due: false`; no START or consent prompt created. The expanded spatial design document and existing tracking edits remain a separate documentation delivery, not part of the art candidate.

### L31 — Resume first chapter from spatial briefs (2026-12-11)
User: "ok vamos"; subsequent "dale". Parent stated it is starting M02–M10 in chronological order, preserving M01 and deferring new industrial/barracks/bridge assets to their own locations.
- Read and reconciled full local task file against memory mirror segments 2043/2044; exact match. Preserved all existing tracked edits, authoring scripts, untracked Sildar map/tests and design brief in `/tmp/opencode/chapter1-layouts.JHrykR` before changing them; that snapshot is evidence, not a replacement worktree.
- Read-only mapping confirmed the earlier generator paints a rectangular walkable rim, uses world-axis directions rather than exact screen approaches, and only single-level border relief. Rewrite these recipes using carved visible silhouettes, compact encounter distances, explicit deployment anchors and meaningful natural shelves. M02–M10 use forest/cave resources, not the new industrial pieces.
- Shared board still requires rectangular storage. Represent absence explicitly with reserved material `void`: blocked, no sight barrier, no prop, no surface or wall artwork. Adjacent real ground gets its normal cliff edge. Existing material behavior remains unchanged. This is high-risk item 3, requiring deterministic RED/GREEN, baseline differential checks and one independent verifier after own checks.
- Keep chest positions M02 (4,5), M03 (5,6), M01 map/hash/deployment/chest, all canonical encounter/actor identities, kits, alarms and progression. No new game mechanics, automatic height bonuses, character art changes or layered surfaces. Functional and visual checks remain separate; inspect actual Playwright captures before delivery.

### L32 — Chapter-one checks, restart recovery and bounded alarm correction (2026-12-11)
- Implemented nine carved landscapes: grass/road or cave stone, explicit absent-ground cells, reachable two-level natural shelves, legal screen-space approaches and fresh deployments. Added `/dev/story-battle.html?encounter=<id>` to inspect the actual authored fight with healthy fresh resources, shared combat APIs and no campaign save writes. No arbitrary story encounters were added to production routing.
- RED: two new absent-ground rules failed, with the legacy case passing; nine new per-map rules failed before geometry changes. GREEN: 21 focused checks passed after implementation, including first-fight byte equality, loot, 50 encounter composition, clipping, heights and screen directions. Browser probe initially expected an internal unit ID in display text; corrected to the actual public roster label.
- Parent opened all nine desktop previews and the real M02 movement capture. Removed an isolated grass-topped rock prop from cave scenes; cave walls now use stone terrain mass. The 11 new browser checks passed. Command worker observed 128 files / 976 unit tests, both typechecks, web build, generation consistency and 37 browser checks passing before the bounded alarm correction. These full suites were not repeated after the restart.
- The restart interrupted the first verifier invocation and removed `/tmp/opencode/chapter1-layouts.JHrykR`, including the earlier temporary patch/captures. Working-tree source survived. Recovery verifier created `/tmp/opencode/chapter1-recovery-KqloyZ`, baseline `d8347a6` and candidate copies, and performed only pending independent probes.
- Independent compatibility proof: 23 baseline maps and 930 legacy cases across six packs decode/plan/place/paint identically; common output SHA-256 `ef19e98d718e0fe822b125edf5ee617bda455f4ca76f3b2d432c29ab26c79705`. Strict void rejections leave input hashes unchanged; ordinary blocked floor still paints; absent cells are impassable, do not block sight and emit no paint. All 50 encounter compositions and M01/chest behavior remained intact. This is functional proof, not artistic approval.
- One blocker: M06 minimum approach was 18 steps versus baseline 10, removing Negro's opening attack while retaining the three-turn alarm. One correction batch moved only its anchors from (13,2)/(3,12) to (10,5)/(5,10). Recheck resolved the same blocker: distance 8; Negro can move to (10,4) and target enemy-2 with `negro-lazy`; right-to-left orientation and deadline unchanged. No blockers from that verification remain open.
- Committed-test candidates now include readable public-API regressions `tests/storyPatrolApproach.test.ts` and `tests/voidContractCompatibility.test.ts`, with no dependency on git history. Parent correction checks: 16 focused tests passed, then all 3 new regression tests passed. Verifier recheck: 4 passes with two unrelated probes intentionally skipped. Do not describe the earlier 976-test run as a fresh 979-test full suite.
- Fresh Playwright captures of corrected M06, M07 and the M02 battle overview were created after recovery at `/tmp/opencode/chapter1-recovery-KqloyZ/final-captures/` and inspected. The first capture attempt used isolated HOME without a browser-cache path; corrected to the already installed browser path, with no install. Live server restarted with external cache. Original fixed battle camera/HUD behavior and pre-existing missing wolf/bugbear/Klarg art remain limitations, not fabricated replacements.
- Keep shared support, authoring recipes, generated maps/deployments, regression tests and isolated battle inspection together as a coherent chapter unit; generated map data is excluded from the authored-line heuristic. User-selected feature-branch-chain still governs later delivery; no push/PR/merge authorized. Native risk assessment and candidate consent remain pending.
- Source unit committed as `1b645ad` (29 paths), separate from uncommitted design/tracking documentation. Native assessment required declaring the unrelated untracked design brief; explicit exclusion then returned high due configuration changes and named item 3. Preflight now offers exact START for target `sha256:f426c81f9110231213da73087df9ae3827b7d33689407b2aa8e73381c49c55cb`, lineage `review-0cdc0be965aa4ce1`. No consent decision, review verdict or delivery approval is inferred from tests or the implementation authorization.

### L33 — Candidate-scoped review decline and chapter preview delivery
User selected "Omitir esta vez" in the native single-select consent prompt.
- Ran the exact provider-owned declined invocation once. Native response confirmed `action: declined`, `consent: declined_this_candidate` and exact target `sha256:f426c81f9110231213da73087df9ae3827b7d33689407b2aa8e73381c49c55cb`. No review record or approval was created; future reviews remain enabled. Independent functional verification already passed and is not replaced by this choice.
- M02–M10 can be inspected in the existing Dev Maps viewer; the isolated real battle page opens each existing encounter by ID without saves. M01 remains byte-identical. Obtain visual feedback before expanding the redesign to later chapters; missing enemy art and the baseline full-campaign dead-party preparation failure remain explicitly pending.
- The spatial brief now records actual M02–M10 container sizes, walkable/absent counts and reachable shelf counts, while retaining proposed design details for the remaining encounters. Document evidence is not a claim that all 50 maps are implemented.
