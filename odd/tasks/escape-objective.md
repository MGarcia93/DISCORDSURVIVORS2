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
  → reload from checkpoint. Docs 10/15/17/19 updated. Full suite 719 tests, web typecheck, build and web
  build passed; root `tsc --noEmit` still reports 17 pre-existing errors in untouched browser and sheet
  files. Risk: item 3.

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
- L6 — Checks: `npx vitest run` 719/719; `npm run typecheck:web`, `npm run build`, `npm run build:web`
  pass. Root `npm run typecheck` fails on 17 errors in files untouched here (`tests/browser/*`,
  `web/characterSheets.ts`, `web/enemySheets.ts`, `tests/characterSheet.test.ts`), pre-existing at HEAD.
- L7 — User resumed the session with "segimos conque?" and the remaining T3 closure continued inline.
