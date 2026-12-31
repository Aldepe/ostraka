import type { ChallengeDef, Content, VoteDef } from './content.ts';
import {
  audienceOf,
  entryIn,
  isGated,
  owedBy,
  phaseOf,
  playersOf,
  schedule,
  slotsOf,
  type Run,
} from './plan.ts';
import { filesOf, type Choice, type State } from './state.ts';

export type Action =
  | { do: 'tap'; times?: number }
  | { do: 'tick'; challenge: string; item: number; on: boolean }
  | { do: 'point'; challenge: string; who: string }
  | { do: 'deliver'; slot: string; entry: NewEntry }
  | { do: 'remove'; entry: string }
  | { do: 'vote'; challenge: string; choice: Choice }
  | { do: 'score'; entry: string; value: number }
  | { do: 'leave' }
  | { do: 'move'; challenge: string; stage: number }
  | { do: 'skip'; challenge: string; on: boolean }
  | { do: 'close'; challenge: string };

export interface NewEntry {
  id: string;
  media: 'photo' | 'video';
  /** How the file ends: the rest of its name is the id. */
  ext: string;
  seconds?: number;
  title?: string;
}

export type Reason =
  | 'not_yours'
  | 'not_yourself'
  | 'only_host'
  | 'closed'
  | 'taken'
  | 'enough'
  | 'vote_first'
  | 'bad_choice'
  | 'not_found';

/** Something that the rules do not allow. The phone knows what to say for each reason. */
export class Refused extends Error {
  readonly code: Reason;
  constructor(code: Reason) {
    super(code);
    this.code = code;
  }
}

/** How many presses can travel together. */
export const MOST_TAPS = 50;
const SAME_TAP = 8_000;
const LONGEST_TITLE = 80;
const EXTENSIONS = ['jpg', 'mp4', 'mov'];
const ID = /^[\w-]{1,64}$/;

