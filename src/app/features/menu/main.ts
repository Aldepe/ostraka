import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { Challenge } from '@game/view';
import { Game } from '../../core/game';
import { timeOf } from '../../core/words';
import { Band } from '../../shared/band';
import { Drawing } from '../../shared/drawing';
import { Lettering } from '../../shared/lettering';

const BUTTONS = { mine: 'jugar', others: 'ver cómo va', closed: '', over: 'ver cómo quedó' };

/** The challenge of the day in the menu: what it is called, and what this player has to do now. */
@Component({
  selector: 'app-main',
  imports: [Band, Drawing, Lettering, RouterLink],
  template: `
    @let one = challenge();
    <a [routerLink]="['/reto', one.id]">
      <h2>
        <app-lettering
          [lines]="one.title.length ? one.title : ['A LAS ' + time()]"
          [size]="size()"
          [weight]="1.6"
          [painted]="true"
        />
      </h2>
      @if (one.scene; as scene) {
        <app-drawing [scene]="scene" />
        <app-band name="zigzag" [height]="11" />
      }
      <p>
        @if (status().is === 'mine') {
          <b>te toca</b>
        }
        <span>{{ one.state === 'waiting' ? 'pasa algo' : status().text }}</span>
      </p>
      @if (button(); as text) {
        <span class="action">{{ text }}</span>
      }
    </a>
  `,
  styles: `
    :host {
      display: block;
    }
    a {
      display: block;
      padding: 18px 0 20px;
      color: inherit;
      text-decoration: none;
    }
    h2 {
      padding: 0 16px 8px;
    }
    app-drawing {
      padding: 0 14px;
      margin-top: -4px;
    }
    p {
      padding: 12px var(--side) 0;
      font-size: 22px;
      line-height: 1.2;
      text-align: center;
      text-wrap: balance;
    }
    p b,
    p span {
      display: block;
    }
    p b {
      font-size: 19px;
    }
    .action {
      display: grid;
      place-items: center;
      width: calc(100% - 2 * var(--side));
      margin: 14px var(--side) 0;
    }
  `,
})
export class Main {
  private readonly game = inject(Game);
  readonly challenge = input.required<Challenge>();

  protected readonly status = computed(() => this.game.status(this.challenge()));
  protected readonly button = computed(() => BUTTONS[this.status().is]);
  protected readonly time = computed(() => timeOf(this.challenge().opensAt));
  protected readonly size = computed(() => {
    const longest = Math.max(...this.challenge().title.map((line) => line.length), 0);
    return longest > 13 ? 25 : 31;
  });
}
