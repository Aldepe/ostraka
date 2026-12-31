import { Component, computed, inject, input } from '@angular/core';
import type { ModelDef } from '@game/content';
import type { Challenge, EntryView } from '@game/view';
import { Viewer } from '../../core/viewer';
import { Picture } from '../../shared/picture';

/** A picture that nobody has sent, to be looked at with the same eyes as the others. */
export const asEntry = ({ id, credit }: ModelDef): EntryView => ({
  id,
  challenge: '',
  by: null,
  mine: false,
  media: 'photo',
  seconds: null,
  people: [],
  at: 0,
  caption: null,
  remark: credit,
  canRemove: false,
  score: null,
});

/** The picture to copy, and next to it the copy once there is one. */
@Component({
  selector: 'app-model',
  imports: [Picture],
  template: `
    @if (challenge().model; as model) {
      <div [class.pair]="copy()">
        <figure>
          <button type="button" (click)="viewer.open(original())">
            <app-picture [entry]="original()" [alt]="model.alt" [whole]="!copy()" />
          </button>
          <figcaption>
            {{ copy() ? 'la original' : 'esta es la foto. tócala para verla grande' }}
          </figcaption>
        </figure>
        @if (copy(); as entry) {
          <figure>
            <button type="button" (click)="viewer.open(entry)">
              <app-picture [entry]="entry" />
            </button>
            <figcaption>la vuestra</figcaption>
          </figure>
        }
      </div>
    }
  `,
  styles: `
    :host {
      display: block;
      padding: 6px 22px 0;
    }
    div {
      padding: 7px;
      background: var(--glaze);
      color: var(--white);
    }
    .pair {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 7px;
    }
    button {
      display: block;
      width: 100%;
      overflow: hidden;
    }
    .pair button {
      aspect-ratio: 3 / 4;
    }
    app-picture {
      width: 100%;
    }
    .pair app-picture {
      height: 100%;
    }
    figcaption {
      padding: 6px 4px 1px;
      font-size: 16.5px;
      line-height: 1.2;
      text-align: center;
    }
  `,
})
export class Model {
  protected readonly viewer = inject(Viewer);
  readonly challenge = input.required<Challenge>();

  protected readonly original = computed(() => {
    const { model } = this.challenge();
    return asEntry(model ?? { id: '', alt: '', credit: '' });
  });
  protected readonly copy = computed(
    () => this.challenge().slots.find((slot) => slot.entry)?.entry ?? null,
  );
}
