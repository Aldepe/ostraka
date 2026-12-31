import type { Signal } from '@angular/core';
import type { Action, Reason } from '@game/act';
import type { Phone } from '@game/phone';
import type { EntryView, View } from '@game/view';

export type Size = 'thumb' | 'full';

/** A picture or a video, already reduced and with its thumbnail. */
export interface Ready {
  id: string;
  media: 'photo' | 'video';
  ext: string;
  file: Blob;
  thumb: Blob;
  seconds?: number;
}

/** Something that has broken, in which version of the app and in which phone. */
export interface Slip {
  what: string;
  build: string;
  phone: string;
}

/** What the app needs from the outside. There is a real one and another that lives in the page. */
export abstract class Api {
  /** Whether somebody has come in. Null while it is not known. */
  abstract readonly isIn: Signal<boolean | null>;

  abstract view(): Promise<View>;
  abstract act(action: Action): Promise<View>;
  /** Address of a file that can be put in an image or a video. */
  abstract media(entry: Pick<EntryView, 'id' | 'media'>, size: Size): Promise<string>;
  /** Sends a file. If it was interrupted, it goes on from where it was. */
  abstract upload(ready: Ready, progress: (part: number) => void): Promise<void>;
  /** Calls back when somebody has done something. Returns how to stop listening. */
  abstract changes(changed: () => void): () => void;

  /** Comes in with a personal link or with the code that another phone shows. */
  abstract enter(secret: string): Promise<void>;
  /** A code to come in from another place. It lasts ten minutes. */
  abstract code(): Promise<{ code: string; until: number }>;
  /** A new link for somebody. Only the host can ask for it. */
  abstract invite(player: string): Promise<string>;
  /** Notes a phone, so that it is told what opens. Saying it again changes nothing. */
  abstract hear(phone: Phone): Promise<void>;
  abstract quiet(address: string): Promise<void>;
  /** Says that something has broken in this phone. */
  abstract slip(slip: Slip): Promise<void>;
  /** The address of a day for the calendar, from the note that came with it. */
  abstract calendar(note: string): string;
  /** Takes away everything that this player sent, and the player too. */
  abstract leave(): Promise<void>;
  /** Only in a rehearsal. */
  abstract setClock(day: number, time: string): Promise<View>;
  abstract restart(): Promise<View>;
  /** The rehearsal ends, and from then on the clock is the one of the wall. */
  abstract begin(): Promise<View>;
}

/** The server understood what was asked and the rules do not allow it. */
export class NotAllowed extends Error {
  constructor(readonly reason: Reason) {
    super(reason);
  }
}

/** Nobody has come in, or not any more. */
export class NotIn extends Error {}

/** The link or the code is not good, or there have been too many attempts. */
export class NoEntry extends Error {
  constructor(readonly why: 'no_link' | 'too_many') {
    super(why);
  }
}
