import { expect, test } from 'vitest';
import { catalogIds } from '../web/audio/catalog.js';
import { audioCatalog } from '../web/audio/catalogData.js';
import { loadContent } from '../src/content/loadContent.js';
import { storyBattleContent, storyBattleSetups } from '../web/app/storyBattles.js';
import { battleAssetUrls, bodyAssetUrls, coreAssetUrls, partyAssetUrls } from '../web/assets/manifest.js';
import { resolveSprite } from '../web/tactical/spriteRegistry.js';

function loadedContent() {
  const loaded = loadContent(JSON.stringify(storyBattleContent), catalogIds(audioCatalog));
  if (!loaded.ok) throw new Error(JSON.stringify(loaded));
  return loaded.value;
}

test('battle preload covers the painted map, atlas, combatants and only their abilities', () => {
  const content = loadedContent();
  const encounter = content.encounters.find((entry) => entry.id === 'c1-s1-patrol')!;
  const setup = storyBattleSetups['c1-s1-patrol']!;
  const urls = battleAssetUrls(content, encounter.combatants, setup);

  expect(urls).toContain(setup.appearance?.imageMap?.image);
  expect(urls).toContain(setup.appearance?.pack.terrainImage);
  expect(urls).toContain(setup.appearance?.pack.propsImage);

  for (const combatant of encounter.combatants) {
    const actor = content.actors.find((entry) => entry.id === combatant.actorId)!;
    if (actor.sprite) {
      const sprite = resolveSprite(actor.sprite.sheet)!;
      expect(urls, combatant.actorId).toContain(sprite.image);
    }
    for (const abilityId of actor.abilityIds) {
      const ability = content.abilities.find((entry) => entry.id === abilityId);
      if (ability?.sprite) {
        expect(urls, abilityId).toContain(resolveSprite(ability.sprite.sheet)!.image);
      }
    }
  }

  // Unrelated catalog sheets stay out so opening a battle never downloads the whole sprite library.
  expect(urls).not.toContain(resolveSprite('enemies/venomfang')!.image);
  expect(new Set(urls).size).toBe(urls.length);
});

test('core, party and body manifests cover menu art, portraits and cinematic bodies', () => {
  const core = coreAssetUrls();
  expect(core.some((url) => url.includes('fondo_5'))).toBe(true);
  expect(core.some((url) => url.includes('ds2_logo_transparente'))).toBe(true);
  expect(core.some((url) => url.includes('portraits/cinematic/negro/portraits.png'))).toBe(true);
  expect(core.some((url) => url.includes('portraits/negro.png'))).toBe(true);

  const party = partyAssetUrls();
  expect(party.some((url) => url.includes('sprites/papafrita/sheet.png'))).toBe(true);
  expect(party.some((url) => url.includes('discord_survivors_2_retratos_128/papafrita.png'))).toBe(true);

  const bodies = bodyAssetUrls();
  expect(bodies.some((url) => url.includes('tomi_frente_final.png'))).toBe(true);
  expect(bodies.some((url) => url.includes('sprites/solago/sheet.png'))).toBe(true);
});
