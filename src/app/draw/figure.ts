import type { FigureItem, Pose } from '@game/scene';
import { node } from './dom';

export const STANDING: Pose = {
  x: 0,
  y: 0,
  turn: 0,
  torso: 0,
  head: 0,
  rightArm: 8,
  rightElbow: 10,
  leftArm: -10,
  leftElbow: 10,
  rightLeg: 5,
  rightKnee: 0,
  leftLeg: -6,
  leftKnee: 0,
};

type Frame = [seconds: number, pose: Pose];

const clip = (base: Partial<Pose>, ...frames: [number, Partial<Pose>][]): Frame[] =>
  frames.map(([seconds, pose]) => [seconds, { ...STANDING, ...base, ...pose }]);

/** What a figure knows how to do. */
export const CLIPS: Record<string, Frame[]> = {
  stand: clip({}, [1.4, {}], [1.4, { torso: 1.5, head: 3, rightArm: 11, leftArm: -8 }]),
  walk: clip(
    { torso: 3 },
    [
      0.2,
      {
        rightLeg: 27,
        rightKnee: 3,
        leftLeg: -24,
        leftKnee: 14,
        rightArm: -20,
        rightElbow: 16,
        leftArm: 24,
        leftElbow: 26,
      },
    ],
    [
      0.2,
      {
        rightLeg: 3,
        rightKnee: 2,
        leftLeg: 8,
        leftKnee: 46,
        rightArm: 0,
        rightElbow: 20,
        leftArm: 2,
        leftElbow: 20,
      },
    ],
    [
      0.2,
      {
        rightLeg: -24,
        rightKnee: 14,
        leftLeg: 27,
        leftKnee: 3,
        rightArm: 24,
        rightElbow: 26,
        leftArm: -20,
        leftElbow: 16,
      },
    ],
    [
      0.2,
      {
        rightLeg: 8,
        rightKnee: 46,
        leftLeg: 3,
        leftKnee: 2,
        rightArm: 2,
        rightElbow: 20,
        leftArm: 0,
        leftElbow: 20,
      },
    ],
  ),
  carry: clip(
    { torso: 5, rightArm: 4, rightElbow: 3, leftArm: 18, leftElbow: 60 },
    [0.22, { rightLeg: 26, rightKnee: 3, leftLeg: -22, leftKnee: 14 }],
    [0.22, { rightLeg: 3, rightKnee: 2, leftLeg: 8, leftKnee: 44 }],
    [0.22, { rightLeg: -22, rightKnee: 14, leftLeg: 26, leftKnee: 3 }],
    [0.22, { rightLeg: 8, rightKnee: 44, leftLeg: 3, leftKnee: 2 }],
  ),
  run: clip(
    { torso: 16, rightElbow: 86, leftElbow: 86 },
    [
      0.12,
      {
        rightLeg: 58,
        rightKnee: 34,
        leftLeg: -34,
        leftKnee: 34,
        rightArm: -46,
        leftArm: 44,
        y: -3,
      },
    ],
    [0.12, { rightLeg: 18, rightKnee: 10, leftLeg: 6, leftKnee: 92, rightArm: -6, leftArm: 4 }],
    [
      0.12,
      {
        rightLeg: -34,
        rightKnee: 34,
        leftLeg: 58,
        leftKnee: 34,
        rightArm: 44,
        leftArm: -46,
        y: -3,
      },
    ],
    [0.12, { rightLeg: 6, rightKnee: 92, leftLeg: 18, leftKnee: 10, rightArm: 4, leftArm: -6 }],
  ),
  sneak: clip(
    { torso: 20, head: 8, rightArm: 58, rightElbow: 84, leftArm: 44, leftElbow: 92 },
    [0.36, { rightLeg: 46, rightKnee: 20, leftLeg: -10, leftKnee: 22 }],
    [0.26, { rightLeg: 30, rightKnee: 26, leftLeg: 34, leftKnee: 96, rightArm: 66 }],
    [0.36, { rightLeg: -10, rightKnee: 22, leftLeg: 46, leftKnee: 20 }],
    [0.26, { rightLeg: 34, rightKnee: 96, leftLeg: 30, leftKnee: 26, rightArm: 50 }],
  ),
  selfie: clip(
    {
      torso: -6,
      head: -8,
      rightArm: 112,
      rightElbow: 14,
      leftArm: 150,
      leftElbow: 58,
      rightLeg: 12,
      leftLeg: -12,
    },
    [1.1, {}],
    [1.1, { head: 10, rightArm: 118, torso: -3 }],
    [0.9, { head: -14, leftArm: 138 }],
  ),
  look: clip(
    { torso: 6, head: 6, rightArm: 74, rightElbow: 46, leftArm: -8, leftElbow: 14 },
    [1.5, {}],
    [1.5, { head: 14, torso: 9 }],
  ),
  cheer: clip(
    { torso: -4, head: -10, rightLeg: 9, leftLeg: -9 },
    [0.34, { rightArm: 158, rightElbow: 10, leftArm: 158, leftElbow: 10 }],
    [0.34, { rightArm: 140, rightElbow: 26, leftArm: 142, leftElbow: 24, y: -7 }],
  ),
  despair: clip(
    { torso: 4, head: 12, rightArm: 148, rightElbow: 112, leftArm: 150, leftElbow: 110 },
    [0.5, {}],
    [0.5, { torso: -7, head: -8 }],
  ),
  strike: clip(
    {
      torso: 10,
      rightLeg: 24,
      rightKnee: 14,
      leftLeg: -22,
      leftKnee: 4,
      leftArm: 30,
      leftElbow: 70,
    },
    [0.3, { rightArm: 166, rightElbow: 34, torso: -4 }],
    [0.14, { rightArm: 74, rightElbow: 6, torso: 24 }],
    [0.7, { rightArm: 70, rightElbow: 4, torso: 22 }],
    [0.3, { rightArm: 120, rightElbow: 40 }],
  ),
  beg: clip(
    {
      rightLeg: 84,
      rightKnee: 92,
      leftLeg: -14,
      leftKnee: 82,
      torso: -4,
      head: -16,
      rightArm: 118,
      rightElbow: 8,
      leftArm: 36,
      leftElbow: 96,
    },
    [0.8, {}],
    [0.8, { rightArm: 126, torso: 3, head: -10 }],
  ),
  accuse: clip(
    {
      torso: 8,
      rightArm: 92,
      rightElbow: 2,
      leftArm: -30,
      leftElbow: 90,
      rightLeg: 18,
      leftLeg: -12,
    },
    [0.5, {}],
    [0.2, { rightArm: 84, torso: 13 }],
    [0.2, { rightArm: 96 }],
  ),
  argue: clip(
    { rightLeg: 10, leftLeg: -10 },
    [0.6, { rightArm: 40, rightElbow: 78, leftArm: 40, leftElbow: 78, head: -6 }],
    [0.5, { rightArm: 76, rightElbow: 60, leftArm: 62, leftElbow: 70, head: 6, torso: 5 }],
    [0.4, { rightArm: 20, rightElbow: 96, leftArm: 24, leftElbow: 92, torso: -6, head: -12 }],
  ),
  sit: clip(
    {
      rightLeg: 88,
      rightKnee: 88,
      leftLeg: 82,
      leftKnee: 84,
      rightArm: 40,
      rightElbow: 40,
      leftArm: 34,
      leftElbow: 46,
    },
    [1.3, {}],
    [1.3, { head: 10, torso: 4 }],
  ),
  statue: clip(
    { rightArm: 100, rightElbow: 4, leftArm: 34, leftElbow: 70, rightLeg: 8, leftLeg: -8 },
    [2.4, {}],
    [0.3, { head: 0 }],
  ),
  swagger: clip(
    {
      torso: -5,
      head: -14,
      rightArm: 34,
      rightElbow: 104,
      leftArm: -26,
      leftElbow: 60,
      rightLeg: 18,
      rightKnee: 6,
      leftLeg: -14,
      leftKnee: 0,
    },
    [1.6, {}],
    [0.3, { head: 10 }],
    [1.4, { head: 10, torso: -2 }],
    [0.3, {}],
  ),
  dance: clip(
    {},
    [
      0.4,
      {
        rightArm: 96,
        rightElbow: 4,
        leftArm: 96,
        leftElbow: 4,
        rightLeg: 26,
        rightKnee: 40,
        leftLeg: -6,
      },
    ],
    [
      0.4,
      {
        rightArm: 84,
        rightElbow: 4,
        leftArm: 104,
        leftElbow: 4,
        rightLeg: -6,
        leftLeg: 26,
        leftKnee: 40,
        y: -3,
      },
    ],
  ),
  toast: clip(
    { leftArm: 20, leftElbow: 60 },
    [0.7, { rightArm: 128, rightElbow: 22, head: -6 }],
    [0.7, { rightArm: 96, rightElbow: 66, head: 6 }],
  ),
  whisper: clip(
    { torso: 15, head: -8, rightArm: 50, rightElbow: 96, leftArm: -8, leftElbow: 20 },
    [0.9, {}],
    [0.5, { head: 6, torso: 11 }],
  ),
  photograph: clip(
    {
      torso: -17,
      head: -14,
      rightArm: 74,
      rightElbow: 40,
      leftArm: 60,
      leftElbow: 58,
      rightLeg: 26,
      rightKnee: 24,
      leftLeg: -14,
      leftKnee: 6,
    },
    [0.8, {}],
    [0.6, { torso: -23, rightArm: 88, head: -4 }],
    [0.6, { torso: -9, rightArm: 66 }],
  ),
  report: clip(
    { rightArm: 34, rightElbow: 150, leftArm: -4, leftElbow: 16, head: -4 },
    [0.5, {}],
    [0.3, { head: 5, torso: 2 }],
    [0.4, { head: -7, leftArm: 30, leftElbow: 50 }],
  ),
  film: clip(
    { rightArm: 116, rightElbow: 52, leftArm: 70, leftElbow: 70, rightLeg: 14, leftLeg: -14 },
    [1.2, {}],
    [1.2, { torso: 3 }],
  ),
  press: clip(
    {
      torso: 10,
      rightArm: 78,
      rightElbow: 8,
      leftArm: 66,
      leftElbow: 16,
      rightLeg: 16,
      leftLeg: -16,
    },
    [0.5, {}],
    [0.35, { torso: 17, y: 2, rightArm: 70, leftArm: 60 }],
  ),
  offer: clip(
    {
      torso: 5,
      rightArm: 72,
      rightElbow: 16,
      leftArm: -12,
      leftElbow: 20,
      rightLeg: 14,
      leftLeg: -14,
    },
    [0.8, {}],
    [0.6, { rightArm: 82, torso: 8 }],
  ),
};

