import { Component, computed, inject, input } from '@angular/core';
import type { HowView } from '@game/view';
import { Game } from '../../core/game';
import { Lettering } from '../../shared/lettering';
import { Person } from '../../shared/person';

/** What each one does, when it is not the same for everybody. The own one goes first. */
@Component({
  selector: 'app-roles',
  imports: [Lettering, Person],
  template: `
    @if (roles().length > 0) {
      <h2><app-lettering [lines]="['CÓMO OS PONÉIS']" [size]="15" [weight]="1.9" /></h2>
      <ul>
        @for (role of sorted(); track role.player) {
          <li [class.mine]="role.isMine">
            <app-person [player]="role.player" />
            <p>
              <b>{{ role.isMine ? 'Tú' : game.name(role.player) }}.</b> {{ role.text }}
            </p>
          </li>
        }
      </ul>
    }
  `,
  styles: `
    :host {
      display: block;
      padding: 0 14px;
    }
    h2 {
      width: fit-content;
      padding: 22px calc(var(--side) - 14px) 6px;
    }
    li {
      display: grid;
      grid-template-columns: 34px 1fr;
      align-items: center;
      gap: 12px;
      min-height: 62px;
      padding: 4px calc(var(--side) - 14px) 5px;
      line-height: 1.25;
      text-wrap: pretty;
    }
    .mine {
      background: var(--glaze);
      color: var(--white);
      --ground: var(--glaze);
    }
  `,
})
export class Roles {
  protected readonly game = inject(Game);
  readonly roles = input.required<HowView['roles']>();

  protected readonly sorted = computed(() => {
    const me = this.game.view()?.me;
    return this.roles()
      .map((role) => ({ ...role, isMine: role.player === me }))
      .sort((a, b) => Number(b.isMine) - Number(a.isMine));
  });
}
