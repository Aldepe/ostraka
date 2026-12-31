import { expect, test as base, type Page } from '@playwright/test';

type Chosen = string | { name: string; mimeType: string; buffer: Buffer };

/** The demo with the invented game of the tests: Ada is the host and nobody counts Ben. */
export class Phone {
  constructor(readonly page: Page) {}

  async open(): Promise<void> {
    // The menu to share is of the system and a test cannot touch it. Without it, the files are downloaded.
    await this.page.addInitScript(() => {
      Object.defineProperty(navigator, 'canShare', { value: undefined, configurable: true });
    });
    await this.page.goto('/');
    await expect(this.page.locator('app-home nav')).toBeVisible();
  }

  /** Presses something in the controls of the demo. */
  async control(name: string): Promise<void> {
    const controls = this.page.locator('app-demo-bar .controls');
    await this.page.locator('app-demo-bar .fold').click();
    await controls.getByRole('button', { name, exact: true }).click();
    await this.page.locator('app-demo-bar .fold').click();
    await expect(controls).toBeHidden();
  }

  /** Chooses a file for a slot, as the camera of the phone would leave it. */
  async choose(slot: string | RegExp, file: Chosen = 'public/icons/180.png'): Promise<void> {
    const [chooser] = await Promise.all([
      this.page.waitForEvent('filechooser'),
      this.page.getByRole('button', { name: slot }).first().click(),
    ]);
    await chooser.setFiles(file);
  }

  /** Goes in by one of the buttons of the menu. */
  async goTo(title: string): Promise<void> {
    await this.button(title).click();
    await expect(this.page.locator('app-home')).toHaveCount(0);
  }

  async back(): Promise<void> {
    await this.page.getByRole('link', { name: 'menú', exact: true }).click();
    await expect(this.page.locator('app-home')).toBeVisible();
  }

  /** The button of the menu that has this name. */
  button(title: string) {
    return this.page
      .locator('app-home nav a')
      .filter({ has: this.page.getByRole('img', { name: title, exact: true }) });
  }

  /** Chooses a picture for a slot and sends it, with or without something written under it. */
  async send(slot: string | RegExp, title?: string): Promise<void> {
    await this.choose(slot);
    if (title) await this.page.getByLabel('Título, si quieres').fill(title);
    await this.page.getByRole('button', { name: 'subir', exact: true }).click();
    await expect(this.page.getByText('subido', { exact: true })).toBeVisible();
  }
}

/** Everything that the page complains about makes the test fail, even if it looks right. */
export const test = base.extend<{ phone: Phone; complaints: string[] }>({
  complaints: [
    async ({ page }, use) => {
      const complaints: string[] = [];
      page.on('pageerror', (error) => complaints.push(error.message));
      page.on('console', (message) => {
        if (message.type() === 'error') complaints.push(message.text());
      });
      await use(complaints);
      expect(complaints).toEqual([]);
    },
    { auto: true },
  ],
  phone: async ({ page }, use) => {
    const phone = new Phone(page);
    await phone.open();
    await use(phone);
  },
});

export { expect };
