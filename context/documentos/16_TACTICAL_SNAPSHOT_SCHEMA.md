# Tactical combat snapshots v2

W5 adds a separate save codec and explicit v1 migration. Existing v1 readers, writers and file publication remain unchanged.
These APIs do not yet connect tactical saves to campaign autosave or the battle screen.

## APIs

Import from `src/combat/tacticalSnapshot.ts`:

| API | Behavior |
|---|---|
| `exportTacticalCombatSnapshot(snapshot)` | Validate and serialize v2; returns JSON bytes, not a file write. |
| `importTacticalCombatSnapshot(source)` | Validate and restore exactly the saved v2 state. |
| `migrateCombatSnapshotV1(source, migration)` | Validate v1 with the original codec, then add explicitly supplied spatial state. |

All return `SnapshotResult`. Invalid input returns an error code, path and message.
No API starts turns, rolls dice, ticks conditions, heals characters, restores charges or finalizes deaths.

## Saved state

The v2 root contains exactly `schemaVersion`, `content`, `combat`, `uses`, `board`, `movement`, and `sightBlockers`.

- `schemaVersion` is `2`; it is independent of the embedded content version.
- `content`, `combat`, and `uses` preserve the original validated core, including HP, permanent deaths, downed states, RNG, timeline readiness, conditions, acted flag, rescue history and historical usage records.
- `board` contains dimensions, every terrain cell with elevation/blocking, and exactly one positioned entry per saved combatant ID, with `maxStep`.
- `movement` is null without an active turn. Otherwise it stores that turn's `unitId`, `allowance`, and `remaining`, with `0 <= remaining <= allowance`. An acted or poison-downed active actor is still a valid saved state.
- `sightBlockers` preserves the explicit scenery occlusion mask independently of movement-blocked terrain.

Terrain elevation is authoritative; positions are not duplicated inside the legacy combatant records.
Dead/downed combatants retain their positions. The user confirmed that dead units do not free their cells: movement can cross them but cannot stop on them, matching W1 occupancy rules.

## V1 migration

Supply a `TacticalMigration` with:

1. `terrain`: explicit width, height and tiles.
2. `slots`: explicit `{side, position, cell, maxStep}` mappings matching exactly the saved combatants, with no unused entries. Ally slot zero and enemy slot zero are different keys.
3. `movement`: an explicit allowance and remaining budget for an already-active turn, or null for an inactive turn.
4. `sightBlockers`: explicit scenery cells that occlude targeting.

Missing mappings, collisions, blocked/out-of-bounds placements and inconsistent budgets fail without changing the source.
V1 never recorded terrain or movement spent, so there is no honest automatic way to recover those values. Prototype values are not migration defaults.

Migration preserves the original content version and legacy slots; it does not rewrite existing files. Keep the original v1 bytes and save successful v2 output to a new destination when a file/UI adapter is integrated.
The legacy importer still rejects tactical snapshot v2, and the tactical importer requires explicit migration for v1.

## Verification and remaining integration

Run `npx vitest run tests/tacticalSnapshot.test.ts tests/snapshot.test.ts` plus the full suite and both typechecks.
Tests cover stable roundtrips, independent restored state, spent movement, deaths, poison-downed active turns, historical charges and rejected input.

W6 owns turn-resource lifecycle. Later presentation/campaign work owns selecting a real map and file/UI adapters.
This codec does not remove W4's guard against feeding v2 content into the legacy slot-based encounter constructor.
