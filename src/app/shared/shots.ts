import { Component, computed, inject, input } from '@angular/core';
import type { Challenge } from '@game/view';
import { Viewer } from '../core/viewer';
import { Picture } from './picture';

/** The pictures that were for all of them, large. */
@Component({
  selector: 'app-shots',
  imports: [Picture],
  template: `
    @if (shots().length > 0) {
      <ul [class.pairs]="shots().length > 1">
        @for (shot of shots(); track shot.entry.id) {
          <li>
            <button type="button" (click)="viewer.open(shot.entry)">
              <app-picture [entry]="shot.entry" />
            </button>
            <span>{{ shot.label }}</span>
          </li>
        }
      </ul>
    }
  `,
  styles: `
    :host {
      display: block;
    }
    ul {
      display: grid;
      gap: 6px;
      margin: 16px var(--side) 0;
      padding: 6px;
      background: var(--glaze);
      color: var(--white);
    }
    .pairs {
      grid-template-columns: 1fr 1fr;
    }
    li {
      min-width: 0;
      text-align: center;
    }
    button {
      display: block;
      width: 100%;
      aspect-ratio: 4 / 3;
      overflow: hidden;
    }
    app-picture {
      height: 100%;
    }
    span {
      display: block;
      padding: 5px 2px 3px;
      font-size: 16.5px;
      line-height: 1.15;
      text-wrap: balance;
    }
  `,
})
export class Shots {
  protected readonly viewer = inject(Viewer);
  readonly challenge = input.required<Challenge>();

  protected readonly shots = computed(() =>
    this.challenge()
      .slots.filter((slot) => slot.owner === null)
      .flatMap(({ label, entry }) => (entry ? [{ label, entry }] : [])),
  );
}
