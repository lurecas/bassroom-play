/* exported Studio */
// Local Web Audio graph. The input branch ends at an analyser. No monitoring,
// recording, network requests or audio data in local storage.
const Studio = (() => {
  let ctx,
    bus,
    kit,
    volume = 0.6,
    stream,
    source,
    sampler,
    frame,
    session = 0,
    guard = 0;
  let clock = 0,
    voices = new Set(),
    markers = new Set();
  function ready() {
    if (!ctx) {
      const Audio = window.AudioContext || window.webkitAudioContext;
      ctx = new Audio({ latencyHint: 'interactive' });
      bus = ctx.createGain();
      bus.gain.value = volume;
      bus.connect(ctx.destination);
      kit = KIT.map((sample) => {
        const bytes = Uint8Array.from(atob(sample), (c) => c.charCodeAt(0));
        const values = new Int16Array(bytes.buffer);
        const b = ctx.createBuffer(1, values.length, 48000);
        const d = b.getChannelData(0);
        for (let i = 0; i < values.length; i++) d[i] = values[i] / 32768;
        return b;
      });
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  function voice(node, gain, at, until) {
    node.connect(gain);
    gain.connect(bus);
    voices.add(node);
    node.onended = () => {
      voices.delete(node);
      node.disconnect();
      gain.disconnect();
    };
    node.start(at);
    if (until) node.stop(until);
  }
  // Individually tuned reference notes for A/B listening and basic exercises.
  function pluck(midi, duration = 0.84, at, protect = true) {
    ready();
    at = at ?? ctx.currentTime;
    if (protect) guard = Math.max(guard, at + duration + 0.15);
    const f = Music.hz(midi);
    [1, 0.63, 0.36, 0.19, 0.09, 0.04].forEach((a, i) => {
      const osc = ctx.createOscillator(),
        vol = ctx.createGain();
      osc.frequency.setValueAtTime(f * (i + 1) * 1.004, at);
      osc.frequency.exponentialRampToValueAtTime(f * (i + 1), at + 0.03);
      const g = vol.gain;
      g.setValueAtTime(0, at);
      g.linearRampToValueAtTime(0.32 * a, at + 0.008);
      g.exponentialRampToValueAtTime(0.22 * a, at + 0.065);
      g.exponentialRampToValueAtTime((0.09 * a) / (i + 1), at + duration - 0.045);
      g.linearRampToValueAtTime(0, at + duration);
      voice(osc, vol, at, at + duration + 0.005);
    });
  }
  function hit(i, at, amp) {
    const player = ctx.createBufferSource(),
      gain = ctx.createGain();
    player.buffer = kit[i];
    gain.gain.value = amp;
    voice(player, gain, at);
  }
  function halt() {
    clearInterval(clock);
    clock = 0;
    markers.forEach(clearTimeout);
    markers.clear();
    voices.forEach((v) => {
      try {
        v.stop();
      } catch {
        // A scheduled voice may have ended before its cleanup callback.
      }
    });
    voices.clear();
    guard = 0;
  }
  // Schedule against the audio clock. UI timers are for the cursor only.
  function run({ bpm, length, loop = false, countIn = false, drums = false, notes = [], onTick, onEnd }) {
    ready();
    halt();
    const half = 30 / bpm,
      start = ctx.currentTime + 0.09 + (countIn ? 8 * half : 0);
    let next = countIn ? -8 : 0,
      ended = false;
    function later(fn, at) {
      const ref = setTimeout(
        () => {
          markers.delete(ref);
          fn();
        },
        Math.max(0, 1000 * (at - ctx.currentTime)),
      );
      markers.add(ref);
    }
    function fill() {
      while (!ended && start + next * half < ctx.currentTime + 0.13) {
        const at = start + next * half,
          n = next++,
          slot = n < 0 ? n : n % length;
        if (!loop && n >= length) {
          ended = true;
          clearInterval(clock);
          clock = 0;
          later(() => {
            guard = 0;
            onEnd?.();
          }, at);
          break;
        }
        if (at < ctx.currentTime - 0.05) continue;
        if (slot < 0) {
          if (slot % 2 === 0) hit(2, at, slot === -8 ? 0.86 : 0.56);
        } else {
          if (drums) {
            hit(2, at, slot % 2 === 0 ? 0.37 : 0.2);
            if (slot % 8 === 0 || slot % 8 === 4 || slot === 11) hit(0, at, 0.84);
            if (slot % 4 === 2) hit(1, at, 0.55);
          }
          const target = notes.find((p) => p.beat * 2 === slot);
          if (target) pluck(target.m, Math.min(0.8, half * 1.48), at);
        }
        later(() => onTick?.(slot, n), at);
      }
    }
    clock = setInterval(fill, 30);
    fill();
    return { start, half };
  }
  function disconnect() {
    session++;
    cancelAnimationFrame(frame);
    stream?.getTracks().forEach((t) => t.stop());
    source?.disconnect();
    stream = null;
    source = null;
    sampler = null;
  }
  async function connect(deviceId, events) {
    disconnect();
    const ticket = session;
    ready();
    if (!navigator.mediaDevices?.getUserMedia)
      throw Error('Use a browser with microphone support and open Bassroom over HTTPS or on localhost.');
    const incoming = await navigator.mediaDevices.getUserMedia({
      video: false,
      audio: {
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: false,
        ...(deviceId ? { deviceId: { exact: deviceId } } : {}),
      },
    });
    if (session !== ticket) {
      incoming.getTracks().forEach((t) => t.stop());
      return false;
    }
    stream = incoming;
    const track = stream.getAudioTracks()[0];
    track.onended = () => {
      if (session === ticket) {
        disconnect();
        events.onLost();
      }
    };
    source = ctx.createMediaStreamSource(stream);
    const hp = ctx.createBiquadFilter(),
      lp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 25;
    lp.type = 'lowpass';
    lp.frequency.value = 520;
    sampler = ctx.createAnalyser();
    sampler.fftSize = 2 ** Math.ceil(Math.log2(ctx.sampleRate * 0.082));
    source.connect(hp).connect(lp).connect(sampler);
    const raw = new Float32Array(sampler.fftSize),
      detect = Music.detector(ctx.sampleRate);
    const gate = Music.noteGate();
    let last = 0;
    function listen(time) {
      if (ticket !== session) return;
      frame = requestAnimationFrame(listen);
      if (time - last < 26) return;
      last = time;
      sampler.getFloatTimeDomainData(raw);
      let energy = 0;
      for (const v of raw) energy += v * v;
      const rms = Math.sqrt(energy / raw.length);
      const info = rms > events.noiseFloor() ? detect(raw) : null;
      events.onLevel(rms, info);
      if (gate(info) && ctx.currentTime >= guard && events.enabled()) {
        events.onNote(info, ctx.currentTime - 0.098);
      }
    }
    frame = requestAnimationFrame(listen);
    return true;
  }
  return {
    ready,
    pluck,
    run,
    halt,
    connect,
    disconnect,
    get now() {
      return ctx?.currentTime || 0;
    },
    get track() {
      return stream?.getAudioTracks()[0];
    },
    get connected() {
      return Boolean(stream?.active);
    },
    setVolume(v) {
      volume = v;
      if (bus) bus.gain.setTargetAtTime(v, ctx.currentTime, 0.015);
    },
  };
})();
