# Narrative dialogue presenter (T7)

`openDialogueScreen(root, initialView, { advance, choose })` renders one narrative
playback read model: title, explicit speaker label, line, offered options, Continue and
a finished/selection state. It returns `present(view)` and idempotent `dispose()`.

- `advance()`/`choose(optionId)` return `{ ok: true, view }` or `{ ok: false, message }`.
  The caller coordinates campaign consequences; the presenter never records a choice.
- A click is invoked once while a response is pending; stale or detached controls from a
  previous presentation cannot act, and `present` after `dispose` is inert.
- Focus returns to the equivalent action after re-rendering. Status is visible text, not
  colour alone.

`fixtures.ts` holds two compatible development scenes (`alpha`, `beta`) with explicit
cast, a conditional variant chain (wary, absent member, dead sheet, fallback) and a
last-option choice (`ridge` when scouted, `road` fallback). `narrativeContext` builds the
read-only contexts for `full`, `wary`, `absent`, `dead-sheet` and `scouted`.

Development page (`npm run dev`):

- `?fixture=alpha|beta` selects the fixture; unknown values fail instead of defaulting.
- `?case=full|wary|absent|dead-sheet|scouted` selects the read-only context.
- The page commits playback choices and reports the committed proposal, but applies no
  campaign consequence. It is a development fixture, not the shell or real story.

The first-death integration seam is reserved by the `sheet.died`/member/sheet context
fields, the conditional variant chain and one-shot consumption; the producer and
campaign wiring remain T10. Save/resume of a cursor, logical combat pauses and menu
navigation remain separate tasks (T6/D4, D10, T15).

Browser proof:

```sh
npm run test:browser -- tests/browser/dialogue.e2e.ts tests/browser/campaignMap.e2e.ts tests/browser/battle.e2e.ts tests/browser/battleLifecycle.e2e.ts
```

## Campaign scenery

Open `/dev/dialogues.html?scene=c3.s3a.step4.before` to preview the dragon tower.
`dialogueLocations.ts` maps story steps (including rest and choice variants) to
named cells in 3×3 sheets under `web/assets/dialogue/`. Cells run left to right,
top to bottom. Use source beat IDs for location changes within a conversation.
The Phandalin market retains its standalone image. The scene clips a single cell
to cover the frame; the gradient and filter never apply to portraits or controls.
Docked dialogue, void scenes and active stage plans retain their own presentation.
