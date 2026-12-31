import { Component, computed, inject, signal } from '@angular/core';
import { Game } from '../../core/game';
import { Band } from '../../shared/band';
import { Lettering } from '../../shared/lettering';

/** A number and a button. It can be pressed as many times as it is heard. */
@Component({
  selector: 'app-counter',
  imports: [Band, Lettering],
  template: `
    <app-band name="meander" [height]="18" />
    @if (game.view()?.counter; as counter) {
      <h1><app-lettering [lines]="[counter.title]" [size]="32" [painted]="true" /></h1>
      <div [class.hit]="isHit()" (animationend)="isHit.set(false)">
        <app-lettering [lines]="[counter.total + '']" [size]="size()" [weight]="1.3" />
      </div>
      @if (counter.canTap) {
        <button type="button" class="action" (click)="tap()">{{ counter.button }}</button>
      }
      <p aria-live="polite">{{ counter.line || counter.about }}</p>
    }
    <app-band class="foot" name="rays" [height]="28" />
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
    }
    h1 {
      padding: 26px 20px 0;
    }
    div {
      display: grid;
      flex: 1;
      align-content: center;
      min-height: 220px;
      padding: 24px;
    }
    .hit {
      animation: hit 0.3s ease-out;
    }
    @keyframes hit {
      from {
        transform: scale(1.3) rotate(-4deg);
      }
    }
    .action {
      width: calc(100% - 44px);
      min-height: 124px;
      margin: 0 22px;
      font-size: 34px;
      user-select: none;
    }
    p {
      min-height: 76px;
      padding: 16px 28px 20px;
      font-size: 22px;
      line-height: 1.25;
      text-align: center;
      text-wrap: balance;
    }
    .foot {
      margin-bottom: -1px;
    }
  `,
})
export class Counter {
  protected readonly game = inject(Game);
  protected readonly isHit = signal(false);
  /** As large as it fits, however many there are. */
  protected readonly size = computed(() => {
    const digits = `${this.game.view()?.counter?.total ?? 0}`.length;
    return [190, 190, 150, 110, 84][Math.min(digits, 4)];
  });

  protected async tap(): Promise<void> {
    if (await this.game.tap()) this.isHit.set(true);
  }
}
