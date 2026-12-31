import { Component, inject, input, output, signal } from '@angular/core';
import type { Ballot } from '@game/view';
import { Game } from '../../core/game';
import { Viewer } from '../../core/viewer';
import { Clip } from '../../shared/clip';
import { Picture } from '../../shared/picture';

const LETTERS = ['Α', 'Β', 'Γ', 'Δ', 'Ε', 'Ζ'];

/** Choosing one of the photos or videos. In a blind vote they only have a letter. */
@Component({
  selector: 'app-vote-entries',
  imports: [Clip, Picture],
  template: `
    <ul>
      @for (option of ballot().options; track option.id; let i = $index) {
        <li [class.chosen]="chosen() === option.id">
          <div class="shots" [class.pair]="option.entries.length > 1">
            @for (entry of option.entries; track entry.id) {
              @if (entry.media === 'video') {
                <app-clip [entry]="entry" />
              } @else {
                <button type="button" aria-label="Verla grande" (click)="viewer.open(entry)">
                  <app-picture [entry]="entry" />
                </button>
              }
            }
          </div>
          <button
            type="button"
            class="pick"
            [disabled]="option.own"
            [attr.aria-pressed]="chosen() === option.id"
            (click)="chosen.set(option.id)"
          >
            <b [class.letter]="ballot().blind">{{
              ballot().blind ? letters[i] : 'la de ' + game.name(option.player)
            }}</b>
            <span>{{
              option.own ? 'es la tuya, no vale' : chosen() === option.id ? 'esta' : 'elegir'
            }}</span>
          </button>
        </li>
      }
    </ul>
    <div class="send">
      <button type="button" class="action" [disabled]="!chosen() || game.busy()" (click)="send()">
        {{ chosen() ? 'votar' : 'elige una' }}
      </button>
    </div>
  `,
  styles: `
    ul {
      display: grid;
      gap: 16px;
      padding: 18px var(--side) 0;
    }
    li {
      background: var(--glaze);
      color: var(--white);
      padding: 6px 6px 0;
    }
    .chosen {
      box-shadow: 0 0 0 5px var(--white);
    }
    .shots {
      display: grid;
      gap: 5px;
    }
    .pair {
      grid-template-columns: 1fr 1fr;
    }
    .shots > * {
      width: 100%;
      aspect-ratio: 4 / 3;
      overflow: hidden;
    }
    .pair > * {
      aspect-ratio: 3 / 4;
    }
    app-clip {
      aspect-ratio: 3 / 4;
    }
    app-picture {
      width: 100%;
      height: 100%;
    }
    .pick {
      display: flex;
      justify-content: space-between;
      align-items: center;
      width: 100%;
      min-height: 52px;
      padding: 4px 10px 6px;
    }
    .pick span {
      text-decoration: underline;
      text-decoration-thickness: 2px;
      text-underline-offset: 4px;
    }
    .pick:disabled {
      cursor: default;
    }
    .pick:disabled span {
      color: var(--dusk);
      text-decoration: none;
    }
    .letter {
      font-size: 32px;
      line-height: 1;
    }
    .send {
      position: sticky;
      bottom: var(--tabs);
      z-index: 8;
      padding: 16px 14px 12px;
    }
    .action {
      box-shadow: 0 0 0 5px var(--clay);
    }
    .action:disabled {
      opacity: 1;
      color: var(--dusk);
    }
  `,
})
export class VoteEntries {
  protected readonly game = inject(Game);
  protected readonly viewer = inject(Viewer);
  readonly ballot = input.required<Ballot>();
  readonly voted = output<string>();
  protected readonly chosen = signal<string | null>(null);
  protected readonly letters = LETTERS;

  protected send(): void {
    const chosen = this.chosen();
    if (chosen) this.voted.emit(chosen);
  }
}
