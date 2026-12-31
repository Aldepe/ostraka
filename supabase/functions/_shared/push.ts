/**
 * Messages for phones that are not looking, with what the browsers already have: nobody in the middle can read
 * them, and the push services know who sends them. It follows RFC 8291 and RFC 8292.
 */
import type { Phone } from './game/phone.ts';

type Bytes = Uint8Array<ArrayBuffer>;
type Post = (address: string, init: RequestInit) => Promise<{ status: number }>;

const CURVE = { name: 'ECDH', namedCurve: 'P-256' };
const SIGNING = { name: 'ECDSA', namedCurve: 'P-256' };
/** What is not delivered by then is not news any more. */
const LASTS = 3 * 3600;
/** Apple does not take passes of more than a day. */
const PASS_LASTS = 12 * 3600;
const RECORD = 4096;

const bytesOf = (text: string): Bytes => new TextEncoder().encode(text);

function join(...parts: ArrayLike<number>[]): Bytes {
  const all = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let at = 0;
  for (const part of parts) {
    all.set(part, at);
    at += part.length;
  }
  return all;
}

const pack = (bytes: ArrayLike<number>) =>
  btoa(Array.from(bytes, (byte) => String.fromCharCode(byte)).join(''))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replaceAll('=', '');
const unpack = (text: string): Bytes =>
  Uint8Array.from(atob(text.replaceAll('-', '+').replaceAll('_', '/')), (char) =>
    char.charCodeAt(0),
  );

/** The bell of a server: a pair of keys that tells its messages from the ones of anybody else. */
export async function makeBell(): Promise<JsonWebKey> {
  const { privateKey } = await crypto.subtle.generateKey(SIGNING, true, ['sign']);
  const { kty, crv, x, y, d } = await crypto.subtle.exportKey('jwk', privateKey);
  return { kty, crv, x, y, d };
}

/** The part that the phones have to know. */
export const publicPart = ({ x = '', y = '' }: JsonWebKey) => pack(join([4], unpack(x), unpack(y)));

async function derive(secret: BufferSource, salt: Bytes, info: Bytes, length: number) {
  const key = await crypto.subtle.importKey('raw', secret, 'HKDF', false, ['deriveBits']);
  const how = { name: 'HKDF', hash: 'SHA-256', salt, info };
  return new Uint8Array(await crypto.subtle.deriveBits(how, key, length * 8));
}

/** Encrypts a text for one phone. The keys of each message are its own. */
export async function wrap(
  text: string,
  { p256dh, auth }: Phone['keys'],
  own?: CryptoKeyPair,
  salt: Bytes = crypto.getRandomValues(new Uint8Array(16)),
): Promise<Bytes> {
  own ??= await crypto.subtle.generateKey(CURVE, true, ['deriveBits']);
  const theirs = unpack(p256dh);
  const mine = new Uint8Array(await crypto.subtle.exportKey('raw', own.publicKey));
  const point = await crypto.subtle.importKey('raw', theirs, CURVE, false, []);
  const shared = await crypto.subtle.deriveBits(
    { name: 'ECDH', public: point },
    own.privateKey,
    256,
  );

  const both = join(bytesOf('WebPush: info\0'), theirs, mine);
  const secret = await derive(shared, unpack(auth), both, 32);
  const key = await derive(secret, salt, bytesOf('Content-Encoding: aes128gcm\0'), 16);
  const iv = await derive(secret, salt, bytesOf('Content-Encoding: nonce\0'), 12);
  const closed = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    await crypto.subtle.importKey('raw', key, 'AES-GCM', false, ['encrypt']),
    // The two says that this is the last piece, and there is only one.
    join(bytesOf(text), [2]),
  );
  const size = [0, 0, RECORD >> 8, RECORD & 255];
  return join(salt, size, [mine.length], mine, new Uint8Array(closed));
}

/** What says to a push service who is calling. The contact is an address where to ask. */
export async function passFor(
  address: string,
  bell: JsonWebKey,
  contact: string,
  now = Date.now(),
): Promise<string> {
  const part = (value: object) => pack(bytesOf(JSON.stringify(value)));
  const said = [
    part({ typ: 'JWT', alg: 'ES256' }),
    part({
      aud: new URL(address).origin,
      exp: Math.floor(now / 1000) + PASS_LASTS,
      sub: contact,
    }),
  ].join('.');
  const key = await crypto.subtle.importKey('jwk', bell, SIGNING, false, ['sign']);
  const how = { name: 'ECDSA', hash: 'SHA-256' };
  const signature = new Uint8Array(await crypto.subtle.sign(how, key, bytesOf(said)));
  return `vapid t=${said}.${pack(signature)}, k=${publicPart(bell)}`;
}

/** Sends a text to a phone. The answer is what its push service said: 404 and 410 are a phone that has gone. */
export async function ring(
  { address, keys }: Phone,
  text: string,
  bell: JsonWebKey,
  contact: string,
  post: Post = fetch,
): Promise<number> {
  const { status } = await post(address, {
    method: 'POST',
    headers: {
      Authorization: await passFor(address, bell, contact),
      'Content-Encoding': 'aes128gcm',
      'Content-Type': 'application/octet-stream',
      TTL: String(LASTS),
      Urgency: 'high',
    },
    body: await wrap(text, keys),
  });
  return status;
}
