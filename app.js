'use strict';
const $ = (s) => document.querySelector(s);
const escapeText = (v) =>
  String(v).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
function icon(name, size = 18) {
  return `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.95" stroke-linecap="round" stroke-linejoin="round">${ICONS[name]}</svg>`;
}
const btn = (action, body, cls = '', attrs = '') =>
  `<button type="button" class="${cls}" data-action="${action}" ${attrs}>${body}</button>`;
const iconBtn = (action, name, label, cls = '') =>
  btn(action, icon(name, 19), 'iconBtn ' + cls, `aria-label="${label}" title="${label}"`);
const options = (items, value) =>
  Object.entries(items)
    .map(
      ([v, label]) =>
        `<option value="${escapeText(v)}" ${String(value) === v ? 'selected' : ''}>${escapeText(label)}</option>`,
    )
    .join('');
const picker = (id, items, value, label, symbol = '', cls = '') =>
  `<label class="picker ${cls}">${symbol ? icon(symbol, 17) : ''}<span>${escapeText(items[value])}</span>${icon('chevron-down', 16)}<select id="${id}" aria-label="${label}">${options(items, value)}</select></label>`;
const dayKey = () => {
  const d = new Date();
  return [d.getFullYear(), d.getMonth() + 1, d.getDate()].join('-');
};
const profile = Profile.open(() => localStorage);
const { data, save } = profile;
Studio.setVolume(data.volume / 100);
const keyLabels = Music.lessons.map((v) => v[0]);
const tuneLabels = Object.fromEntries(Object.entries(Music.tunings).map(([k, t]) => [k, t.label]));
const { scopes: scopeLabels, directions } = Profile;
const lessons = [
  { name: 'Note hunt', time: 3, art: 'hunt', caption: 'Find notes by name' },
  { name: 'Scale walk', time: 4, art: 'steps', caption: 'Learn the pattern' },
  { name: 'Groove lab', time: 3, art: 'groove', caption: 'Play funk & soul' },
];
const views = {
  practice: ['Practice', 'audio-lines'],
  fretboard: ['Fretboard', 'grid-2x2'],
  progress: ['Progress', 'chart-no-axes-column'],
};
let page,
  mode = 0,
  rounds = [],
  playback = '',
  timer = 0,
  locked = false,
  mixer = '',
  toastTimeout = 0;
let explore = { filter: 'scale', labels: 'name', selected: null },
  game = null;
const opens = () => Music.tunings[data.tuning].open;
const scale = () => Music.scale(data.tuning, data.key);
const pattern = () => Music.pattern(scale(), data.groove);
const activeReview = () => (data.review[data.tuning] ??= {});
const isFlat = () => data.key === 4;
const stringName = (s) =>
  data.tuning === 'drop' && [0, 2].includes(s) ? (s === 0 ? 'low D' : 'high D') : Music.note(opens()[s]);
