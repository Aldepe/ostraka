import { Component, computed, inject, input } from '@angular/core';
import type { Challenge } from '@game/view';
import { Game } from '../../core/game';
import { Viewer } from '../../core/viewer';
import { listOf } from '../../core/words';
import { Blocks } from '../../shared/blocks';
import { Clip } from '../../shared/clip';
import { Lettering } from '../../shared/lettering';
import { Picture } from '../../shared/picture';

/** How a challenge ended. */
@Component({
  selector: 'app-result',
  imports: [Blocks, Clip, Lettering, Picture],
  template: `
    @if (challenge().outcome; as outcome) {
      <p class="big">{{ outcome }}</p>
    }
    @if (challenge().board; as board) {
      <h2><app-lettering [lines]="['PUNTOS']" [size]="17" [weight]="1.8" /></h2>
      <ol class="rows">
        @for (row of board; track row.player) {
          <li>
            <b>{{ game.name(row.player) }}</b><span>{{ row.points }}</span>
          </li>
        }
      </ol>
    }
    @if (ballot(); as ballot) {
      @if (ballot.on === 'authors') {
        @if (ballot.result.winners.length > 0) {
          <h2>
            <span class="hidden">Gana</span>
            <app-lettering [lines]="[isTie() ? 'EMPATE' : winners().toUpperCase()]" [size]="28" />
          </h2>
          @if (isTie()) {
            <p class="big">{{ winners() }}</p>
          }
        } @else {
          <p>no ha votado nadie. ganáis todos o ninguno</p>
        }
        @for (option of best(); track option.id) {
          <div class="best" [class.pair]="option.entries.length > 1">
            @for (entry of option.entries; track entry.id) {
              @if (entry.media === 'video') {
                <app-clip [entry]="entry" />
              } @else {
                <button type="button" (click)="viewer.open(entry)">
                  <app-picture [entry]="entry" />
                </button>
              }
            }
          </div>
        }
        <ol class="rows">
          @for (option of ballot.options; track option.id) {
            <li>
              <b>{{ game.name(option.player) }}</b>
              <span>{{ votes(ballot.result.tally[option.player ?? ''] ?? 0) }}</span>
            </li>
          }
        </ol>
      }
      @if (ballot.on === 'players') {
        <h2>
          <span class="hidden">Era</span>
          <app-lettering
            [lines]="[game.name(ballot.result.answer ?? null).toUpperCase()]"
            [size]="32"
          />
        </h2>
        <p class="big">{{ ballot.result.text }}</p>
        <ol class="rows">
          @for (option of ballot.options; track option.id) {
            <li>
              <b>{{ option.player ? game.name(option.player) : '' }}</b><span>{{
                votes(ballot.result.tally[option.id] ?? 0)
              }}</span>
            </li>
          }
        </ol>
      }
      @if (ballot.on === 'form') {
        <h2>
          <span class="hidden">Fue</span>
          <app-lettering [lines]="[culprit().part.toUpperCase()]" [size]="30" />
        </h2>
        <p class="big">{{ culprit().name }}. {{ ballot.result.text }}</p>
        <app-blocks [blocks]="ballot.result.story ?? []" />
        <h2><app-lettering [lines]="['QUIÉN ERA QUIÉN']" [size]="16" [weight]="1.8" /></h2>
        <ol class="rows">
          @for (row of cast(); track row.key) {
            <li>
              <b
                >{{ row.name }}<small>{{ row.part }}</small></b
              >
              <span>{{ row.points }}</span>
            </li>
          }
        </ol>
      }
    }
  `,
  styles: `
    :host {
      display: block;
      padding: 14px var(--side) 0;
    }
    h2 {
      padding: 4px 0 10px;
    }
    .big {
      padding-bottom: 10px;
      font-size: 22px;
      font-weight: 700;
      line-height: 1.2;
      text-align: center;
      text-wrap: balance;
    }
    .best {
      display: grid;
      gap: 5px;
      margin-bottom: 8px;
      padding: 6px;
      background: var(--glaze);
    }
    .pair {
      grid-template-columns: 1fr 1fr;
    }
    .best app-picture,
    .best app-clip {
      width: 100%;
      aspect-ratio: 1;
    }
    .rows li {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      gap: 12px;
      padding: 6px 0 7px;
      border-top: 2px solid var(--glaze);
    }
    small {
      display: block;
      font-size: 16.5px;
      font-weight: 400;
    }
    app-blocks + h2 {
      padding-top: 20px;
    }
  `,
})
export class Result {
  protected readonly game = inject(Game);
  protected readonly viewer = inject(Viewer);
  readonly challenge = input.required<Challenge>();

  protected readonly ballot = computed(() => {
    const ballot = this.challenge().ballot;
    return ballot?.result ? { ...ballot, result: ballot.result } : null;
  });
  protected readonly winners = computed(() =>
    listOf((this.ballot()?.result.winners ?? []).map((player) => this.game.name(player))),
  );
  protected readonly isTie = computed(() => (this.ballot()?.result.winners.length ?? 0) > 1);
  /** Between three or four there is nothing to show off. */
  protected readonly best = computed(() => {
    const ballot = this.ballot();
    if ((ballot?.result.winners.length ?? 0) > 2) return [];
    return ballot?.options.filter((one) => ballot.result.winners.includes(one.player ?? '')) ?? [];
  });

  /** Who each one was in the story, and how much they got right. */
  protected readonly cast = computed(() => {
    const ballot = this.ballot();
    return (this.game.view()?.players ?? []).map(({ key, name }) => ({
      key,
      name,
      part: ballot?.result.parts?.[key] ?? '',
      points:
        key === ballot?.result.answer
          ? 'fue quien lo hizo'
          : `acertó ${ballot?.result.points?.[key] ?? 0} de ${ballot?.questions.length}`,
    }));
  });
  protected readonly culprit = computed(
    () =>
      this.cast().find((one) => one.key === this.ballot()?.result.answer) ?? { name: '', part: '' },
  );

  protected votes(count: number): string {
    return count === 1 ? '1 voto' : `${count} votos`;
  }
}
