import { Component, computed, inject, input } from '@angular/core';
import type { Scene } from '@game/scene';
import { Game } from '../core/game';
import { Drawing } from './drawing';

/** The figure of one player, told apart by what they wear. */
@Component({
  selector: 'app-person',
  imports: [Drawing],
  template: '<app-drawing [scene]="scene()" />',
  host: { 'aria-hidden': 'true' },
  styles: `
    :host {
      display: block;
    }
  `,
})
export class Person {
  private readonly game = inject(Game);
  readonly player = input.required<string>();
  readonly clip = input('stand');

  protected readonly scene = computed<Scene>(() => ({
    w: 80,
    ground: null,
    items: [
      {
        k: 'figure',
        x: 38,
        y: 112,
        s: 1.24,
        clip: this.clip(),
        wear: this.game.player(this.player())?.wear,
      },
    ],
  }));
}
