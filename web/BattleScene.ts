import Phaser from 'phaser';
import type { BattleView } from '../src/presentation/battleSession.js';
import { ARENA_WIDTH, ARENA_HEIGHT, FLOOR_Y, actorX, stageTransform } from './layout.js';

interface Palette {
  cloth: number; clothLight: number; clothDark: number; trim: number;
  steel: number; steelShade: number; skin: number; skinShade: number;
}

const ALLY_PALETTES: readonly Palette[] = [
  { cloth: 0x5f86bd, clothLight: 0x93b4dd, clothDark: 0x34507d, trim: 0xcda763, steel: 0xc2cedd, steelShade: 0x74849a, skin: 0xe0bd93, skinShade: 0xb9926a },
  { cloth: 0x5d9a71, clothLight: 0x8fc9a4, clothDark: 0x356247, trim: 0xd8c58a, steel: 0xb9c2b0, steelShade: 0x6e7a6a, skin: 0xc99f78, skinShade: 0x9d7754 },
  { cloth: 0xa8743f, clothLight: 0xd3a067, clothDark: 0x714a26, trim: 0xe9d29a, steel: 0xd3c6a8, steelShade: 0x8a7c5f, skin: 0xe0bd93, skinShade: 0xb9926a },
  { cloth: 0x8b6fb5, clothLight: 0xbaa2dc, clothDark: 0x574079, trim: 0xefd9a0, steel: 0xd8d2e4, steelShade: 0x8b8299, skin: 0xb98d68, skinShade: 0x8e6647 },
];
const ENEMY_PALETTES: readonly Palette[] = [
  { cloth: 0x7a3a44, clothLight: 0xa85a63, clothDark: 0x4a1f2b, trim: 0xb08150, steel: 0x7d7a83, steelShade: 0x4c4a54, skin: 0x8d9a72, skinShade: 0x5e6a4c },
  { cloth: 0x4f4258, clothLight: 0x77697f, clothDark: 0x2c2533, trim: 0xb4566a, steel: 0x6a6470, steelShade: 0x3d3944, skin: 0x8a6d7a, skinShade: 0x594051 },
];

/** Rendering only: generated generic silhouettes and scenery, no character-specific logic or combat rules. */
export class BattleScene extends Phaser.Scene {
  private view: BattleView | undefined;
  private selected: string | null = null;
  private ready = false;
  private readonly figures = new Map<string, Phaser.GameObjects.Image>();
  constructor(
    private readonly chooseTarget: (id: string) => void,
    private readonly alignHud: (canvas: HTMLCanvasElement) => void,
  ) { super('battle'); }

  create(): void {
    for (const side of ['ally', 'enemy'] as const) {
      const count = side === 'ally' ? ALLY_PALETTES.length : ENEMY_PALETTES.length;
      for (let variant = 0; variant < count; variant++) this.drawFigure(side, variant);
    }
    this.game.canvas.setAttribute('role', 'img');
    this.game.canvas.setAttribute('aria-label', 'Provisional battle figures. Use the target buttons below for keyboard controls.');
    this.ready = true;
    this.paint();
    this.alignHud(this.game.canvas);
    this.scale.on('resize', () => { this.paint(); this.alignHud(this.game.canvas); });
  }

  present(view: BattleView, selected: string | null): void {
    this.view = view; this.selected = selected;
    if (this.ready) this.paint();
  }

  /** Short reaction to a resolved action. Visual only: it never changes state. */
  react(actorId: string, kind: 'hit' | 'heal' | 'miss'): void {
    const figure = this.figures.get(actorId);
    if (!figure) return;
    if (kind === 'heal') {
      figure.setTint(0x9dffb0);
      this.tweens.add({ targets: figure, scaleX: figure.scaleX * 1.06, scaleY: figure.scaleY * 1.06, duration: 130, yoyo: true });
      this.time.delayedCall(320, () => figure.clearTint());
      return;
    }
    if (kind === 'miss') {
      this.tweens.add({ targets: figure, x: figure.x + 6, duration: 70, yoyo: true });
      return;
    }
    figure.setTint(0xff8f7a);
    this.tweens.add({ targets: figure, x: figure.x + 8, duration: 55, yoyo: true, repeat: 2 });
    this.time.delayedCall(300, () => figure.clearTint());
  }