const locationText = (p) => stringName(p.s) + ' string · ' + (p.f ? 'fret ' + p.f : 'open');
const round = () => (rounds[mode] ??= makeRound(mode));
const current = () => round().list[round().i];
const makeRound = (which) => Practice.createRound(data, which);
function toast(message) {
  $('#toast').textContent = message;
  $('#toast').classList.add('visible');
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => $('#toast').classList.remove('visible'), 3500);
}
function header() {
  document.title = views[page][0] + ' · Bassroom';
  $('nav').innerHTML = Object.entries(views)
    .map(
      ([k, [name, symbol]]) =>
        `<a href="#${k}" ${page === k ? 'aria-current="page"' : ''}>${icon(symbol, 18)}${name}</a>`,
    )
    .join('');
  $('#actions').innerHTML =
    btn(
      'connect',
      Studio.connected
        ? '<i class="live"></i><span id="live-note">Listening</span>'
        : icon('plug', 18) + 'Connect bass',
      'solid connect',
    ) + iconBtn('settings', 'settings', 'Settings', 'gear');
}
function navigate() {
  stopPlayback();
  page = Object.hasOwn(views, location.hash.slice(1)) ? location.hash.slice(1) : 'practice';
  header();
  render();
  window.scrollTo(0, 0);
}
function title(name, extra = '') {
  return `<div class="pageTitle"><h1>${name}</h1>${extra}</div>`;
}
function keyPicker() {
  return picker('key', keyLabels, data.key, 'Practice key', 'music-2', 'key');
}
function render() {
  const target = $('#app');
  if (page === 'progress') {
    target.innerHTML = progress();
    return;
  }
  if (page === 'fretboard') {
    target.innerHTML = explorer();
    return;
  }
  const done = data.history.filter(
    (h) => h.day === dayKey() && h.tuning === data.tuning && h.key === data.key && h.solved > 0,
  );
  target.innerHTML =
    title(
      'Today’s practice',
      `<div class="titleTools"><span class="time">${icon('clock-3', 16)} 10 min</span>${keyPicker()}</div>`,
    ) +
    '<div class="lessons">' +
    lessons
      .map(({ name, time, art, caption }, i) => {
        const completed = done.some((h) => h.mode === i);
        return btn(
          'mode',
          `<img src="assets/${art}.svg" alt=""><span class="meta">${completed ? icon('circle-check', 15) + 'Done' : '0' + (i + 1)}<b></b>${time} min</span><strong>${name}</strong><small>${caption}</small>`,
          'lesson ' + art + (mode === i ? ' active' : ''),
          `data-mode="${i}" aria-pressed="${mode === i}"`,
        );
      })
      .join('') +
    '</div><section id="panel" class="panel" aria-label="' +
    lessons[mode].name +
    '"></section>';
  renderPanel();
}
function renderPanel() {
  const el = $('#panel');
  if (!el) return;
  const r = round();
  if (r.done) {
    el.innerHTML = finished(r);
    return;
  }
  const selects = [
    () => picker('scope', scopeLabels, data.scope, 'Note pool', 'sliders-horizontal', 'plain'),
    () => picker('direction', directions, data.direction, 'Scale direction', 'arrow-down-up', 'plain'),
    () =>
      picker(
        'groove',
        Music.grooves.map((g) => g.label),
        data.groove,
        'Groove exercise',
        'drum',
        'plain',
      ),
  ];
  el.className = 'panel mode' + mode;
  el.innerHTML = `<div class="panelHead">
    <div class="counter"><span>Note ${r.i + 1} <span class="muted">/ ${r.list.length}</span></span>
    <div class="steps">${r.list.map((_, i) => `<i class="${i < r.i ? (r.results[i] === 'skip' ? 'passed' : 'done') : i === r.i ? 'here' : ''}"></i>`).join('')}</div></div>
    <div class="panelOptions">${selects[mode]()}<span class="line"></span>${iconBtn('restart', 'rotate-ccw', 'Restart round')}</div>
  </div>
  ${mode === 0 ? huntPanel(r) : mode === 1 ? scalePanel(r) : groovePanel(r)}
  <div class="controls">${controls(r)}</div>`;
}
function promptNote(p) {
  return `<span class="target">${p.name}<svg viewBox="0 0 60 10" preserveAspectRatio="none" aria-hidden="true"><path d="M2 7Q28 -1 58 5" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round"/></svg></span>`;
}
function feedback(r, fallback) {
  const p = current();
  if (r.good)
    return r.good === 'skip'
      ? 'Come back to ' + p.name + ' on the ' + locationText(p) + '.'
      : `Yes! ${p.name} · ${locationText(p)}${r.good === 'pitch' ? ' · Pitch matched' : ''}`;
  if (r.wrong) {
    const w = r.wrong,
      d = p.m - w.m;
    if (w.s !== undefined && w.s !== p.s)
      return (
        (d === 0 ? 'Right pitch!' : 'That’s ' + Music.note(w.m, isFlat()) + '.') +
        ' Try the ' +
        stringName(p.s) +
        ' string.'
      );
    if (Math.abs(d) >= 12 || (w.s === undefined && w.m < opens()[p.s]))
      return (
        'That’s ' +
        Music.pitch(w.m, isFlat()) +
        '. Aim for ' +
        Music.pitch(p.m, isFlat()) +
        ' on the ' +
        stringName(p.s) +
        ' string.'
      );
    return (
      'That’s ' +
      Music.note(w.m, isFlat()) +
      '. Move ' +
      Math.abs(d) +
      ' fret' +
      (Math.abs(d) === 1 ? '' : 's') +
      ' toward the ' +
      (d > 0 ? 'body' : 'headstock') +
      '.'
    );
  }
  if (r.hint) {
    if (!p.f) return 'Play the ' + stringName(p.s) + ' string open, without pressing a fret.';
    const path = Array.from({ length: p.f + 1 }, (_, i) => Music.note(opens()[p.s] + i, isFlat())).join(
      ' → ',
    );
    return p.f <= 5
      ? path + '. One fret per step.'
      : p.name + ' is ' + p.f + ' frets above the open ' + stringName(p.s) + ' string.';
  }
  return fallback;
}
function feedbackLine(r, fallback) {
  return `<p class="feedback ${r.good && r.good !== 'skip' ? 'correct' : r.wrong ? 'incorrect' : ''}">${feedback(r, fallback)}</p>`;
}
function huntPanel(r) {
  const p = current();
  let instruction = Studio.connected
    ? 'Play one note and let it ring. Mute between attempts.'
    : btn('connect', 'Connect your bass', 'textButton') + ' or click the fretboard below.';
  if (data.scope === 'all' && p.f % 12 === 0)
    instruction = p.f
      ? 'Find the octave above the open string.'
      : 'Play the open string, one octave below fret 12.';
  return (
    `<div class="question"><h2>Find ${promptNote(p)} on the ${stringName(p.s)} string</h2>
  ${feedbackLine(r, instruction)}</div>` + board({ max: data.scope === 'all' ? 12 : 7, r })
  );
}
function skillBlurb() {
  const notes = scale();
  const formula = notes
    .slice(1)
    .map((p, i) => p.step - notes[i].step)
    .join(' – ');
  return 'On one string, move up ' + formula + ' frets to reach the next ' + notes[0].name + '.';
}
function scalePanel(r) {
  const p = current();
  return (
    `<div class="task"><h2>${keyLabels[data.key]}</h2>${sequence(r)}
    ${feedbackLine(r, 'Play ' + p.name + ' on the ' + (data.showGuide ? locationText(p) : stringName(p.s) + ' string') + '. ' + (r.i === 0 ? 'The root names the scale.' : intervalCue(r)))}</div>` +
    board({ max: 7, r, guide: data.showGuide }) +
    '<div class="concept">On one string, a half step is one fret and a whole step is two. The distance in pitch stays the same when you change strings.</div>'
  );
}
function intervalCue(r) {
  const delta = current().m - r.list[r.i - 1].m,
    amount = Math.abs(delta);
  return (
    'Go ' +
    (delta < 0 ? 'down' : 'up') +
    ' ' +
    (amount === 2 ? 'a whole step.' : amount === 1 ? 'a half step.' : 'three semitones.')
  );
}
function sequence(r) {
  return `<div class="sequence ${r.list.length > 9 ? 'long' : ''}">${r.list
    .map(
      (p, i) =>
        `<div data-idx="${i}" class="tile ${i === r.i ? 'next' : i < r.i ? 'past' : ''}"><strong>${p.name}${mode === 2 ? '<sub>' + Math.floor(p.m / 12 - 1) + '</sub>' : ''}</strong><small>${mode === 2 ? beatName(p.beat) : i === 0 ? 'Start' : (p.step > r.list[i - 1].step ? '+' : '−') + Math.abs(p.step - r.list[i - 1].step) + ' fr'}</small></div>`,
    )
    .join('')}</div>`;
}
const beatName = (b) => 1 + Math.floor(b % 4) + (b % 1 ? ' &' : '');
function groovePanel(r) {
  const p = current(),
    low = r.list[0];
  const roles = {
    0: 'root',
    7: 'fifth',
    12: 'octave',
    9: 'sixth',
    10: 'minor seventh',
    11: 'major seventh',
  };
  return (
    `<div class="task"><h2>${keyLabels[data.key]} groove</h2>${sequence(r)}
    ${feedbackLine(r, Music.pitch(p.m, isFlat()) + ' (' + roles[p.step] + ') · ' + locationText(p) + '. ' + Music.grooves[data.groove].cue)}</div>` +
    board({ max: 7, r, guide: true }) +
    '<div class="concept">' +
    Music.pitch(low.m) +
    ' is home. ' +
    Music.pitch(low.m + 7) +
    ' is its fifth. ' +
    Music.pitch(low.m + 12) +
    ' is the same note one octave higher.</div>'
  );
}
function tempo() {
  return `<div class="tempo">${iconBtn('slower', 'minus', 'Slower')}<span>${data.bpm} <small>BPM</small></span>${iconBtn('faster', 'plus', 'Faster')}</div>`;
}
const spaceButton = (action, symbol, label, cls = 'outline', size = 18) =>
  btn(action, icon(symbol, size) + label, cls, `aria-keyshortcuts="Space" title="${label} (Space)"`);
