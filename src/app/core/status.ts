import type { Challenge } from '@game/view';
import { currentOf, type Step } from './steps';
import { listOf, timeOf } from './words';

/** How a challenge is going, in one line. */
export interface Status {
  /** 'mine' is waiting for this player, and 'others' for somebody else. */
  is: 'mine' | 'others' | 'closed' | 'over';
  text: string;
}

export function statusOf(
  challenge: Challenge,
  steps: Step[],
  players: string[],
  name: (key: string | null) => string,
): Status {
  const names = (keys: string[]) => listOf(keys.map(name));
  switch (challenge.state) {
    case 'waiting':
      return { is: 'closed', text: `se abre a las ${timeOf(challenge.opensAt)}` };
    case 'gated':
      return { is: 'closed', text: 'se abre cuando votes lo de antes' };
    case 'sealed':
      return { is: 'closed', text: 'cerrado con llave' };
    case 'done':
      if (!currentOf(steps)) return { is: 'over', text: endOf(challenge, name) };
  }
  const step = currentOf(steps);
  if (step?.does === 'vote') {
    const isLast = players.length - (challenge.ballot?.voted.length ?? 0) === 1;
    return { is: 'mine', text: isLast ? 'toca votar. solo faltas tú' : 'toca votar' };
  }
  if (step && step.does !== 'point') return { is: 'mine', text: firstOf(step.text) };
  if (challenge.state === 'voting') {
    const voted = challenge.ballot?.voted ?? [];
    const missing = players.filter((player) => !voted.includes(player));
    return { is: 'others', text: `falta el voto de ${names(missing)}` };
  }
  return { is: 'others', text: `esperando a ${names(missingIn(challenge))}` };
}

/** Who has something without delivering. */
export function missingIn({ slots, players }: Challenge): string[] {
  const missing = slots.filter((slot) => !slot.delivered);
  if (missing.some((slot) => slot.owner === null)) return players;
  return [...new Set(missing.map((slot) => slot.owner ?? ''))];
}

/** Who is missing, said to one of them. */
export function missingText(
  what: 'lo' | 'el voto',
  missing: string[],
  all: string[],
  me: string,
  name: (key: string) => string,
): string {
  const mine = what === 'lo' ? 'lo tuyo' : 'tu voto';
  const others = missing.filter((key) => key !== me);
  if (missing.length === all.length) return `falta ${what} de todos`;
  if (others.length === 0) return missing.length > 0 ? `solo falta ${mine}` : '';
  const theirs = `${what === 'lo' ? 'lo' : 'el'} de ${listOf(others.map(name))}`;
  return missing.includes(me)
    ? `falta ${mine} y ${theirs}`
    : `falta ${what} de ${listOf(others.map(name))}`;
}

function endOf(challenge: Challenge, name: (key: string | null) => string): string {
  const { outcome, ballot, board, slots } = challenge;
  if (outcome) return outcome;
  const result = ballot?.result;
  if (result?.answer) return `fue ${name(result.answer)}`;
  const winners = result?.winners ?? winnersOf(board ?? []);
  if (winners.length === 1) return `gana ${name(winners[0])}`;
  if (winners.length > 1) return `empate entre ${listOf(winners.map(name))}`;
  const score = slots.find((slot) => slot.entry?.score)?.entry?.score;
  if (score?.count) return `nota: ${markOf(score.average)}`;
  return slots.some((slot) => slot.delivered) ? 'hecho' : 'no lo hizo nadie';
}

function winnersOf(board: { player: string; points: number }[]): string[] {
  const most = Math.max(0, ...board.map((row) => row.points));
  return most > 0 ? board.filter((row) => row.points === most).map((row) => row.player) : [];
}

export const markOf = (average: number) =>
  average.toLocaleString('es', { maximumFractionDigits: 1 });

/** The first sentence says what to do, and the rest how. */
const firstOf = (text: string) => /^.+?[.:](?=\s|$)/.exec(text)?.[0].replace(/[.:]$/, '') ?? text;
