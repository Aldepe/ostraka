import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { Challenge } from '@game/view';
import { Game } from '../../core/game';
import { dayName } from '../../core/words';
import { Lettering } from '../../shared/lettering';
import { Picture } from '../../shared/picture';
import { asEntry } from './model';

/** The other days of a challenge that comes back every day. */
@Component({
  selector: 'app-past',
  imports: [Lettering, Picture, RouterLink],
  template: `
    @if (others().length > 0) {
      <h2><app-lettering [lines]="['LOS OTROS DÍAS']" [size]="15" [weight]="1.9" /></h2>
      <ul>
        @for (one of others(); track one.id) {
          <li>
            <a [routerLink]="['/reto', one.id]">
              <span class="shot">
                @if (one.entry; as entry) {
                  <app-picture [entry]="entry" [small]="true" />
                }
              </span>
              <span>
                <b>{{ one.title }}</b>
                <small>{{ one.day }}, {{ one.status }}</small>
              </span>
            </a>
          </li>
        }
      </ul>
    }
  `,
  styles: `
    :host {
      display: block;
    }
    h2 {
      width: fit-content;
      padding: 24px var(--side) 8px;
    }
    ul {
      margin: 0 var(--side);
    }
    a {
      display: grid;
      grid-template-columns: 58px 1fr;
      align-items: center;
      gap: 13px;
      padding: 7px 0 8px;
      border-top: 2px solid var(--glaze);
      color: inherit;
      line-height: 1.2;
      text-decoration: none;
    }
    .shot {
      height: 58px;
      background: var(--glaze);
    }
    app-picture {
      height: 100%;
    }
    b,
    small {
      display: block;
    }
    small {
      font-size: 17px;
    }
  `,
})
export class Past {
  private readonly game = inject(Game);
  readonly challenge = input.required<Challenge>();

  protected readonly others = computed(() => {
    const { series, id } = this.challenge();
    if (!series) return [];
    const stages = this.game.view()?.stages ?? [];
    return stages
      .flatMap(({ date, challenges }) => challenges.map((one) => ({ date, one })))
      .filter(({ one }) => one.series?.key === series.key && one.id !== id)
      .reverse()
      .map(({ date, one }) => ({
        id: one.id,
        day: dayName(date),
        title: one.title.join(' ').toLowerCase(),
        status: this.game.status(one).text,
        // Without a copy, at least the picture that had to be copied.
        entry:
          one.slots.find((slot) => slot.entry)?.entry ?? (one.model ? asEntry(one.model) : null),
      }));
  });
}
