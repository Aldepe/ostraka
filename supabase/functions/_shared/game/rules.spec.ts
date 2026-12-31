import { act, Refused } from './act.ts';
import { instant, livedDay } from './clock.ts';
import type { Content } from './content.ts';
import { sample } from './sample.ts';
import { settle } from './settle.ts';
import { emptyState, type State } from './state.ts';
import { entriesIn, view, type Challenge } from './view.ts';

const ALL = ['ada', 'ben', 'cleo', 'dan'];
const at = (day: number, time: string) => instant('Europe/Athens', `2027-03-0${day}`, time);

/** The same numbers every time, so that a failure can be repeated. */
function dice(seed = 7) {
  let s = seed;
  return () => {
    s = (s * 48271) % 2147483647;
    return s / 2147483647;
  };
}

/** A game that can be played line by line. */
class Table {
  state: State = emptyState();
  now = at(1, '09:00');
  readonly random = dice();
  constructor(readonly content: Content = sample) {}
  go(day: number, time: string) {
    this.now = at(day, time);
    return this;
  }
  do(player: string, action: Parameters<typeof act>[3]) {
    this.state = act(
      this.content,
      settle(this.content, this.state, this.now, this.random),
      player,
      action,
      this.now,
    );
    return this;
  }
  see(player: string) {
    this.state = settle(this.content, this.state, this.now, this.random);
    return view(this.content, this.state, player, this.now);
  }
  challenge(player: string, key: string): Challenge {
    const seen = this.see(player);
    const found = [...seen.stages.flatMap((stage) => stage.challenges), ...seen.standing].find(
      (one) => one.id === key,
    );
    if (!found) throw new Error(`${key} is not in sight`);
    return found;
  }
  private files = 0;
  deliver(player: string, slot: string, id = `file-${++this.files}`, people: string[] = []) {
    const media = /tell|answer|letter/.test(slot) ? 'video' : 'photo';
    return this.do(player, {
      do: 'deliver',
      slot,
      entry: { id, media, ext: media === 'video' ? 'mp4' : 'jpg', people },
    });
  }
  everyone(slot: string) {
    for (const player of ALL) this.deliver(player, `${slot}/${player}`);
    return this;
  }
}

const refused = (run: () => unknown) => {
  try {
    run();
  } catch (error) {
    if (error instanceof Refused) return error.code;
    throw error;
  }
  return 'accepted';
};

describe('the clock', () => {
  it('reads the wall of the trip, also after midnight', () => {
    expect(new Date(at(1, '08:00')).toISOString()).toBe('2027-03-01T06:00:00.000Z');
    expect(new Date(at(1, '27:00')).toISOString()).toBe('2027-03-02T01:00:00.000Z');
  });
  it('keeps the summer time of the zone', () => {
    expect(new Date(instant('Europe/Athens', '2027-07-01', '08:00')).toISOString()).toBe(
      '2027-07-01T05:00:00.000Z',
    );
  });
  it('ends a day at five in the morning', () => {
    expect(livedDay('Europe/Athens', at(1, '28:59'))).toBe('2027-03-01');
    expect(livedDay('Europe/Athens', at(1, '29:01'))).toBe('2027-03-02');
  });
});

describe('what a stage lets see', () => {
  it('says nothing about the days to come', () => {
    const seen = new Table().see('ada');
    expect(seen.stages.map((stage) => stage.state)).toEqual([
      'open',
      'locked',
      'locked',
      'locked',
      'locked',
    ]);
    // The host sees their titles, to be able to move them. Nobody else sees even that.
    expect(JSON.stringify({ ...seen, workshop: null })).not.toContain('A DOOR');
    expect(JSON.stringify(new Table().see('ben'))).not.toContain('A DOOR');
    expect(seen.stages[1].place).toBe('');
    expect(seen.stages[1].challenges).toEqual([]);
  });
  it('opens on time', () => {
    const table = new Table();
    expect(table.go(2, '07:59').see('ada').current).toBe(1);
    expect(table.go(2, '08:00').see('ada').current).toBe(2);
  });
  it('explains every open challenge', () => {
    const table = new Table();
    table.state.closed.push('parcel');
    for (const [day, key] of [
      [1, 'words'],
      [2, 'doors'],
      [3, 'question'],
      [4, 'parcel'],
      [5, 'letter'],
    ] as const) {
      const how = table.go(day, '10:00').challenge('ada', key).how;
      expect(how?.steps.length).toBeGreaterThan(1);
      expect(how?.ends).toBeTruthy();
    }
  });
});

