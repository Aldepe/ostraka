import type { News } from './game/news.ts';

/** What a phone shows. This is what the service worker of the app knows how to read. */
export interface Notice {
  title: string;
  body: string;
  icon: string;
  data: { onActionClick: { default: { operation: 'focusLastFocusedOrOpen'; url: string } } };
}

const notice = (title: string, body: string, url: string): Notice => ({
  title,
  body,
  icon: 'icons/192.png',
  data: { onActionClick: { default: { operation: 'focusLastFocusedOrOpen', url } } },
});

const list = new Intl.ListFormat('es', { type: 'conjunction' });
const say = (titles: string[]) => list.format(titles.map((one) => one.toLocaleLowerCase('es')));

/** It is read on a locked screen: what there is to do and where, and not a word more. */
export function noticeOf({ votes, isStory, games, letters, day }: News): Notice {
  const url = `#/dia/${day}`;
  if (votes.length === 0 && games.length === 0) {
    return notice('ya se puede abrir', say(letters), url);
  }
  if (votes.length === 0) return notice('ya se puede jugar', say(games), url);
  const next = games.length > 0 ? `. después, ${say(games)}` : '';
  return notice(isStory ? 'toca resolver' : 'toca votar', `${say(votes)}${next}`, url);
}

/** For whoever looks after the game: something does not work in the phone of another one. */
export const slipOf = (name: string, what: string) =>
  notice('algo se ha roto', `en el móvil de ${name}. ${what.split('\n')[0].slice(0, 90)}`, '#/');

/** The first one of each phone, so that somebody sees how they come. */
export const HELLO = notice('avisos puestos', 'así te llegarán', '#/');
