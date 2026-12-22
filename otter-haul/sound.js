// Otter Haul sound: every effect and both tunes are synthesised here. No audio files.
// 'all' plays music and effects, 'sfx' effects only, 'off' nothing.
let soundMode = 'all';

const hz = midi => 440 * 2 ** ((midi - 69) / 12);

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

/* ---------- music ---------- */
// Tunes are written in eighth notes, 8 to a bar, as midi numbers. 0 is a rest.
const DAY = {
  step: 60 / 104 / 2,
  chords: [[55, 59, 62], [54, 57, 62], [52, 55, 59], [52, 55, 60], [55, 59, 62], [54, 57, 62], [52, 57, 60], [55, 59, 62]],
  bass: [43, 38, 40, 36, 43, 38, 36, 43],
  tune: [
    71, 0, 74, 0, 76, 74, 0, 71, 69, 0, 0, 71, 69, 0, 66, 0, 67, 0, 71, 0, 74, 0, 71, 67, 64, 0, 67, 0, 72, 0, 71, 69,
    71, 0, 74, 0, 79, 0, 76, 74, 78, 0, 74, 0, 69, 0, 71, 0, 72, 0, 71, 69, 0, 67, 69, 0, 67, 0, 0, 0, 62, 64, 66, 0],
  // the second time round the tune rests and leaves these few notes
  answer: [
    0, 0, 0, 0, 83, 0, 79, 0, 0, 0, 0, 0, 81, 0, 78, 0, 0, 0, 0, 0, 79, 0, 76, 0, 0, 0, 0, 0, 76, 79, 84, 0,
    0, 0, 0, 0, 83, 0, 86, 0, 0, 0, 0, 0, 81, 0, 78, 0, 0, 0, 0, 0, 76, 0, 79, 0, 79, 0, 0, 0, 0, 0, 0, 0]
};
const NIGHT = {
  step: 60 / 118 / 2,
  chords: [[52, 55, 59], [48, 55, 60], [55, 59, 62], [50, 57, 62], [52, 55, 59], [48, 55, 60], [57, 60, 64], [59, 63, 66]],
  bass: [40, 36, 43, 38, 40, 36, 45, 47],
  tune: [
    76, 0, 0, 79, 0, 0, 83, 0, 79, 0, 0, 76, 0, 0, 72, 0, 74, 0, 0, 79, 0, 0, 83, 0, 81, 0, 0, 78, 0, 0, 74, 0,
    76, 0, 0, 79, 0, 0, 83, 0, 84, 0, 0, 83, 0, 0, 79, 0, 81, 0, 0, 84, 0, 0, 88, 0, 87, 0, 0, 83, 0, 0, 78, 0]
};
// Phone speakers can't play the lowest notes, so each is doubled an octave up.
function lowNote(c, out, t, n, dur, vol) {
  note(c, out, t, hz(n), dur, { vol });
  note(c, out, t, hz(n + 12), dur, { vol: vol * .45 });
}
// Plays one eighth note of a song. `level` is the tide: each rise adds a part to the night tune.
function playStep(c, out, song, i, level, t) {
  const bar = Math.floor(i / 8) % 8, beat = i % 8, second = Math.floor(i / 64) % 2, s = song.step, chord = song.chords[bar];
  if (song === DAY) {
    if (beat === 0) lowNote(c, out, t, song.bass[bar], s * 2.6, .2);
    if (beat === 4) lowNote(c, out, t, song.bass[bar] + 7, s * 1.8, .13);
    // strummed on the off beats, low string first
    if (beat === 2 || beat === 5 || beat === 6) chord.forEach((n, k) => note(c, out, t + k * .013, hz(n + 12), .2, { vol: beat === 2 ? .045 : .03 }));
    noise(c, out, t, .05, { type: 'highpass', from: 6500, vol: beat % 2 ? .016 : .028 });
    const n = (second ? song.answer : song.tune)[i % 64];
    if (n) { // a wooden bar: the note, and a short knock two octaves up
      note(c, out, t, hz(n), .42, { type: 'sine', vol: .11 });
      note(c, out, t, hz(n + 24), .07, { type: 'sine', vol: .03 });
    }
    return;
  }
  if (beat === 0) chord.forEach(n => note(c, out, t, hz(n), s * 8, { vol: .034, attack: s * 2 }));
  if (beat === 0 || beat === 3 || beat === 6) lowNote(c, out, t, song.bass[bar], s * 1.8, .19);
  note(c, out, t, hz(chord[[0, 1, 2, 1, 0, 2, 1, 2][beat]] + 12), .18, { type: 'sine', vol: .055 });
  if (level >= 1) {
    if (beat % 4 === 0) note(c, out, t, 120, .16, { type: 'sine', to: 45, vol: .24 });
    noise(c, out, t, .04, { type: 'highpass', from: 7000, vol: beat % 2 ? .03 : .014 });
  }
  if (level >= 2 && song.tune[i % 64]) note(c, out, t, hz(song.tune[i % 64]), .34, { type: 'sine', vol: .1 });
  if (level >= 3) note(c, out, t + s / 2, hz(chord[beat % 3] + 24), .1, { vol: .032 });
}

