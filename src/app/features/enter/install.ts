import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Band } from '../../shared/band';
import { Code } from '../../shared/code';
import { Lettering } from '../../shared/lettering';

/** How it becomes an app of an iPhone. The one of the home screen does not share anything with Safari. */
@Component({
  selector: 'app-install',
  imports: [Band, Code, Lettering, RouterLink],
  template: `
    <app-band name="tongues" [height]="16" />
    <h1><app-lettering [lines]="['PONLA EN', 'TU MÓVIL']" [size]="30" [painted]="true" /></h1>
    <ol>
      <li>
        <app-lettering [lines]="['1']" [size]="22" aria-hidden="true" />
        <span>
          Abajo, en Safari, toca
          <svg viewBox="0 0 24 26" role="img" aria-label="el botón de compartir">
            <path d="M7,9H4V24H20V9H17M12,16V2M7.500,6L12,1.500L16.500,6" />
          </svg>
          y luego «Añadir a pantalla de inicio».
        </span>
      </li>
      <li>
        <app-lettering [lines]="['2']" [size]="22" aria-hidden="true" />
        <span>Abre Ostraka desde el icono nuevo. Te pedirá un código. Es este:</span>
      </li>
    </ol>
    <app-code />
    <p>Si no la quieres instalar, funciona igual desde aquí. Solo es más incómodo.</p>
    <a class="action quiet" routerLink="/">seguir en el navegador</a>
  `,
  styles: `
    :host {
      display: block;
      padding-bottom: 30px;
    }
    h1 {
      padding: 26px 20px 12px;
    }
    li {
      display: grid;
      grid-template-columns: 26px 1fr;
      gap: 12px;
      padding: 9px var(--side);
      font-size: 20px;
      text-wrap: pretty;
    }
    svg[role='img']:not(app-lettering svg) {
      display: inline-block;
      width: 22px;
      margin: 0 3px;
      vertical-align: -5px;
      fill: none;
      stroke: currentColor;
      stroke-width: 2;
    }
    app-code,
    a {
      width: calc(100% - 2 * var(--side));
      margin: 12px var(--side) 0;
    }
    p {
      padding: 24px var(--side) 0;
      text-wrap: pretty;
    }
    a {
      display: grid;
      place-items: center;
      text-decoration: none;
    }
  `,
})
export class Install {}
