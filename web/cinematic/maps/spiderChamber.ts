import { art } from '../ds1/paint';

/** Wave Echo Cave closing stinger: the Spell Forge, the tunnel and the ancient ceremonial
 * hall with cobwebbed columns and a table covered in maps and notes. Static pixel-grid
 * scenery: only authored stage cues move actors or the camera.
 */
export function paintSpiderChamber(ctx: CanvasRenderingContext2D,
  { width, height }: { readonly width: number; readonly height: number }): void {
  const { fill, px, solid, disc } = art(ctx, width, height);
  fill(0, 0, 1, 1, '#04050a');

  // Spell Forge on the left: warm stone, embers and the anvil silhouette.
  px(26, 148, 214, 238, '#120d10');
  px(30, 152, 206, 230, '#3a2118');
  for (let y = 164; y < 378; y += 20) px(32, y, 202, 1, '#2c1811');
  for (let x = 44; x < 230; x += 26) px(x, 154, 1, 226, '#301a12');
  disc(88, 262, 44, { light: '#ffb45e', mid: '#d5712c', dark: '#7a3416' }, { edge: '#3a1a0e' });
  disc(88, 262, 22, { light: '#fff0c0', mid: '#f2a24a', dark: '#b55520' }, { edge: '#7a3416' });
  for (let i = 0; i < 16; i++) {
    const x = 50 + ((i * 37) % 190);
    const y = 176 + ((i * 53) % 196);
    px(x, y, 3, 2, i % 3 === 0 ? '#d5712c' : '#8a3d1c');
  }
  solid(142, 288, 48, 20, '#2b2c34', { edge: '#0e0f15' });
  px(154, 304, 24, 14, '#1d1e25');
  px(146, 284, 40, 4, '#4a4c57');
  // Forge hall exit into the tunnel.
  px(232, 252, 32, 74, '#161a22');
  px(232, 252, 3, 74, '#3a3550');
  px(261, 252, 3, 74, '#3a3550');

  // Tunnel linking the forge to the ceremonial hall.
  const tunnel = (x: number, y: number, w: number, h: number): void => {
    px(x, y, w, h, '#161b25');
    px(x, y, w, 3, '#0b0e15');
    px(x, y + h - 3, w, 3, '#0b0e15');
  };
  tunnel(262, 274, 150, 50);
  tunnel(410, 262, 150, 52);
  tunnel(558, 276, 150, 48);
  tunnel(706, 264, 120, 48);
  for (let i = 0; i < 34; i++) {
    const x = 270 + i * 16;
    const y = 280 + ((i * 5) % 3) * 10;
    px(x, y, 8, 1, '#212836');
    px(x + 2, y + 11, 6, 1, '#10141c');
  }

  // Ceremonial hall: tiled stone floor walled by dark rock and void.
  px(816, 106, 558, 334, '#0b0d14');
  px(822, 112, 546, 322, '#232b33');
  for (let y = 128; y < 430; y += 26) px(822, y, 546, 1, '#1b2229');
  for (let x = 848; x < 1364; x += 30) px(x, 112, 1, 322, '#1b2229');
  for (let i = 0; i < 58; i++) {
    const x = 834 + ((i * 61) % 522);
    const y = 128 + ((i * 43) % 296);
    px(x, y, 4, 2, '#28313a');
  }

  // Cobwebbed columns framing the hall.
  const columnTones = { light: '#4b5661', mid: '#38414b', dark: '#232a32' };
  const columns = [[868, 180], [868, 372], [1000, 146], [1000, 398], [1262, 162], [1262, 384], [1346, 270]] as const;
  for (const [x, y] of columns) {
    disc(x, y, 20, columnTones, { edge: '#07090e' });
    px(x - 24, y - 22, 48, 6, '#1a2027');
    px(x - 24, y + 16, 48, 6, '#1a2027');
    px(x - 14, y - 16, 4, 32, '#56616d');
  }
  // Cobwebs strung between columns and the ceiling.
  const web = (x1: number, y1: number, x2: number, y2: number): void => {
    const steps = Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1), 1);
    for (let i = 0; i <= steps; i += 4) {
      const t = i / steps;
      const x = Math.round(x1 + (x2 - x1) * t);
      const y = Math.round(y1 + (y2 - y1) * t);
      px(x, y, 4, 1, '#8e9ba6');
    }
  };
  web(868, 162, 1000, 128); web(1000, 128, 1262, 144);
  web(888, 200, 976, 164); web(1022, 168, 1238, 180);
  web(1262, 144, 1334, 208); web(868, 390, 1000, 416); web(1262, 402, 1350, 360);
  web(1100, 116, 1180, 150); web(1070, 102, 1120, 196);

  // Table covered with maps and notes where the drow leans over.
  solid(1072, 296, 96, 26, '#4a3420', { edge: '#171018' });
  px(1078, 300, 84, 4, '#6d4b2c');
  px(1082, 308, 24, 10, '#d9cfae');
  px(1110, 306, 28, 12, '#cbbf9c');
  px(1140, 310, 20, 8, '#e3d8b8');
  px(1086, 310, 12, 1, '#7a6a4a');
  px(1116, 311, 16, 1, '#7a6a4a');
  px(1080, 322, 6, 16, '#33241a');
  px(1154, 322, 6, 16, '#33241a');
  // A few loose papers around the hall.
  for (const [x, y] of [[1010, 252], [1190, 348], [1076, 380], [1280, 236], [940, 308]] as const) {
    px(x, y, 12, 8, '#bdb292');
    px(x + 2, y + 2, 8, 1, '#7a6a4a');
  }
}
