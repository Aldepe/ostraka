import { Component, computed, inject, signal } from '@angular/core';
import { Game } from '../../core/game';
import { Band } from '../../shared/band';
import { Lettering } from '../../shared/lettering';
import { Person } from '../../shared/person';

/** The whole counter: how many in the trip, how many today, and who has heard them. */
@Component({
  selector: 'app-counter',
  imports: [Band, Lettering, Person],
  template: `
    <app-band name="tongues" [height]="16" />
    @if (game.view()?.counter; as counter) {
      <h1><app-lettering [lines]="[counter.title]" [size]="32" [painted]="true" /></h1>
      <p>{{ counter.about }}</p>
      <div class="count" [class.hit]="isHit()" (animationend)="isHit.set(false)">
        <app-lettering [lines]="[counter.total + '']" [size]="120" [weight]="1.3" />
      </div>
      @if (counter.canTap) {
        <button type="button" class="action" (click)="tap()">{{ counter.button }}</button>
      } @else {
        <p>tú no puedes pulsar. te cuentan a ti</p>
      }
      <p class="line" aria-live="polite">{{ counter.line }}</p>
      <section>
        <h2>hoy, {{ counter.today }} de {{ counter.limit }}</h2>
        <div class="marks" aria-hidden="true">
          @for (mark of marks(); track $index) {
            <i [class.on]="mark"></i>
          }
        </div>
      </section>
      <section>
        <h2>quién lo ha oído</h2>
        <ol>
          @for (row of ears(); track row.key) {
            <li>
              <app-person [player]="row.key" [clip]="row.count ? 'look' : 'stand'" />
              <b>{{ row.name }}</b>
              <span>{{ row.count }}</span>
            </li>
          }
        </ol>
      </section>
    }
    <app-band class="foot" name="rays" [height]="28" />
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
    }
    h1 {
      padding: 22px 20px 8px;
    }
    p {
      padding: 0 var(--side);
      text-align: center;
      text-wrap: balance;
    }
    .count {
      padding: 24px var(--side) 22px;
    }
    .count.hit {
      animation: hit 0.35s ease-out;
    }
    @keyframes hit {
      from {
        transform: scale(1.25) rotate(-4deg);
      }
    }
    .action {
      width: calc(100% - 2 * var(--side));
      min-height: 72px;
      margin: 0 var(--side);
      font-size: 26px;
    }
    .line {
      min-height: 38px;
      padding-top: 11px;
      font-weight: 700;
    }
    section {
      padding: 16px var(--side) 6px;
    }
    h2 {
      padding-bottom: 7px;
      font-size: 20px;
      font-weight: 700;
    }
    .marks {
      display: flex;
      gap: 6px;
    }
    i {
      flex: 1;
      max-width: 26px;
      height: 40px;
      border: 2.5px solid var(--glaze);
      transform: rotate(4deg);
    }
    i:nth-of-type(3n) {
      transform: rotate(-3deg);
    }
    .on {
      background: var(--glaze);
    }
    li {
      display: grid;
      grid-template-columns: 38px 1fr auto;
      align-items: center;
      gap: 12px;
      min-height: 64px;
      border-top: 2px solid var(--glaze);
    }
    li span {
      font-size: 26px;
      font-weight: 700;
    }
    .foot {
      margin-top: auto;
      margin-bottom: -1px;
    }
  `,
})
export class Counter {
  protected readonly game = inject(Game);
  protected readonly isHit = signal(false);

  protected readonly marks = computed(() => {
    const { today = 0, limit = 0 } = this.game.view()?.counter ?? {};
    return Array.from({ length: limit }, (_, i) => i < today);
  });
  protected readonly ears = computed(() => {
    const view = this.game.view();
    return (view?.players ?? [])
      .filter(({ key }) => key !== view?.counter?.subject)
      .map(({ key, name }) => ({ key, name, count: view?.counter?.by[key] ?? 0 }))
      .sort((a, b) => b.count - a.count);
  });

  protected async tap(): Promise<void> {
    if (await this.game.tap()) this.isHit.set(true);
  }
}
