# Tactical content schema v2

W4 adds validated tactical definitions. It does not enable tactical campaign encounters yet.
Existing v1 content loads unchanged, without invented movement values or attack geometry.

## Data fields

Set `schemaVersion` to `2` to author the optional fields below. Unknown fields remain errors.

| Definition | New field | Meaning |
|---|---|---|
| Ability | `tactical.range` | Square-grid range; all eight surrounding cells are distance one. |
| Ability | `tactical.maxElevationDelta` | Maximum height difference from attacker to aim cell. |
| Ability | `tactical.area` | Non-empty unique `{x, y}` offsets relative to the aim cell; negative offsets are valid. |
| Ability | `tactical.targetFactions` | Non-empty unique `ally` / `enemy` entries relative to the caster. |
| Actor | `movement.allowance` | Orthogonal movement steps per turn, independent of climbing. |
| Actor | `movement.maxStep` | Maximum height difference per movement step. |
| Encounter combatant | `cell`, `elevation` | Spawn coordinates and terrain height; supply both together. |
| Encounter | `escape` | T13 deadline shorthand: `{ combatantId, afterTurns }`. Equivalent to a battle deadline whose effect is that enemy escaping. The battle setup may replace it, disable it with `null`, or block it; only an enemy of the same encounter is accepted. |

`escape.afterTurns` is an integer from 1 to 999; the clock itself is battle state, not content.
Coordinates and heights are non-negative safe integers; area offsets may be signed safe integers.
Ranges and movement values may be zero. Spawn cells are unique across both sides.
Board dimensions and actual terrain consistency must be checked when constructing the tactical board.

```json
{
  "range": 1,
  "maxElevationDelta": 1,
  "area": [{ "x": 0, "y": 0 }],
  "targetFactions": ["enemy"]
}
```

This is an illustrative `tactical` object, not an approved character ability.

## Compatibility boundary

- V1 remains strict: tactical fields require v2, and existing v1 output keeps its original shape.
- V2 can contain unchanged legacy definitions. Missing tactical fields remain absent rather than receiving guessed defaults.
- Loading retains the source schema version. There is no automatic file rewrite or save migration.
- Legacy `position` slots remain required in W4; replacing them and mapping old spawns belongs to the runtime/save integration.
- `createEncounter` rejects v2 explicitly instead of silently dropping spatial rules or producing a legacy snapshot that cannot preserve them.
- Targeting definitions structurally match the W3 targeting rules. Wiring them to live encounters, hit/damage resolution and saving is still pending.
- Sight-blocking cells are not inferred from spawn height; the obstacle-height policy remains open.

## Verification

`npx vitest run tests/tacticalContent.test.ts tests/content.test.ts`

The full suite and both TypeScript checks must also pass. See `14_PLAN_INTEGRACION_TACTICA.md` for W5 and subsequent integration stages.
