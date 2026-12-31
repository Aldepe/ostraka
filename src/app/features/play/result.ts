import { Component, computed, inject, input, signal } from '@angular/core';
import type { Challenge } from '@game/view';
import { Game } from '../../core/game';
import { bestOf } from '../../core/todo';
import { Viewer } from '../../core/viewer';
import { listOf } from '../../core/words';
import { Blocks } from '../../shared/blocks';
import { Clip } from '../../shared/clip';
import { Lettering } from '../../shared/lettering';
import { Picture } from '../../shared/picture';
import { Sheet } from '../../shared/sheet';
import { Shots } from './shots';

/** How a game ended: who won, large, and what they won it with. */
@Component({
  selector: 'app-result',
  imports: [Blocks, Clip, Lettering, Picture, Sheet, Shots],
  template: `
    @if (winner(); as text) {
      @if (text.before) {
        <p>{{ text.before }}</p>
      }
      <h2>
        <app-lettering [lines]="[text.large.toUpperCase()]" [size]="40" [painted]="true" />
      </h2>
      @if (text.after) {
        <p>{{ text.after }}</p>
      }
    }
    @if (note(); as text) {
      <p>{{ text }}</p>
    }
    @if (story(); as blocks) {
      <button type="button" class="action" (click)="isReading.set(true)">qué pasó</button>
      <app-sheet [open]="isReading()" label="Qué pasó" (closed)="isReading.set(false)">
        <app-blocks [blocks]="blocks" />
        <ul class="cast">
          @for (row of cast(); track row.name) {
            <li>
              <b>{{ row.name }}</b> era {{ row.part }}
            </li>
          }
        </ul>
        <button type="button" class="action" (click)="isReading.set(false)">cerrar</button>
      </app-sheet>
    }
    @if (best(); as option) {
      <div [class.pair]="option.entries.length > 1">
        @for (entry of option.entries; track entry.id) {
          @if (entry.media === 'video') {
            <app-clip [entry]="entry" />
          } @else {
            <button type="button" (click)="viewer.open(option.entries)">
              <app-picture [entry]="entry" />
            </button>
          }
        }
      </div>
    }
    <app-shots [challenge]="challenge()" />
    @if (rest().length > 0) {
      <ul class="rest">
        @for (one of rest(); track one.name) {
          <li>
            @if (one.entries[0]; as entry) {
              <button type="button" (click)="viewer.open(one.entries)">
                <app-picture [entry]="entry" [small]="true" />
              </button>
            }
            {{ one.name }}
            <b>{{ one.points }}</b>
          </li>
        }
      </ul>
    }
  `,
  styles: `
    :host {
      display: block;
    }
    p {
      padding: 8px 28px 0;
      font-size: 23px;
      line-height: 1.25;
      text-align: center;
      text-wrap: balance;
    }
    h2 {
      padding: 8px 20px 4px;
    }
    div {
      display: grid;
      gap: 7px;
      margin: 18px 22px 0;
      padding: 7px;
      background: var(--glaze);
    }
    .pair {
      grid-template-columns: 1fr 1fr;
    }
    div app-picture,
    app-clip {
      width: 100%;
      aspect-ratio: 1;
    }
    :host > .action {
      width: calc(100% - 44px);
      min-height: 64px;
      margin: 18px 22px 0;
      font-size: 23px;
    }
    .rest {
      display: grid;
      grid-auto-flow: column;
      grid-auto-columns: minmax(0, 1fr);
      gap: 8px;
      padding: 18px 22px 0;
      font-size: 18px;
      line-height: 1.25;
      text-align: center;
    }
    .rest button {
      width: 100%;
      aspect-ratio: 1;
      margin-bottom: 4px;
      overflow: hidden;
      border: 3px solid var(--glaze);
    }
    .rest app-picture {
      height: 100%;
      min-height: 0;
    }
    .rest b {
      display: block;
    }
    .cast {
      padding: 20px 0;
    }
    .cast li {
      padding: 7px 0 8px;
      border-top: 2px solid var(--glaze);
    }
  `,
})
export class Result {
  private readonly game = inject(Game);
  protected readonly viewer = inject(Viewer);
  readonly challenge = input.required<Challenge>();
  protected readonly isReading = signal(false);

  private readonly ballot = computed(() => this.challenge().ballot);
  private readonly result = computed(() => this.ballot()?.result ?? null);
  private readonly winners = computed(
    () => this.result()?.winners ?? bestOf(this.challenge().board ?? []),
  );

  protected readonly winner = computed(() => {
    const answer = this.result()?.answer;
    if (answer) return { before: 'ha sido', large: this.game.name(answer), after: '' };
    const names = this.winners().map((player) => this.game.name(player));
    if (names.length === 1) return { before: 'gana', large: names[0], after: '' };
    return names.length > 1 ? { before: '', large: 'empate', after: listOf(names) } : null;
  });
  protected readonly note = computed(() => {
    const { outcome, line, slots } = this.challenge();
    if (outcome) return outcome;
    if (this.result()?.text) return this.result()?.text;
    if (this.winner()) return '';
    return slots.some((slot) => slot.delivered) ? line : 'no lo hizo nadie';
  });
  protected readonly story = computed(() => this.result()?.story);
  protected readonly cast = computed(() =>
    Object.entries(this.result()?.parts ?? {}).map(([player, part]) => ({
      name: this.game.name(player),
      part,
    })),
  );

  /** With a tie there is nothing to show off. */
  protected readonly best = computed(() => {
    const [winner, ...more] = this.winners();
    if (!winner || more.length > 0) return null;
    return this.ballot()?.options.find((one) => one.player === winner && one.entries.length > 0);
  });
  /** The others, each one with their picture and what they got. */
  protected readonly rest = computed(() => {
    const { board, slots } = this.challenge();
    const own = (player: string) =>
      slots.filter((slot) => slot.owner === player).flatMap(({ entry }) => entry ?? []);
    if (board) {
      return board.map(({ player, points }) => ({
        name: this.game.name(player),
        points: `${points}`,
        entries: own(player),
      }));
    }
    const ballot = this.ballot();
    if (ballot?.on !== 'authors') return [];
    return ballot.options
      .filter((option) => option !== this.best())
      .map(({ player, entries }) => {
        const votes = this.result()?.tally[player ?? ''] ?? 0;
        return {
          name: this.game.name(player),
          points: votes === 1 ? '1 voto' : `${votes} votos`,
          entries,
        };
      });
  });
}
