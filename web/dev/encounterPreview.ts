/** Read-only deployment projection for the development map viewer. */
export interface PreviewEncounter {
  readonly id: string;
  readonly mapId: string;
  readonly combatants: readonly {
    readonly id: string;
    readonly actorId: string;
    readonly side: 'ally' | 'enemy';
    readonly cell: { readonly x: number; readonly y: number };
  }[];
}

interface PreviewActor {
  readonly id: string;
  readonly name: string;
  readonly sprite?: { readonly sheet: string };
}

export interface PreviewPlacement {
  readonly combatantId: string;
  readonly actorId: string;
  readonly name: string;
  readonly side: 'ally' | 'enemy';
  readonly cell: { readonly x: number; readonly y: number };
  readonly elevation: number;
  readonly sheetId: string | null;
  readonly artStatus: 'ready' | 'placeholder' | 'missing';
}

export function encountersForMap(encounters: readonly PreviewEncounter[], mapId: string): readonly PreviewEncounter[] {
  return encounters.filter((encounter) => encounter.mapId === mapId);
}

export function encounterPreview(encounter: PreviewEncounter | null, actors: readonly PreviewActor[],
  availableSheets: ReadonlySet<string>,
  terrain: readonly { readonly cell: { readonly x: number; readonly y: number }; readonly elevation: number }[]): readonly PreviewPlacement[] {
  return (encounter?.combatants ?? []).map((unit) => {
    const actor = actors.find((entry) => entry.id === unit.actorId);
    const sheet = actor?.sprite?.sheet;
    // Combat prototypes borrow goblin sheets for other species; do not present them as final art.
    const borrowed = unit.side === 'enemy' && !!sheet?.startsWith('enemies/goblin-') &&
      !/^goblin(?:-|$)/.test(unit.actorId);
    const artStatus = borrowed ? 'placeholder' : sheet && availableSheets.has(sheet) ? 'ready' : 'missing';
    const tile = terrain.find((entry) => entry.cell.x === unit.cell.x && entry.cell.y === unit.cell.y);
    if (!tile) throw new Error(`Encounter preview cell outside map: ${encounter!.id}/${unit.id}`);
    return { combatantId: unit.id, actorId: unit.actorId, name: actor?.name ?? unit.actorId,
      side: unit.side, cell: { ...unit.cell }, elevation: tile.elevation,
      sheetId: artStatus === 'ready' ? sheet! : null, artStatus };
  });
}
