const { test, expect, action, fret } = require('./fixtures.cjs');

test('synthetic low G reaches the tuner, scores one target and disconnects', async ({ page }) => {
  await page.goto('/');
  await page.locator('.connect').click();
  await action(page, 'enable').click();
  await expect(page.locator('#pitch')).toHaveText('G1');
  await page.getByRole('button', { name: 'Start playing' }).click();
  await expect(page.locator('.counter')).toContainText('Note 2');
  await expect(page.locator('.feedback')).not.toContainText('That’s G.');
  await page.locator('.connect').click();
  await action(page, 'disconnect').click();
  await expect(page.locator('.connect')).toContainText('Connect bass');
});

test('denied audio permission still allows click practice', async ({ page }) => {
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      throw new DOMException('Denied', 'NotAllowedError');
    };
  });
  await page.goto('/');
  await page.locator('.connect').click();
  await action(page, 'enable').click();
  await expect(page.getByRole('alert')).toContainText('Microphone access is off');
  await page.keyboard.press('Escape');
  await fret(page, 0, 3).click();
  await expect(page.locator('.counter')).toContainText('Note 2');
});

test('corrupt data does not prevent startup or silently overwrite the previous save', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => localStorage.setItem('bassroom-practice-v1', '{corrupt'));
  await page.reload();
  await fret(page, 0, 3).click();
  await expect(page.locator('.counter')).toContainText('Note 2');
  expect(await page.evaluate(() => localStorage.getItem('bassroom-practice-v1-recovery'))).toBe('{corrupt');
});

test('older profile records still appear when a stored setting is obsolete', async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      'bassroom-practice-v1',
      JSON.stringify({
        key: 500,
        history: [
          {
            mode: 0,
            day: '2026-5-3',
            tuning: 'four',
            key: 0,
            topic: 'G major',
            solved: 7,
            assisted: 2,
            total: 8,
            heard: 3,
            timed: false,
            bpm: 72,
          },
        ],
      }),
    ),
  );
  await page.goto('/#progress');
  await expect(page.locator('.record')).toContainText('7/8 matched');
  await page.getByRole('link', { name: 'Practice' }).click();
  await expect(page.locator('.question h2')).toContainText('Find G on the E string');
});

test('the local server delivers the whole app and keeps developer files private', async ({ request }) => {
  const response = await request.get('/');
  expect(response.status()).toBe(200);
  expect(response.headers()['permissions-policy']).toContain('microphone=(self)');
  const html = await response.text();
  for (const [, asset] of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
    const file = await request.get(asset);
    expect(file.ok(), asset).toBe(true);
    expect((await file.body()).length).toBeGreaterThan(0);
  }
  for (const name of ['package.json', 'server.cjs', 'tests/music.test.cjs']) {
    expect((await request.get(name)).status()).toBe(404);
  }
  expect((await request.post('/')).status()).toBe(404);
});
