# Modular node campaign — implementation handoff

Status: authoring direction updated 2026-11-21. Story contract/conversion authorized; campaign gameplay implementation is not authorized by this document.
Objective: integrate campaign, conditional narrative and encounter objectives as a modular monolith with local typed events, preserving existing combat mechanics.
Authoring branch: `feat/story-json-contract` (historical name retained), local feature-chain delivery. See `odd/tasks/story-json-contract.md` for active work.

## Start here — every model

### Current resume point — 2026-11-18

Gameplay implementation has not started or been authorized. The user accepted defining a modular monolith with a local event dispatcher, commands, authoritative encounter control and independent consumers in this plan. First prove map → encounter → result → map with the common event boundary, then conditional narrative/routing and explicitly defined encounter objectives. XP and level-up timing remain later work. No RabbitMQ service, networking, distributed services or generic scripting engine is required.

Latest authoring direction: user authorized converting the current story, then replaced JSON with TypeScript objects containing condition callbacks and requested on-demand loading. See [the TypeScript contract](11_STORY_TYPESCRIPT_CONTRACT.md). Keep Markdown provenance and exact authored text. Campaign runtime, event producers and gameplay handlers remain separate pending work.

Current inventory covers 98 Markdown files under `context/histories/`: 82 steps, 15 stage indexes and `Discord_Survivors_2_Evento_Primera_Muerte.md`, across chapters 1–4. Structural screening identified compound conditions and unresolved mechanics; it is not complete executable certification. Preserve stage/step organization and nested source exports. The first-death document preserves permanent sheet death while the Discord participant continues in authored cinematics. Ability tables remain provisional; ignore older Godot references and keep Phaser + TypeScript.

Next session: read applicable `AGENTS.md`, context onboarding documents and this plan; reconcile current files before choosing work. Do not infer implementation approval from this handoff. If the user authorizes implementation, begin T1 and then the campaign-first slice below, not a combat/resource rewrite.

1. Read this entire document before selecting a task. Requirements and protected boundaries outrank suggested file names.
2. Check the current repository and existing changes; evidence below describes the inspected version, not an immutable baseline.
3. Obtain implementation authorization, then record task owner, exact allowed edit surfaces, dependencies and verification commands before writing source.
4. Work on one bounded behavior, including its tests and relevant documentation. Do not independently invent shared interfaces.
5. Report requirement IDs covered, files changed, observed checks, unresolved decisions and the next handoff. Never mark a proposal as implemented.

This document is the shared planning reference across models. The human is writing the story now; missing final scripts are intentional. Do not invent canonical dialogue, encounter balance or story outcomes. Existing narrative documents are background, not a completed script that overrides the human's current design.

## Requirements

The following quotes preserve the user's wording; English explanations specify scope without replacing it.

- **S1 — Combat isolation:** “El sistema de combate ya está desarrollado. No hay que rehacerlo ni modificar sus mecánicas.” Later clarification: “K PENSA QUE ESTO TIENE QUE ser modular para que si ya tenemos el combate no toquemos excepto capaz por lso dialogos”. Keep combat independently runnable without campaign or story knowledge. S14 now permits planning narrow generic event/condition integration, not a wholesale rewrite or implementation authorization. Existing ordinary battles retain their semantics.
- **S2 — Hierarchy and route:** “Capítulo → Stage → Step → Combate o evento → Mapa de nodos → Siguiente step.” “No habrá exploración caminando por escenarios.” Original scope: “Inicialmente el recorrido será lineal, sin ramificaciones.” S12 extends the planned architecture to conditional routes; retain a linear first fixture, but do not hardcode unconditional index increment as the only routing model.
- **S3 — Configurable size:** “Estas cantidades son provisionales y deben poder configurarse sin modificar código de lógica.” Initial chapters: Goblin Arrows (3 stages), Phandalin (4), The Spider's Web (5), Wave Echo Cave (4). Approximately 5–9 steps per stage; neither those counts nor the total of 16 are runtime constants or hard limits.
- **S4 — Map:** “Capítulo y stage actual.” “Step actual y cantidad total.” “Nodos completados, actual y pendientes.” “Tipo de encuentro de cada nodo.” “Nodo especial para jefes.” “Descanso y transición al siguiente stage.” Return to the map after combat; advancing availability does not automatically start another encounter.
- **S5 — Activities:** Combat starts an existing encounter; event shows dialogue or happenings; boss starts an existing special encounter; rest opens recovery/preparation; special has a particular presentation or condition. “El sistema de campaña debe encargarse de seleccionar y activar los encuentros, no de implementar la lógica interna del combate.”
- **S6 — Narrative pacing:** Important dialogue mainly at chapter opening/closing, stage transitions, event nodes and before/after important encounters or bosses. “La campaña debe poder tener varios combates consecutivos sin interrumpir constantemente con diálogos.” Narrative hooks are optional, not mandatory scenes after every battle.
- **S7 — Battle dialogue:** “Durante los combates pueden existir diálogos breves de humor, pero eso corresponde al sistema de combate y no necesitamos desarrollarlo ahora.” Later clarification: “ahi cinematica o parte de dialogos donde se epxlican cosas y ademas dialogos dentro de los combates”. Reserve a presentation seam; implementation of battle banter remains deferred unless separately authorized.
- **S8 — Persistence:** “Cómo guardar qué capítulo, stage y step está jugando el usuario.” Save campaign location and progress separately from combat's snapshot format. Exact save granularity is an open product decision below.
- **S9 — Story ownership:** “sta bien asi  es como lo planee no tenes historia porque lo estoy haciendo ahora”. Support future authored content; do not turn placeholders into canon.
- **S10 — Durable handoff:** “ok tenmos que hacer un plan dejar acentado todo porque lolp mas seguro es que tire varos modelos para cada cosa posible”. Preserve boundaries, dependencies, decisions and evidence so different models can continue without reconstructing this conversation.
- **S11 — Character progression:** “a todo esto pensa que los personaje ganan exp asique tiene nivels eso no se si lo pensamos pero al ser un rpg tiene que subir de nivel y poder aprender habilidades que ya estan definida a que nivel aprenden”. Characters gain experience, level up and learn abilities according to already-defined learning levels. Locate and reuse that authoritative table; do not rebalance, invent thresholds or assume standard D&D progression.
- **S12 — Conditional narrative and routes:** “va a ver deciones y los dialogos vana acambiar dependiendo de cual esta vivo o no estos so por cinematica y capas por que stage se hace o no”. Represent decisions, conditional scene variants and optional routes. Current authored cases skip or resolve fights through negotiation; whole-stage branching is supported as a direction, not invented chapter content.
- **S13 — Death and narrative identity:** “y ademas toma lo de mprimera mueste md que explica tambien cosas de la trama y porque los que murieron sigen hablando o en la histia sigen haciendo cosas”. Distinguish the dead D&D sheet from the continuing Discord participant; preserve permanent combat exclusion, contextual scene participation and a one-time first-death explanation.
- **S14 — Generic encounter conditions:** “lo de scape  podria ser hacer tal accion antes de que pase x cantidad de tiempo y capturarlo vivo seria tambien hacer algo en especifico”. “pero que no sea cosas de la narrativa si no condicionales”. Plan generic conditions and action/deadline-based objectives; exact capture actions, clocks and outcome priority remain product decisions, not assumed rules.
- **S15 — Modular event communication:** “tendria que haber un escuchador general que reciba datos y despues llame a todos otros modulos es decir tipo un rabiq”. “otro de eventeos del juego”. “uno que gurade muerted o variables globales para saber que pasa”. “Asi como trabajaria microservicios en este casos modulos”. Accepted direction: local typed dispatcher, explicit command handlers, owned state and independent subscribers; no unconstrained shared global mutations.

