import { makeBell } from './bell.ts';
import { noteFor, readNote } from './note.ts';

const MEMO = { title: 'EL PIÑÓN', date: '2028-03-01' };

describe('a note that travels in an address', () => {
  it('is read by the server that wrote it', async () => {
    const bell = await makeBell();
    const note = await noteFor(MEMO, bell);
    // It goes in an address, so it only has letters that do not change there.
    expect(note).toMatch(/^[\w-]+\.[\w-]+$/);
    expect(await readNote(note, bell)).toEqual(MEMO);
  });

  it('is not read when somebody else has written it, or has changed it', async () => {
    const bell = await makeBell();
    const [said, signature] = (await noteFor(MEMO, bell)).split('.');
    const other = Buffer.from(JSON.stringify({ ...MEMO, title: 'WIN A PRIZE' })).toString(
      'base64url',
    );
    expect(await readNote(`${other}.${signature}`, bell)).toBeNull();
    expect(await readNote(await noteFor(MEMO, await makeBell()), bell)).toBeNull();
    for (const odd of [
      '',
      '.',
      said,
      `${said}.`,
      `${said}.AAAA`,
      'á.é',
      `${said}.${signature}.x`,
    ]) {
      expect(await readNote(odd, bell)).toBeNull();
    }
  });
});