describe('the deals', () => {
  it('gives each one their own words, without repeating', () => {
    const table = new Table();
    const words = ALL.flatMap(
      (player) => table.challenge(player, 'words').card?.items?.map((item) => item.text) ?? [],
    );
    expect(words).toHaveLength(8);
    expect(new Set(words).size).toBe(8);
  });
  it('never shows the card of another one', () => {
    const table = new Table();
    const mine = table.challenge('ada', 'words').card?.items?.map((item) => item.text) ?? [];
    const theirs = JSON.stringify(table.see('ben'));
    for (const word of mine) expect(theirs).not.toContain(word);
  });
  it('deals once, however many times it is asked', () => {
    const table = new Table();
    const first = table.challenge('ada', 'words').card;
    expect(table.challenge('ada', 'words').card).toEqual(first);
  });
  it('makes a single ring, so nobody gets themselves', () => {
    for (let seed = 1; seed < 40; seed++) {
      const state = settle(sample, emptyState(), at(2, '10:00'), dice(seed));
      let who = 'ada';
      const seen = new Set<string>();
      for (let step = 0; step < 4; step++) {
        seen.add(who);
        who = state.hands['doors'][who].target ?? '';
      }
      expect(seen.size).toBe(4);
      expect(who).toBe('ada');
    }
  });
  it('chooses exactly one for the hidden part', () => {
    const state = settle(sample, emptyState(), at(2, '10:00'), dice());
    expect(ALL.filter((player) => state.hands['hat'][player].chosen)).toHaveLength(1);
  });
});

describe('ticking and pointing', () => {
  it('counts what was said, and takes away what was caught', () => {
    const table = new Table();
    table
      .do('ada', { do: 'tick', challenge: 'words', item: 0, on: true })
      .do('ada', { do: 'tick', challenge: 'words', item: 1, on: true });
    table.do('ben', { do: 'point', challenge: 'words', who: 'ada' });
    table.go(2, '04:00');
    expect(table.challenge('cleo', 'words').board).toEqual([
      { player: 'ada', points: 1 },
      { player: 'ben', points: 1 },
      { player: 'cleo', points: 0 },
      { player: 'dan', points: 0 },
    ]);
  });
  it('believes whoever points, without checking anything', () => {
    const table = new Table().do('ben', { do: 'point', challenge: 'words', who: 'dan' });
    expect(table.challenge('dan', 'words').pointing?.log).toMatchObject([
      { by: 'ben', who: 'dan' },
    ]);
  });
  it('does not let anybody point at themselves, nor more times than agreed', () => {
    const table = new Table();
    expect(refused(() => table.do('ben', { do: 'point', challenge: 'words', who: 'ben' }))).toBe(
      'not_yourself',
    );
    table
      .do('ben', { do: 'point', challenge: 'words', who: 'ada' })
      .do('ben', { do: 'point', challenge: 'words', who: 'ada' });
    expect(refused(() => table.do('ben', { do: 'point', challenge: 'words', who: 'ada' }))).toBe(
      'enough',
    );
  });
});

