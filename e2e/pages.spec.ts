import AxeBuilder from '@axe-core/playwright';
import { expect, test } from './phone';

const VOTE = 'Todos entregan y toca votar';
/** Where, on which day, and what happens before looking. */
const PAGES: [path: string, day: string, moment?: string][] = [
  ['', '04'],
  ['dia/1', '04'],
  ['dia/2', '02'],
  ['dia/2', '02', VOTE],
  ['dia/2', '04'],
  ['dia/4', '04'],
  ['dia/4', '04', VOTE],
  ['serie/statues', '04'],
  ['reto/glove', '04'],
  ['contador', '04'],
  ['album', '04'],
  ['collage', '04'],
  ['resolver/parcel', '04'],
  ['resolver/parcel', '04', VOTE],
  ['yo', '04'],
  ['taller', '04'],
  ['entrar', '04'],
  ['instalar', '04'],
  ['nowhere', '04'],
];

for (const [path, day, moment] of PAGES) {
  test(`${path || 'the menu'} on the day ${day}${moment ? ', with a vote,' : ''} fits in a phone and can be read by everybody`, async ({
    page,
    phone,
  }) => {
    await phone.control(day);
    if (moment) await phone.control(moment);
    await page.goto(`/#/${path}`);
    await expect(page.locator('main app-band').first()).toBeVisible();
    for (const width of [320, 393, 430]) {
      await page.setViewportSize({ width, height: 852 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
        width,
      );
    }
    const { violations } = await new AxeBuilder({ page }).exclude('app-demo-bar').analyze();
    expect(violations.map(({ id, nodes }) => `${id}: ${nodes[0].html.slice(0, 120)}`)).toEqual([]);
  });
}

test('an address that does not exist says so', async ({ page, phone }) => {
  await page.goto('/#/nowhere');
  await expect(page.getByRole('img', { name: '404' })).toBeVisible();
  await page.getByRole('link', { name: 'ir al menú' }).click();
  await expect(phone.page.locator('app-home')).toBeVisible();
});

test('whoever does not want movement does not have it', async ({ page, phone }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await phone.open();
  const figure = page.locator('app-home app-drawing svg').first();
  const before = await figure.innerHTML();
  await page.waitForTimeout(600);
  expect(await figure.innerHTML()).toBe(before);
});
