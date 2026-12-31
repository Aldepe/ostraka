import type { Content, Deal } from './content.ts';
import { audienceOf, phaseOf, schedule } from './plan.ts';
import type { Hand, State } from './state.ts';

export type Random = () => number;

export function shuffle<T>(list: readonly T[], random: Random): T[] {
  const all = [...list];
  for (let i = all.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [all[i], all[j]] = [all[j], all[i]];
  }
  return all;
}

/**
 * Deals what has just opened. It returns the same object when there is nothing to do, so whoever
 * calls it knows whether something has to be saved.
 */
export function settle(content: Content, state: State, now: number, random: Random): State {
  const due = schedule(content, state).filter(
    ({ def }, i, runs) =>
      def.deal &&
      !state.hands[def.key] &&
      !['sealed', 'waiting'].includes(phaseOf(content, state, runs[i], now)),
  );
  if (due.length === 0) return state;
  const next = structuredClone(state);
  for (const { def } of due) {
    if (!def.deal) continue;
    const { hands, facts } = draw(def.deal, audienceOf(content, def), random);
    next.hands[def.key] = hands;
    if (facts) next.facts[def.key] = facts;
  }
  return next;
}

interface Drawn {
  hands: Record<string, Hand>;
  facts?: Record<string, string>;
}

function draw(deal: Deal, players: string[], random: Random): Drawn {
  const each = (hand: (player: string, i: number) => Hand) =>
    Object.fromEntries(players.map((player, i) => [player, hand(player, i)]));

  switch (deal.type) {
    case 'hand': {
      const notes = shuffle(deal.note?.from ?? [], random);
      const items = shuffle(deal.items?.from ?? [], random);
      const take = deal.items?.take ?? 0;
      return {
        hands: each((_, i) => ({ note: notes[i], items: items.slice(i * take, (i + 1) * take) })),
      };
    }
    case 'ring': {
      const ring = shuffle(players, random);
      return {
        hands: each((player) => ({ target: ring[(ring.indexOf(player) + 1) % ring.length] })),
      };
    }
    case 'one': {
      const chosen = Math.floor(random() * players.length);
      return { hands: each((_, i) => ({ chosen: i === chosen })) };
    }
    case 'card': {
      const cards = shuffle(deal.from, random);
      return { hands: each((_, i) => ({ ...cards[i] })) };
    }
    case 'parts': {
      const parts = shuffle(deal.parts, random);
      const pick = (list: string[]) => list[Math.floor(random() * list.length)];
      const facts = Object.fromEntries(
        Object.entries(deal.facts ?? {}).map(([name, values]) => [name, pick(values)]),
      );
      facts['part'] = pick(deal.parts.filter((part) => part.canBe).map((part) => part.key));
      return { hands: each((_, i) => ({ part: parts[i].key })), facts };
    }
  }
}
