// Otter Haul sound. The two tunes and the big effects are recordings in sound/.
// Small effects, and anything whose file is missing, are synthesised here.
// 'all' plays music and effects, 'sfx' effects only, 'off' nothing.
let soundMode = 'all';

// One note into `out` at time `t`.
function note(c, out, t, freq, dur, { type = 'triangle', vol = .07, to, attack = .008 } = {}) {
  const o = c.createOscillator(), g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(.0001, t + Math.max(dur, attack + .02));
  o.connect(g).connect(out);
  o.start(t);
  o.stop(t + Math.max(dur, attack + .02) + .02);
}
// Filtered noise: water, wings and the shaker.
const noises = new WeakMap();
function noise(c, out, t, dur, { from, to = from, vol, type = 'lowpass' }) {
  if (!noises.has(c)) {
    const buffer = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    noises.set(c, buffer);
  }
  const src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
  src.buffer = noises.get(c);
  f.type = type;
  f.frequency.setValueAtTime(from, t);
  f.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  src.connect(f).connect(g).connect(out);
  src.start(t, Math.random() * .1, dur + .02);
}

/* ---------- the player ---------- */
// Loop lengths in seconds. Each tune's file repeats its opening at the end, so the loop can
// sit clear of the silence that MP3 adds at both edges.
const TUNES = { day: 50.00519, night: 72.02739, winter: 69.28075, ruins: 63.48322 }, LOOP_FROM = .1;
const TUNE_LEVEL = { day: .9, night: 1.2, winter: 1.1, ruins: 1 };
const SAMPLES = ['bigwin', 'stop', 'splash', 'scatter', 'coins', 'reel', 'chest', 'win', 'tense', 'level', 'catch', 'king', 'spin', 'horn', 'wave', 'thunder', 'giant', 'cannon', 'shell'];
const MUSIC_LEVEL = .62, FX_LEVEL = 1.1;

const audio = (() => {
  let ac, fx, tunes, water, playing = null, level = null, ducked = false, local = 'day';
  const asked = new Set(), files = {}, buffers = {}; // downloaded bytes, then decoded sound
  function ctx() {
    if (!ac) {
      ac = new AudioContext();
      const limit = ac.createDynamicsCompressor();
      limit.connect(ac.destination);
      fx = ac.createGain();
      tunes = ac.createGain();
      water = ac.createBiquadFilter(); // closes over the music during a dive
      water.type = 'lowpass';
      water.frequency.value = 18000;
      fx.connect(limit);
      tunes.connect(water).connect(limit);
      levels();
    }
    // after a call or a locked screen iPhones say 'interrupted', not 'suspended'
    if (ac.state !== 'running' && !document.hidden) ac.resume();
    decode();
    return ac;
  }
  function decode() {
    for (const name of Object.keys(files)) {
      const bytes = files[name];
      delete files[name];
      ac.decodeAudioData(bytes, buffer => { buffers[name] = buffer; if (TUNES[name]) music(); }, () => {});
    }
  }
  function levels() {
    if (!ac) return;
    fx.gain.setTargetAtTime(soundMode === 'off' ? 0 : FX_LEVEL, ac.currentTime, .02);
    tunes.gain.setTargetAtTime(soundMode === 'all' ? MUSIC_LEVEL * (ducked ? .35 : 1) : 0, ac.currentTime, .12);
  }
  // Puts on the tune for where the player is. Each rise of the tide plays it a little faster.
  function music() {
    if (!ac) return;
    const name = level === null ? local : 'night', now = ac.currentTime;
    if (playing?.name !== name && buffers[name]) {
      if (playing) {
        playing.gain.gain.setTargetAtTime(0, now, .35);
        playing.source.stop(now + 2.500);
      }
      const source = ac.createBufferSource(), gain = ac.createGain();
      source.buffer = buffers[name];
      source.loop = true;
      source.loopStart = LOOP_FROM;
      source.loopEnd = LOOP_FROM + TUNES[name];
      gain.gain.setValueAtTime(0, now);
      gain.gain.setTargetAtTime(TUNE_LEVEL[name], now, .3);
      source.connect(gain).connect(tunes);
      source.start(now, LOOP_FROM);
      playing = { name, source, gain };
    }
    if (playing?.name === 'night') playing.source.playbackRate.setTargetAtTime(1 + (level || 0) * .025, now, .4);
  }
  document.addEventListener('visibilitychange', () => { if (ac) document.hidden ? ac.suspend() : ac.resume(); });
  const safely = f => (...args) => { try { return f(...args); } catch { /* no audio on this device */ } };
  return {
    // Downloads one file. Never fails: without the file a synthesised sound plays instead.
    load: async name => {
      asked.add(name);
      try {
        const reply = await fetch(`sound/${name}.mp3`);
        if (reply.ok) files[name] = await reply.arrayBuffer();
        if (ac) decode();
      } catch { /* offline, or opened from a folder */ }
    },
    // Browsers only allow sound after a tap, so this is called from one.
    start: safely(() => { ctx(); }),
    levels: safely(levels),
    // The tune of a place. It is fetched the first time, and the old one plays on until it is there.
    place: name => {
      local = name;
      if (!buffers[name] && !asked.has(name)) audio.load(name);
      safely(music)();
    },
    tide: safely(n => { level = n; music(); }),
    under: safely(on => { if (ac) water.frequency.setTargetAtTime(on ? 520 : 18000, ac.currentTime, .35); }),
    duck: safely(on => { ducked = on; levels(); }),
    play: safely(f => { if (soundMode !== 'off') { const c = ctx(); f(c, fx, c.currentTime); } }),
    // Plays a recording and returns true, or returns false if it isn't there.
    sample: (name, { vol = 1, rate = 1, at = 0 } = {}) => {
      if (soundMode === 'off') return true;
      try {
        ctx();
        if (!buffers[name]) return false;
        const source = ac.createBufferSource(), gain = ac.createGain();
        source.buffer = buffers[name];
        source.playbackRate.value = rate;
        gain.gain.value = vol;
        source.connect(gain).connect(fx);
        source.start(ac.currentTime + at);
        return true;
      } catch { return false; }
    }
  };
})();

