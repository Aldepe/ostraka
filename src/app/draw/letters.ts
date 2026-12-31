import { seeded } from './random';

type Point = [x: number, y: number];

/**
 * An alphabet of straight strokes, like the ones scratched or painted on archaic Greek pottery, but
 * always with letters that can be read today. Each letter is its width and its strokes, on a grid
 * of ten units from the top to the base line.
 */
const LETTERS: Record<string, [width: number, ...strokes: Point[][]]> = {
  A: [
    6,
    [
      [0, 10],
      [3, 0],
      [6, 10],
    ],
    [
      [1.3, 6.1],
      [5.1, 7.4],
    ],
  ],
  B: [
    4.8,
    [
      [0, 0],
      [0, 10],
    ],
    [
      [0, 0],
      [4, 2.3],
      [0, 4.8],
      [4.8, 7.3],
      [0, 10],
    ],
  ],
  C: [
    5,
    [
      [5, 0.7],
      [1.5, 1.6],
      [0.1, 5],
      [1.5, 8.4],
      [5, 9.3],
    ],
  ],
  D: [
    5,
    [
      [0, 0],
      [0, 10],
    ],
    [
      [0, 0],
      [5, 5],
      [0, 10],
    ],
  ],
  E: [
    4.3,
    [
      [0, 0],
      [0, 10],
    ],
    [
      [0, 0.2],
      [4.3, 1.5],
    ],
    [
      [0, 4.6],
      [3.7, 5.7],
    ],
    [
      [0, 9],
      [4.3, 10.2],
    ],
  ],
  F: [
    4.3,
    [
      [0, 0],
      [0, 10],
    ],
    [
      [0, 0.2],
      [4.3, 1.5],
    ],
    [
      [0, 4.6],
      [3.7, 5.7],
    ],
  ],
  G: [
    5.2,
    [
      [5, 0.7],
      [1.5, 1.6],
      [0.1, 5],
      [1.5, 8.6],
      [5, 9.2],
      [5, 5.6],
      [3, 5.6],
    ],
  ],
  H: [
    5,
    [
      [0, 0],
      [0, 10],
    ],
    [
      [5, 0],
      [5, 10],
    ],
    [
      [0, 5.3],
      [5, 4.7],
    ],
  ],
  I: [
    0.4,
    [
      [0.2, 0],
      [0.2, 10],
    ],
  ],
  J: [
    3.2,
    [
      [3.2, 0],
      [3.2, 8],
      [1.7, 10],
      [0, 8.6],
    ],
  ],
  K: [
    4.7,
    [
      [0, 0],
      [0, 10],
    ],
    [
      [4.5, 0.3],
      [0.2, 5.2],
      [4.7, 10],
    ],
  ],
  L: [
    4.2,
    [
      [0, 0],
      [0, 9.4],
      [4.2, 10.2],
    ],
  ],
  M: [
    7,
    [
      [0, 10],
      [0.7, 0],
      [3.5, 6],
      [6.2, 0.2],
      [7, 10],
    ],
  ],
  N: [
    5.4,
    [
      [0, 10],
      [0.4, 0],
      [5, 9.2],
      [5.4, -0.2],
    ],
  ],
  O: [
    6,
    [
      [3, 1.9],
      [5.4, 3],
      [6, 5.3],
      [5.1, 7.8],
      [3, 8.8],
      [0.8, 7.7],
      [0, 5.2],
      [0.8, 2.9],
      [3, 1.9],
    ],
  ],
  P: [
    4.4,
    [
      [0, 10],
      [0, 0],
      [4.4, 2.5],
      [0, 5.3],
    ],
  ],
  Q: [
    5.8,
    [
      [2.9, 0.4],
      [5.2, 1.5],
      [5.8, 3.6],
      [4.9, 5.8],
      [2.9, 6.6],
      [0.9, 5.8],
      [0, 3.6],
      [0.7, 1.5],
      [2.9, 0.4],
    ],
    [
      [2.9, 6.6],
      [2.9, 10.6],
    ],
  ],
  R: [
    4.7,
    [
      [0, 10],
      [0, 0],
      [4.4, 2.5],
      [0, 5.2],
      [4.7, 10],
    ],
  ],
  S: [
    4.4,
    [
      [4.4, 0.4],
      [0.3, 2.8],
      [4.2, 6.1],
      [0.1, 9.8],
    ],
  ],
  T: [
    5.2,
    [
      [2.6, 0.2],
      [2.6, 10],
    ],
    [
      [0, 0],
      [5.2, 0.5],
    ],
  ],
  U: [
    5.2,
    [
      [0, 0],
      [0.5, 7.4],
      [2.6, 10],
      [4.7, 7.4],
      [5.2, 0],
    ],
  ],
  V: [
    5.2,
    [
      [0, 0],
      [2.6, 10],
      [5.2, 0],
    ],
  ],
  W: [
    7,
    [
      [0, 0],
      [1.7, 10],
      [3.5, 3.4],
      [5.3, 10],
      [7, 0],
    ],
  ],
  X: [
    5,
    [
      [0, 0],
      [5, 10],
    ],
    [
      [5, 0],
      [0, 10],
    ],
  ],
  Y: [
    5,
    [
      [0, 0],
      [2.5, 4.8],
      [5, 0],
    ],
    [
      [2.5, 4.8],
      [2.5, 10],
    ],
  ],
  Z: [
    4.8,
    [
      [0, 0.5],
      [4.8, 0],
      [0, 10],
      [4.8, 9.7],
    ],
  ],
  0: [
    5,
    [
      [2.5, 0],
      [4.2, 1],
      [5, 3.4],
      [4.9, 6.9],
      [4, 9.2],
      [2.4, 10],
      [0.8, 9],
      [0, 6.6],
      [0.1, 3.2],
      [0.9, 0.9],
      [2.5, 0],
    ],
  ],
  1: [
    1.8,
    [
      [0, 2.2],
      [1.7, 0],
      [1.7, 10],
    ],
  ],
  2: [
    4.5,
    [
      [0, 2.2],
      [2.2, 0],
      [4.2, 2.4],
      [0, 10],
      [4.5, 9.7],
    ],
  ],
  3: [
    4.4,
    [
      [0, 0.4],
      [4.2, 0.1],
      [1.6, 4.1],
      [4.4, 7.1],
      [2.2, 10],
      [0, 8.8],
    ],
  ],
  4: [
    4.8,
    [
      [3.4, 10],
      [3.4, 0],
      [0, 6.7],
      [4.8, 6.9],
    ],
  ],
  5: [
    4.4,
    [
      [4.2, 0],
      [0.4, 0.3],
      [0.2, 4.5],
      [3.2, 4.2],
      [4.4, 7.1],
      [2.4, 10],
      [0, 9],
    ],
  ],
  6: [
    4.4,
    [
      [3.6, 0],
      [0.3, 5.8],
      [1.1, 9.4],
      [3.4, 9.8],
      [4.4, 7.2],
      [2.6, 5],
      [0.4, 6.6],
    ],
  ],
  7: [
    4.6,
    [
      [0, 0.3],
      [4.6, 0],
      [1.4, 10],
    ],
  ],
  8: [
    4.4,
    [
      [2.2, 0],
      [4, 2.4],
      [0.2, 7.4],
      [2.2, 10],
      [4.4, 7.4],
      [0.4, 2.4],
      [2.2, 0],
    ],
  ],
  9: [
    4.4,
    [
      [0.8, 10],
      [4.1, 4.2],
      [3.3, 0.6],
      [1, 0.2],
      [0, 2.8],
      [1.8, 5],
      [4, 3.4],
    ],
  ],
  '.': [
    0.6,
    [
      [0.1, 9.4],
      [0.5, 10],
    ],
  ],
  ',': [
    0.8,
    [
      [0.7, 9],
      [0, 11.4],
    ],
  ],
  ':': [
    0.6,
    [
      [0.1, 3],
      [0.5, 3.8],
    ],
    [
      [0.1, 8.2],
      [0.5, 9],
    ],
  ],
  '?': [
    4,
    [
      [0, 1.8],
      [2, 0],
      [4, 2.2],
      [1.8, 4.6],
      [1.8, 6.8],
    ],
    [
      [1.7, 9.2],
      [2, 10],
    ],
  ],
  '¿': [
    4,
    [
      [4, 8.2],
      [2, 10],
      [0, 7.8],
      [2.2, 5.4],
      [2.2, 3.2],
    ],
    [
      [2, 0.1],
      [2.3, 0.9],
    ],
  ],
  '!': [
    0.6,
    [
      [0.3, 0],
      [0.3, 6.8],
    ],
    [
      [0.2, 9.2],
      [0.4, 10],
    ],
  ],
  '+': [
    4,
    [
      [2, 2.8],
      [2, 7.4],
    ],
    [
      [0, 5.2],
      [4, 5],
    ],
  ],
  '%': [
    5,
    [
      [4.6, 0],
      [0.4, 10],
    ],
    [
      [0.8, 1.2],
      [1.7, 2.6],
    ],
    [
      [3.4, 7.6],
      [4.4, 9],
    ],
  ],
  '-': [
    3,
    [
      [0, 5.2],
      [3, 5],
    ],
  ],
  ' ': [2.6],
};
const ACCENTS: Record<string, string> = { Á: 'A', É: 'E', Í: 'I', Ó: 'O', Ú: 'U' };
const GAP = 2.1;