/** The pose of a clip at a moment, passing smoothly from one frame to the next. */
export function poseAt(frames: Frame[], seconds: number): Pose {
  const total = frames.reduce((sum, [length]) => sum + length, 0);
  let left = ((seconds % total) + total) % total;
  let i = 0;
  while (left >= frames[i][0] && i < frames.length - 1) left -= frames[i++][0];
  const [length, from] = frames[i];
  const [, to] = frames[(i + 1) % frames.length];
  const raw = Math.min(1, left / length);
  const eased = raw * raw * (3 - 2 * raw);
  const pose = { ...from };
  for (const joint of Object.keys(pose) as (keyof Pose)[])
    pose[joint] = from[joint] + (to[joint] - from[joint]) * eased;
  return pose;
}

const INK = 'currentColor';
const CLAY = 'var(--ground)';
const ACCENT = 'var(--accent)';

/** What they hold. The hand is at 0,0 and the arm comes from above. */
const PROPS: Record<string, (into: SVGGElement) => void> = {
  suitcase: (g) => {
    node('path', { d: 'M0,0V4M-5,4H5V8H-5Z', fill: 'none', stroke: INK, 'stroke-width': 1.8 }, g);
    node('rect', { x: -10, y: 7, width: 20, height: 17, fill: INK }, g);
    node('path', { d: 'M-10,12H10M-10,15H10', stroke: CLAY, 'stroke-width': 1.1 }, g);
  },
  /** An open hand, as large as if it were in front of the camera. */
  palm: (g) => {
    const lines = 'M0,1V9M-5,4L-9,-1M-4,8L-7,16M-1.4,9L-2,19M1.6,9L3,18.500M4.200,8L8,15';
    const shape = { fill: 'none', 'stroke-linecap': 'round' };
    node('path', { d: lines, stroke: CLAY, 'stroke-width': 4.4, ...shape }, g);
    node('ellipse', { cx: 0, cy: 6, rx: 6, ry: 5.4, fill: INK }, g);
    node('path', { d: lines, stroke: INK, 'stroke-width': 3, ...shape }, g);
  },
  phone: (g) => node('rect', { x: -3, y: -2, width: 6, height: 10, rx: 1, fill: INK }, g),
  dagger: (g) =>
    node(
      'path',
      { d: 'M-4,1H4M0,-3V2M-2,2L0,19L2,2Z', fill: INK, stroke: INK, 'stroke-width': 1.6 },
      g,
    ),
  flower: (g) => {
    node('path', { d: 'M0,-2V15', stroke: INK, 'stroke-width': 1.5 }, g);
    for (let i = 0; i < 6; i++)
      node(
        'circle',
        { cx: Math.cos(i * 1.047) * 3.7, cy: 18 + Math.sin(i * 1.047) * 3.7, r: 2.1, fill: ACCENT },
        g,
      );
    node('circle', { cx: 0, cy: 18, r: 1.6, fill: INK }, g);
  },
  laptop: (g) =>
    node('path', { d: 'M-1,1H15M-1,1L-7,-11', fill: 'none', stroke: INK, 'stroke-width': 2.4 }, g),
  lens: (g) => {
    node('circle', { cx: 0, cy: 12, r: 6, fill: 'none', stroke: INK, 'stroke-width': 2 }, g);
    node('path', { d: 'M0,0V6', stroke: INK, 'stroke-width': 2.4 }, g);
  },
  wrap: (g) => {
    node('path', { d: 'M-5,2L5,2L0,16Z', fill: INK }, g);
    node('path', { d: 'M-4,2V-3M-1,2V-5M2,2V-4M4,2V-1', stroke: INK, 'stroke-width': 1.5 }, g);
  },
  spear: (g) =>
    node(
      'path',
      { d: 'M0,-34V34M-3,-34L0,-44L3,-34Z', stroke: INK, fill: INK, 'stroke-width': 1.7 },
      g,
    ),
  cup: (g) =>
    node(
      'path',
      { d: 'M-5,0H5L3,8H-3ZM0,8V12M-4,13H4', stroke: INK, fill: INK, 'stroke-width': 1.5 },
      g,
    ),
  mic: (g) => {
    node('path', { d: 'M0,-1V9', stroke: INK, 'stroke-width': 3 }, g);
    node('circle', { cx: 0, cy: 12.5, r: 4.4, fill: ACCENT, stroke: INK, 'stroke-width': 1.4 }, g);
  },
  camera: (g) => {
    node('path', { d: 'M-12,-9H9V6H-12ZM9,-5L17,-9V5L9,2Z', fill: INK }, g);
    node('circle', { cx: -4, cy: -1.5, r: 3.2, fill: CLAY }, g);
    node(
      'path',
      {
        d: 'M-10,-9C-10,-15 -1,-15 -1,-9M0,-9C0,-15 8,-15 8,-9',
        fill: 'none',
        stroke: INK,
        'stroke-width': 2.2,
      },
      g,
    );
  },
  gift: (g) => {
    node('path', { d: 'M-10,2H10V20H-10Z', fill: INK }, g);
    node('path', { d: 'M0,2V20M-10,10H10', stroke: CLAY, 'stroke-width': 1.8 }, g);
    node('path', { d: 'M0,2C-9,-8-10,3 0,2C10,3 9,-8 0,2Z', fill: ACCENT }, g);
  },
  paper: (g) => {
    node('path', { d: 'M-7,-3H8V17H-7Z', fill: CLAY, stroke: INK, 'stroke-width': 1.7 }, g);
    node('path', { d: 'M-4,2H5M-4,6H5M-4,10H2', stroke: INK, 'stroke-width': 1.3 }, g);
  },
};
/** These ones hang straight down whatever the arm does. */
const HANGING = new Set(['suitcase', 'cup', 'laptop', 'spear', 'gift']);

