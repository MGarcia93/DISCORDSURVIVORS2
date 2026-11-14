import Phaser from 'phaser';
import type { BattleView } from '../src/presentation/battleSession.js';
import { ARENA_WIDTH, ARENA_HEIGHT, FLOOR_Y, actorX } from './layout.js';

/** Rendering only: generated generic silhouettes, no character-specific logic or combat rules. */
export class BattleScene extends Phaser.Scene {
  private view: BattleView | undefined;
  private selected: string | null = null;
  private ready = false;
  constructor(
    private readonly chooseTarget: (id: string) => void,
    private readonly alignHud: (canvas: HTMLCanvasElement) => void,
  ) { super('battle'); }

  create(): void {
    for (const [key, color] of [['ally', 0x739dc4], ['enemy', 0xc66b68]] as const) {
      const art = this.add.graphics();
      art.fillStyle(0x211b30).fillRect(21, 84, 11, 26).fillRect(41, 84, 11, 26);
      art.fillStyle(color).fillTriangle(36, 32, 10, 93, 62, 93);
      art.fillStyle(0xe0c49c).fillCircle(36, 22, 15);
      art.fillStyle(0x363145).fillRect(20, 8, 32, 11).fillRect(23, 17, 26, 6);
      art.fillStyle(0xd8d6d0).fillRect(58, 35, 5, 51);
      art.fillStyle(0xb58c4e).fillRect(51, 74, 19, 5);
      art.fillStyle(0x22202a).fillCircle(30, 25, 2).fillCircle(42, 25, 2);
      art.generateTexture(key, 74, 114); art.destroy();
    }
    this.game.canvas.setAttribute('role', 'img');
    this.game.canvas.setAttribute('aria-label', 'Provisional battle figures. Use the target buttons below for keyboard controls.');
    this.ready = true;
    this.paint();
    this.alignHud(this.game.canvas);
    this.scale.on('resize', () => this.alignHud(this.game.canvas));
  }

  present(view: BattleView, selected: string | null): void {
    this.view = view; this.selected = selected;
    if (this.ready) this.paint();
  }

  private paint(): void {
    if (!this.view) return;
    this.children.removeAll(true);
    const background = this.add.graphics();
    background.fillStyle(0x25182f).fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);
    for (let row = 0; row < 9; row++) for (let column = -1; column < 15; column++) {
      const x = column * 106 + (row % 2) * 53;
      background.fillStyle([0x392440, 0x322038, 0x402744][(row + column + 18) % 3]!)
        .fillRect(x + 3, row * 52 + 2, 100, 46);
    }
    for (const x of [110, 530, 1090]) {
      background.fillStyle(0x150f21).fillRoundedRect(x, 115, 230, 365, 90).fillRect(x, 210, 230, 270);
      background.lineStyle(16, 0x54314b).strokeRoundedRect(x - 8, 108, 246, 370, 100);
      this.add.rectangle(x + 115, 210, 235, 20, 0x634034).setRotation(-0.09);
      this.add.rectangle(x + 85, 320, 20, 240, 0x402836).setRotation(0.15);
    }
    for (const x of [385, 1320]) {
      for (let glow = 4; glow > 0; glow--) background.fillStyle(0xee8b38, 0.035).fillCircle(x, 150, glow * 28);
      background.fillStyle(0xd17a36).fillTriangle(x - 14, 163, x + 14, 163, x, 110);
      background.fillStyle(0xf7c25c).fillTriangle(x - 8, 160, x + 8, 160, x + 3, 125);
      background.fillStyle(0x201521).fillRect(x - 22, 165, 44, 9).fillRect(x - 4, 172, 8, 50);
    }
    background.fillStyle(0x2b1c3a).fillRect(0, 435, ARENA_WIDTH, 215);
    background.lineStyle(2, 0x765063, 0.4);
    for (let y = 450; y < 650; y += 44) {
      background.lineBetween(0, y, ARENA_WIDTH, y);
      for (let x = (y % 3) * 35; x < ARENA_WIDTH; x += 145) background.lineBetween(x, y, x - 22, y + 44);
    }
    background.fillStyle(0x392b42).fillRect(740, 355, 135, 75);
    background.lineStyle(4, 0x6d4b59).strokeRect(740, 355, 135, 75);
    for (let i = 0; i < 3; i++) background.fillStyle([0xa47bd6, 0x7255b4, 0xc6a4ec][i]!)
      .fillTriangle(752 + i * 30, 352, 780 + i * 30, 352, 770 + i * 30, 304 - i * 8);
    for (const actor of this.view.snapshot.combat.encounter.combatants) {
      const x = actorX(actor.side, actor.position);
      const active = this.view.phase === 'player' && actor.id === this.view.snapshot.combat.turn?.actorId;
      const ring = this.add.graphics();
      ring.fillStyle(0x100b19, 0.7).fillEllipse(x, FLOOR_Y + 7, 135, 20);
      if (active || actor.id === this.selected) ring.lineStyle(4, 0xf9d57e, 0.95).strokeEllipse(x, FLOOR_Y + 7, 137, 22);
      const figure = this.add.image(x, FLOOR_Y, actor.side).setOrigin(0.5, 1).setScale(1.65);
      figure.setFlipX(actor.side === 'enemy');
      if (actor.status !== 'alive') figure.setAlpha(0.35).setTint(0x777777);
      if (actor.status === 'downed') figure.setAngle(75);
      figure.setInteractive({ useHandCursor: true }).on('pointerdown', () => this.chooseTarget(actor.id));
    }
  }
}
