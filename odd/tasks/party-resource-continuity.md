# Party resource continuity
Objective: preserve reserve resources, share consumables between map and battles, and reject Party changes on save failure.
Branch: feat/party-resource-continuity; isolated from concurrent work at 56d8061. Delivery: ask-on-risk; forecast approximately 350 authored lines. Runner: npm test; npm run typecheck:web; npm run test:browser.

## Specs
- S1: User authorization: "dale", accepting "Priorizaría reservas, inventario y guardado". Preserve HP and remaining ability uses when a living member leaves and rejoins the formation, including across save/reload. Keep dead-member protections and old saves compatible.
- S2: "Inventario compartido: unificar las existencias entre mapa y combate." Campaign stock enters battles; consumed and acquired items return to campaign stock without resetting between encounters.
- S3: "Guardado seguro: no aplicar cambios de formación o curación si falla el guardado." A failed Party save preserves applied formation, HP, uses, stock and stored bytes. Existing rest and battle completion autosave behavior is outside this Party transaction.
- Scope: keep the approved UI and portraits unchanged. Levels, biographies and alternate outfits are not part of this authorization.

## Tasks
- T1 | S3 | inline (single transaction boundary; no writer trigger) | done | Risk: item 1 (saved state) | RED missing Party after failure; GREEN browser rejection probe
- T2 | S1 | inline (same Party resource boundary; no writer trigger) | done | Risk: item 1 (optional persisted reserves) | RED resources reset on rejoin; GREEN reload/rejoin browser probe
- T3 | S2 | inline (run inventory coordinator; no independent writer surface) | done | Risk: item 3 (shared encounter coordinator) | RED authored stock 99 overrides campaign stock 1; GREEN consecutive encounter consumption/loot probe

## Log
- L1: User request verbatim: "dale". Context: approval of the three priorities quoted in Specs after Party commit 56d8061.
- L2: Original workspace has concurrent progression/story/content changes in shared files. Work isolated at /home/max/discord-survivol-2-worktrees/party-resource-continuity; original worktree remains untouched.
- L3: Optional reserve resources will remain separate from active resources so active-party validation and rest semantics remain unchanged. Identity is actorDefinitionId, not positional sheet IDs. Reuse squadBindings, initializeRunResources, encodeCampaignSnapshot and storage.write compare-and-swap.
- L4: Focused unit checks: 11 tests passed in campaignSnapshot/tacticalEncounterController. Both typechecks passed. Browser RED/GREEN observed for save failure and reserve continuity. Inventory probe initially used searchId instead of the public locationId field; corrected the probe, not production API.
- L5: No source normalizers configured or run. Scope remains below the 400-line delivery forecast.
- L6: Story battles authored no potion definitions, so shared stock would never be retrievable in combat. Added the potion definition to story setups with the existing POTION_HEALING (6 HP); RED test failed on undefined potions, GREEN passes. Campaign stock still enters only potions the encounter can use; unsupported stock stays in the bag.
- L7: Final observed checks: 884 unit tests in 102 files; Party 13, product menu 5 and rest 4 browser tests passed; `npm run typecheck`, `npm run typecheck:web`, `npm run build:web` and `git diff --check` passed. `firstStage.e2e.ts` fails identically at baseline 56d8061 before Party code runs (dev-fixture story entry), so it is an advisory pre-existing failure, not candidate-caused. The independent verifier could not run (provider usage limit); checks above are parent-run, not an independent verification. Risk items 1 and 3 remain declared.
