import { Component, computed, inject, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { Challenge } from '@game/view';
import { Game } from '../../core/game';
import { missingIn, missingText } from '../../core/status';
import { currentOf } from '../../core/steps';
import { timeOf } from '../../core/words';
import { Lettering } from '../../shared/lettering';
import { Papers } from './papers';
import { Place } from './place';

/** What there is to do, step by step. Each one is done from its own place, and the next one stands out. */
@Component({
  selector: 'app-steps',
  imports: [Lettering, Papers, Place, RouterLink],
  template: `
    @if (steps().length > 0) {
      <h2><app-lettering [lines]="['QUÉ HAY QUE HACER']" [size]="15" [weight]="1.9" /></h2>
      <ol>
        @for (step of steps(); track $index) {
          @let isHere = step === here();
          <li [class.here]="isHere">
            <span class="mark" aria-hidden="true">
              @if (step.state === 'done') {
                <svg viewBox="0 0 24 24"><path d="M3,13L9.5,20L21,4" /></svg>
              } @else {
                <app-lettering [lines]="[$index + 1 + '']" [size]="19" [weight]="1.8" />
              }
            </span>
            <div>
              @if (isHere) {
                <b class="turn">te toca</b>
              }
              <p>
                {{ step.text }}
                @if (step.state === 'done') {
                  <span class="hidden">Hecho.</span>
                }
              </p>
              @switch (step.does) {
                @case ('read') {
                  @if (challenge().state !== 'done') {
                    <button
                      type="button"
                      [class]="isHere ? 'action' : 'link'"
                      (click)="read.emit()"
                    >
                      {{ step.state === 'done' ? 'verlo otra vez' : step.button }}
                    </button>
                  }
                }
                @case ('tick') {
                  @if (step.state === 'now') {
                    <button
                      type="button"
                      [class]="isHere ? 'action' : 'action quiet'"
                      (click)="read.emit()"
                    >
                      {{ step.button }}
                    </button>
                  }
                  @if (step.state !== 'later') {
                    <p class="note">{{ ticked() }}</p>
                  }
                }
                @case ('point') {
                  @if (step.state === 'now') {
                    <button
                      type="button"
                      [class]="isHere ? 'action' : 'action quiet'"
                      (click)="point.emit()"
                    >
                      {{ step.button }}
                    </button>
                  }
                  @for (row of log(); track $index) {
                    <p class="note">{{ row }}</p>
                  }
                }
                @case ('papers') {
                  <app-papers [challenge]="challenge()" />
                }
                @case ('vote') {
                  @if (challenge().state === 'voting') {
                    <a
                      [class]="isHere ? 'action' : 'link'"
                      [routerLink]="['/votar', challenge().id]"
                      >{{ step.state === 'done' ? 'cambiar mi voto' : 'votar' }}</a
                    >
                  }
                  @if (waiting(); as text) {
                    <p class="note">{{ text }}</p>
                  }
                }
                @case ('deliver') {
                  @if (step.slot; as slot) {
                    <app-place
                      [slot]="slot"
                      [players]="challenge().players"
                      [button]="step.button"
                      [isHere]="isHere"
                      [isOver]="challenge().state === 'done'"
                    />
                  }
                }
              }
            </div>
          </li>
        }
      </ol>
    }
  `,
  styles: `
    :host {
      display: block;
      padding: 20px 14px 0;
    }
    h2 {
      width: fit-content;
      padding: 0 calc(var(--side) - 14px) 6px;
    }
    li {
      display: grid;
      grid-template-columns: 24px 1fr;
      gap: 0 12px;
      padding: 9px calc(var(--side) - 14px) 10px;
      text-wrap: pretty;
    }
    .here {
      margin: 6px 0 8px;
      padding: 13px calc(var(--side) - 14px) 16px;
      background: var(--glaze);
      color: var(--white);
      box-shadow:
        inset 0 0 0 4px var(--glaze),
        inset 0 0 0 5.5px var(--clay);
      --ground: var(--glaze);
    }
    .here > div > p:not(.note) {
      font-size: 21px;
      line-height: 1.25;
    }
    .turn {
      display: block;
      color: var(--dusk);
    }
    .mark {
      padding-top: 2px;
    }
    .here .mark {
      padding-top: 29px;
    }
    .mark svg {
      width: 22px;
      fill: none;
      stroke: currentColor;
      stroke-width: 3.4;
      stroke-linecap: round;
      stroke-linejoin: round;
    }
    .mark path {
      stroke-dasharray: 34;
      animation: tick 0.35s ease-out both;
    }
    @keyframes tick {
      from {
        stroke-dashoffset: 34;
      }
    }
    .note {
      padding-top: 5px;
      font-size: 17px;
      line-height: 1.25;
    }
    .action {
      display: grid;
      place-items: center;
      margin-top: 11px;
      text-decoration: none;
    }
    .here .action {
      background: var(--white);
      color: var(--glaze);
    }
    .here .action::after {
      border-color: var(--glaze);
    }
    a.link {
      display: inline-grid;
      align-items: center;
      color: inherit;
    }
  `,
})
export class Steps {
  private readonly game = inject(Game);
  readonly challenge = input.required<Challenge>();
  readonly read = output();
  readonly point = output();

  protected readonly steps = computed(() => this.game.steps(this.challenge()));
  /** Once it is over there is nothing to do here: what is left is asked for in its own place. */
  protected readonly here = computed(() =>
    this.challenge().state === 'done' ? null : currentOf(this.steps()),
  );

  protected readonly ticked = computed(() => {
    const items = this.challenge().card?.items ?? [];
    return `llevas ${items.filter((item) => item.done).length} de ${items.length}`;
  });
  protected readonly log = computed(() =>
    (this.challenge().pointing?.log ?? [])
      .slice(-6)
      .reverse()
      .map(
        ({ by, who, at }) =>
          `${this.game.name(by)} ha pillado a ${this.game.name(who)} a las ${timeOf(at)}`,
      ),
  );
  /** Who the vote waits for: first for what they have to deliver, and then for their vote. */
  protected readonly waiting = computed(() => {
    const challenge = this.challenge();
    const { me = '', players = [] } = this.game.view() ?? {};
    const all = players.map((one) => one.key);
    const say = (what: 'lo' | 'el voto', missing: string[]) =>
      missingText(what, missing, all, me, (key) => this.game.name(key));
    if (challenge.state === 'open') return say('lo', missingIn(challenge));
    if (challenge.state !== 'voting') return '';
    const voted = challenge.ballot?.voted ?? [];
    return say(
      'el voto',
      all.filter((key) => !voted.includes(key)),
    );
  });
}
