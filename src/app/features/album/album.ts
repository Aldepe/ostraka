import { Component, computed, inject } from '@angular/core';
import type { EntryView } from '@game/view';
import { Game } from '../../core/game';
import { Viewer } from '../../core/viewer';
import { dayName } from '../../core/words';
import { Band } from '../../shared/band';
import { Lettering } from '../../shared/lettering';
import { Picture } from '../../shared/picture';

/** Everything that can already be seen, day by day. Whose it is is read when it is opened. */
@Component({
  selector: 'app-album',
  imports: [Band, Lettering, Picture],
  template: `
    <app-band name="meander" [height]="18" />
    <h1 class="hidden">Álbum</h1>
    @for (day of days(); track day.name) {
      <h2><app-lettering [lines]="[day.name.toUpperCase()]" [size]="20" [weight]="1.7" /></h2>
      <ul>
        @for (entry of day.entries; track entry.id) {
          <li>
            <button type="button" (click)="viewer.open([entry])">
              <app-picture [entry]="entry" [small]="true" />
            </button>
          </li>
        }
      </ul>
    } @empty {
      <p>aún no hay fotos</p>
    }
  `,
  styles: `
    :host {
      display: block;
      padding-bottom: 24px;
    }
    h2 {
      padding: 24px 20px 12px;
    }
    ul {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 5px;
      padding: 5px;
      margin: 0 16px;
      background: var(--glaze);
    }
    button {
      display: block;
      width: 100%;
      aspect-ratio: 1;
      overflow: hidden;
    }
    app-picture {
      height: 100%;
      min-height: 0;
    }
    p {
      padding: 80px var(--side);
      font-size: 23px;
      text-align: center;
    }
  `,
})
export class Album {
  private readonly game = inject(Game);
  protected readonly viewer = inject(Viewer);

  protected readonly days = computed(() => {
    const view = this.game.view();
    const dates = new Map<number, EntryView[]>();
    for (const entry of view?.album ?? []) {
      const stage = view?.stages.filter((one) => one.opensAt <= entry.at).at(-1)?.n ?? 1;
      dates.set(stage, [...(dates.get(stage) ?? []), entry]);
    }
    return [...dates].map(([n, entries]) => ({
      name: dayName(view?.stages.find((stage) => stage.n === n)?.date ?? ''),
      entries,
    }));
  });
}
