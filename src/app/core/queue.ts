import { inject, Injectable, signal } from '@angular/core';
import type { Action } from '@game/act';
import type { View } from '@game/view';
import { Api, NotAllowed, NotIn, type Ready } from './api';
import { Shelf } from './shelf';
import { Slips } from './slips';

/** Something that waits for its turn to be sent. */
interface Parcel {
  id: string;
  player: string;
  slot: string;
  ready: Ready;
  title: string;
  at: number;
}

/** A parcel as it is shown in its place. */
export interface Pending {
  id: string;
  media: 'photo' | 'video';
  thumb: string;
  /** From 0 to 1, or null while it waits. */
  part: number | null;
}

const PATIENCE = [3_000, 8_000, 20_000, 60_000];

/**
 * Sends the files one by one and does not lose any: they are kept in the phone until the game has them. One
 * that does not get through goes behind the others, so it does not keep them waiting. On an iPhone nothing is
 * sent with the app closed, so it goes on when it is opened again.
 */
@Injectable({ providedIn: 'root' })
export class Queue {
  private readonly api = inject(Api);
  private readonly slips = inject(Slips);
  private readonly shelf = new Shelf<Parcel>('queue');

  /** By slot. */
  readonly pending = signal<Record<string, Pending>>({});

  private parcels: Parcel[] = [];
  private isWorking = false;
  private failures = 0;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private arrived: (view: View) => void = () => undefined;
  private refused: (error: NotAllowed) => void = () => undefined;

  constructor() {
    const again = () => this.hurry();
    addEventListener('online', again);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') again();
    });
  }

  /** Who wants to know when something arrives or when the rules do not take it. */
  tell(arrived: (view: View) => void, refused: (error: NotAllowed) => void): void {
    this.arrived = arrived;
    this.refused = refused;
  }

  /** Takes up again what this player left without sending. */
  async resume(player: string): Promise<void> {
    if (this.parcels.length > 0) return;
    this.parcels = (await this.shelf.all())
      .filter((parcel) => parcel.player === player)
      .sort((a, b) => a.at - b.at);
    for (const parcel of this.parcels) this.show(parcel, null);
    void this.work();
  }

  async add(player: string, slot: string, ready: Ready, title: string): Promise<void> {
    const parcel = { id: ready.id, player, slot, ready, title, at: Date.now() };
    this.parcels.push(parcel);
    this.show(parcel, null);
    await this.shelf.put(parcel);
    this.hurry();
  }

  /** Empties it without sending anything. */
  async clear(): Promise<void> {
    for (const parcel of [...this.parcels]) await this.drop(parcel);
  }

  private hurry(): void {
    this.failures = 0;
    clearTimeout(this.timer);
    void this.work();
  }

  private async work(): Promise<void> {
    if (this.isWorking) return;
    this.isWorking = true;
    /** The last ones, that have just been tried. */
    let left = 0;
    while (this.parcels.length > left) {
      const [parcel] = this.parcels;
      try {
        await this.send(parcel);
        this.failures = left = 0;
      } catch (error) {
        this.show(parcel, null);
        // Without a session there is nothing to try again until somebody comes in.
        if (error instanceof NotIn) break;
        this.slips.note(error, `queue ${parcel.ready.ext} ${parcel.ready.file.size}`);
        this.parcels = [...this.parcels.filter((one) => one !== parcel), parcel];
        left++;
      }
    }
    this.isWorking = false;
    if (left > 0) {
      const wait = PATIENCE[Math.min(this.failures++, PATIENCE.length - 1)];
      this.timer = setTimeout(() => void this.work(), wait);
    }
  }

  private async send(parcel: Parcel): Promise<void> {
    const { ready, slot, title } = parcel;
    this.show(parcel, 0);
    try {
      await this.api.upload(ready, (part) => this.show(parcel, part));
      const { id, media, ext, seconds } = ready;
      const entry = { id, media, ext, title, ...(seconds ? { seconds } : {}) };
      const action: Action = { do: 'deliver', slot, entry };
      const view = await this.api.act(action);
      await this.drop(parcel);
      this.arrived(view);
    } catch (error) {
      if (!(error instanceof NotAllowed)) throw error;
      await this.drop(parcel);
      this.refused(error);
    }
  }

  private show({ slot, ready }: Parcel, part: number | null): void {
    this.pending.update((pending) => ({
      ...pending,
      [slot]: {
        id: ready.id,
        media: ready.media,
        thumb:
          pending[slot]?.id === ready.id ? pending[slot].thumb : URL.createObjectURL(ready.thumb),
        part,
      },
    }));
  }

  private async drop(parcel: Parcel): Promise<void> {
    this.parcels = this.parcels.filter((one) => one.id !== parcel.id);
    const thumb = this.pending()[parcel.slot]?.thumb;
    this.pending.update((pending) =>
      Object.fromEntries(Object.entries(pending).filter(([slot]) => slot !== parcel.slot)),
    );
    // The picture is still on the screen while the new view is painted.
    if (thumb) setTimeout(() => URL.revokeObjectURL(thumb), 5_000);
    await this.shelf.remove(parcel.id);
  }
}
