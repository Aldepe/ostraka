import {
  afterNextRender,
  Component,
  effect,
  ElementRef,
  input,
  output,
  viewChild,
} from '@angular/core';

/** A sheet that comes from below and covers the rest until it is closed. */
@Component({
  selector: 'app-sheet',
  template: `
    <dialog #dialog [attr.aria-label]="label()" (close)="closed.emit()">
      <div class="paper"><ng-content /></div>
    </dialog>
  `,
  styles: `
    dialog {
      width: 100%;
      max-width: 430px;
      max-height: 92dvh;
      margin: auto auto 0;
      background: var(--clay);
      color: var(--glaze);
      --ground: var(--clay);
      border-top: 6px solid var(--glaze);
      overscroll-behavior: contain;
    }
    dialog[open] {
      animation: rise 0.28s cubic-bezier(0.2, 0.8, 0.3, 1);
    }
    @keyframes rise {
      from {
        transform: translateY(60%);
      }
    }
    .paper {
      padding: 20px var(--side) calc(20px + var(--bottom));
    }
  `,
})
export class Sheet {
  readonly open = input.required<boolean>();
  readonly label = input.required<string>();
  readonly closed = output();
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  constructor() {
    // Touching outside closes it too. With a keyboard there is already the escape key.
    afterNextRender(() => {
      const dialog = this.dialog().nativeElement;
      dialog.addEventListener('click', (event) => {
        if (event.target === dialog) dialog.close();
      });
    });
    effect(() => {
      const dialog = this.dialog().nativeElement;
      if (this.open() && !dialog.open) dialog.showModal();
      if (!this.open() && dialog.open) dialog.close();
    });
  }
}
