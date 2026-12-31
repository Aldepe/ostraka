import { Component, computed, input, signal } from '@angular/core';
import type { Challenge } from '@game/view';
import { Blocks } from '../../shared/blocks';
import { Lettering } from '../../shared/lettering';
import { Sheet } from '../../shared/sheet';
import { Place } from './place';

/** Papers that a photo opens. The closed ones ask for theirs. */
@Component({
  selector: 'app-papers',
  imports: [Blocks, Lettering, Place, Sheet],
  template: `
    <ul>
      @for (row of rows(); track row.paper.id) {
        <li>
          @if (row.paper.body) {
            <button type="button" (click)="reading.set(row.paper.id)">
              <b>{{ row.paper.title }}</b><span>leer</span>
            </button>
          } @else {
            <p>
              <b>{{ row.paper.title }}</b><br />hace falta una foto: {{ row.paper.needs }}
            </p>
            @if (row.slot; as slot) {
              <app-place
                [slot]="slot"
                [players]="challenge().players"
                [isOver]="challenge().state === 'done'"
                button="subir foto"
              />
            }
          }
        </li>
      }
    </ul>
    <app-sheet
      [open]="paper() !== undefined"
      [label]="paper()?.title ?? ''"
      (closed)="reading.set(null)"
    >
      @if (paper(); as open) {
        <h2><app-lettering [lines]="[open.title]" [size]="20" /></h2>
        <app-blocks [blocks]="open.body ?? []" />
        <button type="button" class="action" (click)="reading.set(null)">cerrar</button>
      }
    </app-sheet>
  `,
  styles: `
    :host {
      display: block;
      padding-top: 9px;
    }
    li {
      padding: 8px 0 10px;
      border-top: 2px solid currentColor;
    }
    li > button {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 14px;
      width: 100%;
      min-height: 44px;
      text-align: left;
      line-height: 1.2;
    }
    li > button span {
      text-decoration: underline;
      text-decoration-thickness: 2px;
      text-underline-offset: 4px;
      font-weight: 700;
    }
    p {
      line-height: 1.25;
      text-wrap: pretty;
    }
    .action {
      margin-top: 20px;
    }
  `,
})
export class Papers {
  readonly challenge = input.required<Challenge>();
  protected readonly reading = signal<string | null>(null);

  protected readonly rows = computed(() => {
    const { papers, slots } = this.challenge();
    return papers.map((paper) => ({
      paper,
      slot: slots.find((slot) => slot.key === paper.slot),
    }));
  });
  protected readonly paper = computed(() =>
    this.challenge().papers.find((paper) => paper.id === this.reading() && paper.body),
  );
}
