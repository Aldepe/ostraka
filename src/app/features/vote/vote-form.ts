import { Component, computed, inject, input, output, signal } from '@angular/core';
import type { Ballot } from '@game/view';
import { Game } from '../../core/game';

/** Several questions that are answered at the same time. */
@Component({
  selector: 'app-vote-form',
  template: `
    @for (question of ballot().questions; track question.key) {
      <fieldset>
        <legend>{{ question.ask }}</legend>
        @for (option of question.options; track option.key) {
          <label>
            <input
              type="radio"
              [name]="question.key"
              [checked]="answers()[question.key] === option.key"
              (change)="answer(question.key, option.key)"
            />
            <span>
              {{ option.label }}
              @if (option.player) {
                <small>{{ game.name(option.player) }}</small>
              }
            </span>
          </label>
        }
      </fieldset>
    }
    <div class="send">
      <button
        type="button"
        class="action"
        [disabled]="!isWhole() || game.busy()"
        (click)="voted.emit(answers())"
      >
        {{ isWhole() ? 'responder' : 'contesta a todo' }}
      </button>
    </div>
  `,
  styles: `
    fieldset {
      margin: 0;
      padding: 20px var(--side) 0;
      border: 0;
    }
    legend {
      float: left;
      width: 100%;
      padding: 0 0 8px;
      font-size: 22px;
      font-weight: 700;
      line-height: 1.2;
    }
    label {
      clear: both;
      display: grid;
      grid-template-columns: 26px 1fr;
      gap: 12px;
      align-items: center;
      min-height: 50px;
      padding: 7px 0;
      border-top: 2px solid var(--glaze);
      line-height: 1.2;
      cursor: pointer;
    }
    input {
      appearance: none;
      width: 26px;
      height: 26px;
      margin: 0;
      border: 2.5px solid var(--glaze);
      border-radius: 50%;
      cursor: pointer;
    }
    input:checked {
      background: radial-gradient(var(--glaze) 48%, #0000 52%);
    }
    small {
      display: block;
      font-size: 16.5px;
    }
    .send {
      padding: 22px var(--side);
    }
  `,
})
export class VoteForm {
  protected readonly game = inject(Game);
  readonly ballot = input.required<Ballot>();
  readonly voted = output<Record<string, string>>();
  protected readonly answers = signal<Record<string, string>>({});
  protected readonly isWhole = computed(() =>
    this.ballot().questions.every((question) => this.answers()[question.key] !== undefined),
  );

  protected answer(question: string, option: string): void {
    this.answers.update((answers) => ({ ...answers, [question]: option }));
  }
}
