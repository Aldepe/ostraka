import { Component, inject } from '@angular/core';
import type { Scene } from '@game/scene';
import { Game } from '../../core/game';
import { Band } from '../../shared/band';
import { Drawing } from '../../shared/drawing';
import { Lettering } from '../../shared/lettering';
import { Amphora } from './amphora';

/** Something under a cloth, and two who do not let anybody come near. */
const COVERED: Scene = {
  items: [
    { k: 'path', fill: 'ink', d: 'M88,104V94H192V104Z' },
    {
      k: 'path',
      fill: 'accent',
      d: 'M-46,0C-42,-30 -36,-58 -22,-78C-14,-92 14,-94 22,-78C36,-58 42,-30 46,0Q34,-7 23,0Q11,-7 0,0Q-11,-7 -23,0Q-34,-7 -46,0Z',
      move: [
        [0, 140, 94],
        [2.6, 140, 94],
        [2.72, 142, 94, 1.6],
        [2.84, 138, 94, -1.6],
        [2.96, 141.5, 94, 1.2],
        [3.1, 140, 94],
        [5, 140, 94],
      ],
    },
    {
      k: 'path',
      stroke: 'clay',
      w: 1.7,
      d: 'M124,30C116,50 110,70 107,90M140,26V88M156,30C164,50 170,70 173,90',
    },
    { k: 'figure', x: 40, clip: 'statue', wear: ['helmet', 'coat'], left: 'spear', s: 1.1 },
    {
      k: 'figure',
      x: 240,
      clip: 'statue',
      wear: ['helmet', 'coat'],
      left: 'spear',
      s: 1.1,
      dir: -1,
      phase: 1,
    },
  ],
};

/** The whole trip in one picture. Until the end, nobody knows what it looks like. */
@Component({
  selector: 'app-collage',
  imports: [Amphora, Band, Drawing, Lettering],
  template: `
    @if (game.view()?.collage; as collage) {
      @if (collage.isOpen) {
        <app-amphora />
      } @else {
        <app-band name="meander" [height]="18" />
        <h1><app-lettering [lines]="['COLLAGE', 'FINAL']" [size]="34" [painted]="true" /></h1>
        <app-drawing [scene]="covered" />
        <app-band name="zigzag" [height]="11" />
        <p class="line">{{ collage.line }}</p>
        <p>
          Se destapa cuando acabe la última prueba del viaje. Mientras tanto, id subiendo cosas.
        </p>
        <app-band class="foot" name="rays" [height]="28" />
      }
    }
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
    }
    app-amphora {
      flex: 1;
    }
    h1 {
      padding: 24px 20px 10px;
    }
    app-drawing {
      padding: 0 14px;
    }
    p {
      padding: 10px var(--side) 0;
      text-align: center;
      text-wrap: balance;
    }
    .line {
      padding-top: 20px;
      font-size: 22px;
      font-weight: 700;
      line-height: 1.2;
    }
    .foot {
      margin-top: auto;
      margin-bottom: -1px;
    }
  `,
})
export class Collage {
  protected readonly game = inject(Game);
  protected readonly covered = COVERED;
}