// Loud enough for a phone speaker. A limiter after both keeps the busiest moments clean.
const MUSIC_LEVEL = .8, FX_LEVEL = 1.5;

const audio = (() => {
  let ac, fx, tunes, water, timer = 0, next = 0, i = 0, level = null, wanted = null;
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
    return ac;
  }
  function levels() {
    if (!ac) return;
    fx.gain.setTargetAtTime(soundMode === 'off' ? 0 : FX_LEVEL, ac.currentTime, .02);
    tunes.gain.setTargetAtTime(soundMode === 'all' ? MUSIC_LEVEL : 0, ac.currentTime, .08);
  }
  function pump() {
    if (soundMode !== 'all' || document.hidden || ac.state !== 'running') return;
    if (next < ac.currentTime) next = ac.currentTime + .05;
    while (next < ac.currentTime + .3) {
      if (i % 8 === 0 && (level === null) !== (wanted === null)) i = 0; // a new song starts on the bar
      if (i % 8 === 0) level = wanted;
      const song = level === null ? DAY : NIGHT;
      playStep(ac, tunes, song, i++, level, next);
      next += song.step;
    }
  }
  document.addEventListener('visibilitychange', () => { if (ac) document.hidden ? ac.suspend() : ac.resume(); });
  const safely = f => (...args) => { try { return f(...args); } catch { /* no audio on this device */ } };
  return {
    // Browsers only allow sound after a tap, so this is called from one.
    start: safely(() => { ctx(); timer ||= setInterval(safely(pump), 80); }),
    levels: safely(levels),
    tide: n => { wanted = n; },
    under: safely(on => { if (ac) water.frequency.setTargetAtTime(on ? 620 : 18000, ac.currentTime, .35); }),
    play: safely(f => { if (soundMode !== 'off') { const c = ctx(); f(c, fx, c.currentTime); } })
  };
})();

