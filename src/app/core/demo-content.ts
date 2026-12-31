import type { Content } from '@game/content';
import { sample } from '@game/sample';

/** A private page can leave here its own game before the app starts. */
interface Own {
  content: Content;
  /** For each slot, or for each player in it, the address of a picture. */
  pictures?: Record<string, string>;
  /** The same for the videos. */
  videos?: Record<string, string>;
  /** What the others write under their pictures. */
  titles?: string[];
}

const own = (globalThis as { ostraka?: Own }).ostraka;

export const demoContent: Content = own?.content ?? sample;
export const demoPictures: Record<string, string> = own?.pictures ?? {};
export const demoVideos: Record<string, string> = own?.videos ?? {};
export const demoTitles: string[] = own?.titles ?? [];
