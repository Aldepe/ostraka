import { Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Game } from '../../core/game';
import { dateOf, dayName, timeOf } from '../../core/words';
import { Band } from '../../shared/band';
import { Drawing } from '../../shared/drawing';
import { Lettering } from '../../shared/lettering';
import { Shots } from '../../shared/shots';
import { Mates } from './mates';
import { Model } from './model';
import { Past } from './past';
import { Point } from './point';
import { Result } from './result';
import { Roles } from './roles';
import { Score } from './score';
import { Secret } from './secret';
import { Steps } from './steps';

/** One challenge, painted around a vase: in front, what everybody sees; behind, what is only yours. */
@Component({
  selector: 'app-challenge',
  imports: [
    Band,
    Drawing,
    Lettering,
    Mates,
    Model,
    Past,
    Point,
    Result,
    Roles,
    RouterLink,
    Score,
    Secret,
    Shots,
    Steps,
  ],
  template: `
    <app-band name="meander" [height]="18" />
    @if (challenge(); as one) {
      <h1>
        <app-lettering
          [lines]="one.title.length ? one.title : ['A LAS ' + time(one.opensAt)]"
          [size]="titleSize()"
          [weight]="1.6"
          [painted]="true"
        />
      </h1>
      @if (day(); as text) {
        <p class="day">{{ text }}</p>
      }
      <div class="window">
        <div class="ribbon" [class.turned]="isTurned()">
          <div class="front" [inert]="isTurned()">
            @if (one.model) {
              <app-model [challenge]="one" />
            } @else if (one.scene) {
              <app-drawing [scene]="one.scene" />
              <app-band name="zigzag" [height]="11" />
            }
            @if (one.line) {
              <p class="line">{{ one.line }}</p>
            }
            @switch (one.state) {
              @case ('waiting') {
                <p class="line">a las {{ time(one.opensAt) }} pasa algo</p>
              }
              @case ('sealed') {
                <p class="sealed">
                  Cerrado con llave. Se abre el mismo día y no lo ve nadie antes.
                </p>
              }
              @case ('gated') {
                <p class="line">se abre cuando votes lo de antes</p>
                @for (vote of game.view()?.owed; track vote.id) {
                  <a class="action" [routerLink]="['/votar', vote.id]"
                    >votar: {{ vote.title.join(' ').toLowerCase() }}</a
                  >
                }
              }
              @case ('done') {
                <app-result [challenge]="one" />
                <app-score [challenge]="one" />
                @if (!one.model) {
                  <app-shots [challenge]="one" />
                }
                <app-mates [challenge]="one" />
                @if (one.how; as how) {
                  <details>
                    <summary class="link">cómo iba</summary>
                    <app-roles [roles]="how.roles" />
                    <app-steps [challenge]="one" />
                  </details>
                }
                @if (one.card) {
                  <button type="button" class="action quiet" (click)="turn(true)">
                    ver lo que te tocó
                  </button>
                }
              }
              @default {
                @if (one.how; as how) {
                  <app-roles [roles]="how.roles" />
                  <app-steps [challenge]="one" (read)="turn(true)" (point)="isPointing.set(true)" />
                  <app-mates [challenge]="one" />
                  <dl>
                    <div>
                      <dt>Se acaba</dt>
                      <dd>{{ how.ends }}</dd>
                    </div>
                    @if (how.wins) {
                      <div>
                        <dt>Gana</dt>
                        <dd>{{ how.wins }}</dd>
                      </div>
                    }
                  </dl>
                }
              }
            }
            @if (unlocks(); as date) {
              <p class="sealed">
                Se abre el {{ date }}. Hasta entonces no lo ve nadie, ni quien lo ha grabado.
              </p>
            }
            <app-past [challenge]="one" />
          </div>
          <div class="back" [inert]="!isTurned()">
            @if (one.card) {
              <app-secret [challenge]="one" (cover)="turn(false)" />
            }
          </div>
        </div>
      </div>
      <app-point [challenge]="isPointing() ? one : null" (done)="isPointing.set(false)" />
    } @else if (game.view()) {
      <p class="line">este reto no está abierto</p>
      <a class="action" routerLink="/">ir al menú</a>
    }
    <app-band class="foot" name="rays" [height]="28" />
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
    }
    h1 {
      padding: 20px 16px 8px;
    }
    .day {
      padding-bottom: 6px;
      text-align: center;
    }
    /* Clipped and not hidden: what is hidden can still be scrolled by whoever moves with the keyboard. */
    .window {
      overflow: clip;
      padding-bottom: 26px;
    }
    .ribbon {
      display: flex;
      align-items: flex-start;
      width: 200%;
      transition: transform 0.9s cubic-bezier(0.6, 0.02, 0.22, 1);
    }
    .turned {
      transform: translateX(-50%);
    }
    .front,
    .back {
      width: 50%;
    }
    /* The side that is not seen takes no room, but only once the vase has stopped. */
    .turned .front,
    :not(.turned) > .back {
      height: 0;
      visibility: hidden;
      transition:
        height 0s 0.9s,
        visibility 0s 0.9s;
    }
    app-drawing {
      padding: 0 14px;
      margin-top: -4px;
    }
    .line {
      padding: 13px var(--side) 0;
      font-size: 21px;
      line-height: 1.2;
      text-align: center;
      text-wrap: balance;
    }
    .action {
      display: grid;
      place-items: center;
      width: calc(100% - 2 * var(--side));
      margin: 16px var(--side) 0;
      text-decoration: none;
    }
    .sealed {
      margin: 18px var(--side) 0;
      padding: 13px 16px 14px;
      background: var(--glaze);
      color: var(--white);
      font-size: 18px;
      text-wrap: pretty;
    }
    dl {
      margin: 20px var(--side) 0;
      padding-top: 9px;
      border-top: 2px solid var(--glaze);
      font-size: 17.5px;
      line-height: 1.25;
    }
    dl div {
      display: grid;
      grid-template-columns: 74px 1fr;
      padding: 2px 0;
    }
    dt {
      font-weight: 700;
    }
    summary {
      width: fit-content;
      margin: 12px auto 0;
      padding: 8px 12px;
      cursor: pointer;
      list-style: none;
    }
    summary::-webkit-details-marker {
      display: none;
    }
    .foot {
      margin-top: auto;
      margin-bottom: -1px;
    }
  `,
})
export class Challenge {
  protected readonly game = inject(Game);
  /** Comes from the address. */
  readonly id = input.required<string>();

