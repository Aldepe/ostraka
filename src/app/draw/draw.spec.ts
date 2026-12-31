import type { Scene } from '@game/scene';
import { rowsOf } from './collage';
import { CLIPS, poseAt, STANDING } from './figure';
import { lettering, strokesOf, wrap } from './letters';
import { along, drawScene } from './scene';

const svg = () => document.createElementNS('http://www.w3.org/2000/svg', 'svg');

describe('the lettering', () => {
  it('trembles always in the same way', () => {
    expect(strokesOf('ÁNFORA', 3)).toEqual(strokesOf('ÁNFORA', 3));
  });
  it('writes the accents and the ñ of Spanish', () => {
    expect(strokesOf('É').lines).toHaveLength(strokesOf('E').lines.length + 1);
    expect(strokesOf('Ñ').lines).toHaveLength(strokesOf('N').lines.length + 1);
  });
  it('centres the shortest line', () => {
    const { paths, width } = lettering(['MMMM', 'I']);
    const x = Number(/^M([\d.-]+)/.exec(paths[paths.length - 1])?.[1]);
    expect(x).toBeGreaterThan(width / 3);
  });
  it('writes the hours', () => {
    expect(strokesOf(':').lines).toHaveLength(2);
  });
  it('leaves a gap for what it does not know', () => {
    expect(strokesOf('€').lines).toEqual([]);
  });
});

describe('the figures', () => {
  it('start and end a clip in the same place', () => {
    for (const [name, frames] of Object.entries(CLIPS)) {
      const total = frames.reduce((sum, [seconds]) => sum + seconds, 0);
      const [start, end] = [poseAt(frames, 0), poseAt(frames, total)];
      for (const joint of Object.keys(STANDING) as (keyof typeof STANDING)[]) {
        expect(end[joint], `${name} ${joint}`).toBeCloseTo(start[joint], 3);
      }
    }
  });
});

describe('a scene made of data', () => {
  const scene: Scene = {
    items: [
      { k: 'temple', x: 10, w: 100, h: 60, n: 4 },
      { k: 'figure', x: 150, clip: 'walk', wear: ['coat'], right: 'suitcase' },
      { k: 'cat', x: 220, walks: true },
      { k: 'jar', x: 250, y: 104, text: '12' },
    ],
  };
  it('draws every piece and the ground', () => {
    const into = svg();
    drawScene(into, scene);
    expect(into.getAttribute('viewBox')).toBe('0 -26 280 140');
    expect(into.children.length).toBeGreaterThan(7);
  });
  it('moves with the time', () => {
    const into = svg();
    const step = drawScene(into, scene);
    step(0);
    const before = into.innerHTML;
    step(0.3);
    expect(into.innerHTML).not.toBe(before);
  });
  it('replaces what was drawn before', () => {
    const into = svg();
    drawScene(into, scene);
    drawScene(into, { ground: null, items: [{ k: 'path', d: 'M0,0H9', stroke: 'ink' }] });
    expect(into.children).toHaveLength(1);
  });
  it('does not break with a clip or a prop that does not exist', () => {
    const step = drawScene(svg(), { items: [{ k: 'figure', x: 1, clip: 'fly', right: 'sword' }] });
    expect(() => step(1)).not.toThrow();
  });
});

describe('a path', () => {
  it('passes by its points and starts again', () => {
    const move: Parameters<typeof along>[0] = [
      [0, 0],
      [2, 10, 4],
      [4, 10, 4, 90, 0],
    ];
    expect(along(move, 1)).toEqual({ x: 5, y: 2, turn: 0, opacity: 1 });
    expect(along(move, 3)).toEqual({ x: 10, y: 4, turn: 45, opacity: 0.5 });
    expect(along(move, 5)).toEqual(along(move, 1));
  });
});

describe('the collage', () => {
  it('places every picture, however many there are', () => {
    for (let count = 1; count < 80; count++) {
      const rows = rowsOf(count);
      expect(rows.reduce((sum, across) => sum + across, 0)).toBe(count);
      expect(Math.max(...rows)).toBeLessThanOrEqual(5);
    }
  });
  it('does not leave one alone in the last row', () => {
    expect(rowsOf(7)).toEqual([3, 2, 2]);
  });
});

describe('a long text', () => {
  it('is cut by its words', () => {
    expect(wrap('one two three four', 8)).toEqual(['one two', 'three', 'four']);
  });
});
