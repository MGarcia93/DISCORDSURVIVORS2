import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

const KEY = 'ds2.campaign.slot.1';
test.setTimeout(120_000);

async function startNew(page: Page): Promise<void> {
  await page.goto('/');
  await page.getByRole('button', { name: 'New game', exact: true }).click();
  await page.getByTestId('save-slot').first().click();
  await page.getByRole('button', { name: 'Start new game', exact: true }).click();
  for (let attempt = 0; attempt < 400; attempt++) {
    if (await page.getByTestId('party-screen').isVisible()) break;
    for (const id of ['cinematic-skip', 'cinematic-continue', 'dialogue-skip', 'dialogue-continue']) {
      const control = page.getByTestId(id);
      if (await control.isVisible()) { await control.click(); break; }
    }
    await page.waitForTimeout(50);
  }
  await expect(page.getByTestId('party-screen')).toBeVisible();
}
async function stored(page: Page): Promise<string | null> {
  return page.evaluate(key => localStorage.getItem(key), KEY);
}
async function load(page: Page): Promise<void> {
  await page.reload();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.getByTestId('save-slot').first().click();
  await page.getByTestId('menu-load').click();
  await expect(page.getByTestId('campaign-map')).toBeVisible();
  await page.getByTestId('map-party').click();
}

test('Party overview shows one sprite frame at desktop and narrow sizes', async ({ page }, info) => {
  await startNew(page);
  const overview = page.getByTestId('party-overview');
  for (const width of [1280, 844]) {
    await page.setViewportSize({ width, height: width === 1280 ? 720 : 390 });
    await overview.screenshot({ path: info.outputPath(`party-overview-${width}.png`) });
    const sprites = overview.locator('.pmenu-sprite');
    await expect(sprites).toHaveCount(4);
    for (const sprite of await sprites.all()) await expect.soft(sprite).toHaveCSS('background-size', '800% 800%');
  }
});

test('Party Status shows a distinct first-game biography in Spanish for all seven heroes', async ({ page }) => {
  await startNew(page);
  await page.getByTestId('party-tab-characters').click();
  const biography = page.getByTestId('party-character').locator('.pmenu-biography p');
  for (const [id, detail] of [
    ['papafrita', 'fanático de Monster Hunter'], ['negro', 'sentarse a ver anime'], ['papasito', 'amigo paraguayo'],
    ['johnny', 'metalero de mecha corta'], ['solago', 'tareas de la casa'], ['warrior', 'chamán de Jujuy'],
    ['maxi', 'programó el primer juego'],
  ] as const) {
    await page.getByTestId(`party-hero-${id}`).click();
    await expect(biography).toContainText(detail);
  }
});

test('approved concepts separate group overview from individual records', async ({ page }) => {
  await startNew(page);
  const party = page.getByRole('dialog', { name: 'Grupo' });
  await expect(party.getByRole('navigation', { name: 'Secciones del grupo' }).getByRole('button'))
    .toHaveText(['Resumen', 'Personajes', 'Formación', 'Inventario']);
  await expect(party.getByTestId('party-close')).toHaveText('Volver al mapa');
  await expect(page.getByTestId('party-tab-summary')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('party-overview').locator('button[data-testid^="party-overview-"]')).toHaveCount(4);
  await expect(page.getByTestId('party-current')).toContainText('4 / 4');
  await expect(page.getByTestId('party-tab-abilities')).toHaveCount(0);
  await expect(page.getByTestId('party-tab-equipment')).toHaveCount(0);
  await page.getByTestId('party-overview-papafrita').click();
  await expect(page.getByTestId('party-tab-characters')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('party-selector').locator('button')).toHaveCount(7);
  await page.getByTestId('party-hero-warrior').click();
  await expect(page.getByTestId('party-character')).toContainText('Warrior');
  await expect(page.getByTestId('party-character')).toContainText('Nivel');
  await expect(page.getByTestId('party-character')).toContainText('Descripción del personaje');
  await expect(page.getByTestId('party-character')).toContainText('Jujuy');
  await page.getByTestId('party-character-abilities').click();
  const description = await page.getByTestId('party-ability-description').innerText();
  await page.getByTestId('party-ability-1').click();
  await expect(page.getByTestId('party-ability-description')).not.toHaveText(description);
  await expect(page.getByTestId('party-ability-description')).toContainText('Nivel de desbloqueo');
  await page.getByTestId('party-hero-papafrita').click();
  await expect(page.getByTestId('party-ability-0')).toContainText('∞');
  await page.getByTestId('party-character-outfits').click();
  await expect(page.getByTestId('party-outfits')).toContainText('Apariencia actual');
  await expect(page.getByTestId('party-outfits')).toContainText('No hay atuendos alternativos');
  await page.getByTestId('party-current-negro').click();
  await expect(page.getByTestId('party-character-status')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('party-character')).toContainText('Broferatus');
});

