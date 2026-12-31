import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { Scene } from '@game/scene';
import { Game } from '../../core/game';
import { dayName } from '../../core/words';
import { Band } from '../../shared/band';
import { Drawing } from '../../shared/drawing';
import { Lettering } from '../../shared/lettering';
import { Picture } from '../../shared/picture';
import { CounterRow } from './counter-row';
import { Days } from './days';
import { Main } from './main';
import { Row } from './row';

const DAY = 86_400_000;
const WAITING: Scene = {
  items: [
    { k: 'figure', x: 84, clip: 'sit', right: 'phone', y: 92 },
    { k: 'path', fill: 'ink', d: 'M66,104V84H102V104Z' },
    { k: 'path', stroke: 'clay', w: 1.6, d: 'M66,90H102M76,84V104M92,84V104' },
    { k: 'figure', x: 186, clip: 'look', dir: -1, right: 'suitcase' },
  ],
};
const ICONS: Record<'secret' | 'camera' | 'eye' | 'something', Scene> = {
  // As the ones that look from the cups.
  eye: {
    w: 100,
    ground: null,
    items: [
      { k: 'path', fill: 'light', stroke: 'ink', w: 5, d: 'M6,48Q50,4 94,48Q50,92 6,48Z' },
      {
        k: 'path',
        fill: 'ink',
        d: 'M0,-19A19,19 0 1 1 -0.1,-19Z',
        move: [
          [0, 50, 48],
          [1.6, 50, 48],
          [1.8, 62, 48],
          [3.2, 62, 48],
          [3.5, 38, 48],
          [4.8, 38, 48],
          [5, 50, 48],
        ],
      },
    ],
  },
  secret: {
    w: 100,
    items: [
      { k: 'path', fill: 'accent', d: 'M10,104C16,74 24,40 50,34C76,40 84,74 90,104Z' },
      {
        k: 'path',
        stroke: 'clay',
        w: 1.6,
        d: 'M36,46C32,66 28,86 27,103M50,38V103M64,46C68,66 72,86 73,103',
      },
      {
        k: 'glyph',
        text: '?',
        x: 0,
        y: 0,
        size: 44,
        move: [
          [0, 50, 22, -9],
          [1.2, 50, 18, 9],
          [2.4, 50, 22, -9],
        ],
      },
    ],
  },
  camera: { w: 100, items: [{ k: 'figure', x: 44, s: 1.1, clip: 'photograph', right: 'phone' }] },
  something: {
    w: 100,
    ground: null,
    items: [
      {
        k: 'glyph',
        text: '?',
        x: 0,
        y: 0,
        size: 92,
        move: [
          [0, 50, 76, -8],
          [1.4, 50, 72, 8],
          [2.8, 50, 76, -8],
        ],
      },
    ],
  },
};
const ORDER = { mine: 0, others: 1, closed: 2, over: 3 };

