import { Component, computed, inject, input, signal } from '@angular/core';
import { Router } from '@angular/router';
import type { Scene } from '@game/scene';
import { NoEntry } from '../../core/api';
import { Bell } from '../../core/bell';
import { Door } from '../../core/door';
import { Band } from '../../shared/band';
import { Drawing } from '../../shared/drawing';
import { Lettering } from '../../shared/lettering';

const DOOR: Scene = {
  items: [
    { k: 'temple', x: 128, w: 140, h: 84, n: 4 },
    { k: 'figure', x: 74, clip: 'walk', right: 'suitcase' },
  ],
};

/** The door. A personal link opens it, or the code of another phone. */
@Component({
  selector: 'app-enter',
  imports: [Band, Drawing, Lettering],
  template: `
    <app-band name="meander" [height]="18" />
    <h1><app-lettering [lines]="['OSTRAKA']" [size]="44" [weight]="1.5" [painted]="true" /></h1>
    <app-drawing [scene]="scene" />
    <app-band name="zigzag" [height]="11" />
    @if (secret()) {
      <p class="big">este enlace es tuyo y vale una vez</p>
      <button type="button" class="action" [disabled]="isTrying()" (click)="enter(secret() ?? '')">
        {{ isTrying() ? 'entrando' : 'entrar' }}
      </button>
    } @else {
      <form (submit)="enter(code()); $event.preventDefault()">
        <label for="code">Escribe el código de ocho cifras</label>
        <input
          id="code"
          inputmode="numeric"
          autocomplete="one-time-code"
          maxlength="11"
          [value]="code()"
          (input)="write($event)"
        />
        <button class="action" [disabled]="!isWhole() || isTrying()">
          {{ isTrying() ? 'entrando' : 'entrar' }}
        </button>
      </form>
      <p>¿No tienes código? Abre en Safari el enlace que te mandaron por WhatsApp y te dará uno.</p>
    }
    @if (problem(); as text) {
      <p class="problem" role="alert">{{ text }}</p>
    }
  `,
  styles: `
    :host {
      display: block;
      padding-bottom: 30px;
    }
    h1 {
      padding: 26px 20px 8px;
    }
    app-drawing {
      padding: 0 14px;
    }
    p {
      padding: 18px var(--side) 0;
      text-wrap: pretty;
    }
    .big {
      font-size: 22px;
      font-weight: 700;
      text-align: center;
    }
    form,
    .action {
      width: calc(100% - 2 * var(--side));
      margin: 20px var(--side) 0;
    }
    form .action {
      width: 100%;
      margin: 14px 0 0;
    }
    label {
      display: block;
      padding-bottom: 8px;
      font-weight: 700;
    }
    input {
      width: 100%;
      height: 66px;
      border: 3px solid var(--glaze);
      border-radius: 0;
      background: var(--white);
      font-size: 34px;
      font-weight: 700;
      font-variant-numeric: tabular-nums;
      letter-spacing: 0.08em;
      text-align: center;
    }
    .problem {
      margin: 18px var(--side) 0;
      padding: 12px 16px 13px;
      background: var(--glaze);
      color: var(--white);
    }
  `,
})
export class Enter {
  private readonly door = inject(Door);
  private readonly bell = inject(Bell);
  private readonly router = inject(Router);
  /** Comes in the address of a personal link. */
  readonly secret = input<string>();

  protected readonly scene = DOOR;
  protected readonly code = signal('');
  protected readonly isTrying = signal(false);
  protected readonly problem = signal('');
  protected readonly isWhole = computed(() => digitsOf(this.code()).length === 8);

  /** Written in two halves, as it is shown in the other phone. */
  protected write(event: Event): void {
    const digits = digitsOf((event.target as HTMLInputElement).value).slice(0, 8);
    this.code.set(digits.length > 4 ? `${digits.slice(0, 4)} ${digits.slice(4)}` : digits);
  }

  protected async enter(secret: string): Promise<void> {
    this.isTrying.set(true);
    this.problem.set('');
    try {
      await this.door.enter(secret.replaceAll(' ', ''));
      // A link is opened in a browser, and a code is written in the app of the home screen.
      const next = this.secret() ? '/instalar' : this.bell.state() === 'off' ? '/avisos' : '/';
      await this.router.navigate([next], { replaceUrl: true });
    } catch (error) {
      this.problem.set(
        error instanceof NoEntry
          ? error.why === 'too_many'
            ? 'Demasiados intentos. Espera diez minutos.'
            : 'No vale: o ya se usó o ha caducado. Pide otro.'
          : 'No llego al servidor. Mira si tienes cobertura.',
      );
    } finally {
      this.isTrying.set(false);
    }
  }
}

const digitsOf = (text: string) => text.replace(/\D/g, '');