const THIGH = 21;
const SHIN = 22.4;
const radians = (degrees: number) => (degrees * Math.PI) / 180;
/** The incised line that tells one black shape from another, as in the real vases. */
const INCISED = { stroke: CLAY, 'stroke-width': 1.5, 'paint-order': 'stroke' };

type Turn = (degrees: number) => void;
const turner =
  (g: SVGGElement): Turn =>
  (degrees) =>
    g.setAttribute('transform', `rotate(${degrees.toFixed(1)})`);

/** A person drawn like the ones of the Dipylon vases: a triangle, thin arms and strong legs. */
export class Figure {
  x: number;
  y: number;
  scale: number;
  dir: 1 | -1;

  private readonly root: SVGGElement;
  private readonly body: SVGGElement;
  private readonly hips: SVGGElement;
  private readonly joints: Record<Exclude<keyof Pose, 'x' | 'y' | 'turn'>, Turn>;
  private readonly plumb: { turn: Turn; side: 'right' | 'left' }[] = [];

  constructor(
    parent: Element,
    item: Pick<FigureItem, 'x' | 'y' | 's' | 'dir' | 'wear' | 'right' | 'left'>,
    ground: number,
  ) {
    this.x = item.x;
    this.y = item.y ?? ground;
    this.scale = item.s ?? 1;
    this.dir = item.dir ?? 1;
    this.root = node('g', {}, parent);
    this.body = node('g', {}, this.root);
    this.hips = node('g', {}, this.body);
    const wear = new Set(item.wear ?? []);

    const leftLeg = this.leg();
    const torso = node('g', {}, this.hips);
    const rightLeg = this.leg();
    const leftArm = this.arm(torso, -11.4, item.left, 'left');
    node('path', { d: 'M-13,-30.6Q0,-34 13,-30.6L2.7,1.4H-2.7Z', fill: INK, ...INCISED }, torso);
    if (wear.has('coat')) this.coat();
    const head = this.head(torso, wear);
    const rightArm = this.arm(torso, 11.4, item.right, 'right');

    this.joints = {
      torso: turner(torso),
      head,
      rightArm: rightArm.shoulder,
      rightElbow: rightArm.elbow,
      leftArm: leftArm.shoulder,
      leftElbow: leftArm.elbow,
      rightLeg: rightLeg.hip,
      rightKnee: rightLeg.knee,
      leftLeg: leftLeg.hip,
      leftKnee: leftLeg.knee,
    };
  }

