import { makeBell, publicPart } from './bell.ts';
import { passFor, ring, wrap } from './push.ts';

const from = (text: string) => Buffer.from(text, 'base64url');
const APPLE = 'https://web.push.apple.com/QABC';

describe('a message for a phone', () => {
  it('is wrapped exactly as in the example of the standard', async () => {
    // RFC 8291, section 5.
    const point = from(
      'BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8',
    );
    const [x, y] = [point.subarray(1, 33), point.subarray(33)].map((part) =>
      part.toString('base64url'),
    );
    const curve = { name: 'ECDH', namedCurve: 'P-256' };
    const key = { kty: 'EC', crv: 'P-256', x, y };
    const own = {
      publicKey: await crypto.subtle.importKey('jwk', key, curve, true, []),
      privateKey: await crypto.subtle.importKey(
        'jwk',
        { ...key, d: 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw' },
        curve,
        false,
        ['deriveBits'],
      ),
    };
    const body = await wrap(
      'When I grow up, I want to be a watermelon',
      {
        p256dh:
          'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4',
        auth: 'BTBZMqHH6r4Tts7J_aSIgg',
      },
      own,
      from('DGv6ra1nlYgDCS1FRnbzlw'),
    );
    expect(Buffer.from(body).toString('base64url')).toBe(
      'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN',
    );
  });

  it('carries a pass that the push service can check', async () => {
    const bell = await makeBell();
    const now = Date.UTC(2027, 2, 1);
    const pass = await passFor(APPLE, bell, 'https://server.example', now);
    const [, head, claims, signature, key] =
      /^vapid t=([\w-]+)\.([\w-]+)\.([\w-]+), k=([\w-]+)$/.exec(pass) ?? [];
    expect(JSON.parse(from(head).toString())).toEqual({ typ: 'JWT', alg: 'ES256' });
    const { aud, exp, sub } = JSON.parse(from(claims).toString()) as Record<string, unknown>;
    expect({ aud, sub }).toEqual({
      aud: 'https://web.push.apple.com',
      sub: 'https://server.example',
    });
    // Apple refuses the ones that last more than a day.
    expect(Number(exp) - now / 1000).toBeLessThan(86_400);
    expect(key).toBe(publicPart(bell));
    expect(from(key)).toHaveLength(65);
    const point = await crypto.subtle.importKey(
      'raw',
      from(key),
      { name: 'ECDSA', namedCurve: 'P-256' },
      false,
      ['verify'],
    );
    expect(
      await crypto.subtle.verify(
        { name: 'ECDSA', hash: 'SHA-256' },
        point,
        from(signature),
        Buffer.from(`${head}.${claims}`),
      ),
    ).toBe(true);
  });

  it('is sent with everything that Apple asks for', async () => {
    const sent: { address: string; init: RequestInit }[] = [];
    const post = (address: string, init: RequestInit) => {
      sent.push({ address, init });
      return Promise.resolve({ status: 201 });
    };
    const phone = {
      address: APPLE,
      keys: {
        p256dh:
          'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4',
        auth: 'BTBZMqHH6r4Tts7J_aSIgg',
      },
    };
    const status = await ring(phone, '{}', await makeBell(), 'https://server.example', post);
    expect(status).toBe(201);
    expect(sent[0].address).toBe(APPLE);
    expect(sent[0].init).toMatchObject({
      method: 'POST',
      headers: {
        'Content-Encoding': 'aes128gcm',
        TTL: expect.stringMatching(/^\d+$/) as string,
        Urgency: 'high',
      },
    });
  });
});
