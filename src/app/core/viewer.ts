import { Injectable, signal } from '@angular/core';
import type { EntryView } from '@game/view';

/** What is open over everything. When it can be voted, that is done from there. */
export interface Shown {
  entries: EntryView[];
  ballot?: { challenge: string; option: string; isOwn: boolean };
}

@Injectable({ providedIn: 'root' })
export class Viewer {
  readonly shown = signal<Shown | null>(null);

  open(entries: EntryView[], ballot?: Shown['ballot']): void {
    if (entries.length > 0) this.shown.set({ entries, ballot });
  }

  close(): void {
    this.shown.set(null);
  }
}
