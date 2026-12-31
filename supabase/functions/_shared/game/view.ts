import { optionsOf } from './act.ts';
import { instant, livedDay } from './clock.ts';
import type { Block, ChallengeDef, Content, How, ModelDef, VoteDef } from './content.ts';
import {
  audienceOf,
  entryIn,
  isGated,
  owedBy,
  phaseOf,
  playersOf,
  schedule,
  slotsOf,
  type Phase,
  type Run,
} from './plan.ts';
import type { Scene } from './scene.ts';
import type { Choice, Entry, State } from './state.ts';

/**
 * What one player can see. It is built from nothing, adding what is allowed, instead of hiding
 * things from the state: what is not here never leaves the server.
 */
export interface View {
  title: string;
  now: number;
  me: string;
  host: boolean;
  players: PlayerView[];
  stages: StageView[];
  /** The last stage that has opened, or 0 before the first one. */
  current: number;
  standing: Challenge[];
  owed: { id: string; stage: number; title: string[] }[];
  counter: CounterView | null;
  album: EntryView[];
  /** The picture of the whole trip, and what is said of it while it is closed. */
  collage: { isOpen: boolean; line: string };
  /** Every challenge, for whoever can move them when the plans change. */
  workshop: Job[] | null;
  /** The host of a rehearsal can move its clock. */
  rehearsal?: boolean;
  /** Where the phone hears that something has changed. */
  channel?: string;
}

/** Every challenge that is in this view, whatever its day is. */
export const challengesIn = (view: View): Challenge[] => [
  ...view.stages.flatMap((stage) => stage.challenges),
  ...view.standing,
];

/** Every file that this view lets its player open. */
export function entriesIn(view: View): Set<string> {
  const challenges = challengesIn(view);
  const seen = [
    ...view.album,
    ...challenges.flatMap((one) => one.slots.map((slot) => slot.entry)),
    ...challenges.flatMap((one) => one.ballot?.options.flatMap((option) => option.entries) ?? []),
    ...challenges.map((one) => one.model),
  ];
  return new Set(seen.filter((file) => file !== null).map((file) => file.id));
}

export interface Job {
  id: string;
  title: string[];
  stage: number;
  skipped: boolean;
  closed: boolean;
  /** Whether it has a vote that can be closed. */
  votes: boolean;
}

export interface PlayerView {
  key: string;
  name: string;
  wear: string[];
}

export interface StageView {
  n: number;
  date: string;
  place: string;
  opensAt: number;
  state: 'locked' | 'open' | 'over';
  challenges: Challenge[];
}

export interface Challenge {
  id: string;
  state: Phase | 'gated';
  title: string[];
  line: string;
  scene: Scene | null;
  icon: Scene | null;
  /** The ones of the same series share its key and its title. */
  series: { key: string; title: string[] } | null;
  model: ModelDef | null;
  how: HowView | null;
  opensAt: number;
  votesAt: number | null;
  closesAt: number;
  /** Who delivers. */
  players: string[];
  card: Card | null;
  slots: SlotView[];
  papers: PaperView[];
  pointing: PointingView | null;
  ballot: Ballot | null;
  board: { player: string; points: number }[] | null;
  /** Whether this player gives marks instead of delivering. */
  scoring: boolean;
  /** How it ended, for the ones that can be lost. */
  outcome: string | null;
}

export interface HowView {
  roles: { player: string; text: string }[];
  steps: StepView[];
  ends: string;
  wins: string | null;
}

export interface StepView {
  text: string;
  /** What is done in it: the key of a slot, or read, tick, point, papers, vote or score. */
  do: string | null;
  button: string | null;
}

export interface Card {
  title: string;
  name?: string;
  note?: string;
  noteTitle?: string;
  target?: string;
  items?: { text: string; done: boolean }[];
  itemsTitle?: string;
  pages?: { title: string; body: Block[] }[];
}

export interface SlotView {
  id: string;
  /** The same for everybody, when there is one for each person. */
  key: string;
  label: string;
  media: 'photo' | 'video';
  seconds: number | null;
  owner: string | null;
  mine: boolean;
  delivered: boolean;
  entry: EntryView | null;
  unlocks: string | null;
}

export interface EntryView {
  id: string;
  challenge: string;
  by: string | null;
  mine: boolean;
  media: 'photo' | 'video';
  seconds: number | null;
  people: string[];
  at: number;
  caption: string | null;
  remark: string | null;
  canRemove: boolean;
  score: { mine: number | null; average: number; count: number } | null;
}

export interface PaperView {
  id: string;
  title: string;
  /** What is asked for in the slot that opens it, and the key of that slot. */
  needs: string;
  slot: string;
  body: Block[] | null;
}

