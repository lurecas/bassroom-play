const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { devDependencies } = require('../package.json');

const root = path.resolve(__dirname, '..');
const pinned = fs.readFileSync(path.join(root, '.nvmrc'), 'utf8').trim();

function commandVersion(command) {
  const result = spawnSync(command, ['--version'], {
    encoding: 'utf8',
    shell: process.platform === 'win32',
    timeout: 5000,
  });
  return result.status === 0 ? result.stdout.trim() : null;
}

function chromeFound() {
  switch (process.platform) {
    case 'darwin':
      return ['/Applications', path.join(require('node:os').homedir(), 'Applications')].some((base) =>
        fs.existsSync(path.join(base, 'Google Chrome.app/Contents/MacOS/Google Chrome')),
      );
    case 'win32':
      return ['PROGRAMFILES', 'PROGRAMFILES(X86)', 'LOCALAPPDATA'].some(
        (key) =>
          process.env[key] &&
          fs.existsSync(path.join(process.env[key], 'Google/Chrome/Application/chrome.exe')),
      );
    default:
      return Boolean(commandVersion('google-chrome') || commandVersion('google-chrome-stable'));
  }
}

function installed(name, version) {
  try {
    const file = path.join(root, 'node_modules', name, 'package.json');
    return JSON.parse(fs.readFileSync(file, 'utf8')).version === version;
  } catch {
    return false;
  }
}

if (require.main === module) {
  console.log('Practice');
  console.log(
    '  Node.js ' +
      process.version +
      (process.versions.node === pinned ? ' (tested version)' : ' (tested with ' + pinned + ')'),
  );
  const files = [
    'server.cjs',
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
    'assets/mark.svg',
    'assets/hunt.svg',
    'assets/steps.svg',
    'assets/groove.svg',
    'assets/grain.svg',
  ];
  const missing = files.filter((file) => !fs.existsSync(path.join(root, file)));
  if (missing.length) {
    console.error('  Missing files — restore the full project folder.\n  ' + missing.join('\n  '));
    process.exitCode = 1;
  } else {
    console.log('  App files present. Run make start or node server.cjs.');
  }
  console.log(
    chromeFound()
      ? '  Google Chrome detected.'
      : '  Chrome not found in the usual locations. Recommended for USB input.',
  );
  console.log('  Check the DNAfx in the app under Connect bass.');

  console.log('\nOptional development tools');
  console.log(
    '  ' + (commandVersion('git') || 'Git not found. GitHub Desktop also works for syncing changes.'),
  );
  const npm = commandVersion('npm');
  console.log(npm ? '  npm ' + npm : '  npm not found. Install npm to set up browser tests.');
  const needed = Object.entries(devDependencies).filter(([name, version]) => !installed(name, version));
  if (needed.length) {
    console.log(
      '  Run make setup to install ' + needed.map(([name, version]) => name + '@' + version).join(', '),
    );
  } else console.log('  All pinned development tools are installed.');
}
