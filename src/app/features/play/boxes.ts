import { Component, computed, inject, input, signal } from '@angular/core';
import type { Scene } from '@game/scene';
import type { Challenge, PaperView, SlotView } from '@game/view';
import { Delivery } from '../../core/delivery';
import { Queue } from '../../core/queue';
import { Viewer } from '../../core/viewer';
import { Blocks } from '../../shared/blocks';
import { Drawing } from '../../shared/drawing';
import { Lettering } from '../../shared/lettering';
import { Picture } from '../../shared/picture';
import { Sheet } from '../../shared/sheet';

/** What has been delivered and cannot be seen yet is inside a jar. */
const KEPT: Scene = { w: 90, ground: null, items: [{ k: 'jar', x: 45, y: 100, s: 1.9 }] };

/** Where the photos and the videos go. A single one is a button, and several are boxes to fill. */
@Component({
  selector: 'app-boxes',
  imports: [Blocks, Drawing, Lettering, Picture, Sheet],
  template: `
    @if (single(); as slot) {
      <button
        type="button"
        [class]="isSecond() ? 'action quiet' : 'action'"
        (click)="delivery.start(slot)"
      >
        {{ slot.media === 'photo' ? 'adjuntar' : 'grabar' }} {{ slot.label }}
      </button>
    } @else if (boxes().length > 0) {
      <ul [class.one]="boxes().length === 1">
        @for (box of boxes(); track box.slot.id) {
          <li>
            @if (box.paper?.body) {
              <button type="button" class="paper" (click)="reading.set(box.paper?.id ?? null)">
                @if (box.slot.entry; as entry) {
                  <app-picture [entry]="entry" [small]="true" />
                }
                <b>{{ box.paper?.title }}</b>
              </button>
            } @else if (box.slot.entry; as entry) {
              <button type="button" (click)="viewer.open([entry])">
                <app-picture [entry]="entry" />
              </button>
            } @else if (queue.pending()[box.slot.id]; as parcel) {
              <span class="parcel" role="status">
                <img [src]="parcel.thumb" alt="" />
                <i [style.transform]="'scaleX(' + (parcel.part ?? 0) + ')'"></i>
                <b>{{ parcel.part === null ? 'sin red. sale luego' : 'subiendo' }}</b>
              </span>
            } @else if (box.slot.delivered) {
              <span><app-drawing [scene]="kept" /></span>
            } @else {
              <button type="button" class="empty" (click)="delivery.start(box.slot)">
                <app-lettering [lines]="['+']" [size]="30" [weight]="1.5" aria-hidden="true" />
                <b>{{ box.slot.label }}</b>
              </button>
            }
          </li>
        }
      </ul>
    }
    <app-sheet
      [open]="paper() !== undefined"
      [label]="paper()?.title ?? ''"
      (closed)="reading.set(null)"
    >
      @if (paper(); as open) {
        <h2><app-lettering [lines]="[open.title.toUpperCase()]" [size]="22" /></h2>
        <app-blocks [blocks]="open.body ?? []" />
        <button type="button" class="action" (click)="reading.set(null)">cerrar</button>
      }
    </app-sheet>
  `,
  styles: `
    :host {
      display: block;
    }
    :host > .action {
      width: calc(100% - 44px);
      min-height: 64px;
      margin: 20px 22px 0;
      font-size: 23px;
    }
    .quiet {
      margin-top: 12px;
    }
    ul {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 10px;
      padding: 20px 22px 0;
    }
    .one {
      grid-template-columns: 1fr;
    }
    li > :not(.empty) {
      background: var(--glaze);
      color: var(--white);
    }
    li > * {
      position: relative;
      display: grid;
      place-items: center;
      width: 100%;
      aspect-ratio: 1;
      overflow: hidden;
      line-height: 1.2;
    }
    .one > li > * {
      aspect-ratio: 4 / 3;
    }
    .empty {
      place-content: center;
      gap: 12px;
      padding: 10px;
      box-shadow: inset 0 0 0 3px var(--glaze);
      font-size: 20px;
      text-wrap: balance;
    }
    app-picture,
    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
    .parcel img {
      filter: brightness(0.5);
    }
    .parcel b,
    .paper b {
      position: absolute;
      inset: 0;
      display: grid;
      place-items: center;
      padding: 12px;
      text-wrap: balance;
    }
    .paper b {
      background: #190d08a6;
      font-size: 20px;
    }
    .parcel i {
      position: absolute;
      inset: auto 0 0;
      height: 10px;
      background: var(--white);
      transform-origin: left;
      transition: transform 0.4s;
    }
    app-drawing {
      width: 60px;
      color: var(--clay);
      --ground: var(--glaze);
    }
    app-sheet .action {
      margin-top: 20px;
    }
  `,
})
export class Boxes {
  protected readonly kept = KEPT;
  protected readonly delivery = inject(Delivery);
  protected readonly viewer = inject(Viewer);
  protected readonly queue = inject(Queue);
  readonly challenge = input.required<Challenge>();
  /** There is another button that matters more. */
  readonly isSecond = input(false);
  protected readonly reading = signal<string | null>(null);

  protected readonly boxes = computed(() => {
    const { slots, papers } = this.challenge();
    return slots
      .filter((slot) => slot.mine || (slot.owner === null && slot.delivered))
      .map((slot): { slot: SlotView; paper: PaperView | undefined } => ({
        slot,
        paper: papers.find((paper) => paper.slot === slot.key),
      }));
  });
  protected readonly single = computed(() => {
    const [only, ...more] = this.boxes();
    if (!only || more.length > 0 || !only.slot.mine || only.slot.delivered) return null;
    return only.slot.id in this.queue.pending() ? null : only.slot;
  });
  protected readonly paper = computed(() =>
    this.challenge().papers.find((paper) => paper.id === this.reading() && paper.body),
  );
}
