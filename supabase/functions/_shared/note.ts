import { bytesOf, isSigned, pack, sign, unpack } from './bell.ts';
import type { Memo } from './game/calendar.ts';

/**
 * A day to remember, written in an address. It is signed: the server only turns into a calendar what it has
 * written itself, and it does not have to keep it anywhere.
 */
export async function noteFor({ title, date }: Memo, bell: JsonWebKey): Promise<string> {
  const said = pack(bytesOf(JSON.stringify({ title, date })));
  return `${said}.${await sign(said, bell)}`;
}

/** Null when it is not something that this server has written. */
export async function readNote(note: string, bell: JsonWebKey): Promise<Memo | null> {
  const [, said, signature] = /^([\w-]+)\.([\w-]+)$/.exec(note) ?? [];
  if (!said || !signature || !(await isSigned(said, signature, bell))) return null;
  return JSON.parse(new TextDecoder().decode(unpack(said))) as Memo;
}