export interface Strokes {
  lines: Point[][];
  width: number;
}

/** The strokes of a text. The ones it does not know are left as a gap. */
export function strokesOf(text: string, seed = 7, shake = 0.16): Strokes {
  const random = seeded(seed + text.length * 31);
  const tremble = () => (random() - 0.5) * 2 * shake;
  const lines: Point[][] = [];
  let x = 0;
  for (const char of text.toUpperCase()) {
    const [width, ...strokes] =
      LETTERS[ACCENTS[char] ?? (char === 'Ñ' ? 'N' : char)] ?? LETTERS[' '];
    for (const stroke of strokes)
      lines.push(stroke.map(([a, b]): Point => [x + a + tremble(), b + tremble()]));
    if (char === 'Ñ')
      lines.push([
        [x + 0.8, -1.6],
        [x + 2, -2.8],
        [x + 3.3, -1.7],
        [x + 4.6, -2.9],
      ]);
    else if (ACCENTS[char])
      lines.push([
        [x + width / 2 - 0.2, -1.3],
        [x + width / 2 + 1.5, -3.2],
      ]);
    x += width + GAP;
  }
  return { lines, width: Math.max(0, x - GAP) };
}

export const toPath = (line: Point[], dx = 0, dy = 0) =>
  `M${line.map(([x, y]) => `${(x + dx).toFixed(2)},${(y + dy).toFixed(2)}`).join('L')}`;

export interface Lettering {
  box: string;
  width: number;
  height: number;
  paths: string[];
}

const LEADING = 13.8;

/** One or more centred lines, ready to be painted stroke by stroke. */
export function lettering(lines: string[], seed = 7): Lettering {
  const drawn = lines.map((line, i) => strokesOf(line, seed + i));
  const width = Math.max(0, ...drawn.map((one) => one.width)) + 2.8;
  const height = (lines.length - 1) * LEADING + 15.2;
  return {
    box: `-1.4 -4 ${width.toFixed(2)} ${height.toFixed(2)}`,
    width,
    height,
    paths: drawn.flatMap((one, i) =>
      one.lines.map((line) => toPath(line, (width - 2.8 - one.width) / 2, i * LEADING)),
    ),
  };
}

/** Cuts a text into lines that are not longer than so many letters. */
export function wrap(text: string, longest: number): string[] {
  const lines: string[] = [];
  for (const word of text.split(' ')) {
    const last = lines.at(-1);
    if (last !== undefined && last.length + word.length < longest)
      lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
  }
  return lines;
}
