import { Component, effect, inject, signal } from '@angular/core';
import { Delivery } from '../../core/delivery';
import { TROUBLES } from '../../core/words';
import { Lettering } from '../../shared/lettering';
import { Sheet } from '../../shared/sheet';

/** The last look at a photo or a video before sending it, and what somebody wants to write under it. */
@Component({
  selector: 'app-deliver',
  imports: [Lettering, Sheet],
  template: `
    <app-sheet [open]="delivery.slot() !== null" label="Subir" (closed)="delivery.stop()">
      @if (delivery.trouble(); as trouble) {
        <h2><app-lettering [lines]="['NO VALE']" [size]="24" /></h2>
        <p>{{ troubles[trouble] }}</p>
        <button type="button" class="action" (click)="again()">elegir otro</button>
      } @else if (preview(); as src) {
        <form (submit)="delivery.send(title()); $event.preventDefault()">
          <img [src]="src" alt="Lo que vas a subir" />
          @if (delivery.slot()?.media === 'photo') {
            <input
              maxlength="80"
              placeholder="ponle un título, si quieres"
              aria-label="Título, si quieres"
              [value]="title()"
              (input)="write($event)"
            />
          }
          <button class="action">subir</button>
        </form>
        <button type="button" class="link" (click)="again()">elegir otra</button>
      } @else {
        <p role="status">preparando</p>
      }
    </app-sheet>
  `,
  styles: `
    img {
      width: 100%;
      max-height: 46dvh;
      object-fit: contain;
      background: var(--glaze);
      border: 6px solid var(--glaze);
    }
    p {
      padding: 14px 0 18px;
      text-wrap: pretty;
    }
    input {
      width: 100%;
      height: 54px;
      margin-top: 12px;
      padding: 0 14px;
      border: 2.5px solid var(--glaze);
      border-radius: 0;
      background: var(--white);
      font-size: 20px;
    }
    input::placeholder {
      color: #6b4a35;
      opacity: 1;
    }
    .action {
      min-height: 64px;
      margin-top: 12px;
      font-size: 23px;
    }
    .link {
      display: block;
      margin: 8px auto 0;
      padding: 0 12px;
    }
  `,
})
export class Deliver {
  protected readonly delivery = inject(Delivery);
  protected readonly troubles = TROUBLES;
  protected readonly title = signal('');
  protected readonly preview = signal<string | null>(null);

  constructor() {
    effect((onCleanup) => {
      const ready = this.delivery.ready();
      const address = ready ? URL.createObjectURL(ready.thumb) : null;
      this.preview.set(address);
      this.title.set('');
      if (address) onCleanup(() => URL.revokeObjectURL(address));
    });
  }

  protected write(event: Event): void {
    this.title.set((event.target as HTMLInputElement).value);
  }

  protected again(): void {
    const slot = this.delivery.slot();
    if (slot) this.delivery.start(slot);
  }
}
