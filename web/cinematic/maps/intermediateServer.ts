import { art } from '../ds1/paint';

/** A suspended transfer platform inside the server, before the campaign world.
 * Static pixel-grid scenery: only authored stage cues move the camera or props.
 */
export function paintIntermediateServer(ctx: CanvasRenderingContext2D,
  { width, height }: { readonly width: number; readonly height: number }): void {
  const { fill, px, solid } = art(ctx, width, height);
  fill(0, 0, 1, 1, '#03050b');

  // Disconnected server fragments recede into the void around the transfer deck.
  for (let i = 0; i < 18; i++) {
    const x = 42 + (i * 137) % 870;
    const y = 24 + (i * 59) % 390;
    const w = 12 + (i % 4) * 8;
    px(x, y, w, 2, '#0c1425');
    px(x, y + 4, 2, 8, '#101d32');
    px(x + w - 2, y, 2, 4, '#233044');
  }

  // Stepped platform: enough floor for the authored routes, but no landscape.
  const plate = (color: string, inset: number, offsetY: number): void => {
    px(135 + inset, 155 + offsetY, 680 - inset * 2, 255, color);
    px(160 + inset, 135 + offsetY, 630 - inset * 2, 20, color);
    px(165 + inset, 410 + offsetY, 620 - inset * 2, 20, color);
  };
  plate('#03040a', 0, 14);
  plate('#243047', 0, 0);
  plate('#101725', 3, 0);
  // Panel seams stay below the actors instead of becoming a bright checkerboard.
  for (let y = 159; y < 405; y += 30) {
    px(140, y, 670, 1, '#1a2535');
    for (let x = 155 + (y % 2) * 15; x < 800; x += 60) {
      px(x, y + 2, 1, 27, '#141e2d');
      px(x + 2, y + 3, 2, 1, '#29364a');
    }
  }
  // Cool edge strips distinguish this system layer from the warm fantasy UI.
  px(166, 137, 100, 2, '#426b8a');
  px(530, 137, 174, 2, '#345276');
  px(139, 194, 2, 90, '#375873');
  px(808, 228, 2, 120, '#375873');
  px(210, 427, 118, 2, '#426b8a');
  px(570, 427, 142, 2, '#345276');

  // Transfer traces connect portal, creation console and the summoning sockets.
  const trace = (x: number, y: number, length: number, bend: number): void => {
    px(x, y, length, 1, '#365572');
    px(x + length - 1, y, 1, bend, '#365572');
    px(x + length - 5, y + bend, 9, 3, '#6a79a7');
    px(x, y - 1, 3, 3, '#7ba9b6');
  };
  trace(180, 250, 66, 70);
  trace(350, 366, 124, 14);
  trace(510, 366, 135, 22);
  trace(650, 294, 86, 54);

  // Floating racks and a connection monitor frame the scene, not its characters.
  for (const x of [185, 760]) {
    solid(x, 54, 40, 70, '#0b1220');
    for (let row = 0; row < 5; row++) {
      px(x + 5, 61 + row * 11, 30, 7, '#192537');
      px(x + 8, 64 + row * 11, 3, 2, row % 2 ? '#678b9f' : '#8b76b1');
      px(x + 17, 64 + row * 11, 15, 1, '#34455d');
    }
  }
  solid(325, 49, 255, 48, '#0d1524');
  px(330, 54, 245, 3, '#3e5476');
  px(337, 70, 98, 2, '#66849d');
  px(337, 78, 130, 1, '#354e6a');
  px(495, 66, 65, 16, '#172c3b');
  for (let i = 0; i < 8; i++) px(500 + i * 7, 70, 4, 8, '#4e7784');

  // Recessed, unlit bases remain when the scripted portals/circles are closed.
  for (const [x, y, w] of [[180, 245, 42], [360, 360, 34], [510, 360, 34]]) {
    if (x === undefined || y === undefined || w === undefined) continue;
    px(x - w, y - 8, w * 2, 16, '#090e18');
    px(x - w + 4, y - 10, w * 2 - 8, 1, '#3c3657');
    px(x - w + 4, y + 9, w * 2 - 8, 1, '#3c3657');
  }
}
