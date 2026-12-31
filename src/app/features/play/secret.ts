import { Component, computed, inject, input, linkedSignal } from '@angular/core';
import type { Challenge } from '@game/view';
import { Game } from '../../core/game';
import { Blocks } from '../../shared/blocks';
import { Lettering } from '../../shared/lettering';
import { Sheet } from '../../shared/sheet';

/** What only this player can read. It is covered until they touch it, and another touch covers it again. */
@Component({
  selector: 'app-secret',
  imports: [Blocks, Lettering, Sheet],
  template: `
    @if (challenge().card; as card) {
      <div [class.open]="isOpen()">
        <button type="button" [attr.aria-expanded]="isOpen()" (click)="toggle()">
          <app-lettering [lines]="[card.title.toUpperCase()]" [size]="19" [weight]="1.8" />
          <span>{{ isOpen() ? 'tapar' : 'toca para ver' }}</span>
        </button>
        @if (isOpen() && !card.pages) {
          @if (card.target; as target) {
            <app-lettering
              class="name"
              [lines]="[game.name(target).toUpperCase()]"
              [size]="38"
              [weight]="1.5"
              [painted]="true"
            />
          }
          @if (card.note) {
            <p>{{ card.note }}</p>
          }
          @if (card.items; as items) {
            <ul>
              @for (item of items; track $index) {
                <li>
                  <label>
                    <input
                      type="checkbox"
                      [checked]="item.done"
                      (change)="tick($index, !item.done)"
                    />
                    <span>{{ item.text }}</span>
                  </label>
                </li>
              }
            </ul>
          }
        }
      </div>
      <app-sheet
        [open]="isOpen() && card.pages !== undefined"
        [label]="card.name ?? card.title"
        (closed)="isOpen.set(false)"
      >
        <h2><app-lettering [lines]="[(card.name ?? card.title).toUpperCase()]" [size]="26" /></h2>
        @for (page of card.pages; track $index) {
          <h3>{{ page.title }}</h3>
          <app-blocks [blocks]="page.body" />
        }
        <button type="button" class="action" (click)="isOpen.set(false)">cerrar</button>
      </app-sheet>
    }
  `,
  styles: `
    div {
      margin: 20px 22px 0;
      background: var(--glaze);
      color: var(--white);
      --ground: var(--glaze);
    }
    div > button {
      display: grid;
      gap: 6px;
      place-content: center;
      width: 100%;
      min-height: 92px;
      padding: 14px;
      color: var(--dusk);
    }
    .open > button {
      min-height: 64px;
      padding-bottom: 4px;
    }
    .name {
      display: block;
      padding: 12px 14px 24px;
    }
    p {
      padding: 10px 20px 24px;
      font-size: 25px;
      font-weight: 700;
      line-height: 1.2;
      text-align: center;
      text-wrap: balance;
    }
    ul {
      padding: 6px 18px 14px;
    }
    label {
      display: grid;
      grid-template-columns: 34px 1fr;
      gap: 14px;
      align-items: center;
      min-height: 60px;
      padding: 8px 0;
      border-top: 1.5px solid var(--clay);
      font-size: 21px;
      font-weight: 700;
      line-height: 1.18;
      cursor: pointer;
    }
    input {
      appearance: none;
      width: 34px;
      height: 34px;
      margin: 0;
      border: 2.5px solid var(--white);
      border-radius: 0;
      cursor: pointer;
    }
    input:checked {
      background:
        linear-gradient(45deg, #0000 43%, var(--white) 43% 57%, #0000 57%),
        linear-gradient(-45deg, #0000 43%, var(--white) 43% 57%, #0000 57%);
    }
    input:checked + span {
      text-decoration: line-through;
      text-decoration-thickness: 2px;
    }
    h2 {
      width: fit-content;
    }
    h3 {
      padding-top: 16px;
      font-size: 21px;
      font-weight: 700;
    }
    .action {
      margin-top: 22px;
    }
  `,
})
export class Secret {
  protected readonly game = inject(Game);
  readonly challenge = input.required<Challenge>();

  private readonly who = computed(() => `${this.game.view()?.me}/${this.challenge().id}`);
  /** In another phone, or in another game, it is covered again. */
  protected readonly isOpen = linkedSignal<string, boolean>({
    source: this.who,
    computation: () => false,
  });

  protected toggle(): void {
    this.isOpen.update((open) => !open);
    this.game.reads(this.challenge().id);
  }

  protected tick(item: number, on: boolean): void {
    void this.game.act({ do: 'tick', challenge: this.challenge().id, item, on });
  }
}
