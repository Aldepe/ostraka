import { Component, computed, inject, input } from '@angular/core';
import type { Scene } from '@game/scene';
import type { SlotView } from '@game/view';
import { Delivery } from '../../core/delivery';
import { Game } from '../../core/game';
import { Queue } from '../../core/queue';
import { Viewer } from '../../core/viewer';
import { listOf } from '../../core/words';
import { Drawing } from '../../shared/drawing';
import { Picture } from '../../shared/picture';

/** What has been delivered and cannot be seen yet is inside a jar. */
const KEPT: Scene = { w: 90, ground: null, items: [{ k: 'jar', x: 45, y: 100, s: 1.9 }] };

/** The place of a photo or a video inside its step: the button to send it, how it goes, or what was sent. */
@Component({
  selector: 'app-place',
  imports: [Drawing, Picture],
  template: `
    @if (slot().entry; as entry) {
      <div class="sent">
        <button type="button" class="shot" (click)="viewer.open(entry)">
          <app-picture [entry]="entry" [small]="true" />
        </button>
        <span>{{ entry.mine ? 'subido' : 'lo ha subido ' + game.name(entry.by) }}</span>
      </div>
    } @else if (queue.pending()[slot().id]; as parcel) {
      <div class="sent" role="status">
        <span class="shot parcel">
          <img [src]="parcel.thumb" alt="" />
          <i [style.transform]="'scaleX(' + (parcel.part ?? 0) + ')'"></i>
        </span>
        <span>{{
          parcel.part === null ? 'en cola. sale cuando vuelva la cobertura' : 'subiendo'
        }}</span>
      </div>
    } @else if (slot().delivered) {
      <div class="sent">
        <span class="shot jar"><app-drawing [scene]="kept" /></span>
        <span>{{ slot().mine ? 'guardado' : 'ya está' }}</span>
      </div>
    } @else if (slot().mine && !isOver()) {
      <button
        type="button"
        [class]="isHere() ? 'action' : 'action quiet'"
        [attr.aria-label]="label()"
        (click)="delivery.start(slot())"
      >
        {{ button() }}
      </button>
    } @else if (!isOver()) {
      <p>esperando a {{ names() }}</p>
    }
  `,
  styles: `
    :host {
      display: block;
    }
    .sent {
      display: grid;
      grid-template-columns: 74px 1fr;
      align-items: center;
      gap: 12px;
      padding-top: 9px;
      font-size: 17px;
      line-height: 1.2;
    }
    .shot {
      position: relative;
      width: 74px;
      height: 74px;
      overflow: hidden;
      background: var(--glaze);
      border: 3px solid currentColor;
    }
    app-picture,
    img {
      width: 100%;
      height: 100%;
    }
    .parcel img {
      object-fit: cover;
      filter: brightness(0.5);
    }
    .parcel i {
      position: absolute;
      inset: auto 0 0;
      height: 9px;
      background: var(--white);
      transform-origin: left;
      transition: transform 0.4s;
    }
    .jar {
      display: grid;
      place-items: center;
      background: var(--clay);
      color: var(--glaze);
      --ground: var(--clay);
    }
    .jar app-drawing {
      width: 46px;
    }
    .action {
      margin-top: 11px;
    }
    :host-context(.here) .action {
      background: var(--white);
      color: var(--glaze);
    }
    :host-context(.here) .action::after {
      border-color: var(--glaze);
    }
    p {
      padding-top: 5px;
      font-size: 17px;
      line-height: 1.25;
    }
  `,
})
export class Place {
  protected readonly kept = KEPT;
  protected readonly game = inject(Game);
  protected readonly delivery = inject(Delivery);
  protected readonly viewer = inject(Viewer);
  protected readonly queue = inject(Queue);
  readonly slot = input.required<SlotView>();
  /** Who can deliver it, when it is one for all of them. */
  readonly players = input.required<string[]>();
  readonly button = input.required<string>();
  readonly isHere = input(false);
  readonly isOver = input(false);

  protected readonly label = computed(() => `${this.button()}: ${this.slot().label}`);
  protected readonly names = computed(() =>
    listOf(this.players().map((player) => this.game.name(player))),
  );
}
