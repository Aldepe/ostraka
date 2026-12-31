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
  it('has to explain every challenge', () => {
    expect(check(withOne({ how: { steps: [], ends: '' } }, 'letter'))).toEqual([
      'letter: it does not explain how it is played and when it ends',
      'letter: no step says when to do letter',
    ]);
  });
  it('always asks for a file', () => {
    expect(check(withOne({ slots: [] }, 'words'))).toEqual([
      'words: it asks for no photo and no video',
      'words: a step asks for tell and there is nothing to do it with',
    ]);
  });
  it('says in its steps when to do everything that can be done', () => {
    const steps = [{ text: 'Look.', do: 'read' }, 'Find a door.'];
    expect(check(withOne({ how: { steps, ends: 'Soon.' } }, 'doors'))).toEqual([
      'doors: the step to read does not say what is in its button',
      'doors: no step says when to do door',
      'doors: no step says when to do vote',
    ]);
  });
  it('does not belong to a series that does not exist', () => {
    expect(check(withOne({ series: 'songs' }, 'letter'))).toEqual([
      'letter: the series songs does not exist',
    ]);
  });
  it('opens the picture of the trip with a challenge that exists', () => {
    expect(check({ ...sample, collage: { after: 'nothing', line: '' } })).toEqual([
      'collage: the challenge that opens it does not exist',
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
});
