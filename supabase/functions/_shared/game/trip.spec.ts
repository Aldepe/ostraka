import { act, Refused, type Action } from './act.ts';
import { instant } from './clock.ts';
import { newsOf } from './news.ts';
import { audienceOf, playersOf, schedule, slotsOf } from './plan.ts';
import { sample } from './sample.ts';
import { settle, type Random } from './settle.ts';
import { emptyState, type State } from './state.ts';
import { challengesIn, entriesIn, view, type View } from './view.ts';

const PLAYERS = playersOf(sample);
const HOURS = ['08:30', '12:00', '17:00', '20:00', '22:30', '26:00'];

function dice(seed: number): Random {
  let s = seed;
  return () => {
    s = (s * 48271) % 2147483647;
    return s / 2147483647;
  };
}

/** Something that this player could do with what they are seeing. */
function moveOf(seen: View, random: Random, name: () => string): Action | null {
  const pick = <T>(list: T[]) => list.at(Math.floor(random() * list.length));
  const challenge = pick(challengesIn(seen));
  if (!challenge) return { do: 'tap' };
  const { id, state, ballot, slots, pointing, card, scoring } = challenge;
  if (state === 'voting' && ballot) {
    if (ballot.on === 'form') {
      const choice = ballot.questions.map(({ key, options }) => [key, pick(options)?.key ?? '']);
      return {
        do: 'vote',
        challenge: id,
        choice: Object.fromEntries(choice) as Record<string, string>,
      };
    }
    const option = pick(ballot.options.filter((one) => !one.own));
    return option ? { do: 'vote', challenge: id, choice: option.id } : null;
  }
  const slot = pick(slots.filter((one) => one.mine && !one.delivered));
  if (slot && random() > 0.25) {
    const ext = slot.media === 'photo' ? 'jpg' : 'mp4';
    return { do: 'deliver', slot: slot.id, entry: { id: name(), media: slot.media, ext } };
  }
  const entry = slots.find((one) => one.entry)?.entry;
  if (scoring && entry)
    return { do: 'score', entry: entry.id, value: 1 + Math.floor(random() * 10) };
  if (entry && random() > 0.93) return { do: 'remove', entry: entry.id };
  const who = pick(Object.keys(pointing?.left ?? {}));
  if (who && random() > 0.5) return { do: 'point', challenge: id, who };
  if (card?.items) return { do: 'tick', challenge: id, item: 0, on: random() > 0.3 };
  return { do: 'tap' };
}

/** What a player could read that is not theirs. Nothing of this may ever be found. */
function leaks(state: State, seen: View, now: number): string[] {
  const text = JSON.stringify(seen);
  const found: string[] = [];
  for (const { def } of schedule(sample, state)) {
    const hands = state.hands[def.key] ?? {};
    const challenge = challengesIn(seen).find((one) => one.id === def.key);
    const isDone = challenge?.state === 'done';
    for (const [player, hand] of Object.entries(hands)) {
      if (hand.caption && !isDone && challenge?.state !== 'voting' && text.includes(hand.caption))
        found.push(`${def.key}: the caption of ${player}`);
      if (player === seen.me) continue;
      if (hand.note && text.includes(hand.note)) found.push(`${def.key}: the note of ${player}`);
      for (const item of hand.items ?? []) {
        if (text.includes(item)) found.push(`${def.key}: the words of ${player}`);
      }
    }
    if (state.facts[def.key] && !isDone && challenge?.ballot?.result) {
      found.push(`${def.key}: the answer`);
    }
    if (def.vote?.on === 'authors' && def.vote.blind && !isDone) {
      for (const option of challenge?.ballot?.options ?? []) {
        if (!option.own && option.player) found.push(`${def.key}: an author of a blind vote`);
      }
    }
    if (def.unlocks && now < Date.parse(def.unlocks)) {
      const closed = Object.values(state.entries).filter((entry) => entry.challenge === def.key);
      const open = entriesIn(seen);
      if (closed.some((entry) => open.has(entry.id))) found.push(`${def.key}: a closed letter`);
    }
  }
  return found;
}

/** What a phone would show on its locked screen and is not in the app. */
function gossip(state: State, seen: View, now: number): string[] {
  const titles = new Set(challengesIn(seen).map((one) => one.title.join(' ')));
  const owed = seen.owed.map((one) => one.title.join(' '));
  return newsOf(sample, state, now)
    .filter((news) => news.player === seen.me)
    .flatMap(({ votes, games }) => [
      ...games.filter((title) => !titles.has(title)).map((title) => `the game ${title}`),
      ...votes.filter((title) => !owed.includes(title)).map((title) => `the vote of ${title}`),
    ]);
}

function playTrip(seed: number) {
  const random = dice(seed);
  let state = emptyState();
  let files = 0;
  const problems: string[] = [];
  for (const stage of sample.stages) {
    for (const hour of HOURS) {
      const now = instant(sample.zone, stage.date, hour);
      for (let i = 0; i < 12; i++) {
        const player = PLAYERS[Math.floor(random() * PLAYERS.length)];
        state = settle(sample, state, now + i * 20_000, random);
        const seen = view(sample, state, player, now + i * 20_000);
        problems.push(...leaks(state, seen, now), ...gossip(state, seen, now + i * 20_000));
        const move = moveOf(seen, random, () => `file-${seed}-${++files}`);
        if (!move) continue;
        try {
          state = act(sample, state, player, move, now + i * 20_000);
        } catch (error) {
          // What a player is offered may be taken by another one first, but nothing else may be wrong.
          const isKnown =
            error instanceof Refused && ['taken', 'enough', 'not_yours'].includes(error.code);
          if (!isKnown) problems.push(`${player} could not ${move.do}: ${String(error)}`);
        }
      }
    }
  }
  return { state, problems };
}

// A trip takes a moment, and the computer may be busy with something else.
describe('a whole trip played at random', { timeout: 30_000 }, () => {
  it.each(Array.from({ length: 25 }, (_, i) => i + 1))('goes well with the dice %i', (seed) => {
    expect(playTrip(seed).problems).toEqual([]);
  });

  it('ends with every challenge finished two days later', () => {
    const { state } = playTrip(99);
    const last = sample.stages[sample.stages.length - 1];
    const now = instant(sample.zone, last.date, '27:00') + 25 * 3_600_000;
    for (const player of PLAYERS) {
      const seen = view(sample, state, player, now);
      expect(seen.owed).toEqual([]);
      for (const challenge of seen.stages.flatMap((stage) => stage.challenges)) {
        expect(challenge.state).toBe('done');
      }
    }
  });

  it('never leaves two files in the same place', () => {
    const { state } = playTrip(7);
    const slots = Object.values(state.entries).map((entry) => entry.slot);
    expect(new Set(slots).size).toBe(slots.length);
    for (const { def } of schedule(sample, state)) {
      const places = new Set(slotsOf(sample, def).map((slot) => slot.id));
      for (const entry of Object.values(state.entries).filter((one) => one.challenge === def.key)) {
        expect(places.has(entry.slot)).toBe(true);
        expect(audienceOf(sample, def)).toContain(entry.by);
      }
    }
  });
});
