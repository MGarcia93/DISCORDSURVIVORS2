# Real campaign pipeline

Objective: stop hand-writing a prototype stage and derive the campaign graph from the authored story
documents, so the game runs on real content and pending authoring is shown instead of faked.
Branch: `feat/escape-objective` (continues from the deadline work); delivery: work-unit commits, no push.
Runner: `npx vitest run`; typecheck with `npx tsc --noEmit`, web typecheck and builds as before.

## Specs

- **S1** — User: "ok sacalo y emopezemos a que funcione con scosas de verdad no hagamos cosas especifica
  para pureuba si queremos probar algo que sea ya con las cosas del sistema". The prototype harness must
  go; nothing test-only stays in the product path.
- **S2** — User: "ento estoy en el capitulo 2 entonces pido el pcapitulo 2 si espoy en el uno solo cargo
  el 1 o si estoy ene l capitulo 1 stage 2 step 2 ahi recien pido ese". Story content stays lazy: one
  segment (chapter/stage/step) loads only when the run reaches it.
- **S3** — Authored documents are the source of truth: `kind: 'step'` documents, their `activity` cue
  (`activityType`), `binding`, outcomes and `issues` already describe the stage graph, so the campaign
  definition must be derived from them rather than hand-copied.
- **S4** — The authored `binding` field is authoring metadata and never gates the run. The document owns
  the graph (order, `activityType`, routes); the encounter or rest definition is resolved by the content
  layer keyed by the step id. A missing content entry is a content-layer gap, reported where it happens;
  the story is never rewritten or skipped, and no placeholder encounter is invented.
- **S5** — The engine contract stays: `CampaignDefinition` steps/routes, `EncounterSetupPatch` deadlines,
  campaign methods. No new test-only flag, encounter or scene id may enter the product path.
- **S6** — Out of scope in this feature: authoring enemy statistics or balance (T16), capture handler,
  real art, publishing.

## Tasks

Task IDs here use P (pipeline). They are separate from the plan's T1–T16 in
`context/documentos/10_PLAN_CAMPANA_NODOS.md`; the plan's T13 is the escape objective and T14 the
authored-story wiring.

- P1 | S3,S4 | complete — `src/integration/storyCampaign.ts` derives one routed step per authored
  `kind: 'step'` document: `activityType` decides combat/boss/rest/event, the step id is the stable
  content key, and the last step routes to the next stage or ends. RED→GREEN in
  `tests/storyCampaign.test.ts`, including the real c1.s1 documents (event, combat, combat, combat,
  event, rest).
- P2 | S2,S3 | stage definitions and transitions derived lazily per stage (next stage from the authored
  transition map), no eager chapter loading.
- P3 | S3 | generic scene adapter: cue → `NarrativeScene` for any stage, replacing the stage-1-only
  loader.
- P4 | S1,S5 | switch the app to the derived definitions and delete `firstStageDefinition`,
  `loadFirstStageScene` and the `test-4v2` product mapping.

## Log

- L1 — User: "ok sacalo y emopezemos a que funcione con scosas de verdad no hagamos cosas especifica para
  pureuba si queremos probar algo que sea ya con las cosas del sistema".
- L2 — Evidence: `src/integration/firstStage.ts` hand-builds six steps and maps every combat to
  `test-4v2`, while `firstStageNotice` already says the combat is prototype. Authored c1.s1 documents
  declare `activityType` and a `binding` that is `pending` for every activity, including rest.
- L3 — User: "si ahi binding pendiente es porque la estas sacando del lugar incorrecto". Corrected: the
  story document's `binding` is authoring metadata; the encounter belongs to the content layer, keyed by
  step id. The derivation no longer reads it.
