import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { expect, test } from './phone';

test('the page that is sent by itself works without a server', async ({ page }, info) => {
  const file = info.outputPath('demo.html');
  execFileSync(process.execPath, ['scripts/demo.mjs', '--reuse', '--out', file]);
  await page.goto(pathToFileURL(resolve(file)).href);
  await page.locator('app-home nav a').first().click();
  await expect(page.locator('app-play')).toBeVisible();
  await page.goBack();
  await expect(page.locator('app-home')).toBeVisible();
});