export interface PointingView {
  button: string;
  left: Record<string, number>;
  log: { by: string; who: string; at: number }[];
}

export interface Ballot {
  on: VoteDef['on'];
  ask: string;
  blind: boolean;
  options: Option[];
  questions: {
    key: string;
    ask: string;
    options: { key: string; label: string; player: string | null }[];
  }[];
  mine: Choice | null;
  voted: string[];
  result: Result | null;
}

export interface Option {
  id: string;
  player: string | null;
  own: boolean;
  entries: EntryView[];
}

export interface Result {
  winners: string[];
  tally: Record<string, number>;
  answer?: string;
  caught?: boolean;
  text?: string;
  right?: Record<string, string>;
  points?: Record<string, number>;
  story?: Block[];
  parts?: Record<string, string>;
}

export interface CounterView {
  title: string;
  button: string;
  about: string;
  subject: string;
  total: number;
  today: number;
  limit: number;
  canTap: boolean;
  line: string;
  by: Record<string, number>;
}

export function view(content: Content, state: State, me: string, now: number): View {
  const runs = schedule(content, state);
  const owed = owedBy(content, state, runs, me, now);
  const look = new Lookout(content, state, me, now, owed);
  const stages = content.stages.map((stage): StageView => {
    const opensAt = instant(content.zone, stage.date, stage.opens);
    if (now < opensAt)
      return { n: stage.n, date: stage.date, place: '', opensAt, state: 'locked', challenges: [] };
    return {
      n: stage.n,
      date: stage.date,
      place: stage.place,
      opensAt,
      state: now < instant(content.zone, stage.date, stage.closes) ? 'open' : 'over',
      challenges: runs.filter((run) => run.stage === stage.n).map((run) => look.challenge(run)),
    };
  });
  const standing = runs
    .filter((run) => run.stage === 0 && now >= run.opens)
    .map((run) => look.challenge(run));
  const host = content.players.some((player) => player.key === me && player.host === true);
  return {
    title: content.title,
    now,
    me,
    host,
    players: content.players.map(({ key, name, wear = [] }) => ({ key, name, wear })),
    stages,
    current: stages.reduce((last, stage) => (stage.state === 'locked' ? last : stage.n), 0),
    standing,
    owed: owed.map((run) => ({ id: run.def.key, stage: run.stage, title: run.def.title })),
    counter: counterOf(content, state, me, now),
    album: look.album(runs),
    collage: collageOf(content, state, runs, now),
    workshop: host ? jobsOf(content, state) : null,
  };
}

/** It opens with the end of a challenge. If that one is not played, with the end of the trip. */
function collageOf(content: Content, state: State, runs: Run[], now: number): View['collage'] {
  const { collage, stages, zone } = content;
  if (!collage) return { isOpen: true, line: '' };
  const last = runs.find((run) => run.def.key === collage.after);
  const end = stages[stages.length - 1];
  const isOpen = last
    ? phaseOf(content, state, last, now) === 'done'
    : now >= instant(zone, end.date, end.closes);
  return { isOpen, line: isOpen ? '' : collage.line };
}

function jobsOf(content: Content, state: State): Job[] {
  return content.stages.flatMap((stage) =>
    stage.challenges.map((def) => ({
      id: def.key,
      title: def.title,
      stage: state.moved[def.key] ?? stage.n,
      skipped: state.skipped.includes(def.key),
      closed: state.closed.includes(def.key),
      votes: def.vote !== undefined || def.sealed !== undefined,
    })),
  );
}

/** Looks at the challenges with the eyes of one player. */
class Lookout {
  private readonly content: Content;
  private readonly state: State;
  private readonly me: string;
  private readonly now: number;
  private readonly owed: Run[];

  constructor(content: Content, state: State, me: string, now: number, owed: Run[]) {
    this.content = content;
    this.state = state;
    this.me = me;
    this.now = now;
    this.owed = owed;
  }