### Provisional acceptance scenario supplied by the user

Chapter 1, Stage 1: **“La emboscada del camino”**.

| Step | Type | User's content |
| --- | --- | --- |
| 1 | Evento | Tomy presenta el viaje en carreta hacia Phandalin |
| 2 | Combate | Encuentran restos de un ataque y aparecen goblins |
| 3 | Combate | Otra patrulla goblin |
| 4 | Combate | Refuerzos Cragmaw |
| 5 | Evento | Llegan a una choza y encuentran pistas |
| 6 | Descanso | Preparación para el siguiente stage |

“Al terminar este stage comienza el Stage 2 del mismo capítulo.” “Este ejemplo es provisional.” Preserve the example's spelling; do not settle Tomy/Tomi naming from conflicting draft documents. Missing enemy definitions, scripts and art require authored content or explicitly labeled development fixtures, not invented production content.

## Verified architecture and remaining inspection

| Existing surface | Observed behavior | Reuse / limitation |
| --- | --- | --- |
| `web/main.ts:21–43` | Boots fixture `test-4v2`; new-battle reloads the page. | Application composition needs navigation. Any extraction of battle mounting must be narrowly scoped and behavior-preserving. |
| `src/presentation/battleSession.ts:33–42` | `createBattle(content, encounterId, seed)` creates an encounter and fresh ability-use ledger. | Existing combat entry point; do not assume campaign resource attrition. |
| `src/presentation/battleSession.ts:6–11,46–89` | `BattleView` exposes snapshot, phase, outcome, events and error; `openBattle` settles automatic turns and finalizes results. | `finished` plus `victory`/`defeat` is the result seam. `blocked` is not victory or a completed step. |
| `web/BattleScene.ts` | Presents battle state and hit/heal/miss reactions. | Reuse unchanged; visual feedback is not a cinematic player. |
| `src/content/types.ts` | Content v1 contains abilities, actors and encounters. | Campaign references encounter IDs; use a separate campaign schema rather than extending combat content implicitly. |
| `src/combat/combatSnapshot.ts` | Validated versioned combat snapshot import/export. | Reuse through an adapter if active-battle saves are selected. Import is not the same as calling `openBattle`, which may advance automatic turns. |
| `src/persistence/combatFiles.ts` | Node filesystem persistence, refusing existing destination names. | Not browser autosave; leave console behavior and existing saves intact. |
| `src/combat/abilityUses.ts:89–93` | `restoreAbilityUses` restores surviving allies' uses, not HP or revival. | Not a complete rest system; do not reinterpret current per-combat charges. |
| `web/characters.ts`, `web/portraits.ts` | Neutral ally portraits, with current selection tied to party position. | Narrative needs explicit speaker identity; do not infer speaker from a combat slot. |

Narrative outlines and voice guidelines exist in `01_CANON_HISTORIA.md`, `03_PERSONAJES.md` and `06_PLAN_DESARROLLO.md`. Exploration did not demonstrate a playable dialogue runner, cinematic player or battle-banter system. Mechanical event strings in `battleSession.ts` are combat reports, not character speech. This is not an exhaustive inventory of ignored or external assets.

Before implementation, inspect mounting/teardown, pending animations/listeners, browser tests and save restoration end-to-end. Do not claim the current battle screen already has a reusable mount/unmount API.

Character progression evidence: `ActorDefinition` exposes combat stats and `abilityIds`, not XP, levels or learning requirements; `loadContent` rejects unknown actor properties. The authored learning table is now `context/discord_survivors_2_habilidades.md`. Its provisional choices, shared spell slots and class resources are not proof of implemented mechanics and do not authorize changing existing per-ability charges.