/** Applies what somebody did and returns the new state. The one it receives is never touched. */
export function act(
  content: Content,
  before: State,
  player: string,
  action: Action,
  now: number,
): State {
  if (!playersOf(content).includes(player)) throw new Refused('not_yours');
  const state = structuredClone(before);
  const runs = schedule(content, state);

  const find = (key: string): Run => {
    const run = runs.find((one) => one.def.key === key);
    if (!run) throw new Refused('not_found');
    return run;
  };
  /** The challenge, if this player can play it now. */
  const playable = (key: string) => {
    const run = find(key);
    if (isGated(run, owedBy(content, state, runs, player, now))) throw new Refused('vote_first');
    const phase = phaseOf(content, state, run, now);
    if (phase === 'sealed' || phase === 'waiting') throw new Refused('closed');
    return { ...run, phase };
  };
  const host = () => {
    if (!content.players.find((one) => one.key === player)?.host) throw new Refused('only_host');
  };

  switch (action.do) {
    case 'tap': {
      if (!content.counter || content.counter.subject === player) throw new Refused('not_yours');
      // Two who hear the same word press at the same time. Whoever presses again has heard another one.
      const last = state.lastTap;
      if (last && last.by !== player && now - last.at < SAME_TAP) return before;
      state.taps[player] = (state.taps[player] ?? 0) + (action.times ?? 1);
      state.lastTap = { by: player, at: now };
      return state;
    }

    case 'tick': {
      playable(action.challenge);
      const items = state.hands[action.challenge]?.[player]?.items ?? [];
      if (!Number.isInteger(action.item) || !items[action.item]) throw new Refused('bad_choice');
      const ticks = (state.ticks[action.challenge] ??= {});
      const mine = new Set(ticks[player] ?? []);
      if (action.on) mine.add(action.item);
      else mine.delete(action.item);
      ticks[player] = [...mine].sort((a, b) => a - b);
      return state;
    }

    case 'point': {
      const { def } = playable(action.challenge);
      if (!def.pointing) throw new Refused('not_found');
      if (action.who === player) throw new Refused('not_yourself');
      if (!audienceOf(content, def).includes(action.who)) throw new Refused('bad_choice');
      const before = state.points.filter(
        (one) => one.challenge === def.key && one.by === player && one.who === action.who,
      );
      if (before.length >= def.pointing.limit) throw new Refused('enough');
      state.points.push({ challenge: def.key, by: player, who: action.who, at: now });
      return state;
    }

    case 'deliver': {
      const { def } = playable(action.slot.split('/')[0]);
      const slot = slotsOf(content, def).find((one) => one.id === action.slot);
      if (!slot) throw new Refused('not_found');
      if (slot.owner ? slot.owner !== player : !audienceOf(content, def).includes(player))
        throw new Refused('not_yours');
      const { id, media, ext, seconds } = action.entry;
      const title = media === 'photo' ? tidy(action.entry.title ?? '') : '';
      if (!ID.test(id) || !EXTENSIONS.includes(ext) || media !== slot.media)
        throw new Refused('bad_choice');
      // A phone that lost the answer sends the same thing again.
      const known = state.entries[id];
      if (known) {
        if (known.by === player && known.slot === slot.id) return before;
        throw new Refused('taken');
      }
      if (entryIn(state, slot.id)) throw new Refused('taken');
      state.entries[id] = {
        id,
        challenge: def.key,
        slot: slot.id,
        by: player,
        media,
        ext,
        at: now,
        ...(seconds ? { seconds } : {}),
        ...(title ? { title } : {}),
      };
      return state;
    }

    case 'remove': {
      const entry = state.entries[action.entry];
      // Anybody can: whoever does not like how they look in a picture does not have to ask for it.
      if (!entry) throw new Refused('not_found');
      delete state.entries[entry.id];
      delete state.scores[entry.id];
      state.gone.push(...Object.values(filesOf(entry)));
      return state;
    }

    case 'vote': {
      const { def, phase } = playable(action.challenge);
      if (!def.vote) throw new Refused('not_found');
      if (phase !== 'voting') throw new Refused('closed');
      (state.votes[def.key] ??= {})[player] = readChoice(
        content,
        state,
        def,
        def.vote,
        player,
        action.choice,
      );
      return state;
    }

    case 'score': {
      const entry = state.entries[action.entry];
      if (!entry) throw new Refused('not_found');
      const { def } = find(entry.challenge);
      if (!def.scores || audienceOf(content, def).includes(player)) throw new Refused('not_yours');
      if (!Number.isInteger(action.value) || action.value < 1 || action.value > 10)
        throw new Refused('bad_choice');
      (state.scores[entry.id] ??= {})[player] = action.value;
      return state;
    }

    // Takes away everything that somebody sent. What they voted stays, because it changes what others won.
    case 'leave':
      for (const entry of Object.values(state.entries)) {
        if (entry.by !== player) continue;
        delete state.entries[entry.id];
        delete state.scores[entry.id];
        state.gone.push(...Object.values(filesOf(entry)));
      }
      return state;

    case 'move': {
      host();
      find(action.challenge);
      if (!content.stages.some((stage) => stage.n === action.stage))
        throw new Refused('bad_choice');
      state.moved[action.challenge] = action.stage;
      return state;
    }

    case 'skip': {
      host();
      const rest = state.skipped.filter((key) => key !== action.challenge);
      state.skipped = action.on ? [...rest, action.challenge] : rest;
      return state;
    }

    case 'close': {
      host();
      find(action.challenge);
      if (!state.closed.includes(action.challenge)) state.closed.push(action.challenge);
      return state;
    }
  }
}

/** One line, however it was written. */
const tidy = (title: string) => title.replace(/\s+/g, ' ').trim().slice(0, LONGEST_TITLE);

/** Turns what the phone sends into who or what was chosen, or refuses it. */
function readChoice(
  content: Content,
  state: State,
  def: ChallengeDef,
  vote: VoteDef,
  player: string,
  choice: Choice,
): Choice {
  switch (vote.on) {
    case 'authors': {
      // The option is the id of a file and never a name: in a blind vote the name would tell too much.
      const entry = typeof choice === 'string' ? state.entries[choice] : undefined;
      if (entry?.challenge !== def.key) throw new Refused('bad_choice');
      if (entry.by === player) throw new Refused('not_yourself');
      return entry.by;
    }
    case 'players':
      if (typeof choice !== 'string' || !audienceOf(content, def).includes(choice))
        throw new Refused('bad_choice');
      if (choice === player) throw new Refused('not_yourself');
      return choice;
    case 'form': {
      if (typeof choice === 'string') throw new Refused('bad_choice');
      return Object.fromEntries(
        vote.questions.map((question) => {
          const answer = choice[question.key];
          if (!optionsOf(def, question).some((option) => option.key === answer))
            throw new Refused('bad_choice');
          return [question.key, answer];
        }),
      );
    }
  }
}

export function optionsOf(
  def: ChallengeDef,
  question: { options: { key: string; label: string }[] | 'parts' },
) {
  if (question.options !== 'parts') return question.options;
  const parts = def.deal?.type === 'parts' ? def.deal.parts : [];
  return parts.filter((part) => part.canBe).map((part) => ({ key: part.key, label: part.name }));
}
