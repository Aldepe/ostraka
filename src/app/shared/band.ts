import { Component, computed, input } from '@angular/core';
import { BANDS, type Band as Tile, type BandName } from '../draw/bands';

/** A band painted from side to side. */
@Component({
  selector: 'app-band',
  template: '',
  host: {
    'aria-hidden': 'true',
    '[style.height.px]': 'height()',
    '[style.mask-image]': 'tile()',
    '[style.-webkit-mask-image]': 'tile()',
  },
  styles: `
    :host {
      display: block;
      flex: none;
      background: currentColor;
      mask-size: auto 100%;
      mask-repeat: round no-repeat;
    }
  `,
})
export class Band {
  readonly name = input.required<BandName>();
  readonly height = input(18);

  protected readonly tile = computed(() => {
    const { width, height, strokes, fills }: Tile = BANDS[this.name()];
    const lines = strokes.map(({ d, w }) => `<path d="${d}" stroke-width="${w}"/>`).join('');
    const shapes = fills.map((d) => `<path d="${d}" fill="#000" stroke="none"/>`).join('');
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" preserveAspectRatio="none" fill="none" stroke="#000">${lines}${shapes}</svg>`;
    return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
  });
}
