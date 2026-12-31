import { expect, test as base, type Page } from '@playwright/test';

/** The demo with the invented game of the tests: Ada is the host and nobody counts Ben. */
export class Phone {
  constructor(readonly page: Page) {}

  async open(): Promise<void> {
    // The menu to share is of the system and a test cannot touch it. Without it, the files are downloaded.
    await this.page.addInitScript(() => {
      Object.defineProperty(navigator, 'canShare', { value: undefined });
    });
    await this.page.goto('/');
    await expect(this.page.locator('app-main')).toBeVisible();
  }

  /** Presses something in the controls of the demo. */
  async control(name: string): Promise<void> {
    const controls = this.page.locator('app-demo-bar .controls');
    if (!(await controls.isVisible())) await this.page.locator('app-demo-bar .fold').click();
    await controls.getByRole('button', { name, exact: true }).click();
    await this.page.locator('app-demo-bar .fold').click();
  }

  /** Chooses a file for a slot, as the camera of the phone would leave it. */
  async choose(slot: string | RegExp): Promise<void> {
    const [chooser] = await Promise.all([
      this.page.waitForEvent('filechooser'),
      this.page.getByRole('button', { name: slot }).first().click(),
    ]);
    await chooser.setFiles('public/icons/180.png');
  }

  /** Goes from the menu to one of its options, by the name that it has there. */
  async goTo(title: string): Promise<void> {
    await this.page
      .locator('main a')
      .filter({ has: this.page.getByRole('img', { name: title, exact: true }) })
      .first()
      .click();
    await expect(this.page.locator('app-menu')).toHaveCount(0);
  }

  async back(): Promise<void> {
    await this.page.getByRole('link', { name: 'menú', exact: true }).click();
    await expect(this.page.locator('app-menu')).toBeVisible();
  }

  /** The option of the menu that has this name. */
  option(title: string) {
    return this.page
      .locator('app-row')
      .filter({ has: this.page.getByRole('img', { name: title, exact: true }) });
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
