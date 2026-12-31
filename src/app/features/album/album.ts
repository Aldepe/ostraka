import { Component, computed, inject } from '@angular/core';
import type { EntryView } from '@game/view';
import { Game } from '../../core/game';
import { Viewer } from '../../core/viewer';
import { dayName } from '../../core/words';
import { Band } from '../../shared/band';
import { Lettering } from '../../shared/lettering';
import { Picture } from '../../shared/picture';

/** Everything that has been sent and can already be seen, day by day. */
@Component({
  selector: 'app-album',
  imports: [Band, Lettering, Picture],
  template: `
    <app-band name="tongues" [height]="16" />
    <h1 class="hidden">Álbum</h1>
    @for (day of days(); track day.date) {
      <h2><app-lettering [lines]="[day.name.toUpperCase()]" [size]="20" /></h2>
      <ul>
        @for (entry of day.entries; track entry.id) {
          <li [class.wide]="$index % 3 === 0">
            <button type="button" (click)="viewer.open(entry)">
              <app-picture [entry]="entry" />
            </button>
            <p>
              <b>{{ game.name(entry.by) }}</b>
              @if (entry.remark) {
                <span>{{ entry.remark }}</span>
              }
            </p>
          </li>
        }
      </ul>
    } @empty {
      <p class="none">aún no hay fotos. alguien tiene que ser el primero en hacer el ridículo</p>
    }
  `,
  styles: `
    :host {
      display: block;
      padding-bottom: 20px;
    }
    h2 {
      padding: 22px 20px 8px;
    }
    ul {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 6px;
      margin: 0 20px;
      padding: 6px;
      background: var(--glaze);
      color: var(--white);
    }
    .wide {
      grid-column: 1 / -1;
    }
    li > button {
      width: 100%;
      aspect-ratio: 1;
    }
    .wide > button {
      aspect-ratio: 4 / 3;
    }
    app-picture {
      width: 100%;
      height: 100%;
    }
    li p {
      padding: 6px 5px 7px;
      font-size: 17.5px;
      line-height: 1.22;
    }
    li p span {
      padding-left: 6px;
    }
    .none {
      padding: 60px var(--side);
      font-size: 22px;
      text-align: center;
      text-wrap: balance;
    }
  `,
})
export class Album {
  protected readonly game = inject(Game);
  protected readonly viewer = inject(Viewer);

  protected readonly days = computed(() => {
    const view = this.game.view();
    const dates = new Map<number, EntryView[]>();
    for (const entry of view?.album ?? []) {
      const stage = view?.stages.filter((one) => one.opensAt <= entry.at).at(-1)?.n ?? 0;
      dates.set(stage, [...(dates.get(stage) ?? []), entry]);
    }
    return [...dates].map(([n, entries]) => {
      const date = view?.stages.find((stage) => stage.n === n)?.date ?? '';
      return { date, name: date ? dayName(date) : '', entries };
    });
  });
}
