const { expect, test } = require('@playwright/test');

const endpoint = 'https://levihuff-test.goatcounter.com/count';
const post = '/blog/tire-discounters-it-support/';
const publicCountUrl = endpoint.slice(0, -'/count'.length) +
  '/counter/' + encodeURIComponent(post) + '.json';

test.skip(process.env.GOATCOUNTER_ENDPOINT !== endpoint, 'Requires a build with the test endpoint');

test.beforeEach(async ({ context }) => {
  await context.route('https://gc.zgo.at/count.js', (route) => route.abort());
});

for (const { status, count, label } of [
  { status: 200, count: '1,234', label: '1,234 views' },
  { status: 200, count: '1', label: '1 view' },
  { status: 404, count: '0', label: '0 views' },
]) {
  test(`blog metadata displays ${label}`, async ({ page }) => {
    await page.route(publicCountUrl, (route) => route.fulfill({
      status,
      headers: { 'Access-Control-Allow-Origin': '*' },
      json: { count },
    }));
    await page.goto(post + '?source=test#test');
    await expect(page.getByText(label, { exact: true })).toBeVisible();
    await expect(page.locator('[data-view-count-separator]')).toBeVisible();
  });
}

test('a failed public count request leaves the post readable', async ({ page }) => {
  await page.route(publicCountUrl, (route) => route.fulfill({
    status: 403,
    headers: { 'Access-Control-Allow-Origin': '*' },
  }));
  const failed = page.waitForResponse(publicCountUrl);
  await page.goto(post);
  await failed;
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.locator('[data-view-count]')).toBeHidden();
  await expect(page.locator('[data-view-count-separator]')).toBeHidden();
});
