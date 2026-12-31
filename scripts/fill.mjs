// Puts a game in a server. It never needs its password: whoever can write SQL in the project lets it in.
//
//   npm run fill -- prepare --game <uuid> --players ada,ben --rehearsal --keep ../private/entry.json
//       makes the personal links and a key of one use, and prints the SQL that has to be run in the project
//   npm run fill -- send --server https://….supabase.co --content ../private/content.mjs --keep ../private/entry.json
//       checks the content and sends it with that key. With --seal, also the key of what is sealed, and with
//       --models, the folder that has the pictures to copy
//   npm run fill -- check --content ../private/content.mjs
import { createHash, randomBytes } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { check } from '../supabase/functions/_shared/game/check.ts';
import { modelsOf } from '../supabase/functions/_shared/game/plan.ts';

const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: {
    game: { type: 'string' },
    players: { type: 'string', default: '' },
    rehearsal: { type: 'boolean', default: false },
    keep: { type: 'string' },
    server: { type: 'string' },
    content: { type: 'string' },
    seal: { type: 'string' },
    models: { type: 'string' },
    state: { type: 'string' },
  },
});

const need = (name) => {
  if (!values[name]) throw new Error(`--${name} is missing.`);
  return values[name];
};
const traceOf = (secret) => createHash('sha256').update(secret).digest('hex');
const quote = (text) => `'${text.replaceAll("'", "''")}'`;

async function readContent() {
  const { default: content } = await import(pathToFileURL(resolve(need('content'))).href);
  const wrong = check(content);
  if (wrong.length > 0) throw new Error(wrong.join('\n'));
  const challenges = [...content.stages.flatMap((stage) => stage.challenges), ...content.standing];
  console.log(
    `${content.stages.length} days and ${challenges.length} challenges, all of them explained.`,
  );
  return content;
}

switch (positionals[0]) {
  case 'check':
    await readContent();
    break;

  case 'prepare': {
    const game = need('game');
    const players = values.players.split(',').filter(Boolean);
    const key = randomBytes(24).toString('base64url');
    const links = Object.fromEntries(
      players.map((player) => [player, randomBytes(24).toString('base64url')]),
    );
    writeFileSync(resolve(need('keep')), JSON.stringify({ game, key, links }, null, 2));
    const invites = players.map(
      (player) =>
        `(${quote(traceOf(links[player]))}, ${quote(game)}, ${quote(player)}, now() + interval '60 days')`,
    );
    console.log(`insert into game.games (id, rehearsal, content) values (${quote(game)}, ${values.rehearsal}, '{}') on conflict (id) do nothing;
insert into game.invites (secret, game, until) values (${quote(traceOf(key))}, ${quote(game)}, now() + interval '15 minutes');`);
    if (players.length > 0) {
      console.log(`insert into game.members (game, player) select ${quote(game)}, unnest(array[${players.map(quote).join(', ')}]) on conflict do nothing;
insert into game.invites (secret, game, player, until) values
${invites.join(',\n')};`);
    }
    break;
  }

  case 'send': {
    const { key } = JSON.parse(readFileSync(resolve(need('keep')), 'utf8'));
    const content = await readContent();
    // They are read before anything is sent, so a missing one stops everything in time.
    const models = new Map(
      modelsOf(content).map((path) => [path, readFileSync(join(resolve(need('models')), path))]),
    );
    const response = await fetch(`${need('server')}/functions/v1/game`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        do: 'fill',
        secret: key,
        content,
        seal: values.seal ? readFileSync(resolve(values.seal), 'utf8').trim() : null,
        ...(values.state ? { state: JSON.parse(readFileSync(resolve(values.state), 'utf8')) } : {}),
      }),
    });
    const { problem, faults, tickets = [] } = await response.json();
    if (!response.ok) throw new Error(`${response.status}: ${problem ?? faults?.join('\n')}`);
    for (const { path, ticket } of tickets) {
      const address = `${values.server}/storage/v1/object/upload/sign/media/${path}?token=${ticket}`;
      const sent = await fetch(address, {
        method: 'PUT',
        headers: {
          'Content-Type': 'image/jpeg',
          'Cache-Control': 'max-age=3600',
          'x-upsert': 'true',
        },
        body: models.get(path),
      });
      if (!sent.ok) throw new Error(`${path}: ${sent.status} ${await sent.text()}`);
    }
    console.log(`The game is in its place, with ${tickets.length} pictures to copy.`);
    break;
  }

  default:
    throw new Error('Say prepare, send or check.');
}
