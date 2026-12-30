const { expect, test } = require('@playwright/test');
const { AxeBuilder } = require('@axe-core/playwright');
const { readFileSync } = require('node:fs');
const vueVersion = require('vue/package.json').version;

const paths = ['/', '/about/', '/projects/', '/blog/', '/infrastructure/', '/contact/',
  '/infrastructure/proxmox-node/', '/tags/', '/404.html', '/infrastructure/imaging-lab/',
  '/blog/verifying-my-phase-05-gpo-suite/', '/blog/tire-discounters-it-support/'];

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.route(`https://cdn.jsdelivr.net/npm/vue@${vueVersion}/dist/vue.esm-browser.prod.js`,
    (route) => route.fulfill({ contentType: 'text/javascript', headers: { 'Access-Control-Allow-Origin': '*' },
      body: readFileSync(require.resolve('vue/dist/vue.esm-browser.prod.js')) }));
});

for (const path of paths) {
  test(`reflow, enlarged text, semantics and contrast: ${path}`, async ({ page }) => {
    // CSS viewport equivalents of 200% and 400% page zoom on a 1280px display.
    // Browser zoom itself and screen-reader speech remain manual checks.
    for (const [width, height] of [[640, 512], [320, 256]]) {
      await page.setViewportSize({ width, height });
      expect((await page.goto(path)).status()).toBe(200);
      await page.evaluate(() => document.fonts.ready);
      if (path === '/projects/' || path === '/blog/') {
        await expect(page.locator(path === '/projects/' ? '#projects-app' : '#blog-app')).toBeVisible();
      }
      await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
      await expect(page.getByRole('main')).toHaveCount(1);
      await expect(page.locator('html')).toHaveAttribute('lang', 'en');
      const overflow = () => page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
      expect(await overflow(), `page overflow at ${width}px`).toBe(false);
      // WCAG text spacing and 200% root text size, combined as a stress case.
      await page.addStyleTag({ content: `html { font-size: 200% !important; }
        * { line-height: 1.5 !important; letter-spacing: .12em !important; word-spacing: .16em !important; }
        p { margin-bottom: 2em !important; }` });
      expect(await overflow(), `enlarged/spaced text overflow at ${width}px`).toBe(false);
      const toggle = page.getByRole('button', { name: 'Toggle navigation' });
      const brand = page.getByRole('banner').getByRole('link', { name: 'Levi Huff', exact: true });
      const brandBox = await brand.boundingBox();
      const headerBox = await page.getByRole('banner').boundingBox();
      expect(brandBox.y).toBeGreaterThanOrEqual(headerBox.y);
      expect(brandBox.y + brandBox.height).toBeLessThanOrEqual(headerBox.y + headerBox.height);
      await toggle.press('Enter');
      const panel = await page.locator('#mobile-nav').boundingBox();
      expect(panel.y + panel.height).toBeLessThanOrEqual(height);
      await expect(page.getByRole('navigation', { name: 'Mobile navigation' })).toBeVisible();
      const links = page.getByRole('navigation', { name: 'Mobile navigation' }).getByRole('link');
      for (const link of await links.all()) {
        await expect(link).toBeFocused();
        await expect.poll(async () => {
          const box = await link.boundingBox();
          return box.y >= panel.y + 5 && box.y + box.height <= panel.y + panel.height - 5;
        }, { message: 'focused link and focus ring stay inside the navigation panel' }).toBe(true);
        await page.keyboard.press('Tab');
      }
      await expect(toggle).toBeFocused();
      await page.keyboard.press('Escape');
      await expect(toggle).toBeFocused();
    }
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(path);
    await page.evaluate(() => document.fonts.ready);
    if (path === '/projects/' || path === '/blog/') {
      await expect(page.locator(path === '/projects/' ? '#projects-app' : '#blog-app')).toBeVisible();
    }
    const { violations } = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
    expect(violations.map(({ id, nodes }) => ({ id, targets: nodes.map(({ target }) => target) }))).toEqual([]);
    // The first keyboard stop is the skip link; activating it focuses main.
    await page.keyboard.press('Tab');
    await expect(page.getByRole('link', { name: 'Skip to main content' })).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('main')).toBeFocused();
  });
}
