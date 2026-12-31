import { Component, computed, inject, input } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import type { Choice } from '@game/state';
import { Game } from '../../core/game';
import { wrap } from '../../draw/letters';
import { Band } from '../../shared/band';
import { Lettering } from '../../shared/lettering';
import { Shots } from '../../shared/shots';
import { VoteEntries } from './vote-entries';
import { VoteForm } from './vote-form';
import { VoteNames } from './vote-names';

/** The vote of a challenge. Until it is given, the next day does not open. */
@Component({
  selector: 'app-vote',
  imports: [Band, Lettering, RouterLink, Shots, VoteEntries, VoteForm, VoteNames],
  template: `
    <app-band name="tongues" [height]="16" />
    @if (ballot(); as ballot) {
      <h1><app-lettering [lines]="ask()" [size]="25" [painted]="true" /></h1>
      @if (ballot.on === 'players' && challenge(); as challenge) {
        <app-shots [challenge]="challenge" />
      }
      @switch (ballot.on) {
        @case ('authors') {
          <app-vote-entries [ballot]="ballot" (voted)="vote($event)" />
        }
        @case ('players') {
          <app-vote-names [ballot]="ballot" (voted)="vote($event)" />
        }
        @case ('form') {
          <app-vote-form [ballot]="ballot" (voted)="vote($event)" />
        }
      }
    } @else if (game.view()) {
      <p>aquí no hay nada que votar ahora</p>
      <a class="action" routerLink="/">ir al menú</a>
    }
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      min-height: 100%;
    }
    h1 {
      padding: 20px 20px 4px;
    }
    p {
      padding: 40px var(--side) 20px;
      text-align: center;
    }
    a {
      display: grid;
      place-items: center;
      width: auto;
      margin: 0 var(--side);
      text-decoration: none;
    }
  `,
})
export class Vote {
  protected readonly game = inject(Game);
  private readonly router = inject(Router);
  /** Comes from the address. */
  readonly id = input.required<string>();

  protected readonly challenge = computed(() => this.game.challenge(this.id()));
  protected readonly ballot = computed(() => {
    const challenge = this.challenge();
    return challenge?.state === 'voting' ? challenge.ballot : null;
  });
  protected readonly ask = computed(() => wrap(this.ballot()?.ask ?? '', 15));

  protected async vote(choice: Choice): Promise<void> {
    if (!(await this.game.act({ do: 'vote', challenge: this.id(), choice }))) return;
    this.game.tell('votado');
    await this.router.navigate(['/reto', this.id()]);
  }
}