/* ---------- effects ---------- */
const sfx = (() => {
  const tone = (freq, dur = .1, { at = 0, ...opts } = {}) => audio.play((c, out, t) => note(c, out, t + at, freq, dur, opts));
  const wash = (dur, from, to, vol, { at = 0, type } = {}) => audio.play((c, out, t) => noise(c, out, t + at, dur, { from, to, vol, type }));
  const run = (notes, step = .1, opts = {}) => notes.forEach((f, i) => tone(f, .22, { ...opts, at: (opts.at || 0) + i * step }));
  const semi = (base, n) => base * 2 ** (Math.min(n, 16) / 12);
  const bubbles = n => { for (let i = 0; i < n; i++) { const f = 300 + Math.random() * 500; tone(f, .09, { type: 'sine', to: f * 1.9, vol: .05, at: i * .07 + Math.random() * .05 }); } };
  const hear = (name, opts, otherwise) => { if (!audio.sample(name, opts)) otherwise?.(); };
  return {
    press: () => tone(1900, .03, { type: 'sine', to: 900, vol: .05 }),
    cast: () => hear('spin', { vol: .3 }, () => tone(520, .18, { to: 240, vol: .05 })),
    stop: c => hear('stop', { vol: .45, rate: .94 + c * .03 }, () => tone(150 + c * 22, .07, { type: 'square', vol: .035 })),
    // each scatter in a row sounds higher
    lantern: n => hear('scatter', { vol: .7, rate: 1 + n * .12 }, () => run([semi(660, n * 3), semi(880, n * 3)], .08, { type: 'sine', vol: .1 })),
    chest: n => { hear('chest', { vol: .45, rate: 1 + n * .1 }); run([semi(1320, n * 2), semi(1760, n * 2)], .05, { vol: .05, at: .1 }); },
    tense: () => hear('tense', { vol: .9 }, () => tone(280, .9, { type: 'sawtooth', to: 880, vol: .022 })),
    line: big => hear('win', { vol: big ? .8 : .55, rate: big ? 1 : 1.06 }, () => run(big ? [523, 659, 784, 1047, 1319] : [660, 880])),
    // the longer the run of fish, the higher the note
    pop: n => hear('catch', { vol: .55, rate: semi(.9, Math.min(n, 12)) }, () => tone(semi(480, n), .1, { type: 'sine', vol: .11, to: semi(960, n) })),
    trophy: () => { hear('catch', { vol: .65, rate: .8 }); hear('coins', { vol: .4 }); tone(130, .3, { type: 'sine', to: 70, vol: .2 }); },
    gulp: () => tone(320, .14, { type: 'sine', to: 160, vol: .09 }),
    horn: () => hear('horn', { vol: .8 }, () => { tone(98, 1.3, { type: 'sawtooth', vol: .09, attack: .08 }); tone(147, 1.3, { type: 'sawtooth', vol: .06, attack: .08 }); }),
    // the first bolt is the loudest
    thunder: n => hear('thunder', { vol: n ? .5 : .95, rate: 1 + n * .07 }, () => { wash(.09, 7000, 2500, .2); wash(1.2, 900, 90, .16, { at: .05 }); }),
    giant: () => hear('giant', { vol: .95 }, () => { tone(60, .7, { type: 'sine', to: 30, vol: .3 }); wash(1.1, 2500, 200, .16); }),
    cannon: () => hear('cannon', { vol: .8 }, () => { tone(90, .5, { type: 'sine', to: 35, vol: .3 }); wash(.6, 1800, 100, .2); }),
    shell: () => hear('shell', { vol: .8 }, () => run([523, 784, 1047, 1568, 2093], .07, { type: 'sine', vol: .08 })),
    wave: () => hear('wave', { vol: .85 }, () => wash(1.5, 300, 3000, .12)),
    splash: () => hear('splash', { vol: .8 }, () => wash(.5, 3200, 400, .1)),
    tide: () => hear('level', { vol: .9 }, () => wash(1.5, 250, 2600, .07)),
    trigger: () => { hear('level', { vol: .65, rate: 1.12 }); run([523, 659, 784, 1047, 1319, 1568], .09, { vol: .05 }); },
    tick: () => tone(1500, .03, { type: 'square', vol: .010 }),
    coins: () => hear('coins', { vol: .5 }),
    fanfare: () => hear('bigwin', { vol: 1 }, () => run([392, 523, 659, 784, 659, 1047], .13)),
    tier: n => hear('level', { vol: .8, rate: 1 + n * .08 }, () => run([523, 659, 784, 1047], .08)),
    // two honks over four wing beats
    pelican: () => {
      for (let i = 0; i < 4; i++) wash(.16, 900, 300, .09, { at: i * .24 });
      for (const at of [.1, .34]) { tone(420, .17, { type: 'sawtooth', to: 250, vol: .05, at }); tone(630, .15, { type: 'square', to: 370, vol: .018, at }); }
    },
    plop: () => hear('catch', { vol: .7, rate: .75 }, () => { tone(620, .12, { type: 'sine', to: 170, vol: .14 }); wash(.18, 2400, 600, .06); }),
    reel: () => hear('reel', { vol: .4 }, () => { for (let i = 0; i < 12; i++) tone(1100 + i * 45, .02, { type: 'square', vol: .022, at: i * .055 }); }),
    dive: () => bubbles(9),
    creak: () => hear('chest', { vol: .5 }, () => tone(130, .18, { type: 'sawtooth', to: 230, vol: .035 })),
    loot: v => { hear('coins', { vol: .55, at: .12, rate: v >= 5 ? .9 : 1.05 }); for (let i = 0; i < Math.min(v, 8); i++) tone(1400 + Math.random() * 1400, .07, { vol: .04, at: .1 + i * .05 }); },
    pearl: () => { hear('scatter', { vol: .9 }); run([784, 1175, 1568, 2349], .08, { type: 'sine', vol: .09 }); },
    // two snaps and a sulk
    crab: () => { for (const at of [.05, .17]) { tone(900, .04, { type: 'square', to: 300, vol: .06, at }); wash(.05, 5000, 1500, .07, { at }); } tone(330, .35, { to: 160, vol: .08, at: .3 }); },
    legend: () => { hear('king', { vol: .5, rate: 1.1 }, () => tone(98, .9, { type: 'sine', to: 196, vol: .2 })); run([1047, 1319, 1568, 2093, 2637, 3136], .07, { type: 'sine', vol: .04 }); },
    king: () => { hear('king', { vol: .85 }, () => wash(.7, 4000, 300, .12)); hear('bigwin', { vol: .7, at: .7 }); }
  };
})();
