import {
  afterNextRender,
  Component,
  computed,
  ElementRef,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import type { Ballot } from '@game/view';
import { Game } from '../../core/game';
import { prefersStill } from '../../draw/loop';
import { Sherd } from '../../draw/sherd';
import { Person } from '../../shared/person';

/** Voting against somebody as in Athens: their name scratched on a piece of a broken pot. */
@Component({
  selector: 'app-vote-names',
  imports: [Person],
  template: `
    <p>Toca un nombre y se rasca en el trozo. Luego, a la urna.</p>
    <canvas
      #canvas
      [class.falls]="falls()"
      (pointerdown)="down($event)"
      (pointermove)="sherd?.drag($event.clientX, $event.clientY)"
      (pointerup)="sherd?.lift()"
      (pointercancel)="sherd?.lift()"
    ></canvas>
    <div class="names" role="group" aria-label="A quién votas">
      @for (one of others(); track one.id) {
        <button
          type="button"
          [attr.aria-pressed]="chosen() === one.id"
          (click)="choose(one.id, one.name)"
        >
          <app-person [player]="one.id" />
          {{ one.name }}
        </button>
      }
    </div>
    <div class="send">
      <button
        type="button"
        class="action"
        [disabled]="!chosen() || falls() || game.busy()"
        (click)="send()"
      >
        {{ chosen() ? 'a la urna' : 'elige un nombre' }}
      </button>
    </div>
    <svg viewBox="0 0 120 76" aria-hidden="true" [class.hit]="falls()">
      <path
        d="M36,6H84L80,16C98,24 104,44 88,66L84,76H36L32,66C16,44 22,24 40,16Z"
        fill="currentColor"
      />
      <path d="M28,38H92M27,44H93" stroke="var(--clay)" stroke-width="2" />
      <path
        d="M34,14C18,14 14,30 24,34M86,14C102,14 106,30 96,34"
        fill="none"
        stroke="currentColor"
        stroke-width="5"
      />
    </svg>
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      flex: 1;
      overflow: hidden;
    }
    p {
      padding: 10px var(--side) 0;
      text-align: center;
      text-wrap: balance;
    }
    canvas {
      width: calc(100% - 44px);
      margin: 12px 22px 0;
      touch-action: none;
      position: relative;
      z-index: 2;
      cursor: crosshair;
    }
    .falls {
      animation: fall 0.75s cubic-bezier(0.5, 0, 0.8, 0.5) forwards;
    }
    @keyframes fall {
      to {
        transform: translateY(420px) rotate(24deg) scale(0.2);
      }
    }
    .names {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 8px;
      padding: 10px 22px 0;
    }
    .names button {
      padding: 4px 2px 8px;
      border: 2.5px solid var(--glaze);
      font-weight: 700;
    }
    .names [aria-pressed='true'] {
      background: var(--glaze);
      color: var(--white);
      --ground: var(--glaze);
    }
    .send {
      padding: 14px 22px;
    }
    svg {
      width: 128px;
      margin: auto auto 0;
    }
    .hit {
      animation: hit 0.3s 0.62s;
    }
    @keyframes hit {
      50% {
        transform: translateY(5px) rotate(3deg);
      }
    }
  `,
})
export class VoteNames {
  protected readonly game = inject(Game);
  readonly ballot = input.required<Ballot>();
  readonly voted = output<string>();
  protected readonly chosen = signal<string | null>(null);
  protected readonly falls = signal(false);
  protected sherd: Sherd | undefined;
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');

  protected readonly others = computed(() =>
    this.ballot()
      .options.filter((option) => !option.own)
      .map(({ id }) => ({ id, name: this.game.name(id) })),
  );

  constructor() {
    afterNextRender(() => (this.sherd = new Sherd(this.canvas().nativeElement)));
  }

  protected choose(id: string, name: string): void {
    this.chosen.set(id);
    this.sherd?.write(name, prefersStill());
  }

  protected down(event: PointerEvent): void {
    this.canvas().nativeElement.setPointerCapture(event.pointerId);
    this.sherd?.touch(event.clientX, event.clientY);
  }

  protected send(): void {
    const chosen = this.chosen();
    if (!chosen) return;
    this.falls.set(true);
    setTimeout(() => this.voted.emit(chosen), prefersStill() ? 0 : 950);
  }
}