Event integration evidence: `BattleView.events` is currently `readonly string[]`; `openBattle` can settle multiple enemy turns before returning and checks ordinary outcomes during that loop. A listener attached only after the returned view is too late to enforce an interruptible objective. `finalizeCombat` converts remaining downed allies to dead at closure. `createEncounter` constructs fresh alive actors, so campaign continuity must apply persistent identity/death rules rather than recreate dead sheets. No implementation of the dispatcher or objective contracts below is claimed.

## Module ownership and dependency direction

All paths below are proposals. They become allowed edit surfaces only after the responsible task derives exact paths from the current tree.

| Module / proposed surface | Owns | Must not own |
| --- | --- | --- |
| `src/campaign/` | Definitions, conditional route progress, choices, narrative flags, persistent sheet deaths, stage/chapter boundaries | Rendering, combat turns, damage, browser storage, direct writes by arbitrary subscribers |
| `src/application/events/` | Typed event contracts and local dispatcher, scoped subscriptions, ordered delivery | Owning combat/world state, deciding outcomes, network queues |
| `src/application/encounters/` | Command orchestration, authoritative encounter lifecycle, commit boundary, integration with campaign state | Boss names, dialogue text, duplicated attack/damage rules |
| `src/encounterRules/` | Pure evaluation of configured conditions, counters and objective effects at explicit checkpoints | UI callbacks, wall-clock timers by default, arbitrary scripting, campaign-specific prose |
| `src/progression/`, `data/progression/` | Character XP, level thresholds, authored learning tables, reward application and learned-ability availability | Campaign location, combat execution, invented stat growth or replacement skill definitions |
| `src/story/` and authored chapter modules | Versioned definitions, pure condition callbacks, references and lazy import catalog | Direct combat mutations, invented story/mechanics or functions in saves |
| `src/integration/campaignBattle.ts` | Translation between campaign/encounter controller and existing combat APIs; structured facts | Combat algorithms or automatic progression on UI close |
| `web/app/` | Screen composition, lifecycle, routing activity to the appropriate presenter | A second copy of campaign state or combat rules |
| `web/campaign/` | Node map and its interaction | Deciding completion or storing authoritative progress |
| `src/narrative/`, `web/narrative/` | Conditional scenes, explicit speakers, dialogue queue, one-shot delivery and pause requests | Directly mutating combat, deciding deaths/outcomes or using text logs as event contracts |
| `src/rest/`, `web/rest/` | Approved preparation/recovery activity | Invented healing, revival, resource-reset or carryover rules |
| `src/persistence/campaignSnapshot.ts`, `web/persistence/` | Campaign serialization/validation and browser storage adapter | Rewriting combat snapshot v1 or Node save semantics |

Dependency direction: application composition root → module interfaces/controllers/adapters; combat adapter → existing combat API. Modules consume typed contracts rather than other modules' internals. The local dispatcher is injected/scoped to the application or encounter lifecycle, not a mutable global singleton. Combat never imports scene scripts or campaign definitions. This replaces the earlier no-bus recommendation; it does not introduce a generic plugin framework.

Protected by default: existing combat algorithms, content/snapshot compatibility, console behavior, approved art, class/ability/balance data and regression tests. S14 plans narrow changes to session orchestration and possibly core extension points where facts or terminal objectives cannot be integrated outside it. Before implementation, specify exact paths, checkpoints and supported commands; obtain approval for new gameplay rules. Do not hide capture/escape as fake death or forge a victory. Ordinary standalone combat must retain its behavior with no objective rules installed. Never weaken existing assertions to accommodate the new architecture.

Character progression is a third independent concern: campaign decides where the party is; progression decides what each character has learned; combat executes the supplied combat-ready roster. The application adapter composes them. It must not add XP/level fields to combat schema v1 or modify ability mechanics. Standalone battles keep their explicit existing roster.

## Proposed shared contracts — freeze before parallel work

These are conceptual contracts, not claims about existing APIs or permission to code them as written.

### Story-first content modeling

When the user supplies the complete intended story, inventory its speakers, scene variants, choices, conditions, consequences, combat objectives and stage transitions. Separate fixed scripted outcomes from actual random checks, and narrative directions from gameplay effects. Preserve pending/conditional author decisions instead of filling them with invented mechanics.

Define versioned TypeScript objects with stable scene/step/block/choice IDs, explicit participant/sheet references, typed synchronous condition callbacks, command references, ordered cues and route targets. Callbacks query read-only context/events; owning modules execute validated commands. These are trusted application modules, not a sandbox or executable strings. The former JSON-only restriction is superseded by the user's explicit choice; saves remain serializable data.

Before converting all scripts, map representative cases (ordinary scene, choice, dead-sheet/live-participant variant, one-time event, negotiated encounter and a conditional objective) and review their meaning with the author. Validate references, eligibility, reachable continuations and absent-speaker fallbacks. Use this as a bounded schema check, not permission to redesign the whole story or invent every possible condition. Missing mechanics become explicit implementation requirements or product decisions, not silent loss of authored intent.

Markdown remains the human-authored source; reviewed TypeScript modules are its authoring representation. Record source paths/hashes, preserve text and reconcile updates explicitly. Initial segmentation may be automated, but semantic cues require review. A lightweight catalog uses explicit `import()` factories; it must not load all story modules at startup. Full campaign execution is not authorized by this conversion.

