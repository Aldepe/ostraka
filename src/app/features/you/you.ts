import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Door } from '../../core/door';
import { Game } from '../../core/game';
import { BROKEN } from '../../core/words';
import { Band } from '../../shared/band';
import { Code } from '../../shared/code';
import { Lettering } from '../../shared/lettering';
import { Person } from '../../shared/person';

/** What is only about this player: their other phone, their permissions and how to disappear. */
@Component({
  selector: 'app-you',
  imports: [Band, Code, Lettering, Person, RouterLink],
  template: `
    <app-band name="tongues" [height]="16" />
    @if (game.me(); as me) {
      <h1><app-lettering [lines]="[me.name.toUpperCase()]" [size]="34" [painted]="true" /></h1>
      <app-person [player]="me.key" clip="look" />
      @if (game.view()?.host) {
        <a class="action" routerLink="/taller">el taller</a>
      }

      <section>
        <h2>Entrar desde otro móvil</h2>
        <p>Pide un código aquí y escríbelo allí.</p>
        <app-code />
      </section>

      <section>
        <h2>Tus datos</h2>
        <p>
          La app guarda tu nombre, las fotos y vídeos que subes, lo que votas y cuándo. Lo ven los
          cuatro y nadie más. No hay publicidad ni nada que te siga, y en el móvil solo queda lo
          justo para no tener que entrar cada vez.
        </p>
        <p>
          Una foto la puede borrar quien la sube y cualquiera que salga. Las fotos pierden la
          ubicación antes de salir del móvil.
        </p>
        <button type="button" class="link" (click)="leave()">
          {{ isSure() ? 'sí, borrar todo lo mío y salir' : 'borrar lo mío y salir' }}
        </button>
        @if (isSure()) {
          <p role="alert">Se van tus fotos y tus vídeos para los cuatro. No se puede deshacer.</p>
        }
      </section>
    }
    <app-band class="foot" name="rays" [height]="28" />
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
    }
    h1 {
      padding: 26px 20px 0;
    }
    app-person {
      width: 150px;
      margin: 0 auto;
    }
    section {
      padding: 20px var(--side) 0;
    }
    h2 {
      padding-top: 12px;
      border-top: 2px solid var(--glaze);
      font-size: 22px;
      font-weight: 700;
    }
    p {
      padding: 6px 0 12px;
      text-wrap: pretty;
    }
    a {
      display: grid;
      place-items: center;
      width: calc(100% - 2 * var(--side));
      margin: 14px var(--side) 0;
      text-decoration: none;
    }
    .foot {
      margin-top: auto;
      margin-bottom: -1px;
    }
    section:last-of-type {
      padding-bottom: 24px;
    }
  `,
})
export class You {
  protected readonly game = inject(Game);
  private readonly door = inject(Door);
  protected readonly isSure = signal(false);
  protected readonly host = computed(() => this.game.view()?.host);

  /** It cannot be undone, so it asks twice. */
  protected async leave(): Promise<void> {
    if (!this.isSure()) {
      this.isSure.set(true);
      return;
    }
    try {
      await this.door.leave();
    } catch {
      this.game.tell(BROKEN);
    }
  }
}
