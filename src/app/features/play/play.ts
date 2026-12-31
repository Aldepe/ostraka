import { Component, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { Challenge } from '@game/view';
import { Game } from '../../core/game';
import { dateOf, timeOf } from '../../core/words';
import { Drawing } from '../../shared/drawing';
import { Lettering } from '../../shared/lettering';
import { Ballot } from './ballot';
import { Boxes } from './boxes';
import { Friends } from './friends';
import { Point } from './point';
import { Result } from './result';
import { Secret } from './secret';

/** One game: what it is called, one sentence, and the only thing that can be done now. */
@Component({
  selector: 'app-play',
  imports: [Ballot, Boxes, Drawing, Friends, Lettering, Point, Result, RouterLink, Secret],
  template: `
    @let one = challenge();
    <h1>
      <app-lettering
        [lines]="one.title.length ? one.title : ['A LAS ' + time(one.opensAt)]"
        [size]="size()"
        [weight]="1.6"
        [painted]="true"
      />
    </h1>
    @if (hasScene() && one.scene) {
      <app-drawing [scene]="one.scene" />
    }
    @switch (one.state) {
      @case ('waiting') {
        <p>aún no. vuelve luego</p>
      }
      @case ('gated') {
        <p>antes, vota lo del otro día</p>
        <a class="action" [routerLink]="['/dia', game.view()?.owed?.at(0)?.stage]">votar</a>
      }
      @case ('sealed') {
        <p>cerrado con llave</p>
      }
      @case ('open') {
        <p>{{ text() }}</p>
        @if (one.card) {
          <app-secret [challenge]="one" />
        }
        @if (isReady()) {
          @if (one.pointing; as pointing) {
            <button type="button" class="action" (click)="isPointing.set(true)">
              {{ pointing.button }}
            </button>
          }
          <app-boxes [challenge]="one" [isSecond]="one.pointing !== null" />
        }
        @if (later(); as when) {
          <p class="small">se vota a las {{ when }}</p>
        }
        @if (isMineDone()) {
          <app-friends [challenge]="one" />
        }
      }
      @case ('voting') {
        <app-ballot [challenge]="one" />
        @if (one.ballot?.mine !== null) {
          <app-friends [challenge]="one" />
        }
      }
      @case ('done') {
        <app-result [challenge]="one" />
      }
    }
    @if (closed(); as letter) {
      <p class="small">cerrado hasta el {{ letter.day }}</p>
      @if (letter.calendar; as address) {
        <a class="action quiet" target="_blank" rel="noopener" [href]="address">
          apuntar en el calendario
        </a>
      }
    }
    <app-point [challenge]="isPointing() ? one : null" (done)="isPointing.set(false)" />
  `,
  styles: `
    :host {
      display: block;
    }
    h1 {
      padding: 26px 18px 10px;
    }
    app-drawing {
      padding: 6px 14px 0;
    }
    p {
      padding: 6px 28px 0;
      font-size: 23px;
      line-height: 1.25;
      text-align: center;
      text-wrap: balance;
    }
    .small {
      padding-top: 14px;
      font-size: 18px;
    }
    .action {
      display: grid;
      place-items: center;
      width: calc(100% - 44px);
      min-height: 64px;
      margin: 20px 22px 0;
      font-size: 23px;
      text-decoration: none;
    }
  `,
})
export class Play {
  protected readonly game = inject(Game);
  readonly challenge = input.required<Challenge>();
  /** With nothing else in its page, there is room for its drawing. */
  readonly hasScene = input(false);
  protected readonly isPointing = signal(false);

  protected readonly size = computed(() => {
    const longest = Math.max(...this.challenge().title.map((line) => line.length), 0);
    return longest > 14 ? 24 : 32;
  });
  /** Until the card has been seen there is nothing else to do. */
  protected readonly isReady = computed(() => this.game.todo(this.challenge()) !== 'read');
  /** Until then it does not matter who else is missing. */
  protected readonly isMineDone = computed(
    () =>
      this.game.todo(this.challenge()) === null &&
      this.challenge().slots.some((slot) => slot.owner !== null && slot.mine),
  );
  /** What has to be done, and once it is done, something else. */
  protected readonly text = computed(() => {
    const { how, line } = this.challenge();
    return (this.isMineDone() && line) || how;
  });
  /** Only when the vote has its own hour: the others start when all of them have delivered. */
  protected readonly later = computed(() => {
    const { votesAt, closesAt } = this.challenge();
    const isLeft = this.game.todo(this.challenge()) !== null;
    return votesAt && votesAt < closesAt && !isLeft ? timeOf(votesAt) : null;
  });
  /** What has been left closed until another day, that is easy to forget. */
  protected readonly closed = computed(() => {
    const slot = this.challenge().slots.find((one) => one.unlocks && one.mine && one.delivered);
    if (!slot?.unlocks) return null;
    return {
      day: dateOf(Date.parse(slot.unlocks)),
      // As a link and not from the program: an installed page of an iPhone does not keep files that it makes.
      calendar: slot.note ? this.game.calendar(slot.note) : null,
    };
  });
  protected readonly time = (at: number) => timeOf(at);
}
