# Tactical turns and party interactions

W6 provides domain APIs for split movement, one action, shared potions and visible inspection points.
It reuses the existing deterministic combat engine and does not replace the battle screen or campaign flow yet.

## Turn APIs

Import from `src/combat/tacticalTurn.ts`:

| API | Result |
|---|---|
| `beginTacticalTurn(session)` | Schedule one actor, apply start-of-turn effects once, allocate its configured movement. |
| `moveTacticalUnit(session, cell)` | Spend only path cost; preserve the acted flag. |
| `previewTacticalAbility(session, abilityId, aim?)` | Return area cells and eligible living targets without rolling or spending resources. |
| `confirmTacticalAbility(session, abilityId, aim?)` | Recompute the preview, resolve each target and publish one action/charge transaction. |
| `endTacticalTurn(session)` | Explicitly finish, forfeiting unused action/movement. |

- Acting does not end a normal turn while movement remains. Spending all movement does not end it while the action remains.
- Automatic normal ending requires both `acted` and zero remaining movement. Being unable to find a destination does not forfeit movement automatically.
- Incapacitated turns are skipped using existing poison/stun rules. Terminal outcomes use existing permanent-death finalization; these are lifecycle cleanup, not extra action costs.
- Dead/downed units remain in the board. All occupied cells are traversable but invalid movement destinations, including dead units as confirmed by the user.
- Starting a turn is separate from loading. Loading never schedules, rolls, heals, ticks conditions or refreshes movement.

## Battle deadline

A battle may run out of turns, and the encounter declares what happens then. The session carries a
`deadline` (`null` without a limit): `afterTurns`, `turnsElapsed`, `blocked`, `fired` and an `effect`
of `{ kind: 'defeat' }` or `{ kind: 'escape', combatantId }`. An escaping enemy is one consequence of
the limit, not a separate mechanic.

- The clock advances once per completed turn, wherever a turn ends (`endTacticalTurn` or an automatic
  end inside `finishTacticalCommand`).
- It fires when `turnsElapsed` reaches `afterTurns` and the clock is not blocked. A defeat effect always
  applies; an escape effect also needs the named enemy alive. A blocked clock stops at its limit and
  never fires retroactively. A dead escapee never fires and its clock rests unfired at the limit, which
  the serialized session accepts for that state only.
- A fired deadline is terminal: `tacticalOutcome` returns `defeat` or `escaped` and further commands are
  rejected. Downed allies still die at closure; an escaping enemy is never marked dead.
- A party wipe is a defeat even when the clock fires on the same completed turn, so the campaign never
  continues with no living combatant.
- The deadline comes from the battle setup when the story declares it, otherwise from the encounter's
  content `escape`. `deadline: null` disables a content-declared one and `deadlineBlocked` disables the
  effective clock without restating its parameters.
- The serialized session validates the clock against the encounter combatants and rejects malformed
  values (unknown escapee, unsupported effect, out-of-range progress, inconsistent fired flag).

## Ability execution

Abilities require explicit W4 `tactical` metadata. Area offsets and factions come from data; no canonical kits are invented.
Eligibility combines tactical factions, the existing `target` policy and living status. Preview and confirmation share that selection.
Self/zero-range support abilities can omit `aim`: preview immediately shows their recipients, and effects still require confirmation.

One supported damage effect rolls exactly once per affected unit through `useContentAbility`; healing rolls nothing.
Area targets execute on private state with the original ledger, publishing one charge decrement only after every target succeeds.
A late failure preserves the original HP, action, movement, charges and RNG.

Multiple-effect tactical abilities and self-damaging areas are explicitly rejected, including during preview. They require a defined multi-effect/simultaneous resolution policy rather than silently changing the legacy engine's dice semantics.
Empty eligible target lists cannot be confirmed.

## Items and inspection

Import from `src/combat/interaction.ts`:

- `useTacticalPotion(session, potionId, targetId)` uses the shared party inventory and existing capped healing. It spends an action but retains movement and cannot revive downed/dead units. Definition selects self/ally, healing, range and elevation tolerance.
- `inspectTacticalLocation(session, locationId)` spends the action on both success and failure, preserving movement. It rolls `d20 + configured statistic modifier` against the location's configured difficulty.
- Success adds one potion to shared inventory without healing anyone. Failure adds nothing. A found reward cannot be collected again.
- Every search point exposes its cell and attempted/found state for later rendering; points are not hidden by this API.
- Search range/elevation, statistic, difficulty and retry-on-failure are explicit scenario configuration. No character values or repeat policy become global defaults.
- Interaction reach uses the configured square-grid distance and elevation tolerance. Item/search APIs do not infer a ranged-attack line-of-sight rule.
- Party inventory and inspection commands are available to living allied actors, not enemies borrowing the party's items.

## Session setup and persistence

Import `createTacticalSession`, `exportTacticalSession` and `importTacticalSession` from `src/combat/tacticalSession.ts`.
The separate session envelope has version `1`, containing an unchanged W5 tactical snapshot version `2` plus:

| Field | Explicit configuration/state |
|---|---|
| `allowances` | Movement allowance for exactly each saved combatant ID. |
| `potions` | Unique definitions: ID, healing, self/ally target, range and maximum elevation difference. |
| `inventory` | Unique potion IDs with non-negative safe integer quantities. |
| `searches` | Unique locations with cell, reach, statistic/difficulty, reward, retry policy and attempted/found state. |
| `checks` | Unique `(unitId, statistic)` modifiers, bounded for a safely representable d20 total. |

All fields are required; use empty arrays when a scenario has no items or inspection points.
The active saved allowance must match session configuration. Unknown fields, missing references, unsafe numbers and inconsistent state are rejected rather than defaulted.
Save the session envelope to retain inventory/search state; exporting only its nested W5 snapshot deliberately exports combat state only.
No existing W5 codec or file publication API is changed. File/UI and campaign adapters remain later integration work.

## Verification

`npx vitest run tests/tacticalTurn.test.ts tests/interaction.test.ts tests/tacticalSession.test.ts`

Also run the full suite and both typechecks. Test fixture numbers are illustrative only.
