import { art } from './ds1/paint';
import { prologueDrawers } from './cast';
import { drawBody, drawSheetBody } from './ds2Bodies';
import type { BodyId } from './ds2Bodies';
import type { StageFrame, StageMap } from './stage';
import creatorDesk from './ds1/creator-desk';
import { paintIntermediateServer } from './maps/intermediateServer';
import { paintMineTunnels } from './maps/mineTunnels';
import { paintSpiderChamber } from './maps/spiderChamber';

const VIEW = { width: 1440, height: 748 };
/** Add a painter here for another authored location; playback is independent of it. */
export const stageMapPainters: Readonly<Record<string, (ctx: CanvasRenderingContext2D, size: { width: number; height: number }) => void>> = {
  void(ctx, size) { ctx.fillStyle = '#000000'; ctx.fillRect(0, 0, size.width, size.height); },
  'creator-desk': creatorDesk.draw,
  'intermediate-server': paintIntermediateServer,
  'mine-tunnels': paintMineTunnels,
  'spider-chamber': paintSpiderChamber,
};

/** Named props painted on DS1's snapped pixel grid; no generated character art. */
function paintProp(ctx: CanvasRenderingContext2D, kind: string, state: string, x: number, y: number, time: number): void {
  if (state === 'closed') return;
  ctx.save();
  ctx.translate(x, y);
  const { px, solid } = art(ctx, VIEW.width, VIEW.height);
  if (kind === 'portal' || kind === 'circle') {
    const color = kind === 'portal' ? '#9f77ee' : '#d8c47c';
    // Stepped elliptical rings, matching the first game's floor portal.
    for (let row = -14; row <= 14; row++) {
      const edge = Math.round(48 * Math.sqrt(Math.max(0, 1 - (row / 14) ** 2)));
      px(-edge / 2, row / 2, edge, 1, '#281340');
      px(-edge / 2, row / 2, 2, 1, color);
      px(edge / 2 - 2, row / 2, 2, 1, color);
    }
  } else if (kind === 'interface') {
    solid(-85, -110, 170, 110, '#161126');
    px(-80, -104, 160, 12, '#4f396b');
    px(-77, -85, 32, 65, '#30223f');
    for (let i = 0; i < 5; i++) px(-35, -80 + i * 12, 100 - i * 8, 2, '#9b91bc');
    px(-78, -9, 154, 3, state === 'agent' ? '#b9d884' : '#d6b268');
    ctx.fillStyle = '#f4e9dc';
    ctx.font = '14px monospace';
    ctx.fillText(state === 'agent' ? 'discord-survivors/SKILL.md' : state === 'solago' ? 'SOLAGO / GOBLIN' : 'WARRIOR / FIRBOLG', -148, -188);
  } else if (kind === 'dice') {
    if (state === 'rolling') ctx.rotate(Math.floor(time * 8) * Math.PI / 4);
    solid(-12, -12, 24, 24, '#53387a');
    ctx.fillStyle = '#f1dfaa'; ctx.font = '18px monospace'; ctx.fillText('20', -11, 7);
  }
  ctx.restore();
}

/** Attached to the supplied sprite's hand height, not a fixed point on the map.
 * The device changes sides with its owner; terminal text stays readable.
 */
function paintHandTerminal(ctx: CanvasRenderingContext2D, state: string,
  actor: StageFrame['actors'][string]): void {
  const facing = actor.facing < 0 ? -1 : 1;
  // His free hand is opposite the staff. Keep the screen beside it, not over his face.
  const x = Math.round(actor.x - 78 * facing);
  const y = Math.round(actor.y - 54);
  paintTerminal(ctx, state, x, y, facing);
}