  set opacity(value: number) {
    this.root.setAttribute('opacity', value.toFixed(2));
  }

  pose(pose: Pose): void {
    // The lowest foot always touches the ground, whatever the legs do.
    const reach = (leg: number, knee: number) =>
      THIGH * Math.cos(radians(leg)) + SHIN * Math.cos(radians(leg - knee));
    const height = Math.max(
      reach(pose.rightLeg, pose.rightKnee),
      reach(pose.leftLeg, pose.leftKnee),
    );
    this.root.setAttribute(
      'transform',
      `translate(${(this.x + pose.x).toFixed(1)},${this.y.toFixed(1)}) scale(${this.scale * this.dir},${this.scale})`,
    );
    this.body.setAttribute('transform', `rotate(${pose.turn.toFixed(1)})`);
    this.hips.setAttribute('transform', `translate(0,${(pose.y - height).toFixed(1)})`);
    this.joints.torso(pose.torso);
    this.joints.head(pose.head);
    this.joints.rightArm(-pose.rightArm);
    this.joints.rightElbow(-pose.rightElbow);
    this.joints.leftArm(-pose.leftArm);
    this.joints.leftElbow(-pose.leftElbow);
    this.joints.rightLeg(-pose.rightLeg);
    this.joints.rightKnee(pose.rightKnee);
    this.joints.leftLeg(-pose.leftLeg);
    this.joints.leftKnee(pose.leftKnee);
    for (const { turn, side } of this.plumb) {
      const arm =
        side === 'right' ? pose.rightArm + pose.rightElbow : pose.leftArm + pose.leftElbow;
      turn(arm - pose.torso - pose.turn);
    }
  }

