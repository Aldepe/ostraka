import type { ChallengeDef, Content } from './content.ts';

/** The same challenge every day, with another picture to copy. */
const statue = (n: number, title: string, alt: string): ChallengeDef => ({
  key: `statue${n}`,
  series: 'statues',
  title: [title],
  line: 'Hold it.',
  model: { id: `statue-number-${n}`, alt, credit: 'Nobody' },
  how: {
    roles: { cleo: 'The one in front.', dan: 'The one behind.' },
    steps: [
      { text: 'Cleo and Dan copy the picture.', do: 'pose' },
      { text: 'Ada and Ben give a mark.', do: 'score' },
    ],
    ends: 'At three in the morning.',
  },
  audience: ['cleo', 'dan'],
  slots: [{ key: 'pose', label: 'the copy', media: 'photo' }],
  scores: true,
});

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
  counter: {
    title: 'UMBRELLAS',
    button: '+1 umbrella',
    about: 'Every time Ben loses an umbrella, anybody else presses.',
    subject: 'ben',
    limit: 3,
    full: 'Ben buys the next one.',
    lines: ['One more.', 'Again.'],
  },
  stages: [
    {
      n: 1,
      date: '2027-03-01',
      opens: '08:00',
      closes: '27:00',
      place: 'The harbour',
      challenges: [
        {
          key: 'words',
          title: ['ODD WORDS'],
          line: 'Say them as if nothing happened.',
          how: {
            steps: [
              { text: 'Look at your two words.', do: 'read', button: 'see my words' },
              {
                text: 'Say them today in a normal sentence. Tick each one when you have said it.',
                do: 'tick',
                button: 'tick one',
              },
              { text: 'If you catch somebody, point at them. That is enough.', do: 'point' },
              { text: 'At night, record ten seconds telling which ones were yours.', do: 'tell' },
            ],
            ends: 'When the four videos are in, or at three in the morning.',
            wins: 'Whoever said the most and was caught the least.',
          },
          deal: {
            type: 'hand',
            title: 'YOUR WORDS',
            note: {
              from: [
                'Whisper one of them.',
                'Sing one of them.',
                'Say one twice.',
                'Say one in a shop.',
              ],
              take: 1,
            },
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
          pointing: { button: 'I caught', limit: 2 },
          slots: [{ key: 'tell', label: 'your video', media: 'video', seconds: 10, each: true }],
        },
        statue(1, 'THE DANCERS', 'Two people of stone who dance.'),
      ],
    },
    {
      n: 2,
      date: '2027-03-02',
      opens: '08:00',
      closes: '27:00',
      place: 'The old town',
      challenges: [
        {
          key: 'doors',
          title: ['A DOOR', 'LIKE YOU'],
          line: 'There is one for everybody.',
          how: {
            steps: [
              { text: 'Look at who you got.', do: 'read', button: 'see who' },
              { text: 'Find a door that looks like them and take a picture.', do: 'door' },
              { text: 'When the four are in, vote.', do: 'vote' },
            ],
            ends: 'When the four of you have voted.',
            wins: 'The door with the most votes.',
          },
          deal: { type: 'ring', title: 'YOU LOOK FOR', note: 'Find the door of' },
          slots: [{ key: 'door', label: 'the door', media: 'photo', each: true }],
          vote: { on: 'authors', ask: 'Which door is the closest?' },
        },
        {
          key: 'hat',
          title: ['THE HAT'],
          line: 'One of you is wearing it on purpose.',
          how: {
            steps: [
              {
                text: 'One of you has to blink in one of the pictures of today. See if it is you.',
                do: 'read',
                button: 'see my part',
              },
              { text: 'A picture of all of you at noon.', do: 'noon' },
              { text: 'Another one at night.', do: 'night' },
              { text: 'At ten, vote who it was.', do: 'vote' },
            ],
            ends: 'When the four of you have voted.',
          },
          votes: '22:00',
          deal: {
            type: 'one',
            title: 'YOUR PART',
            yes: 'It is you. Blink once.',
            no: 'It is not you.',
          },
          slots: [
            { key: 'noon', label: 'At noon', media: 'photo' },
            { key: 'night', label: 'At night', media: 'photo' },
          ],
          vote: { on: 'players', ask: 'Who blinked?', caught: 'Caught.', free: 'Got away.' },
        },
        statue(2, 'THE WRESTLERS', 'Two people of stone who do not let go of each other.'),
      ],
    },
    {
      n: 3,
      date: '2027-03-03',
      opens: '08:00',
      closes: '27:00',
      place: 'The market',
      challenges: [
        {
          key: 'question',
          title: ['THE QUESTION'],
          line: 'Answer seriously.',
          how: {
            steps: [
              { text: 'Look at your question.', do: 'read', button: 'see my question' },
              { text: 'Record your answer.', do: 'answer' },
              { text: 'Vote for the funniest.', do: 'vote' },
            ],
            ends: 'When the four of you have voted.',
          },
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
      place: 'The station',
      challenges: [
        {
          key: 'parcel',
          title: ['THE PARCEL'],
          line: 'It was on the bench at ten.',
          how: {
            steps: [
              {
                text: 'Each of you is somebody in the story. Read who you are.',
                do: 'read',
                button: 'see who I am',
              },
              { text: 'Every picture opens a paper.', do: 'papers' },
              'You can lie. The papers cannot.',
              { text: 'At nine, answer who took it and in what.', do: 'vote' },
            ],
            ends: 'When the four of you have answered.',
            wins: 'Whoever gets the most right.',
          },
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
      place: 'The way home',
      challenges: [
        {
          key: 'letter',
          title: ['THE LETTER'],
          line: 'For later.',
          how: {
            steps: [
              { text: 'Record one minute for yourself.', do: 'letter' },
              'It closes until next year.',
            ],
            ends: 'When the four are in.',
          },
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
      line: 'It is somewhere.',
      how: {
        steps: [
          { text: 'Dan takes a picture of the glove that he lost.', do: 'glove' },
          'If there is no picture on the last day, he loses.',
        ],
        ends: 'On the last day.',
      },
      audience: ['dan'],
      slots: [{ key: 'glove', label: 'the glove', media: 'photo' }],
      outcome: { none: 'No glove.', some: 'There it was.' },
    },
  ],
  series: [{ key: 'statues', title: ['LIVING STATUES'] }],
  collage: { after: 'letter', line: 'Not yet.' },
};
