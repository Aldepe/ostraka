import { Component, computed, inject } from '@angular/core';
import { Game } from '../../core/game';
import { dayName } from '../../core/words';
import { Lettering } from '../../shared/lettering';

/** The days of the trip. The ones that have not arrived cannot be opened. */
@Component({
  selector: 'app-days',
  imports: [Lettering],
  template: `
    @for (day of days(); track day.n) {
      <button
        type="button"
        [class.over]="day.isOver"
        [class.here]="day.isHere"
        [attr.aria-current]="day.isHere ? 'date' : null"
        [attr.aria-label]="day.name"
        [disabled]="day.isLocked"
        (click)="game.look(day.n)"
      >
        <app-lettering [lines]="[day.number]" [size]="14" [weight]="2" aria-hidden="true" />
      </button>
    }
  `,
  host: { role: 'group', 'aria-label': 'Días' },
  styles: `
    :host {
      display: flex;
      gap: 5px;
      padding: 0 20px 7px;
    }
    button {
      flex: 1;
      height: 44px;
      display: grid;
      place-items: center;
      border: 2px solid var(--glaze);
    }
    .over {
      background: var(--glaze);
      color: var(--clay);
    }
    .here {
      background: var(--white);
      color: var(--purple);
    }
    :disabled {
      cursor: default;
      opacity: 0.55;
    }
  `,
})
export class Days {
  protected readonly game = inject(Game);

  protected readonly days = computed(() => {
    const view = this.game.view();
    const here = this.game.stage()?.n;
    return (view?.stages ?? []).map(({ n, date, state }) => ({
      n,
      name: dayName(date),
      number: String(Number(date.slice(-2))),
      isHere: n === here,
      isLocked: state === 'locked',
      isOver: state !== 'locked' && n !== here,
    }));
  });
}