- **CampaignDefinition:** stable ID, schema/content revision, chapters → stages → steps with validated conditional outgoing routes where authored. Each level has a stable ID. Display titles are not identifiers; numeric positions are derived for the chosen route. Preserve simple ordered lists for unconditional stages.
- **StepDefinition:** discriminated type and validated payload. Combat/boss refer to `encounterId`; event to `eventId`; rest to `restId`. Optional pre/post narrative references. A special step must resolve to a known activity with explicit semantics; no arbitrary executable payload or invented rules engine.
- **CampaignProgress:** campaign identity/revision, current location, resolved steps and their resolution method, skipped routes, selected choices, narrative flags, persistent sheet/death identities, active activity and consumed scene markers. A negotiated encounter may resolve its node without combat; an unvisited skipped stage is not a completed stage. Validate location/history consistency and prevent progression dead ends.
- **StartActivity:** current step identity plus payload; combat receives existing content, encounter ID and a seed supplied through the application boundary. The campaign does not roll combat dice.
- **CompleteActivity:** matching activity identity and typed result. Duplicate/stale completion cannot advance progression twice. Cancellation, UI teardown, errors and `blocked` views never imply success. Defeat policy remains unresolved.
- **Screen lifecycle:** open/present/close responsibilities, with listener/animation cleanup and no late callback affecting a later activity. Preserve standalone battle access without requiring campaign data.
- **CampaignSave:** separately versioned envelope, campaign revision and progress; optionally embeds the existing combat snapshot if approved. Validate before replacing live state. Unknown revisions or removed IDs must not silently load another step.
- **CharacterProgress:** stable character identity, accumulated XP and learned abilities, with level derived from approved thresholds (or validated against them if persisted). Explicitly map character IDs to actor definitions and encounter instances; never identify a character by its visual party position.
- **ProgressionDefinition:** references existing ability IDs at the author's specified learning levels, XP thresholds and approved reward data. Learned versus equipped abilities are separate concepts only if loadout selection is required; do not invent an equipment limit.
- **ApplyReward:** a typed, identifiable reward source and approved recipient policy. Applying a result again after duplicate callbacks or reload must not grant XP twice. Publish campaign completion and character progression as one consistent saved result, not two unrelated saves.
- **PrepareCombatRoster:** adapter builds an independent, validated combat-content projection exposing only the approved available abilities through existing `abilityIds`. Reuse ability definitions unchanged. Verify compatibility with content validation and ability-use initialization; do not simply strip roster abilities while leaving incompatible global limits. Never mutate the shared content fixture or an active battle snapshot when a character levels up.

Do not parse human-readable combat logs to drive progression or dialogue triggers. Automatic enemy turns can be batched before the next `BattleView`; precise per-action banter needs a separately approved presentation seam.

## Accepted event-driven architecture — contracts to specify in T1

### Commands, facts and state ownership

Commands request an action; events describe a committed fact. Each command has one authoritative handler, while a fact may have multiple subscribers. Example names below are proposed vocabulary, not existing exports or an approved list of game rules.

| Contract | Examples | Authority |
| --- | --- | --- |
| Command | `SubmitCombatAction`, `AttemptCapture`, `ChooseDialogueOption`, `RequestEncounterPause` | Validate identity, lifecycle, payload and eligibility; reject without partial effects. |
| Combat fact | `ActionResolved`, `DamageApplied`, `TurnStarted`, `TurnEnded`, `CharacterDied` | Produced from actual resolved engine transitions, including automatic actions and turn-start damage. |
| Encounter fact | `EscapeStarted`, `EscapePrevented`, `CharacterCaptured`, `EncounterFinished` | Produced only after configured objective effects are validated/applied. |
| Campaign fact | `ChoiceRecorded`, `RouteSelected`, `FirstDeathSceneRequested` | Produced by the campaign owner after applying consistent world-state changes. |
| Presentation reaction | Warning, dialogue line, animation, audio, results screen | Read-only consumption; may submit a new command, never modify another module's state directly. |

Proposed event envelope: type, schema version, event ID, activity/encounter instance ID, monotonic sequence/revision, causation/command ID and typed payload. Payloads identify stable sheet/character IDs separately from encounter actor IDs. Do not transport mutable state references or use localized strings as discriminants. Validate untrusted saved/content data at boundaries; exact TypeScript shapes are frozen in T1.

Campaign owns persistent deaths and flags; the encounter controller owns the active combat/objective lifecycle; narrative owns its playback cursor/queue; storage owns serialization and I/O, not gameplay truth. The event dispatcher owns none of those states. State changes use owner APIs; subscribers cannot directly mutate a global variables bag.

### Deterministic resolution and publication

1. Validate a command against the active encounter and current revision.
2. Resolve a logical combat transition through existing mechanics, collecting typed facts and a candidate state.
3. Evaluate applicable encounter conditions synchronously at declared checkpoints, before advancing another automatic turn or finalizing a conflicting ordinary outcome. Process effects through controlled handlers with bounded evaluation, not recursive event callbacks.
4. Resolve competing objectives by an explicit policy; reject/stop on undefined ambiguity rather than letting subscription order choose. Commit a consistent encounter/campaign transition, including confirmed sheet deaths.
5. Publish ordered committed facts to read-only subscribers. Subscriber order or a failed sound/animation/dialogue handler cannot change the committed result. Subsequent commands are queued, not applied reentrantly during publication.
6. Persist through the save adapter at the approved save boundaries. A storage failure is surfaced; never claim a successful save. On load, restore consistent state rather than replaying rewards/deaths or resetting the objective clock.

This is a local logical transaction, not a distributed transaction or event-sourcing requirement. Critical campaign state must be applied through the coordinator before continuation; do not rely on an asynchronous optional listener to record death after the next encounter has started. Presentation can run asynchronously after the logical result, but cannot authorize it.

### Rule model and clock semantics

Authored rules use typed events, pure TypeScript predicate callbacks, scoped counters/deadlines and explicit effect requests. Useful inputs include actor state, event action/target, inventory, flags and scoped history. No story-specific branches in combat, string evaluation, uncontrolled mutations or executable save payloads. Undefined thresholds and timing remain pending rather than being guessed in a callback.

Escape example, without invented balance values: an approved trigger begins preparation; an approved successful action cancels it; an approved deadline resolves escape if its prerequisites still hold. Capture example: an explicit eligible action produces a validated capture result without simulating a lethal hit. New actions may require narrow engine extensions; events alone do not implement their costs, success rules or terminal semantics.

