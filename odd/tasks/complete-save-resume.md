# Complete saved-game resume
Objective: persist the complete modeled run and resume the exact gameplay/dialogue position. Branch: `feat/complete-save-resume`; baseline: `e4946bc425e61e5fc9ce081959bccee60bb00253` plus preserved human changes.
Delivery: ask-on-risk (forecast 900–1400 authored lines; resolve slicing before commits). Runner: Vitest, TypeScript, Playwright. Mirror: `odd/complete-save-resume/tasks`.

## Specs
- S1: “che vamos a imprementar todo lo de guardado que teien que guardar inventario qn eta muerto cuacuanta vida tiene todos los eventos o varibles a guardar todo eso de una ves para no tenerlo mas”. Persist modeled inventory, roster HP/deaths/ability uses, campaign flags/choices/resolutions, narrative consumption and active encounter state. Preserve three independent slots and rejected-write safety.
- S2: “si”, answering “¿Querés que al cargar vuelvas al punto exacto donde saliste, incluso a mitad de una pelea o conversación, en lugar del último punto entre actividades?”. Resume active combat without rerolling or replaying committed actions, and dialogue at its current line/choice. Cover before/after activity scenes, first-death scene and prologue.
- S3: Existing saves remain recoverable rather than silently overwritten. Assumption: migrate v2 boundary saves in memory with the original starting inventory; keep storage bytes untouched until a successful new save. Existing malformed/incompatible saves remain rejected.

## Tasks
- T1 [S1,S3] inline, pending: versioned complete campaign/encounter checkpoint and persistent inventory; RED/GREEN pending; commit pending. Risk: items 1 and 3 (persisted format and shared owner contracts).
- T2 [S1,S2] inline, pending: narrative cursor and browser resume routing/autosave for every committed change; RED/GREEN pending; commit pending. Risk: items 1 and 3 (persisted cursor and shared playback).
- T3 [S1-S3] inline implementation, pending: regression/browser coverage, documentation, own checks and independent verification; commit pending. Verification delegated because persisted format is high-risk item 1; long suites use per-action workers. No writer trigger: dependent units share orchestration and persistence surfaces.

## Log
- L1 (2026-12-04): Original request: “che vamos a imprementar todo lo de guardado que teien que guardar inventario qn eta muerto cuacuanta vida tiene todos los eventos o varibles a guardar todo eso de una ves para no tenerlo mas”.
- L2 (2026-12-04): User correction: “tiras el agerente incorrecto”. Corrected `explore` to configured `gentle-ai-explore`; no permission changes required. Mapping completed.
- L3 (2026-12-04): User: “si”, confirming exact resume inside fights and conversations.
- L4: Current save v2 supports boundary HP/deaths/uses/choices but no active encounter or dialogue cursor. Tactical inventory resets from battle setup. Preserve pre-existing story/party/cinematic changes; baseline patch and app bytes are outside the worktree at `/tmp/opencode/save-resume-baseline.2jJxRU`. Never stage unrelated edits. RDD effective mode is on (global).
- L5: STOP before source writes: after the initial snapshot read, another actor modified `src/persistence/campaignSnapshot.ts` to add optional inventory and changed `web/app/app.ts`. These are overlapping implementation surfaces, not this session's edits. Need the other session paused/completed before reconciling its resulting diff. No source writes, tests, staging or commits performed here. Feature branch created; unrelated changes remain intact.
