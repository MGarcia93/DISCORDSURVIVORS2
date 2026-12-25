/** Presentation-only numbering from odd/design/story-map-layouts.md (M01–M50).
 * Numbers identify story encounters, not distinct or visually approved map assets.
 */
export const storyMapLabels: readonly (readonly [number, string, string])[] = [
  [1, 'c1-s1-ambush', 'Emboscada inicial'],
  [2, 'c1-s1-patrol', 'Patrulla en el camino'],
  [3, 'c1-s1-reinforcements', 'Refuerzos de Cragmaw'],
  [4, 'c1-s2-sentinels', 'Centinelas de la curva'],
  [5, 'c1-s2-wolves', 'Claro de raíces y lobos'],
  [6, 'c1-s2-patrol', 'Camino ancho y patrulla con cuerno'],
  [7, 'c1-s2-guards', 'Entrada de Cragmaw'],
  [8, 'c1-s3-interior-guards', 'Galería y arroyo interior'],
  [9, 'c1-s3-sildar-guards', 'Cámara de Sildar'],
  [10, 'c1-s3-klarg', 'Cámara de Klarg'],
  [11, 'c2-s1-redbrands', 'Phandalin, Sindicalistas'],
  [12, 'c2-s1-street', 'Refuerzos en el mismo Phandalin'],
  [13, 'c2-s2-entry', 'Intercepción en otra calle'],
  [14, 'c2-s2-hall', 'Patrulla de la calle estrecha'],
  [15, 'c2-s2-cells', 'Callejón del capitán'],
  [16, 'c2-s2-passage', 'Puerta oculta en la ladera'],
  [17, 'c2-s3-upper', 'Pasillo del escondite'],
  [18, 'c2-s3-nothic', 'Refuerzos en la habitación'],
  [19, 'c2-s3-cellar', 'Caverna de la grieta y el Nothic'],
  [20, 'c2-s3-guards', 'Pasillo de la prisión'],
  [21, 'c2-s4-clerk', 'Antesala del despacho'],
  [22, 'c2-s4-tunnel', 'Últimos Redbrands y barricada'],
  [23, 'c2-s4-glasstaff', 'Galería de Glasstaff'],
  [24, 'c3-s1-road', 'Camino norte y carreta saqueada'],
  [25, 'c3-s1-camp', 'Campamento junto al arroyo'],
  [26, 'c3-s1-negotiated', 'Puente de piedra'],
  [27, 'c3-s1-alert', 'Vigilancia en la colina'],
  [28, 'c3-s2-gate', 'Primer sector interior de Cragmaw'],
  [29, 'c3-s2-patrol', 'Corredor y dependencias de servicio'],
  [30, 'c3-s2-hall', 'Ala norte'],
  [31, 'c3-s2-grol', 'Sala de Grol'],
  [32, 'c3-s2-gundren', 'El rey y el prisionero'],
  [33, 'c3-s2-no-alarm', 'Retirada del castillo'],
  [34, 'c3-s3a-village', 'Periferia de Thundertree'],
  [35, 'c3-s3a-ruins', 'Centro derrumbado de Thundertree'],
  [36, 'c3-s3a-cultists', 'Casa de Reidoth'],
  [37, 'c3-s3a-venomfang', 'Torre de Venomfang'],
  [38, 'c3-s3b-raiders', 'Camino a Wyvern Tor'],
  [39, 'c3-s3b-camp', 'Paso rocoso y campamento oculto'],
  [40, 'c3-s3b-brughor-gog', 'Cueva de Brughor y Gog'],
  [41, 'c3-s4-mercenaries', 'Puesto mercenario hacia Wave Echo'],
  [42, 'c4-s1-galleries', 'Galerías de extracción'],
  [43, 'c4-s1-entrance', 'Entrada original derrumbada'],
  [44, 'c4-s1-guardians', 'Cuarto de guardia olvidado'],
  [45, 'c4-s2-south', 'Barracones del sur'],
  [46, 'c4-s2-north', 'Barracones del norte'],
  [47, 'c4-s2-forge', 'Fundición antigua'],
  [48, 'c4-s2-mormesk', 'Caverna estrellada y edificios en ruinas'],
  [49, 'c4-s2-spectator', 'Taller de la Forja de los Hechizos'],
  [50, 'c4-s3-nezznar', 'Nezznar en el último sector'],
];

/** Extra encounters that share a numbered map keep the same story number. */
export const sharedEncounterAliases: Readonly<Record<string, string>> = {
  'c3-s1-explorers': 'c3-s1-road',
  'c3-s2-entry': 'c3-s2-gate',
  'c3-s3a-spiders': 'c3-s3a-ruins',
};

const labels = new Map(storyMapLabels.map(([number, id, title]) => [id, { number, title }]));
for (const [id, base] of Object.entries(sharedEncounterAliases)) {
  const source = storyMapLabels.find(([, key]) => key === base);
  if (source) labels.set(id, { number: source[0], title: source[2] });
}
const padded = (number: number): string => String(number).padStart(2, '0');

export function encounterLabel(id: string): string {
  const entry = labels.get(id);
  return entry ? `${padded(entry.number)} — ${entry.title}` : id;
}

export function encounterOrder(id: string): number {
  return labels.get(id)?.number ?? Infinity;
}

export function mapPresentation(mapId: string, encounters: readonly { readonly id: string }[]): {
  readonly label: string; readonly order: number;
} {
  const entries = encounters.flatMap(encounter => {
    const entry = labels.get(encounter.id);
    return entry ? [entry] : [];
  }).sort((a, b) => a.number - b.number);
  const first = entries[0];
  if (!first) return { label: mapId, order: Infinity };
  const numbers = [...new Set(entries.map(entry => entry.number))].sort((a, b) => a - b)
    .map(entry => padded(entry)).join(' / ');
  const title = mapId === 'c2.village-street' ? 'Phandalin' : first.title;
  return { label: `${numbers} — ${title}${entries.length > 1 ? ' (compartido)' : ''}`, order: first.number };
}
