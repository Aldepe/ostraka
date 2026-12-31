import { MOST_TAPS, type Action } from './game/act.ts';
import type { Phone } from './game/phone.ts';

/** What a phone can ask for. Everything that arrives is read here first, and nothing else gets through. */
export type Request =
  | { do: 'view' }
  | { do: 'act'; action: Action }
  | { do: 'media'; entries: { id: string; size: 'thumb' | 'full' }[] }
  | { do: 'upload'; id: string; ext: string }
  | { do: 'code' }
  | { do: 'leave' }
  | { do: 'export' }
  | { do: 'invite'; player: string }
  | { do: 'bell'; phone: Phone }
  | { do: 'quiet'; address: string }
  | { do: 'slip'; slip: Slip }
  | { do: 'clock'; day: number; time: string }
  | { do: 'restart' }
  /** The rehearsal ends and the trip waits for its day. */
  | { do: 'begin' };

/** Something that has broken in a phone, with which version of the app and in which phone. */
export interface Slip {
  what: string;
  build: string;
  phone: string;
}

type Fields = Record<string, unknown>;

const ID = /^[\w-]{8,64}$/;
const NAME = /^[\w-]{1,40}$/;
const LONGEST_TITLE = 200;
const SLOT = /^[\w-]{1,40}(\/[\w-]{1,40}){1,2}$/;
const TIME = /^([01]\d|2\d):[0-5]\d$/;
/** The push services of the browsers. The server writes to these addresses, so it does not take any other. */
const PUSH =
  /^https:\/\/([\w-]+\.)*(push\.apple\.com|fcm\.googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com)\/\S{1,1000}$/;

const isFields = (value: unknown): value is Fields =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const matches = (value: unknown, shape: RegExp): value is string =>
  typeof value === 'string' && shape.test(value);
const isText = (value: unknown, longest: number): value is string =>
  typeof value === 'string' && value.length <= longest;
const isWhole = (value: unknown, from: number, to: number): value is number =>
  Number.isInteger(value) && Number(value) >= from && Number(value) <= to;

/** Null when it is not something that this app would send. */
export function readRequest(body: unknown): Request | null {
  if (!isFields(body)) return null;
  switch (body['do']) {
    case 'view':
    case 'code':
    case 'leave':
    case 'export':
    case 'restart':
    case 'begin':
      return { do: body['do'] };
    case 'media': {
      const { entries } = body;
      if (!Array.isArray(entries) || entries.length > 200) return null;
      const read = entries.map((one: unknown) =>
        isFields(one) &&
        matches(one['id'], ID) &&
        (one['size'] === 'thumb' || one['size'] === 'full')
          ? { id: one['id'], size: one['size'] }
          : null,
      );
      return read.every((one) => one !== null) ? { do: 'media', entries: read } : null;
    }
    case 'upload':
      return matches(body['id'], ID) && matches(body['ext'], /^(jpg|mp4|mov)$/)
        ? { do: 'upload', id: body['id'], ext: body['ext'] }
        : null;
    case 'invite':
      return matches(body['player'], NAME) ? { do: 'invite', player: body['player'] } : null;
    case 'bell': {
      const phone = readPhone(body['phone']);
      return phone ? { do: 'bell', phone } : null;
    }
    case 'quiet':
      return matches(body['address'], PUSH) ? { do: 'quiet', address: body['address'] } : null;
    case 'slip': {
      const { slip } = body;
      if (!isFields(slip)) return null;
      const { what, build, phone } = slip;
      if (!isText(what, 2000) || !what || !isText(build, 40) || !isText(phone, 300)) return null;
      return { do: 'slip', slip: { what, build, phone } };
    }
    case 'clock':
      return isWhole(body['day'], 1, 60) && matches(body['time'], TIME)
        ? { do: 'clock', day: body['day'], time: body['time'] }
        : null;
    default: {
      const action = readAction(body);
      return action ? { do: 'act', action } : null;
    }
  }
}

/** A point of the curve and sixteen bytes, as the browsers write them. */
function readPhone(value: unknown): Phone | null {
  if (!isFields(value) || !matches(value['address'], PUSH) || !isFields(value['keys'])) return null;
  const { p256dh, auth } = value['keys'];
  if (!matches(p256dh, /^B[\w-]{86}$/) || !matches(auth, /^[\w-]{22}$/)) return null;
  return { address: value['address'], keys: { p256dh, auth } };
}

function readAction(body: Fields): Action | null {
  const { challenge, on } = body;
  switch (body['do']) {
    case 'tap':
      return isWhole(body['times'] ?? 1, 1, MOST_TAPS)
        ? { do: 'tap', times: Number(body['times'] ?? 1) }
        : null;
    case 'tick':
      return matches(challenge, NAME) && isWhole(body['item'], 0, 20) && typeof on === 'boolean'
        ? { do: 'tick', challenge, item: body['item'], on }
        : null;
    case 'point':
      return matches(challenge, NAME) && matches(body['who'], NAME)
        ? { do: 'point', challenge, who: body['who'] }
        : null;
    case 'deliver': {
      const { slot, entry } = body;
      if (!matches(slot, SLOT) || !isFields(entry)) return null;
      const { id, media, ext, seconds, title } = entry;
      if (!matches(id, ID) || !matches(ext, /^(jpg|mp4|mov)$/)) return null;
      if (media !== 'photo' && media !== 'video') return null;
      if (seconds !== undefined && !isWhole(seconds, 0, 600)) return null;
      if (title !== undefined && (typeof title !== 'string' || title.length > LONGEST_TITLE))
        return null;
      return {
        do: 'deliver',
        slot,
        entry: { id, media, ext, ...(seconds ? { seconds } : {}), ...(title ? { title } : {}) },
      };
    }
    case 'remove':
      return matches(body['entry'], ID) ? { do: 'remove', entry: body['entry'] } : null;
    case 'vote': {
      const { choice } = body;
      if (!matches(challenge, NAME)) return null;
      if (matches(choice, ID) || matches(choice, NAME)) return { do: 'vote', challenge, choice };
      if (!isFields(choice)) return null;
      const answers = Object.entries(choice);
      if (answers.length > 10) return null;
      const read: Record<string, string> = {};
      for (const [question, answer] of answers) {
        if (!matches(question, NAME) || !matches(answer, NAME)) return null;
        read[question] = answer;
      }
      return { do: 'vote', challenge, choice: read };
    }
    case 'score':
      return matches(body['entry'], ID) && isWhole(body['value'], 1, 10)
        ? { do: 'score', entry: body['entry'], value: body['value'] }
        : null;
    case 'move':
      return matches(challenge, NAME) && isWhole(body['stage'], 1, 60)
        ? { do: 'move', challenge, stage: body['stage'] }
        : null;
    case 'skip':
      return matches(challenge, NAME) && typeof on === 'boolean'
        ? { do: 'skip', challenge, on }
        : null;
    case 'close':
      return matches(challenge, NAME) ? { do: 'close', challenge } : null;
    default:
      return null;
  }
}
