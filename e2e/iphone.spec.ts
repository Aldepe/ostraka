import type { Locator, Page } from '@playwright/test';
import { expect, test, type Phone } from './phone';

/** What an iPhone does in its own way. Here it is acted out, because no test has one in its hand. */

const CLAY = [217, 114, 43];
const GLAZE = [25, 13, 8];

/** A photo taken with the phone upright: it is kept lying down, with a note that says how to turn it. */
async function upright(page: Page): Promise<Buffer> {
  const plain = await page.evaluate(async () => {
    const canvas = document.createElement('canvas');
    [canvas.width, canvas.height] = [120, 80];
    const g = canvas.getContext('2d')!;
    g.fillStyle = '#d9722b';
    g.fillRect(0, 0, 60, 80);
    g.fillStyle = '#190d08';
    g.fillRect(60, 0, 60, 80);
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', 0.95));
    return [...new Uint8Array(await blob!.arrayBuffer())];
  });
  const note = '4578696600004d4d002a00000008000101120003000000010006000000000000';
  const turn = Buffer.from(
    `ffe1${(note.length / 2 + 2).toString(16).padStart(4, '0')}${note}`,
    'hex',
  );
  return Buffer.concat([Buffer.from(plain.slice(0, 2)), turn, Buffer.from(plain.slice(2))]);
}

/** The colour of an image at some place of it, from 0 to 1. */
const colourAt = (image: Locator, x: number, y: number) =>
  image.evaluate(
    (element: HTMLImageElement, [x, y]) => {
      const canvas = document.createElement('canvas');
      [canvas.width, canvas.height] = [element.naturalWidth, element.naturalHeight];
      const g = canvas.getContext('2d')!;
      g.drawImage(element, 0, 0);
      return [...g.getImageData(x * canvas.width, y * canvas.height, 1, 1).data].slice(0, 3);
    },
    [x, y],
  );

const isLike = (colour: number[], other: number[]) =>
  colour.every((part, i) => Math.abs(part - other[i]) < 24);

/** In front of the button that records the answer of the third day. */
async function toRecord(page: Page, phone: Phone): Promise<void> {
  await phone.control('03');
  await phone.goTo('JUEGO DEL DÍA');
  await page.getByRole('button', { name: /toca para ver/ }).click();
}

const look = (page: Page) => page.getByRole('img', { name: 'Lo que vas a subir' });

test('a photo taken with the phone upright is not left lying down', async ({ page, phone }) => {
  await phone.goTo('JUEGO DEL DÍA');
  await phone.choose('adjuntar the copy', {
    name: 'IMG_0001.JPG',
    mimeType: 'image/jpeg',
    buffer: await upright(page),
  });
  await expect(look(page)).toBeVisible();
  const [wide, tall] = await look(page).evaluate((image: HTMLImageElement) => [
    image.naturalWidth,
    image.naturalHeight,
  ]);
  expect([wide, tall]).toEqual([80, 120]);
  expect(isLike(await colourAt(look(page), 0.5, 0.2), CLAY)).toBe(true);
  expect(isLike(await colourAt(look(page), 0.5, 0.8), GLAZE)).toBe(true);
});

test('a photo opens also in a phone that does not know the quick way', async ({ page, phone }) => {
  await page.evaluate(() => {
    window.createImageBitmap = () => Promise.reject(new TypeError('from-image'));
  });
  await phone.goTo('JUEGO DEL DÍA');
  await phone.send('adjuntar the copy');
});

test('a video is sent with a picture of it', async ({ page, phone }) => {
  await toRecord(page, phone);
  await phone.choose('grabar your answer', 'e2e/files/clip.webm');
  await expect(look(page)).toBeVisible();
  expect(isLike(await colourAt(look(page), 0.5, 0.1), CLAY)).toBe(true);
  await page.getByRole('button', { name: 'subir', exact: true }).click();
  await expect(page.getByText('subido', { exact: true })).toBeVisible();
  // It may wait for a touch to start, and meanwhile its picture is in front.
  await page.locator('app-boxes app-picture').click();
  await expect(page.locator('dialog video')).toHaveAttribute('poster', /^blob:/);
});

test('a video is sent also when the phone saves battery and does not paint it', async ({
  page,
  phone,
}) => {
  await page.evaluate(() => {
    const make = document.createElement.bind(document) as (tag: string) => HTMLElement;
    document.createElement = (tag: string) => {
      const made = make(tag);
      if (made instanceof HTMLVideoElement) {
        made.play = () => Promise.reject(new DOMException('', 'NotAllowedError'));
        for (const event of ['loadeddata', 'canplay', 'seeked'])
          made.addEventListener(event, (told) => told.stopImmediatePropagation());
      }
      return made;
    };
  });
  await toRecord(page, phone);
  await phone.choose('grabar your answer', 'e2e/files/clip.webm');
  await page.getByRole('button', { name: 'subir', exact: true }).click();
  await expect(page.getByText('subido', { exact: true })).toBeVisible();
});

test('a link is copied within the touch that asks for it', async ({ page, phone }) => {
  await page.evaluate(() => {
    let isTouched = false;
    addEventListener(
      'click',
      () => {
        isTouched = true;
        setTimeout(() => (isTouched = false));
      },
      { capture: true },
    );
    const keep = async (text: () => Promise<string>) => {
      if (!isTouched) throw new DOMException('', 'NotAllowedError');
      document.body.dataset['copied'] = await text();
    };
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: (text: string) => keep(() => Promise.resolve(text)),
        write: ([item]: ClipboardItem[]) =>
          keep(async () => (await item.getType('text/plain')).text()),
      },
    });
  });
  await phone.page.goto('/#/taller');
  await page.getByRole('button', { name: 'Ben' }).click();
  await expect(page.getByRole('button', { name: 'Ben' })).toContainText('copiado');
  await expect(page.locator('body')).toHaveAttribute('data-copied', /#\/entrar\/demo$/);
});

test('the collage is shared with a second touch when the first one is forgotten', async ({
  page,
  phone,
}) => {
  await phone.control('05');
  await phone.control('Acabar el viaje');
  await page.getByRole('link', { name: 'collage final' }).click();
  await page.evaluate(() => {
    let times = 0;
    Object.defineProperties(navigator, {
      canShare: { value: () => true },
      share: {
        value: async ({ files }: { files: File[] }) => {
          if (times++ === 0) throw new DOMException('', 'NotAllowedError');
          document.body.dataset['shared'] = files[0].name;
        },
      },
    });
  });
  const keep = page.getByRole('button', { name: 'guardar el collage' });
  await keep.click();
  await expect(page.getByText('ya está. toca otra vez')).toBeVisible();
  await keep.click();
  await expect(page.locator('body')).toHaveAttribute('data-shared', 'collage.jpg');
});
