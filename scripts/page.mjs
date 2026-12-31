// Writes in the page what depends on where it is going to live. It goes before the build:
//   node scripts/page.mjs https://somebody.github.io/ostraka/
import { readFileSync, writeFileSync } from 'node:fs';

const PAGE = 'src/index.html';
/**
 * What the page can load and from where. It is usually said in the headers, but a host that only keeps files
 * does not let anybody choose them. The styles of the components are written by Angular in the page.
 */
const RULES = [
  "default-src 'none'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "font-src 'self'",
  "img-src 'self' data: blob: https://*.supabase.co",
  'media-src blob: https://*.supabase.co',
  "connect-src 'self' https://*.supabase.co wss://*.supabase.co",
  "manifest-src 'self'",
  "worker-src 'self'",
  "base-uri 'self'",
  "form-action 'none'",
];

const web = new URL(process.argv[2]);
const change = (text, before, after) => {
  if (!text.includes(before)) throw new Error(`The page does not have ${before}.`);
  return text.replace(before, () => after);
};

let page = readFileSync(PAGE, 'utf8');
const first = '<meta charset="utf-8" />';
const rules = `<meta http-equiv="Content-Security-Policy" content="${RULES.join('; ')}" />`;
page = change(page, first, `${first}\n    ${rules}`);
// The picture of a link is only shown when its address is whole.
page = change(page, 'content="preview.png"', `content="${new URL('preview.png', web)}"`);
writeFileSync(PAGE, page);