Clock choice remains open. Prefer logical combat time or a named actor's turn boundaries over real seconds so reading dialogue/pausing does not consume the deadline. Specify whether the counter advances at turn start/end and what stunned/skipped turns mean. Do not assume a global round exists in the speed-based timeline. Define tie priority for lethal damage, capture and deadline expiry, and define what happens to all participants when a nonstandard outcome ends the encounter.

### Dialogue, scene control and permanent death

- Dialogue observes the same structured facts as other consumers. Select lines by story conditions, event type and participant identity; throttle repetition and retain one-shot markers.
- Scenes may show warnings or pause presentation. A modal that must pause logical advancement requests it through the controller, with an explicit resume token; closing/disposal cannot leave stale pause ownership. Ordinary banter must not interrupt turns unless authored and approved.
- Distinguish the Discord participant, their D&D sheet and active combat participation. A dead sheet cannot fight or use abilities; the member can still speak and participate in approved noncombat scenes. Do not remove all their dialogue using an `alive` filter, or resurrect the sheet because its speaker appears.
- The first-death explanation is consumed once per campaign after confirmed death, not merely zero HP/downed status. Preserve death history and encounter provenance for lines such as a death against Klarg. Record a killer only if actual facts establish one.
- Missing physical participants or alternate choices require authored fallbacks for indispensable information. Conditions apply to staging/actions as well as spoken lines. Do not invent fallback dialogue or remove intentional meta participation.

### Routing, persistence and lifecycle invariants

- Validate choice references, conditions, route targets and fallback paths. Unchosen/locked/skipped nodes differ from resolved ones. Map progress follows the chosen route, not a hardcoded next index; unknown future route length must not display a fabricated fixed total.
- Save campaign flags/deaths, choice results, active encounter/rule state, counter/deadline position and consumed markers together at consistent boundaries. If mid-scene saving is approved, include cursor, selected branch and resolved checks. Do not reroll or reapply a committed choice on load.
- Keep combat snapshot v1 compatible. A versioned application envelope can wrap it and encounter-rule state; any necessary migration needs separate tests and explicit scope. Do not add an undocumented field to the strict snapshot decoder.
- Use instance/revision IDs to reject duplicate completions, stale events and callbacks from disposed encounters. Subscribe/unsubscribe with screen lifetime; returning to a stage must not multiply handlers.
- Do not promise exactly-once transport. Apply gameplay effects idempotently with persistent source IDs where needed; distinguish state restoration from live notification delivery.
- No external broker, network retries, distributed services, universal plugin engine or event-log database for this scope. Test the small local boundary before expanding its event vocabulary.

### Approved authoring direction — implementation pending

Use a separate progression JSON per character, for example `data/progression/characters/<character-id>.json`, rather than adding fields to the existing combat actor JSON. The accepted shape uses `schemaVersion`, `characterId`, `actorId` and `abilityUnlocks` (entries with `level` and `abilityId`). Keep initial level-one abilities in the same learning table. Ability IDs reference the existing catalog; never copy damage, effects or charge definitions into this file. Character/actor identity mappings must be validated against real definitions. The illustrative IDs and learning levels shown in conversation are not approved gameplay values.

Keep cumulative XP thresholds in a separate progression table so shared thresholds are not duplicated across characters; whether every character uses the same curve remains a product decision. Current earned XP and learned state belong in the save, not in authoring definitions. This adds explicit references and validation work, but preserves the combat schema and its strict loader. No JSON files or invented learning values are introduced by this proposal.

## Flow and visual proposal

`Map → optional pre-scene → activity → accepted result → optional post-scene → updated map`.

Stage/chapter endings can add optional exit and entry scenes. Save/consume their progress explicitly if resumable narrative is selected. The final stage must reach campaign completion rather than trying to open a nonexistent next node.

Map proposal: begin with an illustrated linear path using HTML controls and SVG connectors; conditional route presentation is a later extension of the same module. Show chapter/stage, route-aware progress, encounter icons, boss treatment and distinct resolved/current/pending/skipped states. Only eligible nodes can start; an unlocked branch may offer an authored choice. Narrow-screen layout and keyboard focus must remain usable; status cannot depend on color alone. Art assets remain separate from controls and data. Follow the project UI skill; do not redesign the combat HUD or characters.

Narrative proposal: a separate scene presenter can use backgrounds, portraits and dialogue; video playback is not assumed necessary. Battle banter is a distinct lightweight overlay, not the mechanical log and not a mandatory modal after each action. Missing narrative references must fail validation or remain explicitly absent, never spawn fabricated dialogue.

Progression proposal: accepted encounter result → apply approved XP once → resolve all crossed level thresholds → unlock abilities from the existing learning table → show a concise reward/level-up summary → return to the map. Applying level-ups after encounters is a proposed timing policy, not yet approved. It must not force a narrative scene after every fight. The next battle receives the updated roster; the current battle's mechanics remain unchanged. Do not assume leveling heals characters, restores resources or raises combat stats without an explicit rule.

## Product decisions that block only affected work