  protected readonly challenge = computed(() => this.game.challenge(this.id()));
  protected readonly isPointing = signal(false);
  /** Whether its hidden side is in front. In another phone, or in another challenge, it is not. */
  protected readonly isTurned = linkedSignal({
    source: () => `${this.game.view()?.me}/${this.id()}`,
    computation: () => false,
  });

  protected readonly titleSize = computed(() => {
    const longest = Math.max(...(this.challenge()?.title ?? []).map((line) => line.length), 0);
    return longest > 17 ? 19 : longest > 13 ? 24 : 31;
  });
  protected readonly unlocks = computed(() => {
    const date = this.challenge()?.slots.find((slot) => slot.unlocks)?.unlocks;
    return date ? dateOf(Date.parse(date)) : null;
  });
  /** Only when it is not one of today. */
  protected readonly day = computed(() => {
    const view = this.game.view();
    const stage = view?.stages.find(({ challenges }) =>
      challenges.some((one) => one.id === this.id()),
    );
    return stage && stage.n !== view?.current ? `${dayName(stage.date)}, ${stage.place}` : '';
  });
  protected readonly time = (at: number) => timeOf(at);

  protected turn(on: boolean): void {
    this.isTurned.set(on);
    if (on) this.game.reads(this.id());
    scrollTo({ top: 0 });
  }
}
