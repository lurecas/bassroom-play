const test = require('node:test');
const assert = require('node:assert/strict');
const Practice = require('../practice.js');
const Profile = require('../profile.js');
const Music = require('../music.js');

test('same pitch on another string counts by ear but not by position', () => {
  const target = { m: 33, s: 0, f: 5 };
  assert.equal(Practice.matches(target, { m: 33 }, true), true);
  assert.equal(Practice.matches(target, { m: 45 }, true), false);
  assert.equal(Practice.matches(target, { m: 33, s: 1, f: 0 }, false), false);
  assert.equal(Practice.matches(target, { ...target }, false), true);
});

test('each prompt is scored once even if two answers arrive during feedback', () => {
  const data = Profile.defaults();
  const r = Practice.createRound(data, 0);
  Practice.next(r);
  assert.equal(r.i, 0);
  r.miss = true;
  r.help = true;
  r.hint = true;
  r.wrong = { m: 29 };
  assert.ok(Practice.answer(r, data, 'yes', true));
  assert.equal(r.good, 'pitch');
  assert.equal(Practice.answer(r, data, 'skip'), false);
  Practice.next(r);
  assert.equal(r.miss || r.help || r.hint || r.wrong !== null, false);
  assert.equal(r.i, 1);
  Practice.answer(r, data, 'skip');
  Practice.next(r);
  for (let i = 2; i < 8; i++) {
    Practice.answer(r, data, 'yes');
    Practice.next(r);
  }
  assert.equal(Practice.answer(r, data, 'yes'), false);
  assert.equal(data.attempts, 8);
  assert.equal(r.done, true);
  assert.deepEqual(r.results, ['assisted', 'skip', ...Array(6).fill('yes')]);
  assert.deepEqual([r.heard, r.assisted, r.skips], [1, 1, 1]);
  assert.deepEqual(data.review.four, { '0-3': 2, '1-3': 2 });
});

test('focused reviews start at the requested position and still have eight prompts', () => {
  const data = { ...Profile.defaults(), scope: 'all', attempts: 10 };
  const focus = { s: 0, f: 5, m: 33, name: 'A' };
  data.review.four = { '0-5': 5, '1-0': 4 };
  for (const n of [0, 0.4, 0.99]) {
    const r = Practice.createRound(data, 0, { focus, random: () => n });
    assert.equal(r.list.length, 8);
    assert.deepEqual(r.list[0], focus);
    assert.notEqual(r.list[1].m, focus.m);
  }
  const r = Practice.createRound(data, 0, { focus });
  Practice.answer(r, data, 'skip');
  assert.equal(data.review.four['0-5'], 5);
  Practice.answer(Practice.createRound(data, 0, { focus }), data, 'yes');
  assert.equal(data.review.four['0-5'], 4);
});

test('descending and return scales keep the octave once and leave review weights alone', () => {
  const data = Profile.defaults();
  const notes = Practice.createRound(data, 1).list;
  data.direction = 'down';
  assert.deepEqual(Practice.createRound(data, 1).list, [...notes].reverse());
  data.direction = 'both';
  const r = Practice.createRound(data, 1);
  assert.deepEqual(r.list, [...notes, ...notes.slice(0, -1).reverse()]);
  Practice.answer(r, data, 'skip');
  assert.deepEqual(data.review, {});
});

test('timed grooves reject the count-in, wrong pitch, duplicates and out-of-window hits', () => {
  const data = { ...Profile.defaults(), groove: 1 };
  const r = Practice.createRound(data, 2);
  const game = { hits: new Set(), start: 4, half: 0.25 };
  const play = (n, slot, audio = false) => Practice.hit(r, game, r.list[n], 4 + slot * 0.25, audio);
  assert.equal(play(0, -1), -1);
  assert.equal(play(1, 0), -1);
  assert.equal(play(0, -0.93), 0);
  assert.equal(play(0, 0, true), -1);
  assert.equal(play(1, 2), -1);
  assert.equal(play(1, 3, true), 1);
  assert.equal(play(2, 4.95), -1);
  assert.equal(play(2, 4.93), 2);
  assert.equal(play(7, 15), 7);
  Practice.finishTimed(r, game, 120);
  data.bpm = 80;
  assert.equal(play(3, 6), -1);
  assert.deepEqual(r.results, ['yes', 'yes', 'yes', 'skip', 'skip', 'skip', 'skip', 'yes']);
  assert.equal(r.bpm, 120);
  Profile.record(data, r, '2026-1-2');
  const log = data.history[0];
  assert.deepEqual([log.solved, log.heard, log.bpm, log.timed], [4, 1, 120, true]);
});

test('every groove and tuning accepts an exact performance across the tempo range', () => {
  for (const tuning of Object.keys(Music.tunings))
    for (const key of Music.lessons.keys())
      for (const groove of Music.grooves.keys())
        for (const bpm of [45, 72, 130]) {
          const r = Practice.createRound({ ...Profile.defaults(), tuning, key, groove, bpm }, 2);
          const game = { hits: new Set(), start: 11.5, half: 30 / bpm };
          r.list.forEach((p, i) =>
            assert.equal(Practice.hit(r, game, { m: p.m }, game.start + (p.beat * 60) / bpm, true), i),
          );
          Practice.finishTimed(r, game, bpm);
          assert.equal(r.skips, 0);
          assert.equal(r.heard, r.list.length);
        }
});
