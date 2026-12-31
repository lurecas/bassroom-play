const test = require('node:test');
const assert = require('node:assert/strict');
const M = require('../music.js');
const list = Object.keys(M.tunings);
function rng(x) {
  return () => (x = (Math.imul(x, 1664525) + 1013904223) >>> 0) / 4294967296;
}
test('reference pitches and the first G major shape', () => {
  assert.equal(M.hz(69), 440);
  assert.deepEqual(
    M.tunings.four.open.map((n) => M.pitch(n)),
    ['E1', 'A1', 'D2', 'G2'],
  );
  const shape = M.scale('four', 0);
  assert.deepEqual(
    shape.map((p) => p.name),
    ['G', 'A', 'B', 'C', 'D', 'E', 'F♯', 'G'],
  );
  assert.deepEqual(shape.map(M.id), ['0-3', '0-5', '1-2', '1-3', '1-5', '2-2', '2-4', '2-5']);
  assert.equal(M.id(M.hunt(shape, {}, true)[0]), '0-3');
});
test('all scale and groove positions match the tuning and are reachable', () => {
  for (const t of list)
    for (const k of M.lessons.keys()) {
      const notes = M.scale(t, k);
      for (const p of notes) {
        assert.equal(M.tunings[t].open[p.s] + p.f, p.m);
        assert.ok(p.f >= 0 && p.f <= 7, t + ' ' + k + ' ' + p.f);
      }
      for (const idx of M.grooves.keys()) {
        const pat = M.pattern(notes, idx);
        assert.equal(pat.length, M.grooves[idx].beats.length);
        for (const [i, p] of pat.entries()) {
          assert.ok(p.beat >= 0 && p.beat < 8 && Number.isInteger(p.beat * 2));
          if (i > 0) assert.ok(pat[i - 1].beat < p.beat && pat[i - 1].m !== p.m);
          assert.ok(notes.some((n) => n.m === p.m));
        }
      }
    }
});
test('note hunts include 8 valid prompts, revisit missed notes and avoid repeated pitches', () => {
  const random = rng(5);
  for (const t of list)
    for (const key of M.lessons.keys())
      for (const scope of ['all', 'naturals', 'scale', 'open']) {
        const pool = M.spots(t, scope, key);
        const target = M.id(pool[1]);
        for (let n = 0; n < 40; n++) {
          const q = M.hunt(pool, { [target]: 1 }, false, random);
          assert.equal(q.length, 8);
          assert.ok(q.filter((p) => M.id(p) === target).length >= 2);
          for (const [i, p] of q.entries()) {
            assert.ok(pool.includes(p));
            if (i > 0) assert.notEqual(p.m, q[i - 1].m);
          }
        }
      }
});
for (const rate of [44100, 48000, 96000]) {
  test('pitch from B0 through G3 at ' + rate + ' Hz, including a strong second harmonic', () => {
    const analyze = M.detector(rate),
      rand = rng(100);
    for (let midi = 23; midi <= 55; midi++)
      for (const cents of [-16, 0, 14]) {
        const f = M.hz(midi + cents / 100);
        const raw = Float32Array.from({ length: 2 ** Math.ceil(Math.log2(rate * 0.082)) }, (_, j) => {
          const x = (2 * Math.PI * f * j) / rate;
          return (
            0.12 *
              (Math.sin(x) * 0.33 + Math.sin(2 * x + 0.2) + Math.sin(3 * x + 0.7) * 0.14) *
              Math.exp((-2 * j) / rate) +
            0.002 * rand()
          );
        });
        const answer = analyze(raw);
        assert.equal(answer?.midi, midi, JSON.stringify({ midi, cents, answer }));
        assert.ok(Math.abs(answer.cents - cents) < 4);
      }
  });
}
test('silence, DC offset and noise are ignored', () => {
  const detect = M.detector(48000),
    r = rng(19);
  for (const raw of [
    new Float32Array(4096),
    new Float32Array(4096).fill(0.4),
    Float32Array.from({ length: 4096 }, () => r() - 0.5),
  ])
    assert.equal(detect(raw), null);
});

test('a ringing note needs three silent frames to re-arm, a pitch change does not', () => {
  const gate = M.noteGate();
  const g = { midi: 31, cents: 0 },
    a = { midi: 33, cents: 2 };
  assert.deepEqual([g, g, a, g, g, g, g, g].map(gate), [
    false,
    false,
    false,
    false,
    false,
    true,
    false,
    false,
  ]);
  assert.ok([null, null, g, g, g, g].every((v) => !gate(v)));
  assert.deepEqual([null, null, null, g, g, g].map(gate), [false, false, false, false, false, true]);
  assert.deepEqual([a, a, a].map(gate), [false, false, true]);
});

test('pitch detection rejects short buffers and unstable tuning', () => {
  assert.equal(M.detector(48000)(new Float32Array(400)), null);
  const gate = M.noteGate();
  for (const cents of [0, 0, 44, -44]) assert.equal(gate({ midi: 28, cents }), false);
  assert.equal(gate({ midi: 28, cents: -43 }), true);
  assert.equal(M.pitch(34, true), 'B♭1');
});

test('landmarks and interval patterns stay consistent when changing keys', () => {
  const expected = [
    'G A B C D E F♯ G',
    'C D E F G A B C',
    'A B C D E F G A',
    'E F♯ G A B C D E',
    'D E F G A B♭ C D',
    'G A B D E G',
    'A C D E G A',
  ];
  for (const [key, names] of expected.entries()) {
    const shape = M.scale('four', key);
    assert.equal(shape.map((p) => p.name).join(' '), names);
    assert.equal(shape.at(-1).m - shape[0].m, 12);
  }
});
