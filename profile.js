// The versioned storage key is shared with the original Bassroom release.
// Only validated fields reach the UI. Never replace a damaged save without
// preserving the original, or write over data from a newer schema.
const Profile = (() => {
  const music = typeof module === 'undefined' ? Music : require('./music.js');
  const key = 'bassroom-practice-v1';
  const limit = 1000;
  const scopes = {
    scale: 'Scale notes',
    open: 'Open strings',
    naturals: 'Naturals · 0–5',
    all: 'All notes · 0–12',
  };
  const directions = { up: 'Ascending', down: 'Descending', both: 'Up & back' };
  const defaults = () => ({
    tuning: 'four',
    key: 0,
    volume: 62,
    scope: 'scale',
    groove: 0,
    bpm: 72,
    threshold: 0.004,
    review: {},
    history: [],
    attempts: 0,
    device: '',
    direction: 'up',
    showGuide: true,
  });
  const object = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
  const known = (set, value) => typeof value === 'string' && Object.hasOwn(set, value);
  const integer = (v, min, max = Number.MAX_SAFE_INTEGER) =>
    Number.isSafeInteger(v) && v >= min && v <= max;
  const valid = {
    tuning: (v) => known(music.tunings, v),
    key: (v) => integer(v, 0, music.lessons.length - 1),
    volume: (v) => integer(v, 0, 100),
    scope: (v) => known(scopes, v),
    groove: (v) => integer(v, 0, music.grooves.length - 1),
    bpm: (v) => integer(v, 45, 130),
    threshold: (v) => [0.001, 0.004, 0.012].includes(v),
    attempts: (v) => integer(v, 0),
    device: (v) => typeof v === 'string',
    direction: (v) => known(directions, v),
    showGuide: (v) => typeof v === 'boolean',
  };

  function validRecord(r) {
    return (
      object(r) &&
      integer(r.mode, 0, 2) &&
      valid.key(r.key) &&
      valid.tuning(r.tuning) &&
      typeof r.day === 'string' &&
      /^\d{4}-\d{1,2}-\d{1,2}$/.test(r.day) &&
      typeof r.topic === 'string' &&
      integer(r.total, 1) &&
      integer(r.solved, 0, r.total) &&
      integer(r.assisted, 0, r.solved) &&
      integer(r.heard, 0, r.solved) &&
      typeof r.timed === 'boolean' &&
      valid.bpm(r.bpm)
    );
  }

  function read(raw) {
    const data = defaults();
    if (raw === null) return { data };
    let saved;
    try {
      saved = JSON.parse(raw);
    } catch {
      return { data, repaired: true };
    }
    if (!object(saved)) return { data, repaired: true };
    if (Object.hasOwn(saved, 'version') && saved.version !== 1) return { data, memoryOnly: true };
    let repaired = false;
    for (const [field, check] of Object.entries(valid)) {
      if (!Object.hasOwn(saved, field)) continue;
      if (check(saved[field])) data[field] = saved[field];
      else repaired = true;
    }
    if (Array.isArray(saved.history)) {
      data.history = saved.history.filter(validRecord).slice(-limit);
      if (data.history.length !== saved.history.length) repaired = true;
    } else if (Object.hasOwn(saved, 'history')) repaired = true;

    if (object(saved.review)) {
      for (const [tuning, weights] of Object.entries(saved.review)) {
        if (!valid.tuning(tuning) || !object(weights)) {
          repaired = true;
          continue;
        }
        const entries = (data.review[tuning] = {});
        for (const [id, weight] of Object.entries(weights)) {
          const pos = /^([0-9])-(\d|1[0-2])$/.exec(id);
          if (pos && Number(pos[1]) < music.tunings[tuning].open.length && integer(weight, 0, 5))
            entries[id] = weight;
          else repaired = true;
        }
      }
    } else if (Object.hasOwn(saved, 'review')) repaired = true;
    return { data, repaired };
  }

  function open(getStorage) {
    let storage, raw, state;
    try {
      storage = getStorage();
      raw = storage.getItem(key);
      state = read(raw);
    } catch {
      state = { data: defaults(), memoryOnly: true };
    }
    function save() {
      if (state.memoryOnly) return;
      try {
        if (state.repaired) {
          storage.setItem(key + '-recovery', raw);
          state.repaired = false;
        }
        storage.setItem(key, JSON.stringify(state.data));
      } catch {
        state.memoryOnly = true;
      }
    }
    return {
      data: state.data,
      save,
      get memoryOnly() {
        return Boolean(state.memoryOnly);
      },
    };
  }

  function record(data, round, day) {
    const { mode, assisted, heard, skips, list } = round;
    const topic = mode === 0 && data.scope !== 'scale' ? scopes[data.scope] : music.lessons[data.key][0];
    data.history.push({
      mode,
      day,
      key: data.key,
      tuning: data.tuning,
      topic,
      assisted,
      total: list.length,
      solved: list.length - skips,
      timed: Boolean(round.timed),
      bpm: round.bpm ?? data.bpm,
      heard,
    });
    data.history = data.history.slice(-limit);
  }

  return { key, scopes, directions, defaults, open, record };
})();
if (typeof module !== 'undefined') module.exports = Profile;
