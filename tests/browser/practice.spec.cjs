const { test, expect, action, fret } = require('./fixtures.cjs');

// Use known positions independent of the app's scale and groove builders.
const gMajor = [
  [0, 3],
  [0, 5],
  [1, 2],
  [1, 3],
  [1, 5],
  [2, 2],
  [2, 4],
  [2, 5],
];
async function play(page, positions) {
  for (const [i, [s, f]] of positions.entries()) {
    await expect(page.locator('.counter')).toContainText('Note ' + (i + 1) + ' /');
    await fret(page, s, f).click();
  }
}

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveTitle('Practice · Bassroom');
});

test('wrong notes, hints and focused review survive a reload', async ({ page }) => {
  await expect(page.locator('.question h2')).toContainText('Find G on the E string');
  await fret(page, 0, 1).click();
  await expect(page.locator('.feedback')).toContainText('2 frets toward the body');
  await page.keyboard.press('h');
  await expect(page.locator('.selected')).toHaveText('G');
  await action(page, 'hear').click();
  await play(
    page,
    [0, 3, 4, 1, 7, 2, 5, 6].map((i) => gMajor[i]),
  );
  await expect(page.locator('.finished')).toContainText('8 of 8 matched');
  await expect(page.locator('.finished')).toContainText('1 assisted');
  await page.getByRole('link', { name: 'Progress' }).click();
  await page.reload();
  await expect(page.locator('.review')).toContainText('G · E string · fret 3');
  await action(page, 'review').click();
  await expect(page.locator('.question h2')).toContainText('Find G on the E string');
  await expect(page.locator('.counter')).toContainText('Note 1 / 8');
});

test('scale guide, playback, direction and full shape', async ({ page }) => {
  await page.getByRole('button', { name: /Scale walk/ }).click();
  await action(page, 'demo').click();
  await expect(page.locator('.feedback')).toContainText('Listen');
  await action(page, 'demo').click();
  await action(page, 'guide').click();
  await expect(page.locator('.selected')).toHaveCount(0);
  await action(page, 'guide').click();
  await page.locator('#direction').selectOption('both');
  await expect(page.locator('.tile')).toHaveCount(15);
  await page.locator('#direction').selectOption('up');
  await play(page, gMajor);
  await expect(page.locator('.finished')).toContainText('8 of 8 matched');
});

test('switching activities during feedback advances only the original round', async ({ page }) => {
  await fret(page, 0, 3).click();
  await page.getByRole('button', { name: /Scale walk/ }).click();
  await expect(page.locator('.counter')).toContainText('Note 1 / 8');
  await page.getByRole('button', { name: /Note hunt/ }).click();
  await expect(page.locator('.counter')).toContainText('Note 2 / 8');
  await page.keyboard.press('s');
  await expect(page.locator('.counter')).toContainText('Note 3 / 8');
  await action(page, 'restart').click();
  await expect(page.locator('.counter')).toContainText('Note 1 / 8');
});

test('Groove lab Space starts and stops one take per tap', async ({ page }) => {
  await page.getByRole('button', { name: /Groove lab/ }).click();
  await page.keyboard.down('Space');
  await page.keyboard.down('Space'); // Auto-repeat while held.
  await page.keyboard.up('Space');
  await expect(page.locator('#count')).toContainText('Count in');
  await page.keyboard.press('Space');
  await expect(action(page, 'along')).toBeVisible();
  await page.getByRole('link', { name: 'Progress' }).click();
  await expect(page.locator('.record')).toHaveCount(0);
});

test('Groove lab Space respects focused controls, settings and drum loops', async ({ page }) => {
  await page.getByRole('button', { name: /Groove lab/ }).click();
  await action(page, 'faster').press('Space');
  await expect(page.locator('.tempo')).toContainText('77');
  await action(page, 'settings').click();
  await page.locator('#modal-heading').click();
  await page.keyboard.press('Space');
  await expect(action(page, 'along')).toBeVisible();
  await page.keyboard.press('Escape');
  await action(page, 'jam').click();
  await page.keyboard.press('Space');
  await expect(page.locator('.jamNote')).toContainText('Play freely');
});

