import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { sample } from '@game/sample';
import { emptyState } from '@game/state';
import { view, type View } from '@game/view';
import { Door } from '../../core/door';
import { Game } from '../../core/game';
import { Workshop } from './workshop';

function open(rehearsal: boolean) {
  const done: string[] = [];
  const told: string[] = [];
  const seen: View = { ...view(sample, emptyState(), 'ada', 0), rehearsal };
  const game = {
    view: signal(seen),
    restart: () => Promise.resolve(done.push('restart') > 0),
    begin: () => Promise.resolve(done.push('begin') > 0),
    tell: (text: string) => told.push(text),
  };
  TestBed.configureTestingModule({
    providers: [
      { provide: Game, useValue: game },
      { provide: Door, useValue: {} },
    ],
  });
  const fixture = TestBed.createComponent(Workshop);
  fixture.detectChanges();
  const page = fixture.nativeElement as HTMLElement;
  const press = async (text: string) => {
    const button = [...page.querySelectorAll('button')].find((one) =>
      one.textContent.includes(text),
    );
    if (!button) throw new Error(`There is no button that says ${text}.`);
    button.click();
    await fixture.whenStable();
    fixture.detectChanges();
  };
  return { page, press, done, told };
}

describe('the end of the rehearsal', () => {
  it('asks twice, and says when the trip starts', async () => {
    const { page, press, done, told } = open(true);
    await press('acabar el ensayo');
    expect(done).toEqual([]);
    expect(page.textContent).toContain('no tiene vuelta atrás');
    await press('sí, acabarlo');
    expect(done).toEqual(['begin']);
    expect(told).toEqual(['listo. el viaje empieza el lunes 1']);
  });

  it('is not taken for starting again', async () => {
    const { press, done } = open(true);
    await press('empezar de cero');
    await press('acabar el ensayo');
    expect(done).toEqual([]);
    await press('empezar de cero');
    await press('sí, borrar toda la partida');
    expect(done).toEqual(['restart']);
  });

  it('is not there during the trip', () => {
    expect(open(false).page.textContent).not.toContain('nsayo');
  });
});
