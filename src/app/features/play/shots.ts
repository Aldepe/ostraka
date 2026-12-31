import { Component, computed, inject, input } from '@angular/core';
import type { Challenge } from '@game/view';
import { Viewer } from '../../core/viewer';
import { Picture } from '../../shared/picture';

/** The pictures that were for all of them. A touch makes them as large as the phone. */
@Component({
  selector: 'app-shots',
  imports: [Picture],
  template: `
    @if (shots().length > 0) {
      <ul [class.one]="shots().length === 1">
        @for (shot of shots(); track shot.id) {
          <li>
            <button type="button" (click)="viewer.open([shot])">
              <app-picture [entry]="shot" />
            </button>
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
      grid-template-columns: 1fr 1fr;
      gap: 7px;
      margin: 20px 22px 0;
      padding: 7px;
      background: var(--glaze);
    }
    .one {
      grid-template-columns: 1fr;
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
  `,
})
export class Shots {
  protected readonly viewer = inject(Viewer);
  readonly challenge = input.required<Challenge>();

  protected readonly shots = computed(() =>
    this.challenge()
      .slots.filter((slot) => slot.owner === null)
      .flatMap(({ entry }) => (entry ? [entry] : [])),
  );
}