test('timed funk groove, including offbeats and a frozen recap tempo', async ({ page }) => {
  await page.locator('[data-mode="2"]').click();
  await page.locator('#groove').selectOption('1');
  await action(page, 'demo').click();
  await expect(page.locator('.feedback')).toContainText('Listen');
  await action(page, 'demo').click();
  // Playwright's polling and the audio clock drift under CI load. Advance
  // both clocks together and dispatch each click at its specified beat.
  const epoch = new Date('2026-01-01T10:00:00Z');
  await page.clock.install({ time: epoch });
  await page.clock.pauseAt(new Date(epoch.getTime() + 1000));
  await page.evaluate(() => {
    const zero = Date.now();
    Object.defineProperty(AudioContext.prototype, 'currentTime', {
      get() {
        return (Date.now() - zero) / 1000;
      },
    });
  });
  await action(page, 'along').dispatchEvent('click');
  await page.clock.runFor(100);
  await expect(page.locator('#count')).toContainText('Count in');
  const line = [
    [0, 0, 3],
    [1.5, 1, 5],
    [2, 2, 5],
    [3, 1, 5],
    [4, 0, 3],
    [5.5, 1, 5],
    [6, 2, 4],
    [7.5, 2, 5],
  ];
  let elapsed = 100;
  for (const [i, [beat, s, f]] of line.entries()) {
    const at = Math.round(120 + ((4 + beat) * 60000) / 72);
    await page.clock.runFor(at - elapsed);
    elapsed = at;
    await expect(page.locator('.tile.playing')).toHaveAttribute('data-idx', String(i));
    await fret(page, s, f).dispatchEvent('click');
    await expect(page.locator('.score')).toContainText(i + 1 + ' / 8');
  }
  await page.clock.runFor(500);
  await page.clock.resume();
  await expect(page.locator('.finished')).toContainText('8 of 8 on the beat');
  await action(page, 'settings').click();
  await page.locator('#bpm').fill('120');
  await page.getByRole('button', { name: 'Done', exact: true }).click();
  await expect(page.locator('.finished')).toContainText('At 72 BPM');
  await page.locator('.finished h2').click();
  await page.keyboard.press('Space');
  await expect(page.locator('#count')).toContainText('Count in');
  await expect(page.locator('.playGame .meta')).toContainText('120 BPM');
});

test('free play, tempo changes and cancelling a count-in leave no scored round', async ({ page }) => {
  await page.locator('[data-mode="2"]').click();
  await action(page, 'jam').click();
  await expect(page.locator('.pulse .playing')).toBeVisible();
  await fret(page, 0, 3).click();
  await expect(page.locator('.jamNote')).toContainText('Root');
  await action(page, 'faster').click();
  await expect(page.locator('.tempo')).toContainText('77');
  await action(page, 'end').click();
  await action(page, 'along').click();
  await action(page, 'end').click();
  await page.locator('#groove').selectOption('2');
  await action(page, 'demo').click();
  await action(page, 'demo').click();
  await page.getByRole('link', { name: 'Progress' }).click();
  await expect(page.locator('.record')).toHaveCount(0);
});

test('phone width, fretboard explorer, changing key and a fifth string', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.getByRole('link', { name: 'Fretboard' }).click();
  await page.locator('#key').selectOption('4');
  await page.locator('#labels').selectOption('degree');
  await fret(page, 1, 5).click();
  await expect(page.locator('.task')).toContainText('D2');
  await action(page, 'practiceKey').click();
  await expect(page.locator('.task')).toContainText('D minor');
  await action(page, 'settings').click();
  await page.locator('#tuning').selectOption('five');
  await page.keyboard.press('Escape');
  await expect(page.locator('.stringRow')).toHaveCount(5);
  await page.reload();
  await expect(page.locator('.stringRow')).toHaveCount(5);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
});
