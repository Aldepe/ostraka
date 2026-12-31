import { Component, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import type { Scene } from '@game/scene';
import { Band } from '../../shared/band';
import { Drawing } from '../../shared/drawing';
import { Lettering } from '../../shared/lettering';
import { Notices } from '../../shared/notices';

/** A bell that rings by itself, and somebody who has heard it. */
const BELL: Scene = {
  items: [
    { k: 'path', stroke: 'ink', w: 3.4, d: 'M126,-14H222' },
    {
      k: 'path',
      fill: 'ink',
      d: 'M-3,0H3V9C15,11 20,22 21,38L27,48V52H-27V48L-21,38C-20,22 -15,11 -3,9ZM-6,55H6C5,61 -5,61 -6,55Z',
      move: [
        [0, 174, -13],
        [0.9, 174, -13],
        [1.05, 174, -13, 13],
        [1.25, 174, -13, -12],
        [1.45, 174, -13, 9],
        [1.65, 174, -13, -6],
        [1.85, 174, -13],
        [3, 174, -13],
      ],
    },
    { k: 'figure', x: 82, clip: 'look' },
  ],
};

/** Asked once, right after coming in from the home screen. It can be changed later in the page of each one. */
@Component({
  selector: 'app-ask',
  imports: [Band, Drawing, Lettering, Notices, RouterLink],
  template: `
    <app-band name="meander" [height]="18" />
    <h1><app-lettering [lines]="['AVISOS']" [size]="38" [painted]="true" /></h1>
    <app-drawing [scene]="scene" />
    <app-band name="zigzag" [height]="11" />
    <app-notices (answered)="router.navigate(['/'], { replaceUrl: true })" />
    <a class="link" routerLink="/" replaceUrl>ahora no</a>
  `,
  styles: `
    :host {
      display: block;
      padding-bottom: 30px;
    }
    h1 {
      padding: 26px 20px 8px;
    }
    app-drawing {
      padding: 0 14px;
    }
    app-notices {
      padding: 14px var(--side) 0;
      font-size: 21px;
      text-align: center;
    }
    a {
      display: grid;
      place-items: center;
      min-height: 52px;
      margin-top: 8px;
      color: inherit;
    }
  `,
})
export class Ask {
  protected readonly router = inject(Router);
  protected readonly scene = BELL;
}
