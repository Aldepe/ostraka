import { instant } from './clock.ts';
import type { ChallengeDef, Content, SlotDef } from './content.ts';
import type { Entry, State } from './state.ts';

const DAY = 86_400_000;

/** A challenge on the day it is finally played. */
export interface Run {
  def: ChallengeDef;
  /** 0 for the ones that last the whole trip. */
  stage: number;
  opens: number;
  votes: number;
  closes: number;
}

export interface Slot extends SlotDef {
  id: string;
  owner: string | null;
}

export type Phase = 'sealed' | 'waiting' | 'open' | 'voting' | 'done';

/** The files of the pictures that have to be copied. They come with the content. */
export const modelsOf = (content: Content): string[] =>
  [...content.stages.flatMap((stage) => stage.challenges), ...content.standing].flatMap((def) =>
    def.model ? [modelFile(def.model.id)] : [],
  );

export const modelFile = (id: string) => `${id}.jpg`;

export const playersOf = (content: Content) => content.players.map((player) => player.key);

export const audienceOf = (content: Content, def: ChallengeDef) =>
  def.audience ?? playersOf(content);

/** Every challenge that is going to be played, in order, with its hours already as instants. */
export function schedule(content: Content, state: State): Run[] {
  const { zone, stages } = content;
  const runs: Run[] = [];
  for (const home of stages) {
    for (const def of home.challenges) {
      if (state.skipped.includes(def.key)) continue;
      const stage = stages.find((one) => one.n === state.moved[def.key]) ?? home;
      const closes = instant(zone, stage.date, stage.closes);
      runs.push({
        def,
        stage: stage.n,
        opens: instant(zone, stage.date, def.opens ?? stage.opens),
        votes: def.votes ? instant(zone, stage.date, def.votes) : closes,
        closes,
      });
    }
  }
  const first = stages.at(0);
  const last = stages.at(-1);
  if (first && last) {
    const opens = instant(zone, first.date, first.opens);
    const closes = instant(zone, last.date, last.closes);
    for (const def of content.standing) {
      if (!state.skipped.includes(def.key))
        runs.push({ def, stage: 0, opens, votes: closes, closes });
    }
  }
  return runs.sort((a, b) => a.stage - b.stage);
}

/** The places for a file: one for each person, or one for all. */
export function slotsOf(content: Content, def: ChallengeDef): Slot[] {
  return (def.slots ?? []).flatMap((slot): Slot[] =>
    slot.each
      ? audienceOf(content, def).map((owner) => ({
          ...slot,
          id: `${def.key}/${slot.key}/${owner}`,
          owner,
        }))
      : [{ ...slot, id: `${def.key}/${slot.key}`, owner: null }],
  );
}

export const entryIn = (state: State, slot: string): Entry | undefined =>
  Object.values(state.entries).find((entry) => entry.slot === slot);

/** Who has something to vote. With nothing delivered there is no vote, and nobody waits for it. */
export function votersOf(content: Content, state: State, def: ChallengeDef): string[] {
  const entries = Object.values(state.entries).filter((entry) => entry.challenge === def.key);
  return playersOf(content).filter((player) => {
    if (def.vote?.on === 'authors') return entries.some((entry) => entry.by !== player);
    if (def.vote?.on === 'players') return entries.length > 0;
    return true;
  });
}

export function phaseOf(content: Content, state: State, run: Run, now: number): Phase {
  const { def } = run;
  if (def.sealed) return 'sealed';
  if (now < run.opens) return 'waiting';
  const slots = slotsOf(content, def);
  const full = slots.length > 0 && slots.every((slot) => entryIn(state, slot.id));
  if (!def.vote) return full || now >= run.closes ? 'done' : 'open';
  if (state.closed.includes(def.key) || now >= run.closes + DAY) return 'done';
  if (!full && now < run.votes) return 'open';
  const votes = state.votes[def.key] ?? {};
  const voters = votersOf(content, state, def);
  // With nothing to vote it goes on until the day ends, and nobody waits for it the next one.
  if (voters.length === 0) return now >= run.closes ? 'done' : 'open';
  return voters.every((player) => votes[player] !== undefined) ? 'done' : 'voting';
}

/** Votes that somebody has to give before starting the next day. */
export function owedBy(
  content: Content,
  state: State,
  runs: Run[],
  player: string,
  now: number,
): Run[] {
  return runs.filter(
    (run) =>
      run.stage > 0 &&
      phaseOf(content, state, run, now) === 'voting' &&
      votersOf(content, state, run.def).includes(player) &&
      state.votes[run.def.key]?.[player] === undefined,
  );
}

export const isGated = (run: Run, owed: Run[]) =>
  run.stage > 0 && owed.some((other) => other.stage < run.stage);
