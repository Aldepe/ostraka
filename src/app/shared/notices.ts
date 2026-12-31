import { Component, inject, output, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Bell } from '../core/bell';

/** Whether this phone is told things, and the button to change it. */
@Component({
  selector: 'app-notices',
  imports: [RouterLink],
  template: `
    @switch (bell.state()) {
      @case ('off') {
        <p>Te aviso cuando abra un juego y cuando toque votar. Nada más.</p>
        <button type="button" class="action" [disabled]="isTrying()" (click)="start()">
          {{ isTrying() ? 'un momento' : 'avísame' }}
        </button>
      }
      @case ('on') {
        <p>Este móvil te avisa cuando abre un juego y cuando toca votar.</p>
        <button type="button" class="link" (click)="bell.stop()">que no me avise</button>
      }
      @case ('blocked') {
        <p>Los tienes apagados. Se encienden en Ajustes, Notificaciones, Ostraka.</p>
      }
      @default {
        <p>
          En un iPhone solo llegan si la app está en la pantalla de inicio.
          <a routerLink="/instalar">Así se pone.</a>
        </p>
      }
    }
  `,
  styles: `
    :host {
      display: block;
    }
    p {
      padding: 6px 0 12px;
      text-wrap: pretty;
    }
    a {
      color: inherit;
      text-underline-offset: 3px;
    }
  `,
})
export class Notices {
  protected readonly bell = inject(Bell);
  protected readonly isTrying = signal(false);
  /** It has been answered, whatever the answer is. */
  readonly answered = output();

  protected async start(): Promise<void> {
    this.isTrying.set(true);
    await this.bell.start();
    this.isTrying.set(false);
    this.answered.emit();
  }
}
