import { BANDS, type Band, type BandName } from './bands';
import { lettering } from './letters';
import { cover, type Loaded } from './vase';

const WIDTH = 1440;
const EDGE = 60;
const GAP = 10;
const GLAZE = '#190d08';
const CLAY = '#d9722b';

/** How many pictures go in each row. The last one shares out what is left. */
export function rowsOf(count: number): number[] {
  const across = count <= 4 ? 2 : count <= 20 ? 3 : count <= 48 ? 4 : 5;
  const rows = Array.from({ length: Math.floor(count / across) }, () => across);
  const left = count % across;
  if (left === 0) return rows;
  // One picture alone in the last row would be enormous.
  if (left === 1 && rows.length > 0) return [...rows.slice(0, -1), across - 1, 2];
  return [...rows, left];
}

/** Every picture of the trip in one image, between the bands of a pot. */
export function collage(title: string, pictures: Loaded[]): Promise<Blob | null> {
  const rows = rowsOf(pictures.length);
  const inside = WIDTH - 2 * EDGE;
  const tall = Math.round((inside / Math.max(2, ...rows)) * 0.86);
  const head = 330;
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = head + rows.length * tall + GAP + 150;
  const g = canvas.getContext('2d');
  if (!g) return Promise.resolve(null);
  g.fillStyle = CLAY;
  g.fillRect(0, 0, canvas.width, canvas.height);

  write(g, title, 70, 120);
  band(g, 'meander', head - 88, 52);

  g.fillStyle = GLAZE;
  g.fillRect(EDGE - GAP, head - GAP, inside + 2 * GAP, rows.length * tall + 2 * GAP);
  let at = 0;
  rows.forEach((across, row) => {
    const wide = (inside + GAP) / across;
    for (let i = 0; i < across; i++) {
      cover(g, pictures[at++], EDGE + i * wide, head + row * tall, wide - GAP, tall - GAP);
    }
  });
  band(g, 'rays', canvas.height - 92, 92);
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.9));
}

function write(g: CanvasRenderingContext2D, text: string, y: number, size: number) {
  const { paths, width } = lettering([text]);
  const k = Math.min(size / 10, (WIDTH - 2 * EDGE) / width);
  g.save();
  g.translate(WIDTH / 2 - ((width - 2.8) * k) / 2, y);
  g.scale(k, k);
  g.strokeStyle = GLAZE;
  g.lineWidth = 1.5;
  g.lineCap = g.lineJoin = 'round';
  for (const path of paths) g.stroke(new Path2D(path));
  g.restore();
}

function band(g: CanvasRenderingContext2D, name: BandName, y: number, height: number) {
  const tile: Band = BANDS[name];
  const times = Math.round(WIDTH / ((tile.width * height) / tile.height));
  g.fillStyle = g.strokeStyle = GLAZE;
  for (let i = 0; i < times; i++) {
    g.save();
    g.translate((i * WIDTH) / times, y);
    g.scale(WIDTH / times / tile.width, height / tile.height);
    for (const { d, w } of tile.strokes) {
      g.lineWidth = w;
      g.stroke(new Path2D(d));
    }
    for (const d of tile.fills) g.fill(new Path2D(d));
    g.restore();
  }
}
