import AxeBuilder from '@axe-core/playwright';
import { expect, test } from './phone';

const PAGES = [
  '',
  'reto/question',
  'reto/statue2',
  'reto/hat',
  'contador',
  'album',
  'collage',
  'yo',
  'taller',
  'entrar',
  'instalar',
  'nowhere',
];

for (const path of PAGES) {
  test(`${path || 'the menu'} fits in a phone and can be read by everybody`, async ({
    page,
    phone,
  }) => {
    await phone.control('03');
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
  await expect(phone.page.locator('app-menu')).toBeVisible();
});

test('whoever does not want movement does not have it', async ({ page, phone }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await phone.open();
  const figure = page.locator('app-menu app-drawing svg').first();
  const before = await figure.innerHTML();
  await page.waitForTimeout(600);
  expect(await figure.innerHTML()).toBe(before);
});
