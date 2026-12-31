import type { FigureItem, Ink, Item, Move, Pose, Scene } from '@game/scene';
import { node } from './dom';
import { CLIPS, Figure, poseAt, STANDING } from './figure';
import { lettering, strokesOf, toPath } from './letters';

const TOP = -26;
const HEIGHT = 140;
const GROUND = 104;
const INKS: Record<Ink, string> = {
  ink: 'currentColor',
  clay: 'var(--ground)',
  accent: 'var(--accent)',
  light: 'var(--light)',
};

type Step = (seconds: number) => void;

/** Draws a scene inside an empty svg. Returns how to put it at any moment. */
export function drawScene(svg: SVGSVGElement, scene: Scene): Step {
  const width = scene.w ?? 280;
  svg.replaceChildren();
  svg.setAttribute('viewBox', `0 ${TOP} ${width} ${HEIGHT}`);
  const ground = scene.ground === undefined ? GROUND : scene.ground;
  const steps = scene.items
    .map((item) => drawItem(svg, item, ground ?? GROUND))
    .filter((step) => step !== undefined);
  if (ground !== null) {
    node(
      'path',
      {
        d: `M0,${ground + 1.5}H${width}M0,${ground + 6}H${width}`,
        stroke: INKS.ink,
        'stroke-width': 2,
      },
      svg,
    );
  }
  return (seconds) => {
    for (const step of steps) step(seconds);
  };
}

function drawItem(svg: SVGSVGElement, item: Item, ground: number): Step | undefined {
  switch (item.k) {
    case 'figure':
      return drawFigure(svg, item, ground);
    case 'column':
      column(svg, item.x, item.y ?? ground, item.h, item.w ?? 16);
      return undefined;
    case 'temple':
      temple(svg, item.x, item.y ?? ground, item.w, item.h, item.n, item.column ?? 13);
      return undefined;
    case 'tree':
      tree(svg, item.x, item.y ?? ground, item.h);
      return undefined;
    case 'cat':
      return cat(svg, item, ground);
    case 'jar':
      jar(svg, item.x, item.y, item.s ?? 1, item.text);
      return undefined;
    case 'path': {
      const path = node(
        'path',
        {
          d: item.d,
          fill: item.fill ? INKS[item.fill] : 'none',
          stroke: item.stroke ? INKS[item.stroke] : 'none',
          'stroke-width': item.w ?? 2,
          'stroke-linejoin': 'round',
          'stroke-linecap': 'round',
        },
        svg,
      );
      return item.move ? mover(path, item.move) : undefined;
    }
    case 'word': {
      const { paths, width } = lettering([item.text]);
      const k = item.size / 10;
      const group = node(
        'g',
        {
          transform: `translate(${item.x - (width * k) / 2},${item.y}) scale(${k})`,
          fill: 'none',
          stroke: INKS[item.ink ?? 'ink'],
          'stroke-width': item.w ?? 1.6,
          'stroke-linecap': 'round',
          'stroke-linejoin': 'round',
        },
        svg,
      );
      for (const d of paths) node('path', { d }, group);
      return undefined;
    }
    case 'glyph': {
      const text = node(
        'text',
        {
          x: item.move ? 0 : item.x,
          y: item.move ? 0 : item.y,
          'text-anchor': 'middle',
          'font-size': item.size,
          'font-weight': 700,
          fill: INKS[item.ink ?? 'ink'],
        },
        svg,
      );
      text.textContent = item.text;
      return item.move ? mover(text, item.move) : undefined;
    }
  }
}

/** Where something is at a moment of its path, which starts again at the end. */
export function along(
  move: Move[],
  seconds: number,
): Required<{ x: number; y: number; turn: number; opacity: number }> {
  const total = move[move.length - 1][0];
  const now = total > 0 ? seconds % total : 0;
  let i = 0;
  while (i < move.length - 2 && now >= move[i + 1][0]) i++;
  const from = move[i];
  const to = move[Math.min(i + 1, move.length - 1)];
  const k = to[0] === from[0] ? 0 : Math.min(1, Math.max(0, (now - from[0]) / (to[0] - from[0])));
  const mix = (at: 1 | 2 | 3 | 4, otherwise: number) => {
    const a = from[at] ?? otherwise;
    return a + ((to[at] ?? otherwise) - a) * k;
  };
  return { x: mix(1, 0), y: mix(2, 0), turn: mix(3, 0), opacity: mix(4, 1) };
}

function mover(element: SVGElement, move: Move[]): Step {
  return (seconds) => {
    const { x, y, turn, opacity } = along(move, seconds);
    element.setAttribute(
      'transform',
      `translate(${x.toFixed(1)},${y.toFixed(1)}) rotate(${turn.toFixed(1)})`,
    );
    element.setAttribute('opacity', opacity.toFixed(2));
  };
}

function drawFigure(svg: SVGSVGElement, item: FigureItem, ground: number): Step {
  const figure = new Figure(svg, item, ground);
  const phase = item.phase ?? 0;
  const speed = item.speed ?? 1;

  const poseOf = (seconds: number): Pose => {
    if (item.pose) {
      const pose = { ...STANDING, ...item.pose };
      for (const [joint, amount, pace] of item.sway ?? [])
        pose[joint] += amount * Math.sin((seconds + phase) * pace);
      return pose;
    }
    if (Array.isArray(item.clip)) {
      const total = item.clip.reduce((sum, [length]) => sum + length, 0);
      let left = seconds % total;
      for (const [length, name, dir] of item.clip) {
        if (left < length) {
          figure.dir = dir ?? item.dir ?? 1;
          return poseAt(CLIPS[name] ?? CLIPS['stand'], left * speed + phase);
        }
        left -= length;
      }
    }
    return poseAt(
      CLIPS[typeof item.clip === 'string' ? item.clip : 'stand'] ?? CLIPS['stand'],
      seconds * speed + phase,
    );
  };

  return (seconds) => {
    const pose = poseOf(seconds);
    if (item.move) {
      const { x, y, turn, opacity } = along(item.move, seconds);
      figure.x = item.x + x;
      figure.y = (item.y ?? ground) + y;
      figure.opacity = opacity;
      pose.turn += turn;
    }
    figure.pose(pose);
  };
}

