import { Component, computed, inject, input } from '@angular/core';
import type { Challenge } from '@game/view';
import { Game } from '../../core/game';
import { waitingFor } from '../../core/todo';
import { Person } from '../../shared/person';

/** The four, in black once they have done their part. It says who is missing without a word. */
@Component({
  selector: 'app-friends',
  imports: [Person],
  template: `
    @if (friends().length > 0) {
      <ul>
        @for (friend of friends(); track friend.key) {
          <li [class.done]="friend.isDone">
            <app-person [player]="friend.key" [clip]="friend.isDone ? 'cheer' : 'stand'" />
            <span
              >{{ friend.name
              }}<span class="hidden">{{ friend.isDone ? ', hecho' : ', falta' }}</span></span
            >
            @if (friend.caught) {
              <b>pillado {{ friend.caught }}</b>
            }
          </li>
        }
      </ul>
    }
  `,
  styles: `
    :host {
      display: block;
    }
    ul {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 6px;
      padding: 26px 22px 0;
    }
    li {
      text-align: center;
      font-size: 17px;
      line-height: 1.2;
    }
    app-person {
      display: grid;
      justify-items: center;
      margin-bottom: 4px;
      padding: 4px 18%;
      border: 2.5px solid var(--glaze);
    }
    .done app-person {
      background: var(--glaze);
      color: var(--clay);
      --ground: var(--glaze);
    }
    b {
      display: block;
    }
  `,
})
export class Friends {
  private readonly game = inject(Game);
  readonly challenge = input.required<Challenge>();

  protected readonly friends = computed(() => {
    const players = this.game.view()?.players.map((one) => one.key) ?? [];
    const log = this.challenge().pointing?.log ?? [];
    return [...waitingFor(this.challenge(), players)].map(([key, isDone]) => ({
      key,
      isDone,
      name: this.game.name(key),
      caught: log.filter((one) => one.who === key).length,
    }));
  });
}
