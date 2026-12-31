// The same pitch+position objects drive the diagrams, prompts and pitch checks.
// String numbers here count up from the lowest-pitched string (index 0).
const Music = (() => {
  const tunings = {
    four: { label: '4 strings · E A D G', open: [28, 33, 38, 43] },
    five: { label: '5 strings · B E A D G', open: [23, 28, 33, 38, 43] },
    drop: { label: 'Drop D · D A D G', open: [26, 33, 38, 43] },
  };
  const names = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
  const major = [0, 2, 4, 5, 7, 9, 11, 12],
    minor = [0, 2, 3, 5, 7, 8, 10, 12];
  const majPent = [0, 2, 4, 7, 9, 12],
    minPent = [0, 3, 5, 7, 10, 12];
  // [name, root, intervals, string offsets from the root string]
  const lessons = [
    ['G major', 31, major, [0, 0, 1, 1, 1, 2, 2, 2]],
    ['C major', 36, major, [0, 0, 1, 1, 1, 2, 2, 2]],
    ['A minor', 33, minor, [0, 0, 1, 1, 1, 2, 2, 2]],
    ['E minor', 28, minor, [0, 0, 0, 1, 1, 1, 1, 2]],
    ['D minor', 38, minor, [0, 0, 1, 1, 1, 2, 2, 2]],
    ['G major pentatonic', 31, majPent, [0, 0, 1, 1, 2, 2]],
    ['A minor pentatonic', 33, minPent, [0, 1, 1, 1, 2, 2]],
  ];
  const grooves = [
    {
      label: 'Soul pocket',
      degrees: [0, 7, 12, 7, 0, 12, 7, 0],
      beats: [0, 1, 2, 3, 4, 5, 6, 7],
      cue: 'Play one note on each beat. Let the root ring.',
    },
    {
      label: 'Funk bounce',
      degrees: [0, 7, 12, 7, 0, 7, 10, 12],
      beats: [0, 1.5, 2, 3, 4, 5.5, 6, 7.5],
      cue: 'Count “1 & 2 & 3 & 4 &”. The & falls halfway between clicks.',
    },
    {
      label: 'Leave space',
      degrees: [0, 12, 7, 0, 7, 12],
      beats: [0, 2, 3, 4, 5, 7],
      cue: 'Mute beat 2 in bar one and beat 3 in bar two.',
    },
  ];
  const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);
  const number = (freq) => 69 + 12 * Math.log2(freq / 440);
  const note = (midi, flat = false) => (flat && midi % 12 === 10 ? 'B♭' : names[midi % 12]);
  const pitch = (midi, flat) => note(midi, flat) + (Math.floor(midi / 12) - 1);
  function scale(tuning, key) {
    const [label, root, steps, strings] = lessons[key];
    const opens = tunings[tuning].open;
    const start = opens.length - (root === 36 || root === 38 ? 3 : 4);
    return steps.map((step, i) => {
      const m = root + step;
      let s = strings[i] + start;
      if (tuning === 'drop' && root === 33 && s === 0) s = 1;
      return { s, f: m - opens[s], m, step, name: note(m, label === 'D minor') };
    });
  }
  function pattern(scale, groove) {
    const { degrees, beats } = grooves[groove];
    return degrees.map((v, i) => {
      const pos = scale.find((p) => p.step === v) || scale.at(-2);
      return { ...pos, beat: beats[i] };
    });
  }
  function spots(tuning, scope, key) {
    if (scope === 'scale') return scale(tuning, key);
    return tunings[tuning].open.flatMap((m, s) =>
      Array.from({ length: scope === 'open' ? 1 : scope === 'naturals' ? 6 : 13 }, (_, f) => ({
        m: m + f,
        s,
        f,
        name: note(m + f, key === 4),
      })).filter((p) => scope !== 'naturals' || p.name.length === 1),
    );
  }
  const id = (p) => p.s + '-' + p.f;
  // Sample without replacement. Give a missed or assisted position an extra
  // appearance later, with another question between the two attempts.
  function hunt(pool, review = {}, first = false, random = Math.random) {
    if (first && pool.length === 8) return [0, 3, 4, 1, 7, 2, 5, 6].map((i) => pool[i]);
    const priority = (p) => review[id(p)] || 0;
    const deck = pool
      .map((p) => ({ p, rank: priority(p) + random() }))
      .sort((a, b) => b.rank - a.rank)
      .map((a) => a.p);
    const picks = deck.slice(0, 8);
    for (let i = 0; i < Math.min(2, deck.length); i++) {
      if (picks.length >= 8 && !priority(deck[i])) break;
      if (picks.length === 8) picks.pop();
      picks.splice(3 + i * 2, 0, deck[i]);
    }
    const result = [];
    while (picks.length || result.length < 8) {
      if (!picks.length) picks.push(...deck.slice(0, 8 - result.length));
      const valid = picks.filter((p) => p.m !== result.at(-1)?.m);
      const opts = valid.length ? valid : picks;
      const choice = opts[Math.floor(random() * opts.length)];
      result.push(choice);
      picks.splice(picks.indexOf(choice), 1);
    }
    // A repeat at the end can be stranded. Swap with an earlier, distinct slot.
    for (let i = 1; i < result.length; i++) {
      if (result[i - 1].m !== result[i].m) continue;
      const j = result.findIndex(
        (p, k) =>
          p.m !== result[i].m &&
          k !== i - 1 &&
          result[k - 1]?.m !== result[i].m &&
          result[k + 1]?.m !== result[i].m &&
          p.m !== result[i + 1]?.m,
      );
      if (j >= 0) [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
  }

  // YIN-style normalized difference, decimated to ~12 kHz. We need enough
  // cycles for a 31 Hz B, including when a browser runs audio at 96 kHz.
  function detector(rate) {
    const stride = Math.max(1, Math.round(rate / 12000)),
      sr = rate / stride;
    const max = Math.ceil(sr / 28),
      min = Math.floor(sr / 230);
    const y = new Float32Array(max + 2),
      x = new Float32Array(max * 3);
    return (raw) => {
      let n = Math.min(x.length, Math.floor(raw.length / stride)),
        energy = 0;
      if (n < max * 2 + 1) return null;
      const offset = raw.length - n * stride;
      for (let j = 0; j < n; j++) {
        let v = 0;
        for (let l = 0; l < stride; l++) v += raw[offset + j * stride + l];
        x[j] = v / stride;
        energy += x[j] * x[j];
      }
      const rms = Math.sqrt(energy / n);
      if (rms < 0.0007) return null;
      let sum = 0;
      for (let t = 1; t <= max + 1; t++) {
        let d = 0;
        for (let j = max + 1; j < n; j++) d += (x[j] - x[j - t]) ** 2;
        sum += d;
        y[t] = sum > 0 ? (d * t) / sum : 1;
      }
      let best = 0;
      for (let t = min; t <= max; t++) {
        if (y[t] > 0.17 || y[t] > y[t - 1] || y[t] >= y[t + 1]) continue;
        if (!best) best = t;
        else if (
          y[t] < 0.32 * y[best] &&
          y[best] > 0.026 &&
          Math.abs(t / best - Math.round(t / best)) < 0.055
        )
          best = t;
      }
      if (!best) return null;
      const left = y[best - 1],
        right = y[best + 1];
      const tau = best + (0.5 * (left - right)) / (left + right - 2 * y[best] || 1);
      const freq = sr / tau,
        value = number(freq),
        midi = Math.round(value);
      return { freq, midi, cents: Math.round((value - midi) * 100), rms, clarity: 1 - y[best] };
    };
  }
  // Accept three stable frames within 43 cents. Latch sustained pitches even
  // during previews or feedback so a ringing note cannot answer the next prompt.
  function noteGate() {
    let candidate = -1,
      held = -1,
      quiet = 0,
      stable = 0;
    return (info) => {
      if (!info) {
        stable = 0;
        candidate = -1;
        if (++quiet >= 3) held = -1;
        return false;
      }
      quiet = 0;
      if (info.midi !== candidate) {
        candidate = info.midi;
        stable = 0;
      }
      if (++stable < 3 || candidate === held || Math.abs(info.cents) > 43) return false;
      held = candidate;
      return true;
    };
  }
  return {
    noteGate,
    tunings,
    lessons,
    grooves,
    hz,
    number,
    note,
    pitch,
    scale,
    pattern,
    spots,
    hunt,
    id,
    detector,
  };
})();
if (typeof module !== 'undefined') module.exports = Music;