  challenge(run: Run): Challenge {
    const { def } = run;
    const phase = phaseOf(this.content, this.state, run, this.now);
    const closed: Challenge = {
      id: def.key,
      state: phase,
      title: phase === 'waiting' ? [] : def.title,
      line: '',
      scene: null,
      icon: null,
      series: null,
      model: null,
      how: null,
      opensAt: run.opens,
      votesAt: def.vote ? run.votes : null,
      closesAt: run.closes,
      players: [],
      card: null,
      slots: [],
      papers: [],
      pointing: null,
      ballot: null,
      board: null,
      scoring: false,
      outcome: null,
    };
    if (phase === 'waiting') return closed;
    const series = this.content.series?.find((one) => one.key === def.series);
    const known: Challenge = {
      ...closed,
      icon: def.icon ?? series?.icon ?? null,
      series: series ? { key: series.key, title: series.title } : null,
    };
    if (isGated(run, this.owed)) return { ...known, state: 'gated' };
    if (phase === 'sealed') return { ...known, line: def.line, scene: def.scene ?? null };
    return {
      ...known,
      line: def.line,
      scene: def.scene ?? null,
      model: def.model ?? null,
      how: howOf(def.how),
      players: audienceOf(this.content, def),
      card: this.card(def),
      slots: this.slots(def, phase),
      papers: this.papers(def),
      pointing: this.pointing(def),
      ballot: this.ballot(def, phase),
      board: phase === 'done' ? this.board(def) : null,
      scoring: def.scores === true && !audienceOf(this.content, def).includes(this.me),
      outcome: phase === 'done' ? this.outcome(def) : null,
    };
  }

  /** Everything that can be seen, the newest first. */
  album(runs: Run[]): EntryView[] {
    return runs
      .filter((run) => !isGated(run, this.owed))
      .flatMap(({ def, ...run }) => {
        const phase = phaseOf(this.content, this.state, { def, ...run }, this.now);
        return Object.values(this.state.entries)
          .filter(
            (entry) =>
              entry.challenge === def.key &&
              this.isVisible(def, phase, entry) &&
              (entry.by === this.me || !this.isAnonymous(def, phase)),
          )
          .map((entry) => this.entry(def, phase, entry, false));
      })
      .sort((a, b) => b.at - a.at);
  }

  private outcome(def: ChallengeDef): string | null {
    const some = slotsOf(this.content, def).some((slot) => entryIn(this.state, slot.id));
    return def.outcome?.[some ? 'some' : 'none'] ?? null;
  }

  private card(def: ChallengeDef): Card | null {
    const hand = this.state.hands[def.key]?.[this.me];
    if (!def.deal || !hand) return null;
    switch (def.deal.type) {
      case 'hand': {
        const done = this.state.ticks[def.key]?.[this.me] ?? [];
        return {
          title: def.deal.title,
          note: hand.note,
          noteTitle: def.deal.noteTitle,
          items: hand.items?.map((text, i) => ({ text, done: done.includes(i) })),
          itemsTitle: def.deal.itemsTitle,
        };
      }
      case 'ring':
        return { title: def.deal.title, note: def.deal.note, target: hand.target };
      case 'one':
        return { title: def.deal.title, note: hand.chosen ? def.deal.yes : def.deal.no };
      case 'card':
        return { title: def.deal.title, note: hand.note };
      case 'parts': {
        const part = def.deal.parts.find((one) => one.key === hand.part);
        if (!part) return null;
        const isTheOne = this.state.facts[def.key]?.['part'] === part.key;
        return {
          title: def.deal.title,
          name: part.name,
          pages: isTheOne ? [...part.pages, ...(part.extra ?? [])] : part.pages,
        };
      }
    }
  }

  private slots(def: ChallengeDef, phase: Phase): SlotView[] {
    const plays = audienceOf(this.content, def).includes(this.me);
    return slotsOf(this.content, def).map((slot) => {
      const entry = entryIn(this.state, slot.id);
      const shown =
        entry &&
        this.isVisible(def, phase, entry) &&
        (entry.by === this.me || !this.isAnonymous(def, phase));
      return {
        id: slot.id,
        key: slot.key,
        label: slot.label,
        media: slot.media,
        seconds: slot.seconds ?? null,
        owner: slot.owner,
        mine: slot.owner ? slot.owner === this.me : plays,
        delivered: entry !== undefined,
        entry: shown ? this.entry(def, phase, entry, false) : null,
        unlocks: this.isLocked(def) ? (def.unlocks ?? null) : null,
      };
    });
  }

  private papers(def: ChallengeDef): PaperView[] {
    const slots = slotsOf(this.content, def);
    return (def.papers ?? []).map((paper) => {
      const slot = slots.find((one) => one.key === paper.needs);
      const open = slot !== undefined && entryIn(this.state, slot.id) !== undefined;
      return {
        id: paper.key,
        title: paper.title,
        needs: slot?.label ?? '',
        slot: paper.needs,
        body: open ? this.bodyOf(def, paper.body) : null,
      };
    });
  }

  private bodyOf(
    def: ChallengeDef,
    body: Block[] | { pick: string; bodies: Record<string, Block[]> },
  ): Block[] {
    if (Array.isArray(body)) return body;
    return body.bodies[this.state.facts[def.key]?.[body.pick] ?? ''] ?? body.bodies['else'] ?? [];
  }