test('all seven party members use the supplied face set without changing combat sprites', async ({ page }, info) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await startNew(page);
  await page.getByTestId('party-tab-characters').click();
  const selectorArt = await page.getByTestId('party-selector').evaluate(node =>
    [...node.querySelectorAll<HTMLElement>('.pmenu-sprite')].map(art => art.style.backgroundImage));
  for (const [id, asset] of [['papafrita', 'papafrita'], ['negro', 'negro'], ['papasito', 'papasito'],
    ['johnny', 'jhony'], ['solago', 'solago'], ['warrior', 'warrior'], ['maxi', 'maxi']]) {
    await page.setViewportSize({ width: 844, height: 390 });
    await page.getByTestId(`party-hero-${id}`).click();
    const face = page.getByTestId('party-character').locator('.pmenu-face-large img');
    await expect(face).toBeVisible();
    await expect.poll(() => face.evaluate((image: HTMLImageElement) => [image.naturalWidth, image.naturalHeight]))
      .toEqual([128, 128]);
    await expect(face).toHaveAttribute('src', new RegExp(`discord_survivors_2_retratos_128/${asset}\\.png`));
    await page.screenshot({ path: info.outputPath(`portrait-${id}.png`) });
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.screenshot({ path: info.outputPath(`portrait-${id}-desktop.png`) });
  }
  expect(await page.getByTestId('party-selector').evaluate(node =>
    [...node.querySelectorAll<HTMLElement>('.pmenu-sprite')].map(art => art.style.backgroundImage))).toEqual(selectorArt);
  const currentFaces = await page.getByTestId('party-current').locator('img').evaluateAll(images =>
    images.map(image => {
      const img = image as HTMLImageElement;
      return { source: img.src, width: img.naturalWidth, height: img.naturalHeight };
    }));
  expect(currentFaces).toHaveLength(4);
  for (const face of currentFaces) {
    expect(face.source).toContain('discord_survivors_2_retratos_128/');
    expect([face.width, face.height]).toEqual([128, 128]);
  }
});

test('formation drafts swap, cancel without saving, and preserve the global applied party', async ({ page }) => {
  await startNew(page);
  await expect.poll(() => stored(page)).not.toBeNull();
  const before = await stored(page);
  await page.getByTestId('party-tab-formation').click();
  await page.getByTestId('party-hero-papasito').click();
  await page.getByTestId('party-hero-solago').click();
  await expect(page.getByTestId('party-draft')).toContainText('III Solago');
  await expect(page.getByTestId('party-current')).toContainText('Rowan');
  await expect(page.getByTestId('party-current')).not.toContainText('Solago');
  await page.getByTestId('party-hero-negro').click();
  await page.getByTestId('party-hero-papafrita').click();
  await expect(page.getByTestId('party-draft')).toContainText('I Broferatus');
  await page.getByTestId('party-close').click();
  expect(await stored(page)).toBe(before);
  await page.getByTestId('map-party').click();
  await expect(page.getByTestId('party-current')).toContainText('Rowan');
  await page.getByTestId('party-tab-formation').click();
  await expect(page.getByTestId('party-draft')).toContainText('III Rowan');
});

