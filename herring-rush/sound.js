// Herring Rush sound. The two tunes and the five big effects are recordings in sound/; the small ones are made here.
const TUNES = { day: [.2, 59.11778], sea: [.2, 61.73211] }; // where each tune loops, in seconds
const SAMPLES = ['bigwin', 'trigger', 'reel', 'wave', 'level'];
const audio = (() => {
  let c, music, effects, tune = null, playing = null, soft = null;
  const buffers = {}, bytes = {}, on = { music: true, effects: true };
  const load = name => bytes[name] ??= fetch(`sound/${name}.mp3`).then(r => r.ok ? r.arrayBuffer() : null).catch(() => null);
  const decode = async name => {
    if (buffers[name] || !c) return buffers[name];
    const b = await load(name);
    if (b) buffers[name] ||= await c.decodeAudioData(b.slice(0)).catch(() => null);
    return buffers[name];
  };
  // Browsers only allow sound after a tap, so the first one opens it.
  function open() {
    if (!c) {
      const A = window.AudioContext || window.webkitAudioContext;
      if (!A) return;
      c = new A();
      const limit = c.createDynamicsCompressor();
      limit.threshold.value = -10; limit.ratio.value = 8; limit.connect(c.destination);
      music = c.createGain(); effects = c.createGain();
      music.connect(limit); effects.connect(limit);
      volumes();
      SAMPLES.forEach(decode);
      if (tune) play(tune);
    }
    if (c.state !== 'running' && !document.hidden) c.resume().catch(() => {});
  }
  function volumes() {
    if (!c) return;
    music.gain.setTargetAtTime(on.music ? (soft ? .1 : .34) : 0, c.currentTime, .12);
    effects.gain.setTargetAtTime(on.effects ? .85 : 0, c.currentTime, .03);
  }
  async function play(name) {
    tune = name;
    if (!c || playing?.name === name) return;
    const b = await decode(name);
    if (!b || tune !== name || playing?.name === name) return;
    const old = playing, s = c.createBufferSource(), g = c.createGain();
    s.buffer = b; s.loop = true; [s.loopStart, s.loopEnd] = TUNES[name];
    g.gain.setValueAtTime(0, c.currentTime); g.gain.linearRampToValueAtTime(1, c.currentTime + .6);
    s.connect(g).connect(music); s.start(0, TUNES[name][0]);
    playing = { name, s, g };
    if (old) { old.g.gain.setTargetAtTime(0, c.currentTime, .25); old.s.stop(c.currentTime + 1.5); }
  }
  function sample(name, vol = 1, rate = 1) {
    if (!c || !on.effects || !buffers[name]) return;
    const s = c.createBufferSource(), g = c.createGain();
    s.buffer = buffers[name]; s.playbackRate.value = rate; g.gain.value = vol;
    s.connect(g).connect(effects); s.start();
  }
  function note(f, d = .2, { type = 'triangle', vol = .16, to, at = 0, attack = .004 } = {}) {
    if (!c || !on.effects) return;
    const t = c.currentTime + at, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + d);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(.0001, t + d);
    o.connect(g).connect(effects); o.start(t); o.stop(t + d + .02);
  }
  let hissing;
  function hiss(d, from, to, vol, at = 0, type = 'bandpass') {
    if (!c || !on.effects) return;
    if (!hissing) { hissing = c.createBuffer(1, c.sampleRate, c.sampleRate); const x = hissing.getChannelData(0); for (let i = 0; i < x.length; i++) x[i] = Math.random() * 2 - 1; }
    const t = c.currentTime + at, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = hissing; s.loop = true; f.type = type; f.Q.value = .8; f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + d);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + d);
    s.connect(f).connect(g).connect(effects); s.start(t, Math.random() * .5); s.stop(t + d);
  }
  document.addEventListener('visibilitychange', () => { if (c) document.hidden ? c.suspend().catch(() => {}) : c.resume().catch(() => {}); });
  for (const e of ['pointerdown', 'pointerup', 'touchend', 'keydown']) addEventListener(e, open, { passive: true });
  return { load, play, sample, note, hiss, on, volumes, duck(x) { soft = x; volumes(); }, get state() { return c?.state; }, get tune() { return playing?.name; } };
})();

const D = [293.66, 329.63, 369.99, 440, 493.88, 587.33, 659.25, 739.99, 880, 987.77, 1174.66, 1318.5, 1480, 1760]; // D major, five notes to the octave
const bell = (f, d, vol, at = 0) => { audio.note(f, d, { type: 'sine', vol, at }); audio.note(f * 2.76, d * .5, { type: 'sine', vol: vol * .35, at }); audio.note(f * 5.4, d * .25, { type: 'sine', vol: vol * .15, at }); };
const sfx = {
  tap: () => audio.note(520, .07, { vol: .1, to: 380 }),
  spin() { audio.hiss(.3, 900, 2600, .12); audio.note(180, .16, { to: 320, vol: .12 }); },
  land(c) { audio.note(150 - c * 5, .13, { type: 'sine', to: 62, vol: .34 }); audio.hiss(.08, 1500, 500, .1); },
  light(n) { bell(D[Math.min(12, 3 + n * 2)], 1.3, .24); },
  skipper() { [0, 2, 5].forEach((n, i) => audio.note(D[n + 3], .24, { type: 'sawtooth', vol: .06, at: i * .07 })); },
  win(chain, i) { [0, 2, 4].forEach((n, k) => { const f = D[Math.min(13, chain + n + i)]; audio.note(f, .36, { at: k * .06, vol: .15 }); audio.note(f * 2, .2, { type: 'sine', at: k * .06, vol: .06 }); }); },
  burst() { audio.hiss(.24, 3200, 600, .17); audio.note(420, .12, { type: 'sine', to: 900, vol: .1 }); },
  fish(i) { const f = D[Math.min(13, i)]; audio.note(f, .2, { type: 'square', vol: .045 }); audio.note(f * 2, .28, { type: 'sine', vol: .14 }); audio.hiss(.09, 1800, 700, .12); },
  tense() { for (let i = 0; i < 7; i++) audio.note(196 * 2 ** (i / 12), .11, { type: 'sawtooth', vol: .035 + i * .005, at: i * .09 }); },
  hit() { audio.note(90, .5, { type: 'sine', to: 38, vol: .5 }); audio.hiss(.3, 700, 120, .3, 0, 'lowpass'); },
  coin() { audio.note(1480, .07, { type: 'square', vol: .03 }); audio.note(1976, .2, { type: 'square', vol: .035, at: .05 }); },
  ding: () => bell(880, 1.8, .3), lose() { audio.note(330, .22, { vol: .14 }); audio.note(247, .42, { vol: .14, at: .16 }); },
  reel: () => audio.sample('reel', .55), wave: () => audio.sample('wave', .8), level: () => audio.sample('level', .9), trigger: () => audio.sample('trigger', 1),
  big(level) { audio.sample('bigwin', 1, 1 + level * .06); }
};
