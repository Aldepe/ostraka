import { Component, computed, inject, input, output } from '@angular/core';
import type { Challenge } from '@game/view';
import { Game } from '../../core/game';
import { Lettering } from '../../shared/lettering';
import { Person } from '../../shared/person';
import { Sheet } from '../../shared/sheet';

/** Pointing at somebody. It counts as it is: nobody has to prove anything. */
@Component({
  selector: 'app-point',
  imports: [Lettering, Person, Sheet],
  template: `
    <app-sheet [open]="challenge() !== null" label="¿A quién has pillado?" (closed)="done.emit()">
      <h2><app-lettering [lines]="['¿A QUIÉN?']" [size]="24" /></h2>
      <ul>
        @for (one of others(); track one.key) {
          <li>
            <button
              type="button"
              [disabled]="one.left === 0 || game.busy()"
              (click)="point(one.key)"
            >
              <app-person [player]="one.key" [clip]="one.left ? 'stand' : 'despair'" />
              <b>{{ one.name }}</b>
              <span>{{ one.left ? 'te quedan ' + one.left : 'ya vale' }}</span>
            </button>
          </li>
        }
      </ul>
      <button type="button" class="action quiet" (click)="done.emit()">nada, falsa alarma</button>
    </app-sheet>
  `,
  styles: `
    ul {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 10px;
      padding: 18px 0 20px;
    }
    li button {
      width: 100%;
      padding: 6px 4px 10px;
      border: 2.5px solid var(--glaze);
      line-height: 1.2;
    }
    li button:active {
      background: var(--white);
    }
    li button:disabled {
      opacity: 0.55;
    }
    b,
    span {
      display: block;
    }
    span {
      font-size: 16px;
    }
  `,
})
export class Point {
  protected readonly game = inject(Game);
  readonly challenge = input.required<Challenge | null>();
  readonly done = output();

  protected readonly others = computed(() =>
    Object.entries(this.challenge()?.pointing?.left ?? {}).map(([key, left]) => ({
      key,
      left,
      name: this.game.name(key),
    })),
  );

  protected async point(who: string): Promise<void> {
    const challenge = this.challenge()?.id;
    if (!challenge) return;
    if (await this.game.act({ do: 'point', challenge, who }))
      this.game.tell(`${this.game.name(who)}, pillado`);
    this.done.emit();
  }
}