test('confirming a replacement persists its order and retained HP', async ({ page }) => {
  await startNew(page);
  await page.getByTestId('party-close').click();
  await expect.poll(() => stored(page)).not.toBeNull();
  await page.evaluate(key => {
    const save = JSON.parse(localStorage.getItem(key)!);
    save.resources[0].hp = 10;
    localStorage.setItem(key, JSON.stringify(save));
  }, KEY);
  await load(page);
  await page.getByTestId('party-tab-formation').click();
  await page.getByTestId('party-hero-papasito').click();
  await page.getByTestId('party-hero-solago').click();
  await page.getByTestId('party-apply').click();
  await expect(page.getByTestId('party-screen')).toHaveCount(0);
  const saved = JSON.parse((await stored(page))!);
  expect(saved.party.map((binding: { actorDefinitionId: string }) => binding.actorDefinitionId))
    .toEqual(['papafrita', 'negro', 'solago', 'johnny']);
  expect(saved.resources[0].hp).toBe(10);
  await load(page);
  await expect(page.getByTestId('party-current')).toContainText('Solago');
  await expect(page.getByTestId('party-overview-papafrita')).toContainText('10 / 32');
});

test('shared inventory targets only wounded applied heroes and persists healing after reload', async ({ page }) => {
  await startNew(page);
  await page.getByTestId('party-close').click();
  await expect.poll(() => stored(page)).not.toBeNull();
  await page.evaluate(key => {
    const save = JSON.parse(localStorage.getItem(key)!);
    save.resources[0].hp = 10;
    save.gold = 12.5;
    save.inventory = [{ potionId: 'potion', quantity: 2 }];
    localStorage.setItem(key, JSON.stringify(save));
  }, KEY);
  await load(page);
  await expect(page.locator('.party-gold')).toHaveText('Oro: 12.5');
  const before = await stored(page);
  await page.getByTestId('party-tab-inventory').click();
  await page.getByTestId('party-item-potion').click();
  await expect(page.getByTestId('party-hero-negro')).toBeDisabled();
  await expect(page.getByTestId('party-hero-solago')).toBeDisabled();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('party-selector')).toHaveCount(0);
  expect(await stored(page)).toBe(before);
  await page.getByTestId('party-item-potion').click();
  await page.getByTestId('party-hero-papafrita').click();
  await expect(page.getByTestId('party-notice')).toContainText('HP 10 → 16');
  await expect(page.getByTestId('party-item-potion')).toContainText('1');
  const saved = JSON.parse((await stored(page))!);
  expect([saved.resources[0].hp, saved.inventory[0].quantity, saved.gold]).toEqual([16, 1, 12.5]);
  await load(page);
  await expect(page.getByTestId('party-overview-papafrita')).toContainText('16 / 32');
  await page.getByTestId('party-tab-inventory').click();
  await expect(page.getByTestId('party-item-potion')).toContainText('1');
});

test('shared inventory separates healing consumables from combat-only condition items', async ({ page }) => {
  await startNew(page);
  await page.getByTestId('party-close').click();
  await expect.poll(() => stored(page)).not.toBeNull();
  await page.evaluate(key => {
    const save = JSON.parse(localStorage.getItem(key)!);
    save.resources[0].hp = 10;
    save.inventory = [{ potionId: 'potion', quantity: 1 }, { potionId: 'antidote', quantity: 1 }];
    localStorage.setItem(key, JSON.stringify(save));
  }, KEY);
  await load(page);
  await page.getByTestId('party-tab-inventory').click();
  await expect(page.getByTestId('party-item-antidote')).toContainText('× 1');
  await page.getByTestId('party-item-antidote').click();
  await expect(page.getByTestId('party-selector')).toHaveCount(0);
  await expect(page.getByTestId('party-screen')).toContainText('Solo en combate');
  await expect(page.getByTestId('party-item-antidote')).toContainText('Antídoto');
  await page.getByTestId('party-item-potion').click();
  await page.getByTestId('party-hero-papafrita').click();
  await expect(page.getByTestId('party-notice')).toContainText('HP 10 → 16');
  const saved = JSON.parse((await stored(page))!);
  expect(saved.inventory).toEqual([{ potionId: 'antidote', quantity: 1 }]);
});