  /** Generic armour-and-cape silhouette, 96x150. Variants differ in palette, headgear and weapon. */
  private drawFigure(side: 'ally' | 'enemy', variant: number): void {
    const palette = (side === 'ally' ? ALLY_PALETTES : ENEMY_PALETTES)[variant]!;
    const art = this.add.graphics();
    const { cloth, clothLight, clothDark, trim, steel, steelShade, skin, skinShade } = palette;
    const enemy = side === 'enemy';
    art.fillStyle(0x2b2230).fillTriangle(48, 34, 12, 146, 82, 146);
    art.fillStyle(clothDark).fillTriangle(48, 36, 16, 146, 80, 146);
    art.fillStyle(cloth).fillTriangle(48, 40, 22, 144, 70, 144);
    art.fillStyle(clothLight).fillTriangle(48, 42, 30, 142, 44, 142);
    art.fillStyle(0x2a2736).fillRect(32, 112, 13, 26).fillRect(51, 112, 13, 26);
    art.fillStyle(0x6a4832).fillRect(29, 134, 18, 10).fillRect(49, 134, 18, 10);
    art.fillStyle(0x4c3729).fillRect(29, 140, 18, 4).fillRect(49, 140, 18, 4);
    art.fillStyle(enemy ? skin : steel).fillRect(30, 58, 36, 54);
    art.fillStyle(enemy ? skinShade : steelShade).fillRect(30, 58, 6, 54);
    art.fillStyle(enemy ? trim : 0xdfe8f2).fillTriangle(48, 62, 36, 88, 60, 88);
    art.fillStyle(trim).fillRect(28, 92, 40, 7);
    art.fillStyle(enemy ? 0x2a2430 : 0xdfe8f2).fillRect(45, 92, 6, 7);
    art.fillStyle(steel).fillTriangle(30, 56, 10, 64, 30, 78);
    art.fillStyle(steel).fillTriangle(66, 56, 86, 64, 66, 78);
    art.fillStyle(steelShade).fillRect(10, 66, 20, 5).fillRect(66, 66, 20, 5);
    if (enemy && variant === 1) {
      art.fillStyle(trim).fillTriangle(10, 64, 4, 48, 20, 60).fillTriangle(86, 64, 92, 48, 76, 60);
    }
    art.fillStyle(steelShade).fillRect(18, 74, 10, 32).fillRect(68, 74, 10, 32);
    art.fillStyle(skin).fillCircle(23, 108, 6).fillCircle(73, 108, 6);
    art.fillStyle(skin).fillCircle(48, 44, 14);
    art.fillStyle(skinShade).fillRect(40, 56, 16, 6);
    if (!enemy) {
      if (variant === 1) {
        art.fillStyle(cloth).fillRoundedRect(29, 15, 38, 23, 11);
        art.fillStyle(clothDark).fillRect(29, 33, 38, 4);
        art.fillStyle(cloth).fillRect(26, 30, 6, 18).fillRect(64, 30, 6, 18);
      } else if (variant === 2) {
        art.fillStyle(steel).fillRect(32, 26, 32, 17);
        art.fillStyle(steelShade).fillTriangle(31, 32, 20, 24, 31, 42).fillTriangle(65, 32, 76, 24, 65, 42);
        art.fillStyle(trim).fillRect(30, 30, 6, 4).fillRect(60, 30, 6, 4);
        art.fillStyle(0x23202c).fillRect(36, 38, 24, 6);
      } else if (variant === 3) {
        art.fillStyle(trim).fillRect(33, 34, 30, 4);
        art.fillStyle(trim).fillCircle(48, 30, 4);
        art.fillStyle(0x2a1d33).fillRect(34, 22, 28, 10);
      } else {
        art.fillStyle(steel).fillRect(32, 26, 32, 17);
        art.fillStyle(clothLight).fillTriangle(46, 12, 40, 2, 54, 4).fillTriangle(50, 12, 56, 3, 64, 8);
        art.fillStyle(0x23202c).fillRect(36, 38, 24, 6);
      }
      art.fillStyle(0x23202c).fillRect(38, 42, 8, 4).fillRect(52, 42, 8, 4);
      if (variant === 0) {
        art.fillStyle(steel).fillRect(76, 24, 6, 52);
        art.fillStyle(0xdfe8f2).fillRect(79, 24, 3, 52);
        art.fillStyle(trim).fillRect(68, 74, 20, 6);
        art.fillStyle(0x6a4832).fillRect(76, 80, 6, 12);
        art.fillStyle(clothDark).fillRoundedRect(6, 80, 20, 36, 6);
        art.fillStyle(trim).fillCircle(16, 98, 5);
        art.lineStyle(2, 0x1a1024, 0.9).strokeRoundedRect(6, 80, 20, 36, 6);
      } else if (variant === 1) {
        art.fillStyle(0x6b4a32).fillRect(74, 18, 5, 118);
        art.fillStyle(clothLight).fillCircle(76, 16, 9);
        art.fillStyle(trim).fillCircle(76, 16, 4);
        art.lineStyle(2, 0x1a1024, 0.9).strokeCircle(76, 16, 9);
      } else if (variant === 2) {
        art.fillStyle(0x6b4a32).fillRect(78, 6, 5, 132);
        art.fillStyle(steel).fillTriangle(78, 8, 83, 8, 80, -2);
        art.fillStyle(trim).fillRect(68, 74, 18, 5);
      } else {
        art.fillStyle(steel).fillTriangle(8, 96, 14, 96, 5, 122).fillTriangle(82, 96, 88, 96, 91, 122);
        art.fillStyle(0xdfe8f2).fillTriangle(10, 96, 12, 96, 6, 116).fillTriangle(84, 96, 86, 96, 90, 116);
        art.fillStyle(trim).fillRect(5, 92, 12, 4).fillRect(79, 92, 12, 4);
      }
    } else {
      const hide = palette.skin, hideDark = palette.skinShade, iron = palette.steel, ironDark = palette.steelShade;
      const bone = 0xe2d6bd, eye = 0xf05a4a;
      art.fillStyle(hideDark).fillRect(24, 104, 18, 40).fillRect(54, 104, 18, 40);
      art.fillStyle(hide).fillRect(26, 104, 14, 34).fillRect(56, 104, 14, 34);
      art.fillStyle(bone).fillRect(22, 140, 22, 8).fillRect(52, 140, 22, 8);
      art.fillStyle(cloth).fillRect(26, 92, 44, 22);
      art.fillStyle(clothDark).fillTriangle(26, 114, 42, 114, 34, 130).fillTriangle(70, 114, 54, 114, 62, 130);
      art.fillStyle(hide).fillRoundedRect(22, 52, 52, 46, 12);
      art.fillStyle(hideDark).fillRoundedRect(22, 52, 12, 46, 6);
      art.fillStyle(iron).fillRect(30, 58, 36, 11);
      art.fillStyle(trim).fillRect(30, 69, 36, 3);
      art.fillStyle(iron).fillTriangle(24, 50, 2, 34, 20, 76);
      art.fillStyle(iron).fillTriangle(72, 50, 94, 34, 76, 76);
      if (variant === 1) {
        art.fillStyle(trim).fillTriangle(6, 40, 0, 18, 20, 32).fillTriangle(90, 40, 96, 18, 76, 32);
      } else {
        art.fillStyle(ironDark).fillRect(4, 44, 16, 5).fillRect(76, 44, 16, 5);
      }
      art.fillStyle(hideDark).fillRect(8, 64, 15, 46).fillRect(73, 64, 15, 46);
      art.fillStyle(hide).fillCircle(15, 116, 9).fillCircle(81, 116, 9);
      art.fillStyle(bone).fillTriangle(6, 124, 11, 122, 9, 133).fillTriangle(19, 124, 24, 122, 21, 133);
      art.fillStyle(hide).fillCircle(48, 40, 17);
      art.fillStyle(hideDark).fillRect(32, 52, 32, 8);
      art.fillStyle(bone).fillTriangle(37, 50, 42, 50, 39, 60).fillTriangle(54, 50, 59, 50, 57, 60);
      art.fillStyle(iron).fillRect(28, 20, 40, 15);
      art.fillStyle(ironDark).fillRect(28, 33, 40, 4);
      art.fillStyle(eye).fillRect(36, 34, 7, 4).fillRect(54, 34, 7, 4);
      if (variant === 1) {
        art.fillStyle(trim).fillTriangle(28, 20, 40, 2, 44, 18).fillTriangle(68, 20, 56, 2, 52, 18).fillTriangle(44, 18, 52, 0, 60, 18);
      } else {
        art.fillStyle(bone).fillTriangle(28, 20, 18, 2, 38, 16).fillTriangle(68, 20, 78, 2, 58, 16);
      }
      if (variant === 1) {
        art.fillStyle(0x5a4430).fillRect(84, 30, 6, 78);
        art.fillStyle(iron).fillCircle(87, 26, 13);
        art.fillStyle(ironDark).fillRect(87, 14, 3, 24);
        art.fillStyle(trim).fillTriangle(96, 20, 76, 16, 92, 32);
        art.lineStyle(2, 0x1a1024, 0.9).strokeCircle(87, 26, 13);
      } else {
        art.fillStyle(0x5a4430).fillRect(82, 34, 6, 74);
        const axe = [
          new Phaser.Math.Vector2(84, 26), new Phaser.Math.Vector2(95, 38),
          new Phaser.Math.Vector2(92, 66), new Phaser.Math.Vector2(82, 68), new Phaser.Math.Vector2(80, 42),
        ];
        art.fillStyle(iron).fillPoints(axe, true);
        art.lineStyle(2, 0x1a1024, 0.9).strokePoints(axe, true);
      }
    }
    art.generateTexture(`${side}-${variant}`, 96, 150);
    art.destroy();
  }