describe('delivering', () => {
  it('is only for the owner of the slot', () => {
    expect(refused(() => new Table().deliver('ada', 'words/tell/ben'))).toBe('not_yours');
  });
  it('takes the same file twice as once', () => {
    const table = new Table().deliver('ada', 'words/tell/ada', 'same');
    expect(refused(() => table.deliver('ada', 'words/tell/ada', 'same'))).toBe('accepted');
    expect(Object.keys(table.state.entries)).toEqual(['same']);
  });
  it('does not replace what was there', () => {
    const table = new Table().deliver('ada', 'words/tell/ada', 'one');
    expect(refused(() => table.deliver('ada', 'words/tell/ada', 'two'))).toBe('taken');
  });
  it('only takes the kind of file that was asked for, with a clean name', () => {
    const send = (id: string, media: 'photo' | 'video', ext: string) =>
      refused(() =>
        new Table().do('ada', {
          do: 'deliver',
          slot: 'words/tell/ada',
          entry: { id, media, ext, people: [] },
        }),
      );
    expect(send('ok', 'video', 'mov')).toBe('accepted');
    expect(send('ok', 'photo', 'jpg')).toBe('bad_choice');
    expect(send('../other', 'video', 'mp4')).toBe('bad_choice');
    expect(send('ok', 'video', 'html')).toBe('bad_choice');
  });
  it('does not let anybody take over the file of another one', () => {
    const table = new Table().deliver('ada', 'words/tell/ada', 'mine');
    expect(refused(() => table.deliver('ben', 'words/tell/ben', 'mine'))).toBe('taken');
  });
  it('does not accept anything for a day that has not come', () => {
    expect(refused(() => new Table().deliver('ada', 'doors/door/ada'))).toBe('closed');
  });
  it('lets whoever is in the picture remove it, and nobody else', () => {
    const table = new Table().deliver('ada', 'words/tell/ada', 'pic', ['cleo']);
    expect(refused(() => table.do('dan', { do: 'remove', entry: 'pic' }))).toBe('not_yours');
    table.do('cleo', { do: 'remove', entry: 'pic' });
    expect(table.state.entries).toEqual({});
    expect(table.state.gone).toEqual(['pic.mp4', 'pic.thumb.jpg']);
  });
});

describe('voting', () => {
  it('keeps the pictures of the others closed until everybody has delivered', () => {
    const table = new Table().go(2, '10:00').deliver('ada', 'doors/door/ada');
    const slot = table.challenge('ben', 'doors').slots.find((one) => one.owner === 'ada');
    expect(slot?.delivered).toBe(true);
    expect(slot?.entry).toBeNull();
    expect(JSON.stringify(table.see('ben'))).not.toContain('file-1');
    table
      .deliver('ben', 'doors/door/ben')
      .deliver('cleo', 'doors/door/cleo')
      .deliver('dan', 'doors/door/dan');
    expect(table.challenge('ben', 'doors').state).toBe('voting');
    expect(table.challenge('ben', 'doors').ballot?.options).toHaveLength(4);
  });
  it('does not count a vote for yourself', () => {
    const table = new Table().go(2, '10:00').everyone('doors/door');
    const own = table.challenge('ada', 'doors').ballot?.options.find((one) => one.own)?.id ?? '';
    expect(refused(() => table.do('ada', { do: 'vote', challenge: 'doors', choice: own }))).toBe(
      'not_yourself',
    );
  });
  it('tells the result only when the four have voted', () => {
    const table = new Table().go(2, '10:00').everyone('doors/door');
    const option = (viewer: string, author: string) =>
      table.challenge(viewer, 'doors').ballot?.options.find((one) => one.player === author)?.id ??
      '';
    table.do('ada', { do: 'vote', challenge: 'doors', choice: option('ada', 'dan') });
    table.do('ben', { do: 'vote', challenge: 'doors', choice: option('ben', 'dan') });
    table.do('cleo', { do: 'vote', challenge: 'doors', choice: option('cleo', 'dan') });
    expect(table.challenge('ada', 'doors').ballot).toMatchObject({
      voted: ['ada', 'ben', 'cleo'],
      result: null,
    });
    table.do('dan', { do: 'vote', challenge: 'doors', choice: option('dan', 'ada') });
    const done = table.challenge('ada', 'doors');
    expect(done.state).toBe('done');
    expect(done.ballot?.result?.winners).toEqual(['dan']);
  });
  it('opens at its hour even if somebody has not delivered', () => {
    const table = new Table().go(2, '21:59').deliver('ada', 'hat/noon');
    expect(table.challenge('ada', 'hat').state).toBe('open');
    expect(table.go(2, '22:00').challenge('ada', 'hat').state).toBe('voting');
  });
  it('says who it was when two or more point at them', () => {
    const table = new Table().go(2, '22:00').deliver('ada', 'hat/noon');
    const guilty = ALL.find((player) => table.state.hands['hat'][player].chosen) ?? '';
    const others = ALL.filter((player) => player !== guilty);
    for (const player of others) table.do(player, { do: 'vote', challenge: 'hat', choice: guilty });
    table.do(guilty, { do: 'vote', challenge: 'hat', choice: others[0] });
    expect(table.challenge('ada', 'hat').ballot?.result).toMatchObject({
      answer: guilty,
      caught: true,
    });
  });
  it('hides the authors of a blind vote until it ends', () => {
    const table = new Table().go(3, '10:00');
    for (const day of ['doors', 'hat']) table.state.closed.push(day);
    table.everyone('question/answer');
    const seen = table.challenge('ada', 'question');
    const others = seen.ballot?.options.filter((one) => !one.own) ?? [];
    expect(others).toHaveLength(3);
    for (const option of others) {
      expect(option.player).toBeNull();
      expect(option.entries[0].by).toBeNull();
    }
    // Nor can the file be followed back to its owner from the list of slots.
    for (const slot of seen.slots.filter((one) => one.owner !== 'ada'))
      expect(slot.entry).toBeNull();
    expect(table.see('ada').album.every((entry) => entry.by === 'ada')).toBe(true);
  });
});

