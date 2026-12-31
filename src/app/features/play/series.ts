import { Component, computed, inject, input, linkedSignal } from '@angular/core';
import { Game } from '../../core/game';
import { dayName } from '../../core/words';
import { Band } from '../../shared/band';
import { Lettering } from '../../shared/lettering';
import { Picture } from '../../shared/picture';
import { asEntry, Copy } from './copy';

/** The game that has a new picture every day. The one of today first, and the others within reach. */
@Component({
  selector: 'app-series',
  imports: [Band, Copy, Lettering, Picture],
  template: `
    <app-band name="meander" [height]="18" />
    @if (shown(); as one) {
      <h1><app-lettering [lines]="one.title" [size]="size()" [weight]="1.6" [painted]="true" /></h1>
      <app-copy [challenge]="one" />
      @if (days().length > 1) {
        <div role="group" aria-label="Días">
          @for (day of days(); track day.id) {
            <button
              type="button"
              [attr.aria-label]="day.name"
              [attr.aria-pressed]="day.id === one.id"
              (click)="chosen.set(day.id)"
            >
              <app-picture [entry]="day.picture" [small]="true" />
            </button>
          }
        </div>
      }
    }
    <app-band class="foot" name="rays" [height]="28" />
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
    }
    h1 {
      padding: 24px 20px 16px;
    }
    div {
      display: grid;
      grid-template-columns: repeat(7, 1fr);
      gap: 5px;
      padding: 30px 22px 26px;
    }
    button {
      aspect-ratio: 1;
      overflow: hidden;
      border: 3px solid var(--glaze);
    }
    [aria-pressed='true'] {
      border-color: var(--white);
      box-shadow: 0 0 0 2px var(--glaze);
    }
    app-picture {
      height: 100%;
    }
    .foot {
      margin-top: auto;
      margin-bottom: -1px;
    }
  `,
})
export class Series {
  private readonly game = inject(Game);
  /** Comes from the address. */
  readonly key = input.required<string>();

  private readonly all = computed(() =>
    (this.game.view()?.stages ?? []).flatMap(({ date, challenges }) =>
      challenges.filter((one) => one.series === this.key()).map((one) => ({ date, one })),
    ),
  );
  protected readonly chosen = linkedSignal(() => this.all().at(-1)?.one.id);
  protected readonly shown = computed(
    () => this.all().find(({ one }) => one.id === this.chosen())?.one,
  );
  protected readonly size = computed(() =>
    Math.max(...(this.shown()?.title ?? []).map((line) => line.length), 0) > 14 ? 24 : 30,
  );
  protected readonly days = computed(() =>
    this.all().flatMap(({ date, one }) => {
      const picture = one.slots.find((slot) => slot.entry)?.entry ?? asEntry(one.model);
      return picture ? [{ id: one.id, name: dayName(date), picture }] : [];
    }),
  );
}
