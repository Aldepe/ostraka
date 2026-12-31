import type { ChallengeDef, Content } from './game/content.ts';

const IV = 12;

const toBase64 = (bytes: Uint8Array) =>
  btoa(Array.from(bytes, (byte) => String.fromCharCode(byte)).join(''));
const fromBase64 = (text: string) => Uint8Array.from(atob(text), (char) => char.charCodeAt(0));

const keyFrom = (key: string) =>
  crypto.subtle.importKey('raw', fromBase64(key), 'AES-GCM', false, ['encrypt', 'decrypt']);

/** Encrypts part of a challenge, so that whoever keeps the files does not read it by accident. */
export async function seal(secret: Partial<ChallengeDef>, key: string): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(IV));
  const data = new TextEncoder().encode(JSON.stringify(secret));
  const closed = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await keyFrom(key), data);
  return toBase64(new Uint8Array([...iv, ...new Uint8Array(closed)]));
}

async function open(sealed: string, key: CryptoKey): Promise<Partial<ChallengeDef>> {
  const bytes = fromBase64(sealed);
  const data = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: bytes.slice(0, IV) },
    key,
    bytes.slice(IV),
  );
  return JSON.parse(new TextDecoder().decode(data)) as Partial<ChallengeDef>;
}

/** The content with everything in its place. Only the server has the key. */
export async function unseal(content: Content, key: string): Promise<Content> {
  const opener = await keyFrom(key);
  const whole = async (def: ChallengeDef): Promise<ChallengeDef> => {
    const { sealed, ...rest } = def;
    return sealed ? { ...rest, ...(await open(sealed, opener)) } : def;
  };
  return {
    ...content,
    stages: await Promise.all(
      content.stages.map(async (stage) => ({
        ...stage,
        challenges: await Promise.all(stage.challenges.map(whole)),
      })),
    ),
    standing: await Promise.all(content.standing.map(whole)),
  };
}