  private pointing(def: ChallengeDef): PointingView | null {
    if (!def.pointing) return null;
    const { button, limit } = def.pointing;
    const log = this.state.points.filter((point) => point.challenge === def.key);
    const left = audienceOf(this.content, def)
      .filter((who) => who !== this.me)
      .map((who) => [
        who,
        limit - log.filter((point) => point.by === this.me && point.who === who).length,
      ]);
    return {
      button,
      left: Object.fromEntries(left) as Record<string, number>,
      log: log.map(({ by, who, at }) => ({ by, who, at })),
    };
  }

  private board(def: ChallengeDef) {
    if (!def.pointing) return null;
    const log = this.state.points.filter((point) => point.challenge === def.key);
    return audienceOf(this.content, def)
      .map((player) => ({
        player,
        points:
          (this.state.ticks[def.key]?.[player]?.length ?? 0) +
          log.filter((point) => point.by === player).length -
          log.filter((point) => point.who === player).length,
      }))
      .sort((a, b) => b.points - a.points);
  }

  private ballot(def: ChallengeDef, phase: Phase): Ballot | null {
    const { vote } = def;
    if (!vote || (phase !== 'voting' && phase !== 'done')) return null;
    const votes = this.state.votes[def.key] ?? {};
    const mine = votes[this.me] ?? null;
    const options = this.options(def, vote, phase);
    return {
      on: vote.on,
      ask: vote.ask,
      blind: vote.on === 'authors' && vote.blind === true,
      options,
      questions:
        vote.on === 'form'
          ? vote.questions.map((question) => ({
              key: question.key,
              ask: question.ask,
              options: optionsOf(def, question).map((option) => ({
                ...option,
                player: question.options === 'parts' ? this.playerOf(def, option.key) : null,
              })),
            }))
          : [],
      mine: vote.on === 'authors' ? (this.optionOf(def, mine) ?? null) : mine,
      voted: playersOf(this.content).filter((player) => votes[player] !== undefined),
      result: phase === 'done' ? this.result(def, vote, votes) : null,
    };
  }

  private options(def: ChallengeDef, vote: VoteDef, phase: Phase): Option[] {
    if (vote.on === 'form') return [];
    const players = audienceOf(this.content, def);
    if (vote.on === 'players') {
      return players.map((player) => ({
        id: player,
        player,
        own: player === this.me,
        entries: [],
      }));
    }
    const anonymous = this.isAnonymous(def, phase);
    return players
      .map((player) => ({ player, entries: this.entriesOf(def, player) }))
      .filter(({ entries }) => entries.length > 0)
      .map(({ player, entries }) => ({
        id: entries[0].id,
        player: anonymous && player !== this.me ? null : player,
        own: player === this.me,
        entries: entries.map((entry) => this.entry(def, phase, entry, anonymous)),
      }))
      .sort((a, b) => (a.id < b.id ? -1 : 1));
  }

  private result(def: ChallengeDef, vote: VoteDef, votes: Record<string, Choice>): Result {
    if (vote.on === 'form') return this.answers(def, vote, votes);
    const tally: Record<string, number> = {};
    for (const choice of Object.values(votes))
      if (typeof choice === 'string') tally[choice] = (tally[choice] ?? 0) + 1;
    const most = Math.max(0, ...Object.values(tally));
    const winners = Object.keys(tally).filter((player) => tally[player] === most);
    if (vote.on === 'authors') return { winners, tally };
    const hands = this.state.hands[def.key] ?? {};
    const answer = Object.keys(hands).find((player) => hands[player].chosen);
    const caught = answer !== undefined && (tally[answer] ?? 0) >= 2;
    return {
      winners: caught || !answer ? winners.filter((player) => player !== answer) : [answer],
      tally,
      answer,
      caught,
      text: caught ? vote.caught : vote.free,
    };
  }

