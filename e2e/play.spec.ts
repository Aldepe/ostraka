import { expect, test } from './phone';

test('a day is played from the card to the result, one step after another', async ({
  page,
  phone,
}) => {
  await phone.control('02');
  await expect(page.locator('app-main')).toContainText('Look at who you got');
  await phone.goTo('A DOOR LIKE YOU');
  const here = page.locator('app-steps .here');

  await here.getByRole('button', { name: 'see who' }).click();
  await expect(page.locator('app-secret').getByRole('img', { name: /BEN|CLEO|DAN/ })).toBeVisible();
  await page.getByRole('button', { name: 'taparlo' }).click();

  await expect(here).toContainText('Find a door');
  await phone.choose(/subir foto/);
  await expect(page.getByText('¿Quién sale?')).toBeVisible();
  await page.getByRole('button', { name: 'Ben', exact: true }).click();
  await page.getByRole('button', { name: 'subir', exact: true }).click();
  await expect(page.getByText('subido', { exact: true }).first()).toBeVisible();
  await expect(page.locator('app-place app-picture img')).toBeVisible();
  await expect(here).toHaveCount(0);
  await expect(page.getByText('falta lo de Ben, Cleo y Dan')).toBeVisible();

  await phone.control('Todos entregan y toca votar');
  await here.getByRole('link', { name: 'votar' }).click();
  await expect(page.getByText('es la tuya, no vale')).toBeVisible();
  await page
    .getByRole('button', { name: /elegir/ })
    .first()
    .click();
  await page.getByRole('button', { name: 'votar', exact: true }).click();
  await expect(page.getByText('falta el voto de Ben, Cleo y Dan')).toBeVisible();

  await phone.control('Todos votan: ver el resultado');
  await expect(page.locator('app-result')).toContainText(/voto/);
});

test('every challenge explains how it is played', async ({ page, phone }) => {
  for (const day of ['01', '02', '03', '04', '05']) {
    await phone.control(day);
    const links = page.locator('app-menu a[href*="/reto/"]');
    await expect(links.first()).toBeVisible();
    const addresses = await links.evaluateAll((all) => all.map((one) => one.getAttribute('href')));
    for (const address of addresses) {
      await page.goto(`/${address?.replace(/^.*#/, '#')}`);
      await expect(page.locator('app-steps li').nth(1)).toBeVisible();
      await expect(page.getByText('Se acaba')).toBeVisible();
      await phone.back();
    }
  }
});

test('the menu says who has something to do', async ({ page, phone }) => {
  const statues = phone.option('LIVING STATUES');
  await expect(statues).toContainText('esperando a Cleo y Dan');
  await phone.control('Cleo');
  await expect(statues).toContainText('te toca');
  await phone.goTo('LIVING STATUES');
  await expect(page.locator('app-roles .mine')).toContainText('Tú. The one in front.');
  await phone.choose(/subir foto/);
  await page.getByRole('button', { name: 'subir', exact: true }).click();
  await expect(page.getByText('la original')).toBeVisible();
  await expect(page.getByText('la vuestra')).toBeVisible();
  // Now it is the turn of the other two.
  await phone.back();
  await phone.control('Ada');
  await expect(statues).toContainText('te toca');
  await phone.goTo('LIVING STATUES');
  await page.getByRole('button', { name: '8', exact: true }).click();
  await expect(page.getByText('nota media: 8')).toBeVisible();
  await phone.control('02');
  await phone.goTo('LIVING STATUES');
  await expect(page.locator('app-past')).toContainText('the dancers');
});

test('nobody passes to the next day without voting', async ({ page, phone }) => {
  await phone.control('02');
  await phone.control('Todos entregan y toca votar');
  await phone.control('La mañana siguiente, sin haber votado');
  await expect(page.locator('app-main')).toContainText('se abre cuando votes lo de antes');
  await page
    .getByRole('link', { name: /antes de nada, vota/ })
    .first()
    .click();
  await expect(page).toHaveURL(/votar/);
});

test('the counter is pressed by everybody but the one it counts', async ({ page, phone }) => {
  const total = page.locator('.count').getByRole('img');
  const more = page.getByRole('button', { name: '+1 umbrella' });
  await expect(total).toHaveAccessibleName('0');
  await more.click();
  await expect(total).toHaveAccessibleName('1');
  // Twice in a row is the same word heard by two.
  await more.click();
  await expect(page.getByText('esa ya la ha apuntado otro')).toBeVisible();
  await expect(total).toHaveAccessibleName('1');
  await phone.goTo('UMBRELLAS');
  await expect(page.locator('app-counter li').first()).toContainText('Ada');
  await expect(more).toBeVisible();
  await phone.control('Ben');
  await expect(more).toHaveCount(0);
});

test('a card is only for its owner', async ({ page, phone }) => {
  await phone.goTo('ODD WORDS');
  await page.getByRole('button', { name: 'see my words' }).click();
  const mine = await page.locator('app-secret').innerText();
  await phone.control('Cleo');
  await expect(page.locator('.turned')).toHaveCount(0);
  await page.getByRole('button', { name: 'see my words' }).click();
  await expect(page.locator('app-secret')).not.toHaveText(mine);
});

test('whoever is in a photo can remove it, asking twice', async ({ page, phone }) => {
  await phone.control('02');
  await phone.goTo('A DOOR LIKE YOU');
  await phone.choose(/subir foto/);
  await page.getByRole('button', { name: 'subir', exact: true }).click();
  await page.locator('app-place app-picture').click();
  await page.getByRole('button', { name: 'borrar' }).click();
  await page.getByRole('button', { name: /sí, borrarla/ }).click();
  await expect(page.getByText('borrada')).toBeVisible();
  await expect(page.getByRole('button', { name: /subir foto/ })).toBeVisible();
});

test('a file that is not a photo is explained and not sent', async ({ page, phone }) => {
  await phone.control('02');
  await phone.goTo('A DOOR LIKE YOU');
  const [chooser] = await Promise.all([
    page.waitForEvent('filechooser'),
    page.getByRole('button', { name: /subir foto/ }).click(),
  ]);
  await chooser.setFiles({
    name: 'photo.png',
    mimeType: 'image/png',
    buffer: Buffer.from('nothing'),
  });
  await expect(page.getByText('No puedo abrir ese archivo')).toBeVisible();
});

test('the collage is a secret until the end, and then it can be kept', async ({ page, phone }) => {
  await phone.control('05');
  await expect(phone.option('COLLAGE FINAL')).toContainText('es secreto hasta el final');
  await phone.goTo('COLLAGE FINAL');
  await expect(page.getByText('Not yet.')).toBeVisible();
  await expect(page.locator('canvas')).toHaveCount(0);

  await phone.control('Acabar el viaje');
  await page.getByRole('link', { name: /ya lo podéis destapar/ }).click();
  const [collage] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'guardar el collage' }).click(),
  ]);
  expect(collage.suggestedFilename()).toBe('collage.jpg');
});