describe('a caption', () => {
  it('goes over its file in the vote', () => {
    const table = new Table().go(3, '10:00');
    table.state.closed.push('doors', 'hat');
    table.deliver('ada', 'question/answer/ada');
    const mine = () => table.see('ada').album[0].caption;
    expect(mine()).toBeNull();
    for (const player of ALL.slice(1)) table.deliver(player, `question/answer/${player}`);
    expect(mine()).toBe(table.state.hands['question']['ada'].caption);
    for (const option of table.challenge('ben', 'question').ballot?.options ?? [])
      expect(option.entries[0].caption).toBeTruthy();
  });
});

describe('the door between days', () => {
  it('stays closed only for whoever has not voted', () => {
    const table = new Table().go(2, '10:00').everyone('doors/door');
    table.state.closed.push('hat');
    const option =
      table.challenge('ada', 'doors').ballot?.options.find((one) => one.player === 'ben')?.id ?? '';
    table.do('ada', { do: 'vote', challenge: 'doors', choice: option }).go(3, '09:00');
    expect(table.see('ada').owed).toEqual([]);
    expect(table.challenge('ada', 'question').state).toBe('open');
    expect(table.see('ben').owed).toMatchObject([{ id: 'doors' }]);
    const closed = table.challenge('ben', 'question');
    expect(closed.state).toBe('gated');
    expect(closed.card).toBeNull();
    expect(refused(() => table.deliver('ben', 'question/answer/ben'))).toBe('vote_first');
  });
});

describe('a day when nobody delivers', () => {
  it('goes on until it ends when the hour of the vote comes and there is nothing yet', () => {
    const table = new Table().go(2, '22:30');
    expect(table.challenge('ada', 'hat').state).toBe('open');
    table.deliver('ada', 'hat/noon');
    expect(table.challenge('ada', 'hat').state).toBe('voting');
  });
  it('does not leave anybody waiting for a vote that cannot be', () => {
    const table = new Table().go(3, '09:00');
    expect(table.see('ada').owed).toEqual([]);
    expect(table.challenge('ada', 'doors').state).toBe('done');
    expect(table.challenge('ada', 'question').state).toBe('open');
  });
  it('does not ask the only author to vote', () => {
    const table = new Table().go(2, '10:00').deliver('ada', 'doors/door/ada').go(3, '09:00');
    expect(table.see('ada').owed).toEqual([]);
    expect(table.see('ben').owed).toMatchObject([{ id: 'doors' }]);
  });
  it('closes by itself a day later, so the game goes on', () => {
    const table = new Table().go(2, '10:00').everyone('doors/door').go(4, '03:01');
    expect(table.challenge('ada', 'doors').state).toBe('done');
  });
});

