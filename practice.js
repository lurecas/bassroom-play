// The same practice rules run in the browser and in Node. No DOM, audio or timers.
const Practice = (() => {
  const music = typeof module === 'undefined' ? Music : require('./music.js');
  const prompt = () => ({ help: false, miss: false, wrong: null, hint: false, good: false });

  function createRound(data, mode, { focus, random = Math.random } = {}) {
    const { tuning, key, direction, scope } = data;
    let list = music.scale(tuning, key);
    if (mode === 0) {
      const pool = music.spots(tuning, scope, key);
      const review = data.review[tuning];
      if (focus) {
        // Reserve the first slot before sampling. Removing duplicates afterwards
        // used to shorten a round whenever the requested note appeared twice.
        const others = pool.filter((p) => p.m !== focus.m);
        list = [focus, ...music.hunt(others, review, false, random).slice(0, 7)];
      } else {
        list = music.hunt(pool, review, !data.attempts && scope === 'scale', random);
      }
    } else if (mode === 1) {
      if (direction === 'down') list.reverse();
      if (direction === 'both') list = list.concat(list.slice(0, -1).reverse());
    } else {
      list = music.pattern(list, data.groove);
    }
    return { mode, list, i: 0, assisted: 0, skips: 0, done: false, results: [], heard: 0, ...prompt() };
  }

  // An audio interface can identify a pitch but can't distinguish two
  // positions that produce it. A fretboard click includes both coordinates.
  function matches(target, played, fromAudio) {
    return target.m === played.m && (fromAudio || (target.s === played.s && target.f === played.f));
  }

  function answer(round, data, result, fromAudio = false) {
    if (round.done || round.good) return false;
    const skip = result === 'skip';
    const assisted = round.miss || round.help;
    if (skip) round.skips++;
    else {
      if (assisted) round.assisted++;
      if (fromAudio) round.heard++;
    }
    round.results.push(skip ? 'skip' : assisted ? 'assisted' : 'yes');
    round.good = skip ? 'skip' : fromAudio ? 'pitch' : 'yes';
    data.attempts++;
    if (round.mode === 0) {
      const weights = (data.review[data.tuning] ??= {});
      const id = music.id(round.list[round.i]);
      if (assisted || skip) weights[id] = Math.min(5, (weights[id] || 0) + 2);
      else if (weights[id]) weights[id]--;
    }
    return true;
  }

  // Feedback stays visible briefly before moving to the next prompt.
  function next(round) {
    if (!round.good || round.done) return;
    Object.assign(round, prompt());
    round.done = ++round.i === round.list.length;
  }

  // Times are in seconds on the audio clock. One slot is an eighth note.
  function hit(round, game, played, time, fromAudio) {
    if (round.done) return -1;
    const slot = (time - game.start) / game.half;
    const index = round.list.findIndex(
      (target, i) =>
        !game.hits.has(i) && matches(target, played, fromAudio) && Math.abs(slot - target.beat * 2) < 0.94,
    );
    if (index >= 0) {
      game.hits.add(index);
      if (fromAudio) round.heard++;
    }
    return index;
  }

  function finishTimed(round, game, bpm) {
    round.done = true;
    round.timed = true;
    round.bpm = bpm;
    round.skips = round.list.length - game.hits.size;
    round.results = round.list.map((_, i) => (game.hits.has(i) ? 'yes' : 'skip'));
  }

  return { createRound, matches, answer, next, hit, finishTimed };
})();
if (typeof module !== 'undefined') module.exports = Practice;
