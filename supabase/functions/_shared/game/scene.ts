/** A drawing as data, so that what is drawn can travel with the content and stay out of the code. */
export interface Scene {
  /** Width of the box. The height is always the same: from -26 to 114. */
  w?: number;
  /** Where the feet are. No line is drawn when it is null. */
  ground?: number | null;
  items: Item[];
}

export type Item =
  | FigureItem
  | { k: 'column'; x: number; y?: number; h: number; w?: number }
  | { k: 'temple'; x: number; y?: number; w: number; h: number; n: number; column?: number }
  | { k: 'tree'; x: number; y?: number; h: number }
  | { k: 'cat'; x: number; y?: number; s?: number; dir?: 1 | -1; walks?: boolean; move?: Move[] }
  | { k: 'jar'; x: number; y: number; s?: number; text?: string }
  | { k: 'path'; d: string; fill?: Ink; stroke?: Ink; w?: number; move?: Move[] }
  | { k: 'word'; text: string; x: number; y: number; size: number; ink?: Ink; w?: number }
  | { k: 'glyph'; text: string; x: number; y: number; size: number; ink?: Ink; move?: Move[] };

export type Ink = 'ink' | 'clay' | 'accent' | 'light';

/** Seconds, x, y, turn in degrees and opacity. What is missing stays as it was. */
export type Move = [t: number, x: number, y?: number, turn?: number, opacity?: number];

export interface FigureItem {
  k: 'figure';
  x: number;
  y?: number;
  s?: number;
  dir?: 1 | -1;
  /** One clip, or several with how long each one lasts. */
  clip?: string | [seconds: number, clip: string, dir?: 1 | -1][];
  /** A pose of its own, instead of a clip. */
  pose?: Partial<Pose>;
  /** Joints that swing around that pose: joint, degrees and speed. */
  sway?: [joint: keyof Pose, amount: number, speed: number][];
  phase?: number;
  speed?: number;
  wear?: string[];
  right?: string;
  left?: string;
  move?: Move[];
}

/** Degrees; forward is positive. Knees bend backwards. */
export interface Pose {
  x: number;
  y: number;
  /** Whole body. */
  turn: number;
  torso: number;
  head: number;
  rightArm: number;
  rightElbow: number;
  leftArm: number;
  leftElbow: number;
  rightLeg: number;
  rightKnee: number;
  leftLeg: number;
  leftKnee: number;
}
