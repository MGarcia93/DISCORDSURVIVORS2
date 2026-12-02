# Escape objective (T13)

Objective: implement plan task T13 from `context/documentos/10_PLAN_CAMPANA_NODOS.md` — one encounter
objective evaluated at logical checkpoints, with a terminal result the campaign can route.
Branch: `feat/escape-objective`; route: inline (one coupled behaviour); delivery: work-unit commits, no push.
Runner: `npx vitest run` for the domain, `npx playwright test` for the web screens.

## Specs

- **S1** — User: "dale" and "no necesirabamos los 2 pr lo que definims en la histria". Only the escape
  rule is implemented; capture stays a later non-lethal resolution handler (`c2.s4.step4.i.capture`).
- **S2** — Authored anchor: `c2/s4/step4` — "Glasstaff intenta huir. Tienen una última oportunidad para
  detenerlo", conditioned by `glasstaff_escape_bloqueado`, with outcomes `capturado|muerto|escapado`.
  The capability is proven with fixtures, never by wiring the authored stage (that is T14).
- **S3** — Frozen semantics (assumption, approved as "fuga como única regla"):
  a content v2 encounter may declare `escape: { combatantId, afterTurns }`. The clock counts completed
  combatant turns. When `turnsElapsed >= afterTurns`, if the named enemy is alive and the rule is not
  blocked, the encounter ends with terminal result `escaped`. Death or capture on the same turn wins the
  tie (evaluated after closure only while the escapee is still alive).
- **S4** — The block flag arrives from the battle setup (`escapeBlocked`), because campaign flags are not
  visible to the domain. Wiring the authored `glasstaff_escape_bloqueado` flag is T14.
- **S5** — Escape is terminal but is **not defeat**: the campaign records method `escaped`, the run keeps
  going, and conditional routes can read the method. Downed allies still die at closure (S18/S19 closure
  rule), and the escapee is never marked dead.
- **S6** — Out of scope: capture resolution, authored flag mapping, Stage 2, balance, legacy slot battles.
- **S7** — User: "peor porque estamso cableando algo de historia esto tendria que tener cosas basicas
  para que la historia pueda utilizarlo", "si", "si pongo otro escape no tendria que tocar codigo",
  "tendira que tener que pasa cuando termina el tiempo capas lo tendrias que hacer pensado mas con un
  baltalla con limites de turnos". A battle has a declared turn limit; the story declares it with its
  parameters and the engine applies it. `deadline: { afterTurns, onExpire }` where `onExpire` is
  `'defeat'` (time-out loss) or `{ escape: combatantId }` (that enemy leaves); `deadline: null` disables
  a content-declared limit and `deadlineBlocked` blocks the effective clock. Rules live on `combat`/`boss`
  steps as ordered `encounterRules` with an optional trusted `when`, merge at activity start, travel on
  the activity and its fact, and the encounter controller applies them over its base setup. A new use
  anywhere is data only; a new effect kind is one engine addition. T14 remains the authored wiring.

## Tasks

- T1 | S3,S4 | inline — complete — `src/combat/escape.ts`, v2 `escape` contract and loader validation,
  clock advanced on every completed turn, `escaped` tactical outcome. RED→GREEN in `tests/escape.test.ts`
  (loader accept/reject, blocked/dead/tie, turn close, codec round-trip). Risk: item 3 (content schema).
- T2 | S5 | inline — complete — presentation view/fact `escaped`, `battleOutcomeText`, screen banner,
  campaign `escaped` method, route context `method`, checkpoint acceptance, map/result labels. Tests:
  `escapePresentation`, `tacticalCampaignBattle`, `campaignState`, `appFlow.coordination`. Risk: item 3
  (persisted checkpoint and campaign contract).
- T3 | S2,S3,S5 | inline — complete — `tests/tacticalEncounterController.test.ts` runs the whole circuit:
  campaign activity → tactical battle → escape clock fires on a wait → `escaped` method → route by method
  → reload from checkpoint. Docs 10/15/17/19 updated. Full suite 742 tests, web typecheck, build and web
  build passed; root `tsc --noEmit` still reports only the 17 pre-existing errors in untouched browser
  and sheet files. Risk: item 3.
- T4 | S3,S5 | independent verification — complete after one correction batch — verifier found the codec
  rejecting a dead escapee's clock at the limit and an unused test binding; both fixed with RED→GREEN
  regression tests. Verified probes adopted as `tests/escape.independent.test.ts`. Risk: item 3.
- T5 | S7 | inline — complete — battle deadline as the general primitive: `src/combat/deadline.ts`
  replaces the escape-only clock (`DeadlineEffect` defeat|escape), the session carries `deadline`,
  content `escape` is only the default source, and the setup can declare, disable or block it.
  `encounterRules` on battle steps carry `{ deadline, deadlineBlocked }`; the campaign owner resolves
  them from flags/choices/deaths at start into `activeActivity.encounterSetup` and the `activity.started`
  fact, and the encounter controller merges them over its base setup. A throwing or non-boolean predicate
  rejects the start with state untouched. Risk: item 3 (battle/session contract shared by every battle);
  own checks plus the earlier independent verifier pattern. RED→GREEN in definition validation, start
  resolution, bridge mapping, session codec and controller end-to-end.

