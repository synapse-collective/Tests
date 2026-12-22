// Soft generated sound for each scene, so the videos are not silent.
(function () {
  const V = window.V;
  const BEDS = { rain: 'rain', tide: 'waves', campfire: 'fire', city: 'hum', orbit: 'hum' };
  const ROOTS = [220, 196, 174.61, 261.63];
  const CHORDS = [[0, 4, 7], [-3, 0, 4], [5, 9, 12], [7, 11, 14]];
  let ac = null, master = null, noise = null, current = null, pending = null, timer = 0, muted = false;

  function ensure() {
    if (ac) return true;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    try { ac = new AC(); } catch (e) { return false; }
    master = ac.createGain();
    master.gain.value = muted ? 0 : 0.34;
    const limit = ac.createDynamicsCompressor();
    master.connect(limit);
    limit.connect(ac.destination);
    noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return true;
  }

  function tone(freq, when, length, type, volume, attack = 0.012) {
    const osc = ac.createOscillator(), gain = ac.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0, when);
    gain.gain.linearRampToValueAtTime(volume, when + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + Math.max(length, attack + 0.01));
    osc.connect(gain);
    gain.connect(current.bus);
    osc.start(when);
    osc.stop(when + length + 0.05);
  }

  function bed(kind) {
    if (!kind) return;
    const source = ac.createBufferSource(), filter = ac.createBiquadFilter(), gain = ac.createGain();
    source.buffer = noise;
    source.loop = true;
    const [type, freq, level] = { rain: ['lowpass', 2200, 0.11], waves: ['lowpass', 520, 0.14], fire: ['bandpass', 800, 0.06], hum: ['lowpass', 180, 0.1] }[kind];
    filter.type = type;
    filter.frequency.value = freq;
    gain.gain.value = level;
    if (kind === 'waves') {
      const lfo = ac.createOscillator(), depth = ac.createGain();
      lfo.frequency.value = 0.13;
      depth.gain.value = 0.1;
      lfo.connect(depth);
      depth.connect(gain.gain);
      lfo.start();
      current.nodes.push(lfo);
    }
    source.connect(filter);
    filter.connect(gain);
    gain.connect(current.bus);
    source.start();
    current.nodes.push(source);
  }

  function playBeat(i, when, length) {
    const video = current.video, seed = video.seed || 1, scene = video.scene;
    const root = ROOTS[seed % ROOTS.length], note = V.noteAt(seed, i);
    const hz = step => root * Math.pow(2, step / 12);
    if (scene === 'keys') {
      if (note) tone(hz(note.step), when, length * note.len * 2, 'triangle', 0.24);
      if (i % 8 === 0) tone(root / 2, when, length * 7, 'sine', 0.16, 0.06);
      return;
    }
    if (i % 8 === 0) CHORDS[(i / 8 + seed) % CHORDS.length].forEach(st => tone(hz(st), when, length * 9, 'sine', 0.05, length * 2));
    if (note && i % 2 === 0) tone(hz(note.step + 12), when, length * 2.4, 'triangle', 0.06);
    if (scene === 'campfire') for (let k = 0; k < 3; k++) tone(900 + Math.random() * 2600, when + Math.random() * length, 0.02, 'square', 0.018, 0.002);
    if (scene === 'skate' || scene === 'court') {
      if (i % 2 === 0) tone(72, when, 0.16, 'sine', 0.3, 0.004);
      else tone(3200, when, 0.035, 'square', 0.014, 0.001);
    }
  }

  // Schedule notes slightly ahead of the media clock, so seeking and speed changes follow.
  function tick() {
    if (!current || ac.state !== 'running') return;
    const t = current.clock(), rate = current.rate(), beat = current.beat;
    let i = Math.ceil(t / beat - 1e-6);
    if (current.next != null && i < current.next && current.next - i <= 2) i = current.next;
    for (; i * beat < t + 0.16 * rate; i++) {
      playBeat(i, ac.currentTime + Math.max(0, (i * beat - t) / rate), beat / rate);
      current.next = i + 1;
    }
  }

  V.sound = {
    get locked() { return !ac || ac.state !== 'running'; },
    unlock() {
      if (!ensure()) return;
      if (ac.state === 'suspended') ac.resume().catch(() => {});
      if (pending) this.play(...pending);
    },
    setMuted(value) {
      muted = value;
      if (ac) master.gain.setTargetAtTime(value ? 0 : 0.34, ac.currentTime, 0.02);
    },
    play(video, clock, rate) {
      this.stop();
      if (!ac) { pending = [video, clock, rate]; return; }
      const bus = ac.createGain();
      bus.connect(master);
      current = { video, clock, rate, bus, nodes: [], next: null, beat: video.scene === 'keys' ? 0.42 : 0.5 };
      bed(BEDS[video.scene]);
      timer = setInterval(tick, 50);
      tick();
    },
    stop() {
      pending = null;
      clearInterval(timer);
      if (!current) return;
      const old = current;
      current = null;
      old.bus.gain.setTargetAtTime(0, ac.currentTime, 0.03);
      setTimeout(() => {
        old.nodes.forEach(n => { try { n.stop(); } catch (e) { /* already stopped */ } });
        old.bus.disconnect();
      }, 220);
    },
  };
})();
