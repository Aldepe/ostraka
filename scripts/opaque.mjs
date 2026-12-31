// Fails when a private word is about to enter the public repository.
// The list lives outside, one word per line: in the file of OSTRAKA_PRIVATE or, for the CI, in OSTRAKA_WORDS.
// That one goes in base64. GitHub hides each line of a secret in its logs, and the holes would tell the words.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const file = join(process.env.OSTRAKA_PRIVATE ?? join('..', 'ostraka-privado'), 'palabras.txt');
const packed = process.env.OSTRAKA_WORDS?.trim();
if (packed && Buffer.from(packed, 'base64').toString('base64') !== packed) {
  console.error('OSTRAKA_WORDS has to be in base64.');
  process.exit(1);
}
const source = packed
  ? Buffer.from(packed, 'base64').toString('utf8')
  : existsSync(file)
    ? readFileSync(file, 'utf8')
    : '';
const words = source
  .split(/\r?\n/)
  .map((line) => line.trim())
  .filter((line) => line && !line.startsWith('#'));

if (words.length === 0) {
  console.error('There is no list of private words: set OSTRAKA_WORDS or OSTRAKA_PRIVATE.');
  process.exit(process.env.OSTRAKA_WORDS_OPTIONAL ? 0 : 1);
}

const plain = (text) =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();
const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const pattern = new RegExp(
  `(?<![\\p{L}\\p{N}])(${words.map((word) => escape(plain(word))).join('|')})(?![\\p{L}\\p{N}])`,
  'gu',
);
const git = (...args) =>
  execFileSync('git', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });

const found = [];
const look = (where, text) => {
  plain(text)
    .split('\n')
    .forEach((line, i) => {
      // The word itself is not printed: the log of the CI is public too.
      if (line.search(pattern) >= 0) found.push(`${where}:${i + 1}`);
    });
};

const tracked = git('ls-files', '--cached', '--others', '--exclude-standard')
  .split('\n')
  .filter(Boolean);
for (const path of tracked) {
  look(`name of ${path}`, path);
  if (existsSync(path) && !/\.(png|jpg|ico|woff2)$/.test(path) && path !== 'package-lock.json')
    look(path, readFileSync(path, 'utf8'));
}
try {
  look('commit messages', git('log', '--format=%s%n%b'));
} catch {
  // There are no commits yet.
}

if (found.length > 0) {
  console.error(
    `Private words in ${found.length} places:\n${found.map((one) => `  ${one}`).join('\n')}`,
  );
  process.exit(1);
}
console.log(`Nothing private in ${tracked.length} files.`);
