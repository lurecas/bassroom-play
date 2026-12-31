const { test: base, expect } = require('@playwright/test');
const { once } = require('node:events');
const { createServer } = require('../../server.cjs');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

// Self-contained 49 Hz test input. The gap lets the detector re-arm.
// No system microphone is queried by this test.
function writeSignal(signal) {
  const sr = 48000;
  const bytes = sr * 3 * 2;
  const wav = Buffer.alloc(44 + bytes);
  wav.write('RIFF', 0);
  wav.writeUInt32LE(36 + bytes, 4);
  wav.write('WAVEfmt ', 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(sr, 24);
  wav.writeUInt32LE(sr * 2, 28);
  wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34);
  wav.write('data', 36);
  wav.writeUInt32LE(bytes, 40);
  for (let i = 0; i < bytes / 2; i++) {
    const t = (2 * Math.PI * 49 * i) / sr;
    const gain = Math.min(1, i / 300, Math.max(0, (sr * 2.35 - i) / 500));
    wav.writeInt16LE(
      Math.round(gain * 7500 * (Math.sin(t) + 0.42 * Math.sin(2 * t) + 0.19 * Math.sin(3 * t))),
      44 + 2 * i,
    );
  }
  fs.writeFileSync(signal, wav);
}
// Each worker owns a server and simulated input. Each test gets a new
// browser context, including a separate localStorage and permissions.
const test = base.extend({
  launchOptions: [
    async ({}, use) => {
      const work = fs.mkdtempSync(path.join(os.tmpdir(), 'bassroom-test-'));
      const signal = path.join(work, 'test-tone.wav');
      try {
        writeSignal(signal);
        await use({
          args: [
            '--use-fake-ui-for-media-stream',
            '--use-fake-device-for-media-stream',
            '--use-file-for-fake-audio-capture=' + signal,
          ],
        });
      } finally {
        if (fs.existsSync(signal)) fs.unlinkSync(signal);
        fs.rmdirSync(work);
      }
    },
    { scope: 'worker' },
  ],
  serverURL: [
    async ({}, use) => {
      const server = createServer();
      server.listen(0, '127.0.0.1');
      await once(server, 'listening');
      try {
        await use('http://127.0.0.1:' + server.address().port + '/');
      } finally {
        server.close();
      }
    },
    { scope: 'worker' },
  ],
  baseURL: async ({ serverURL }, use) => use(serverURL),
  page: async ({ page }, use) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text());
    });
    await use(page);
    expect(errors).toEqual([]);
  },
});

const action = (page, name) => page.locator('[data-action="' + name + '"]');
const fret = (page, s, f) => page.locator('[data-s="' + s + '"][data-f="' + f + '"]');
module.exports = { test, expect, action, fret };
