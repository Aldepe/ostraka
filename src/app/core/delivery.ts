import { inject, Injectable, signal } from '@angular/core';
import type { SlotView } from '@game/view';
import type { Ready } from './api';
import { BadFile, readPhoto, readVideo, type Trouble } from './files';
import { Game } from './game';
import { Slips } from './slips';

/** The way of a file from the phone to its place: chosen, reduced and sent. */
@Injectable({ providedIn: 'root' })
export class Delivery {
  private readonly game = inject(Game);
  private readonly slips = inject(Slips);

  readonly slot = signal<SlotView | null>(null);
  readonly ready = signal<Ready | null>(null);
  readonly trouble = signal<Trouble | null>(null);

  private picker: HTMLInputElement | undefined;

  /**
   * Opens the camera or the photos of the phone, and so it has to be called from a tap. The camera of
   * the phone is used on purpose: recording inside an installed page fails on iPhones.
   */
  start(slot: SlotView): void {
    this.picker ??= this.makePicker();
    this.picker.accept = slot.media === 'photo' ? 'image/*' : 'video/*';
    this.picker.value = '';
    this.picker.onchange = () => {
      const file = this.picker?.files?.[0];
      if (file) void this.take(slot, file);
    };
    this.picker.click();
  }

  async take(slot: SlotView, file: File): Promise<void> {
    this.slot.set(slot);
    this.ready.set(null);
    this.trouble.set(null);
    try {
      const ready =
        slot.media === 'photo' ? await readPhoto(file) : await readVideo(file, slot.seconds);
      if (this.slot() === slot) this.ready.set(ready);
    } catch (error) {
      const trouble = error instanceof BadFile ? error.trouble : 'unreadable';
      this.trouble.set(trouble);
      if (trouble === 'unreadable') this.slips.note(error, `file ${file.type} ${file.size}`);
    }
  }

  /** Leaves it on its way. The place shows how it goes. */
  send(title: string): void {
    const slot = this.slot();
    const ready = this.ready();
    if (!slot || !ready) return;
    void this.game.deliver(slot.id, ready, title);
    this.stop();
  }

  stop(): void {
    this.slot.set(null);
    this.ready.set(null);
    this.trouble.set(null);
  }

  private makePicker(): HTMLInputElement {
    const picker = document.createElement('input');
    picker.type = 'file';
    picker.hidden = true;
    document.body.append(picker);
    return picker;
  }
}