  private paint(): void {
    if (!this.view) return;
    this.children.removeAll(true);
    this.figures.clear();
    const width = this.scale.width;
    const height = this.scale.height;
    const transform = stageTransform(width, height);
    // Full-bleed backdrop in canvas pixels: the arena always spans the width and the floor meets the bottom.
    const base = this.add.graphics();
    const wallBands = [0x2f1e3e, 0x2b1b39, 0x2f1e3e, 0x2a1a37, 0x2d1d3b, 0x281834, 0x2b1b39];
    const band = Math.max(18, 34 * transform.zoom);
    const floorTop = Math.max(0, Math.min(height, transform.offsetY + 460 * transform.zoom));
    for (let y = 0, row = 0; y < floorTop; y += band, row++) {
      base.fillStyle(wallBands[row % wallBands.length]!, 1).fillRect(0, y, width, Math.min(band, floorTop - y));
    }
    base.fillStyle(0x221633, 1).fillRect(0, floorTop, width, height - floorTop);
    const stage = this.add.container(transform.offsetX, transform.offsetY).setScale(transform.zoom);
    const arena = this.add.graphics();
    stage.add(arena);
    this.drawArena(arena);
    for (const actor of this.view.snapshot.combat.encounter.combatants) {
      const x = actorX(actor.side, actor.position);
      const variants = actor.side === 'ally' ? ALLY_PALETTES.length : ENEMY_PALETTES.length;
      const variant = actor.position % variants;
      const active = this.view.phase === 'player' && actor.id === this.view.snapshot.combat.turn?.actorId;
      const chosen = actor.id === this.selected;
      const marker = this.add.graphics();
      stage.add(marker);
      marker.fillStyle(0x0d0815, 0.75).fillEllipse(x, FLOOR_Y + 8, 150, 24);
      marker.fillStyle(actor.side === 'ally' ? 0x6f93c4 : 0xb4566a, 0.16).fillEllipse(x, FLOOR_Y + 8, 164, 30);
      if (active || chosen) {
        marker.lineStyle(3, 0xf9d57e, 0.95).strokeEllipse(x, FLOOR_Y + 8, 152, 26);
        marker.lineStyle(1, 0xfff0c4, 0.7).strokeEllipse(x, FLOOR_Y + 8, 140, 20);
      } else marker.lineStyle(2, 0x6f4a5f, 0.7).strokeEllipse(x, FLOOR_Y + 8, 148, 24);
      if (active) {
        marker.fillStyle(0xf7cf74).fillTriangle(x - 9, FLOOR_Y - 246, x + 9, FLOOR_Y - 246, x, FLOOR_Y - 230);
        marker.fillStyle(0xfff1c6).fillTriangle(x - 4, FLOOR_Y - 243, x + 4, FLOOR_Y - 243, x, FLOOR_Y - 233);
      }
      const figure = this.add.image(x, FLOOR_Y, `${actor.side}-${variant}`)
        .setOrigin(0.5, 1).setScale(actor.side === 'ally' ? 1.44 + (variant % 2) * 0.05 : 1.52 + variant * 0.06);
      figure.setFlipX(actor.side === 'enemy');
      if (actor.status !== 'alive') figure.setAlpha(0.35).setTint(0x777777);
      if (actor.status === 'downed') figure.setAngle(75).setY(FLOOR_Y + 6);
      figure.setInteractive({ useHandCursor: true }).on('pointerdown', () => this.chooseTarget(actor.id));
      this.figures.set(actor.id, figure);
      stage.add(figure);
    }
    const frame = this.add.graphics();
    for (let ring = 0; ring < 26; ring++) frame.lineStyle(2, 0x05030a, 0.035).strokeRect(ring, ring, width - ring * 2, height - ring * 2);
  }

