# Bassroom

Learn the fretboard, walk through scales and play short funk and soul grooves. Tap the fretboard or connect a bass to get pitch feedback. Start with a four-string bass in standard E–A–D–G tuning.

## [Play Bassroom](https://lurecas.github.io/bassroom-play/)

Choose **Note hunt** and tap the fretboard to try a few notes. You can play without a microphone. For a connected bass, open **Connect bass** and grant microphone access. Bassroom checks pitch on your device.

USB input has been tested with the Harley Benton DNAfx Bass Mobile in Chrome on macOS. iPad users can try the touch controls in Safari. Compatibility with the DNAfx on iPadOS is unconfirmed.

## Run locally

With Node.js and Make installed, run these two commands in the project folder.

```sh
make doctor
make start
```

Open [your local Bassroom](http://127.0.0.1:4531/) and choose **Connect bass**. Press **Ctrl+C** in the terminal to stop the server. Run `make` for the command list.

**Without Make**, use `node scripts/doctor.cjs` and `node server.cjs`. On macOS you can also double-click **Start Bassroom.command**.

## What you need

**Recommended for the DNAfx** — [Google Chrome](https://www.google.com/chrome/) runs the exercises and listens to your bass. [Node.js LTS](https://nodejs.org/en/download) runs the included local server. We tested this setup on macOS with Node.js 24.

| What you want to do | What you need |
| --- | --- |
| Practice by clicking the fretboard | A modern browser with JavaScript and Web Audio. Open `index.html` directly from the project folder. |
| Play through the DNAfx | Use the recommended setup above, allow microphone access and connect the DNAfx to your computer with a USB **data** cable. Headphones are recommended. |
| Sync code between computers | [GitHub Desktop](https://github.com/apps/desktop) **or** [Git](https://git-scm.com/install/) to clone the source. |

Once you have the project folder, you can practice offline. The app includes its fonts, illustrations and drum samples. **No `npm install` or build step is needed to play.**

## Set up a new computer

### 1. Get the project

For a one-time copy, choose **Code → Download ZIP** on the [repository page](https://github.com/lurecas/bassroom-play) and extract the whole folder.

To keep making changes, clone the repository instead. In GitHub Desktop choose **File → Clone Repository** and select **lurecas/bassroom-play**, or run this in a terminal with Git installed.

```sh
git clone https://github.com/lurecas/bassroom-play.git
cd bassroom-play
```

### 2. Start Bassroom

Run `make doctor` from the folder containing `server.cjs`. It checks your Node.js version, the app files, common Chrome locations and optional developer tools. Check the physical USB input inside the app. If Node.js is missing, install [Node.js LTS](https://nodejs.org/en/download) and reopen the terminal.

Run `make start` and open the address it prints. The server listens only on this computer. If port 4531 is busy, use `make start PORT=4532`. Each port has its own browser storage, so return to the same address for your saved practice history.

The Mac launcher starts the same server and opens your default browser. If it can't find Node.js, it opens `index.html` for click practice.

### 3. Check that you can play

You can click the fretboard without connecting anything. The thickest string is at the bottom, as in bass tab. Click the letter at the left to play an open string.

- In **Note hunt**, H reveals a hint, Space plays the target, and S skips a question.
- In **Groove lab**, press Space to start **Play along** with a four-click count-in. Press Space again to stop without saving a score, or press it on the recap to play another take.

## Plug in the DNAfx

1. Plug the DNAfx into your bass, switch it on and connect it to your computer with a USB data cable. Start with **Clean Finger**. Turn off effects and the built-in drums for tracking. Use the headphone jack to hear your bass directly.
2. In Chrome, choose **Connect bass → Enable audio input** and allow microphone access. Choose the DNAfx or its USB audio input in the selector. If it’s missing, check that your computer lists the DNAfx as a sound input and allows Chrome to use the microphone.
3. Pluck one open string at a time and mute the rest. The tuner should show **E1, A1, D2, G2**, from thickest to thinnest. Choose **Start playing**. For a quiet signal, try **High** sensitivity. If background sound keeps scoring, choose **Low** and check the selected input.
4. App sounds use your computer’s current output. Check Sound settings if you hear your bass but no drums. Prefer a wired output for timing practice. To stop listening, select the live note in the header and choose **Disconnect**.

See the [Harley Benton DNAfx Bass Mobile manual](https://images.thomann.de/pics/atg/atgdata/document/manual/554555_c_554555_en_online.pdf#page=22) for USB audio on page 22 and sections 6.1–6.5 for amp, effects and drum controls.

Bassroom listens to **one pitch at a time**. It cannot tell which string produced that pitch. Try the suggested position even if another position also scores. Clicks check the exact position. The timing window is deliberately generous and latency varies by device. A score measures captured targets, not groove quality, string muting or extra notes.

## Your first ten minutes

| Time | Round | What to try |
| --- | --- | --- |
| 3 min | Note hunt | Say the note, try it on your bass, then ask for a hint. If you miss, move by the suggested number of frets and say the note again. |
| 4 min | Scale walk | Listen to G major. Play it slowly and notice the two small steps, B to C and F♯ to G. Repeat with the guide hidden. |
| 3 min | Groove lab | Start with **Soul pocket** at 72 BPM. Learn it without a timer, then choose **Play along**. Count four clicks before you start. End with **Loop drums** and change just one note or one rest. |

Treat those times as suggestions. Stop when you still want another pass. A low G on the E string at fret 3, D on the A string at fret 5, and high G on the D string at fret 5 are a root, fifth and octave. With those three notes you can play a whole groove.

## For the next few sessions

- **Session two** — Start in Progress with a note you missed. Play G major down as well as up. Try **Leave space**. Listen to whether the rests are quiet.
- **Session three** — Try C major. Move the G shape across one string, beginning at fret 3 on the A string. Predict the fifth and octave before checking the screen.
- **Session four** — Return to G major. Try **Funk bounce** slowly. Count “one and two and three and four and” and land on the offbeats. If the pattern feels easy twice in a row, go up 5 BPM.
- **At your next lesson** — Ask your teacher for the first chord of a song you’re working on. Find its root, fifth and octave. See which notes are already in your bass part. Bring one spot where you got stuck.

## Switching computers and saving progress

Practice history stays in the browser you use to play. The hosted app and the local version have separate histories, even on the same device.

Audio is analysed in memory with Web Audio. No recordings are saved or uploaded. Settings, an input identifier, review weights and up to 1,000 round summaries stay in this browser’s local storage. Clearing site data clears that history.

## Development

For a reproducible test run, use the Node.js version in `.nvmrc` and install Google Chrome. If you already use nvm, run `nvm install` in this folder to select the pinned version.

```sh
make setup
make check
```

| Command | Without Make | What it does |
| --- | --- | --- |
| `make doctor` | `npm run doctor` | Check the local setup without installing anything |
| `make start` | `npm start` | Start the practice server |
| `make setup` | `npm ci --include=dev --ignore-scripts` | Restore the pinned test and lint tools |
| `make test` | `npm test` | Run fast Node tests without installing packages |
| `make coverage` | `npm run coverage` | Run Node tests with coverage thresholds |
| `make lint` | `npm run lint` | Check application code, tests and scripts with ESLint |
| `make test-browser` | `npm run test:browser` | Exercise the app in Chrome using synthetic bass input |
| `make check` | `npm run check` | Run lint, coverage and browser tests in sequence |

Run setup once per checkout and again when the lockfile changes. The test runner creates a local server on a free port, uses isolated Chrome profiles and closes them after the run. You can leave your real practice session open.

### Making changes safely

1. Start a branch from an up-to-date `main`. For a bug fix, first add a test that reproduces the problem.
2. Keep music and pitch rules in `music.js`, scoring and round transitions in `practice.js`, and saved data in `profile.js`. Exercise these directly with Node tests. Coverage across those three files must reach 95% of lines, 95% of functions and 90% of branches.
3. For changes to `app.js`, `audio.js` or the UI, add a browser scenario in `tests/browser/`. Use the shared fixtures, the simulated input and the Playwright clock for timed interactions. Check the physical DNAfx after changes to audio handling.
4. Run `make check`, push your branch and open a pull request. The branch must be up to date with `main` and pass [Regression checks](https://github.com/lurecas/bassroom-play/actions/workflows/checks.yml) before merging.

Run a single scenario with `npm run test:browser -- --grep "timed funk"`. On failure, Playwright saves a screenshot and trace in `test-results/`. Open the trace with `npx playwright show-trace <path-to-trace.zip>` using the actual file path. CI keeps failed browser diagnostics for seven days.

### GitHub Pages

After checks pass on a push to `main`, GitHub Actions publishes the files listed in `scripts/site.cjs`. Pull requests run the tests without deploying. To inspect the site locally, run `node scripts/site.cjs _site` with a fresh output directory.

### Compatibility with existing practice logs

The browser storage key is `bassroom-practice-v1`. Existing saves have no explicit version field. Preserve the order of existing lesson, mode and groove IDs, or migrate those IDs before changing them. Add an old-save fixture to `tests/profile.test.cjs` when changing the schema.

Bassroom keeps valid fields and rounds when it encounters invalid data. On the next save it preserves the original under `bassroom-practice-v1-recovery`. If storage is unavailable or the profile declares an unknown version, changes stay in memory for that tab.

## Assets

The bundled DM Sans font and Lucide icons have licenses in `assets`. The drum samples use a Sound recording of three isolated hits, trimmed, faded and packaged locally. Reference pitches are generated at the selected frequencies.
