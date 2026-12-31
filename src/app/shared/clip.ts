import { Component, effect, inject, input, linkedSignal } from '@angular/core';
import type { EntryView } from '@game/view';
import { Game } from '../core/game';
import { Slips } from '../core/slips';
import { Caption } from './caption';
import { Picture } from './picture';

/** A video that starts when it is touched, with the title that the game gave it. */
@Component({
  selector: 'app-clip',
  imports: [Caption, Picture],
  template: `
    @if (addresses(); as open) {
      <video
        [src]="open.video"
        [poster]="open.picture"
        controls
        autoplay
        playsinline
        (error)="failed($event)"
      ></video>
      @if (entry().caption; as caption) {
        <app-caption>{{ caption }}</app-caption>
      }
    } @else {
      <button type="button" aria-label="Ver el vídeo" [disabled]="isLost()" (click)="play()">
        <app-picture [entry]="entry()" />
      </button>
    }
    @if (isLost()) {
      <p class="lost">este vídeo no se deja ver</p>
    }
  `,
  styles: `
    :host {
      display: block;
      position: relative;
      background: var(--glaze);
    }
    button,
    app-picture,
    video {
      width: 100%;
      height: 100%;
      min-height: 120px;
    }
    video {
      object-fit: contain;
    }
    .lost {
      padding: 6px 10px;
      font-size: 16px;
      color: var(--dusk);
    }
  `,
})
export class Clip {
  private readonly game = inject(Game);
  private readonly slips = inject(Slips);
  readonly entry = input.required<EntryView>();
  /** Plays without waiting for another touch. */
  readonly starts = input(false);

  private readonly id = () => this.entry().id;
  /** The picture stays in front of a video that the phone does not start by itself. */
  protected readonly addresses = linkedSignal<string, { video: string; picture: string } | null>({
    source: this.id,
    computation: () => null,
  });
  protected readonly isLost = linkedSignal<string, boolean>({
    source: this.id,
    computation: () => false,
  });

  constructor() {
    effect(() => {
      this.id();
      if (this.starts()) void this.play();
    });
  }

  protected async play(): Promise<void> {
    try {
      const entry = this.entry();
      const [video, picture] = await Promise.all([
        this.game.address(entry, 'full'),
        this.game.address(entry, 'thumb').catch(() => ''),
      ]);
      if (entry.id === this.id()) this.addresses.set({ video, picture });
    } catch {
      this.isLost.set(true);
    }
  }

  protected failed(event: Event): void {
    const { code, message } = (event.target as HTMLVideoElement).error ?? {};
    this.slips.note(new Error(`${code} ${message}`), 'clip');
    this.addresses.set(null);
    this.isLost.set(true);
  }
}