function column(svg: Element, x: number, y: number, h: number, w: number) {
  const g = node('g', { transform: `translate(${x},${y})` }, svg);
  node(
    'path',
    {
      d: `M${-w * 0.8},0H${w * 0.8}V-4H${-w * 0.8}ZM${-w * 0.42},-4L${-w * 0.36},${-h + 8}H${w * 0.36}L${w * 0.42},-4ZM${-w * 0.7},${-h + 8}L${-w * 0.8},${-h + 3}V${-h}H${w * 0.8}V${-h + 3}L${w * 0.7},${-h + 8}Z`,
      fill: INKS.ink,
    },
    g,
  );
  node(
    'path',
    {
      d: `M${-w * 0.14},-7V${-h + 10}M${w * 0.14},-7V${-h + 10}`,
      stroke: INKS.clay,
      'stroke-width': 1.3,
    },
    g,
  );
}

function temple(svg: Element, x: number, y: number, w: number, h: number, n: number, d: number) {
  for (let i = 0; i < n; i++) column(svg, x + d + (i * (w - 2 * d)) / Math.max(1, n - 1), y, h, d);
  node(
    'path',
    {
      d: `M${x},${y - h}H${x + w}V${y - h - 7}H${x}ZM${x - 2},${y - h - 8}L${x + w / 2},${y - h - 28}L${x + w + 2},${y - h - 8}Z`,
      fill: INKS.ink,
    },
    svg,
  );
}

function tree(svg: Element, x: number, y: number, h: number) {
  const g = node('g', { transform: `translate(${x},${y})`, stroke: INKS.ink, fill: 'none' }, svg);
  node('path', { d: `M0,0V${-h}`, 'stroke-width': 2.4 }, g);
  for (let i = 0; i < 7; i++) {
    const at = -h * 0.16 - i * h * 0.12;
    const w = 10 * Math.sin(((i + 1.3) / 8.3) * Math.PI);
    node('path', { d: `M0,${at}L${-w},${at - 6}M0,${at}L${w},${at - 6}`, 'stroke-width': 2.2 }, g);
  }
}

function cat(svg: Element, item: Extract<Item, { k: 'cat' }>, ground: number): Step {
  const g = node('g', {}, svg);
  const line = { fill: 'none', stroke: INKS.ink, 'stroke-linecap': 'round' };
  const tail = node('path', { ...line, 'stroke-width': 2.2 }, g);
  node('path', { d: 'M-13,-13C-6,-17 6,-15 11,-14L12,-8C4,-7-6,-7-13,-8Z', fill: INKS.ink }, g);
  node(
    'path',
    { d: 'M9,-12L11,-22L14,-18.6H17L20,-22L20.4,-13C19,-9 13,-9 9,-12Z', fill: INKS.ink },
    g,
  );
  node('circle', { cx: 16.6, cy: -15.4, r: 1.1, fill: INKS.clay }, g);
  const paws = [-11, -8, 7, 10].map((x) => ({
    x,
    path: node('path', { ...line, 'stroke-width': 2 }, g),
  }));
  const scale = item.s ?? 1;
  return (seconds) => {
    const at = item.move ? along(item.move, seconds) : { x: 0, y: 0 };
    g.setAttribute(
      'transform',
      `translate(${(item.x + at.x).toFixed(1)},${(item.y ?? ground) + at.y}) scale(${scale * (item.dir ?? 1)},${scale})`,
    );
    tail.setAttribute('d', `M-12,-11C-20,-13 -20,-22 ${-15 + Math.sin(seconds * 5) * 3},-28`);
    paws.forEach(({ x, path }, i) => {
      const swing = item.walks ? Math.sin(seconds * 13 + i * 1.9) * 4 : 0;
      path.setAttribute('d', `M${x},-9L${(x + swing).toFixed(1)},0`);
    });
  };
}

function jar(svg: Element, x: number, y: number, s: number, text?: string) {
  const g = node('g', { transform: `translate(${x},${y}) scale(${s})` }, svg);
  node(
    'path',
    {
      d: 'M-9,-50H9L7,-42C20,-36 23,-20 9,-4L10,0H-10L-9,-4C-23,-20-20,-36-7,-42Z',
      fill: INKS.ink,
    },
    g,
  );
  node(
    'path',
    {
      d: 'M-8,-47C-19,-49-21,-38-14,-34M8,-47C19,-49 21,-38 14,-34',
      fill: 'none',
      stroke: INKS.ink,
      'stroke-width': 3,
    },
    g,
  );
  node('path', { d: 'M-16.5,-28H16.5M-15,-13H15', stroke: INKS.clay, 'stroke-width': 1.3 }, g);
  if (!text) return;
  const { lines, width } = strokesOf(text, 3);
  const k = 0.92;
  const written = node(
    'g',
    {
      transform: `translate(${(-width * k) / 2},-25.3) scale(${k})`,
      fill: 'none',
      stroke: INKS.clay,
      'stroke-width': 1.7,
      'stroke-linecap': 'round',
    },
    g,
  );
  for (const stroke of lines) node('path', { d: toPath(stroke) }, written);
}
