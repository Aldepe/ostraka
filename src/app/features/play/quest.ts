import { Component, computed, inject, input } from '@angular/core';
import { Game } from '../../core/game';
import { Band } from '../../shared/band';
import { Play } from './play';

/** The challenge of one person, that lasts the whole trip. */
@Component({
  selector: 'app-quest',
  imports: [Band, Play],
  template: `
    <app-band name="meander" [height]="18" />
    @if (challenge(); as one) {
      <app-play [challenge]="one" [hasScene]="true" />
    }
    <app-band class="foot" name="rays" [height]="28" />
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
    }
    .foot {
      margin-top: auto;
      margin-bottom: -1px;
    }
  `,
})
export class Quest {
  private readonly game = inject(Game);
  /** Comes from the address. */
  readonly id = input.required<string>();
  protected readonly challenge = computed(() => this.game.challenge(this.id()));
}