/** Everything that there is, from the challenge of today to what stays during the whole trip. */
@Component({
  selector: 'app-menu',
  imports: [Band, CounterRow, Days, Drawing, Lettering, Main, Picture, Row, RouterLink],
  template: `
    @if (game.view(); as view) {
      <h1 class="hidden">Menú</h1>
      @if (game.stage(); as stage) {
        <app-days class="days" />
        <app-band name="meander" [height]="18" />
        @if (isOver()) {
          <a class="first" routerLink="/collage">
            <b>se acabó. ya lo podéis destapar</b>
            <app-lettering [lines]="['COLLAGE FINAL']" [size]="20" [weight]="1.8" />
            <span class="action">verlo</span>
          </a>
        }
        @for (vote of view.owed; track vote.id) {
          <a class="first" [routerLink]="['/votar', vote.id]">
            <b>antes de nada, vota</b>
            <app-lettering [lines]="vote.title" [size]="20" [weight]="1.8" />
            <span class="action">votar</span>
          </a>
        }
        @if (stage.n !== view.current) {
          <p class="other">
            {{ nameOf(stage.date) }}, {{ stage.place }}
            <button type="button" class="link" (click)="game.look(view.current)">
              volver a hoy
            </button>
          </p>
        }
        @if (today().at(0); as one) {
          <app-main [challenge]="one" />
        }
        <ul>
          @for (one of today().slice(1); track one.id) {
            <li>
              <app-row
                [link]="['/reto', one.id]"
                [title]="titleOf(one)"
                [text]="game.status(one).text"
                [isMine]="game.status(one).is === 'mine'"
              >
                <app-drawing [scene]="one.icon ?? icons.something" />
              </app-row>
            </li>
          }
        </ul>
      } @else {
        <app-band name="meander" [height]="18" />
        <h2 class="soon">
          <app-lettering
            [lines]="[days() === 1 ? 'MAÑANA' : days() + ' DÍAS']"
            [size]="44"
            [weight]="1.4"
            [painted]="true"
          />
        </h2>
        <app-drawing class="scene" [scene]="waiting" />
        <p class="line">aquí aún no hay nada. ve mirando que el dni no te caduque</p>
      }
      <app-band name="zigzag" [height]="11" />
      <h2 class="always">
        <app-lettering [lines]="['TODO EL VIAJE']" [size]="15" [weight]="1.9" />
      </h2>
      <ul class="lines">
        @if (view.counter; as counter) {
          <li><app-counter-row [counter]="counter" /></li>
        }
        @for (one of view.standing; track one.id) {
          <li>
            <app-row
              [link]="['/reto', one.id]"
              [title]="titleOf(one)"
              [text]="game.status(one).text"
              [isMine]="game.status(one).is === 'mine'"
            >
              <app-drawing [scene]="one.icon ?? icons.something" />
            </app-row>
          </li>
        }
        <li>
          <app-row [link]="['/album']" title="ÁLBUM" [text]="albumText()">
            @if (view.album.at(0); as last) {
              <app-picture [entry]="last" [small]="true" />
            } @else {
              <app-drawing [scene]="icons.camera" />
            }
          </app-row>
        </li>
        <li>
          <app-row
            [link]="['/collage']"
            title="COLLAGE FINAL"
            [text]="view.collage.isOpen ? 'ya se puede ver' : 'es secreto hasta el final'"
          >
            <app-drawing [scene]="icons.secret" />
          </app-row>
        </li>
      </ul>
      <p class="more">
        <a class="link" routerLink="/yo">tu móvil y tus datos</a>
        @if (view.host) {
          <a class="link" routerLink="/taller">el taller</a>
        }
      </p>
      <app-band class="foot" name="rays" [height]="28" />
    } @else {
      <app-band name="meander" [height]="18" />
      @if (game.offline()) {
        <p class="line">no llego al servidor. mira si tienes cobertura</p>
        <button type="button" class="action retry" (click)="game.load()">probar otra vez</button>
      } @else {
        <p class="line" role="status">cargando</p>
      }
    }
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      min-height: 100%;
    }
    .days {
      padding-top: 11px;
    }
    .first {
      display: block;
      padding: 14px var(--side) 18px;
      background: var(--glaze);
      color: var(--white);
      text-align: center;
      text-decoration: none;
    }
    .first b {
      display: block;
      padding-bottom: 8px;
      color: var(--dusk);
    }
    .first .action {
      display: grid;
      place-items: center;
      margin-top: 14px;
      background: var(--white);
      color: var(--glaze);
    }
    .first .action::after {
      border-color: var(--glaze);
    }
    .other {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      align-items: center;
      padding: 6px 20px 0;
      font-weight: 700;
    }
    .soon {
      padding: 26px 20px 10px;
    }
    .scene {
      padding: 0 14px;
    }
    .line {
      padding: 20px var(--side);
      font-size: 22px;
      line-height: 1.25;
      text-align: center;
      text-wrap: balance;
    }
    .always {
      width: fit-content;
      padding: 18px 20px 8px;
    }
    .lines {
      margin: 0 0 8px;
      border-bottom: 2px solid var(--glaze);
    }
    .lines li {
      border-top: 2px solid var(--glaze);
    }
    .more {
      display: flex;
      justify-content: space-between;
      padding: 4px 20px 22px;
    }
    .more a {
      display: grid;
      align-items: center;
      color: inherit;
    }
    .retry {
      width: calc(100% - 2 * var(--side));
      margin: 0 var(--side);
    }
    .foot {
      margin-top: auto;
      margin-bottom: -1px;
    }
  `,
})
export class Menu {
  protected readonly game = inject(Game);
  protected readonly waiting = WAITING;
  protected readonly icons = ICONS;
  protected readonly nameOf = dayName;

  /** The ones of this day. First goes the one that has more to do, and the ones of every day go last. */
  protected readonly today = computed(() => {
    const challenges = this.game.stage()?.challenges ?? [];
    const own = challenges.filter((one) => !one.series);
    const place = (one: (typeof own)[number]) => ORDER[this.game.status(one).is];
    own.sort((a, b) => place(a) - place(b));
    return [...own, ...challenges.filter((one) => one.series)];
  });

  /** The last day, once everything is done. */
  protected readonly isOver = computed(() => {
    const view = this.game.view();
    return view?.collage.isOpen && view.current === view.stages.at(-1)?.n;
  });

  protected readonly days = computed(() => {
    const view = this.game.view();
    return view ? Math.ceil((view.stages[0].opensAt - view.now) / DAY) : 0;
  });

  protected readonly albumText = computed(() => {
    const album = this.game.view()?.album ?? [];
    const photos = album.filter((entry) => entry.media === 'photo').length;
    const videos = album.length - photos;
    if (album.length === 0) return 'aún no hay nada';
    const parts = [photos && count(photos, 'foto'), videos && count(videos, 'vídeo')];
    return parts.filter(Boolean).join(' y ');
  });

  protected titleOf(one: { title: string[]; series: { title: string[] } | null }): string {
    return (one.series?.title ?? one.title).join(' ') || 'ALGO';
  }
}

const count = (n: number, what: string) => `${n} ${what}${n === 1 ? '' : 's'}`;
