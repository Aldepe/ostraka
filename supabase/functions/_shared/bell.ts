/** The bell of a server: a pair of keys that tells what it says from what anybody else could say. */

export type Bytes = Uint8Array<ArrayBuffer>;

const CURVE = { name: 'ECDSA', namedCurve: 'P-256' };
const SIGNING = { name: 'ECDSA', hash: 'SHA-256' };

export const bytesOf = (text: string): Bytes => new TextEncoder().encode(text);

export function join(...parts: ArrayLike<number>[]): Bytes {
  const all = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let at = 0;
  for (const part of parts) {
    all.set(part, at);
    at += part.length;
  }
  return all;
}

/** Bytes as text that can go in an address or in a header, and back. */
export const pack = (bytes: ArrayLike<number>) =>
  btoa(Array.from(bytes, (byte) => String.fromCharCode(byte)).join(''))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replaceAll('=', '');
export const unpack = (text: string): Bytes =>
  Uint8Array.from(atob(text.replaceAll('-', '+').replaceAll('_', '/')), (char) =>
    char.charCodeAt(0),
  );

export async function makeBell(): Promise<JsonWebKey> {
  const { privateKey } = await crypto.subtle.generateKey(CURVE, true, ['sign']);
  const { kty, crv, x, y, d } = await crypto.subtle.exportKey('jwk', privateKey);
  return { kty, crv, x, y, d };
}

/** The part that anybody can know. */
export const publicPart = ({ x = '', y = '' }: JsonWebKey) => pack(join([4], unpack(x), unpack(y)));

export async function sign(text: string, bell: JsonWebKey): Promise<string> {
  const key = await crypto.subtle.importKey('jwk', bell, CURVE, false, ['sign']);
  return pack(new Uint8Array(await crypto.subtle.sign(SIGNING, key, bytesOf(text))));
}

export async function isSigned(
  text: string,
  signature: string,
  { kty, crv, x, y }: JsonWebKey,
): Promise<boolean> {
  const key = await crypto.subtle.importKey('jwk', { kty, crv, x, y }, CURVE, false, ['verify']);
  return crypto.subtle.verify(SIGNING, key, unpack(signature), bytesOf(text));
}
