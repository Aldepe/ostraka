import type { Content } from './content.ts';
import { audienceOf, owedBy, phaseOf, playersOf, schedule, type Run } from './plan.ts';
import type { State } from './state.ts';

/** A game that opened longer ago than this is not news any more. */
const FRESH = 3 * 3_600_000;

/** What is worth telling to somebody who is not looking at the app, all of it at once. */
export interface News {
  player: string;
  /** Each thing has a name for ever, so that nobody hears it twice. */
  ids: string[];
  /** What has to be voted and what can be played, by their titles. */
  votes: string[];
  games: string[];
  /** The first of those votes is the end of a story, and that is solved. */
  isStory: boolean;
  /** The day to go to. */
  day: number;
}

/**
 * What each one could be told at this moment. It only says what they would also see in the app. A vote that
 * opens while everybody sleeps waits, and it is told with the next game.
 */
export function newsOf(content: Content, state: State, now: number): News[] {
  // The pictures of every day are not news.
  const runs = schedule(content, state).filter(({ stage, def }) => stage > 0 && !def.series);
  return playersOf(content).flatMap((player) => {
    const games = runs.filter(
      (run) =>
        now >= run.opens &&
        now < run.opens + FRESH &&
        audienceOf(content, run.def).includes(player) &&
        phaseOf(content, state, run, now) === 'open',
    );
    const votes = owedBy(content, state, runs, player, now).filter(
      (run) => games.length > 0 || now < run.closes,
    );
    const [first] = [...votes, ...games];
    if (!first) return [];
    return [
      {
        player,
        ids: [...votes.map(nameIt('vote')), ...games.map(nameIt('play'))],
        votes: votes.map(titleOf),
        isStory: votes.at(0)?.def.vote?.on === 'form',
        games: games.map(titleOf),
        day: first.stage,
      },
    ];
  });
}

/** With its day, because a game that is moved to another one opens again. */
const nameIt = (what: string) => (run: Run) => `${what}/${run.def.key}/${run.stage}`;
const titleOf = (run: Run) => run.def.title.join(' ');