function paintTerminal(ctx: CanvasRenderingContext2D, state: string, x: number, y: number, grip?: number): void {
  if (state === 'closed') return;
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = '#070b13'; ctx.fillRect(-60, -36, 120, 74);
  ctx.fillStyle = '#52627b'; ctx.fillRect(-58, -34, 116, 70);
  ctx.fillStyle = '#162132'; ctx.fillRect(-55, -31, 110, 61);
  ctx.fillStyle = '#080f16'; ctx.fillRect(-52, -28, 104, 52);
  ctx.fillStyle = '#98d6bb'; ctx.font = '9px monospace';
  const lines = state === 'solago'
    ? ['$ new Solago', 'Goblin / Paladin', 'Oath: Devotion']
    : state === 'warrior'
      ? ['$ new Warrior', 'Firbolg / Druid', 'Spores + healing']
      : ['$ skill.enable', 'discord-survivors', '> context loaded'];
  lines.forEach((line, index) => ctx.fillText(line, -47, -14 + index * 14));
  ctx.fillStyle = '#7e9bb6';
  for (let key = 0; key < 12; key++) ctx.fillRect(-45 + key * 8, 29, 5, 2);
  if (grip) ctx.fillRect(grip > 0 ? 56 : -64, 20, 8, 5);
  ctx.fillStyle = '#b9e89a'; ctx.fillRect(47, -32, 4, 2);
  ctx.restore();
}

/** Same Canvas/pixel painter and sprite sheets as the game, with a world camera.
 * The stage is letterboxed, never stretched; there is no automatic camera motion.
 */
export function paintStage(canvas: HTMLCanvasElement, map: StageMap, frame: StageFrame, time: number): void {
  const ratio = Math.min(2, globalThis.devicePixelRatio || 1);
  const width = Math.max(1, canvas.clientWidth);
  const height = Math.max(1, canvas.clientHeight);
  if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) {
    canvas.width = Math.round(width * ratio); canvas.height = Math.round(height * ratio);
  }
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.fillStyle = '#000000'; ctx.fillRect(0, 0, width, height);
  const scale = Math.min(width / VIEW.width, height / VIEW.height);
  ctx.save();
  ctx.translate(width / 2, height / 2);
  ctx.scale(scale * frame.camera.zoom, scale * frame.camera.zoom);
  ctx.translate(-frame.camera.x, -frame.camera.y);
  ctx.imageSmoothingEnabled = false;
  const paintMap = stageMapPainters[map.background];
  if (!paintMap) throw new Error(`Unknown cinematic map painter: ${map.background}`);
  paintMap(ctx, { width: map.size[0], height: map.size[1] });
  for (const prop of Object.values(frame.props)) {
    if (prop.owner || prop.kind === 'terminal') continue;
    const point = map.points[prop.at];
    if (point) paintProp(ctx, prop.kind, prop.state, point[0], point[1], time);
  }
  for (const [actorId, actor] of Object.entries(frame.actors).sort(([, a], [, b]) => a.y - b.y)) {
    if (actor.variant === 'hidden') continue;
    if (actor.variant === 'original') {
      prologueDrawers.get(actor.character)?.(ctx, actor.x, actor.y, {
        scale: 2, facing: actor.facing, moving: actor.animation === 'walk', time,
      });
    } else {
      const bodyOptions = { scale: 0.7, facing: actor.facing < 0 ? -1 : 1,
        moving: actor.animation === 'walk', time } as const;
      // Enemy datasheets (`enemies/ghoul`) reuse the battle sprites on the same stage grid.
      if (actor.character.includes('/')) {
        drawSheetBody(ctx, actor.character, actor.x, actor.y, bodyOptions);
      } else {
        drawBody(ctx, actor.character as BodyId, actor.x, actor.y, bodyOptions);
      }
    }
    for (const prop of Object.values(frame.props)) {
      if (prop.kind === 'hand-terminal' && prop.owner === actorId) {
        paintHandTerminal(ctx, prop.state, actor);
      }
    }
  }
  // Fixed terminals are foreground scenery: never hidden behind an actor.
  for (const prop of Object.values(frame.props)) {
    if (prop.kind !== 'terminal') continue;
    const point = map.points[prop.at];
    if (point) paintTerminal(ctx, prop.state, point[0], point[1]);
  }
  if (frame.flash) {
    ctx.fillStyle = '#f8e7a2';
    ctx.fillRect(frame.flash.x - 20, frame.flash.y - 2, 40, 4);
    ctx.fillRect(frame.flash.x - 2, frame.flash.y - 20, 4, 40);
  }
  ctx.restore();
  if (frame.fade > 0) {
    ctx.fillStyle = `rgba(0,0,0,${frame.fade})`; ctx.fillRect(0, 0, width, height);
  }
}
