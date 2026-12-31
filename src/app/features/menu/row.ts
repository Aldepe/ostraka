import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Lettering } from '../../shared/lettering';

/** One option of the menu. The ones that wait for this player are the other way round, in black. */
@Component({
  selector: 'app-row',
  imports: [Lettering, RouterLink],
  template: `
    <a [routerLink]="link()" [class.mine]="isMine()">
      <span class="icon"><ng-content /></span>
      <span class="text">
        <app-lettering [lines]="[title()]" [size]="15" [weight]="1.9" />
        <span>
          @if (isMine()) {
            <b>te toca:</b>
          }
          {{ text() }}
        </span>
      </span>
      <svg viewBox="0 0 10 18" aria-hidden="true"><path d="M2,2L8,9L2,16" /></svg>
    </a>
  `,
  styles: `
    :host {
      display: block;
    }
    a {
      display: grid;
      grid-template-columns: 58px 1fr 10px;
      align-items: center;
      gap: 13px;
      min-height: 80px;
      padding: 7px 20px 7px 16px;
      color: inherit;
      text-decoration: none;
    }
    .mine {
      background: var(--glaze);
      color: var(--white);
      --ground: var(--glaze);
    }
    .icon {
      display: grid;
      place-items: center;
      width: 58px;
      height: 64px;
      overflow: hidden;
    }
    .icon ::ng-deep > * {
      width: 100%;
    }
    .icon ::ng-deep > app-picture {
      height: 58px;
    }
    .mine .icon {
      color: var(--clay);
      --accent: var(--white);
      --light: var(--glaze);
    }
    .text {
      min-width: 0;
    }
    app-lettering {
      width: fit-content;
      max-width: 100%;
    }
    .text > span {
      display: -webkit-box;
      -webkit-box-orient: vertical;
      -webkit-line-clamp: 2;
      overflow: hidden;
      padding-top: 5px;
      font-size: 17.5px;
      line-height: 1.18;
      text-wrap: pretty;
    }
    .mine b {
      color: var(--dusk);
    }
    svg {
      width: 10px;
      fill: none;
      stroke: currentColor;
      stroke-width: 2.6;
      stroke-linecap: round;
      stroke-linejoin: round;
    }
  `,
})
export class Row {
  readonly link = input.required<string[]>();
  readonly title = input.required<string>();
  readonly text = input.required<string>();
  readonly isMine = input(false);
}
