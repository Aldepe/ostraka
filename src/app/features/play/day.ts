import { Component, computed, inject, input, linkedSignal, untracked } from '@angular/core';
import type { Challenge } from '@game/view';
import { Game } from '../../core/game';
import { endOf } from '../../core/todo';
import { Band } from '../../shared/band';
import { Lettering } from '../../shared/lettering';
import { Copy } from './copy';
import { Play } from './play';

const STARTED = ['open', 'voting', 'done'];

/** The game of a day, one at a time, and under it the picture that has to be copied that day. */
@Component({
  selector: 'app-day',
  imports: [Band, Copy, Lettering, Play],
  template: `
    <app-band name="meander" [height]="18" />
    @for (one of others(); track one.id) {
      <button type="button" (click)="chosen.set(one.id)">
        <app-lettering [lines]="[one.title.join(' ')]" [size]="17" [weight]="1.8" />
        <span>{{ about(one) }}</span>
      </button>
    }
    @if (open(); as one) {
      <app-play [challenge]="one" />
    }
    @for (one of pictures(); track one.id) {
      <app-band class="between" name="zigzag" [height]="11" />
      <h2><app-lettering [lines]="one.title" [size]="26" [weight]="1.6" /></h2>
      <app-copy [challenge]="one" />
    }
    <app-band class="foot" name="rays" [height]="28" />
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
    }
    button {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 14px;
      min-height: 56px;
      margin: 0 22px;
      border-bottom: 2px solid var(--glaze);
      text-align: right;
      line-height: 1.2;
    }
    .between {
      margin-top: 34px;
    }
    h2 {
      padding: 26px 20px 14px;
    }
    app-copy:last-of-type,
    app-play:last-of-type {
      padding-bottom: 34px;
    }
    .foot {
      margin-top: auto;
      margin-bottom: -1px;
    }
  `,
})
export class Day {
  private readonly game = inject(Game);
  /** Comes from the address. */
  readonly n = input.required<string>();

  private readonly challenges = computed(
    () => this.game.view()?.stages.find((stage) => stage.n === Number(this.n()))?.challenges ?? [],
  );
  /** What has not started yet is not shown, unless there is nothing else. */
  private readonly games = computed(() => {
    const all = this.challenges().filter((one) => !one.series);
    const started = all.filter((one) => STARTED.includes(one.state));
    return started.length > 0 ? started : all.slice(0, 1);
  });
  /** The first one where this player has something to do. Nobody waits for the slowest. */
  private readonly current = computed(() => {
    const games = this.games();
    return (games.find((one) => this.game.todo(one)) ?? games.at(-1))?.id;
  });
  private readonly where = computed(() => `${this.game.view()?.me}/${this.n()}`);
  /** It stays in the game that is being looked at, so whoever votes also sees how it ends. */
  protected readonly chosen = linkedSignal<string, string | undefined>({
    source: this.where,
    computation: () => untracked(this.current),
  });
  protected readonly open = computed(() => {
    const games = this.games();
    const find = (id: string | undefined) => games.find((one) => one.id === id);
    return find(this.chosen()) ?? find(this.current());
  });
  /** On top, so that nobody has to go down to find out that there is another one. */
  protected readonly others = computed(() => this.games().filter((one) => one !== this.open()));

  protected readonly pictures = computed(() => {
    const elsewhere = new Set(this.game.view()?.menu.map((button) => button.to));
    return this.challenges().filter((one) => one.series && !elsewhere.has(one.series));
  });

  protected about(one: Challenge): string {
    if (one.state === 'done') return endOf(one, (key) => this.game.name(key));
    return this.game.todo(one) ? 'te toca' : 'faltan los demás';
  }
}
