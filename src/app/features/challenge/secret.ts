import { Component, computed, inject, input, output } from '@angular/core';
import type { Scene } from '@game/scene';
import type { Challenge } from '@game/view';
import { Game } from '../../core/game';
import { Band } from '../../shared/band';
import { Blocks } from '../../shared/blocks';
import { Drawing } from '../../shared/drawing';
import { Lettering } from '../../shared/lettering';

/** The hidden side of the vase: what only this player can read. */
@Component({
  selector: 'app-secret',
  imports: [Band, Blocks, Drawing, Lettering],
  template: `
    @if (challenge().card; as card) {
      <app-drawing [scene]="scene()" />
      <app-band name="chain" [height]="11" />
      <h2><app-lettering [lines]="[card.name ?? card.title]" [size]="24" /></h2>
      @if (card.noteTitle) {
        <h3>{{ card.noteTitle }}</h3>
      }
      @if (card.note) {
        <p [class.big]="!card.target">{{ card.note }}</p>
      }
      @if (card.target; as target) {
        <p class="target">
          <app-lettering [lines]="[game.name(target).toUpperCase()]" [size]="34" [weight]="1.5" />
        </p>
      }
      @if (card.items; as items) {
        <h3>{{ card.itemsTitle }}</h3>
        <ul>
          @for (item of items; track $index) {
            <li>
              <label>
                <input
                  type="checkbox"
                  [checked]="item.done"
                  [disabled]="challenge().state !== 'open'"
                  (change)="tick($index, !item.done)"
                />
                <span>{{ item.text }}</span>
              </label>
            </li>
          }
        </ul>
        <p class="small">marca la que vayas colando</p>
      }
      @for (page of card.pages; track $index) {
        <section>
          <h3>{{ page.title }}</h3>
          <app-blocks [blocks]="page.body" />
        </section>
      }
      <button type="button" class="action" (click)="cover.emit()">taparlo</button>
    }
  `,
  styles: `
    :host {
      display: block;
      padding-bottom: 4px;
    }
    app-drawing {
      width: 66%;
      margin: 0 auto;
    }
    h2 {
      padding: 16px var(--side) 4px;
    }
    p,
    ul,
    section {
      padding: 6px var(--side) 0;
      text-wrap: pretty;
    }
    p {
      text-align: center;
    }
    .big {
      font-size: 24px;
      font-weight: 700;
      line-height: 1.2;
      text-wrap: balance;
    }
    .target {
      padding-top: 12px;
    }
    h3 {
      padding-top: 14px;
      text-align: center;
      font-size: 17px;
    }
    label {
      display: grid;
      grid-template-columns: 32px 1fr;
      gap: 13px;
      align-items: center;
      min-height: 52px;
      padding: 7px 0;
      border-top: 2px solid var(--glaze);
      font-size: 21px;
      font-weight: 700;
      line-height: 1.18;
      cursor: pointer;
    }
    input {
      appearance: none;
      width: 32px;
      height: 32px;
      margin: 0;
      border: 2.5px solid var(--glaze);
      border-radius: 0;
      cursor: pointer;
    }
    input:checked {
      background:
        linear-gradient(45deg, #0000 43%, var(--glaze) 43% 57%, #0000 57%),
        linear-gradient(-45deg, #0000 43%, var(--glaze) 43% 57%, #0000 57%);
    }
    input:checked + span {
      text-decoration: line-through;
      text-decoration-thickness: 2px;
    }
    .small {
      font-size: 16.5px;
    }
    section h3 {
      text-align: left;
      font-size: 20px;
    }
    .action {
      width: calc(100% - 2 * var(--side));
      margin: 20px var(--side) 0;
    }
  `,
})
export class Secret {
  protected readonly game = inject(Game);
  readonly challenge = input.required<Challenge>();
  readonly cover = output();

  protected readonly scene = computed<Scene>(() => ({
    w: 170,
    items: [
      {
        k: 'figure',
        x: 85,
        s: 1.22,
        clip: 'sneak',
        wear: this.game.player(this.game.view()?.me ?? null)?.wear,
        right: 'paper',
      },
    ],
  }));

  protected tick(item: number, on: boolean): void {
    void this.game.act({ do: 'tick', challenge: this.challenge().id, item, on });
  }
}
