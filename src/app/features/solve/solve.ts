import { Component, computed, inject, input } from '@angular/core';
import { Router } from '@angular/router';
import type { Choice } from '@game/state';
import { Game } from '../../core/game';
import { wrap } from '../../draw/letters';
import { Band } from '../../shared/band';
import { Lettering } from '../../shared/lettering';
import { Form } from './form';

/** The end of a story: a few questions, all of them at once. */
@Component({
  selector: 'app-solve',
  imports: [Band, Form, Lettering],
  template: `
    <app-band name="meander" [height]="18" />
    @if (ballot(); as ballot) {
      <h1><app-lettering [lines]="ask()" [size]="26" [painted]="true" /></h1>
      <app-form [ballot]="ballot" (voted)="vote($event)" />
    } @else if (game.view()) {
      <h1 class="none">aquí no hay nada que resolver ahora</h1>
    }
  `,
  styles: `
    :host {
      display: block;
    }
    h1 {
      padding: 26px 20px 4px;
    }
    .none {
      padding: 80px var(--side);
      font-size: 23px;
      text-align: center;
    }
  `,
})
export class Solve {
  protected readonly game = inject(Game);
  private readonly router = inject(Router);
  /** Comes from the address. */
  readonly id = input.required<string>();

  private readonly challenge = computed(() => this.game.challenge(this.id()));
  protected readonly ballot = computed(() => {
    const challenge = this.challenge();
    return challenge?.state === 'voting' && challenge.ballot?.on === 'form'
      ? challenge.ballot
      : null;
  });
  protected readonly ask = computed(() => wrap(this.ballot()?.ask ?? '', 15));

  protected async vote(choice: Choice): Promise<void> {
    if (!(await this.game.act({ do: 'vote', challenge: this.id(), choice }))) return;
    const day = this.game
      .view()
      ?.stages.find((stage) => stage.challenges.some((one) => one.id === this.id()));
    await this.router.navigate(['/dia', day?.n ?? 1]);
  }
}
