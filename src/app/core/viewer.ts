import { Injectable, signal } from '@angular/core';
import type { EntryView } from '@game/view';

/** The picture that is open over everything, if there is one. */
@Injectable({ providedIn: 'root' })
export class Viewer {
  readonly entry = signal<EntryView | null>(null);

  open(entry: EntryView): void {
    this.entry.set(entry);
  }

  close(): void {
    this.entry.set(null);
  }
}