const playAlongButton = () => spaceButton('along', 'play', 'Play along', 'solid', 16);
function controls(r) {
  const skip = btn('skip', 'Skip' + icon('arrow-right', 18), 'skip');
  const hint = btn(
    'hint',
    icon('lightbulb') + (r.hint ? 'Hide hint' : 'Show hint'),
    'outline',
    `aria-pressed="${r.hint}"`,
  );
  if (mode === 0)
    return (
      '<div class="left">' + hint + spaceButton('hear', 'volume-2', 'Hear note') + '</div>' + skip
    );
  const listen = btn(
    'demo',
    icon(playback === 'demo' ? 'square' : 'volume-2') + (playback === 'demo' ? 'Stop' : 'Listen'),
    'outline',
  );
  const guide = btn(
    'guide',
    icon(data.showGuide ? 'eye-off' : 'eye') + (data.showGuide ? 'Hide guide' : 'Guide'),
    'outline',
  );
  const loop = btn('jam', icon('repeat', 16) + 'Loop drums', 'outline');
  return `<div class="left">${listen}${mode === 1 ? guide : playAlongButton() + loop}${tempo()}</div>${skip}`;
}
// A neck drawn in the same orientation as bass tab. The open-string buttons
// are fret zero. Fret spacing decreases toward the body.
function board({ max = 7, r = null, guide = false, free = false, match = null } = {}) {
  const strings = opens(),
    cols = Array.from({ length: max + 1 }, (_, i) => i);
  const target = r ? current() : match;
  const scaleMap = !free && mode === 2 && playback !== 'jam' ? pattern() : scale();
  const pcs = scaleMap.map((p) => p.m % 12);
  const template =
    'var(--zero) ' +
    cols
      .slice(1)
      .map((f) => (2 ** (-f / 12)).toFixed(3) + 'fr')
      .join(' ');
  const css = `--cols:${template};--rows:${strings.length}`;
  function cell(s, f, m) {
    const same = (other) => other && other.f === f && other.s === s;
    const label = stringName(s) + ' string, ' + (f ? 'fret ' + f : 'open');
    let text = '',
      state = '',
      selected = same(target);
    let name = Music.note(m, isFlat());
    if (free) {
      const inKey = pcs.includes(m % 12);
      if (explore.filter === 'all' || (explore.filter === 'scale' && inKey) || same(explore.selected)) {
        text = explore.labels === 'name' || !inKey ? name : degree(m);
        state = inKey ? (pcs[0] === m % 12 ? 'root' : 'inScale') : 'neutral';
        if (same(explore.selected)) state = 'selected';
      }
    } else {
      if (guide && scaleMap.some(same)) {
        text = name;
        state = 'dim';
      }
      if (selected && (guide || r?.hint || r?.good)) {
        text = target.name;
        state = r?.good && r.good !== 'skip' ? 'yes' : 'selected';
      }
      if (
        r?.wrong &&
        !r.good &&
        (same(r.wrong) || (r.wrong.s === undefined && r.wrong.m === m && target.s === s))
      ) {
        text = name;
        state = 'wrong';
      }
    }
    if (!f && !text) text = Music.note(strings[s]);
    const cls = `spot ${f ? '' : 'zero'} ${state} ${!f && s === target?.s ? 'chosen' : ''}`;
    return btn(
      'spot',
      '<span>' + text + '</span>',
      cls,
      `data-s="${s}" data-f="${f}" aria-label="${label}${free ? ', ' + Music.pitch(m, isFlat()) : ''}"`,
    );
  }
  return `<div class="boardScroll"><div class="board ${max > 8 ? 'full' : ''}" style="${css}">
    <div class="neck"><div class="wood"></div><div class="hardware"><div></div>
      ${cols
        .slice(1)
        .map(
          (f) =>
            `<div class="metal">${[3, 5, 7, 9, 12].includes(f) ? '<i class="inlay ' + (f === 12 ? 'double' : '') + '"></i>' : ''}</div>`,
        )
        .join('')}</div>
    ${strings
      .map(
        (open, s) =>
          `<div class="stringRow ${target?.s === s ? 'active' : ''}" style="--wire:${(2.2 + (strings.length - 1 - s) * 1.03).toFixed(1)}px"><i class="wire"></i>${cols.map((f) => cell(s, f, open + f)).join('')}</div>`,
      )
      .reverse()
      .join('')}
    </div><div class="numbering">${cols.map((f) => `<span>${f}</span>`).join('')}</div></div></div>`;
}
function degree(m) {
  return ['1', '♭2', '2', '♭3', '3', '4', '♭5', '5', '♯5', '6', '♭7', '7'][(m - scale()[0].m + 120) % 12];
}
function explorer() {
  const p = explore.selected;
  const selected = p ? Music.pitch(p.m, isFlat()) : 'Explore the neck';
  let desc = p
    ? (p.s !== undefined ? locationText(p) : 'Played on bass') + ' · ' + Music.hz(p.m).toFixed(1) + ' Hz'
    : 'Click a position to hear it and find the same pitch on other strings.';
  if (p) {
    const other = opens().flatMap((m, s) =>
      s !== p.s && p.m >= m && p.m <= m + 12 ? [locationText({ s, f: p.m - m })] : [],
    );
    if (other.length) desc += ' · ' + (p.s === undefined ? 'Try ' : 'Also on ') + other.join(' or ');
  }
  return (
    title('Fretboard', keyPicker()) +
    `<section class="panel explore">
    <div class="panelHead">${picker('filter', { scale: 'Scale notes', all: 'All notes', blank: 'Blank neck' }, explore.filter, 'Visible notes', 'layers-3', 'plain')}
    ${picker('labels', { name: 'Note names', degree: 'Scale degrees' }, explore.labels, 'Labels', '', 'plain')}</div>
    <div class="task"><h2>${selected}</h2><p class="feedback">${desc}</p></div>
    ${board({ max: 12, free: true })}
    <div class="controls"><div class="left"><span class="legend"><i></i>Root</span><span class="legend"><i></i>Scale tone</span></div>
    ${btn('practiceKey', 'Practice this key ' + icon('arrow-right'), 'solid')}</div></section>
    <section class="panel guidePanel"><h2>${keyLabels[data.key]}</h2><p>${skillBlurb()}</p>
    <div class="exploreNotes">${scale()
      .map((p, i) =>
        btn(
          'example',
          '<strong>' + p.name + '</strong><span>' + locationText(p) + '</span>',
          '',
          'data-idx="' + i + '"',
        ),
      )
      .join('')}</div></section>`
  );
}
function progress() {
  const h = data.history,
    days = new Set(h.map((v) => v.day));
  const stats = [
    ['Practice days', days.size],
    ['Notes matched', h.reduce((n, v) => n + v.solved, 0)],
    ['Rounds played', h.length],
  ];
  const reviews = Object.entries(activeReview())
    .filter(([, n]) => n > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);
  return (
    title('Your progress', btn('back', 'Practice ' + icon('arrow-right'), 'solid')) +
    (profile.memoryOnly
      ? '<p>Changes will only be kept in this tab. The saved practice log is unchanged.</p>'
      : '') +
    `<div class="lessons stats">${stats.map(([name, value], i) => `<div class="lesson ${lessons[i].art}"><strong>${value}</strong><small>${name}</small><img src="assets/${lessons[i].art}.svg" alt=""></div>`).join('')}</div>
    ${
      reviews.length
        ? `<section class="panel log"><h2>Worth another try</h2><p>Positions you missed, skipped or asked about. Pick one to review it.</p>
      <div class="review">${reviews
        .map(([id]) => {
          const [s, f] = id.split('-').map(Number);
          return btn(
            'review',
            Music.note(opens()[s] + f, isFlat()) + ' · ' + locationText({ s, f }),
            'outline',
            'data-id="' + id + '"',
          );
        })
        .join('')}</div></section>`
        : ''
    }
    <section class="panel log"><h2>Recent rounds</h2>
      ${
        !h.length
          ? '<p>Finish a round to see which notes you found on your own and which ones to revisit.</p>'
          : h
              .slice(-12)
              .reverse()
              .map((v) => {
                const [y, m, d] = v.day.split('-').map(Number);
                const date = new Date(y, m - 1, d).toLocaleDateString('en', {
                  month: 'short',
                  day: 'numeric',
                });
                return `<div class="record"><span>${date}</span><strong>${lessons[v.mode].name}</strong><span>${escapeText(v.topic)}</span><b>${v.solved}/${v.total} matched</b><span>${v.timed ? v.bpm + ' BPM' : v.assisted + ' assisted'}</span></div>`;
              })
              .join('')
      }` +
    '<p class="note">Saved only in this browser. Audio is never stored.</p></section>'
  );
}
function record(r) {
  Profile.record(data, r, dayKey());
  save();
}
function finished(r) {
  const solved = r.list.length - r.skips;
  const next = mode === 2 ? 0 : mode + 1;
  const target = r.list.find((p, i) => r.results[i] !== 'yes') || r.list[0];
  const ideas = [
    'Say “' +
      target.name +
      '” out loud, then play it on the ' +
      locationText(target) +
      '. Look away and find it again.',
    'Play the first and last notes together in your mind, then on your bass. Same name, one octave apart.',
    'Take a song from your lesson. Pick one chord and play its root on beat one. Leave space before adding the fifth.',
  ];
  const retry = r.list.flatMap((p, i) =>
    r.results[i] === 'skip'
      ? [
          'bar ' +
            (p.beat < 4 ? 1 : 2) +
            ', beat ' +
            beatName(p.beat) +
            ' (' +
            Music.pitch(p.m, isFlat()) +
            ')',
        ]
      : [],
  );
  if (r.timed && retry.length)
    ideas[2] = 'Try ' + retry[0] + ' on its own. Slow down by 5 BPM and play the two bars again.';
  if (mode === 2 && !r.timed)
    ideas[2] =
      'Ready to add the drums? Listen for four clicks, then play two bars. Or loop the drums and change the last note each time.';
  const again = r.timed
    ? spaceButton('along', 'rotate-ccw', 'Play again')
    : btn('restart', icon('rotate-ccw') + 'Play again', 'outline');
  const proceed =
    mode === 2
      ? btn('jam', icon('repeat', 16) + 'Loop drums', 'outline') +
        (r.timed ? btn('restart', 'Practice slowly', 'solid') : playAlongButton())
      : btn('mode', lessons[next].name + icon('arrow-right'), 'solid', 'data-mode="' + next + '"');
  return `<div class="finished"><img src="assets/${lessons[mode].art}.svg" alt="">
    <div class="meta">${lessons[mode].name} · Round recap</div>
    <h2>${solved} of ${r.list.length} ${r.timed ? 'on the beat' : 'matched'}</h2>
    <p>${r.timed ? 'At ' + r.bpm + ' BPM · ' + r.skips + ' missed' : solved - r.assisted + ' first try · ' + r.assisted + ' assisted · ' + r.skips + ' skipped'}</p>
    <div class="takeaway">${ideas[mode]}</div>
    <div class="left">${again}${proceed}</div>
  </div>`;
}
function advance(result, fromAudio = false) {
  if (locked || !Practice.answer(round(), data, result, fromAudio)) return;
  locked = true;
  save();
  renderPanel();
  announce();
  timer = setTimeout(() => settle(), result === 'skip' ? 970 : mode === 0 ? 690 : 410);
}
function settle() {
  clearTimeout(timer);
  if (!locked) return;
  locked = false;
  const r = round();
  Practice.next(r);
  if (r.done) {
    record(r);
    render();
  } else renderPanel();
  announce();
}
function announce() {
  $('#announce').textContent = [
    $('.question h2')?.textContent,
    $('.feedback')?.textContent,
    $('.finished h2')?.textContent,
  ]
    .filter(Boolean)
    .join('. ');
}
function attempt(pos, fromAudio = false, time = Studio.now) {
  if (page === 'progress' || $('#dialog').open) return;
  if (page === 'fretboard') {
    explore.selected = pos;
    if (!fromAudio) Studio.pluck(pos.m);
    render();
    return;
  }
  if (playback === 'along') {
    scoreNote(pos, time, fromAudio);
    return;
  }
  if (playback === 'jam') {
    if (!fromAudio) Studio.pluck(pos.m, 0.42);
    const root = scale()[0].m;
    const inScale = scale().some((p) => (p.m - pos.m) % 12 === 0);
    const role =
      (pos.m - root) % 12 === 0
        ? 'Root'
        : (pos.m - root + 36) % 12 === 7
          ? 'Fifth'
          : inScale
            ? 'In the scale'
            : 'Outside the scale';
    $('.jamNote').textContent = Music.pitch(pos.m, isFlat()) + ' · ' + role;
    return;
  }
  if (locked || playback || round().done) return;
  if (!fromAudio) Studio.pluck(pos.m, 0.55);
  const p = current();
  if (Practice.matches(p, pos, fromAudio)) {
    advance('yes', fromAudio);
  } else {
    const r = round();
    r.wrong = pos;
    r.miss = true;
    renderPanel();
    announce();
  }
}
function stopPlayback() {
  if (locked) settle();
  Studio.halt();
  playback = '';
  game = null;
}
function demo() {
  if (playback) {
    stopPlayback();
    renderPanel();
    return;
  }
  if (locked) return;
  const r = round();
  playback = 'demo';
  renderPanel();
  const notes = r.list.map((p, i) => (mode === 1 ? { ...p, beat: i } : p));
  Studio.run({
    bpm: data.bpm,
    length: mode === 1 ? notes.length * 2 : 16,
    notes,
    drums: mode === 2,
    onTick: (slot) => {
      const i = notes.findIndex((p) => p.beat * 2 === slot);
      if (i < 0) return;
      document.querySelectorAll('.tile').forEach((el, k) => el.classList.toggle('playing', k === i));
      const p = notes[i];
      $('.feedback').textContent = 'Listen · ' + p.name + ' on the ' + locationText(p);
      $('.boardScroll').outerHTML = board({ match: p, guide: true });
    },
    onEnd: () => {
      playback = '';
      renderPanel();
    },
  });
}
function playAlong() {
  stopPlayback();
  rounds[mode] = makeRound(mode);
  const r = round();
  playback = 'along';
  game = { hits: new Set() };
  $('#panel').innerHTML =
    `<div class="task playGame"><div class="meta">${data.bpm} BPM · ${Music.grooves[data.groove].label}</div>
    <h2 id="count">Get ready</h2>${sequence(r)}<p class="feedback">Four clicks, then follow the moving beat.</p></div>
    ${board({ match: r.list[0], guide: true })}<div class="controls"><p class="score">0 / ${r.list.length} matched</p>${spaceButton('end', 'square', 'Stop', 'outline', 16)}</div>`;
  const timing = Studio.run({
    bpm: data.bpm,
    countIn: true,
    length: 16,
    drums: true,
    onTick: (slot) => {
      if (slot < 0) {
        if (slot % 2 === 0) $('#count').textContent = 'Count in · ' + (5 + slot / 2);
        return;
      }
      $('#count').textContent = 'Bar ' + (slot < 8 ? 1 : 2) + ' · ' + beatName(slot / 2);
      const idx = r.list.findIndex((p) => p.beat * 2 === slot);
      if (idx < 0) {
        if (data.groove === 2 && [2, 12].includes(slot)) {
          $('.feedback').textContent = 'Mute the strings and leave this beat empty.';
          $('.tile.playing')?.classList.remove('playing');
          $('.boardScroll').outerHTML = board({ guide: true });
        }
        return;
      }
      const p = r.list[idx];
      document.querySelectorAll('.tile').forEach((el, i) => el.classList.toggle('playing', i === idx));
      $('.boardScroll').outerHTML = board({ match: p, guide: true });
      $('.feedback').textContent = p.name + ' · ' + locationText(p);
    },
    onEnd: () => {
      Practice.finishTimed(r, game, data.bpm);
      record(r);
      stopPlayback();
      render();
      announce();
    },
  });
  Object.assign(game, timing);
}
function scoreNote(pos, time, fromAudio) {
  const r = round();
  const idx = Practice.hit(r, game, pos, time, fromAudio);
  if (!fromAudio) Studio.pluck(pos.m, 0.29, undefined, false);
  if (idx < 0) {
    $('.feedback').textContent = 'Try the next beat.';
    return;
  }
  $('.tile[data-idx="' + idx + '"]').classList.add('hit');
  $('.score').textContent = game.hits.size + ' / ' + r.list.length + ' matched';
  $('.feedback').textContent = 'In time! ' + r.list[idx].name;
}

