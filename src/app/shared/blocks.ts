import { Component, input } from '@angular/core';
import type { Block } from '@game/content';
import { Drawing } from './drawing';

/** A text with its quotes, tables and drawings. */
@Component({
  selector: 'app-blocks',
  imports: [Drawing],
  template: `
    @for (block of blocks(); track $index) {
      @if ('p' in block) {
        <p>{{ block.p }}</p>
      } @else if ('quote' in block) {
        <blockquote>{{ block.quote }}</blockquote>
      } @else if ('table' in block) {
        <div class="scroll">
          <table>
            @for (row of block.table; track $index; let first = $first) {
              <tr>
                @for (cell of row; track $index) {
                  @if (first) {
                    <th>{{ cell }}</th>
                  } @else {
                    <td>{{ cell }}</td>
                  }
                }
              </tr>
            }
          </table>
        </div>
      } @else {
        <figure>
          <app-drawing [scene]="block.scene" />
          @if (block.caption) {
            <figcaption>{{ block.caption }}</figcaption>
          }
        </figure>
      }
    }
  `,
  styles: `
    :host {
      display: block;
    }
    p,
    blockquote,
    figure,
    .scroll {
      margin: 0;
      padding: 8px 0 0;
      text-wrap: pretty;
    }
    blockquote {
      margin-top: 10px;
      padding: 1px 0 3px 15px;
      border-left: 4px solid currentColor;
      font-style: italic;
    }
    .scroll {
      overflow-x: auto;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      font-size: 17px;
      line-height: 1.2;
      font-variant-numeric: tabular-nums;
    }
    th,
    td {
      padding: 6px 10px 7px 0;
      border-bottom: 1.5px solid currentColor;
      text-align: left;
      vertical-align: top;
    }
    figcaption {
      padding-top: 6px;
      font-size: 16.5px;
    }
  `,
})
export class Blocks {
  readonly blocks = input.required<Block[]>();
}