  private drawArena(g: Phaser.GameObjects.Graphics): void {
    g.fillStyle(0x191024).fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);
    const bands = [0x2f1e3e, 0x2b1b39, 0x2f1e3e, 0x2a1a37, 0x2d1d3b, 0x281834, 0x2b1b39];
    for (let row = 0; row < 14; row++) g.fillStyle(bands[row % bands.length]!, 1).fillRect(0, row * 34, ARENA_WIDTH, 34);
    for (let row = 0; row < 14; row++) {
      for (let column = -1; column < 18; column++) {
        const x = column * 84 + (row % 2) * 42;
        g.fillStyle([0x342242, 0x301f3d, 0x372546, 0x2d1d3a][(row * 3 + column + 24) % 4]!, 0.9)
          .fillRect(x + 2, row * 34 + 2, 80, 30);
        g.lineStyle(1, 0x4b3159, 0.35).strokeRect(x + 2, row * 34 + 2, 80, 30);
      }
    }
    for (const [centre, archWidth] of [[320, 250], [720, 300], [1120, 250]] as const) {
      const left = centre - archWidth / 2;
      g.fillStyle(0x100a19, 1).fillRoundedRect(left, 150, archWidth, 315, { tl: archWidth / 2, tr: archWidth / 2, bl: 0, br: 0 });
      g.lineStyle(20, 0x5b3a52, 1).strokeRoundedRect(left - 8, 142, archWidth + 16, 323, { tl: archWidth / 2 + 8, tr: archWidth / 2 + 8, bl: 0, br: 0 });
      g.lineStyle(4, 0x8f6480, 0.75).strokeRoundedRect(left + 2, 150, archWidth - 4, 315, { tl: archWidth / 2, tr: archWidth / 2, bl: 0, br: 0 });
      g.fillStyle(0x6b4560, 1).fillRect(centre - 18, 118, 36, 34);
      g.lineStyle(2, 0x9c7089, 0.7).strokeRect(centre - 18, 118, 36, 34);
      g.fillStyle(0x3d2650, 0.55).fillEllipse(centre, 420, archWidth * 1.05, 90);
    }
    for (const x of [320, 1120]) {
      g.fillStyle(0x140d1d, 1).fillRect(x - 38, 372, 76, 44);
      g.fillStyle(0x2b1d33, 1).fillRect(x - 30, 330, 60, 46);
      g.fillStyle(0x33243c, 1).fillCircle(x, 314, 18);
      g.fillStyle(0x241a2c, 1).fillTriangle(x - 34, 372, x + 34, 372, x, 288);
      g.lineStyle(2, 0x5c4059, 0.55).strokeRect(x - 38, 372, 76, 44).strokeRect(x - 30, 330, 60, 46);
      g.lineStyle(1, 0x8a6480, 0.35).lineBetween(x - 30, 330, x - 30, 376).lineBetween(x + 30, 330, x + 30, 376);
    }
    g.fillStyle(0x180f22, 1).fillRect(660, 296, 120, 172);
    g.fillStyle(0x2d1a3d, 1).fillRect(668, 308, 104, 160);
    g.lineStyle(2, 0x6b4560, 0.7).strokeRect(668, 308, 104, 160);
    g.fillStyle(0x4a2a63, 0.5).fillRect(700, 308, 40, 160);
    for (let step = 0; step < 3; step++) g.fillStyle(0x37244a, 1).fillRect(646 - step * 12, 452 + step * 6, 148 + step * 24, 6);
    for (let rune = 0; rune < 4; rune++) g.fillStyle(0x9a6fce, 0.55).fillTriangle(694 + rune * 18, 350, 702 + rune * 18, 350, 698 + rune * 18, 338);
    g.fillStyle(0x9a6fce, 0.18).fillEllipse(720, 456, 190, 34);
    g.fillStyle(0x8a6bb0, 0.05).fillEllipse(430, 486, 620, 46).fillEllipse(1040, 500, 680, 50);
    for (const [x, colour] of [[130, 0x43304f], [520, 0x3c2b4a], [920, 0x43304f], [1310, 0x3c2b4a]] as const) {
      g.fillStyle(0x241632, 1).fillRect(x - 20, 120, 40, 350);
      g.fillStyle(colour, 1).fillRect(x - 16, 126, 32, 340);
      g.fillStyle(0x6b4560, 1).fillRect(x - 26, 108, 52, 20).fillRect(x - 26, 452, 52, 22);
      g.lineStyle(2, 0x9c7089, 0.55).strokeRect(x - 26, 108, 52, 20).strokeRect(x - 26, 452, 52, 22);
      for (const flute of [-8, 0, 8]) g.lineStyle(1, 0x1a1024, 0.5).lineBetween(x + flute, 130, x + flute, 448);
      g.lineStyle(1, 0x7d5670, 0.4).lineBetween(x - 16, 130, x - 16, 448);
    }
    g.fillStyle(0x0f0918, 0.55).fillRect(330, 96, 150, 6).fillRect(1110, 96, 150, 6);
    for (const [x, sigil] of [[405, 0xa47bd6], [1165, 0xb9566a]] as const) {
      g.fillStyle(0x4a2a63, 1).fillRect(x - 60, 96, 120, 150);
      g.fillStyle(sigil, 0.35).fillRect(x - 54, 102, 108, 138);
      g.fillStyle(0x2b1738, 1).fillTriangle(x - 60, 246, x - 30, 246, x - 60, 280);
      g.fillStyle(0x2b1738, 1).fillTriangle(x + 60, 246, x + 30, 246, x + 60, 280);
      g.fillStyle(0xd9b26b, 1).fillRect(x - 66, 88, 132, 8);
      g.fillStyle(sigil, 1).fillTriangle(x, 128, x - 24, 168, x + 24, 168);
      g.fillStyle(0xd9b26b, 0.9).fillRect(x - 30, 172, 60, 4);
      g.lineStyle(2, 0x1c1026, 0.45).lineBetween(x - 36, 102, x - 36, 240).lineBetween(x + 34, 102, x + 34, 240);
      g.lineStyle(1, 0xf0dccb, 0.18).lineBetween(x - 14, 104, x - 14, 238).lineBetween(x + 16, 104, x + 16, 238);
      g.fillStyle(0xd9b26b, 0.8).fillTriangle(x - 60, 88, x - 48, 88, x - 54, 100).fillTriangle(x + 60, 88, x + 48, 88, x + 54, 100);
      g.lineStyle(2, 0x8f6480, 0.6).strokeRect(x - 60, 96, 120, 150);
    }
    for (const x of [690, 860]) {
      g.lineStyle(3, 0x2a1d33, 0.9).lineBetween(x, 0, x + 26, 118);
      for (let link = 0; link < 6; link++) g.lineStyle(1, 0x4d3a55, 0.8).strokeCircle(x + link * 4.4 + 2, 16 + link * 17, 5);
    }
    for (const x of [168, 1272]) {
      g.fillStyle(0x201426, 1).fillRect(x - 4, 300, 8, 70);
      g.fillStyle(0x6b4560, 1).fillTriangle(x - 26, 302, x + 26, 302, x, 330);
      for (let glow = 7; glow > 0; glow--) g.fillStyle(0xf08a34, 0.045 + glow * 0.006).fillCircle(x, 300, glow * 22);
      g.fillStyle(0xd9762f, 1).fillTriangle(x - 16, 302, x + 16, 302, x, 250);
      g.fillStyle(0xf2a53c, 1).fillTriangle(x - 10, 302, x + 10, 302, x + 3, 266);
      g.fillStyle(0xffe08a, 1).fillTriangle(x - 5, 300, x + 5, 300, x + 1, 280);
    }
    g.fillStyle(0x221633).fillRect(0, 460, ARENA_WIDTH, ARENA_HEIGHT - 460);
    const rows = [460, 470, 482, 496, 514, 536, 564, 598, 650];
    for (let index = 0; index < rows.length - 1; index++) {
      g.fillStyle([0x2a1b3c, 0x27193a, 0x2d1e40, 0x291a3b][index % 4]!, 1).fillRect(0, rows[index]!, ARENA_WIDTH, rows[index + 1]! - rows[index]!);
      g.lineStyle(1, 0x120c1d, 0.75).lineBetween(0, rows[index]!, ARENA_WIDTH, rows[index]!);
    }
    g.lineStyle(2, 0x3f2a4d, 0.8).lineBetween(0, 460, ARENA_WIDTH, 460);
    for (let x = 0; x <= ARENA_WIDTH; x += 120) g.lineStyle(1, 0x3a2748, 0.55).lineBetween(x, 460, 720 + (x - 720) * 1.45, 650);
    for (let joint = 0; joint < 22; joint++) {
      const x = joint * 70 + (joint % 2 ? 24 : 0);
      g.lineStyle(1, 0x1b1226, 0.7).lineBetween(x, 496, x + 34, 500);
    }
    for (const [x, y, length] of [[210, 520, 62], [420, 610, 48], [980, 500, 54], [1210, 640, 70], [700, 560, 44]] as const) {
      g.lineStyle(2, 0x150e21, 0.9).lineBetween(x, y, x + length, y + 12);
      g.lineStyle(1, 0x150e21, 0.8).lineBetween(x + length, y + 12, x + length - 12, y + 26);
    }
    for (const [x, y, size] of [[300, 470, 9], [615, 502, 7], [905, 640, 11], [1340, 520, 8], [95, 600, 6]] as const) {
      g.fillStyle(0x3d2c4b, 1).fillTriangle(x, y, x + size, y - size / 2, x + size / 1.5, y + size / 2);
    }
    for (const x of [168, 1272]) for (let glow = 5; glow > 0; glow--) g.fillStyle(0xf08a34, 0.03).fillEllipse(x, 560, glow * 96, glow * 34);
    for (let mote = 0; mote < 46; mote++) {
      const x = (mote * 197 + 61) % ARENA_WIDTH;
      const y = 120 + ((mote * 89) % 380);
      g.fillStyle(0xffe0a8, 0.12 + (mote % 4) * 0.05).fillCircle(x, y, 1 + (mote % 3));
    }
    g.fillStyle(0x0a0612, 0.5).fillRect(0, ARENA_HEIGHT - 42, ARENA_WIDTH, 42);
    g.fillStyle(0x05030a, 0.32).fillRect(0, 0, 46, ARENA_HEIGHT).fillRect(ARENA_WIDTH - 46, 0, 46, ARENA_HEIGHT);
    g.fillStyle(0x05030a, 0.22).fillRect(0, 0, ARENA_WIDTH, 26);
  }
}
