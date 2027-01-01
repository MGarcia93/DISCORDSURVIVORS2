// Each row describes a 3×3 sheet in reading order. Only the selected sheet is fetched.
const sheets = {
  road: ['road', 'ambush', 'bend', 'pass', 'hut', 'hut-inside', 'trail', 'sentries', 'wolves'],
  cragmaw: ['snare', 'patrol', 'cave-mouth', 'forest-rest', 'cave-entry', 'cave', 'prisoner', 'klarg', 'arrival'],
  town: ['gate', 'barthen', 'stonehill', 'inn', 'crossing', 'lane', 'outskirts', 'tresendar', 'hidden-door'],
  manor: ['main-door', 'hill-rest', 'cellar', 'passage', 'den', 'rift', 'prison', 'cells', 'cellar-rest'],
  gallery: ['antechamber', 'office', 'barricade', 'fork', 'gallery', 'planning', 'wagon', 'hunters', 'stream'],
  castle: ['bridge', 'ruins', 'watch', 'watch-rest', 'castle', 'entry', 'services', 'north', 'grol'],
  branches: ['escape', 'night-rest', 'village', 'webs', 'reidoth', 'tower', 'hills', 'raiders', 'brughor'],
  mine: ['mountains', 'roadblock', 'mine', 'rockseeker', 'extraction', 'collapse', 'guards', 'records', 'storage'],
  forge: ['south', 'barracks', 'smelter', 'stars', 'forge', 'forge-rest', 'prisoner-cell', 'nezznar', 'return'],
} as const;

type Location = typeof sheets[keyof typeof sheets][number] | 'phandalin-market';
const art = new Map<string, { url: string; position: string }>();
for (const [name, locations] of Object.entries(sheets)) {
  const url = new URL(`../assets/dialogue/${name}.png`, import.meta.url).href;
  locations.forEach((location, index) => {
    art.set(location, { url, position: `${index % 3 * 50}% ${Math.floor(index / 3) * 50}%` });
  });
}

// Ordered by story step, not by encounter (rests and events also have scenery).
const routes: Record<string, readonly Location[]> = {
  'c1.s1': ['road', 'ambush', 'bend', 'pass', 'hut', 'hut-inside'],
  'c1.s2': ['trail', 'sentries', 'wolves', 'snare', 'patrol', 'cave-mouth', 'forest-rest'],
  'c1.s3': ['cave-entry', 'cave', 'prisoner', 'prisoner', 'klarg', 'arrival'],
  'c2.s1': ['gate', 'barthen', 'phandalin-market', 'phandalin-market', 'phandalin-market', 'inn'],
  'c2.s2': ['phandalin-market', 'crossing', 'lane', 'outskirts', 'tresendar', 'hidden-door', 'hill-rest'],
  'c2.s3': ['cellar', 'passage', 'den', 'rift', 'prison', 'cells', 'cellar-rest'],
  'c2.s4': ['antechamber', 'barricade', 'fork', 'gallery', 'gallery', 'planning'],
  'c3.s1': ['planning', 'wagon', 'hunters', 'stream', 'bridge', 'ruins', 'watch'],
  'c3.s2': ['castle', 'entry', 'services', 'north', 'grol', 'grol', 'escape'],
  'c3.s3a': ['village', 'webs', 'reidoth', 'tower'],
  'c3.s3b': ['hills', 'raiders', 'brughor'],
  'c3.s4': ['mountains', 'roadblock', 'mine'],
  'c4.s1': ['rockseeker', 'extraction', 'collapse', 'guards', 'records'],
  'c4.s2': ['south', 'barracks', 'smelter', 'stars', 'forge'],
  'c4.s3': ['prisoner-cell', 'nezznar', 'return'],
};

const rests: Record<string, Location> = {
  'c3.s1.rest': 'watch-rest',
  'c3.s2.step7.rest': 'night-rest',
  'c3.s3a.step4.rest': 'night-rest',
  'c3.s3b.step3.rest': 'hill-rest',
  'c4.s2.step5.rest': 'forge-rest',
};

// Story beat numbers are stable source IDs, not offsets in a filtered dialogue.
const moves: Record<string, readonly [number, Location][]> = {
  'c2.s1.step2': [[76, 'stonehill']],
  'c2.s3.step1': [[9, 'hidden-door'], [27, 'cellar'], [43, 'passage']],
  'c2.s4.step1': [[35, 'office']],
  'c3.s3a.step3': [[103, 'webs'], [258, 'tower']],
  'c4.s1.step5': [[139, 'storage']],
  'c3.s3b.step3': [[190, 'raiders']],
  'c4.s3.step3': [[17, 'extraction'], [27, 'rockseeker'], [45, 'phandalin-market'], [151, 'return']],
};

export function dialogueLocation(sceneId: string, lineId?: string) {
  const step = sceneId.split(/\.(?:before|after|event)\b/)[0]!;
  const match = /^(c\d+\.s\d+[ab]?)\.step(\d+)(?:\.part2)?$/.exec(step);
  let location = rests[step] ?? (match && routes[match[1]!]?.[Number(match[2]) - 1]);
  if (!location || sceneId === 'c4.s3.step3.after') return undefined;
  const beat = Number(lineId?.match(/\.b(\d+)$/)?.[1]);
  for (const [start, destination] of moves[step] ?? []) {
    if (beat >= start) location = destination;
  }
  if (step === 'c2.s2.step6' && beat >= 31 && beat < 47) location = 'main-door';
  if (sceneId.endsWith('.routeMain.outcome')) location = 'main-door';
  if (sceneId.endsWith('.routeHidden.outcome')) location = 'hidden-door';
  return { location, frame: art.get(location) };
}
