import { Component, inject, signal } from '@angular/core';
import { Door } from '../core/door';
import { Slips } from '../core/slips';
import { timeOf, whyNot } from '../core/words';
import { Lettering } from './lettering';

/** A code to come in from another place with the same name. */
@Component({
  selector: 'app-code',
  imports: [Lettering],
  template: `
    @if (code(); as code) {
      <p class="code"><app-lettering [lines]="[code]" [size]="34" [weight]="1.6" /></p>
      <p>Vale hasta las {{ until() }} y una sola vez.</p>
    } @else {
      <button type="button" class="action" (click)="ask()">dame el código</button>
      @if (problem()) {
        <p role="alert">{{ problem() }}</p>
      }
    }
  `,
  styles: `
    :host {
      display: block;
    }
    .code {
      padding: 14px 10px 12px;
      background: var(--glaze);
      color: var(--white);
    }
    p {
      padding-top: 8px;
      text-align: center;
    }
  `,
})
export class Code {
  private readonly door = inject(Door);
  private readonly slips = inject(Slips);
  protected readonly code = signal('');
  protected readonly until = signal('');
  protected readonly problem = signal('');

  protected async ask(): Promise<void> {
    try {
      const { code, until } = await this.door.code();
      this.code.set(`${code.slice(0, 4)} ${code.slice(4)}`);
      this.until.set(timeOf(until, Intl.DateTimeFormat().resolvedOptions().timeZone));
    } catch (error) {
      this.problem.set(whyNot(error));
      this.slips.note(error, 'code');
    }
  }
}
