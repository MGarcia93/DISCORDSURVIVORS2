import { art } from '../ds1/paint';

/** Wave Echo Cave closing stinger: the party's storage room, a dark tunnel and the
 * deep chamber where the three hunched figures move among ancient miners' remains.
 * Static pixel-grid scenery: only authored stage cues move actors or the camera.
 */
export function paintMineTunnels(ctx: CanvasRenderingContext2D,
  { width, height }: { readonly width: number; readonly height: number }): void {
  const { fill, px, solid, disc } = art(ctx, width, height);
  fill(0, 0, 1, 1, '#04060a');

  // Storage room on the left: wooden floor, back wall and shelves.
  px(346, 184, 282, 232, '#0e1118');
  px(350, 188, 274, 224, '#2b2a2a');
  for (let y = 200; y < 410; y += 18) px(352, y, 270, 1, '#221f1f');
  for (let x = 364; x < 620; x += 26) px(x, 190, 1, 220, '#252121');
  px(350, 188, 274, 28, '#1b1e29');
  for (const [x, y, w, h, color] of [
    [366, 336, 34, 32, '#6b4a2c'], [404, 322, 30, 46, '#5a3d25'],
    [444, 340, 40, 28, '#6b4a2c'], [480, 336, 36, 32, '#5a3d25'],
    [540, 338, 44, 30, '#6b4a2c'], [368, 226, 42, 70, '#3d2c1c'],
    [422, 228, 40, 26, '#4a3420'], [474, 226, 38, 46, '#3d2c1c'],
    [524, 228, 40, 24, '#4a3420'], [576, 226, 30, 50, '#3d2c1c'],
  ] as const) {
    solid(x, y, w, h, color, { edge: '#171018' });
    px(x + 3, y + 4, w - 6, 2, '#8a6238');
  }
  // Doorway from the storage room into the tunnel.
  px(624, 252, 28, 82, '#171a23');
  px(624, 252, 3, 82, '#3a3550');
  px(649, 252, 3, 82, '#3a3550');

  // Dark tunnel: winding floor with jagged rock walls and old mine props.
  const tunnel = (x: number, y: number, w: number, h: number): void => {
    px(x, y, w, h, '#151922');
    px(x, y, w, 3, '#0b0d14');
    px(x, y + h - 3, w, 3, '#0b0d14');
  };
  tunnel(650, 280, 120, 46);
  tunnel(760, 266, 120, 48);
  tunnel(870, 280, 110, 46);
  for (let i = 0; i < 28; i++) {
    const x = 658 + i * 12;
    const y = 286 + ((i * 7) % 3) * 10;
    px(x, y, 8, 1, '#1e2430');
    px(x + 3, y + 10, 6, 1, '#10141c');
  }
  for (const x of [688, 812, 928]) {
    solid(x, 288, 8, 38, '#4a3420', { edge: '#170f14' });
    px(x - 3, 284, 14, 4, '#5c4329');
    px(x - 3, 326, 14, 4, '#5c4329');
  }
  px(676, 320, 290, 2, '#38404e');
  for (let x = 684; x < 960; x += 16) px(x, 318, 3, 6, '#2a313d');

  // Deep chamber: rough stone floor with miner remains.
  const floor = { light: '#2c2f3e', mid: '#232635', dark: '#1b1e2b' };
  disc(1150, 322, 166, floor, { edge: '#0a0c13' });
  for (let i = 0; i < 60; i++) {
    const x = 1008 + ((i * 53) % 284);
    const y = 186 + ((i * 37) % 272);
    px(x, y, 6 + (i % 3) * 3, 1, i % 2 === 0 ? '#303346' : '#1d2031');
  }
  // Rock pillars and stalagmites frame the room.
  for (const [x, y, r] of [[1012, 200, 20], [1290, 220, 18], [1018, 438, 16], [1296, 430, 20]] as const) {
    disc(x, y, r, { light: '#2a2d3d', mid: '#1d2030', dark: '#12141f' }, { edge: '#070910' });
  }
  // Miner remains: scattered bones, helmets, a broken cart and picks.
  for (const [x, y] of [[1060, 258], [1104, 388], [1214, 274], [1158, 408], [1246, 344], [1122, 242]] as const) {
    px(x, y, 12, 2, '#cfc7ae');
    px(x + 4, y - 3, 2, 8, '#b8b09a');
    px(x + 9, y + 3, 6, 2, '#a7a08c');
  }
  for (const [x, y] of [[1096, 336], [1198, 366], [1250, 262], [1140, 424]] as const) {
    px(x, y, 12, 8, '#6b6252');
    px(x + 2, y + 2, 8, 3, '#8a806c');
  }
  solid(1172, 340, 48, 22, '#4a3420', { edge: '#171018' });
  px(1180, 344, 32, 3, '#6d4b2c');
  px(1168, 358, 8, 8, '#2a1d16');
  px(1212, 360, 8, 8, '#2a1d16');
  for (const [x, y] of [[1078, 286], [1234, 300]] as const) {
    px(x, y, 16, 2, '#8a7c5f');
    px(x + 14, y - 4, 4, 8, '#5c5444');
  }
}
