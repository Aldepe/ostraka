import type { Challenge } from '@game/view';

/** What this player still has to do in a challenge. */
export type Todo = 'read' | 'deliver' | 'vote' | 'score';

/** What this phone knows and the server does not. */
export interface Known {
  /** Whether the card of this challenge has already been looked at here. */
  read: boolean;
  /** Whether something for this slot is on its way. */
  sending: (slot: string) => boolean;
}

export function todoOf(challenge: Challenge, known: Known): Todo | null {
  const { state, card, slots, ballot, scoring } = challenge;
  switch (state) {
    case 'open':
      if (card && !known.read) return 'read';
      return slots.some((slot) => slot.mine && !slot.delivered && !known.sending(slot.id))
        ? 'deliver'
        : null;
    case 'voting':
      return ballot?.mine === null && canVote(challenge) ? 'vote' : null;
    case 'done':
      return scoring && slots.some(({ entry }) => entry?.score?.mine === null) ? 'score' : null;
    default:
      return null;
  }
}

/** With only their own to choose from, there is nothing to vote. */
const canVote = ({ ballot }: Challenge) =>
  ballot !== null && (ballot.on === 'form' || ballot.options.some((option) => !option.own));

/** Each player, and whether they have done what everybody waits for. Empty when nobody waits for anybody. */
export function waitingFor(challenge: Challenge, players: string[]): Map<string, boolean> {
  const { state, slots, ballot } = challenge;
  if (state === 'voting')
    return new Map(players.map((player) => [player, ballot?.voted.includes(player) ?? false]));
  const own = slots.filter((slot) => slot.owner !== null);
  if (state !== 'open' || own.length === 0) return new Map();
  return new Map(
    challenge.players.map((player) => [
      player,
      own.filter((slot) => slot.owner === player).every((slot) => slot.delivered),
    ]),
  );
}

/** How it ended, in a few words. */
export function endOf(challenge: Challenge, name: (key: string) => string): string {
  const { outcome, ballot, board, slots } = challenge;
  if (outcome) return outcome;
  const result = ballot?.result;
  if (result?.answer) return `fue ${name(result.answer)}`;
  const winners = result?.winners ?? bestOf(board ?? []);
  if (winners.length === 1) return `gana ${name(winners[0])}`;
  if (winners.length > 1) return 'empate';
  return slots.some((slot) => slot.delivered) ? 'hecho' : 'no lo hizo nadie';
}

/** Who has more points than the others. With all of them at zero, nobody. */
export function bestOf(board: { player: string; points: number }[]): string[] {
  const most = Math.max(...board.map((row) => row.points));
  const best = board.filter((row) => row.points === most);
  return best.length === board.length ? [] : best.map((row) => row.player);
}
