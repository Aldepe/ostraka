import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { Scene } from '@game/scene';
import type { Challenge } from '@game/view';
import { Game } from '../../core/game';
import { Band } from '../../shared/band';
import { Drawing } from '../../shared/drawing';
import { Lettering } from '../../shared/lettering';

const DAY = 86_400_000;
const WAITING: Scene = {
  items: [
    { k: 'figure', x: 84, clip: 'sit', right: 'phone', y: 92 },
    { k: 'path', fill: 'ink', d: 'M66,104V84H102V104Z' },
    { k: 'path', stroke: 'clay', w: 1.6, d: 'M66,90H102M76,84V104M92,84V104' },
    { k: 'figure', x: 186, clip: 'look', dir: -1, right: 'suitcase' },
  ],
};

/** A button for the day and one for each person's game. A dot says where this player has something to do. */
@Component({
  selector: 'app-home',
  imports: [Band, Drawing, Lettering, RouterLink],
  template: `
    <app-band name="meander" [height]="18" />
    <h1 class="hidden">Menú</h1>
    @if (game.view(); as view) {
      <nav aria-label="Menú">
        @if (view.current > 0) {
          <a class="day" [routerLink]="['/dia', day()]">
            <app-drawing [scene]="scene()" />
            <app-lettering
              [lines]="[isLate() ? 'VOTA LO DE AYER' : 'JUEGO DEL DÍA']"
              [size]="25"
              [weight]="1.6"
            />
            @if (hasDot()) {
              <i><span class="hidden">Te toca</span></i>
            }
          </a>
        } @else {
          <div class="day">
            <app-drawing [scene]="scene()" />
            <app-lettering [lines]="[countdown()]" [size]="32" [weight]="1.5" />
          </div>
        }
        @for (button of buttons(); track button.title) {
          <a [routerLink]="button.link" [class.off]="!button.link">
            <app-drawing [scene]="button.icon" />
            <app-lettering [lines]="[button.title]" [size]="22" [weight]="1.7" />
            @if (button.count !== null) {
              <app-lettering
                class="count"
                [lines]="[button.count + '']"
                [size]="26"
                [weight]="1.7"
              />
            }
            @if (button.hasDot) {
              <i><span class="hidden">Te toca</span></i>
            }
          </a>
        }
      </nav>
      <p>
        <a routerLink="/album">álbum</a>
        <a routerLink="/collage">collage final</a>
      </p>
    }
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
    }
    nav {
      display: grid;
      gap: 10px;
      padding: 16px 20px 0;
    }
    nav > * {
      position: relative;
      display: grid;
      grid-template-columns: 62px 1fr auto;
      align-items: center;
      gap: 14px;
      min-height: 94px;
      padding: 10px 22px 10px 14px;
      background: var(--glaze);
      color: var(--white);
      text-decoration: none;
      --ground: var(--glaze);
      --accent: var(--white);
    }
    nav > *::after {
      content: '';
      position: absolute;
      inset: 5px;
      border: 1.5px solid var(--clay);
      pointer-events: none;
    }
    nav > a:active {
      transform: translateY(2px);
    }
    nav > .day {
      grid-template-columns: 1fr;
      gap: 12px;
      padding: 16px 18px 24px;
    }
    .off {
      opacity: 0.55;
      pointer-events: none;
    }
    app-drawing {
      color: var(--clay);
    }
    nav > :not(.day) app-lettering:not(.count) {
      width: fit-content;
      max-width: 100%;
    }
    .count {
      color: var(--dusk);
    }
    i {
      position: absolute;
      top: 14px;
      right: 14px;
      width: 14px;
      height: 14px;
      border-radius: 50%;
      background: #fff;
      animation: beat 1.8s ease-in-out infinite;
    }
    @keyframes beat {
      50% {
        transform: scale(1.35);
      }
    }
    p {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 10px;
      padding: 10px 20px 20px;
    }
    p a {
      display: grid;
      place-items: center;
      min-height: 52px;
      box-shadow: inset 0 0 0 2.5px var(--glaze);
      color: inherit;
      font-weight: 700;
      text-decoration: none;
    }
  `,
})
export class Home {
  protected readonly game = inject(Game);

  /** With a vote left behind, that is the first thing to do. */
  protected readonly isLate = computed(() => {
    const view = this.game.view();
    return view?.owed.some((vote) => vote.stage < view.current) ?? false;
  });
  protected readonly day = computed(() => {
    const view = this.game.view();
    return this.isLate() ? view?.owed[0].stage : view?.current;
  });
  private readonly challenges = computed(
    () => this.game.view()?.stages.find((stage) => stage.n === this.day())?.challenges ?? [],
  );
  private readonly targets = computed(
    () => new Set(this.game.view()?.menu.map((button) => button.to)),
  );
  protected readonly hasDot = computed(
    () =>
      this.isLate() || this.challenges().some((one) => !this.hasButton(one) && this.isMine(one)),
  );
  protected readonly scene = computed(
    () => this.challenges().find((one) => one.scene)?.scene ?? WAITING,
  );
  protected readonly countdown = computed(() => {
    const view = this.game.view();
    const days = view ? Math.ceil((view.stages[0].opensAt - view.now) / DAY) : 0;
    return days === 1 ? 'MAÑANA' : `${days} DÍAS`;
  });

  protected readonly buttons = computed(() => {
    const view = this.game.view();
    return (view?.menu ?? []).map(({ title, icon, to }) => {
      const all = view?.stages.flatMap((stage) => stage.challenges) ?? [];
      const latest = all.filter((one) => one.series === to).at(-1);
      const standing = view?.standing.find((one) => one.id === to);
      const isCounter = to === 'counter';
      return {
        title,
        icon,
        // What has not started yet cannot be opened.
        link: isCounter ? '/contador' : latest ? ['/serie', to] : standing ? ['/reto', to] : null,
        count: isCounter ? (view?.counter?.total ?? 0) : null,
        hasDot: latest ? this.isMine(latest) : false,
      };
    });
  });

  private hasButton(one: Challenge): boolean {
    return one.series !== null && this.targets().has(one.series);
  }

  private isMine(one: Challenge): boolean {
    return this.game.todo(one) !== null;
  }
}