| ID | Decision needed | Affected work / safe default during planning |
| --- | --- | --- |
| D1 | What happens on defeat: retry, checkpoint return or another rule? | Result navigation and saves. Never mark defeat as completed; do not choose a retry policy silently. |
| D2 | Which HP/resource states persist, and how is the active party selected from surviving sheets? | Persistent sheet death and Discord participation are established separately. Never use fresh-battle defaults to revive dead sheets; roster/resource preparation needs an explicit adapter policy. Seven narrative members do not imply seven simultaneous battle slots. |
| D3 | What exactly does rest recover or allow preparing? | Rest effects and acceptance tests. No invented HP percentages, revival or spell resets. |
| D4 | Save only between activities, or resume battles/dialogues mid-activity? Single or multiple slots? | Persistence UX and schema. Active-battle snapshots are feasible, not yet a final product decision. |
| D5 | Specify the first objective's trigger, required action, cost/success conditions, clock unit, counter boundary and terminal outcome policy. | T13. Escape/capture are now concrete authored candidates, but no exact timer, action, recovery or tie priority has been approved. |
| D6 | Which authored scenes need video/animation versus portrait dialogue? | Asset/player scope. Basic data and dialogue support do not require a video pipeline. |
| D7 | Translate the now-present ability tables when progression work is authorized; resolve XP thresholds/starting level/level cap then. The separate progression JSON direction is approved (L8). | Source: `context/discord_survivors_2_habilidades.md`; preserve provisional/conditional entries. Concrete progression does not block the campaign-first slice. |
| D8 | What grants XP, how much, to which characters, and when do level-ups take effect? | Reward application, defeat/retry handling and UI. Do not assume shared XP, survivor-only rewards or mid-battle leveling. |
| D9 | Are learned abilities all immediately usable or chosen in a loadout? Does leveling affect stats? | Roster projection and preparation UI. Learning new abilities is required; loadout limits and stat growth are not authorized by implication. |
| D10 | Which narrative pauses suspend logical combat, and when should the first-death scene play after death is confirmed? | T7/T9/T13. Nonblocking banter stays nonblocking; do not turn reading time into objective time. |
| D11 | Resolve authored branch gaps before activating those paths. | Examples from review: successful but refused/unaffordable Sildar bargain, prior Iarno reference, captured staff ownership, Papafrita ending conditional on interrogation method, rescue-flag naming. Do not silently rewrite scripts. |
| D12 | Define actual skill checks, shop/inventory transactions, offering eligibility and tactical/hostage effects when their stages are implemented. | These are not supplied by a dispatcher. Preserve fixed scripted dice jokes; do not invent difficulties, prices, collateral damage or combat advantages. They do not block the minimal ordinary-battle slice. |

Ask one focused question when an affected task becomes ready. These decisions do not prevent defining module boundaries or validating campaign data.

## Tasks and dependency order

All implementation tasks are **not started / unassigned / no commit**. Proposed route is inline unless a real delegation trigger applies; assigning multiple models is optional, not automatic authorization to launch them.

| ID | Requirements | Deliverable, including its tests | Depends on | Completion evidence |
| --- | --- | --- | --- | --- |
| T1 | S1–S15 | Review the completed intended story corpus and reconcile current tree; validate representative content mappings, then freeze event/command/state contracts, checkpoints and first-slice surfaces | Story corpus provided for schema review; separate authorization before source implementation | Author-reviewed content semantics, contract ownership, command rejection, timing boundaries, compatibility baseline and unresolved rules documented; no hidden assumptions |
| T2 | S2,S3,S5,S9,S12 | Campaign data and reference validator with bounded conditional routes | T1 | Valid linear/choice fixtures; reject duplicate IDs, invalid conditions/targets and absent required fallbacks; counts not hardcoded |
| T3 | S2,S4–S6,S12,S13 | Campaign state owner, route resolution and activity lifecycle | T2,T12; D1/D2 for affected outcomes | Linear and chosen routes, negotiated completion versus skipped stage, death/participant separation, repeated/stale completion rejection, final-stage/campaign tests |
| T4 | S1,S5,S11,S15 | Combat adapter/controller integration and screen lifecycle using structured facts, preserving standalone battle | T1,T3,T12; T13 only for later objectives; T11 only for later progressed rosters | Existing encounter opens/closes; ordinary victory/defeat unchanged; ordered facts include automatic turns; no log parsing; cleanup and isolation verified |
| T5 | S4,S12 | Functional map and later conditional-route presentation | T2,T3; T4 for integration | Correct status/progress; only eligible nodes start; resolved negotiation versus skipped path; keyboard/narrow-layout checks; return from battle |
| T6 | S8,S11–S15 | Consistent versioned campaign save and browser adapter; rule/progression state added with their units | T3,T4,D4; D2 for carryover; T13/T11 when those are integrated | Round trip, invalid/version errors, storage failure, no restored dead sheets, no duplicate choices/completions; counters/one-shots and XP deduplication tested at integration |
| T7 | S6,S9,S12,S13,S15 | Conditional narrative presenter, choices and first-death scene integration | T2,T3,T12; D10/D11 for affected scenes; T6 for approved resume behavior | No forced scenes between ordinary battles; dead sheets never fight but members can speak; fallback/branch correctness; confirmed first death triggers once; one choice effect per selection |
| T8 | S5 | Rest activity and approved effects | T3,D2,D3; T6 for persistence | Exactly the approved preparation/recovery occurs once; cancel/reload behavior defined and tested |
| T9 | S7,S13–S15 | Event-driven battle dialogue consumer and warning/pause presentation | T4,T7,T12; D10; T13 only for objective-specific messages | Correct action/target triggers, bounded repetition, dead-versus-participating speaker rules, controlled pause/resume, no changes to combat outcome when consumer absent/failing |
| T10 | S1–S10,S13,S15; S11 seam only initially | First authored Stage 1 flow and Stage 2 transition | T4–T8,T12, authored content or labeled fixtures; T11 deferred | Event → three combats → event → rest → next stage; persistence/death policy respected; no combat rewrite; implementation uses same event contracts as later units |
| T11 | S1,S11 | Independent character progression, authored learning data and concise level-up feedback | T1,D7,D8; D9 for loadout/stat effects | Below/exact/above threshold, multiple levels in one reward, approved cap behavior, correct ability unlocks, no duplicate XP or learned IDs, invalid data rejection; existing abilities unchanged |
| T12 | S1,S15 | Local typed dispatcher, command routing contracts and scoped subscription lifecycle | T1 | Stable ordered delivery, rejection without mutation, no reentrant command application, isolated presentation-handler failure, unsubscribe/disposal, no external broker; implementation stays minimal |
| T13 | S1,S14,S15 | Encounter-rule evaluation at logical checkpoints and one approved objective, with supported terminal result | T4,T12,D5; D10; T6 integration if resumable | Deadline/interrupt/capture eligibility and tie policy tests; batched automatic turns cannot bypass objective; standard battles unchanged; rule-state resume and duplicate effect tests |
| T14 | S8,S12–S15 | Integrated conditional-story demonstration using a bounded authored branch and approved objective | T5–T7,T9,T13; relevant D11/D12 resolutions | Choice/negotiation/route consistency, first-death meta participation, capture/escape consequence, save/reload and repeat-visit tests; no missing fallback blocks progress |

