import { expect, test } from './phone';

test('the menu has one button for the day and one for each game of somebody', async ({
  page,
  phone,
}) => {
  await expect(page.locator('app-home nav a')).toHaveCount(4);
  await expect(phone.button('JUEGO DEL DÍA')).toContainText('Te toca');
  await phone.goTo('CLEO AND DAN');
  await expect(page.getByRole('img', { name: 'LIVING STATUES' })).toBeVisible();
  await phone.back();
  await phone.goTo('DAN');
  await expect(page.getByRole('img', { name: 'THE LOST GLOVE' })).toBeVisible();
  await phone.back();
  await phone.goTo('BEN');
  await expect(page.getByRole('img', { name: 'UMBRELLAS' })).toBeVisible();
});

test('a day is played from the card to the result', async ({ page, phone }) => {
  await phone.control('02');
  await phone.goTo('JUEGO DEL DÍA');
  // There is nothing else to press until the card has been seen.
  await expect(page.locator('app-play').getByRole('button')).toHaveCount(1);
  await page.getByRole('button', { name: /toca para ver/ }).click();
  await expect(
    page.locator('app-secret').getByRole('img', { name: /^(BEN|CLEO|DAN)$/ }),
  ).toBeVisible();

  await phone.send('adjuntar the door', 'look at this');
  await expect(page.locator('app-boxes app-picture img')).toBeVisible();
  await expect(page.locator('app-friends .done')).toHaveCount(1);

  await phone.control('Todos entregan y toca votar');
  await page.locator('app-ballot li', { hasText: 'Ben' }).getByRole('button').click();
  await page.getByRole('button', { name: 'votar esta' }).click();
  await expect(page.getByText('votado. faltan los demás')).toBeVisible();
  await expect(page.locator('app-ballot .mine')).toContainText('tu voto');

  await phone.control('Todos votan: ver el resultado');
  await expect(page.locator('app-result')).toContainText(/voto/);
});

test('every game fits in one sentence', async ({ page, phone }) => {
  for (const day of ['01', '02', '03', '04', '05']) {
    await phone.control(day);
    await phone.goTo('JUEGO DEL DÍA');
    const say = await page.locator('app-play > p').first().innerText();
    expect(say.length).toBeGreaterThan(20);
    expect(say.length).toBeLessThanOrEqual(110);
    await phone.back();
  }
});

test('the picture of the day is a picture and a button', async ({ page, phone }) => {
  await phone.goTo('JUEGO DEL DÍA');
  const copy = page.locator('app-copy');
  expect((await copy.innerText()).trim()).toBe('adjuntar the copy');
  await phone.send('adjuntar the copy', 'it was colder than it looks');
  await expect(copy.locator('app-picture')).toHaveCount(2);
  await expect(copy).toContainText('it was colder than it looks');
  await expect(copy.getByRole('button', { name: 'adjuntar the copy' })).toHaveCount(0);
});

test('two of them copy a picture and the other two give a mark', async ({ page, phone }) => {
  await phone.control('Cleo');
  await phone.goTo('CLEO AND DAN');
  await phone.send('adjuntar the copy');
  await phone.back();
  await phone.control('Ada');
  await expect(phone.button('CLEO AND DAN')).toContainText('Te toca');
  await phone.goTo('CLEO AND DAN');
  await page.getByRole('button', { name: '8', exact: true }).click();
  await expect(page.getByText('nota: 8')).toBeVisible();
  // The one of the day before is still at hand.
  await phone.control('02');
  await phone.goTo('CLEO AND DAN');
  await page.getByRole('button', { name: 'lunes 1' }).click();
  await expect(page.getByText(/^nota: /)).toBeVisible();
});

test('nobody passes to the next day without voting', async ({ page, phone }) => {
  await phone.control('02');
  await phone.control('Todos entregan y toca votar');
  await phone.control('La mañana siguiente, sin haber votado');
  await phone.goTo('VOTA LO DE AYER');
  await expect(page).toHaveURL(/dia\/2/);
  await expect(page.locator('app-ballot')).toBeVisible();
  await page.getByRole('link', { name: 'El día siguiente' }).click();
  await expect(page.getByText('antes, vota lo del otro día')).toBeVisible();
});

test('the counter is pressed as many times as somebody wants', async ({ page, phone }) => {
  await phone.goTo('BEN');
  const more = page.getByRole('button', { name: '+1 umbrella' });
  for (let i = 1; i <= 6; i++) {
    await more.click();
    await expect(
      page.locator('app-counter').getByRole('img', { name: String(i), exact: true }),
    ).toBeVisible();
  }
  await phone.back();
  await expect(phone.button('BEN').getByRole('img', { name: '6', exact: true })).toBeVisible();
  // Another one who heard the last one does not count it again.
  await phone.control('Cleo');
  await phone.goTo('BEN');
  await more.click();
  await expect(page.getByText('esa ya la ha apuntado otro')).toBeVisible();
  await phone.control('Ben');
  await expect(more).toHaveCount(0);
});

test('a card is only for its owner, and it is covered again', async ({ page, phone }) => {
  await phone.goTo('JUEGO DEL DÍA');
  const secret = page.locator('app-secret');
  await secret.getByRole('button').click();
  const mine = await secret.locator('ul').innerText();
  await phone.control('Cleo');
  await expect(secret.locator('ul')).toHaveCount(0);
  await secret.getByRole('button').click();
  await expect(secret.locator('ul')).not.toHaveText(mine);
});

