import {
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  resource,
  signal,
  viewChild,
} from '@angular/core';
import { Game } from '../../core/game';
import { Viewer as Open } from '../../core/viewer';
import { Clip } from '../../shared/clip';

/** A photo or a video over everything. A touch brings the photo closer, and then it moves with the finger. */
@Component({
  selector: 'app-viewer',
  imports: [Clip],
  template: `
    <dialog #dialog aria-label="Foto" (close)="viewer.close()">
      @if (viewer.entry(); as entry) {
        <div class="stage" #stage [class.near]="isNear()">
          @if (entry.media === 'video') {
            <app-clip [entry]="entry" [starts]="true" />
          } @else if (address.hasValue()) {
            <button
              type="button"
              class="photo"
              [attr.aria-label]="isNear() ? 'Alejar' : 'Acercar'"
              (click)="zoom($event)"
            >
              <img [src]="address.value()" alt="" />
            </button>
          } @else {
            <p>{{ address.error() ? 'no se ve. prueba con más cobertura' : 'cargando' }}</p>
          }
        </div>
        <footer>
          <p>
            @if (entry.by) {
              <b>{{ game.name(entry.by) }}.</b>
            }
            {{ entry.remark }}
          </p>
          @if (entry.canRemove) {
            <button type="button" class="link" (click)="remove(entry.id)">
              {{ isSure() ? 'sí, borrarla para los cuatro' : 'borrar' }}
            </button>
          }
          <button type="button" class="link" (click)="viewer.close()">cerrar</button>
        </footer>
      }
    </dialog>
  `,
  styles: `
    dialog {
      width: 100%;
      max-width: 100%;
      height: 100dvh;
      max-height: 100dvh;
      background: var(--glaze);
      color: var(--white);
    }
    dialog[open] {
      display: grid;
      grid-template-rows: minmax(0, 1fr) auto;
    }
    .stage {
      display: grid;
      place-items: center;
      overflow: auto;
      overscroll-behavior: contain;
      padding-top: var(--top);
    }
    .photo {
      display: grid;
      place-items: center;
      width: 100%;
      height: 100%;
      min-height: 0;
      cursor: zoom-in;
    }
    img {
      max-height: 100%;
      min-height: 0;
      object-fit: contain;
    }
    .near {
      place-items: start;
    }
    .near .photo {
      display: block;
      width: 320%;
      height: auto;
      cursor: zoom-out;
    }
    .near img {
      width: 100%;
      max-height: none;
    }
    app-clip {
      width: 100%;
      height: 100%;
    }
    footer {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 0 18px;
      padding: 8px 20px calc(8px + var(--bottom));
    }
    footer p {
      flex: 1 1 100%;
      line-height: 1.25;
    }
  `,
})
export class PictureViewer {
  protected readonly viewer = inject(Open);
  protected readonly game = inject(Game);
  protected readonly isNear = signal(false);
  protected readonly isSure = signal(false);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  private readonly stage = viewChild<ElementRef<HTMLElement>>('stage');

  private readonly photo = computed(() => {
    const entry = this.viewer.entry();
    return entry?.media === 'photo' ? entry : undefined;
  });
  protected readonly address = resource({
    params: () => this.photo(),
    loader: ({ params }) => this.game.address(params, 'full'),
  });

  constructor() {
    effect(() => {
      const dialog = this.dialog().nativeElement;
      const isOpen = this.viewer.entry() !== null;
      this.isNear.set(false);
      this.isSure.set(false);
      if (isOpen && !dialog.open) dialog.showModal();
      if (!isOpen && dialog.open) dialog.close();
    });
  }

  protected zoom(event: MouseEvent): void {
    const photo = event.currentTarget as HTMLElement;
    const box = (photo.querySelector('img') ?? photo).getBoundingClientRect();
    const [x, y] = [(event.clientX - box.left) / box.width, (event.clientY - box.top) / box.height];
    this.isNear.update((near) => !near);
    setTimeout(() => {
      const stage = this.stage()?.nativeElement;
      stage?.scrollTo(
        photo.offsetWidth * x - stage.clientWidth / 2,
        photo.offsetHeight * y - stage.clientHeight / 2,
      );
    });
  }

  /** It cannot be undone, so it asks twice. */
  protected async remove(entry: string): Promise<void> {
    if (!this.isSure()) {
      this.isSure.set(true);
      return;
    }
    if (await this.game.act({ do: 'remove', entry })) {
      this.viewer.close();
      this.game.tell('borrada');
    }
  }
}