  private leg() {
    const hip = node('g', {}, this.hips);
    node(
      'path',
      { d: 'M-2.4,-1C-7,5-5.4,14-1.9,21.6L1.9,21.6C5.2,15 6.6,6 2.4,-1Z', fill: INK, ...INCISED },
      hip,
    );
    const knee = node('g', {}, node('g', { transform: `translate(0,${THIGH})` }, hip));
    node(
      'path',
      {
        d: 'M-1.9,-.6C-5.6,4-4.4,11-1.3,19.4L-1.8,22.4H8.6L8.4,21L1.5,19C2.8,12 3.2,5 1.9,-.6Z',
        fill: INK,
        ...INCISED,
      },
      knee,
    );
    return { hip: turner(hip), knee: turner(knee) };
  }

  private arm(torso: SVGGElement, x: number, holds: string | undefined, side: 'right' | 'left') {
    const line = (into: SVGGElement, length: number, width: number) => {
      const shape = { 'stroke-linecap': 'round', fill: 'none' };
      node(
        'path',
        { d: `M0,1V${length}`, stroke: CLAY, 'stroke-width': width + 1.5, ...shape },
        into,
      );
      node('path', { d: `M0,0V${length}`, stroke: INK, 'stroke-width': width, ...shape }, into);
    };
    const shoulder = node('g', {}, node('g', { transform: `translate(${x},-29.4)` }, torso));
    line(shoulder, 15, 3.3);
    const elbow = node('g', {}, node('g', { transform: 'translate(0,15)' }, shoulder));
    line(elbow, 14, 2.9);
    const prop = holds ? PROPS[holds] : undefined;
    if (holds && prop) {
      const hand = node('g', {}, node('g', { transform: 'translate(0,15)' }, elbow));
      prop(hand);
      if (HANGING.has(holds)) this.plumb.push({ turn: turner(hand), side });
    }
    return { shoulder: turner(shoulder), elbow: turner(elbow) };
  }

