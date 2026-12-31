/** Everything that has happened. It is one document: whoever changes it holds the lock of its row. */
export interface State {
  hands: Record<string, Record<string, Hand>>;
  /** What the draw decided about a challenge and nobody can see yet. */
  facts: Record<string, Record<string, string>>;
  entries: Record<string, Entry>;
  ticks: Record<string, Record<string, number[]>>;
  points: Point[];
  votes: Record<string, Record<string, Choice>>;
  /** How many each one has counted, and who was the last. */
  taps: Record<string, number>;
  lastTap: { by: string; at: number } | null;
  scores: Record<string, Record<string, number>>;
  /** Challenges that the host sent to another stage. */
  moved: Record<string, number>;
  skipped: string[];
  closed: string[];
  /** Files of removed entries that are still in the store. */
  gone: string[];
}

export interface Hand {
  note?: string;
  items?: string[];
  target?: string;
  chosen?: boolean;
  caption?: string;
  part?: string;
}

export interface Entry {
  id: string;
  challenge: string;
  slot: string;
  by: string;
  media: 'photo' | 'video';
  /** How the file ends. Its name is the id, so it says nothing about who sent it. */
  ext: string;
  seconds?: number;
  /** What whoever sent it wrote under it. */
  title?: string;
  at: number;
}

export interface Point {
  challenge: string;
  by: string;
  who: string;
  at: number;
}

/** The names of its files say nothing about who sent it nor what it is for. */
export const filesOf = (entry: { id: string; ext: string }) => ({
  full: `${entry.id}.${entry.ext}`,
  thumb: `${entry.id}.thumb.jpg`,
});

/** The author chosen, the person pointed at, or an answer for each question. */
export type Choice = string | Record<string, string>;

export const emptyState = (): State => ({
  hands: {},
  facts: {},
  entries: {},
  ticks: {},
  points: [],
  votes: {},
  taps: {},
  lastTap: null,
  scores: {},
  moved: {},
  skipped: [],
  closed: [],
  gone: [],
});
