# Author a cinematic map and its actions

Keep speech in `NarrativeScene` and staging in `StagePlan`. The existing dialogue
screen displays portraits and manual dialogue; DS1's `ScenePlayer` executes the
registered movement, camera, appearance and prop commands behind it.

## Register a scene

1. Define a `StageMap`: world size, named points, actor positions/facing/variants,
   props and a background painter ID. The prologue's `intermediate-server` is a
   technological transfer deck surrounded by void, not a forest or a town.
   `stageMapPainters` also exposes an empty `void` painter and the original
   PC-room painter; another location can register its own painter.
2. Give speech lines stable IDs. Bind a `StagePlan.cues` entry to the line that
   should appear **after** its actions. Do not key actions to text or array offsets.
3. Pass the plan through `openDialogueScreen({ stagePlan, ... })`. The prologue
   uses the `cinematicStages` scene registry in `prologueStage.ts`.
4. Set `startsAtLineId` when only part of a mixed scene is staged: the stage
   replaces the static backdrop and portrait row from that authored line onward,
   and earlier lines keep the ordinary dialogue look. Campaign closing stingers
   are registered in `campaignStages.ts`. Stage actors with an `enemies/...`
   datasheet id (for example `enemies/ghoul`) paint through the battle sprites.

```ts
const cue = {
  'creation.open': [
    { type: 'move', actor: 'maxi', to: 'console-user', duration: 0.9 },
    { type: 'prop', prop: 'creation', state: 'solago' },
  ],
};
```

The map owns `maxi`, `console-user` and `creation`. The DS1 executor validates
references before playback. World coordinates use the same letterboxed camera
for the map, bodies and props; actor art comes from the existing sprite registries.

## Playback rules

- Actions hide dialogue and portraits. **Skip action** finishes the action's
  presentation state without advancing the held speech line.
- Speech restores the portraits and panel. **Continue** advances manually;
  **Skip** retains the existing no-choice scene-skip behavior.
- Cues run once per playback, not again on resize or a repeated `present()`.
- Positions, facing, props and camera persist after a cue. No automatic walk-in
  or camera drift runs between lines.
- Disposal cancels the action and animation frame. Staging never writes saves,
  campaign flags, resources or the dialogue cursor.
- Props may declare an `owner` actor ID. A `hand-terminal` is drawn at that
  actor's free hand after the body, follows position/facing, and keeps its text
  readable. The prologue instead uses a fixed `terminal` at `creation-terminal`
  (`[1570, 370]`), without an owner. Fixed terminals render after actors so their
  screens remain visible beside Maxi during creation and the agent scene.

The prologue registers arrival/transformation, Maxi's route to creation, separate
Solago/Warrior summoning, Solago's accidental effect, and the agent interface.
Visual approval remains separate from functional verification.
# Campaign finale

- Preview the first clear at `/cinematic.html?scene=ending.first-clear` and the return at `/cinematic.html?scene=ending.return`. Previews neither change save data nor navigate.
- Set `VITE_NEXT_GAME_URL` to the next game's absolute HTTP(S) URL. After the first clear in a browser, the campaign saves and the loader forwards to that URL with `from=discord-survivors-2`. With no destination, the loader offers a way back to the completed campaign instead.
