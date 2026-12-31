import { Component, effect, inject, input, linkedSignal } from '@angular/core';
import type { EntryView } from '@game/view';
import { Game } from '../core/game';
import { Caption } from './caption';
import { Picture } from './picture';

/** A video that starts when it is touched, with the title that the game gave it. */
@Component({
  selector: 'app-clip',
  imports: [Caption, Picture],
  template: `
    @if (address(); as src) {
      <video [src]="src" controls autoplay playsinline (error)="failed()"></video>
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
  readonly entry = input.required<EntryView>();
  /** Plays without waiting for another touch. */
  readonly starts = input(false);

  private readonly id = () => this.entry().id;
  protected readonly address = linkedSignal<string, string | null>({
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
      this.address.set(await this.game.address(this.entry(), 'full'));
    } catch {
      this.isLost.set(true);
    }
  }

  protected failed(): void {
    this.address.set(null);
    this.isLost.set(true);
  }
}