  private coat() {
    const coat = node('g', {}, this.hips);
    node('path', { d: 'M-3.4,-3H3.4L11.6,24H-11.6Z', fill: INK }, coat);
    node(
      'path',
      {
        d: 'M-4.6,3L7.4,22M-2,-1L9.6,18M-7.2,10L1,22.6M4.6,3L-7.4,22M2,-1L-9.6,18M7.2,10L-1,22.6',
        stroke: CLAY,
        'stroke-width': 0.9,
      },
      coat,
    );
  }

  private head(torso: SVGGElement, wear: Set<string>): Turn {
    const head = node('g', {}, node('g', { transform: 'translate(0,-31)' }, torso));
    node('path', { d: 'M0,1V-6', stroke: INK, 'stroke-width': 3.6 }, head);
    node(
      'path',
      {
        d: 'M-5,-10.6C-5,-16.8 4.8,-17.4 5.4,-12.2L8.4,-9.4L5.6,-8.4L7,-5.2C3,-3.4-4.6,-4-5,-10.6Z',
        fill: INK,
      },
      head,
    );
    node('circle', { cx: 1.8, cy: -11.2, r: 1.75, fill: CLAY }, head);
    node('circle', { cx: 2.2, cy: -11.2, r: 0.7, fill: INK }, head);
    const edge = { stroke: CLAY, 'stroke-width': 0.5 };
    if (wear.has('scarf'))
      node(
        'path',
        { d: 'M4,-2.6H-4L-15,2L-12,-3.4L-17,-4.6L-4,-5.4H4Z', fill: ACCENT, ...edge },
        head,
      );
    if (wear.has('laurel')) {
      for (let i = 0; i < 5; i++) {
        const angle = -14 - i * 37;
        const x = 6 * Math.cos(radians(angle));
        const y = -10.8 + 6.4 * Math.sin(radians(angle));
        node(
          'path',
          {
            d: 'M0,0Q2.4,-3.4 0,-6Q-2.4,-3.4 0,0',
            fill: ACCENT,
            transform: `translate(${x.toFixed(1)},${y.toFixed(1)}) rotate(${angle + 30})`,
            ...edge,
          },
          head,
        );
      }
    }
    if (wear.has('helmet')) {
      node('path', { d: 'M-5.4,-9C-6,-18 5.6,-18.4 5.8,-12.4L2,-12.4L1,-8Z', fill: INK }, head);
      node(
        'path',
        { d: 'M-10,-7C-12,-20-2,-25 7,-20C1,-20-5,-17-6,-10Z', fill: ACCENT, ...edge },
        head,
      );
    }
    if (wear.has('shades'))
      node('path', { d: 'M-2,-13H7.400L6.200,-9H2.800L2,-11H-2Z', fill: INK, ...edge }, head);
    if (wear.has('glasses'))
      node(
        'path',
        { d: 'M-1,-12.8H7V-9.6H1Z', fill: CLAY, stroke: INK, 'stroke-width': 0.9 },
        head,
      );
    return turner(head);
  }
}
