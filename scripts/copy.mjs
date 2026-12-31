// Brings a whole game to this computer: what has happened, and every photo and video.
//   npm run copy -- --server https://….supabase.co --key sb_publishable_… --code 12345678 --to ../private/copies
// The code is the one that the app shows to the host to come in from another phone. It works once.
// To go back to a copy: npm run fill -- send … --state <folder>/state.json
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { modelsOf } from '../supabase/functions/_shared/game/plan.ts';

const { values } = parseArgs({
  options: {
    server: { type: 'string' },
    key: { type: 'string' },
    code: { type: 'string' },
    to: { type: 'string', default: 'copies' },
  },
});
const { server, key, code } = values;
if (!server || !key || !code) throw new Error('It needs --server, --key and --code.');

async function post(path, body, token) {
  const response = await fetch(`${server}${path}`, {
    method: 'POST',
    headers: {
      apikey: key,
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body),
  });
  const answer = await response.json();
  if (!response.ok) throw new Error(`${response.status}: ${JSON.stringify(answer)}`);
  return answer;
}

const { pass } = await post('/functions/v1/game', { do: 'enter', secret: code.replace(/\D/g, '') });
const { access_token: token } = await post('/auth/v1/verify', { type: 'email', token_hash: pass });
const { copy } = await post('/functions/v1/game', { do: 'export' }, token);

const day = new Date().toISOString().slice(0, 16).replaceAll(':', '-');
const folder = resolve(values.to, day);
mkdirSync(join(folder, 'files'), { recursive: true });
writeFileSync(join(folder, 'content.json'), JSON.stringify(copy.content));
writeFileSync(join(folder, 'state.json'), JSON.stringify(copy.state));

let bytes = 0;
const missing = [];
for (const [name, address] of Object.entries(copy.files)) {
  const response = await fetch(address);
  if (!response.ok) {
    missing.push(name);
    continue;
  }
  const data = Buffer.from(await response.arrayBuffer());
  bytes += data.length;
  writeFileSync(join(folder, 'files', name), data);
}
const expected = Object.keys(copy.state.entries).length * 2 + modelsOf(copy.content).length;
console.log(
  `${folder}\n${Object.keys(copy.files).length} files of ${expected}, ${(bytes / 1048576).toFixed(1)} MB.`,
);
if (missing.length > 0 || Object.keys(copy.files).length < expected) {
  console.error(`Some files are missing: ${missing.join(', ')}`);
  process.exit(1);
}
