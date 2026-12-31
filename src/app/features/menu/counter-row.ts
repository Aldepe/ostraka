import { Component, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { CounterView } from '@game/view';
import { Game } from '../../core/game';
import { Lettering } from '../../shared/lettering';

/** The counter in the menu: how it goes, and the button to add one without going in. */
@Component({
  selector: 'app-counter-row',
  imports: [Lettering, RouterLink],
  template: `
    <a routerLink="/contador">
      <span class="count" [class.hit]="isHit()" (animationend)="isHit.set(false)">
        <app-lettering [lines]="[counter().total + '']" [size]="34" [weight]="1.6" />
      </span>
      <span class="text">
        <app-lettering [lines]="[counter().title]" [size]="15" [weight]="1.9" />
        <span aria-live="polite">{{ counter().line || counter().about }}</span>
      </span>
    </a>
    @if (counter().canTap) {
      <button type="button" class="action" (click)="tap()">{{ counter().button }}</button>
    }
  `,
  styles: `
    :host {
      display: flex;
      align-items: center;
      gap: 10px;
      padding-right: 16px;
    }
    a {
      flex: 1;
      display: grid;
      grid-template-columns: 58px 1fr;
      align-items: center;
      gap: 13px;
      min-width: 0;
      min-height: 80px;
      padding: 7px 0 7px 16px;
      color: inherit;
      text-decoration: none;
    }
    .count.hit {
      animation: hit 0.3s ease-out;
    }
    @keyframes hit {
      from {
        transform: scale(1.35) rotate(-6deg);
      }
    }
    .text app-lettering {
      width: fit-content;
      max-width: 100%;
    }
    .text > span {
      display: block;
      padding-top: 5px;
      font-size: 17.5px;
      line-height: 1.18;
      text-wrap: balance;
    }
    .action {
      flex: none;
      width: auto;
      min-width: 78px;
      min-height: 56px;
      padding: 6px 12px 8px;
    }
  `,
})
export class CounterRow {
  private readonly game = inject(Game);
  readonly counter = input.required<CounterView>();
  protected readonly isHit = signal(false);

  protected async tap(): Promise<void> {
    if (await this.game.tap()) this.isHit.set(true);
  }
}