test('pointing at somebody takes two touches', async ({ page, phone }) => {
  await phone.goTo('JUEGO DEL DÍA');
  await page.locator('app-secret').getByRole('button').click();
  await page.getByRole('button', { name: 'I caught you' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Dan' }).click();
  await expect(page.getByText('Dan, pillado')).toBeVisible();
});

test('somebody is voted by their name', async ({ page, phone }) => {
  await phone.control('02');
  await phone.control('Todos entregan y toca votar');
  await phone.goTo('JUEGO DEL DÍA');
  await page.locator('app-ballot li', { hasText: 'Ben' }).getByRole('button').click();
  await page.getByRole('button', { name: 'votar esta' }).click();
  // The others are still missing, and nobody waits for them.
  await expect(page.getByRole('button', { name: /THE HAT/ })).toContainText('te toca');
  await page.getByRole('button', { name: /THE HAT/ }).click();
  await page
    .getByRole('group', { name: 'A quién votas' })
    .getByRole('button', { name: 'Cleo' })
    .click();
  await page.getByRole('button', { name: 'votar a Cleo' }).click();
  await expect(page.getByText('votado. faltan los demás')).toBeVisible();
});

test('a story is read, opened with pictures and solved', async ({ page, phone }) => {
  await phone.control('04');
  await phone.goTo('JUEGO DEL DÍA');
  await page.locator('app-secret').getByRole('button').first().click();
  await page.getByRole('dialog').getByRole('button', { name: 'cerrar' }).click();
  await phone.send(/A clock/);
  await page.getByRole('button', { name: 'What was on the bench' }).click();
  await expect(page.getByRole('dialog')).toContainText(/thread/);
  await page.getByRole('dialog').getByRole('button', { name: 'cerrar' }).click();

  await phone.control('Todos entregan y toca votar');
  await page.getByRole('link', { name: 'resolver' }).click();
  await page.getByRole('radio').first().check();
  await page.getByRole('radio', { name: 'The red one' }).check();
  await page.getByRole('button', { name: 'responder' }).click();
  await expect(page.getByText('votado. faltan los demás')).toBeVisible();
  await phone.control('Todos votan: ver el resultado');
  await page.getByRole('button', { name: 'qué pasó' }).click();
  await expect(page.getByRole('dialog')).toContainText(/The bag was/);
});

test('what is closed for a year can be taken to the calendar', async ({ page, phone }) => {
  await phone.control('05');
  await phone.goTo('JUEGO DEL DÍA');
  await expect(page.getByRole('link', { name: 'apuntar en el calendario' })).toHaveCount(0);
  await phone.choose('grabar your letter', 'e2e/files/clip.webm');
  await page.getByRole('button', { name: 'subir', exact: true }).click();
  const link = page.getByRole('link', { name: 'apuntar en el calendario' });
  await expect(page.getByText('cerrado hasta el 1 de marzo de 2028')).toBeVisible();
  const day = await link.evaluate((a: HTMLAnchorElement) => fetch(a.href).then((r) => r.text()));
  expect(day).toContain('SUMMARY:the letter: ya se puede abrir');
  expect(day).toContain('DTSTART:20280301T120000');
});

test('a year later, what was closed is there to be seen', async ({ page, phone }) => {
  await phone.control('05');
  await phone.control('Los demás entregan lo suyo');
  await phone.goTo('JUEGO DEL DÍA');
  await phone.choose('grabar your letter', 'e2e/files/clip.webm');
  await page.getByRole('button', { name: 'subir', exact: true }).click();
  await expect(page.getByText('cerrado hasta el 1 de marzo de 2028')).toBeVisible();
  const letters = page.locator('app-play app-picture');
  await expect(letters).toHaveCount(0);

  await page.clock.setFixedTime(Date.now() + 365 * 86_400_000);
  await phone.control('Ben');
  await expect(page.getByText('cerrado hasta')).toHaveCount(0);
  await expect(letters).toHaveCount(4);
  await letters.first().click();
  await expect(page.getByRole('dialog').locator('video')).toBeVisible();
});

test('anybody can remove a photo, asking twice', async ({ page, phone }) => {
  await phone.goTo('JUEGO DEL DÍA');
  await phone.send('adjuntar the copy', 'not my best side');
  await phone.control('Dan');
  await page.locator('app-copy app-picture').nth(1).click();
  await expect(page.getByText('Ada: not my best side')).toBeVisible();
  await page.getByRole('button', { name: 'borrar' }).click();
  await page.getByRole('button', { name: /sí, borrar/ }).click();
  await expect(page.getByText('borrada')).toBeVisible();
  await expect(page.getByRole('button', { name: 'adjuntar the copy' })).toBeVisible();
});

test('a file that is not a photo is explained and not sent', async ({ page, phone }) => {
  await phone.goTo('JUEGO DEL DÍA');
  const [chooser] = await Promise.all([
    page.waitForEvent('filechooser'),
    page.getByRole('button', { name: 'adjuntar the copy' }).click(),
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
  await page.getByRole('link', { name: 'collage final' }).click();
  await expect(page.getByText('Not yet.')).toBeVisible();
  await expect(page.locator('canvas')).toHaveCount(0);

  await phone.control('Acabar el viaje');
  await page.getByRole('link', { name: 'collage final' }).click();
  const [collage] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'guardar el collage' }).click(),
  ]);
  expect(collage.suggestedFilename()).toBe('collage.jpg');
});
