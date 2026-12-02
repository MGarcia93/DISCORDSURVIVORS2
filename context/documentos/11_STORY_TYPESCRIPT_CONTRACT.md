# TypeScript story modules — authoring contract v1

Stories are trusted TypeScript objects with synchronous condition callbacks, loaded on demand. They are not JSON saves, a sandbox, or an implemented campaign runner. Combat remains unchanged.

## Quick path

1. Author one default-exported `StoryDocument` per step, stage index or global scene. Use `import type` and `satisfies StoryDocument`; do not import other chapter objects.
2. Preserve the source blocks and their IDs. Add typed cues, explicit continuations, callbacks and unresolved issues.
3. Register a factory such as `'c1.s1.step1': () => import('./chapters/c1/s1-step1.js')`. Never call the factory while building the catalog.
4. Run `npm run typecheck` and the chapter's Vitest tests. Validate each document and compare reconstructed bytes with its Markdown source.

Source code: `src/story/storyContract.ts` (Node-only authoring validator/types), `storyTypes.ts` (browser-safe callback inputs), `storyCatalog.ts` (on-demand loader), `storySource.ts` (Node-only initial scaffold).

## Authoring and persistence are different

| Surface | Contract |
| --- | --- |
| Authored module | Versioned object, exact Spanish source, typed cues, pure callbacks, no top-level gameplay effects |
| Catalog | IDs and dynamic-import factories only; the requested module is the loading unit |
| Callback | `(context: StoryContext, event: StoryEvent) => boolean`; synchronous, deterministic and read-only |
| Actions | Explicit effect/activity cues sent to the responsible module, not mutations inside predicates |
| Save | Serializable identities, choices, flags, cursor, results and consumed markers; never callbacks or module objects |

TypeScript `readonly` is a compile-time authoring boundary, not runtime isolation. These modules are reviewed application code. Do not import untrusted uploaded scripts, evaluate strings or load code from save data. The future runner must provide immutable read snapshots and handle thrown/non-boolean results without advancing or granting effects. Callback return semantics require behavior tests; structural validation never invokes them and cannot prove purity.

## Conditions and event vocabulary

Use normal Boolean composition (`&&`, `||`, `!`), comparisons and read-only array queries for compound rules. Missing optional facts are unknown, not evidence that a rule succeeded. Do not turn an unresolved threshold into a guessed number or a permanently false callback; use `{ op: 'pending', issueId }` instead.

`StoryContext` exposes separate member/sheet identity, encounter actor state, flags, inventory, prior results, scoped ordered history and consumed identities. A member's cinematic presence does not imply a living or combat-eligible sheet. Optional actor fields must be supplied by the future adapter before a dependent rule can run.

The typed event names in `STORY_EVENTS` cover story advancement, stage entry/completion, choices/checks, turn boundaries, resolved actions, damage, statuses, defeated actors, confirmed sheet deaths, encounter completion, rest, inventory transactions and objective changes. Payloads distinguish actors, targets and outcomes. They are **new authoring contracts, not events already emitted by the combat engine**. Narrative must not parse existing human-readable combat logs. The controller must evaluate interrupting objectives before another automatic turn, not after a batch has finished.

Example condition for the authored Mormesk reward (identities require integration binding):

```ts
const condition: StoryPredicate = (context, event) =>
  event.type === 'encounter.completed' &&
  event.encounterId === 'spectator' &&
  event.outcome === 'victory' &&
  context.flags['mormesk.questAccepted'] === true &&
  context.actors['mormesk']?.status === 'alive';
```

This deliberately does not treat releasing the spectator as defeating it. A runtime adapter, not the callback, owns the quest flag and actor state.

## Document and cue semantics

`StoryDocument` has `schemaVersion`, `id`, `kind`, `title`, `source`, `blocks`, `cues`, `issues` and optional `entry`. `entry` is an ordered list of local cues for starting a step or global scene. Source blocks alone never imply playback: notes/indexes/alternative branches must not be shown unconditionally. Stage indexes are metadata, not playable steps. Blocks preserve contiguous original source lines, including final empty lines and original speaker labels. SHA-256 checks reconstruction; integration tests separately compare it against the actual source file.

| Cue | Meaning |
| --- | --- |
| `scene` | Present the listed dialogue/direction blocks in order; omit source-only author notes |
| `branch` | Evaluate `condition`; select `thenBlocks`/`elseBlocks` and optional ordered `thenSequence`/`elseSequence` |
| `choice` | Present authored options, each with optional eligibility callback, blocks, ordered sequence and explicit `next` |
| `check` | Refer to an actual check binding and declared outcomes; scripted dice jokes stay source blocks |
| `activity` | Request combat/boss/rest/shop/exploration through a declared or pending binding |
| `effect` | Request a whitelisted command with scalar parameters; this is not proof its handler exists |
| `trigger` | Match a typed event and optional condition; select blocks, then optional ordered sequence |

