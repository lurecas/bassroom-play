const test = require('node:test');
const assert = require('node:assert/strict');
const Profile = require('../profile.js');
const Practice = require('../practice.js');

const legacyRecord = {
  mode: 0,
  day: '2026-12-5',
  key: 0,
  tuning: 'four',
  topic: 'G major',
  assisted: 1,
  total: 8,
  solved: 6,
  timed: false,
  bpm: 72,
  heard: 3,
};
function fixture(raw = null) {
  const items = new Map([[Profile.key, raw]]);
  const storage = {
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, v) => items.set(key, v),
  };
  return { items, storage, open: () => Profile.open(() => storage) };
}

test('existing version-one history and settings survive an ordinary save and reload', () => {
  assert.equal(Profile.key, 'bassroom-practice-v1');
  const original = {
    ...Profile.defaults(),
    key: 4,
    tuning: 'five',
    scope: 'naturals',
    showGuide: false,
    review: { five: { '4-12': 3 } },
    history: [legacyRecord],
    device: 'external-input',
  };
  const store = fixture(JSON.stringify(original));
  const state = store.open();
  assert.deepEqual(state.data, original);
  state.data.volume = 0;
  state.save();
  assert.deepEqual(store.open().data, { ...original, volume: 0 });
  assert.equal(store.items.size, 1);
});

test('invalid saved fields recover independently without losing valid rounds', () => {
  const raw = JSON.stringify({
    history: [
      legacyRecord,
      null,
      { ...legacyRecord, mode: 99 },
      { ...legacyRecord, solved: 11 },
      { ...legacyRecord, day: 100 },
    ],
    review: { four: { '0-3': 2, '4-11': 2, '0-13': 3, '0-4': 6, other: 1 }, five: null, unknown: {} },
    tuning: 'missing',
    key: 99,
    direction: 'constructor',
    volume: 101,
    threshold: 0,
    device: 77,
    scope: 'unknown',
    bpm: 0,
    groove: -1,
    attempts: 9,
    showGuide: 'no',
  });
  const store = fixture(raw);
  const state = store.open();
  assert.deepEqual(state.data, {
    ...Profile.defaults(),
    attempts: 9,
    history: [legacyRecord],
    review: { four: { '0-3': 2 } },
  });
  assert.equal(store.items.get(Profile.key), raw);
  state.save();
  state.save();
  assert.equal(store.items.get(Profile.key + '-recovery'), raw);
  assert.deepEqual(store.open().data, state.data);
});

test('unreadable saves are preserved before starting a new history', () => {
  for (const raw of ['{broken', 'null', '[]', '{"history":false,"review":null}']) {
    const store = fixture(raw);
    const state = store.open();
    assert.deepEqual(state.data, Profile.defaults());
    state.save();
    assert.equal(store.items.get(Profile.key + '-recovery'), raw);
  }
});

test('future saves, blocked storage and full disks keep working in memory', () => {
  const raw = '{"version":2,"history":"different format"}';
  const future = fixture(raw);
  const view = future.open();
  view.save();
  assert.equal(view.memoryOnly, true);
  assert.equal(future.items.get(Profile.key), raw);
  const blocked = Profile.open(() => {
    throw new Error('Storage disabled');
  });
  blocked.save();
  assert.equal(blocked.memoryOnly, true);
  const full = fixture();
  const state = full.open();
  full.storage.setItem = () => {
    throw new Error('Quota exceeded');
  };
  state.data.volume = 31;
  state.save();
  assert.equal(state.memoryOnly, true);
  assert.equal(state.data.volume, 31);
});

test('records are capped at 1000 and label custom hunts with their note pool', () => {
  const data = Profile.defaults();
  data.history = Array(1000).fill(legacyRecord);
  data.scope = 'open';
  const round = Practice.createRound(data, 0);
  round.skips = 3;
  Profile.record(data, round, '2026-12-6');
  assert.equal(data.history.length, 1000);
  assert.deepEqual(data.history.at(-1), {
    ...legacyRecord,
    topic: 'Open strings',
    day: '2026-12-6',
    assisted: 0,
    solved: 5,
    heard: 0,
  });
});
