const { expect, test } = require('@playwright/test');
const { AxeBuilder } = require('@axe-core/playwright');
const { readFileSync } = require('node:fs');
const vueVersion = require('vue/package.json').version;

test.beforeEach(async ({ page }) => {
  const vue = readFileSync(require.resolve('vue/dist/vue.esm-browser.prod.js'));
  await page.route(`https://cdn.jsdelivr.net/npm/vue@${vueVersion}/dist/vue.esm-browser.prod.js`, (route) =>
    route.fulfill({ contentType: 'text/javascript', headers: { 'Access-Control-Allow-Origin': '*' }, body: vue }),
  );
});

test('mobile navigation moves, contains, and restores keyboard focus', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/about/');
  const toggle = page.getByRole('button', { name: 'Toggle navigation' });
  const nav = page.getByRole('navigation', { name: 'Mobile navigation' });
  await toggle.focus();
  await page.keyboard.press('Enter');
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await expect(nav.getByRole('link').first()).toBeFocused();
  await expect(nav.getByRole('link', { name: 'About' })).toHaveCSS('text-decoration-line', 'underline');
  await expect(page.locator('main')).toHaveAttribute('inert', '');
  await page.keyboard.press('Shift+Tab');
  await expect(toggle).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(nav.getByRole('link').last()).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(toggle).toBeFocused();
  await expect(toggle).toHaveCSS('outline-style', 'solid');
  await expect(nav).toBeHidden();
  await expect(page.locator('main')).not.toHaveAttribute('inert', '');
});

test('project filter narrows results and announces the count', async ({ page }) => {
  await page.goto('/projects/');
  const group = page.getByRole('group', { name: 'Filter projects by category' });
  const software = group.getByRole('button', { name: 'Software' });
  const cards = page.locator('#projects-app article');
  await expect(software).toBeVisible();
  const all = await cards.count();
  await software.focus();
  await page.keyboard.press('Enter');
  await expect(software).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Tab');
  const allFilter = group.getByRole('button', { name: 'All' });
  await expect(software.locator('svg')).toBeVisible();
  await expect(allFilter.locator('svg')).toBeHidden();
  await expect(page.locator('#projects-app [aria-live]')).toHaveText(/Showing \d+ software projects?/);
  await expect.poll(() => cards.count()).toBeLessThan(all);
  await allFilter.click();
  await expect(allFilter.locator('svg')).toBeVisible();
  await expect(software.locator('svg')).toBeHidden();
  await expect(cards).toHaveCount(all);
});

test('blog tag filter narrows results and returns focus to the disclosure', async ({ page }) => {
  await page.goto('/blog/');
  const toggle = page.getByRole('button', { name: /^Filter posts/ });
  const group = page.getByRole('group', { name: 'Filter posts by tag' });
  const cards = page.locator('#blog-app article');
  await expect(toggle).toBeVisible();
  const all = await cards.count();
  await toggle.click();
  await group.getByRole('button', { name: 'network-plus', exact: true }).press('Enter');
  await expect(toggle).toBeFocused();
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(page.locator('#blog-app [aria-live]')).toHaveText(/Showing \d+ posts? tagged network-plus/);
  await expect.poll(() => cards.count()).toBeLessThan(all);
});

test('reduced motion leaves the hero static and disables card transitions', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const motionRequests = [];
  await page.route('https://cdn.jsdelivr.net/npm/motion@*/+esm', (route) => {
    motionRequests.push(route.request().url());
    return route.abort();
  });
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1, name: 'Levi Huff' })).toBeVisible();
  expect(motionRequests).toEqual([]);
  await page.goto('/projects/');
  const card = page.locator('#projects-app article').first();
  await expect(card).toBeVisible();
  const durations = await card.evaluate((element) => getComputedStyle(element).transitionDuration);
  expect(durations.split(',').every((value) => parseFloat(value) <= 0.001)).toBe(true);
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });

  test('mobile links and static project and blog content remain usable', async ({ page }) => {
    await page.goto('/');
    const nav = page.getByRole('navigation', { name: 'Main navigation' });
    await nav.getByRole('link', { name: 'Projects' }).click();
    await expect(page.locator('#projects-static article').first()).toBeVisible();
    await expect(nav.getByRole('link', { name: 'Projects' })).toHaveCSS('text-decoration-line', 'underline');
    await expect(page.locator('#projects-app')).toBeHidden();
    await nav.getByRole('link', { name: 'Blog' }).click();
    await expect(page.locator('#blog-static article').first()).toBeVisible();
    await expect(page.locator('#blog-app')).toBeHidden();
  });
});

for (const path of ['/', '/about/', '/projects/', '/blog/', '/infrastructure/', '/contact/']) {
  test(`axe finds no WCAG A/AA violations on ${path}`, async ({ page }) => {
    await page.goto(path);
    if (path === '/projects/' || path === '/blog/') {
      await expect(page.locator(path === '/projects/' ? '#projects-app' : '#blog-app')).toBeVisible();
    }
    const { violations } = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze();
    expect(violations.map(({ id, nodes }) => ({ id, targets: nodes.map(({ target }) => target) }))).toEqual([]);
  });
}