// An unscored practice vamp. A new suggestion every four bars, but the
// player can stay on a single idea for as long as it feels useful.
function jam() {
  stopPlayback();
  playback = 'jam';
  const root = scale()[0].m;
  const name = Music.pitch(root),
    fifth = Music.pitch(root + 7),
    high = Music.pitch(root + 12);
  const prompts = [
    'Play ' + name + ' on beat 1 and ' + fifth + ' on beat 3. Let both notes ring.',
    'Keep the same two notes. Cut them short by relaxing your fretting hand.',
    'Play ' + name + ' on beat 1, then ' + high + ' on the “&” after beat 2.',
    'Leave the first bar simple. Answer it with a fill in the second bar.',
    'Choose any three notes. Come home to ' + name + ' on beat 1.',
  ];
  $('#panel').innerHTML =
    `<div class="task playGame"><div class="meta">Drum loop · ${keyLabels[data.key]}</div>
    <div class="sequence pulse">${[1, 2, 3, 4].map((n) => '<div class="tile"><strong>' + n + '</strong></div>').join('')}</div>
    <p class="feedback">${prompts[0]}</p></div>
    ${board({ guide: true })}<div class="controls"><div class="left">${btn('end', icon('square', 16) + 'Stop loop', 'solid')}${tempo()}</div><span class="jamNote">Play freely · No score</span></div>`;
  Studio.run({
    bpm: data.bpm,
    drums: true,
    length: 16,
    loop: true,
    onTick: (slot, n) => {
      if (slot % 2 !== 0) return;
      document
        .querySelectorAll('.pulse .tile')
        .forEach((el, i) => el.classList.toggle('playing', i === (slot / 2) % 4));
      if (n % 32 === 0) $('.feedback').textContent = prompts[Math.floor(n / 32) % prompts.length];
    },
  });
}
const dialog = $('#dialog');
let connecting = false,
  inputMessage = '',
  chosenInput = '',
  lastName = '';
