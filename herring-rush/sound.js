// Herring Rush sound. The tunes, the five big effects and what Mags says are recordings in sound/. The small effects all sit in one file,
// sound/kit.mp3, and KIT says where: [start, length] in seconds.
const KIT = {
  tap: [0.06, 0.28], spin: [0.4, 0.9], land0: [1.36, 0.55], land1: [1.97, 0.55], land2: [2.58, 0.55], light0: [3.19, 2.8], light1: [6.05, 2.8], light2: [8.91, 2.8],
  skipper: [11.77, 1.6], win0: [13.43, 1.75], win1: [15.24, 1.75], win2: [17.05, 1.75], win3: [18.86, 1.75], win4: [20.67, 1.75], win5: [22.48, 1.75], win6: [24.29, 1.75],
  win7: [26.1, 1.75], burst: [27.91, 1], fish0: [28.97, 1.05], fish1: [30.08, 1.05], fish2: [31.19, 1.05], fish3: [32.3, 1.05], fish4: [33.41, 1.05], fish5: [34.52, 1.05],
  fish6: [35.63, 1.05], fish7: [36.74, 1.05], fish8: [37.849, 1.05], fish9: [38.959, 1.05], coin0: [40.069, 0.5], coin1: [40.63, 0.5], coin2: [41.19, 0.5], coin3: [41.749, 0.5],
  coins: [42.309, 1.4], tense: [43.77, 1.3], hit: [45.13, 1.6], ding: [46.789, 2.9], lose: [49.749, 1.3], open: [51.109, 0.75], splash: [51.919, 1.2], barrel: [53.179, 1.3],
  fuse: [54.539, 1.25], boom: [55.849, 2.6], lurk: [58.509, 2], giant: [60.569, 2.3], rush: [62.929, 3.2]
};
const KIT_LEAD = .06; // the silence before the first sound; decoders add a little of their own, which is measured and skipped
const TUNES = { day: [.2, 59.11778], sea: [.2, 61.73211], winter: [.2, 46.87714], night: [.2, 61.9805] }; // where each tune loops, in seconds
const TUNE_OF = { winter: 'winter', night: 'night', wreck: 'night' }; // the other places share the day tune
const tuneOf = place => TUNE_OF[place] || 'day';
const AIR = { day: .15, night: 12.75, winter: 25.35, island: 37.95, sea: 50.55, wreck: 63.15, festival: 75.75, storm: .15, aurora: 12.75 }, AIR_LONG = 12; // sound/air.mp3: where the waves, wind and birds of each place start
// sound/storm.mp3 holds the two later skies of the free games, and two claps of thunder: [start, length].
const airFile = name => ['storm', 'aurora'].includes(name) ? 'storm' : 'air', THUNDER = [[25.2, 3.4], [28.7, 3.4]];
// What Mags says, in sound/voice.mp3: [start, length] in seconds.
const VOICE = {
  welcome: [.1, 2.05], reel: [2.27, .81], got: [3.2, .5], look: [3.82, .94], rush: [4.88, 1.08], free: [6.08, 2.02], deep: [8.22, 1.4], giant: [9.74, .88],
  big: [10.74, 1.08], huge: [11.94, 1.04], life: [13.1, 1.79], gold: [15.01, 2.08], last: [17.21, 1.27], trip: [18.6, .68], bell: [19.4, 2.04], more: [21.56, .83]
};
const SAMPLES = ['bigwin', 'trigger', 'reel', 'wave', 'level', 'kit', 'voice', 'rattle', 'pearl', 'zap'];
const audio = (() => {
  let c, music, effects, voice, tune = null, playing = null, soft = null;
  const buffers = {}, bytes = {}, on = { music: true, effects: true, voice: true, musicVol: 1, effectsVol: 1, voiceVol: 1 };
  const load = name => bytes[name] ??= fetch(`sound/${name}.mp3`).then(r => r.ok ? r.arrayBuffer() : Promise.reject()).catch(() => { delete bytes[name]; return null; }); // a failed one is asked for again next time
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
      music = c.createGain(); effects = c.createGain(); voice = c.createGain();
      music.connect(limit); effects.connect(limit); voice.connect(limit);
      volumes();
      SAMPLES.forEach(decode);
      if (tune) play(tune);
      if (around) air(around);
    }
    if (c.state !== 'running' && !document.hidden) c.resume().catch(() => {});
  }
  function volumes() {
    if (!c) return;
    music.gain.setTargetAtTime(on.music ? (soft ? .09 : talking ? .11 : .27) * on.musicVol : 0, c.currentTime, .12);
    voice.gain.setTargetAtTime(on.voice ? 2 * on.voiceVol : 0, c.currentTime, .03);
    effects.gain.setTargetAtTime(on.effects ? .85 * on.effectsVol : 0, c.currentTime, .03);
  }
  async function play(name) {
    tune = name;
    if (!c || playing?.name === name) return;
    const b = await decode(name);
    if (!b || tune !== name || playing?.name === name) return;
    const old = playing, s = c.createBufferSource(), g = c.createGain();
    s.buffer = b; s.loop = true; [s.loopStart, s.loopEnd] = TUNES[name];
    g.gain.setValueAtTime(0, c.currentTime); g.gain.linearRampToValueAtTime(name === 'sea' ? 1.35 : 1, c.currentTime + .6);
    s.connect(g).connect(music); s.start(0, TUNES[name][0]);
    playing = { name, s, g };
    if (old) { old.g.gain.setTargetAtTime(0, c.currentTime, .25); old.s.stop(c.currentTime + 1.5); }
  }
  // The sound of a place, under the music. It follows the effects volume.
  let around = null, blowing = null;
  async function air(name) {
    around = name;
    if (!c || blowing?.name === name) return;
    const b = await decode(airFile(name));
    if (!b || around !== name || blowing?.name === name) return;
    const old = blowing, s = c.createBufferSource(), g = c.createGain();
    s.buffer = b; s.loop = true; s.loopStart = AIR[name]; s.loopEnd = AIR[name] + AIR_LONG;
    g.gain.setValueAtTime(0, c.currentTime); g.gain.linearRampToValueAtTime(.5, c.currentTime + 1.5);
    s.connect(g).connect(effects); s.start(0, AIR[name]);
    blowing = { name, s, g };
    if (old) { old.g.gain.setTargetAtTime(0, c.currentTime, .4); old.s.stop(c.currentTime + 2.5); }
  }
  function sample(name, vol = 1, rate = 1) {
    if (!c || !on.effects || !buffers[name]) return;
    const s = c.createBufferSource(), g = c.createGain();
    s.buffer = buffers[name]; s.playbackRate.value = rate; g.gain.value = vol;
    s.connect(g).connect(effects); s.start();
  }
  // One effect from the kit. `bend` shifts the pitch a little so repeats never sound identical.
  let lead = null;
  function hit(name, vol = 1, bend = 1, at = 0) {
    const b = buffers.kit;
    if (!c || !on.effects || !b) return;
    if (lead === null) {
      const x = b.getChannelData(0), end = Math.min(x.length, b.sampleRate * .2);
      let i = 0;
      while (i < end && Math.abs(x[i]) < .012) i++;
      lead = Math.max(0, Math.min(.12, i / b.sampleRate - KIT_LEAD));
    }
    const s = c.createBufferSource(), g = c.createGain();
    s.buffer = b; s.playbackRate.value = bend; g.gain.value = vol;
    s.connect(g).connect(effects); s.start(c.currentTime + at, KIT[name][0] + lead, KIT[name][1]);
  }
  function thunder(vol, at) {
    const b = buffers.storm;
    if (!c || !on.effects || !b) return;
    const s = c.createBufferSource(), g = c.createGain();
    s.buffer = b; s.playbackRate.value = near(); g.gain.value = vol;
    s.connect(g).connect(effects); s.start(c.currentTime + at, ...THUNDER[some(2)]);
  }
  // One line at a time: a new one cuts the old one off, unless it is only small talk. The music steps back while she speaks.
  let talking = null;
  async function say(line, at = 0, small = false) {
    if (!c || !on.voice || small && talking) return;
    const asked = performance.now(), b = await decode('voice');
    if (!b || document.hidden || performance.now() - asked > 1500) return;
    if (talking) { talking.g.gain.setTargetAtTime(0, c.currentTime, .03); talking.s.stop(c.currentTime + .2); }
    const s = c.createBufferSource(), g = c.createGain(), mine = talking = { s, g };
    s.buffer = b; s.connect(g).connect(voice); volumes();
    s.onended = () => { if (talking === mine) { talking = null; volumes(); } };
    s.start(c.currentTime + at, VOICE[line][0] - .04, VOICE[line][1] + .1);
  }
  document.addEventListener('visibilitychange', () => { if (c) document.hidden ? c.suspend().catch(() => {}) : c.resume().catch(() => {}); });
  for (const e of ['pointerdown', 'pointerup', 'touchend', 'keydown']) addEventListener(e, open, { passive: true });
  return { load, decode, play, air, sample, hit, thunder, say, on, volumes, duck(x) { soft = x; volumes(); }, get state() { return c?.state; }, get tune() { return playing?.name; }, get place() { return blowing?.name; } };
})();