## Log

- L1 — User: "ok que sige" → plan review; then "si pero decia del plan ahoque que ya estsa ek nuevo battle"
  and "ya lo hice" (W10 polish done by the user). First pending plan task identified as T13.
- L2 — User: "ldale" then "no necesirabamos los 2 pr lo que definims en la histria": the story defines one
  objective; escape, not capture. Proposal of the turn-clock rule accepted with "dale".
- L3 — Evidence: `combatOutcome` only knows ongoing/victory/defeat; `ActivityMethod` is
  `completed|victory|defeat|negotiated`; campaign routes see only flags/choices/dead sheets; campaign
  checkpoints only exist outside an active activity. Risk: items 1/3 (persisted session schema, content
  schema, campaign contract), so an independent verifier is required after own checks.
- L4 — Implementation: escape clock lives in `src/combat/escape.ts` and is carried by the session; the
  loader only accepts it on v2 content and only for an enemy of that encounter. Campaign records the
  method `escaped`, exposes it to routes as `context.method` and accepts it in checkpoints; the escapee
  stays alive, downed allies still close to dead.
- L5 — Circuit proof (T3): `tacticalEncounterController.test.ts` drives a real campaign activity through
  the encounter controller, opens the battle, waits one turn and observes `finished`/`escaped`, the
  campaign resolution `{ stepId, method: 'escaped' }`, the method-based route to `tac.after`, no death,
  and an identical view after reloading `campaign.checkpoint()`.
- L6 — Checks: `npx vitest run` 742/742 in 82 files; `npm run typecheck:web`, `npm run build`,
  `npm run build:web` pass. Root `npm run typecheck` reports only the 17 errors that already exist at
  baseline (`tests/browser/*`, `web/characterSheets.ts`, `web/enemySheets.ts`, `tests/characterSheet.test.ts`).
- L7 — User resumed the session with "segimos conque?" and the remaining T3 closure continued inline.
- L8 — Independent verifier (`gentle-ai-verify`, baseline `16e3cc4`): S1,S2,S4,S5,S6 met; S3 unmet with one
  change-caused blocker — the session codec rejected `turnsElapsed >= afterTurns, fired: false` even when
  the escapee was already dead, so a realistic battle (kill the fleeing enemy, clock reaches the limit)
  failed with `invalid-tactical-session`. One correction batch: the codec now requires a living escapee for
  that rule, with RED→GREEN regressions in `tests/escape.test.ts`; the unused test binding was removed.
  Adopted verifier probes as `tests/escape.independent.test.ts` (17 tests). Advisory accepted: a
  pre-change serialized tactical session lacks the now-required `escape` key; no production persistence
  of active sessions exists.
- L9 — Assumption added during the correction: a party wipe wins over a same-turn escape, because an
  `escaped` result with every party sheet dead would leave the campaign with no eligible combatant.
  Regression test added in `tests/escape.test.ts`; the frozen S3 tie rule for the escapee's own death is
  unchanged.
- L10 — Native assess over `16e3cc4..HEAD` (untracked files from a concurrent session excluded) reports
  `medium` / `under_budget`, so no native review is due; no consent envelope was raised. The change only
  adds an optional v2 content field, a new method value and a session field with no production
  persistence, so the earlier item-3 risk note was wider than the diff warrants.
- L11 — User: "peor porque estamso cableando algo de historia esto tendria que tener cosas basicas para
  que la historia pueda utilizarlo". T14 (authored wiring) is not started; the blocker is that nothing
  lets a campaign definition turn authored state into a battle setup.
- L12 — User: "si" to building that generic piece instead of T14. Shape chosen: rules live on the step,
  the campaign owner resolves them at start because it is the only owner of flags/choices/deaths, and the
  patch travels on the activity and its fact so the encounter controller applies it without the campaign
  importing combat or the combat layer importing definitions.
- L13 — Checks for T5: definition acceptance/rejection, start resolution and predicate failure RED→GREEN,
  controller merge RED→GREEN. Isolated snapshot of the commit: 753 tests in 81 files (740 before the
  change), web typecheck, build and web build pass; root `tsc` keeps its 17 baseline errors. The shared
  worktree run also includes a concurrent session's tests and reports 798.
- L14 — User: "tendira que tener que pasa cuando termina el tiempo capas lo tendrias que hacer pensado
  mas con un baltalla con limites de turnos". Replaced the escape-only clock with a battle deadline whose
  effect is declared: defeat or escape. Content `escape` remains a shorthand default; the story can
  declare, replace, disable or block the limit per battle.
- L15 — Checks for the deadline model: loader/deadline/codec/bridge/controller tests RED→GREEN; shared
  worktree suite 811 tests; web typecheck, build and web build pass; root `tsc` keeps its 17 baseline
  errors. Files from a concurrent session are uncommitted and excluded from this unit.
