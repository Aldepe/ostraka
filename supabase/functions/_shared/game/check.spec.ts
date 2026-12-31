import { check } from './check.ts';
import type { ChallengeDef, Content } from './content.ts';
import { sample } from './sample.ts';

const withOne = (change: Partial<ChallengeDef>, key: string): Content => ({
  ...sample,
  stages: sample.stages.map((stage) => ({
    ...stage,
    challenges: stage.challenges.map((def) => (def.key === key ? { ...def, ...change } : def)),
  })),
});

describe('the content', () => {
  it('of the sample is right', () => {
    expect(check(sample)).toEqual([]);
  });
  it('has to say what has to be done, unless there is a picture to copy', () => {
    expect(check(withOne({ how: undefined }, 'words'))).toEqual([
      'words: it does not say what has to be done',
    ]);
    expect(check(withOne({ how: undefined }, 'statues1'))).toEqual([]);
  });
  it('has to say it in a few words', () => {
    expect(check(withOne({ how: 'x'.repeat(111) }, 'words'))).toEqual([
      'words: nobody is going to read 111 letters, and 110 are enough',
    ]);
  });
  it('always asks for a file', () => {
    expect(check(withOne({ slots: [] }, 'words'))).toEqual([
      'words: it asks for no photo and no video',
    ]);
  });
  it('needs enough cards for everybody', () => {
    const deal = { type: 'hand' as const, title: 'X', items: { from: ['a', 'b', 'c'], take: 1 } };
    expect(check(withOne({ deal }, 'words'))).toEqual([
      'words: there are not enough items for everybody',
    ]);
  });
  it('does not accept a paper that nobody can open', () => {
    expect(
      check(withOne({ papers: [{ key: 'p', title: 'P', needs: 'nothing', body: [] }] }, 'parcel')),
    ).toContain('parcel: the paper p waits for a slot that does not exist');
  });
  it('has no button that goes nowhere', () => {
    const menu = [{ ...sample.menu[0], to: 'songs' }];
    expect(check({ ...sample, menu })).toEqual(['menu: the button CLEO AND DAN goes nowhere']);
  });
  it('opens the picture of the trip with a challenge that exists', () => {
    expect(check({ ...sample, collage: { after: 'nothing', line: '' } })).toEqual([
      'collage: the challenge that opens it does not exist',
    ]);
  });
});
