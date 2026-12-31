const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { test, expect, action, fret } = require('./fixtures.cjs');
const { buildSite, files } = require('../../scripts/site.cjs');

test.use({ hasTouch: true, viewport: { width: 834, height: 1194 } });

test('the Pages package works under a project path with touch input', async ({ page, baseURL }) => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'bassroom-pages-'));
  const site = path.join(temp, 'site');
  const root = baseURL + 'bassroom-play/';
  try {
    buildSite(site);
    expect(fs.readdirSync(site, { recursive: true }).sort()).toEqual(['assets', ...files].sort());
    await page.route('**/*', (route) => {
      const url = route.request().url();
      const file = url.slice(root.length) || 'index.html';
      if (!url.startsWith(root) || !files.includes(file)) return route.abort();
      return route.fulfill({ path: path.join(site, file) });
    });
    await page.goto(root);
    await expect(page).toHaveTitle('Practice · Bassroom');
    await fret(page, 0, 3).tap();
    await expect(page.locator('.counter')).toContainText('Note 2');
    await page.getByRole('button', { name: /Groove lab/ }).tap();
    await action(page, 'along').tap();
    await expect(page.locator('#count')).toContainText('Count in');
    await action(page, 'end').tap();
    await expect(action(page, 'along')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(834);
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }
});