Planning execution waves (implementation still requires authorization):

1. **Contracts and foundation:** T1, then T2 and T12; both may be independent after contracts are frozen.
2. **Ordinary campaign circuit:** T3 → T4 → T5/T6. No custom objective or XP requirement in this slice.
3. **Authored story:** T7/T8 → T10, resolving only decisions required by the selected stage.
4. **Reactive encounters:** T13 and T9 after their prerequisites, then T14. Freeze the first objective's gameplay semantics before coding it; do not implement every later boss at once.
5. **Later progression:** T11 remains deferred; reserve integration contracts but do not make XP block the above waves.

Task IDs are stable, not numeric scheduling order. Dependencies and shared surfaces constrain parallelism even within a wave. Every writer owns its behavior plus tests/docs; the coordinator owns shared contract changes and integration.

First vertical slice: T12 plus T2–T6 with a development-only two-combat route. It proves map → battle → result → save → map using the shared event boundary without changing ordinary combat rules or implementing XP. Then integrate authored narrative/rest and one bounded conditional encounter. Recovery effects and objective actions still require their own decisions. Loading all 16 stages is content work after the slice, not a prerequisite for proving the architecture.

## Multi-model execution rules

- A coordinator owns shared contracts, application wiring, git operations and final integration. Task workers own one bounded behavior with its tests/docs.
- Do not assign models to dependent tasks simultaneously. After contracts are frozen, map presentation and narrative presentation may be independent units if their file surfaces and fixtures are disjoint; both still need later integration.
- Parallel writers must use separate worktrees. Do not have multiple models edit the same working tree or shared files. Each receives its exact paths, dependency revision and the relevant S#/T#/D# entries.
- No worker may change shared contracts, combat internals, package dependencies or another unit's files outside its explicit task authorization. T4/T13 may receive narrow preapproved orchestration/extension surfaces; this is not permission to refactor the engine. Return other integration issues to the coordinator.
- Every handoff includes: baseline revision, exact allowed surfaces, skills to load, existing helpers to reuse, invariants, tests to run, known baseline failures, decisions still open and explicit non-goals.
- Every return includes: specs covered, diff summary, actual RED/GREEN evidence where applicable, test commands/results, outstanding risks and integration notes. Another model's assertion is not proof of a test run.
- Keep test/docs/code for one behavior together. Avoid separate writers for tests and implementation of the same behavior.
- Before merging units, compare their contracts and run one integrated stage flow. Record any accepted requirement changes here before continuing.

## Verification strategy

Planning-only change: structural readback; no runnable RED test applies. No application test pass is claimed by this document.

For future behavior changes, use a deterministic failing test before implementation when the expected result and runner are available. Test through the public campaign/application interface; preserve existing combat behavior and tests. Use isolated external scratch storage for save/reload probes.

Observed scripts in `package.json`: `npm test`, `npm run typecheck`, `npm run build`, `npm run typecheck:web`, `npm run build:web`, `npm run test:browser`. Select relevant focused tests per unit and execute applicable integration/full checks at delivery; do not claim all scripts were run during planning. Browser validation should cover the actual map/battle/event/rest transitions, not just mocked DOM status. Visual acceptance remains separate from automated tests.

Persistence, shared integration and lifecycle changes require a fresh risk assessment before implementation; concurrency or persisted-format changes may need independent verification. This planning document does not preapprove those changes or claim a risk-free implementation.

Additional event/condition acceptance gates: replaying the same command/result must not duplicate effects; installing or removing a read-only dialogue/sound subscriber must not alter gameplay; stale encounter events cannot affect the current stage; failed commands preserve state; saving/loading preserves confirmed deaths, choices and active deadlines without rerolling; ordinary combat output and behavior remain compatible when objectives are absent. Test event ordering at player actions, enemy actions, poison/start-turn effects, skipped turns and terminal boundaries. Assert that messages originate from real facts, not fabricated intermediate states inferred from the final snapshot. Failure policy and outcome priority must be specified before tests can claim correctness.

## Log