test('reserves retain HP and spent uses after replacement and reload', async ({ page }) => {
  await startNew(page);
  await page.getByTestId('party-close').click();
  await page.evaluate(key => {
    const save = JSON.parse(localStorage.getItem(key)!);
    const hero = save.resources.find((entry: { actorDefinitionId: string }) => entry.actorDefinitionId === 'papasito');
    hero.hp = 10;
    for (const use of hero.uses) if (use.maxUses !== null) use.remaining = 0;
    localStorage.setItem(key, JSON.stringify(save));
  }, KEY);
  await load(page);
  const original = JSON.parse((await stored(page))!).resources.find((entry: { actorDefinitionId: string }) => entry.actorDefinitionId === 'papasito');
  await page.getByTestId('party-tab-formation').click();
  await page.getByTestId('party-hero-papasito').click();
  await page.getByTestId('party-hero-solago').click();
  await page.getByTestId('party-apply').click();
  await load(page);
  await page.getByTestId('party-tab-formation').click();
  await page.getByTestId('party-hero-solago').click();
  await page.getByTestId('party-hero-papasito').click();
  await page.getByTestId('party-apply').click();
  await load(page);
  const restored = JSON.parse((await stored(page))!).resources.find((entry: { actorDefinitionId: string }) => entry.actorDefinitionId === 'papasito');
  expect([restored.hp, restored.uses]).toEqual([10, original.uses]);
  await expect(page.getByTestId('party-overview-papasito')).toContainText('10 /');
});

test('failed Party saves preserve formation, HP, uses, stock and stored bytes', async ({ page }) => {
  await startNew(page);
  await page.getByTestId('party-close').click();
  await page.evaluate(key => {
    const save = JSON.parse(localStorage.getItem(key)!);
    save.resources[0].hp = 10;
    localStorage.setItem(key, JSON.stringify(save));
  }, KEY);
  await load(page);
  const before = await stored(page);
  await page.evaluate(() => {
    Storage.prototype.setItem = function () { throw new DOMException('Storage full', 'QuotaExceededError'); };
  });
  await page.getByTestId('party-tab-formation').click();
  await page.getByTestId('party-hero-papasito').click();
  await page.getByTestId('party-hero-solago').click();
  await page.getByTestId('party-apply').click();
  await expect(page.getByTestId('party-screen')).toBeVisible();
  await expect(page.getByTestId('party-current')).toContainText('Rowan');
  await expect(page.getByTestId('party-current')).not.toContainText('Solago');
  expect(await stored(page)).toBe(before);
  await page.getByTestId('party-tab-inventory').click();
  await page.getByTestId('party-item-potion').click();
  await page.getByTestId('party-hero-papafrita').click();
  await expect(page.getByTestId('party-notice')).toContainText('No se pudo guardar el grupo');
  await expect(page.getByTestId('party-item-potion')).toContainText('2');
  await page.getByTestId('party-tab-summary').click();
  await expect(page.getByTestId('party-overview-papafrita')).toContainText('10 / 32');
  expect(await stored(page)).toBe(before);
  await load(page);
  await expect(page.getByTestId('party-overview-papafrita')).toContainText('10 / 32');
});

