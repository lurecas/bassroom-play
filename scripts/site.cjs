const fs = require('node:fs');
const path = require('node:path');

// The local server and Pages share this list. Keep development files out of the site.
const files = [
  'index.html',
  'style.css',
  'app.js',
  'audio.js',
  'music.js',
  'profile.js',
  'practice.js',
  'assets/kit.js',
  'assets/icons.js',
  'assets/dm-sans.woff2',
  'assets/dm-sans-LICENSE.txt',
  'assets/lucide-LICENSE.txt',
  'assets/mark.svg',
  'assets/hunt.svg',
  'assets/steps.svg',
  'assets/groove.svg',
  'assets/grain.svg',
];

function buildSite(destination) {
  // Start with a new directory so stale files can never be published.
  fs.mkdirSync(destination);
  fs.mkdirSync(path.join(destination, 'assets'));
  for (const file of files) {
    fs.copyFileSync(path.join(__dirname, '..', file), path.join(destination, file));
  }
}

module.exports = { files, buildSite };
if (require.main === module) buildSite(process.argv[2]);
