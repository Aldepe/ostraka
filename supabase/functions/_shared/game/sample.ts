import type { ChallengeDef, Content } from './content.ts';
import type { Scene } from './scene.ts';

const one = (clip: string): Scene => ({ w: 100, items: [{ k: 'figure', x: 46, clip }] });

/** The same challenge every day, with another picture to copy. */
const copy = (
  series: string,
  n: number,
  title: string,
  alt: string,
  more: Partial<ChallengeDef> = {},
): ChallengeDef => ({
  key: `${series}${n}`,
  series,
  title: [title],
  model: { id: `${series}-number-${n}`, alt, credit: 'Nobody' },
  slots: [{ key: 'pose', label: 'the copy', media: 'photo' }],
  ...more,
});
const pair = { audience: ['cleo', 'dan'], scores: true };

/**
 * An invented game with one challenge for each block of the engine. The tests and the public demo use
 * it, so it says nothing about any real one.
 */
export const sample: Content = {
  title: 'A TRIP',
  zone: 'Europe/Athens',
  players: [
    { key: 'ada', name: 'Ada', wear: ['coat'], host: true },
    { key: 'ben', name: 'Ben', wear: ['glasses'] },
    { key: 'cleo', name: 'Cleo', wear: ['laurel'] },
    { key: 'dan', name: 'Dan', wear: [] },
  ],
  menu: [
    { title: 'CLEO AND DAN', icon: one('statue'), to: 'statues' },
    { title: 'DAN', icon: one('look'), to: 'glove' },
    { title: 'BEN', icon: one('despair'), to: 'counter' },
  ],
  counter: {
    title: 'UMBRELLAS',
    button: '+1 umbrella',
    about: 'Every time Ben loses an umbrella, press.',
    subject: 'ben',
    lines: ['One more.', 'Again.'],
  },
  stages: [
    {
      n: 1,
      date: '2027-03-01',
      opens: '08:00',
      closes: '27:00',
      challenges: [
        {
          key: 'words',
          title: ['ODD WORDS'],
          how: 'Say your two words as if nothing happened. If you catch somebody, point at them.',
          line: 'Nobody noticed.',
          scene: {
            items: [
              { k: 'figure', x: 90, clip: 'whisper' },
              { k: 'figure', x: 180, clip: 'look', dir: -1 },
            ],
          },
          deal: {
            type: 'hand',
            title: 'YOUR WORDS',
            items: {
              from: [
                'lighthouse',
                'turnip',
                'accordion',
                'gravel',
                'walrus',
                'marmalade',
                'trombone',
                'lantern',
              ],
              take: 2,
            },
          },
          pointing: { button: 'I caught you', limit: 2 },
          slots: [
            { key: 'tell', label: 'your confession', media: 'video', seconds: 10, each: true },
          ],
        },
        copy('together', 1, 'ALL TOGETHER', 'Four people on one bench.'),
        copy('statues', 1, 'LIVING STATUES', 'Two people of stone who dance.', pair),
      ],
    },
    {
      n: 2,
      date: '2027-03-02',
      opens: '08:00',
      closes: '27:00',
      challenges: [
        {
          key: 'doors',
          title: ['A DOOR', 'LIKE YOU'],
          how: 'Take a picture of a door that looks like whoever you got.',
          line: 'There is one for everybody.',
          deal: { type: 'ring', title: 'YOU GOT' },
          slots: [{ key: 'door', label: 'the door', media: 'photo', each: true }],
          vote: { on: 'authors', ask: 'Which door is the closest?' },
        },
        {
          key: 'hat',
          title: ['THE HAT'],
          how: 'Two pictures of all of you. In one of them, one of you has to blink.',
          votes: '22:00',
          deal: {
            type: 'one',
            title: 'IS IT YOU?',
            yes: 'It is you. Blink once.',
            no: 'It is not you.',
          },
          slots: [
            { key: 'noon', label: 'at noon', media: 'photo' },
            { key: 'night', label: 'at night', media: 'photo' },
          ],
          vote: { on: 'players', ask: 'Who blinked?', caught: 'Caught.', free: 'Got away.' },
        },
        copy('together', 2, 'ALL TOGETHER', 'Four people inside a phone box.'),
        copy('statues', 2, 'LIVING STATUES', 'Two people of stone who wrestle.', pair),
      ],
    },
    {
      n: 3,
      date: '2027-03-03',
      opens: '08:00',
      closes: '27:00',
      challenges: [
        {
          key: 'question',
          title: ['THE QUESTION'],
          how: 'Record yourself answering your question, very seriously.',
          line: 'Recorded.',
          deal: {
            type: 'card',
            title: 'YOUR QUESTION',
            from: [
              { note: 'How do you peel an orange?', caption: 'Oranges' },
              { note: 'What do you do with old bread?', caption: 'Old bread' },
              { note: 'How do you fold a map?', caption: 'Maps' },
              { note: 'What would you tell a pigeon?', caption: 'Pigeons' },
            ],
          },
          slots: [{ key: 'answer', label: 'your answer', media: 'video', seconds: 20, each: true }],
          vote: { on: 'authors', ask: 'Which one is the funniest?', blind: true },
        },
      ],
    },
    {
      n: 4,
      date: '2027-03-04',
      opens: '08:00',
      closes: '27:00',
      challenges: [
        {
          key: 'parcel',
          title: ['THE PARCEL'],
          how: 'Read who you are. Every picture opens a paper. At nine, say who took it.',
          votes: '21:00',
          deal: {
            type: 'parts',
            title: 'YOU ARE',
            facts: { bag: ['red', 'blue'] },
            parts: [
              {
                key: 'owner',
                name: 'The owner',
                canBe: false,
                pages: [
                  { title: 'Your morning', body: [{ p: 'You left the parcel on the bench.' }] },
                ],
              },
              {
                key: 'guard',
                name: 'The guard',
                canBe: true,
                pages: [{ title: 'Your morning', body: [{ p: 'You closed the gate.' }] }],
                extra: [{ title: 'What you did', body: [{ p: 'You took it.' }] }],
              },
              {
                key: 'baker',
                name: 'The baker',
                canBe: true,
                pages: [{ title: 'Your morning', body: [{ p: 'You sold rolls.' }] }],
                extra: [{ title: 'What you did', body: [{ p: 'You took it.' }] }],
              },
              {
                key: 'pilot',
                name: 'The pilot',
                canBe: true,
                pages: [{ title: 'Your morning', body: [{ p: 'You waited.' }] }],
                extra: [{ title: 'What you did', body: [{ p: 'You took it.' }] }],
              },
            ],
          },
          slots: [
            { key: 'gate', label: 'A gate', media: 'photo' },
            { key: 'clock', label: 'A clock', media: 'photo' },
          ],
          papers: [
            {
              key: 'ledger',
              title: 'The ledger',
              needs: 'gate',
              body: {
                pick: 'part',
                bodies: {
                  guard: [{ p: 'The gate was open.' }],
                  else: [{ p: 'The gate was closed.' }],
                },
              },
            },
            {
              key: 'tag',
              title: 'What was on the bench',
              needs: 'clock',
              body: {
                pick: 'bag',
                bodies: { red: [{ p: 'A red thread.' }], blue: [{ p: 'A blue thread.' }] },
              },
            },
          ],
          vote: {
            on: 'form',
            ask: 'What happened?',
            questions: [
              { key: 'who', ask: 'Who took it?', options: 'parts', fact: 'part' },
              {
                key: 'bag',
                ask: 'In which bag?',
                options: [
                  { key: 'red', label: 'The red one' },
                  { key: 'blue', label: 'The blue one' },
                ],
                fact: 'bag',
              },
            ],
            caught: 'You found out.',
            free: 'Nobody saw it.',
            story: {
              part: {
                guard: [{ p: 'The guard left the gate open.' }],
                baker: [{ p: 'The baker hid it under the rolls.' }],
                pilot: [{ p: 'The pilot never waited.' }],
              },
              bag: { red: [{ p: 'The bag was red.' }], blue: [{ p: 'The bag was blue.' }] },
            },
          },
        },
      ],
    },
    {
      n: 5,
      date: '2027-03-05',
      opens: '08:00',
      closes: '27:00',
      challenges: [
        {
          key: 'letter',
          title: ['THE LETTER'],
          how: 'Record one minute for yourself. Nobody sees it until next year.',
          line: 'Closed.',
          unlocks: '2028-03-01T08:00:00Z',
          slots: [{ key: 'letter', label: 'your letter', media: 'video', seconds: 60, each: true }],
        },
      ],
    },
  ],
  standing: [
    {
      key: 'glove',
      title: ['THE LOST GLOVE'],
      how: 'Dan has five days to take a picture of the glove that he lost.',
      audience: ['dan'],
      slots: [{ key: 'glove', label: 'the glove', media: 'photo' }],
      outcome: { none: 'No glove.', some: 'There it was.' },
    },
  ],
  collage: { after: 'letter', line: 'Not yet.' },
};