All cues may have `when` and a completion `sequence` of local cue IDs. `when` and a cue-specific `condition` must both hold. Branch-specific and outcome-specific sequences precede the common completion sequence. Activities/checks/choices must resolve before dependent sequences continue. Block arrays preserve presentation order; they do not automatically execute every cue whose provenance references a displayed line. Automatic cue sequences must be acyclic; explicit interactive continuations are separate. The runner is still pending.

Triggers explicitly declare `scope`: `campaign`, `stage`, `visit` or `encounter`; `once` applies within the corresponding instance. The future owner constructs consumed keys from rule ID plus scope identity and persists required markers. `once: false` does not authorize unbounded recursive publication. Competing terminal effects require an approved priority policy, never listener-registration order.

Continuations target a local block, another step, another stage, the end, or an explicit pending issue. Local validation checks local references. Campaign integration must check cross-document targets, exclusive routes and reachability. Referenced bindings may be `specified` (an authored identifier) or `pending` (an issue); specified does not mean implemented.

## Source fidelity and updates

### Explicit dialogue expressions

Every reviewed `kind: 'dialogue'` block declares `expression` beside its extracted text:

```ts
expression: 'smug',
```

Choose it by reading the whole conversation, not by punctuation or keyword rules. The existing frame names are `neutral`, `talking`, `angry`, `shouting`, `surprised`, `laughing`, `smug`, `thinking`, `uncomfortable`, `confused`, `bored`, and `sleeping`. Edit this metadata in `src/story/chapters/`; leave original `lines`, `text`, IDs and source hashes intact. Chapter expression tests require complete coverage, including Tomi and speaking creatures.

The field is optional at the shared schema boundary for legacy fixtures; missing metadata renders as `neutral`, with no text inference. Runtime line steps, selected variants and line views preserve explicit expressions. Stage 1 and first-death adapters forward the authored value. Characters without cinematic artwork remain text-only until their sheets are supplied. Listeners remain neutral; a laughing portrait keeps its original orientation so baked lettering stays readable rather than substituting another expression. This metadata does not activate unbound scenes or change gameplay.

`createStorySource` segments the initial source and assigns block IDs once. It returns no semantic cues: a scaffold alone is not a converted playable story. Preserve those IDs on later edits; do not blindly regenerate and renumber reviewed modules. Match speaker aliases explicitly; `member.maxi` and `member.negro` are different. Preserve the original label even when it has an alias.

Keep the Markdown provenance while converting. Changes to either representation require reviewed reconciliation; hashing detects divergence but cannot resolve it. Do not rewrite dialogues or invent missing mechanics to satisfy the validator.

## Loading and verification boundaries

Registering or listing a catalog does not invoke loaders. `load(id)` invokes only that factory and checks the returned document identity. Unknown IDs and import failures reject; they never fall back to a different story. Native module caching handles code imports; there is no custom concurrent cache, prefetch policy or eviction claim. A global-scene trigger can retain a lightweight document ID and request its content when needed. Browser bundling and the actual campaign composition root still need integration checks.

## Current conversion status

`scripts/generate-story-modules.mjs` produced one static module per authored source from the current Markdown (98 documents: 82 steps, 15 stage indexes, one global scene) plus five on-demand catalogs. It refuses to overwrite a module that is no longer marked as an autogenerated scaffold, so reviewed annotations survive regeneration. Per-chapter counts: C1 19 steps/3 indexes, C2 26/4, C3 24/5, C4 13/3, global 1 scene.

`src/story/campaign.ts` holds derived stage metadata, linear transitions, the exclusive C3 Stage 3A/3B route and the global-scene reference; it imports document metadata only. Chapter 3 route flag values (`c3.route` = `thundertree`/`wyvern-tor`) are authoring placeholders for the flag shape, not approved implementation values.

Each scaffold currently carries a `<document-id>.semantics` decision issue, so every document validates but reports `runtimeReady: false` and a pending semantic annotation. This is deliberate: the conversion preserves structure and text, while activities, choices, checks, conditions and consequences still require reviewed authoring per scene. `tests/storyConversion.test.ts` verifies 98-document coverage, byte equality, source hashes, catalog isolation, module import boundaries and route invariants.

Current contract tests cover source fidelity, references, callback acceptance/non-execution, a compound callback, event vocabulary, sequence cycles, explicit unresolved issues and isolated on-demand loading. `runtimeReady` remains `false`: valid authoring objects do not establish event producers, command handlers, save support or a playable campaign.
