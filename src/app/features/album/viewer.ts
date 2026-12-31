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

/**
 * Photos or a video over everything. A touch brings a photo closer, and then it moves with the finger. What can
 * be voted is voted from here.
 */
@Component({
  selector: 'app-viewer',
  imports: [Clip],
  template: `
    <dialog #dialog aria-label="Foto" (close)="viewer.close()">
      @if (viewer.shown(); as shown) {
        <div class="stage" #stage [class.near]="isNear()">
          @for (entry of shown.entries; track entry.id) {
            @if (entry.media === 'video') {
              <app-clip [entry]="entry" [starts]="true" />
            } @else if (addresses.value()?.[entry.id]; as address) {
              <button
                type="button"
                class="photo"
                [style.max-height.%]="100 / shown.entries.length"
                [attr.aria-label]="isNear() ? 'Alejar' : 'Acercar'"
                (click)="zoom($event)"
              >
                <img [src]="address" alt="" />
              </button>
            } @else {
              <p>{{ addresses.error() ? 'no se ve. prueba con más cobertura' : 'cargando' }}</p>
            }
          }
        </div>
        <footer>
          @if (words(); as text) {
            <p>{{ text }}</p>
          }
          @if (shown.ballot; as ballot) {
            @if (!ballot.isOwn) {
              <button type="button" class="action" [disabled]="game.busy()" (click)="vote()">
                votar {{ shown.entries[0].media === 'video' ? 'este' : 'esta' }}
              </button>
            }
          } @else if (shown.entries[0].challenge) {
            <button
              type="button"
              class="link"
              [disabled]="game.busy()"
              (click)="remove(shown.entries[0].id)"
            >
              {{ isSure() ? 'sí, borrar para los cuatro' : 'borrar' }}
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
      gap: 6px;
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
      max-height: none !important;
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
      justify-content: space-between;
      align-items: center;
      gap: 0 18px;
      padding: 10px 22px calc(8px + var(--bottom));
    }
    footer p {
      flex: 1 1 100%;
      font-size: 21px;
      line-height: 1.25;
      text-align: center;
    }
    .action {
      flex: 1 1 100%;
      min-height: 62px;
      margin-top: 8px;
      background: var(--white);
      color: var(--glaze);
      font-size: 23px;
    }
    .action::after {
      border-color: var(--glaze);
    }
    .link:last-child:nth-child(2),
    .link:only-of-type {
      margin-left: auto;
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

  protected readonly addresses = resource({
    params: () => this.viewer.shown()?.entries.filter((entry) => entry.media === 'photo'),
    loader: async ({ params }) => {
      const all = params.map(async (entry) => [entry.id, await this.game.address(entry, 'full')]);
      return Object.fromEntries((await Promise.all(all)) as [string, string][]);
    },
  });
  /** Whose it is and what they wrote. In a blind vote it does not say whose. */
  protected readonly words = computed(() => {
    const [entry] = this.viewer.shown()?.entries ?? [];
    return [entry?.by && this.game.name(entry.by), entry?.title].filter(Boolean).join(': ');
  });

  constructor() {
    effect(() => {
      const dialog = this.dialog().nativeElement;
      const isOpen = this.viewer.shown() !== null;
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
        photo.offsetLeft + photo.offsetWidth * x - stage.clientWidth / 2,
        photo.offsetTop + photo.offsetHeight * y - stage.clientHeight / 2,
      );
    });
  }

  protected async vote(): Promise<void> {
    const ballot = this.viewer.shown()?.ballot;
    if (!ballot) return;
    const { challenge, option } = ballot;
    if (await this.game.act({ do: 'vote', challenge, choice: option })) this.viewer.close();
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
