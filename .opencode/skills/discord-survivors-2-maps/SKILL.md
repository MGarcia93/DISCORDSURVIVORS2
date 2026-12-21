---
name: discord-survivors-2-maps
description: "Trigger: mapas, tiles, Phandalin, isometric battle maps. Audit assets and build story locations to the approved map 11 visual standard."
license: Apache-2.0
metadata:
  author: "Discord Survivors 2 project"
  version: "1.0"
---

## Activation Contract

Load before designing, authoring, reviewing or generating DS2 battlefield layouts, environmental tiles or scenery scale. Also load the existing UI and narrative skills when applicable.

## Hard Rules

- Preserve M01, approved characters, kits, encounter identities, saves and story effects. This skill grants no mutation, publishing or review consent.
- Use M11's construction quality, coherent volumes, integrated heights and actor proportions; preserve each biome's identity. Do not turn every location into Phandalin.
- Read the relevant MNN brief and its actual story source. Separate verified facts, proposed geometry and implementation evidence.
- Audit assets **before** creating art or implementing the map. A small sprite or missing adapter is not automatically a missing tile.
- Reject floor strips with scattered props as finished scenes. Require coherent boundaries, meaningful volumes and connected elevated surfaces where appropriate.
- Keep visual approval separate from tests. Do not expand a rejected visual pattern across the campaign.

## Decision Gates

| Evidence | Action |
| --- | --- |
| Existing piece fits material, perspective and scale | Reuse it |
| Piece exists but needs composition, sizing or integration | Adapt and verify anchors, footprint and drawing order |
| Required piece is absent; art creation is authorized and feasible | Define and create the smallest needed piece |
| Required piece cannot be produced safely | Request that specific asset; pause only dependent work |
| Visual comparison fails | Correct one representative scene before batch expansion |

## Execution Steps

1. Read [workflow](references/workflow.md), [asset inventory](references/asset-inventory.md), [approved visual reference](references/phandalin-approved.png) and the relevant [map brief](../../../odd/design/story-map-layouts.md).
2. Record silhouette, screen approach, boundary landmarks, volumes, usable heights, access routes and actor-relative scale with [the worksheet](assets/map-worksheet.md).
3. Resolve every required asset as reused, adapted, created or blocked. Record concrete evidence; do not invent an empty inventory.
4. Build one scene using the approved actor art. Author walkability separately from decoration; implement only approved scope.
5. Inspect actual Playwright captures at desktop and narrow widths, compare with M11 and run applicable functional checks. Record defects and approval status honestly.
6. Update the brief and existing feature log with results, remaining gaps and the next authorized step.

## Output Contract

Return the MNN/encounter, worksheet, asset decisions, exact remaining requests, preview route, inspected captures, functional results and visual status. Never claim unmeasured scale, missing assets or approval.

## References

- [Detailed workflow](references/workflow.md)
- [Existing resources](references/asset-inventory.md)
- [Approved M11 canvas](references/phandalin-approved.png)
- [Worksheet](assets/map-worksheet.md)
- [Feature progress](../../../odd/tasks/story-map-redesign.md)
