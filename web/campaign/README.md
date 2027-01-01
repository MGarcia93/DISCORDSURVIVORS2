# Campaign node map (T5)

Functional map presentation for the node campaign. It renders the campaign owner's
read model and requests `activity.start` only for the node the owner already marked
available. It does not compute eligibility, completion, routing or rewards, and it
owns no progress or save state.

## Three map levels

The world map (`global.png`) shows the campaign chapters. Select the current chapter
to open its illustrated chapter overview, then the current stage to enter its step
route. **World map** and **Chapter map** return one level at a time. Only the current
chapter and stage are enterable, including after defeat or completion for inspection.
Resolved steps cannot be replayed. Entering and going back never start an activity.

The shell remembers the selected stage only in memory: same-stage activity returns
keep the step route, reaching a different stage shows the chapter overview, and fresh
runs start at the world map. Continue opens the saved stage with the current step
in view, without starting it. No navigation fields are added to saved
snapshots.

Node centers come from `campaign-map-points.json` (`mapPoints.ts`): fixed chapter and
stage coordinates for the world/chapter maps, and `pointsByCount` in authored step
order (interpolating `routeAnchors` when a count is missing) for stage routes. The
3:1 image and node layer share one proportional surface; definitions without points
keep the computed chart layout. Backgrounds are keyed by `global`, chapter id and
stage id (`global.png`, `c1.png`, `c1.s1.png`, …); without an image they fall back to
generic cartography, not finalized story geography.

## Modules

- `mapModel.ts` — pure `projectCampaignMap(definition, view)` projection: chapter and
  stage titles/positions, route-aware stage strip (`cleared`/`current`/`bypassed`/
  `upcoming`), current step position and stage step total, per-node type/status/
  resolution and visible labels. The optional chapter graph adds actual route edges
  and stage metadata without evaluating conditions. The stage route lists only the
  current stage's authored steps and hides internal `story.gap.*` route sentinels
  unless one is the current/offered step. Unknown locations throw.
- `mapScreen.ts` — `openCampaignMap(root, { onStart })` returns `present(map)` and
  idempotent `dispose()`. Rendering is DOM-only and reuses the project HUD language.
  Optional `initialLevel` and `onLevelChange(level, stageId)` support transient shell
  navigation; the default is `overview`. Chapter, stage and step buttons have separate
  handlers and level-aware keyboard focus. Only nodes with `available: true` reach
  `onStart`. Presentation clears the in-flight guard,
  so the caller must present the resulting view. `dispose()` aborts listeners and
  removes the map; later `present` calls are inert.
- `mapIcons.ts` — decorative glyphs that always accompany a visible type label.
- `mapPoints.ts` — typed access to `campaign-map-points.json`: world/chapter fixed
  node positions and stage step positions (percent) plus `MAP_ASPECT_RATIO`.
- `mapNavigation.ts` — pure stage overview and stage-local route projections. Only
  actual cross-stage edges are collapsed; cyclic stage links retain a deterministic
  definition-order layout, not fabricated adjacency.
- `mapLandscape.ts` — non-interactive terrain anchored to the map layout. Uses the
  authored PNG background keyed by chapter id (overview) or stage id (route) from
  `web/assets/campaign-map/`, and falls back to generic SVG cartography for any
  key without an image.
- `fixtures.ts` — two development campaigns (`alpha`, `beta`) with the same shape and
  different IDs/titles, plus `prepareScenario`/`createFixtureRun` scripts that reach
  `ready`, `started`, `negotiated`, `boss`, `completed` and `defeated` through the real owner.
- `map.css` — map-only styles; the battle HUD styles in `web/style.css` are unchanged.

## Behaviour covered

- Chapter/stage/step progress, node types (combat, boss, event, rest, special), boss
  treatment, stage strip and resolved/skipped/pending/available/active/failed states.
- A negotiated combat stays `Resolved · Negotiated`; unaffected pending branches become
  `Skipped`; a stage whose route was bypassed is not shown as cleared.
- Status is always rendered as text, not only by color. Arrow/Home/End keys move the
  roving focus; Enter or Space on an available node requests its start.
- The atlas draws actual forks and rejoins across chapter stages. Linear definitions
  remain linear; array adjacency never invents a route. Dashed conditional paths do
  not promise that their conditions are currently met.
- The winding road advances left to right, with real alternatives sharing a progress
  column and splitting into vertical lanes. Narrow screens retain horizontal travel
  through the internally scrollable atlas rather than switching to a vertical list.
- Nodes sit along connected paths rather than rectangular card grids. Different node
  types retain their labels and existing glyphs, with text and rings indicating state.
  The atlas scrolls internally; narrow layouts avoid horizontal document overflow.
- The same projection and screen serve both fixtures; only content IDs/text change.

## Development page

`npm run dev` serves `web/map.html`:

- `?fixture=alpha|beta` selects the development campaign.
- `?state=ready|started|negotiated|boss|completed|defeated` scripts owner transitions for
  review; the default is `ready`.
- Starting an available node commits the real `activity.start` command and re-presents
  the active state. The page intentionally has no activity-completion UI, so later
  states are inspected through `state=`; battle/dialogue/menu navigation remains the
  later shell task (T15). The page is a development fixture, not a finished shell.

## Verification

```sh
npm test -- tests/campaignMap.test.ts
npm test -- tests/campaignMap.graph.test.ts
npm test -- tests/campaignMap.navigation.test.ts
npm run typecheck
npm run typecheck:web
npm run build
npm run build:web
npm run test:browser -- tests/browser/campaignMap.e2e.ts tests/browser/battle.e2e.ts tests/browser/battleLifecycle.e2e.ts
```

Browser tests cover keyboard traversal, the narrow viewport, both fixtures, start
requests through the real owner, re-presentation after a committed victory, and stale
controls after disposal. Visual approval is separate from these functional checks.

The application shell uses an edge-to-edge viewport frame for menu, map, dialogue,
rest and result, with bounded interior text/controls rather than changing outer panel
sizes. Check the shared frame and real route fork with
`npm run test:browser -- tests/browser/campaignLayout.e2e.ts`.
Hierarchy and navigation/save invariants:
`npm run test:browser -- tests/browser/mapHierarchy.e2e.ts`.
