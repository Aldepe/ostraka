import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { Scene } from '@game/scene';
import { Band } from '../../shared/band';
import { Drawing } from '../../shared/drawing';
import { Lettering } from '../../shared/lettering';

const LOST: Scene = {
  items: [
    { k: 'column', x: 52, h: 62 },
    { k: 'column', x: 214, h: 26 },
    { k: 'path', fill: 'ink', d: 'M232,104V93H270V104Z' },
    { k: 'figure', x: 134, clip: 'look', right: 'lens' },
  ],
};

@Component({
  selector: 'app-not-found',
  imports: [Band, Drawing, Lettering, RouterLink],
  template: `
    <app-band name="meander" [height]="18" />
    <h1><app-lettering [lines]="['404']" [size]="60" [weight]="1.4" [painted]="true" /></h1>
    <app-drawing [scene]="scene" />
    <p>aquí no hay nada. ni ruinas</p>
    <a class="action" routerLink="/">ir al menú</a>
  `,
  styles: `
    h1 {
      padding: 30px 20px 10px;
    }
    app-drawing {
      padding: 0 14px;
    }
    p {
      padding: 20px var(--side);
      font-size: 22px;
      text-align: center;
    }
    a {
      display: grid;
      place-items: center;
      width: calc(100% - 2 * var(--side));
      margin: 0 var(--side);
      text-decoration: none;
    }
  `,
})
export class NotFound {
  protected readonly scene = LOST;
}
