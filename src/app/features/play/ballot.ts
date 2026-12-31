import { Component, computed, inject, input, linkedSignal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { Challenge } from '@game/view';
import { Game } from '../../core/game';
import { Viewer } from '../../core/viewer';
import { Person } from '../../shared/person';
import { Picture } from '../../shared/picture';
import { Ostrakon } from './ostrakon';
import { Shots } from './shots';

/** The vote. A picture is opened and voted from there, and a person is voted by their name. */
@Component({
  selector: 'app-ballot',
  imports: [Ostrakon, Person, Picture, RouterLink, Shots],
  template: `
    @if (challenge().ballot; as ballot) {
      <p>{{ ballot.mine === null ? ballot.ask : 'votado. faltan los demás' }}</p>
      @switch (ballot.on) {
        @case ('authors') {
          <ul>
            @for (option of ballot.options; track option.id) {
              <li [class.mine]="option.id === ballot.mine">
                <button
                  type="button"
                  (click)="
                    viewer.open(option.entries, {
                      challenge: challenge().id,
                      option: option.id,
                      isOwn: option.own,
                    })
                  "
                >
                  @for (entry of option.entries; track entry.id) {
                    <app-picture [entry]="entry" />
                  }
                </button>
                @if (option.id === ballot.mine) {
                  <b>tu voto</b>
                } @else if (option.own) {
                  <span>la tuya</span>
                } @else {
                  <span>{{ option.player ? game.name(option.player) : '?' }}</span>
                }
              </li>
            }
          </ul>
        }
        @case ('players') {
          <app-shots [challenge]="challenge()" />
          <div role="group" aria-label="A quién votas">
            @for (option of others(); track option.id) {
              <button
                type="button"
                [attr.aria-pressed]="chosen() === option.id"
                (click)="chosen.set(option.id)"
              >
                <app-person [player]="option.id" />
                {{ game.name(option.id) }}
              </button>
            }
          </div>
          @if (chosen(); as who) {
            @if (who !== ballot.mine) {
              <button type="button" class="action" [disabled]="game.busy()" (click)="vote(who)">
                votar a {{ game.name(who) }}
              </button>
            }
          }
          <app-ostrakon />
        }
        @case ('form') {
          <a class="action" [routerLink]="['/resolver', challenge().id]">{{
            ballot.mine === null ? 'resolver' : 'cambiar lo que he dicho'
          }}</a>
        }
      }
    }
  `,
  styles: `
    :host {
      display: block;
    }
    p {
      padding: 6px 28px 0;
      font-size: 23px;
      line-height: 1.25;
      text-align: center;
      text-wrap: balance;
    }
    ul {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 10px;
      padding: 20px 22px 0;
    }
    li {
      display: flex;
      flex-direction: column;
      padding: 6px;
      background: var(--glaze);
      color: var(--white);
      text-align: center;
    }
    .mine {
      box-shadow: 0 0 0 4px var(--white);
    }
    li button {
      display: grid;
      grid-auto-flow: column;
      grid-auto-columns: minmax(0, 1fr);
      gap: 4px;
      width: 100%;
      aspect-ratio: 1;
      overflow: hidden;
    }
    app-picture {
      height: 100%;
      min-height: 0;
    }
    li span,
    li b {
      padding: 6px 2px 2px;
      font-size: 18px;
      line-height: 1.15;
    }
    div {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 8px;
      padding: 18px 22px 0;
    }
    div button {
      padding: 6px 14% 10px;
      border: 2.5px solid var(--glaze);
      font-weight: 700;
    }
    [aria-pressed='true'] {
      background: var(--glaze);
      color: var(--white);
      --ground: var(--glaze);
    }
    .action {
      display: grid;
      place-items: center;
      width: calc(100% - 44px);
      min-height: 64px;
      margin: 14px 22px 0;
      font-size: 23px;
      text-decoration: none;
    }
  `,
})
export class Ballot {
  protected readonly game = inject(Game);
  protected readonly viewer = inject(Viewer);
  private readonly ostrakon = viewChild(Ostrakon);
  readonly challenge = input.required<Challenge>();

  protected readonly others = computed(
    () => this.challenge().ballot?.options.filter((option) => !option.own) ?? [],
  );
  protected readonly chosen = linkedSignal(() => {
    const mine = this.challenge().ballot?.mine;
    return typeof mine === 'string' ? mine : null;
  });

  protected async vote(who: string): Promise<void> {
    await this.ostrakon()?.cast(this.game.name(who));
    await this.game.act({ do: 'vote', challenge: this.challenge().id, choice: who });
  }
}
