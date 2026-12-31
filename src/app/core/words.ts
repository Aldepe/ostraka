import type { Reason } from '@game/act';
import { NotAllowed } from './api';
import type { Trouble } from './files';
import { NoSignal } from './reach';

/** What the app says when something is not possible. */
export const REFUSALS: Record<Reason, string> = {
  not_yours: 'esto no es tuyo',
  not_yourself: 'a ti mismo no vale',
  only_host: 'eso solo lo toca el que manda',
  closed: 'esto ya está cerrado',
  taken: 'ese hueco ya está ocupado',
  enough: 'a ese ya le has pillado bastante',
  vote_first: 'primero vota lo de ayer',
  bad_choice: 'eso no es una opción',
  not_found: 'eso no existe',
};

export const TROUBLES: Record<Trouble, string> = {
  too_heavy: 'Pesa más de 50 MB. Grábalo más corto, o en 1080p a 30 en Ajustes, Cámara.',
  too_long: 'Te has pasado de tiempo. Recórtalo en Fotos y súbelo otra vez.',
  unreadable: 'No puedo abrir ese archivo. Prueba con otro.',
};

export const OFFLINE = 'sin cobertura. ves lo último que había';

/** Why something could not be done. */
export function whyNot(error: unknown): string {
  if (error instanceof NotAllowed) return REFUSALS[error.reason];
  return error instanceof NoSignal
    ? 'sin cobertura. prueba luego'
    : 'se ha roto algo. prueba otra vez';
}

const DAYS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];

/** '2027-01-23' is 'sábado 23'. */
export function dayName(date: string): string {
  const [year, month, day] = date.split('-').map(Number);
  return `${DAYS[new Date(Date.UTC(year, month - 1, day)).getUTCDay()]} ${day}`;
}

/** An instant as the time that a clock shows during the trip. */
export const timeOf = (at: number, zone = 'Europe/Athens') =>
  new Intl.DateTimeFormat('es', { hour: 'numeric', minute: '2-digit', timeZone: zone }).format(at);

export const dateOf = (at: number, zone = 'Europe/Athens') =>
  new Intl.DateTimeFormat('es', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: zone,
  }).format(at);

/** ['Ada', 'Ben', 'Cleo'] is 'Ada, Ben y Cleo'. */
export const listOf = (names: string[]) =>
  new Intl.ListFormat('es', { type: 'conjunction' }).format(names);
