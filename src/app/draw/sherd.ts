import { strokesOf } from './letters';
import { seeded } from './random';

const WIDTH = 600;
const HEIGHT = 440;
const OUTLINE = [
  [46, 74],
  [150, 26],
  [262, 44],
  [372, 20],
  [520, 62],
  [566, 178],
  [540, 262],
  [574, 350],
  [430, 414],
  [300, 396],
  [176, 424],
  [58, 366],
  [22, 226],
];
const SCRATCH = ['#f0a468', '#e58b47', '#d9722b', '#ffc796'];
const noise = (a: number, b: number) => {
  const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return v - Math.floor(v);
};

/** A piece of a broken pot where a name can be scratched, with a finger or by itself. */
export class Sherd {
  private readonly c: CanvasRenderingContext2D | null;
  private last: [number, number] | null = null;
  private writing = 0;

  constructor(private readonly canvas: HTMLCanvasElement) {
    canvas.width = WIDTH;
    canvas.height = HEIGHT;
    this.c = canvas.getContext('2d');
    this.clear();
  }

  clear(): void {
    this.writing++;
    const { c } = this;
    if (!c) return;
    const random = seeded(41);
    c.clearRect(0, 0, WIDTH, HEIGHT);
    for (const [dx, dy, colour] of [
      [5, 13, 'rgba(60,24,6,.42)'],
      [0, 7, '#a54b16'],
      [0, 0, '#1c0f09'],
    ] as const) {
      this.edge(c, dx, dy);
      c.fillStyle = colour;
      c.fill();
    }
    c.save();
    this.edge(c);
    c.clip();
    const sheen = c.createLinearGradient(0, 0, WIDTH, HEIGHT);
    sheen.addColorStop(0, 'rgba(255,214,170,.17)');
    sheen.addColorStop(0.38, 'rgba(255,214,170,0)');
    sheen.addColorStop(1, 'rgba(0,0,0,.3)');
    c.fillStyle = sheen;
    c.fillRect(0, 0, WIDTH, HEIGHT);
    c.strokeStyle = '#d9722b';
    c.lineWidth = 5;
    for (const y of [104, 120]) {
      c.beginPath();
      for (let x = 0; x <= WIDTH; x += 30) c.lineTo(x, y + Math.sin(x / 190) * 10);
      c.stroke();
    }
    for (let i = 0; i < 90; i++) {
      c.fillStyle = `rgba(217,114,43,${random() * 0.3})`;
      c.fillRect(random() * WIDTH, random() * HEIGHT, random() * 3, random() * 3);
    }
    c.restore();
    c.strokeStyle = '#c9672a';
    c.lineWidth = 3;
    this.edge(c);
    c.stroke();
  }

  /** Scratches a name, stroke by stroke. */
  write(name: string, still = false): void {
    this.clear();
    const turn = this.writing;
    const { lines, width } = strokesOf(name, 19, 0.4);
    const k = Math.min(380 / Math.max(1, width), 17);
    const [x0, y0] = [WIDTH / 2 - (width * k) / 2, 250 - 5 * k];
    const pieces = lines.flatMap((line) => line.slice(1).map((to, i) => [line[i], to] as const));
    const next = (i: number) => {
      if (turn !== this.writing || i >= pieces.length) return;
      const [a, b] = pieces[i];
      this.scratch(x0 + a[0] * k, y0 + a[1] * k, x0 + b[0] * k, y0 + b[1] * k);
      if (still) next(i + 1);
      else setTimeout(() => next(i + 1), 45);
    };
    next(0);
  }

  touch(x: number, y: number): void {
    this.writing++;
    this.last = this.inside(x, y);
  }

  drag(x: number, y: number): void {
    if (!this.last) return;
    const to = this.inside(x, y);
    this.scratch(...this.last, ...to);
    this.last = to;
  }

  lift(): void {
    this.last = null;
  }

  private inside(x: number, y: number): [number, number] {
    const box = this.canvas.getBoundingClientRect();
    return [((x - box.left) / box.width) * WIDTH, ((y - box.top) / box.height) * HEIGHT];
  }

  private edge(c: CanvasRenderingContext2D, dx = 0, dy = 0) {
    c.beginPath();
    OUTLINE.forEach(([x, y], i) => {
      const [nx, ny] = OUTLINE[(i + 1) % OUTLINE.length];
      c.lineTo(x + dx, y + dy);
      for (let k = 1; k < 5; k++) {
        c.lineTo(
          x + ((nx - x) * k) / 5 + (noise(i, k) - 0.5) * 13 + dx,
          y + ((ny - y) * k) / 5 + (noise(k, i) - 0.5) * 13 + dy,
        );
      }
    });
    c.closePath();
  }

  private scratch(x0: number, y0: number, x1: number, y1: number) {
    const { c } = this;
    if (!c) return;
    c.save();
    this.edge(c);
    c.clip();
    c.lineCap = 'round';
    const steps = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / 5));
    const shake = () => (Math.random() - 0.5) * 6;
    for (let i = 0; i < steps; i++) {
      const [a, b] = [i / steps, (i + 1) / steps];
      for (const colour of SCRATCH) {
        c.strokeStyle = colour;
        c.lineWidth = 2 + Math.random() * 5;
        c.globalAlpha = 0.55 + Math.random() * 0.45;
        c.beginPath();
        c.moveTo(x0 + (x1 - x0) * a + shake(), y0 + (y1 - y0) * a + shake());
        c.lineTo(x0 + (x1 - x0) * b + shake(), y0 + (y1 - y0) * b + shake());
        c.stroke();
      }
    }
    c.restore();
  }
}
