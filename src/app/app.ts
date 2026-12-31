import { NgComponentOutlet } from '@angular/common';
import { Component, computed, effect, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';
import { Door } from './core/door';
import { EXTRA } from './core/extra';
import { Game } from './core/game';
import { dayName, OFFLINE } from './core/words';
import { PictureViewer } from './features/album/viewer';
import { Deliver } from './features/play/deliver';

@Component({
  selector: 'app-root',
  imports: [Deliver, NgComponentOutlet, PictureViewer, RouterLink, RouterOutlet],
  template: `
    <ng-container [ngComponentOutlet]="extra" />
    <div class="vase">
      <header>
        @if (stage(); as stage) {
          @let around = days();
          @if (around.before) {
            <a [routerLink]="['/dia', around.before]" aria-label="El día anterior">
              <svg viewBox="0 0 12 20" aria-hidden="true"><path d="M10,2L2,10L10,18" /></svg>
            </a>
          }
          <span>{{ stage }}</span>
          @if (around.after) {
            <a [routerLink]="['/dia', around.after]" aria-label="El día siguiente">
              <svg viewBox="0 0 12 20" aria-hidden="true"><path d="M2,2L10,10L2,18" /></svg>
            </a>
          }
        }
        @if (game.me(); as me) {
          <a class="me" routerLink="/yo" [attr.aria-label]="'Lo tuyo, ' + me.name">{{ me.name }}</a>
        }
      </header>
      @if (game.offline() && game.view()) {
        <p class="offline" role="status">{{ offline }}</p>
      }
      @if (door.isIn() && !game.view()) {
        @if (game.offline()) {
          <p class="wait">no llego al servidor. mira si tienes cobertura</p>
          <button type="button" class="action" (click)="game.load()">probar otra vez</button>
        } @else {
          <p class="wait" role="status">cargando</p>
        }
      }
      <main><router-outlet /></main>
      @if (game.view() && !isMenu()) {
        <nav aria-label="Volver">
          <a routerLink="/">
            <svg viewBox="0 0 30 26" aria-hidden="true">
              <path
                d="M1,9L15,1L29,9ZM3,11.5H27V14H3ZM4,16H8V23H4ZM13,16H17V23H13ZM22,16H26V23H22ZM2,24H28V26H2Z"
              />
            </svg>
            menú
          </a>
        </nav>
      }
    </div>
    <app-deliver />
    <app-viewer />
    <p class="notice" role="status" [class.on]="game.notice()">{{ game.notice() }}</p>
  `,
  styles: `
    .vase {
      position: relative;
      display: flex;
      flex-direction: column;
      width: 100%;
      max-width: 430px;
      min-height: 100dvh;
      margin: 0 auto;
      background: var(--clay);
    }
    /* The light on something round. */
    .vase::after {
      content: '';
      position: absolute;
      inset: 0;
      z-index: 6;
      pointer-events: none;
      background: linear-gradient(
        90deg,
        #3a1402a6,
        #3a140200 15%,
        #ffe2c01c 36%,
        #ffe2c000 46%,
        #3a140200 84%,
        #3a1402ad
      );
    }
    header {
      view-transition-name: header;
      position: sticky;
      top: 0;
      z-index: 10;
      display: flex;
      align-items: center;
      margin-bottom: 5px;
      padding: var(--top) 8px 0;
      min-height: calc(46px + var(--top));
      background: var(--glaze);
      color: var(--white);
    }
    header span {
      padding: 0 12px;
    }
    main {
      display: flex;
      flex-direction: column;
      flex: 1;
    }
    main ::ng-deep > :not(router-outlet) {
      flex: 1;
    }
    .offline {
      padding: 8px 24px 9px;
      background: var(--purple);
      color: var(--white);
      font-size: 17px;
      line-height: 1.2;
    }
    nav {
      view-transition-name: nav;
      position: sticky;
      bottom: 0;
      z-index: 10;
      display: flex;
      height: var(--tabs);
      padding-bottom: var(--bottom);
      background: var(--glaze);
    }
    header a {
      display: grid;
      place-items: center;
      min-width: 44px;
      height: 46px;
      color: inherit;
    }
    header svg {
      width: 11px;
      fill: none;
      stroke: currentColor;
      stroke-width: 2.8;
      stroke-linecap: round;
      stroke-linejoin: round;
    }
    header .me {
      margin-left: auto;
      padding: 0 12px;
      text-decoration: underline;
      text-underline-offset: 4px;
    }
    .wait {
      padding: 90px var(--side) 20px;
      font-size: 23px;
      text-align: center;
      text-wrap: balance;
    }
    .wait + .action {
      width: calc(100% - 44px);
      margin: 0 22px;
    }
    nav a {
      flex: 1;
      display: flex;
      justify-content: center;
      align-items: center;
      gap: 11px;
      color: var(--white);
      font-size: 21px;
      font-weight: 700;
      text-decoration: none;
    }
    nav svg {
      width: 25px;
      fill: var(--clay);
    }
    .notice {
      position: fixed;
      left: 50%;
      bottom: calc(var(--tabs) + 84px);
      z-index: 30;
      max-width: min(340px, 86vw);
      width: max-content;
      padding: 11px 18px 13px;
      background: var(--white);
      color: var(--glaze);
      border: 3px solid var(--glaze);
      font-weight: 700;
      line-height: 1.2;
      text-align: center;
      transform: translate(-50%, 12px);
      opacity: 0;
      visibility: hidden;
      pointer-events: none;
      transition: 0.18s;
    }
    .notice.on {
      opacity: 1;
      visibility: visible;
      transform: translate(-50%, 0);
    }
  `,
})
export class App {
  protected readonly game = inject(Game);
  protected readonly offline = OFFLINE;
  protected readonly extra = inject(EXTRA, { optional: true });

  private readonly router = inject(Router);
  protected readonly door = inject(Door);
  private readonly url = toSignal(
    this.router.events.pipe(
      filter((event) => event instanceof NavigationEnd),
      map((event) => event.urlAfterRedirects),
    ),
    { initialValue: '/' },
  );
  /** From the menu there is nowhere to go back to. */
  protected readonly isMenu = computed(() => this.url() === '/');

  constructor() {
    const { router, door } = this;
    // Without a session there is only the door. The address of a personal link is already there.
    effect(() => {
      if (door.isIn() === false && !location.hash.startsWith('#/entrar')) {
        void router.navigate(['/entrar'], { replaceUrl: true });
      }
    });
  }

  /** The day that is in front, when it is one of the trip. */
  private readonly shown = computed(() => Number(/^\/dia\/(\d+)/.exec(this.url())?.[1] ?? 0));
  protected readonly stage = computed(() => {
    const view = this.game.view();
    const n = this.shown() || view?.current;
    const stage = view?.stages.find((one) => one.n === n);
    return stage ? dayName(stage.date) : view?.title;
  });
  /** The days next to it that have already come. */
  protected readonly days = computed(() => {
    const n = this.shown();
    const last = this.game.view()?.current ?? 0;
    return { before: n > 1 ? n - 1 : null, after: n > 0 && n < last ? n + 1 : null };
  });
}
