import { Component, computed, inject, input, signal } from '@angular/core';
import type { ModelDef } from '@game/content';
import type { Challenge, EntryView } from '@game/view';
import { Delivery } from '../../core/delivery';
import { Game } from '../../core/game';
import { Queue } from '../../core/queue';
import { Viewer } from '../../core/viewer';
import { Lettering } from '../../shared/lettering';
import { Picture } from '../../shared/picture';

const MARKS = Array.from({ length: 10 }, (_, i) => i + 1);

/** A picture that nobody has sent, to be looked at with the same eyes as the others. */
export function asEntry(model: ModelDef): EntryView;
export function asEntry(model: ModelDef | null): EntryView | null;
export function asEntry(model: ModelDef | null): EntryView | null {
  if (!model) return null;
  return {
    id: model.id,
    challenge: '',
    by: null,
    mine: false,
    media: 'photo',
    seconds: null,
    at: 0,
    caption: null,
    title: model.credit,
    score: null,
  };
}

/** A picture to copy and nothing else: the picture, the button, and then both of them side by side. */
@Component({
  selector: 'app-copy',
  imports: [Lettering, Picture],
  template: `
    @if (challenge().model; as model) {
      <div class="frame" [class.pair]="isPair()" [class.wide]="isWide()">
        <button type="button" (click)="viewer.open([original()])">
          <app-picture
            [entry]="original()"
            [alt]="model.alt"
            [whole]="!isPair()"
            (measured)="isWide.set($event > 1.1)"
          />
        </button>
        @if (copy(); as entry) {
          <button type="button" (click)="viewer.open([entry])">
            <app-picture [entry]="entry" />
          </button>
        } @else if (parcel(); as parcel) {
          <span role="status">
            <img [src]="parcel.thumb" alt="" />
            <b>{{ parcel.part === null ? 'sin red. sale luego' : 'subiendo' }}</b>
          </span>
        }
      </div>
      @if (copy()?.title; as title) {
        <p>{{ title }}</p>
      }
      @if (slot(); as slot) {
        <button type="button" class="action" (click)="delivery.start(slot)">
          adjuntar {{ slot.label }}
        </button>
      }
      @if (copy()?.score; as score) {
        @if (challenge().scoring) {
          <div class="marks" role="group" aria-label="Nota">
            @for (mark of marks; track mark) {
              <button
                type="button"
                [class.on]="mark <= (score.mine ?? 0)"
                [attr.aria-pressed]="mark === score.mine"
                [attr.aria-label]="mark"
                (click)="give(mark)"
              >
                <app-lettering
                  [lines]="[mark + '']"
                  [size]="17"
                  [weight]="1.9"
                  aria-hidden="true"
                />
              </button>
            }
          </div>
        }
        <p>{{ score.count ? 'nota: ' + average() : 'aún sin nota' }}</p>
      }
    }
  `,
  styles: `
    :host {
      display: block;
    }
    .frame {
      margin: 0 22px;
      padding: 7px;
      background: var(--glaze);
      color: var(--white);
    }
    .pair {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 7px;
    }
    .frame > * {
      position: relative;
      display: block;
      width: 100%;
      overflow: hidden;
    }
    .pair > * {
      aspect-ratio: 3 / 4;
    }
    /* Side by side, two wide pictures would lose their ends. */
    .pair.wide {
      grid-template-columns: 1fr;
    }
    .pair.wide > * {
      aspect-ratio: 3 / 2;
    }
    app-picture {
      width: 100%;
    }
    .pair app-picture,
    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
    span img {
      filter: brightness(0.5);
    }
    span b {
      position: absolute;
      inset: 0;
      display: grid;
      place-items: center;
      padding: 10px;
      text-align: center;
    }
    .action {
      width: calc(100% - 44px);
      min-height: 64px;
      margin: 14px 22px 0;
      font-size: 23px;
    }
    .marks {
      display: grid;
      grid-template-columns: repeat(5, 1fr);
      gap: 6px;
      padding: 16px 22px 0;
    }
    .marks button {
      display: grid;
      place-items: center;
      height: 52px;
      border: 2.5px solid var(--glaze);
    }
    .on {
      background: var(--glaze);
      color: var(--clay);
    }
    p {
      padding-top: 13px;
      font-size: 23px;
      text-align: center;
    }
  `,
})
export class Copy {
  protected readonly marks = MARKS;
  protected readonly delivery = inject(Delivery);
  protected readonly viewer = inject(Viewer);
  private readonly game = inject(Game);
  private readonly queue = inject(Queue);
  readonly challenge = input.required<Challenge>();
  protected readonly isWide = signal(false);
  protected readonly isPair = computed(() => Boolean(this.copy() ?? this.parcel()));

  protected readonly original = computed(() =>
    asEntry(this.challenge().model ?? { id: '', alt: '', credit: '' }),
  );
  protected readonly copy = computed(
    () => this.challenge().slots.find((slot) => slot.entry)?.entry ?? null,
  );
  private readonly mine = computed(() =>
    this.challenge().slots.find((slot) => slot.mine && !slot.delivered),
  );
  protected readonly parcel = computed(() => this.queue.pending()[this.mine()?.id ?? '']);
  protected readonly slot = computed(() =>
    this.parcel() || this.challenge().state === 'done' ? null : (this.mine() ?? null),
  );
  protected readonly average = computed(() =>
    (this.copy()?.score?.average ?? 0).toLocaleString('es', { maximumFractionDigits: 1 }),
  );

  protected give(value: number): void {
    const entry = this.copy()?.id;
    if (entry) void this.game.act({ do: 'score', entry, value });
  }
}
