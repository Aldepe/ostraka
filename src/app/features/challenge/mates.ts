import { Component, computed, inject, input } from '@angular/core';
import type { Challenge, SlotView } from '@game/view';
import { Game } from '../../core/game';
import { Viewer } from '../../core/viewer';
import { Lettering } from '../../shared/lettering';
import { Person } from '../../shared/person';
import { Picture } from '../../shared/picture';

/** How each one is going, when everybody has something of their own to deliver. */
@Component({
  selector: 'app-mates',
  imports: [Lettering, Person, Picture],
  template: `
    @if (mates().length > 0) {
      <h2><app-lettering [lines]="['CÓMO VAIS']" [size]="15" [weight]="1.9" /></h2>
      <ul>
        @for (mate of mates(); track mate.key) {
          <li [class.done]="mate.isDone">
            @if (mate.entry; as entry) {
              <button type="button" (click)="viewer.open(entry)">
                <app-picture [entry]="entry" [small]="true" />
              </button>
            } @else {
              <span class="figure"
                ><app-person [player]="mate.key" [clip]="mate.isDone ? 'cheer' : 'stand'"
              /></span>
            }
            <b>{{ mate.name }}</b>
            <span>{{ mate.isDone ? 'hecho' : mate.count ? mate.count : 'falta' }}</span>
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
      padding: 22px var(--side) 8px;
    }
    ul {
      display: grid;
      grid-auto-flow: column;
      grid-auto-columns: minmax(0, 1fr);
      gap: 5px;
      margin: 0 var(--side);
    }
    li {
      display: flex;
      flex-direction: column;
      min-width: 0;
      text-align: center;
      line-height: 1.2;
    }
    li > button,
    .figure {
      display: grid;
      place-items: center;
      width: 100%;
      height: 84px;
      margin-bottom: 4px;
      overflow: hidden;
      border: 2.5px solid var(--glaze);
    }
    app-picture {
      width: 100%;
      height: 100%;
      min-height: 0;
    }
    app-person {
      width: 44px;
    }
    .done .figure {
      --ground: var(--glaze);
      background: var(--glaze);
      color: var(--clay);
    }
    li > span:last-child {
      font-size: 16px;
    }
  `,
})
export class Mates {
  private readonly game = inject(Game);
  protected readonly viewer = inject(Viewer);
  readonly challenge = input.required<Challenge>();

  protected readonly mates = computed(() => {
    const players = new Map<string, SlotView[]>();
    for (const slot of this.challenge().slots) {
      if (slot.owner) players.set(slot.owner, [...(players.get(slot.owner) ?? []), slot]);
    }
    return [...players].map(([key, slots]) => {
      const done = slots.filter((slot) => slot.delivered);
      return {
        key,
        name: this.game.name(key),
        isDone: done.length === slots.length,
        count: done.length > 0 ? `${done.length} de ${slots.length}` : '',
        entry: slots.find((slot) => slot.entry)?.entry ?? null,
      };
    });
  });
}
