import { Component, computed, inject, input, output, resource, signal } from '@angular/core';
import type { EntryView } from '@game/view';
import { Game } from '../core/game';
import { Caption } from './caption';
import { Lettering } from './lettering';

/** A photo, or the first moment of a video. */
@Component({
  selector: 'app-picture',
  imports: [Caption, Lettering],
  template: `
    @if (failed()) {
      <span class="lost"><app-lettering [lines]="['?']" [size]="26" /><span>no se ve</span></span>
    } @else if (address.hasValue()) {
      <img
        [src]="address.value()"
        [alt]="alt() || named()"
        decoding="async"
        (load)="measure($event)"
        (error)="broken.set(true)"
      />
    } @else {
      <span class="wait"></span>
    }
    @if (entry().media === 'video' && !failed()) {
      <svg class="play" viewBox="0 0 40 40" aria-hidden="true"><path d="M8,5L34,20L8,35Z" /></svg>
    }
    @if (!small() && entry().caption; as caption) {
      <app-caption>{{ caption }}</app-caption>
    }
  `,
  host: { '[class.whole]': 'whole()' },
  styles: `
    :host {
      display: block;
      position: relative;
      overflow: hidden;
      background: var(--glaze);
    }
    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
    :host(.whole) img {
      height: auto;
      max-height: 62dvh;
      object-fit: contain;
    }
    .wait,
    .lost {
      display: grid;
      place-content: center;
      width: 100%;
      height: 100%;
      min-height: 60px;
      font-size: 15px;
      text-align: center;
      color: var(--dusk);
    }
    .wait {
      background: linear-gradient(100deg, #0000 30%, #d9722b33 50%, #0000 70%) 0 0 / 300% 100%;
      animation: wait 1.4s linear infinite;
    }
    @keyframes wait {
      from {
        background-position: 100% 0;
      }
      to {
        background-position: 0 0;
      }
    }
    .play {
      position: absolute;
      inset: 0;
      width: 34%;
      max-width: 58px;
      margin: auto;
      fill: var(--white);
      stroke: var(--glaze);
      stroke-width: 3;
      stroke-linejoin: round;
    }
  `,
})
export class Picture {
  private readonly game = inject(Game);
  readonly entry = input.required<EntryView>();
  /** Too small to read anything over it. */
  readonly small = input(false);
  /** With nothing cut, as tall as it needs. */
  readonly whole = input(false);
  /** What is in it, when somebody has written it. */
  readonly alt = input('');
  /** How wide it is for each unit of height, as soon as it is known. */
  readonly measured = output<number>();

  protected readonly broken = signal(false);
  protected readonly address = resource({
    params: () => this.entry().id,
    loader: () => this.game.address(this.entry(), 'thumb'),
  });
  protected readonly failed = computed(() => this.broken() || this.address.error() !== undefined);
  protected readonly named = computed(() => {
    const { media, by } = this.entry();
    const what = media === 'photo' ? 'Foto' : 'Vídeo';
    return by ? `${what} de ${this.game.name(by)}` : what;
  });

  protected measure(event: Event): void {
    const { naturalWidth, naturalHeight } = event.target as HTMLImageElement;
    if (naturalHeight > 0) this.measured.emit(naturalWidth / naturalHeight);
  }
}
