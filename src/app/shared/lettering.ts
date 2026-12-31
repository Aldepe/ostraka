import { Component, computed, input } from '@angular/core';
import { lettering } from '../draw/letters';

/** Words painted stroke by stroke, as on an old pot. They are read as normal text. */
@Component({
  selector: 'app-lettering',
  template: `
    <svg
      role="img"
      [attr.aria-label]="lines().join(' ')"
      [attr.viewBox]="drawn().box"
      [attr.width]="(drawn().width * size()) / 10"
      [attr.height]="(drawn().height * size()) / 10"
      [attr.stroke-width]="weight()"
      [class.painted]="painted()"
    >
      @for (path of drawn().paths; track $index) {
        <path [attr.d]="path" pathLength="1" [style.animation-delay.ms]="$index * 34" />
      }
    </svg>
  `,
  styles: `
    :host {
      display: block;
    }
    svg {
      height: auto;
      margin: 0 auto;
      overflow: visible;
      fill: none;
      stroke: currentColor;
      stroke-linecap: round;
      stroke-linejoin: round;
    }
    .painted path {
      stroke-dasharray: 1;
      stroke-dashoffset: 1;
      animation: paint 0.3s ease-out forwards;
    }
    @keyframes paint {
      to {
        stroke-dashoffset: 0;
      }
    }
  `,
})
export class Lettering {
  readonly lines = input.required<string[]>();
  /** Height of a letter, in pixels. */
  readonly size = input(24);
  readonly weight = input(1.7);
  readonly painted = input(false);

  protected readonly drawn = computed(() => lettering(this.lines()));
}