test('smaller squads reload and an empty formation cannot be confirmed', async ({ page }) => {
  await startNew(page);
  await page.getByTestId('party-tab-formation').click();
  for (const id of ['johnny', 'papasito']) {
    await page.getByTestId(`party-hero-${id}`).click();
    await page.getByTestId('party-vacate').click();
  }
  await expect(page.getByTestId('party-draft')).toContainText('2 / 4');
  await page.getByTestId('party-apply').click();
  const save = JSON.parse((await stored(page))!);
  expect(save.party).toHaveLength(2);
  expect(save.resources).toHaveLength(2);
  await load(page);
  await expect(page.getByTestId('party-current')).toContainText('2 / 4');
  await page.getByTestId('party-tab-formation').click();
  for (const id of ['papafrita', 'negro']) {
    await page.getByTestId(`party-hero-${id}`).click();
    await page.getByTestId('party-vacate').click();
  }
  await expect(page.getByTestId('party-apply')).toBeDisabled();
  expect(JSON.parse((await stored(page))!).party).toHaveLength(2);
});

test('fallen members remain inspectable but cannot be removed or healed', async ({ page }) => {
  await page.goto('/');
  // Exercise the public screen with a fallen member, rather than forge a save
  // without the campaign death records that make that save valid.
  await page.evaluate(async () => {
    const screenPath = '/app/partyScreen.ts';
    const rosterPath = '/app/squad.ts';
    const { openPartyScreen } = await import(screenPath);
    const { squadRoster } = await import(rosterPath);
    const root = document.createElement('div');
    document.body.append(root);
    openPartyScreen(root, {
      roster: squadRoster().map((hero: { id: string }, index: number) => ({
        ...hero, hp: index === 0 ? 0 : 20, maxHp: 32, status: index === 0 ? 'dead' : 'alive',
        level: 3, stats: { attack: 5, defense: 13, speed: 8, move: 4 }, abilities: [],
      })),
      selected: ['papafrita'], applied: ['papafrita'],
      consumables: [{ id: 'potion', label: 'Healing potion', description: 'Restores 6 HP to the user. Cannot revive fallen allies.',
        quantity: 2, healing: 6 }],
      onClose() {},
      onApply() { throw new Error('A fallen member must not be removed'); },
      onUseItem() { throw new Error('A fallen member must not be healed'); },
    });
  });
  await page.getByTestId('party-tab-characters').click();
  await page.getByTestId('party-hero-papafrita').click();
  await expect(page.getByTestId('party-character')).toContainText('Caído');
  await expect(page.getByTestId('party-character')).toContainText('Nivel 3');
  await page.getByTestId('party-tab-formation').click();
  await expect(page.getByTestId('party-hero-papafrita')).toBeDisabled();
  await page.getByTestId('party-tab-inventory').click();
  await page.getByTestId('party-item-potion').click();
  await expect(page.getByTestId('party-hero-papafrita')).toBeDisabled();
});

for (const [name, width, height] of [['desktop', 1440, 900], ['landscape', 844, 390]] as const) {
  test(`all concept screens remain navigable on ${name}`, async ({ page }, info) => {
    await page.setViewportSize({ width, height });
    await startNew(page);
    for (const section of ['summary', 'characters', 'abilities', 'outfits', 'formation', 'inventory']) {
      await page.getByTestId(['abilities', 'outfits'].includes(section)
        ? `party-character-${section}` : `party-tab-${section}`).click();
      await expect(page.getByTestId('party-current')).toBeInViewport();
      await expect(page.getByTestId('party-close')).toBeInViewport();
      expect(await page.getByTestId('party-screen').evaluate(node => node.scrollWidth <= node.clientWidth)).toBe(true);
      if (section === 'characters') {
        await page.getByTestId('party-character-status').focus();
        await page.keyboard.press('ArrowRight');
        await expect(page.getByTestId('party-character-abilities')).toBeFocused();
      }
      await page.screenshot({ path: info.outputPath(`${name}-${section}.png`) });
    }
    await page.getByTestId('party-close').focus();
    await page.keyboard.press('Tab');
    await expect(page.getByTestId('party-tab-summary')).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('party-tab-summary')).toHaveAttribute('aria-pressed', 'true');
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('party-screen')).toHaveCount(0);
    await page.getByTestId('map-party').click();
    await expect(page.getByTestId('party-overview')).toBeVisible();
  });
}