  private answers(
    def: ChallengeDef,
    vote: Extract<VoteDef, { on: 'form' }>,
    votes: Record<string, Choice>,
  ): Result {
    const facts = this.state.facts[def.key] ?? {};
    const right = Object.fromEntries(
      vote.questions.map((question) => [
        question.key,
        question.map?.[facts[question.fact]] ?? facts[question.fact],
      ]),
    );
    const hands = this.state.hands[def.key] ?? {};
    const answer = Object.keys(hands).find((player) => hands[player].part === facts['part']);
    // Whoever did it knows every answer, so theirs do not count.
    const guessers = playersOf(this.content).filter((player) => player !== answer);
    const given = (player: string) => {
      const choice = votes[player];
      return typeof choice === 'object' ? choice : {};
    };
    const points = Object.fromEntries(
      guessers.map((player) => [
        player,
        Object.keys(right).filter((key) => given(player)[key] === right[key]).length,
      ]),
    );
    const who = vote.questions.find((question) => question.options === 'parts')?.key ?? '';
    const caught = guessers.filter((player) => given(player)[who] === right[who]).length >= 2;
    const most = Math.max(0, ...Object.values(points));
    const deal = def.deal?.type === 'parts' ? def.deal : null;
    const parts = Object.entries(hands).map(([player, hand]) => [
      player,
      deal?.parts.find((part) => part.key === hand.part)?.name ?? '',
    ]);
    return {
      winners:
        answer && !caught
          ? [answer]
          : guessers.filter((player) => most > 0 && points[player] === most),
      tally: {},
      answer,
      caught,
      text: caught ? vote.caught : vote.free,
      right,
      points,
      story: Object.entries(vote.story).flatMap(([fact, tales]) => tales[facts[fact]] ?? []),
      parts: Object.fromEntries(parts) as Record<string, string>,
    };
  }

  private entriesOf(def: ChallengeDef, player: string): Entry[] {
    return slotsOf(this.content, def)
      .filter((slot) => slot.owner === player)
      .map((slot) => entryIn(this.state, slot.id))
      .filter((entry) => entry !== undefined);
  }

  private optionOf(def: ChallengeDef, author: Choice | null) {
    return typeof author === 'string' ? this.entriesOf(def, author).at(0)?.id : undefined;
  }

  private playerOf(def: ChallengeDef, part: string) {
    const hands = this.state.hands[def.key] ?? {};
    return Object.keys(hands).find((player) => hands[player].part === part) ?? null;
  }

  private isLocked(def: ChallengeDef) {
    return def.unlocks !== undefined && this.now < Date.parse(def.unlocks);
  }

  /** The files of a vote stay closed until it starts, so nobody copies nor decides beforehand. */
  private isVisible(def: ChallengeDef, phase: Phase, entry: Entry) {
    if (this.isLocked(def)) return false;
    return def.vote?.on !== 'authors' || phase !== 'open' || entry.by === this.me;
  }

  private isAnonymous(def: ChallengeDef, phase: Phase) {
    return def.vote?.on === 'authors' && def.vote.blind === true && phase !== 'done';
  }

  private entry(def: ChallengeDef, phase: Phase, entry: Entry, anonymous: boolean): EntryView {
    const mine = entry.by === this.me;
    const isShown = phase === 'voting' || phase === 'done';
    const scores = Object.values(this.state.scores[entry.id] ?? {});
    return {
      id: entry.id,
      challenge: entry.challenge,
      by: anonymous && !mine ? null : entry.by,
      mine,
      media: entry.media,
      seconds: entry.seconds ?? null,
      people: anonymous && !mine ? [] : entry.people,
      at: anonymous && !mine ? 0 : entry.at,
      caption: isShown ? (this.state.hands[def.key]?.[entry.by]?.caption ?? null) : null,
      remark: entry.remark ?? null,
      canRemove: mine || entry.people.includes(this.me),
      score: def.scores
        ? {
            mine: this.state.scores[entry.id]?.[this.me] ?? null,
            average: scores.length ? scores.reduce((sum, one) => sum + one, 0) / scores.length : 0,
            count: scores.length,
          }
        : null,
    };
  }
}

const howOf = (how: How): HowView => ({
  roles: Object.entries(how.roles ?? {}).map(([player, text]) => ({ player, text })),
  steps: how.steps.map((step) =>
    typeof step === 'string'
      ? { text: step, do: null, button: null }
      : { text: step.text, do: step.do, button: step.button ?? null },
  ),
  ends: how.ends,
  wins: how.wins ?? null,
});

function counterOf(content: Content, state: State, me: string, now: number): CounterView | null {
  const def = content.counter;
  if (!def) return null;
  const day = livedDay(content.zone, now);
  const today = state.taps.filter((tap) => livedDay(content.zone, tap.at) === day).length;
  const by: Record<string, number> = {};
  for (const tap of state.taps) by[tap.by] = (by[tap.by] ?? 0) + 1;
  return {
    title: def.title,
    button: def.button,
    about: def.about,
    subject: def.subject,
    total: state.taps.length,
    today,
    limit: def.limit,
    canTap: me !== def.subject,
    line:
      today >= def.limit
        ? def.full
        : today > 0
          ? def.lines[(state.taps.length - 1) % def.lines.length]
          : '',
    by,
  };
}
