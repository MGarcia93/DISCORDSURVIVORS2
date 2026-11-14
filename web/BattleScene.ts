import Phaser from 'phaser';
import type { BattleView } from '../src/presentation/battleSession.js';

/** Rendering only: generated generic silhouettes, no character-specific logic or combat rules. */
export class BattleScene extends Phaser.Scene {
  private view: BattleView | undefined;
  private selected: string | null = null;
  private ready = false;
  constructor(private readonly chooseTarget: (id: string) => void) { super('battle'); }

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
  }

  present(view: BattleView, selected: string | null): void {
    this.view = view; this.selected = selected;
    if (this.ready) this.paint();
  }

  private paint(): void {
    if (!this.view) return;
    this.children.removeAll(true);
    const background = this.add.graphics();
    background.fillStyle(0x191727).fillRect(0, 0, 1100, 360);
    background.fillStyle(0x262033).fillRect(0, 220, 1100, 140);
    background.lineStyle(1, 0x5b4960, 0.45);
    for (let x = 0; x < 1100; x += 90) background.strokeRect(x, 25, 60, 185);
    background.fillStyle(0x3a2d3d).fillRect(0, 245, 1100, 5);
    this.add.text(100, 35, 'ALLIES', { fontFamily: 'sans-serif', fontSize: '16px', color: '#c1d8ed' });
    this.add.text(770, 35, 'ENEMIES', { fontFamily: 'sans-serif', fontSize: '16px', color: '#edb5ae' });
    this.add.text(555, 160, 'VS', { fontFamily: 'serif', fontSize: '24px', color: '#b59a75' }).setOrigin(0.5);
    for (const actor of this.view.snapshot.combat.encounter.combatants) {
      const x = actor.side === 'ally' ? 125 + actor.position * 105 : 770 + actor.position * 125;
      const active = this.view.phase === 'player' && actor.id === this.view.snapshot.combat.turn?.actorId;
      const ring = this.add.graphics();
      ring.fillStyle(actor.id === this.selected ? 0xdcb870 : active ? 0x74b6d7 : 0x100e1a, active || actor.id === this.selected ? 0.65 : 0.8);
      ring.fillEllipse(x, 250, 86, 18);
      const figure = this.add.image(x, 245, actor.side).setOrigin(0.5, 1);
      figure.setFlipX(actor.side === 'enemy');
      if (actor.status !== 'alive') figure.setAlpha(0.35).setTint(0x777777);
      if (actor.status === 'downed') figure.setAngle(75);
      figure.setInteractive({ useHandCursor: true }).on('pointerdown', () => this.chooseTarget(actor.id));
      this.add.text(x, 275, `${actor.id}\n${actor.hp} / ${actor.maxHp} HP`, {
        fontFamily: 'sans-serif', fontSize: '15px', color: active ? '#f7d99a' : '#e3deea', align: 'center',
      }).setOrigin(0.5, 0);
      const health = this.add.graphics();
      health.fillStyle(0x100e1a).fillRect(x - 37, 262, 74, 6);
      health.fillStyle(actor.side === 'ally' ? 0x83b896 : 0xc77976).fillRect(x - 37, 262, 74 * actor.hp / actor.maxHp, 6);
    }
  }
}
