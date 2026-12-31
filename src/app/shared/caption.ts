import { Component } from '@angular/core';

/** The title over a video. It looks as in every other place where these videos live, and not as the rest. */
@Component({
  selector: 'app-caption',
  template: '<span><ng-content /></span>',
  styles: `
    :host {
      position: absolute;
      inset: 0;
      padding: 6% 5% 0;
      container-type: inline-size;
      text-align: center;
      pointer-events: none;
    }
    span {
      box-decoration-break: clone;
      -webkit-box-decoration-break: clone;
      padding: 0.16em 0.5em 0.22em;
      border-radius: 0.36em;
      background: #fff;
      color: #111;
      font:
        700 clamp(11px, 6.2cqi, 21px) / 1.62 system-ui,
        sans-serif;
    }
  `,
})
export class Caption {}
