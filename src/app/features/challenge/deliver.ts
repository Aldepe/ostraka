import { Component, computed, effect, inject, signal } from '@angular/core';
import { Delivery } from '../../core/delivery';
import { Game } from '../../core/game';
import { TROUBLES } from '../../core/words';
import { Lettering } from '../../shared/lettering';
import { Person } from '../../shared/person';
import { Sheet } from '../../shared/sheet';

/** The last look at a photo or a video before sending it, and who can be seen in it. */
@Component({
  selector: 'app-deliver',
  imports: [Lettering, Person, Sheet],
  template: `
    <app-sheet [open]="delivery.slot() !== null" label="Subir" (closed)="delivery.stop()">
      @if (delivery.trouble(); as trouble) {
        <h2><app-lettering [lines]="['NO VALE']" [size]="24" /></h2>
        <p>{{ troubles[trouble] }}</p>
        <button type="button" class="action" (click)="again()">elegir otro</button>
      } @else if (preview(); as src) {
        <img [src]="src" alt="Lo que vas a subir" />
        <fieldset>
          <legend>¿Quién sale?</legend>
          <div class="people">
            @for (player of game.view()?.players; track player.key) {
              <button
                type="button"
                [attr.aria-pressed]="people().includes(player.key)"
                (click)="toggle(player.key)"
              >
                <app-person [player]="player.key" />
                {{ player.name }}
              </button>
            }
          </div>
          <p class="small">Quien salga la puede borrar cuando quiera.</p>
        </fieldset>
        <button type="button" class="action" (click)="delivery.send(people())">subir</button>
        <button type="button" class="link" (click)="again()">elegir otra</button>
      } @else {
        <p role="status">preparando</p>
      }
    </app-sheet>
  `,
  styles: `
    img {
      width: 100%;
      max-height: 40dvh;
      object-fit: contain;
      background: var(--glaze);
      border: 6px solid var(--glaze);
    }
    p {
      padding: 14px 0 18px;
      text-wrap: pretty;
    }
    fieldset {
      margin: 0;
      padding: 14px 0 0;
      border: 0;
    }
    legend {
      padding: 0;
      font-weight: 700;
    }
    .people {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 6px;
      padding-top: 8px;
    }
    .people button {
      padding: 4px 2px 8px;
      border: 2.5px solid var(--glaze);
      font-size: 17px;
    }
    .people [aria-pressed='true'] {
      background: var(--glaze);
      color: var(--white);
      --ground: var(--glaze);
    }
    .small {
      padding: 8px 0 16px;
      font-size: 16.5px;
    }
    .link {
      display: block;
      margin: 6px auto 0;
      padding: 0 12px;
    }
  `,
})
export class Deliver {
  protected readonly delivery = inject(Delivery);
  protected readonly game = inject(Game);
  protected readonly troubles = TROUBLES;
  protected readonly people = signal<string[]>([]);
  protected readonly preview = signal<string | null>(null);
  private readonly ready = computed(() => this.delivery.ready());

  constructor() {
    effect((onCleanup) => {
      const ready = this.ready();
      const address = ready ? URL.createObjectURL(ready.thumb) : null;
      this.preview.set(address);
      this.people.set([]);
      if (address) onCleanup(() => URL.revokeObjectURL(address));
    });
  }

  protected toggle(player: string): void {
    this.people.update((people) =>
      people.includes(player) ? people.filter((one) => one !== player) : [...people, player],
    );
  }

  protected again(): void {
    const slot = this.delivery.slot();
    if (slot) this.delivery.start(slot);
  }
}