const some = n => Math.floor(Math.random() * n), near = () => .96 + Math.random() * .08;
const sfx = {
  tap: () => audio.hit('tap', 1.4, near()), open: () => audio.hit('open'),
  spin: () => audio.hit('spin', .9, near()),
  land: c => audio.hit('land' + some(3), .85, near() - c * .012),
  light: n => audio.hit('light' + Math.min(2, n)),
  skipper: () => audio.hit('skipper', .8),
  win: (chain, i = 0) => audio.hit('win' + Math.min(7, Math.max(0, chain + i))),
  burst: () => audio.hit('burst', .9, near()),
  fish: i => audio.hit('fish' + Math.min(9, i)),
  tense: () => audio.hit('tense'), hit: () => audio.hit('hit'),
  coin: () => audio.hit('coins', .9, near()), tick: () => audio.hit('coin' + some(4), 1.3, near()),
  ding: () => audio.hit('ding'), lose: () => audio.hit('lose'), barrel: () => audio.hit('barrel'), fuse: () => audio.hit('fuse'), boom: () => audio.hit('boom'), lurk: () => audio.hit('lurk', 1.2), giant: () => audio.hit('giant'), rush: () => audio.hit('rush'),
  reel: () => audio.sample('reel', 1.25), wave: () => audio.sample('wave', .95), level: () => audio.sample('level', .9), trigger: () => audio.sample('trigger', 1), rattle: () => audio.sample('rattle'), pearl: () => audio.sample('pearl'), zap: i => audio.sample('zap', i ? .75 : 1, near()),
  big(level) { audio.sample('bigwin', 1, 1 + level * .06); }
};
// Mags speaks up at the big moments. On an ordinary catch she says something now and then, never twice the same in a row.
let lastSaid = '', saidAt = 0;
function speak(line, at) { saidAt = performance.now(); audio.say(line, at); }
function chat(at = .45) {
  if (performance.now() - saidAt < 9000) return;
  const lines = ['reel', 'got', 'look'].filter(x => x !== lastSaid);
  lastSaid = lines[some(lines.length)];
  saidAt = performance.now();
  audio.say(lastSaid, at, true);
}
