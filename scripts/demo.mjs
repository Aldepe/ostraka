// Puts the whole app, with some content, in one page that opens without a server or a network:
//   npm run demo -- --content ../somewhere/content.mjs --pictures ../somewhere/pictures.mjs --out demo.html
// Without a content it plays the invented game of the tests.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';

const { values } = parseArgs({
  options: {
    content: { type: 'string' },
    pictures: { type: 'string' },
    out: { type: 'string', default: 'dist/demo.html' },
    reuse: { type: 'boolean', default: false },
  },
});
const load = async (path) => (path ? await import(pathToFileURL(resolve(path)).href) : {});

if (!values.reuse) {
  execFileSync(
    process.execPath,
    ['node_modules/@angular/cli/bin/ng.js', 'build', '--configuration', 'demo'],
    { stdio: 'inherit' },
  );
}

const root = 'dist/demo/browser';
const read = (name) => readFileSync(join(root, name));
const css = String(read('styles.css')).replace(
  /url\("?\.?\/?(media\/[^)"]+)"?\)/g,
  (_, name) => `url(data:font/woff2;base64,${read(name).toString('base64')})`,
);
const { default: content } = await load(values.content);
const { pictures, videos, titles } = await load(values.pictures);
// A closing tag inside a string would end the script before its time.
const inside = (text) => text.replaceAll('</', '<\\/');
const own = content
  ? `<script>globalThis.ostraka=${inside(JSON.stringify({ content, pictures, videos, titles }))}</script>`
  : '';

const page = String(read('index.html'))
  .replace(/<link rel="stylesheet"[^>]*>/, () => `<style>${css}</style>`)
  .replace(/<link rel="(?:manifest|icon|apple-touch-icon)"[^>]*>/g, '')
  .replace(/<link rel="modulepreload"[^>]*>/g, '')
  // Opened as a file, the address of the page has to stay as it is.
  .replace(/<base [^>]*>/, '')
  .replace(
    /<script src="main\.js"[^>]*><\/script>/,
    () => `${own}<script type="module">${inside(String(read('main.js')))}</script>`,
  );
if (/<script src=|<link rel="stylesheet"|<base /.test(page))
  throw new Error('Something was left out of the page.');
writeFileSync(resolve(values.out), page);
console.log(`${values.out}: ${Math.round(page.length / 1024)} kB`);