- **L1 — 2026-11-17, authorization:** “ok tenmos que hacer un plan dejar acentado todo porque lolp mas seguro es que tire varos modelos para cada cosa posible”. Authorized durable planning documentation, not game implementation or publication.
- **L2 — Boundaries:** User requested analysis only initially, then explicitly required modularity with existing combat untouched except potentially dialogue. Story is being authored now. No final story, recovery rules or defeat behavior were approved.
- **L3 — Evidence:** Initial mapping attempt used the wrong `explore` agent and was denied. Configuration permits `gentle-ai-explore`; the corrected read-only exploration completed. Parent verified `createBattle`, `BattleView` and `openBattle` with CodeGraph. Do not repeat the claim that exploration is generally unavailable.
- **L4 — Workspace:** Existing branch `feat/combat-engine`; `context/` and UI reference assets were already untracked before this document. Preserve them; do not bulk-stage or overwrite unrelated material. No commit, push or PR requested.
- **L5 — Next action:** Review the plan with the human. Upon implementation authorization, start T1 and resolve the first blocking product decision for the chosen slice. No implementation task is complete merely because it appears in this document.
- **L6 — 2026-11-17, requirement addition:** “a todo esto pensa que los personaje ganan exp asique tiene nivels eso no se si lo pensamos pero al ser un rpg tiene que subir de nivel y poder aprender habilidades que ya estan definida a que nivel aprenden”. Added S11, progression module/contracts, D7–D9 and T11; updated T4/T6/T10 and first-slice dependencies. Learning levels are authored already according to the user; source location and runtime implementation remain unverified. No task was previously completed, so none is falsely reopened or marked delivered.
- **L7 — 2026-11-17, clarification:** “no la puse pero sera un json o es una propiedad en el json del personaje que te dice que aprentde en cada nivel decime vos como lo queres”. Learning data is not in the repository yet. Recommended separate per-character progression JSON referencing existing ability IDs, with XP thresholds separate and live progress in the save. This is a format recommendation, not an approved schema or implementation. Updated D7 and current evidence; no gameplay values were selected.
- **L8 — 2026-11-17, confirmation:** “ok”. User accepted the preceding recommendation: separate per-character progression JSON with ability unlock levels, existing ability catalog references, separate XP thresholds and live progress in the save. Updated the authoring direction and D7; this confirms the design, not authorization to implement gameplay or approval of illustrative values. All implementation tasks remain not started.
- **L9 — Authored material:** User added Stage 1 as six step Markdown files under the stage folder, plus `LEEME.md`, and supplied the updated Tomi document and `context/discord_survivors_2_habilidades.md`. Read-only inspections verified these files. Earlier statements that learning data was absent describe an earlier point in the conversation, not the current inventory. Ability tables are provisional and contain mechanics not necessarily supported by current combat; converting data never implicitly authorizes mechanics changes.
- **L10 — Engine clarification:** “esoe de gotod no le des bola”. Ignore the updated story document's Godot mention; retain Phaser + TypeScript.
- **L11 — Authoring authorization and format revision:** User authorized contract and story conversion, then requested “Ok que sean objeto y no jaon para ponerle callback” and confirmed “Si” to replacing all planned story JSON with TypeScript modules. Later: “Y que las carha sea en pedido no todas”. Authoring uses trusted typed callbacks and dynamic-import loading. The active task record and contract document track validation; no combat runtime implementation or publication is implied.
- **L11 — Priority clarification:** “pensa esto todabia solo hicimos el compbate nada mas lo de experiencia es cuando termina el combate no me interesa tanto y es mas cro que n dnd es cuadno se toman descanso”. The user then confirmed “si asi es la idea” to prioritizing map/encounters/narrative/rest with external progression deferred. Removed T11 as a first-circuit dependency. XP awards, level-up timing and rest recovery remain distinct unresolved rules, not automatically approved D&D behavior.
- **L12 — Session handoff:** “listo puedo salir e ir a otra sesion para segir?”. Updated the resume point and task dependencies before closing. Only planning documentation changed; no implementation tasks completed, no gameplay changes or commits.
- **L13 — 2026-11-18, conditional story scope:** “che hice unos pequeños cambios que es que va a ver deciones y los dialogos vana acambiar dependiendo de cual esta vivo o no estos so por cinematica y capas por que stage se hace o no que tan complicado ves esto no estoy diciendo que cambies el plan solo que pense que tan comlicado lo vez y que plantearias de hacer”. Initial response remained read-only; later planning authorization L17 permits incorporating the discussed architecture, not inventing new story.
- **L14 — Narrative death clarification:** “y ademas toma lo de mprimera mueste md que explica tambien cosas de la trama y porque los que murieron sigen hablando o en la histia sigen haciendo cosas”. Reviewed the first-death document explicitly; keep Discord participant and D&D sheet separate. Full read-only story review covered 53 Markdown files. No historical full snapshot was available to claim an exact text diff.
- **L15 — Conditional combat proposal:** “lo de scape  podria ser hacer tal accion antes de que pase x cantidad de tiempo y capturarlo vivo seria tambien hacer algo en especifico entiendo que aca ahir que tocar el sistema de combate para que pueda tener condciones como de tiempo o cosas asi pero que no sea cosas de la narrativa si no condicionales igual aca podria sobre salir otro modulo que escuhca acciones de combate y dispara eventos es mas las charlas en combates tendria que ser asi”. Plan generic checkpoints/events/objectives; no boss-specific core logic, invented timer or capture mechanics.
- **L16 — Dispatcher and modularity:** “Si es mas tendria que haber un escuchador general que reciba datos y despues llame a todos otros modulos es decir tipo un rabiq  entonces algunos son scuchadodres y despiran cosas como dialogos, otro de eventeos del juego y asi sucesivamente y que el stage del combate eschuque tambien evento que puede cancelar o poner mensaje y con eso solucionamos tanbien escuchadoe tendiras uno que gurade muerted o variables globales para saber que pasa”. Follow-up: “Asi como trabajaria microservicios en este casos modulos”. Proposed local modular monolith, command/event separation, deterministic authority and owned campaign state; no external queue server.
- **L17 — Planning authorization:** “Ok con eso creo que podes avanzar y definirlo en la planificacion”. Updated S1/S2 and added S12–S15; reconciled obsolete no-bus/linear-only/absent-table statements, added architecture contracts, D10–D12 and T12–T14, and updated dependencies/verification. All gameplay tasks remain not started. Documentation only; no source implementation, new dependencies, story edits or commits.
- **L18 — Story-first intention:** “Creo que voy a terminar toda la historia para ya pasarte toda la historia y definir bien el json como seria para que lo puedas tomar con sus dialogos condiciones o eventos que necesite”. Record the intended sequence: finish authored Markdown, review actual requirements, validate representative JSON mappings, then freeze runtime schemas. Do not treat this tentative authoring intention as an approved complete schema or authorization to implement. Updated the resume point and T1; no source or story changes.
