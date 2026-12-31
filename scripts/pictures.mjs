// Draws the icons and the picture that a chat shows with the link, with the same strokes as the app.
// They are kept in the repository: it only has to be run again when they change. It uses the browser of the PC.
import { chromium } from '@playwright/test';
import { build } from 'esbuild';
import { writeFileSync } from 'node:fs';

const entry = `
import { BANDS } from './src/app/draw/bands';
import { lettering } from './src/app/draw/letters';
import { drawScene } from './src/app/draw/scene';
Object.assign(globalThis, { BANDS, lettering, drawScene });
`;
const { outputFiles } = await build({
  stdin: { contents: entry, resolveDir: '.', loader: 'ts' },
  bundle: true,
  write: false,
  format: 'iife',
  tsconfig: 'tsconfig.json',
});

const JAR = `<g fill="#190d08"><path d="M-9,-50H9L7,-42C20,-36 23,-20 9,-4L10,0H-10L-9,-4C-23,-20-20,-36-7,-42Z"/>
<path d="M-8,-47C-19,-49-21,-38-14,-34M8,-47C19,-49 21,-38 14,-34" fill="none" stroke="#190d08" stroke-width="3.4"/></g>
<path d="M-16.700,-29H16.700M-16.500,-15H16.500" stroke="#d9722b" stroke-width="1.700"/>
<path d="M-15,-17.500l3.750,-9l3.750,9l3.750,-9l3.750,9l3.750,-9l3.750,9l3.750,-9l3.750,9" fill="none" stroke="#d9722b" stroke-width="1.500"/>`;
const icon = (room) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path fill="#d9722b" d="M0,0H100V100H0Z"/><g transform="translate(50,${50 + 25 * room}) scale(${room})">${JAR}</g></svg>`;

const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL ?? 'msedge' });
const page = await browser.newPage();
async function shoot(path, width, height, html) {
  await page.setViewportSize({ width, height });
  await page.setContent(`<style>*{margin:0}svg{display:block}</style>${html}`);
  if (html.includes('data-card')) {
    await page.addScriptTag({ content: outputFiles[0].text });
    await page.evaluate(() => {
      const NS = 'http://www.w3.org/2000/svg';
      const make = (name, attributes, parent) => {
        const made = document.createElementNS(NS, name);
        for (const [key, value] of Object.entries(attributes)) made.setAttribute(key, value);
        parent.append(made);
        return made;
      };
      const card = document.querySelector('[data-card]');
      const band = (name, y, height, times) => {
        const tile = BANDS[name];
        for (let i = 0; i < times; i++) {
          const g = make(
            'g',
            {
              transform: `translate(${(i * 1200) / times},${y}) scale(${1200 / times / tile.width},${height / tile.height})`,
            },
            card,
          );
          for (const { d, w } of tile.strokes)
            make('path', { d, 'stroke-width': w, stroke: '#190d08', fill: 'none' }, g);
          for (const d of tile.fills) make('path', { d, fill: '#190d08' }, g);
        }
      };
      make('path', { d: 'M0,0H1200V630H0Z', fill: '#d9722b' }, card);
      band('meander', 0, 54, 30);
      band('rays', 556, 74, 40);
      const { paths, width } = lettering(['OSTRAKA']);
      const k = 15;
      const g = make(
        'g',
        {
          transform: `translate(${600 - ((width - 2.8) * k) / 2},96) scale(${k})`,
          fill: 'none',
          stroke: '#190d08',
          'stroke-width': 1.5,
          'stroke-linecap': 'round',
          'stroke-linejoin': 'round',
        },
        card,
      );
      for (const d of paths) make('path', { d }, g);
      const scene = make(
        'svg',
        {
          x: 170,
          y: 246,
          width: 860,
          height: 316,
          style: 'color:#190d08;--ground:#d9722b;--accent:#7c1d2b;--light:#f8e9cf',
        },
        card,
      );
      const figures = [
        { k: 'figure', x: 48, clip: 'walk', right: 'suitcase', wear: ['coat', 'scarf'] },
        { k: 'figure', x: 116, clip: 'selfie', right: 'phone', wear: ['glasses'] },
        { k: 'jar', x: 190, y: 104, s: 1.7 },
        { k: 'figure', x: 262, clip: 'cheer', dir: -1, wear: ['laurel'] },
        { k: 'figure', x: 330, clip: 'photograph', dir: -1, right: 'camera' },
      ];
      drawScene(scene, { w: 380, items: figures })(0.4);
    });
  }
  await page.screenshot({ path });
  console.log(path);
}

const full = (svg) => svg.replace('<svg ', '<svg width="100%" height="100%" ');
await shoot('public/icons/180.png', 180, 180, full(icon(1.5)));
await shoot('public/icons/192.png', 192, 192, full(icon(1.5)));
await shoot('public/icons/512.png', 512, 512, full(icon(1.5)));
// Android cuts this one with the shape it likes, so it leaves more room around.
await shoot('public/icons/maskable.png', 512, 512, full(icon(1.15)));
await shoot(
  'public/preview.png',
  1200,
  630,
  '<svg data-card width="1200" height="630" viewBox="0 0 1200 630"></svg>',
);
await browser.close();
writeFileSync('public/favicon.svg', icon(1.6));