/* ---------- effects ---------- */
const sfx = (() => {
  const tone = (freq, dur = .1, { at = 0, ...opts } = {}) => audio.play((c, out, t) => note(c, out, t + at, freq, dur, opts));
  const wash = (dur, from, to, vol, { at = 0, type } = {}) => audio.play((c, out, t) => noise(c, out, t + at, dur, { from, to, vol, type }));
  const run = (notes, step = .1, opts = {}) => notes.forEach((f, i) => tone(f, .22, { ...opts, at: (opts.at || 0) + i * step }));
  const semi = (base, n) => base * 2 ** (Math.min(n, 16) / 12);
  const bubbles = n => { for (let i = 0; i < n; i++) { const f = 300 + Math.random() * 500; tone(f, .09, { type: 'sine', to: f * 1.9, vol: .05, at: i * .07 + Math.random() * .05 }); } };
  return {
    cast: () => tone(520, .18, { to: 240, vol: .05 }),
    stop: c => tone(150 + c * 22, .07, { type: 'square', vol: .035 }),
    lantern: n => run([semi(660, n * 3), semi(880, n * 3)], .08, { type: 'sine', vol: .1 }),
    // a creak of the lid and a chink of coins, higher each time
    chest: n => { tone(semi(150, n * 2), .16, { type: 'sawtooth', to: semi(220, n * 2), vol: .03 }); run([semi(1320, n * 2), semi(1760, n * 2)], .05, { vol: .05, at: .1 }); },
    tense: () => tone(280, .9, { type: 'sawtooth', to: 880, vol: .022 }),
    line: big => run(big ? [523, 659, 784, 1047, 1319] : [660, 880]),
    pop: n => tone(semi(480, n), .1, { type: 'sine', vol: .11, to: semi(960, n) }),
    // the big fish get a deeper tug and a shine
    trophy: () => { tone(130, .3, { type: 'sine', to: 70, vol: .2 }); run([1047, 1319, 1568, 2093], .06, { type: 'sine', vol: .07 }); },
    gulp: () => tone(320, .14, { type: 'sine', to: 160, vol: .09 }),
    splash: () => wash(.5, 3200, 400, .1),
    tide: () => wash(1.5, 250, 2600, .07),
    trigger: () => run([523, 659, 784, 1047, 1319, 1568], .09),
    tick: () => tone(1500, .03, { type: 'square', vol: .012 }),
    fanfare: () => run([392, 523, 659, 784, 659, 1047], .13),
    // two honks over four wing beats
    pelican: () => {
      for (let i = 0; i < 4; i++) wash(.16, 900, 300, .09, { at: i * .24 });
      for (const at of [.1, .34]) { tone(420, .17, { type: 'sawtooth', to: 250, vol: .05, at }); tone(630, .15, { type: 'square', to: 370, vol: .018, at }); }
    },
    plop: () => { tone(620, .12, { type: 'sine', to: 170, vol: .14 }); wash(.18, 2400, 600, .06); },
    // a reel clicking as the line pays out, then winds in
    reel: () => { for (let i = 0; i < 12; i++) tone(1100 + i * 45, .02, { type: 'square', vol: .022, at: i * .055 }); },
    dive: () => { wash(1.1, 2600, 180, .14); bubbles(9); },
    creak: () => tone(130, .18, { type: 'sawtooth', to: 230, vol: .035 }),
    // more coins, more chinks
    loot: v => { for (let i = 0; i < 3 + Math.min(v, 8); i++) tone(1400 + Math.random() * 1400, .07, { vol: .05, at: .06 + i * .05 }); },
    pearl: () => run([784, 1175, 1568, 2349], .08, { type: 'sine', vol: .11 }),
    // two snaps and a sulk
    crab: () => { for (const at of [.05, .17]) { tone(900, .04, { type: 'square', to: 300, vol: .06, at }); wash(.05, 5000, 1500, .07, { at }); } tone(330, .35, { to: 160, vol: .08, at: .3 }); },
    // the king lands: a low swell under a rising shimmer
    legend: () => { tone(98, .9, { type: 'sine', to: 196, vol: .2 }); run([1047, 1319, 1568, 2093, 2637, 3136], .07, { type: 'sine', vol: .06 }); },
    king: () => { wash(.7, 4000, 300, .12); run([523, 523, 523, 698, 880, 1047], .12, { vol: .1 }); run([262, 262, 262, 349, 440, 523], .12, { type: 'sawtooth', vol: .035 }); run([1397, 1760, 2093, 2794], .09, { type: 'sine', vol: .07, at: .75 }); }
  };
})();
