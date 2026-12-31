/** The bands that divide a vase. Each one is a tile of so many units, repeated to the sides. */
export interface Band {
  width: number;
  height: number;
  /** Lines, with their thickness. */
  strokes: { d: string; w: number }[];
  /** Solid shapes. */
  fills: string[];
}

export const BANDS = {
  meander: {
    width: 20,
    height: 16,
    strokes: [
      { d: 'M0,14H17V2H4V10.4H11V6.4', w: 2.3 },
      { d: 'M17,14H20', w: 2.3 },
    ],
    fills: [],
  },
  rays: { width: 16, height: 30, strokes: [], fills: ['M8,0L14.6,30H1.4Z'] },
  zigzag: { width: 12, height: 12, strokes: [{ d: 'M0,10L6,2L12,10', w: 2 }], fills: [] },
  tongues: { width: 10, height: 18, strokes: [], fills: ['M1.4,0V12A3.6,3.6 0 0 0 8.6,12V0Z'] },
  chain: {
    width: 14,
    height: 10,
    strokes: [
      { d: 'M10,5A3,3 0 1 1 4,5A3,3 0 1 1 10,5', w: 1.6 },
      { d: 'M9.6,3.4L18.4,6.6M-4.4,3.4L4.4,6.6', w: 1.5 },
    ],
    fills: [],
  },
  checks: { width: 12, height: 12, strokes: [], fills: ['M0,0H6V6H0ZM6,6H12V12H6Z'] },
} satisfies Record<string, Band>;

export type BandName = keyof typeof BANDS;
