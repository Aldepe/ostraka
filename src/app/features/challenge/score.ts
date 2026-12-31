import { Component, computed, inject, input } from '@angular/core';
import type { Challenge } from '@game/view';
import { Game } from '../../core/game';
import { markOf } from '../../core/status';
import { Lettering } from '../../shared/lettering';

const MARKS = Array.from({ length: 10 }, (_, i) => i + 1);

/** A mark from one to ten for what others have done. */
@Component({
  selector: 'app-score',
  imports: [Lettering],
  template: `
    @if (score(); as score) {
      <section [class.here]="isAsked()">
        @if (challenge().scoring) {
          <p>
            @if (isAsked()) {
              <b>te toca</b>
            }
            {{ isAsked() ? '¿Qué nota les pones?' : 'tu nota' }}
          </p>
          <div role="group" aria-label="Nota">
            @for (mark of marks; track mark) {
              <button
                type="button"
                [class.on]="mark <= (score.mine ?? 0)"
                [attr.aria-pressed]="mark === score.mine"
                [attr.aria-label]="mark"
                (click)="give(mark)"
              >
                <app-lettering
                  [lines]="[mark + '']"
                  [size]="17"
                  [weight]="1.9"
                  aria-hidden="true"
                />
              </button>
            }
          </div>
        }
        <p>{{ score.count ? 'nota media: ' + average() : 'aún sin nota' }}</p>
      </section>
    }
  `,
  styles: `
    :host {
      display: block;
      padding: 16px 14px 0;
      text-align: center;
    }
    section {
      padding: 4px calc(var(--side) - 14px);
    }
    .here {
      padding-block: 13px;
      background: var(--glaze);
      color: var(--white);
      box-shadow:
        inset 0 0 0 4px var(--glaze),
        inset 0 0 0 5.5px var(--clay);
      --ground: var(--glaze);
    }
    b {
      display: block;
      color: var(--dusk);
    }
    div {
      display: grid;
      grid-template-columns: repeat(5, 1fr);
      gap: 5px;
      padding: 10px 0 8px;
    }
    button {
      display: grid;
      place-items: center;
      height: 46px;
      border: 2px solid currentColor;
    }
    .on {
      background: currentColor;
    }
    .on app-lettering {
      color: var(--ground);
    }
  `,
})
export class Score {
  private readonly game = inject(Game);
  readonly challenge = input.required<Challenge>();
  protected readonly marks = MARKS;

  private readonly entry = computed(
    () => this.challenge().slots.find((slot) => slot.entry?.score)?.entry,
  );
  protected readonly score = computed(() => this.entry()?.score);
  protected readonly isAsked = computed(
    () => this.challenge().scoring && this.score()?.mine === null,
  );
  protected readonly average = computed(() => markOf(this.score()?.average ?? 0));

  protected give(value: number): void {
    const entry = this.entry()?.id;
    if (entry) void this.game.act({ do: 'score', entry, value });
  }
}
