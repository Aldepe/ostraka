import { Component, computed, inject, signal } from '@angular/core';
import type { Job } from '@game/view';
import { Door } from '../../core/door';
import { Game } from '../../core/game';
import { dayName } from '../../core/words';
import { Band } from '../../shared/band';
import { Lettering } from '../../shared/lettering';

const TIMES = ['09:00', '18:00', '23:00'];

/** For when the plans change: moving challenges, closing votes and giving links. It shows nothing that is secret. */
@Component({
  selector: 'app-workshop',
  imports: [Band, Lettering],
  template: `
    <app-band name="checks" [height]="12" />
    <h1><app-lettering [lines]="['EL TALLER']" [size]="32" [painted]="true" /></h1>
    @if (game.view(); as view) {
      @if (view.rehearsal) {
        <section>
          <h2>Ensayo</h2>
          <p>Esto no es el viaje: puedes mover el reloj para los cuatro.</p>
          <div class="days">
            @for (stage of view.stages; track stage.n) {
              <button
                type="button"
                [attr.aria-pressed]="stage.n === view.current"
                (click)="go(stage.n)"
              >
                {{ stage.date.slice(-2) }}
              </button>
            }
          </div>
          <div class="days">
            @for (time of times; track time) {
              <button type="button" (click)="go(view.current || 1, time)">{{ time }}</button>
            }
          </div>
          <div class="ends">
            <button type="button" class="link" (click)="end('restart')">
              {{ sure() === 'restart' ? 'sí, borrar toda la partida' : 'empezar de cero' }}
            </button>
            <button type="button" class="link" (click)="end('begin')">
              {{ sure() === 'begin' ? 'sí, acabarlo' : 'acabar el ensayo' }}
            </button>
          </div>
          @if (sure() === 'begin') {
            <p role="status">
              Se borra todo lo de probar, el reloj pasa a ser el de verdad y no tiene vuelta atrás.
            </p>
          }
        </section>
      }
      <section>
        <h2>Enlaces</h2>
        <p>Uno nuevo por si alguien cambia de móvil o lo pierde. Vale una vez.</p>
        @for (player of view.players; track player.key) {
          <button type="button" class="row" (click)="invite(player.key)">
            <b>{{ player.name }}</b><span>{{
              copied() === player.key ? 'copiado' : 'copiar enlace'
            }}</span>
          </button>
        }
      </section>
      @for (day of days(); track day.n) {
        <section>
          <h2>{{ day.name }}</h2>
          @for (job of day.jobs; track job.id) {
            <div class="job" [class.out]="job.skipped">
              <b>{{ job.title.join(' ') }}</b>
              <label>
                <span>se juega el</span>
                <select [value]="job.stage" (change)="move(job, $event)">
                  @for (stage of view.stages; track stage.n) {
                    <option [value]="stage.n" [selected]="stage.n === job.stage">
                      {{ stage.date.slice(-2) }}
                    </option>
                  }
                </select>
              </label>
              <div>
                <button type="button" class="link" (click)="skip(job)">
                  {{ job.skipped ? 'recuperar' : 'saltar' }}
                </button>
                @if (job.votes && !job.closed && day.n <= view.current) {
                  <button type="button" class="link" (click)="close(job)">
                    cerrar la votación
                  </button>
                }
              </div>
            </div>
          }
        </section>
      }
    }
    <app-band class="foot" name="rays" [height]="28" />
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
    }
    h1 {
      padding: 24px 20px 0;
    }
    section {
      padding: 20px var(--side) 0;
    }
    h2 {
      font-size: 22px;
      font-weight: 700;
    }
    p {
      padding: 4px 0 8px;
      text-wrap: pretty;
    }
    .days {
      display: flex;
      gap: 5px;
      padding-bottom: 6px;
    }
    .ends {
      display: flex;
      justify-content: space-between;
      gap: 22px;
    }
    .days button {
      flex: 1;
      min-height: 46px;
      border: 2px solid var(--glaze);
    }
    .days [aria-pressed='true'] {
      background: var(--glaze);
      color: var(--white);
    }
    .row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      width: 100%;
      min-height: 48px;
      border-top: 2px solid var(--glaze);
    }
    .row span {
      text-decoration: underline;
      text-decoration-thickness: 2px;
      text-underline-offset: 4px;
    }
    .job {
      display: grid;
      grid-template-columns: 1fr auto;
      align-items: center;
      gap: 0 12px;
      padding: 8px 0 4px;
      border-top: 2px solid var(--glaze);
    }
    .job div {
      grid-column: 1 / -1;
      display: flex;
      gap: 22px;
    }
    .out b {
      text-decoration: line-through;
    }
    select {
      height: 44px;
      margin-left: 8px;
      padding: 0 8px;
      border: 2px solid var(--glaze);
      border-radius: 0;
      background: var(--white);
      color: var(--glaze);
      font: inherit;
    }
    .foot {
      margin-top: 28px;
      margin-bottom: -1px;
    }
  `,
})
export class Workshop {
  protected readonly game = inject(Game);
  private readonly door = inject(Door);
  protected readonly times = TIMES;
  /** What has been asked for once. */
  protected readonly sure = signal<'restart' | 'begin' | null>(null);
  protected readonly copied = signal('');

  protected readonly days = computed(() => {
    const view = this.game.view();
    const jobs = view?.workshop ?? [];
    return (view?.stages ?? [])
      .map(({ n, date }) => ({
        n,
        name: dayName(date),
        jobs: jobs.filter((job) => job.stage === n),
      }))
      .filter((day) => day.jobs.length > 0);
  });

  protected go(day: number, time = '09:00'): void {
    void this.game.setClock(day, time);
  }

  /** Neither of them can be undone, so they ask twice. */
  protected async end(how: 'restart' | 'begin'): Promise<void> {
    if (this.sure() !== how) {
      this.sure.set(how);
      return;
    }
    this.sure.set(null);
    const isDone = await this.game[how]();
    const first = this.game.view()?.stages.at(0);
    if (isDone && how === 'begin' && first) {
      this.game.tell(`listo. el viaje empieza el ${dayName(first.date)}`);
    }
  }

  /** The link comes from the server, and an iPhone only copies what was promised to it within the touch. */
  protected async invite(player: string): Promise<void> {
    const link = this.door.linkFor(player).then((text) => new Blob([text], { type: 'text/plain' }));
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'text/plain': link })]);
      this.copied.set(player);
    } catch (error) {
      this.game.failed(error, 'invite');
    }
  }

  protected move({ id }: Job, event: Event): void {
    const stage = Number((event.target as HTMLSelectElement).value);
    void this.game.act({ do: 'move', challenge: id, stage });
  }

  protected skip({ id, skipped }: Job): void {
    void this.game.act({ do: 'skip', challenge: id, on: !skipped });
  }

  protected close({ id }: Job): void {
    void this.game.act({ do: 'close', challenge: id });
  }
}