describe('a story with parts', () => {
  const night = () => {
    const table = new Table().go(4, '10:00');
    table.state.closed.push('doors', 'hat', 'question');
    table.see('ada');
    return table;
  };
  it('gives the extra page only to the one of the draw', () => {
    const table = night();
    const part = table.state.facts['parcel']['part'];
    const pages = ALL.map((player) => ({ player, card: table.challenge(player, 'parcel').card }));
    const long = pages.filter((one) => one.card?.pages?.length === 2);
    expect(long).toHaveLength(1);
    expect(table.state.hands['parcel'][long[0].player].part).toBe(part);
    expect(part).not.toBe('owner');
  });
  it('does not leak the answer before the end', () => {
    const table = night();
    for (const player of ALL) {
      const seen = JSON.stringify(table.see(player));
      expect(seen).not.toContain('hid it under');
      expect(seen).not.toContain('thread');
      expect(seen).not.toContain('"facts"');
    }
  });
  it('opens each paper with its picture, and the paper depends on the draw', () => {
    const table = night().deliver('ada', 'parcel/clock');
    const [ledger, tag] = table.challenge('ben', 'parcel').papers;
    expect(ledger.body).toBeNull();
    expect(ledger.needs).toBe('A gate');
    expect(JSON.stringify(tag.body)).toContain(
      table.state.facts['parcel']['bag'] === 'red' ? 'A red thread' : 'A blue thread',
    );
  });
  /** The four answer, and so many of the ones who did not do it are right. */
  function answered(right: number) {
    const table = night().go(4, '21:00');
    const { part, bag } = table.state.facts['parcel'];
    const hands = table.state.hands['parcel'];
    const did = ALL.find((player) => hands[player].part === part) ?? '';
    const others = ALL.filter((player) => player !== did);
    const wrong = part === 'baker' ? 'pilot' : 'baker';
    for (const player of ALL) {
      const who = player === did || others.indexOf(player) < right ? part : wrong;
      table.do(player, { do: 'vote', challenge: 'parcel', choice: { who, bag } });
    }
    return { did, others, part, bag, result: table.challenge('ada', 'parcel').ballot?.result };
  }
  it('gives a point for each right answer, but not to whoever already knew it', () => {
    const { did, others, part, bag, result } = answered(2);
    expect(result?.right).toEqual({ who: part, bag });
    expect(result?.points).toEqual({ [others[0]]: 2, [others[1]]: 2, [others[2]]: 1 });
    expect(result?.answer).toBe(did);
  });
  it('is lost by whoever did it when two find out, and then tells the story', () => {
    const { others, result } = answered(2);
    expect(result?.winners).toEqual(others.slice(0, 2));
    expect(result).toMatchObject({ caught: true, text: 'You found out.' });
    expect(result?.story?.length).toBeGreaterThan(0);
  });
  it('is won by whoever did it when only one finds out', () => {
    const { did, result } = answered(1);
    expect(result?.winners).toEqual([did]);
    expect(result).toMatchObject({ caught: false, text: 'Nobody saw it.' });
  });
  it('does not accept an answer that is not offered', () => {
    const table = night().go(4, '21:00');
    expect(
      refused(() =>
        table.do('ada', { do: 'vote', challenge: 'parcel', choice: { who: 'owner', bag: 'red' } }),
      ),
    ).toBe('bad_choice');
  });
});

describe('what stays closed until a date', () => {
  it('is not shown even to its author', () => {
    const table = new Table().go(5, '10:00');
    table.state.closed.push('doors', 'hat', 'question', 'parcel');
    table.deliver('ada', 'letter/letter/ada');
    const slot = table.challenge('ada', 'letter').slots.find((one) => one.owner === 'ada');
    expect(slot).toMatchObject({ delivered: true, entry: null, unlocks: '2028-03-01T08:00:00Z' });
    expect(table.see('ada').album).toEqual([]);
    table.now = Date.parse('2028-03-01T08:00:01Z');
    expect(
      table.challenge('ben', 'letter').slots.find((one) => one.owner === 'ada')?.entry?.id,
    ).toBe('file-1');
  });
});

describe('the counter', () => {
  it('is for everybody but the one being counted', () => {
    const table = new Table();
    expect(table.see('ben').counter?.canTap).toBe(false);
    expect(refused(() => table.do('ben', { do: 'tap' }))).toBe('not_yours');
  });
  it('counts one when two press for the same thing', () => {
    const table = new Table().do('ada', { do: 'tap' });
    table.now += 5_000;
    table.do('cleo', { do: 'tap' });
    expect(table.see('ada').counter?.total).toBe(1);
    table.now += 9_000;
    table.do('cleo', { do: 'tap' });
    expect(table.see('dan').counter).toMatchObject({ total: 2, today: 2, by: { ada: 1, cleo: 1 } });
  });
  it('starts again every day but keeps the total', () => {
    const table = new Table().do('ada', { do: 'tap' }).go(2, '10:00').do('ada', { do: 'tap' });
    expect(table.see('ada').counter).toMatchObject({ total: 2, today: 1 });
  });
});

