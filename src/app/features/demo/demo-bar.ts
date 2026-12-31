import { Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Api } from '../../core/api';
import type { DemoApi } from '../../core/demo-api';

const TIMES = ['09:00', '18:00', '23:00'];

/** The controls of the demo: whose phone it is, which day, and what the others do. */
@Component({
  selector: 'app-demo-bar',
  template: `
    <button
      type="button"
      class="fold"
      [attr.aria-expanded]="isOpen()"
      (click)="isOpen.set(!isOpen())"
    >
      Demo: {{ isOpen() ? 'cerrar mandos' : 'cambiar de persona o de día' }}
    </button>
    <div class="controls" [class.open]="isOpen()">
      <p>Esto es una demo. Nada se guarda y los demás los mueve la app.</p>
      <h2 id="who">¿De quién es el móvil?</h2>
      <div class="row" role="group" aria-labelledby="who">
        @for (player of api.content.players; track player.key) {
          <button
            type="button"
            [attr.aria-pressed]="player.key === api.player()"
            (click)="api.become(player.key)"
          >
            {{ player.name }}
          </button>
        }
      </div>
      <h2 id="day">¿Qué día es?</h2>
      <div class="row" role="group" aria-labelledby="day">
        @for (stage of api.content.stages; track stage.n) {
          <button type="button" [attr.aria-pressed]="stage.n === api.day()" (click)="go(stage.n)">
            {{ stage.date.slice(-2) }}
          </button>
        }
      </div>
      <h2 id="time">¿A qué hora?</h2>
      <div class="row" role="group" aria-labelledby="time">
        @for (time of times; track time) {
          <button type="button" (click)="go(api.day(), time)">{{ time }}</button>
        }
      </div>
      <h2 id="rest">Que pase algo</h2>
      <div class="column" role="group" aria-labelledby="rest">
        <button type="button" (click)="api.others()">Los demás entregan lo suyo</button>
        <button type="button" (click)="api.toVote()">Todos entregan y toca votar</button>
        <button type="button" (click)="api.toResult()">Todos votan: ver el resultado</button>
        <button type="button" (click)="tomorrow()">La mañana siguiente, sin haber votado</button>
        <button type="button" (click)="end()">Acabar el viaje</button>
        <button type="button" (click)="restart()">Empezar de cero</button>
      </div>
    </div>
  `,
  styles: `
    :host {
      display: block;
      max-width: 430px;
      margin: 0 auto;
      background: #f3efe6;
      color: #1c1a17;
      font:
        400 16px/1.35 system-ui,
        sans-serif;
    }
    .fold {
      width: 100%;
      min-height: 44px;
      padding: calc(8px + var(--top)) 16px 8px;
      font-weight: 600;
      text-align: left;
      text-decoration: underline;
      text-underline-offset: 3px;
    }
    .controls {
      display: none;
      padding: 0 16px 16px;
    }
    .open {
      display: block;
    }
    h2 {
      padding: 14px 0 6px;
      font-size: 15px;
    }
    .row {
      display: flex;
      gap: 4px;
    }
    .column {
      display: grid;
      gap: 4px;
    }
    .controls button {
      flex: 1;
      min-height: 44px;
      padding: 4px 6px;
      background: #fff;
      border: 1.5px solid #1c1a17;
      line-height: 1.15;
    }
    .column button {
      padding: 4px 12px;
      text-align: left;
    }
    .controls [aria-pressed='true'] {
      background: #1c1a17;
      color: #fff;
    }
    @media (min-width: 900px) {
      :host {
        position: fixed;
        top: 40px;
        left: calc(50% - 215px - 40px - 300px);
        width: 300px;
        padding: 16px 0 4px;
      }
      .fold {
        display: none;
      }
      .controls {
        display: block;
      }
    }
  `,
})
export class DemoBar {
  protected readonly api = inject(Api) as DemoApi;
  private readonly router = inject(Router);
  protected readonly isOpen = signal(false);
  protected readonly times = TIMES;

  protected go(day: number, time?: string): void {
    this.api.go(day, time);
    void this.router.navigate(['/']);
  }

  protected tomorrow(): void {
    this.api.tomorrow();
    void this.router.navigate(['/']);
  }

  protected end(): void {
    this.api.end();
    void this.router.navigate(['/']);
  }

  protected restart(): void {
    void this.api.restart();
    void this.router.navigate(['/']);
  }
}
