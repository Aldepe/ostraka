/**
 * What a game is made of. Every challenge is data: the engine only knows the blocks
 * (a deal, some slots, papers, a vote...) and never what is being played.
 */
import type { Scene } from './scene.ts';

export interface Content {
  /** What the trip is called. */
  title: string;
  /** Zone of the trip. The clock of the server rules, never the one of a phone. */
  zone: string;
  players: PlayerDef[];
  /** What is under the button of the day. */
  menu: ButtonDef[];
  counter?: CounterDef;
  stages: StageDef[];
  /** Challenges that stay open during the whole trip. */
  standing: ChallengeDef[];
  /** The whole trip in one picture. Nobody sees it before its time. */
  collage?: CollageDef;
}

/** Whose game it is. What has no button of its own goes inside the day. */
export interface ButtonDef {
  title: string;
  icon: Scene;
  /** The key of a series or of a challenge of the whole trip, or 'counter'. */
  to: string;
}

export interface CollageDef {
  /** The challenge that opens it when it ends. */
  after: string;
  /** What is said while it is closed. */
  line: string;
}

export interface PlayerDef {
  key: string;
  name: string;
  /** What tells their figure from the others: coat, scarf, glasses, laurel... */
  wear?: string[];
  /** Can move or skip a challenge when the plans change. */
  host?: boolean;
}

export interface CounterDef {
  title: string;
  button: string;
  about: string;
  /** The person being counted, who cannot press. */
  subject: string;
  lines: string[];
}

export interface StageDef {
  n: number;
  /** YYYY-MM-DD */
  date: string;
  /** HH:MM. A 27:00 is three in the morning of the next day. */
  opens: string;
  closes: string;
  challenges: ChallengeDef[];
}

export interface ChallengeDef {
  key: string;
  title: string[];
  /** What has to be done, in one breath: in the street nobody reads more than that. */
  how?: string;
  /** What is said once it is done. */
  line?: string;
  scene?: Scene;
  /** The same for all the ones that are one more day of the same thing. */
  series?: string;
  /** A picture that has to be copied. It needs no words. */
  model?: ModelDef;
  /** Later than the stage, HH:MM. */
  opens?: string;
  /** When the vote opens even if somebody has not delivered, HH:MM. */
  votes?: string;
  /** Instant until which nobody sees what was delivered. */
  unlocks?: string;
  /** Who delivers. Everybody when it is missing. */
  audience?: string[];
  deal?: Deal;
  slots?: SlotDef[];
  pointing?: PointingDef;
  papers?: PaperDef[];
  vote?: VoteDef;
  /** The ones who do not deliver give a mark from 1 to 10. */
  scores?: boolean;
  /** What is said at the end, when nothing was delivered and when something was. */
  outcome?: { none: string; some: string };
  /** Everything above, encrypted. Only the server can open it. */
  sealed?: string;
}

export interface ModelDef {
  /** The name of its file in the store, without the end. It says nothing about it. */
  id: string;
  /** What is in it, for whoever cannot see it. */
  alt: string;
  credit: string;
}

export interface Draw {
  from: string[];
  take: number;
}

/** What each player gets. Its title is the only thing that is read before uncovering it. */
export type Deal =
  | { type: 'hand'; title: string; items: Draw }
  | { type: 'ring'; title: string }
  | { type: 'one'; title: string; yes: string; no: string }
  /** One for each player. The caption goes over their file when it is voted. */
  | { type: 'card'; title: string; from: { note: string; caption: string }[] }
  | { type: 'parts'; title: string; parts: Part[]; facts?: Record<string, string[]> };

export interface Part {
  key: string;
  name: string;
  pages: Page[];
  /** Read only by whoever the draw chooses. */
  extra?: Page[];
  canBe: boolean;
}

export interface Page {
  title: string;
  body: Block[];
}

export type Block =
  { p: string } | { quote: string } | { table: string[][] } | { scene: Scene; caption?: string };

export interface SlotDef {
  key: string;
  label: string;
  media: 'photo' | 'video';
  /** Longest video, in seconds. */
  seconds?: number;
  /** One for each person, instead of one for all. */
  each?: boolean;
}

export interface PointingDef {
  button: string;
  /** Times that one person can point at another. */
  limit: number;
}

export interface PaperDef {
  key: string;
  title: string;
  /** Slot that opens it. */
  needs: string;
  body: Block[] | { pick: string; bodies: Record<string, Block[]> };
}

export type VoteDef =
  | { on: 'authors'; ask: string; blind?: boolean }
  | { on: 'players'; ask: string; caught: string; free: string }
  /** The story is told by facts: for each one, what happened with the value that the draw gave. */
  | {
      on: 'form';
      ask: string;
      questions: QuestionDef[];
      /** What is said of whoever the draw chose, found out by two or more or by fewer. */
      caught: string;
      free: string;
      story: Record<string, Record<string, Block[]>>;
    };

export interface QuestionDef {
  key: string;
  ask: string;
  /** 'parts' offers the people of the deal who could be the answer. */
  options: { key: string; label: string }[] | 'parts';
  /** The fact that holds the answer, and how it translates to an option. */
  fact: string;
  map?: Record<string, string>;
}