describe('marks', () => {
  it('come from the ones who do not deliver', () => {
    const table = new Table().deliver('cleo', 'statue1/pose', 'pose');
    table
      .do('ada', { do: 'score', entry: 'pose', value: 8 })
      .do('ben', { do: 'score', entry: 'pose', value: 5 });
    expect(refused(() => table.do('dan', { do: 'score', entry: 'pose', value: 10 }))).toBe(
      'not_yours',
    );
    expect(refused(() => table.do('ada', { do: 'score', entry: 'pose', value: 11 }))).toBe(
      'bad_choice',
    );
    expect(table.challenge('ada', 'statue1').slots[0].entry?.score).toEqual({
      mine: 8,
      average: 6.5,
      count: 2,
    });
  });
});

describe('the host', () => {
  it('moves and skips when the plans change, and nobody else can', () => {
    const table = new Table();
    expect(refused(() => table.do('dan', { do: 'skip', challenge: 'words', on: true }))).toBe(
      'only_host',
    );
    table.do('ada', { do: 'move', challenge: 'words', stage: 2 });
    expect(table.see('ada').stages[0].challenges.map((one) => one.id)).not.toContain('words');
    expect(table.go(2, '10:00').challenge('ada', 'words').state).toBe('open');
    table.do('ada', { do: 'skip', challenge: 'words', on: true });
    expect(JSON.stringify(table.see('ada').stages[1].challenges)).not.toContain('ODD WORDS');
  });
});

describe('what comes encrypted', () => {
  it('only says that it is closed', () => {
    const content: Content = {
      ...sample,
      stages: [
        {
          ...sample.stages[0],
          challenges: [
            { key: 'words', title: [], line: '', how: { steps: [], ends: '' }, sealed: 'xxxx' },
          ],
        },
      ],
    };
    const table = new Table(content);
    expect(table.challenge('ada', 'words')).toMatchObject({
      state: 'sealed',
      card: null,
      slots: [],
    });
    expect(JSON.stringify(table.see('ada'))).not.toContain('xxxx');
  });
});

describe('something that can be lost', () => {
  it('says how it ended only when it ends', () => {
    const table = new Table().go(5, '20:00');
    expect(table.challenge('ada', 'glove').outcome).toBeNull();
    expect(table.go(7, '12:00').challenge('ada', 'glove').outcome).toBe('No glove.');
  });
  it('is won with a single picture', () => {
    const table = new Table().go(5, '20:00').deliver('dan', 'glove/glove');
    expect(table.challenge('ada', 'glove').outcome).toBe('There it was.');
  });
});

describe('a challenge that comes back every day', () => {
  it('carries the name of its series, and the picture to copy only when its day comes', () => {
    const table = new Table();
    expect(table.challenge('ada', 'statue1')).toMatchObject({
      series: { key: 'statues', title: ['LIVING STATUES'] },
      model: { id: 'statue-number-1' },
    });
    expect(entriesIn(table.see('ada'))).toEqual(new Set(['statue-number-1']));
    expect(entriesIn(table.go(2, '10:00').see('ada'))).toContain('statue-number-2');
  });
  it('says what each player does', () => {
    expect(new Table().challenge('dan', 'statue1').how?.roles).toEqual([
      { player: 'cleo', text: 'The one in front.' },
      { player: 'dan', text: 'The one behind.' },
    ]);
  });
});

describe('the picture of the whole trip', () => {
  const lastDay = () => {
    const table = new Table().go(5, '10:00');
    table.state.closed.push('doors', 'hat', 'question', 'parcel');
    return table;
  };
  it('stays closed until the last challenge ends', () => {
    const table = lastDay();
    expect(table.see('ada').collage).toEqual({ isOpen: false, line: 'Not yet.' });
    table.everyone('letter/letter');
    expect(table.see('ada').collage).toEqual({ isOpen: true, line: '' });
  });
  it('opens with the end of the trip when that challenge is not played', () => {
    const table = lastDay().do('ada', { do: 'skip', challenge: 'letter', on: true });
    expect(table.see('ben').collage.isOpen).toBe(false);
    expect(table.go(6, '03:00').see('ben').collage.isOpen).toBe(true);
  });
  it('is always open when nothing closes it', () => {
    const content = { ...sample, collage: undefined };
    expect(new Table(content).see('ada').collage.isOpen).toBe(true);
  });
});
