import {
  afterNextRender,
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import type { EntryView } from '@game/view';
import { Game } from '../../core/game';
import { collage } from '../../draw/collage';
import { onBeat } from '../../draw/loop';
import { Vase, type Loaded } from '../../draw/vase';
import { Band } from '../../shared/band';

/** The whole trip painted around a vase, that turns with the finger. */
@Component({
  selector: 'app-amphora',
  imports: [Band],
  template: `
    <app-band name="meander" [height]="18" />
    <h1 class="hidden">Collage final</h1>
    <canvas
      #canvas
      width="780"
      height="1100"
      role="img"
      aria-label="Ánfora con las fotos del viaje pintadas alrededor"
      (pointerdown)="grab($event)"
      (pointermove)="vase?.pull($event.clientX, $event.timeStamp)"
      (pointerup)="vase?.release()"
      (pointercancel)="vase?.release()"
    ></canvas>
    <p>{{ text() }}</p>
    @if (pictures().length > 0) {
      <button type="button" class="action" [disabled]="isMaking()" (click)="keep()">
        {{ isMaking() ? 'pintando' : 'guardar el collage' }}
      </button>
    }
    <app-band class="foot" name="rays" [height]="28" />
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      min-height: 100%;
    }
    canvas {
      width: 100%;
      max-height: calc(100dvh - 270px);
      object-fit: contain;
      margin: 14px 0 0;
      touch-action: pan-y;
      cursor: grab;
    }
    p {
      padding: 6px var(--side) 14px;
      text-align: center;
      text-wrap: balance;
    }
    .action {
      width: calc(100% - 2 * var(--side));
      margin: 0 var(--side) 20px;
    }
    .foot {
      margin-top: auto;
      margin-bottom: -1px;
    }
  `,
})
export class Amphora {
  private readonly game = inject(Game);
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  protected readonly isMaking = signal(false);
  protected readonly pictures = signal<Loaded[]>([]);
  protected vase: Vase | undefined;
  /** The collage once it is painted, so that a second touch does not wait for it. */
  private file: File | null = null;
  private readonly isReady = signal(false);

  private readonly entries = computed(() => this.game.view()?.album ?? [], {
    equal: (a, b) => a.map((one) => one.id).join() === b.map((one) => one.id).join(),
  });
  protected readonly text = computed(() => {
    const photos = this.entries().filter((entry) => entry.media === 'photo').length;
    const videos = this.entries().length - photos;
    if (photos + videos === 0) return 'vacía. cuando subáis algo sale pintado aquí';
    return `${count(photos, 'foto')} y ${count(videos, 'vídeo')}. gírala con el dedo`;
  });

  constructor() {
    const gone = inject(DestroyRef);
    afterNextRender(() => {
      const canvas = this.canvas().nativeElement;
      this.vase = new Vase(canvas);
      this.vase.dress([]);
      gone.onDestroy(onBeat(canvas, (seconds) => this.vase?.step(seconds)));
      this.isReady.set(true);
    });
    effect((onCleanup) => {
      if (!this.isReady()) return;
      let isCurrent = true;
      onCleanup(() => (isCurrent = false));
      // The oldest first, so the trip is told in order.
      void Promise.all([...this.entries()].reverse().map((entry) => this.load(entry))).then(
        (loaded) => {
          if (!isCurrent) return;
          const pictures = loaded.filter((one) => one !== null);
          this.pictures.set(pictures);
          this.file = null;
          this.vase?.dress(pictures);
        },
      );
    });
  }

  protected grab(event: PointerEvent): void {
    this.canvas().nativeElement.setPointerCapture(event.pointerId);
    this.vase?.grab(event.clientX, event.timeStamp);
  }

  /** On a phone it opens the menu to share or keep it, and elsewhere it is downloaded. */
  protected async keep(): Promise<void> {
    this.isMaking.set(true);
    try {
      this.file ??= await this.paint();
      const file = this.file;
      if (!file) return;
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file] }).catch((error: Error) => {
          // Closing the menu is not a failure. Forgetting the touch because painting took long is another thing.
          if (error.name === 'NotAllowedError') this.game.tell('ya está. toca otra vez');
        });
        return;
      }
      const link = document.createElement('a');
      link.href = URL.createObjectURL(file);
      link.download = file.name;
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
    } finally {
      this.isMaking.set(false);
    }
  }

  private async paint(): Promise<File | null> {
    const blob = await collage(this.game.view()?.title ?? '', this.pictures());
    return blob && new File([blob], 'collage.jpg', { type: 'image/jpeg' });
  }

  private async load(entry: EntryView): Promise<Loaded | null> {
    try {
      const image = new Image();
      image.crossOrigin = 'anonymous';
      image.src = await this.game.address(entry, 'thumb');
      await image.decode();
      return { image, width: image.naturalWidth, height: image.naturalHeight };
    } catch {
      return null;
    }
  }
}

const count = (n: number, what: string) => `${n} ${what}${n === 1 ? '' : 's'}`;