function modal(name, body) {
  if (playback) {
    stopPlayback();
    renderPanel();
  }
  mixer = name;
  dialog.innerHTML =
    `<div class="modalTop"><h2 id="modal-heading">${name === 'audio' ? 'Connect bass' : 'Settings'}</h2>${iconBtn('close', 'x', 'Close')}</div>` +
    body;
  if (!dialog.open) dialog.showModal();
}
function settings() {
  modal(
    'settings',
    `<label class="field">Bass tuning<select id="tuning">${options(tuneLabels, data.tuning)}</select></label>
    <p class="note">Changing tuning starts fresh rounds. Your practice history stays here.</p>
    <label class="field">Playback volume <output id="vol">${data.volume}%</output>
    <input id="volume" type="range" min="0" max="100" step="1" value="${data.volume}"></label>
    <label class="field">Tempo <output id="speed">${data.bpm} BPM</output>
    <input id="bpm" type="range" min="45" max="130" step="1" value="${data.bpm}"></label>
    <div class="shortcuts"><span>Note hunt shortcuts</span><p><kbd>H</kbd> Hint <kbd>Space</kbd> Hear note <kbd>S</kbd> Skip</p></div>
    <div class="shortcuts"><span>Groove lab shortcut</span><p><kbd>Space</kbd> Start or stop Play along</p></div>
    ${btn('close', 'Done', 'solid wide')}`,
  );
}
function audioSetup() {
  const live = Studio.connected;
  modal(
    'audio',
    `<div class="setup"><ol><li>Connect your bass to a compatible audio interface. Use a USB data cable to connect the interface to your device.</li>
    <li>Use headphones and a clean tone. On the DNAfx, choose Clean Finger and turn off effects and drums.</li>
    <li>Allow microphone access and choose the USB input. Pluck one open string at a time.</li></ol></div>
    ${
      live
        ? `<label class="field">Audio input<select id="device"><option>Loading inputs…</option></select></label>
      <div class="tuner"><strong id="pitch">—</strong><div><span id="frequency">Play an open string</span><div class="meter"><div id="level"></div></div><small id="tuneInfo">Aim for a steady note.</small></div></div>
      <label class="field">Input sensitivity<select id="threshold">${options({ 0.001: 'High · quiet signal', 0.004: 'Normal', 0.012: 'Low · noisy room' }, data.threshold)}</select></label>`
        : ''
    }
    <p class="error" role="alert">${escapeText(inputMessage)}</p>
    <div class="modalActions">${
      live
        ? btn('disconnect', 'Disconnect', 'outline') +
          btn('close', 'Start playing ' + icon('arrow-right'), 'solid')
        : btn(
            'enable',
            icon('mic') + (connecting ? 'Waiting for access…' : 'Enable audio input'),
            'solid wide',
            connecting ? 'disabled' : '',
          )
    }</div>
    <p class="note">Audio stays on this device. Bassroom checks pitch, so identical notes on different strings sound the same to it.</p>`,
  );
  if (live) listInputs();
}
async function listInputs() {
  const select = $('#device');
  if (!select) return;
  try {
    const inputs = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'audioinput');
    const chosen = Studio.track?.getSettings().deviceId || chosenInput;
    select.innerHTML = options(
      Object.fromEntries(inputs.map((item, i) => [item.deviceId, item.label || 'Audio input ' + (i + 1)])),
      chosen,
    );
  } catch {
    select.innerHTML = '<option>System default</option>';
  }
}
async function enable(deviceId = '', auto = true) {
  if (connecting) return;
  connecting = true;
  inputMessage = '';
  chosenInput = deviceId;
  audioSetup();
  const events = {
    noiseFloor: () => data.threshold,
    enabled: () => !dialog.open && page !== 'progress' && !locked && playback !== 'demo',
    onLost: () => {
      inputMessage = 'The input was disconnected. Plug it in and enable it again.';
      header();
      render();
      if (dialog.open && mixer === 'audio') audioSetup();
      else toast(inputMessage);
    },
    onNote: (pitch, at) => attempt({ m: pitch.midi }, true, at),
    onLevel: (rms, info) => {
      const name = info ? Music.pitch(info.midi, isFlat()) : 'Listening';
      if ($('#live-note') && lastName !== name) {
        $('#live-note').textContent = name;
        lastName = name;
      }
      if (!$('#level')) return;
      $('#level').style.width = Math.min(100, Math.sqrt(rms) * 215) + '%';
      $('#pitch').textContent = info ? name : '—';
      $('#frequency').textContent = info
        ? info.freq.toFixed(1) + ' Hz · ' + (info.cents > 0 ? '+' : '') + info.cents + ' cents'
        : 'Play an open string';
      $('#tuneInfo').textContent = !info
        ? 'Mute the other strings.'
        : Math.abs(info.cents) <= 6
          ? 'In tune'
          : info.cents < 0
            ? 'A little flat · tune up'
            : 'A little sharp · tune down';
    },
  };
  try {
    if (!(await Studio.connect(deviceId, events))) return;
    if (auto && dialog.open && mixer === 'audio') {
      const inputs = await navigator.mediaDevices.enumerateDevices();
      const preferred = inputs.find(
        (d) =>
          d.kind === 'audioinput' &&
          d.deviceId !== 'default' &&
          (d.deviceId === data.device || /dnafx|harley benton/i.test(d.label)),
      );
      if (preferred && preferred.deviceId !== Studio.track?.getSettings().deviceId && dialog.open) {
        chosenInput = preferred.deviceId;
        await Studio.connect(chosenInput, events);
      }
    }
    if (!dialog.open || mixer !== 'audio') {
      Studio.disconnect();
      return;
    }
    data.device = Studio.track?.getSettings().deviceId || chosenInput;
    save();
  } catch (e) {
    Studio.disconnect();
    inputMessage =
      {
        NotAllowedError:
          'Microphone access is off. Allow access in your browser and device settings, then try again.',
        NotFoundError: 'No input found. Check the USB cable and your device’s audio input settings.',
        NotReadableError: 'The input is busy. Close other audio apps and try again.',
        OverconstrainedError: 'That input is unavailable. Reconnect it or use the system input.',
      }[e.name] || e.message;
  } finally {
    connecting = false;
    lastName = '';
    header();
    render();
    if (dialog.open && mixer === 'audio') audioSetup();
  }
}
function changeMode(i, reset = false) {
  stopPlayback();
  mode = i;
  if (reset || rounds[mode]?.done) rounds[mode] = null;
  if (page !== 'practice') location.hash = 'practice';
  else render();
}
function showHint() {
  if (locked || round().done) return;
  const r = round();
  r.help = true;
  r.hint = !r.hint;
  r.wrong = null;
  renderPanel();
  announce();
}
const actions = {
  mode: (b) => changeMode(Number(b.dataset.mode)),
  restart: () => changeMode(mode, true),
  back: () => changeMode(0),
  practiceKey: () => changeMode(1, true),
  hint: showHint,
  skip: () => {
    if (playback) {
      stopPlayback();
      renderPanel();
    }
    advance('skip');
  },
  hear: () => {
    if (!locked && current()) Studio.pluck(current().m);
  },
  spot: (b) => {
    const s = Number(b.dataset.s),
      f = Number(b.dataset.f);
    attempt({ s, f, m: opens()[s] + f });
  },
  example: (b) => attempt(scale()[Number(b.dataset.idx)]),
  guide: () => {
    stopPlayback();
    data.showGuide = !data.showGuide;
    save();
    renderPanel();
  },
  demo,
  along: playAlong,
  jam,
  end: () => {
    stopPlayback();
    renderPanel();
  },
  slower: () => setTempo(-5),
  faster: () => setTempo(5),
  connect: () => {
    inputMessage = '';
    audioSetup();
  },
  settings,
  close: () => dialog.close(),
  enable: () => enable(),
  disconnect: () => {
    Studio.disconnect();
    dialog.close();
    header();
    render();
    toast('Audio input off. Click the neck to play.');
  },
  review: (b) => {
    const [s, f] = b.dataset.id.split('-').map(Number);
    const m = opens()[s] + f;
    const target = { s, f, m, name: Music.note(m, isFlat()) };
    data.scope = 'all';
    save();
    rounds[0] = Practice.createRound(data, 0, { focus: target });
    changeMode(0);
  },
};
function setTempo(by) {
  const previous = playback;
  stopPlayback();
  data.bpm = Math.max(45, Math.min(130, data.bpm + by));
  save();
  if (previous === 'demo') demo();
  else if (previous === 'jam') jam();
  else renderPanel();
}
document.addEventListener('click', (event) => {
  const b = event.target.closest('button');
  if (!b || !Object.hasOwn(actions, b.dataset.action)) return;
  const keyboard = event.detail === 0;
  actions[b.dataset.action](b);
  if (keyboard && !b.isConnected && !dialog.open) {
    const sel = b.dataset.action === 'spot' ? `[data-s="${b.dataset.s}"][data-f="${b.dataset.f}"]` : '';
    $(`[data-action="${b.dataset.action}"]` + sel)?.focus({ preventScroll: true });
  }
});
document.addEventListener('change', (e) => {
  const { id, value } = e.target;
  if (id === 'device') {
    enable(value, false);
    return;
  }
  if (id === 'threshold') {
    data.threshold = Number(value);
    save();
    return;
  }
  if (['filter', 'labels'].includes(id)) {
    explore[id] = value;
    render();
    return;
  }
  if (!['key', 'tuning', 'scope', 'direction', 'groove'].includes(id)) return;
  stopPlayback();
  data[id] = ['key', 'groove'].includes(id) ? Number(value) : value;
  if (id === 'tuning' || id === 'key') {
    rounds = [];
    explore.selected = null;
    if (id === 'key') data.scope = 'scale';
  } else rounds[mode] = null;
  save();
  render();
});
document.addEventListener('input', (e) => {
  const { id, value } = e.target;
  if (id === 'volume') {
    data.volume = Number(value);
    Studio.setVolume(data.volume / 100);
    $('#vol').textContent = value + '%';
    save();
  }
  if (id === 'bpm') {
    data.bpm = Number(value);
    $('#speed').textContent = value + ' BPM';
    save();
    render();
  }
});
dialog.addEventListener('close', () => {
  if (connecting) Studio.disconnect();
  mixer = '';
  dialog.innerHTML = '';
});
dialog.addEventListener('click', (e) => {
  if (e.target !== dialog) return;
  const rect = dialog.getBoundingClientRect();
  if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom)
    dialog.close();
});
document.addEventListener('keydown', (e) => {
  if (
    page !== 'practice' ||
    dialog.open ||
    locked ||
    e.defaultPrevented ||
    e.isComposing ||
    e.metaKey ||
    e.altKey ||
    e.ctrlKey ||
    e.target.isContentEditable ||
    e.target.matches('select,input,textarea')
  )
    return;
  if (e.key === ' ') {
    if (e.shiftKey || e.target.closest('button,a')) return;
    const button = $('#panel [aria-keyshortcuts="Space"]');
    if (!button) return;
    e.preventDefault();
    if (!e.repeat) button.click();
    return;
  }
  if (mode !== 0 || e.repeat || round().done) return;
  if (e.key.toLowerCase() === 'h') showHint();
  if (e.key.toLowerCase() === 's') actions.skip();
});
window.addEventListener('hashchange', navigate);
window.addEventListener('pagehide', () => {
  stopPlayback();
  Studio.disconnect();
});
window.addEventListener('pageshow', (e) => {
  if (e.persisted) {
    header();
    render();
  }
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && playback) {
    stopPlayback();
    renderPanel();
  }
});
navigator.mediaDevices?.addEventListener?.('devicechange', listInputs);
navigate();
