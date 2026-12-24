// Herring Rush picture: everything drawn with PixiJS. The scene, Mags, the frame, the grid and all the effects.
// The page's own layout decides where the grid sits (#well) and where Mags stands (#hero).
PIXI.extensions; // fails early if the library didn't load
const UNIT = 100; // one space on the grid, before scaling
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---- time: one clock for tweens and waits, so turbo and tapping can speed everything up together
const clock = { rate: 1, now: 0, jobs: new Set() };
function tick(ms) {
  const dt = Math.min(ms, 60) * clock.rate;
  clock.now += dt;
  for (const job of [...clock.jobs]) job(dt);
}
const ease = {
  linear: t => t, in: t => t * t, out: t => 1 - (1 - t) ** 3, inOut: t => t < .5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2,
  back: t => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2,
  drop: t => t < .72 ? (t / .72) ** 2 : 1 - .06 * Math.sin((t - .72) / .28 * Math.PI)
};
// Moves numbers on an object: tween(sprite, { x: 5, 'scale.x': 2 }, 300)
function tween(o, to, ms, how = ease.out, delay = 0) {
  return new Promise(done => {
    let t = -delay, from = null;
    const parts = Object.entries(to).map(([k, v]) => { const p = k.split('.'); return [p.length > 1 ? o[p[0]] : o, p[p.length - 1], v]; });
    const job = dt => {
      if (o.destroyed) { clock.jobs.delete(job); return done(); }
      t += dt;
      if (t < 0) return;
      from ??= parts.map(([x, k]) => x[k]);
      const f = Math.min(1, t / ms), e = how(f);
      parts.forEach(([x, k, v], i) => { x[k] = from[i] + (v - from[i]) * e; });
      if (f === 1) { clock.jobs.delete(job); done(); }
    };
    clock.jobs.add(job);
  });
}
const wait = ms => tween({}, {}, ms, ease.linear);
// Calls fn(0..1) for a while.
const run = (ms, fn, how = ease.linear) => { const o = { get t() { return 0; }, set t(v) { fn(v); } }; let v = 0; Object.defineProperty(o, 't', { get: () => v, set: x => { v = x; fn(x); } }); return tween(o, { t: 1 }, ms, how); };

// ---- pictures
const TILE = 224, SHEET = { puffin: [0, 0], lobster: [1, 0], reel: [2, 0], ring: [3, 0], ace: [4, 0], king: [5, 0], queen: [0, 1], light: [1, 1], skipper: [2, 1], gold: [3, 1],
  bait: [4, 1], sprat: [5, 1], herring: [0, 2], mackerel: [1, 2], bass: [2, 2], cod: [3, 2], salmon: [4, 2], tuna: [5, 2], kingfish: [0, 3], coin: [1, 3], barrel: [2, 3], bell: [3, 3], shell: [4, 3] };
// Acted-out symbols: columns, frames, size against the still picture, and how far off centre.
const PLAYS = { puffin: { cols: 6, n: 30, k: 1.242, x: 1.8, y: -1.6 }, lobster: { cols: 6, n: 30, k: 1.165, x: -1, y: .5 }, skipper: { cols: 6, n: 30, k: 1.135, x: 2.5, y: -3.1 } };
const tex = {}, plays = {};
// Fish ride on enamel tiles, one colour for each size of prize: columns in tiles.webp by kind of fish.
const PLATE = [0, 1, 2, 3, 3, 4, 4, 5];
const fishPic = kind => FISH[kind][0] === 'king' ? 'kingfish' : FISH[kind][0];
const picOf = x => x.s === 'fish' ? fishPic(x.kind) : x.s === 'skipper' && x.gold ? 'gold' : x.s;

// `plain` only waits for the picture, without making a texture of it.
function picture(src, plain) {
  const img = new Image();
  img.src = src;
  return img.decode().then(() => plain ? img : PIXI.Texture.from(img));
}
// Hands a picture to the graphics chip between spins, so its first showing never stutters.
let warming = Promise.resolve();
function warm(texture) {
  return warming = warming.then(async () => {
    for (let i = 0; i < 20 && busy && !warm.now; i++) await later(100);
    app.renderer.texture.initSource(texture.source);
    return texture;
  });
}
// Small soft shapes, painted once.
function paint(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  return PIXI.Texture.from(c);
}
function paintShapes() {
  const soft = (stops, size = 128) => paint(size, size, (g, w) => {
    const r = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    stops.forEach(([at, c]) => r.addColorStop(at, c));
    g.fillStyle = r;
    g.fillRect(0, 0, w, w);
  });
  tex.glow = soft([[0, 'rgba(255,255,255,1)'], [.3, 'rgba(255,255,255,.55)'], [1, 'rgba(255,255,255,0)']]);
  tex.drop = soft([[0, 'rgba(255,255,255,1)'], [.55, 'rgba(200,245,255,.9)'], [.8, 'rgba(120,220,240,.5)'], [1, 'rgba(120,220,240,0)']], 32);
  tex.ripple = paint(128, 128, (g, w) => { g.strokeStyle = '#fff'; g.lineWidth = 7; g.globalAlpha = .9; g.beginPath(); g.arc(w / 2, w / 2, 56, 0, 7); g.stroke(); });
  tex.bubble = paint(96, 96, (g, w) => {
    const r = g.createRadialGradient(w / 2, w / 2, 20, w / 2, w / 2, 45);
    r.addColorStop(0, 'rgba(190,240,255,.05)'); r.addColorStop(.75, 'rgba(190,240,255,.25)'); r.addColorStop(1, 'rgba(230,252,255,.95)');
    g.fillStyle = r; g.beginPath(); g.arc(w / 2, w / 2, 45, 0, 7); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.ellipse(34, 30, 11, 7, -.7, 0, 7); g.fill();
  });
  tex.shaft = paint(128, 256, (g, w, h) => {
    for (let x = 0; x < w; x++) {
      const a = Math.sin(Math.PI * x / w) ** 2, r = g.createLinearGradient(0, 0, 0, h);
      r.addColorStop(0, `rgba(220,255,250,${a.toFixed(3)})`); r.addColorStop(1, 'rgba(120,230,230,0)');
      g.fillStyle = r; g.fillRect(x, 0, 1, h);
    }
  });
  tex.fade = paint(8, 256, (g, w, h) => { const r = g.createLinearGradient(0, h * .8, 0, h); r.addColorStop(0, '#fff'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, w, h); });
  tex.shock = soft([[0, 'rgba(255,255,255,0)'], [.62, 'rgba(255,255,255,0)'], [.8, 'rgba(255,255,255,.9)'], [.88, 'rgba(255,255,255,.5)'], [1, 'rgba(255,255,255,0)']], 192);
  tex.shard = paint(48, 48, g => {
    g.fillStyle = '#fff'; g.beginPath(); g.moveTo(6, 10); g.lineTo(40, 4); g.lineTo(44, 34); g.lineTo(18, 44); g.fill();
    g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.moveTo(44, 34); g.lineTo(18, 44); g.lineTo(26, 24); g.fill();
  });
  tex.star = paint(96, 96, (g, w) => {
    g.translate(w / 2, w / 2);
    g.fillStyle = '#fff';
    g.beginPath();
    for (let i = 0; i < 8; i++) { const r = i % 2 ? 5 : 46, a = i * Math.PI / 4; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
    g.fill();
  });
  tex.rays = paint(512, 512, (g, w) => {
    g.translate(w / 2, w / 2);
    for (let i = 0; i < 14; i++) {
      const r = g.createRadialGradient(0, 0, 20, 0, 0, 256);
      r.addColorStop(0, 'rgba(255,255,255,.9)'); r.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = r;
      g.beginPath(); g.moveTo(0, 0);
      const a = i * Math.PI / 7;
      g.arc(0, 0, 256, a, a + .22); g.fill();
    }
  });
  tex.beam = paint(512, 256, (g, w, h) => {
    const r = g.createLinearGradient(0, 0, w, 0);
    r.addColorStop(0, 'rgba(255,244,190,.95)'); r.addColorStop(1, 'rgba(255,230,140,0)');
    g.fillStyle = r;
    g.filter = 'blur(6px)';
    g.beginPath(); g.moveTo(0, h / 2 - 8); g.lineTo(w, 14); g.lineTo(w, h - 14); g.lineTo(0, h / 2 + 8); g.fill();
  });
  tex.glint = paint(64, 12, (g, w, h) => {
    const r = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(1, 'rgba(255,255,255,0)');
    g.scale(1, h / w); g.fillStyle = r; g.fillRect(0, 0, w, w);
  });
  tex.rain = paint(4, 64, (g, w, h) => { const r = g.createLinearGradient(0, 0, 0, h); r.addColorStop(0, 'rgba(190,220,255,0)'); r.addColorStop(1, 'rgba(210,235,255,.8)'); g.fillStyle = r; g.fillRect(1, 0, 2, h); });
}

// ---- the stage
const app = new PIXI.Application();
const L = {}; // layers, from back to front
const grid = { x: 0, y: 0, size: 60, w: 360, h: 300 };
let mags, magsRest = { x: 0, y: 0, s: 1 }, scenes = {}, sceneName = 'day', water, gridBack, frame, gridMask;
const bubbles = [], shafts = [], passing = { fish: [], next: 2.5 };

async function openStage() {
  await app.init({ resizeTo: window, antialias: false, autoDensity: true, resolution: Math.min(devicePixelRatio || 1, 3), preference: 'webgl', background: '#0b2540', powerPreference: 'high-performance' });
  $('stage').append(app.canvas);
  app.canvas.setAttribute('aria-hidden', 'true');
  for (const k of ['scene', 'air', 'mags', 'board', 'fx', 'over']) app.stage.addChild(L[k] = new PIXI.Container());
  app.stage.eventMode = 'none';
  app.ticker.maxFPS = 60;
  app.ticker.add(t => { tick(t.elapsedMS); live(t.elapsedMS); keepUp(t.elapsedMS); });
}
// Full sharpness until the phone can't hold the pace, then a step down.
let slow = 0;
// Half the frames are enough while nobody plays, which spares a phone's battery.
let resting = false;
function rest(on) {
  if (on === resting) return;
  resting = on;
  slow = 0;
  app.ticker.maxFPS = on ? 30 : 60;
}
function keepUp(ms) {
  if (ms > 200 || resting) return;
  slow = Math.max(0, slow + (ms > 24 ? ms : -ms * .5));
  if (slow < 2500 || app.renderer.resolution <= 1.5) return;
  slow = 0;
  app.renderer.resolution = Math.max(1.5, app.renderer.resolution - .75);
  app.resize();
  layout();
}
// The painted backgrounds move: water heaves and clouds drift. Each row gives the part of the picture, as shares of its
// width and height, and how far it moves in picture pixels sideways and up.
const MOVES = {
  day: [{ x: [.1, .92], y: [.53, .9], dx: 3.2, dy: 2.4, v: 1.5, n: 11 }, { x: [.2, 1], y: [0, .4], dx: 9, dy: 2, v: .16, n: 2 }],
  night: [{ x: [.3, 1], y: [.47, .8], dx: 3, dy: 2.4, v: 1.3, n: 11 }, { x: [.2, 1], y: [0, .4], dx: 10, dy: 2, v: .18, n: 2 }],
  night_l: [{ x: [.15, .92], y: [.56, .86], dx: 3, dy: 2, v: 1.3, n: 12 }, { x: [.2, 1], y: [0, .42], dx: 10, dy: 2, v: .18, n: 2 }],
  winter: [{ x: [.2, 1], y: [.56, .84], dx: 2.6, dy: 2, v: 1.2, n: 11 }, { x: [0, 1], y: [0, .38], dx: 15, dy: 9, v: .42, n: 3 }],
  winter_l: [{ x: [.25, .95], y: [.54, .84], dx: 2.6, dy: 1.8, v: 1.2, n: 12 }, { x: [.35, 1], y: [0, .34], dx: 15, dy: 9, v: .42, n: 3 }],
  island: [{ x: [.25, 1], y: [.5, .8], dx: 3.4, dy: 2.6, v: 1.6, n: 11 }, { x: [.3, 1], y: [0, .42], dx: 9, dy: 2, v: .16, n: 2 }],
  island_l: [{ x: [.3, 1], y: [.52, .84], dx: 3.2, dy: 2.2, v: 1.6, n: 12 }, { x: [.35, 1], y: [0, .42], dx: 9, dy: 2, v: .16, n: 2 }],
  wreck: [{ x: [.3, 1], y: [.56, .92], dx: 2.8, dy: 2.2, v: 1.1, n: 11 }, { x: [.1, .95], y: [.02, .5], dx: 7, dy: 3, v: .2, n: 2 }],
  wreck_l: [{ x: [.3, 1], y: [.58, .88], dx: 2.8, dy: 2, v: 1.1, n: 12 }, { x: [.2, .9], y: [.02, .5], dx: 7, dy: 3, v: .2, n: 2 }],
  festival: [{ x: [.35, 1], y: [.54, .82], dx: 3, dy: 2.4, v: 1.3, n: 11 }],
  festival_l: [{ x: [.22, .85], y: [.62, .86], dx: 3, dy: 2, v: 1.3, n: 12 }],
  day_l: [{ x: [.12, .9], y: [.55, .92], dx: 3, dy: 2, v: 1.5, n: 12 }, { x: [.25, 1], y: [0, .42], dx: 9, dy: 2, v: .16, n: 2 }],
  sea: [{ x: [0, 1], y: [.36, .9], dx: 9, dy: 13, v: 1.05, n: 4 }, { x: [0, 1], y: [0, .3], dx: 14, dy: 4, v: .22, n: 2 }],
  sea_l: [{ x: [0, 1], y: [.49, .92], dx: 9, dy: 10, v: 1.05, n: 4 }, { x: [0, .85], y: [0, .4], dx: 14, dy: 4, v: .22, n: 2 }],
  storm: [{ x: [0, 1], y: [.43, .9], dx: 12, dy: 19, v: 1.35, n: 4 }],
  storm_l: [{ x: [0, 1], y: [.48, .92], dx: 12, dy: 14, v: 1.35, n: 4 }],
  aurora: [{ x: [0, 1], y: [.53, .9], dx: 6, dy: 6, v: .9, n: 4 }, { x: [0, 1], y: [0, .34], dx: 26, dy: 12, v: .45, n: 3 }],
  aurora_l: [{ x: [0, 1], y: [.55, .92], dx: 6, dy: 5, v: .9, n: 4 }, { x: [0, 1], y: [0, .42], dx: 26, dy: 10, v: .45, n: 3 }]
};
function moving(texture, moves) {
  const nx = 14, ny = 26, m = new PIXI.MeshPlane({ texture, verticesX: nx, verticesY: ny }), buf = m.geometry.getAttribute('aPosition').buffer, home = Float32Array.from(buf.data);
  const swell = [], bump = (u, [a, b]) => u <= a || u >= b ? 0 : Math.sin(Math.PI * (u - a) / (b - a)) ** .7;
  for (let i = 0; i < home.length; i += 2) {
    const u = home[i] / texture.width, v = home[i + 1] / texture.height;
    for (const o of moves) { const k = bump(u, o.x[0] <= 0 && o.x[1] >= 1 ? [-.12, 1.12] : o.x) * bump(v, o.y); if (k) swell.push({ i, o, k: u <= 0 || u >= 1 ? 0 : k, ky: k, u, v }); }
  }
  m.move = t => {
    const d = buf.data;
    for (const { i, o, k, ky, u, v } of swell) {
      d[i] = home[i] + k * o.dx * Math.sin(t * o.v + v * o.n * 5 + u * o.n);
      d[i + 1] = home[i + 1] + ky * o.dy * Math.sin(t * o.v * 1.27 + u * o.n * 1.6 - v * o.n * 3);
    }
    buf.update();
  };
  return m;
}
// The harbour can be another place: its two pictures, upright and wide, load when it is first needed.
let harbour = 'day';
const SIDES = ['_p', '_l'];
const placePics = name => Promise.all(SIDES.map(k => picture(`img/${name + k}.jpg`)));
// Gives a scene its upright (0) or wide (1) picture. `name` picks how that picture moves.
function putPicture(scene, i, name, texture) {
  const s = scenes[scene], old = s.pics[i], key = name + (i ? '_l' : '');
  if (old) { const t = old.texture; old.destroy(); t.destroy(true); }
  s.pics[i] = s.addChild(moving(texture, MOVES[key]));
  layout();
}
function usePlace(name, pics) {
  harbour = name;
  pics.forEach((t, i) => putPicture('day', i, name, t));
  dressFrame();
}
// What the frame wears in each place, and nets with storm lamps out at sea.
// h: height against the width, up: how much of that is above the grid, top: hangs from the frame's upper edge,
// least: how often it hangs even on a small grid, lift and past: how far it goes over the frame's top and sides, in frame widths, ends: only the corners are dressed, and these are their widths in the picture.
const DRESS = { christmas: { pic: 'fir', h: .19, top: true, least: 1.4, lift: 1.75, past: 1.05 }, winter: { pic: 'snow', h: .135, up: .62 }, festival: { pic: 'lanterns', h: .1, top: true }, sea: { pic: 'nets', h: .102, top: true },
  night: { pic: 'bulbs', h: .09, top: true }, wreck: { pic: 'chain', h: .117, top: true }, island: { pic: 'palms', up: .6, ends: [248, 277] } };
const dressed = {};
// Out at sea the sky changes as the trip gets better: sunset, then a storm, then the northern lights.
const SKIES = ['sea', 'storm', 'aurora'];
const atSea = () => SKIES.includes(sceneName);
// The two later skies load as a trip starts, for the way the phone is held. Until a sky is in, the last one stays.
const skyAsked = new Set();
async function loadSkies() {
  const i = +(innerWidth > innerHeight);
  for (const n of SKIES.slice(1)) {
    const src = `img/${n + SIDES[i]}.jpg`;
    if (skyAsked.has(src)) continue;
    skyAsked.add(src);
    await picture(src).then(warm).then(t => putPicture(n, i, n, t)).catch(e => { skyAsked.delete(src); console.error(e); });
  }
}
const setSky = (i, quick) => { const name = SKIES.slice(0, i + 1).findLast(n => scenes[n].pics.some(Boolean)) || 'sea'; if (!quick && name !== sceneName && !calm) strike(); return setScene(name, quick); };
const dressFor = () => atSea() ? 'sea' : harbour === 'day' && isChristmas() ? 'christmas' : harbour;
async function dressFrame(name = dressFor()) {
  if (DRESS[name] && !dressed[name]) {
    const t = await picture(`img/${DRESS[name].pic}.webp`).catch(() => null);
    if (t && !dressed[name]) { dressed[name] = L.board.addChild(DRESS[name].top ? new PIXI.TilingSprite({ texture: t }) : DRESS[name].ends ? new PIXI.NineSliceSprite({ texture: t, leftWidth: DRESS[name].ends[0], rightWidth: DRESS[name].ends[1], topHeight: 1, bottomHeight: 1 }) : new PIXI.Sprite(t)); layout(); }
  }
  showDress();
}
function showDress() { for (const k in dressed) dressed[k].visible = k === dressFor(); }
function buildStage() {
  for (const n of ['day', ...SKIES]) {
    const s = scenes[n] = new PIXI.Container();
    s.pics = [];
    s.alpha = n === 'day' ? 1 : 0;
    s.visible = n === 'day';
    L.scene.addChild(s);
  }
  buildAir();
  mags = new PIXI.AnimatedSprite(plays.mags);
  mags.anchor.set(.5, 1);
  mags.animationSpeed = 12 / 60;
  mags.play();
  L.mags.addChild(mags);
  water = L.board.addChild(new PIXI.Sprite(tex.under));
  gridBack = L.board.addChild(new PIXI.Graphics());
  L.water = L.board.addChild(new PIXI.Container());
  for (let i = 0; i < 3; i++) {
    const s = new PIXI.Sprite(tex.shaft);
    s.anchor.set(.5, 0); s.blendMode = 'add'; s.seed = i * 2.1;
    L.water.addChild(s); shafts.push(s);
  }
  for (let i = 0; i < 40; i++) {
    const s = new PIXI.Sprite(tex.bubble);
    s.anchor.set(.5); s.lane = 1 + i % (COLS - 1); s.v = Math.random(); s.k = .05 + Math.random() ** 2 * .13; s.seed = Math.random() * 9;
    L.water.addChild(s); bubbles.push(s);
  }
  for (let i = 0; i < 9; i++) {
    const s = new PIXI.Sprite(tex.sym.herring);
    s.anchor.set(.5); s.visible = false; s.seed = Math.random() * 7;
    L.water.addChildAt(s, 3); passing.fish.push(s);
  }
  L.cells = L.board.addChild(new PIXI.Container());
  gridMask = L.board.addChild(new PIXI.Graphics());
  L.marks = L.board.addChild(new PIXI.Container());
  L.cells.mask = gridMask;
  frame = L.board.addChild(new PIXI.NineSliceSprite({ texture: tex.frame, leftWidth: 170, topHeight: 170, rightWidth: 170, bottomHeight: 170 }));
  L.top = L.fx.addChild(new PIXI.Container()); // effects in grid units, over the frame
  layout();
}

// Puts everything where the page says.
function layout() {
  if (!frame) return;
  const W = app.screen.width, H = app.screen.height, well = $('well').getBoundingClientRect(), hero = $('hero').getBoundingClientRect();
  const tall = H > W;
  for (const [n, s] of Object.entries(scenes)) {
    // until the picture for this way up has arrived, the other one is cropped to fit
    s.pic = s.pics[tall ? 0 : 1] || s.pics[tall ? 1 : 0];
    if (!s.pic) continue;
    for (const p of s.pics) if (p) p.visible = p === s.pic;
    const t = s.pic.texture, k = Math.max(W / t.width, H / t.height);
    s.pic.scale.set(k);
    s.pic.position.set((W - t.width * k) / 2, tall ? 0 : (H - t.height * k) / 2);
  }
  Object.assign(grid, { x: well.left, y: well.top, w: well.width, h: well.height, size: well.width / COLS });
  const k = grid.size / UNIT;
  for (const o of [L.cells, L.marks, L.top, gridMask]) { o.position.set(grid.x, grid.y); o.scale.set(k); }
  gridMask.clear().rect(0, 0, COLS * UNIT, ROWS * UNIT).fill('#fff');
  water.position.set(grid.x - 3, grid.y - 3);
  water.width = grid.w + 6; water.height = grid.h + 6;
  gridBack.clear();
  for (let c = 0; c < COLS; c += 2) gridBack.rect(grid.x + c * grid.size, grid.y, grid.size, grid.h).fill({ color: '#021a33', alpha: .16 });
  // the painted border is 95 of the picture's 1000 px wide
  const fk = Math.max(.13, Math.min(.24, grid.w / 1900)), b = 88 * fk;
  frame.scale.set(fk);
  frame.position.set(grid.x - b, grid.y - b);
  frame.width = (grid.w + 2 * b) / fk;
  frame.height = (grid.h + 2 * b) / fk;
  for (const [k, o] of Object.entries(dressed)) {
    const d = DRESS[k];
    if (d.top) { // on a wide grid it hangs more than once, so it never covers the symbols
      const size = grid.w / Math.max(d.least || 1, Math.round(grid.w * d.h / (b * 2.6))), t = o.texture, past = (d.past || 0) * b;
      o.tileScale.set(size / t.width); o.width = grid.w + 2 * past; o.height = t.height * size / t.width;
      o.position.set(grid.x - past, grid.y - (d.lift ? Math.max(b * d.lift, o.height - b * .3) : b * .92));
    } else if (d.ends) {
      const k = b * 5.2 / o.texture.height;
      o.scale.set(k); o.width = (grid.w + 3 * b) / k; o.height = o.texture.height;
      o.position.set(grid.x - 1.5 * b, grid.y - b * 5.2 * d.up);
    } else {
      o.width = grid.w * .985; o.height = Math.min(grid.w * d.h, b * 2.7);
      o.position.set(grid.x + grid.w * .0075, grid.y + 2 - o.height * d.up);
    }
  }
  showDress();
  document.documentElement.style.setProperty('--border', b + 'px');
  // on a computer screen (see style.css) she stands in the middle, under the logo
  const big = W >= 1100 && H >= 640 && W / H >= 1.25;
  const mh = big ? Math.min(hero.height * .63, hero.width) : Math.min(hero.height + b + 6, hero.width * .62 * 526 / 480);
  magsRest = { s: mh / 526, x: big ? hero.left + hero.width / 2 : hero.left + mh * .455, y: hero.bottom + 4 };
  mags.scale.set(magsRest.s);
  mags.position.set(magsRest.x, magsRest.y);
  layoutAir(W, H, tall);
}
addEventListener('resize', () => { app.renderer && (app.resize(), layout()); });

// ---- the air: glints on the water, gulls, rain and the lighthouse beam
const air = { glints: [], gulls: [], rain: [], snow: [] };
const GLINT = { day: 0xfff0c0, night: 0xcfe2ff, winter: 0xb8ffe2, island: 0xffffff, wreck: 0xd8ffc0, festival: 0xffb45a };
const WATER = { night: 0x9ca8ff, winter: 0xc9c4ff, wreck: 0xd2ea86, festival: 0xe39cff }; // the sea behind the grid takes the colour of the place
// What drifts through the air of a place: snow falls, fireflies wander and lanterns rise.
const DRIFT = { winter: { up: -.085, size: 1, tint: 0xffffff, blend: 'normal' }, wreck: { up: .012, size: .9, tint: 0xe4ff8a, blend: 'add' }, festival: { up: .03, size: 1.7, tint: 0xff9a3c, blend: 'add' } };
const newYear = isNewYear();
const DARK = ['night', 'festival'];
const FIREWORKS = ['#ffd75a', '#ff4a5e', '#7fd0ff', '#ff9ae0', '#9affb0'];
function firework(x, y) {
  const color = FIREWORKS[Math.floor(Math.random() * FIREWORKS.length)], z = Math.min(1.6, Math.max(air.W, air.H) / 760);
  bit(tex.glow, x, y, { size: 1.1 * z, life: 260, add: true, color, layer: air.box });
  for (let i = 0; i < 34; i++) {
    const a = i / 34 * Math.PI * 2, v = (i % 2 ? 78 : 46) * z * (.9 + Math.random() * .2);
    bit(tex.glow, x, y, { vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 26, size: .05 * z, life: 1100 + Math.random() * 500, add: true, color: i % 5 ? color : '#fff6d0', layer: air.box });
  }
}
function buildAir() {
  air.box = L.air.addChild(new PIXI.Container());
  air.flash = air.box.addChild(new PIXI.Sprite(tex.glow));
  air.flash.alpha = 0; air.flash.anchor.set(.5); air.flash.blendMode = 'add'; air.flash.tint = 0xc9b8ff;
  for (let i = 0; i < 26; i++) {
    const s = new PIXI.Sprite(tex.glint);
    s.anchor.set(.5); s.blendMode = 'add'; s.seed = Math.random() * 9; s.u = Math.random(); s.v = Math.random();
    air.glints.push(air.box.addChild(s));
  }
  for (let i = 0; i < 2; i++) {
    const g = new PIXI.Sprite(tex.gull);
    g.anchor.set(.5); g.at = -.4 - i * .7; g.lane = .08 + i * .06;
    air.gulls.push(air.box.addChild(g));
  }
  for (let i = 0; i < 46; i++) {
    const r = new PIXI.Sprite(tex.rain);
    r.u = Math.random(); r.v = Math.random(); r.k = .6 + Math.random() * .8; r.rotation = .18; r.visible = false;
    air.rain.push(air.box.addChild(r));
  }
  for (let i = 0; i < 40; i++) {
    const f = new PIXI.Sprite(tex.glow);
    f.anchor.set(.5); f.u = Math.random(); f.v = Math.random(); f.k = .4 + Math.random() * .9; f.visible = false;
    air.snow.push(air.box.addChild(f));
  }
  air.star = air.box.addChild(new PIXI.Sprite(tex.glint));
  air.star.anchor.set(1, .5); air.star.blendMode = 'add'; air.star.alpha = 0; air.star.rotation = .5;
}
function layoutAir(W, H, tall) { air.flash.position.set(W * .4, H * (tall ? .12 : .25)); air.flash.width = Math.max(W, H) * 1.8; air.flash.height = H * .9; Object.assign(air, { W, H, top: tall ? .46 : .55 }); }
const strike = (power = .6) => { onStrike?.(power); return run(620, t => { air.flash.alpha = power * Math.max(0, Math.sin(t * Math.PI * 3)) * (1 - t); }).then(() => { air.flash.alpha = 0; }); };
let time = 0;
function live(ms) {
  if (!frame) return;
  time += ms / 1000;
  const sea = atSea(), { W, H } = air, storm = sceneName === 'storm', lights = sceneName === 'aurora';
  if (!calm) for (const s of Object.values(scenes)) if (s.visible) s.pic?.move(time);
  // lightning far out at sea
  if (sea && !lights && !calm) {
    air.next = (air.next ?? 4) - ms / 1000;
    if (air.next < 0) { air.next = (storm ? 3 : 6) + Math.random() * (storm ? 5 : 9); strike(storm ? .55 : .34); }
  }
  for (const s of air.glints) {
    const p = Math.sin(time * 1.4 + s.seed * 7);
    s.alpha = Math.max(0, p) * (sea ? .35 : .7);
    s.tint = storm ? 0xbfe6ff : lights ? 0x8dffc9 : sea ? 0xffb27a : GLINT[harbour];
    s.position.set(s.u * W + Math.sin(time * .3 + s.seed) * 14, (air.top + s.v * (.98 - air.top)) * H);
    s.scale.set(.4 + s.v * .8, .7 + s.v * .5);
  }
  for (const g of air.gulls) {
    g.visible = !sea && !calm && !DARK.includes(harbour);
    g.at += ms / 26000;
    if (g.at > 1.3) { g.at = -.5 - Math.random(); g.lane = .06 + Math.random() * .16; }
    const flap = Math.sin(time * 5 + g.lane * 40) * Math.max(0, Math.sin(time * .9 + g.lane * 90));
    g.position.set(g.at * W, (g.lane + Math.sin(time * .7 + g.lane * 50) * .012) * H);
    g.scale.set(.17, .17 * (1 - flap * .35));
    g.rotation = -.05 + Math.sin(time * .6) * .06;
  }
  for (const r of air.rain) {
    r.visible = sea && !lights && !calm;
    if (!r.visible) continue;
    r.v += ms / 1000 * (storm ? 2.2 : 1.5) * r.k;
    if (r.v > 1.05) { r.v = -.1; r.u = Math.random() * 1.2; }
    r.position.set(r.u * W - r.v * 50, r.v * H);
    r.alpha = (storm ? .6 : .35) * r.k; r.scale.set(1, r.k);
  }
  const drift = !sea && !calm && DRIFT[harbour];
  for (const f of air.snow) {
    f.visible = !!drift;
    if (!drift) continue;
    f.v -= ms / 1000 * drift.up * f.k;
    if (f.v > 1.03) { f.v = -.03; f.u = Math.random(); }
    if (f.v < -.03) { f.v = 1.03; f.u = Math.random(); }
    f.tint = drift.tint; f.blendMode = drift.blend;
    f.position.set((f.u + Math.sin(time * .5 + f.k * 30) * .03) * W, f.v * H);
    f.alpha = harbour === 'wreck' ? Math.max(0, Math.sin(time * 1.1 * f.k + f.k * 40)) : .85;
    f.scale.set((.05 + f.k * .055) * drift.size);
  }
  if ((harbour === 'festival' || newYear) && !sea && !calm) {
    air.rocket = (air.rocket ?? 1.5) - ms / 1000;
    if (air.rocket < 0) { air.rocket = 1.6 + Math.random() * 3; firework(W * (.12 + Math.random() * .76), H * (.05 + Math.random() * .13)); }
  }
  // now and then a shooting star over the moonlit harbour
  if (harbour === 'night' && !sea && !calm) {
    air.wish = (air.wish ?? 5) - ms / 1000;
    if (air.wish < 0) {
      air.wish = 7 + Math.random() * 10;
      const x = W * (.35 + Math.random() * .4), y = H * (.02 + Math.random() * .06);
      run(700, t => { air.star.position.set(x + t * W * .22, y + t * W * .12); air.star.scale.set(1.6, .5); air.star.alpha = Math.sin(t * Math.PI) * .9; }).then(() => { air.star.alpha = 0; });
    }
  }
  water.tint = storm ? 0x7f9fc4 : lights ? 0x86e6d0 : sea ? 0xa89aff : WATER[harbour] || 0xffffff;
  for (const s of shafts) {
    s.position.set(grid.x + grid.w * (.5 + .34 * Math.sin(time * .13 + s.seed * 1.7)), grid.y);
    s.rotation = Math.sin(time * .17 + s.seed) * .3;
    s.width = grid.w * .3; s.height = grid.h * .95;
    s.alpha = (sea ? .1 : .2) * (.6 + .4 * Math.sin(time * .5 + s.seed * 3));
  }
  for (const s of bubbles) {
    s.v += ms / 1000 * (.05 + s.k * .5);
    if (s.v > 1) { s.v = 0; s.k = .05 + Math.random() ** 2 * .13; }
    s.scale.set(s.k * grid.size / 60);
    s.position.set(grid.x + s.lane * grid.size + Math.sin(time * 1.6 + s.seed) * grid.size * .05, grid.y + grid.h * (1 - s.v));
    s.alpha = Math.min(1, s.v * 6, (1 - s.v) * 6) * .75;
  }
  passBy(ms / 1000, time);
  for (const s of L.cells.children) s.idle?.(time);
  particles(ms * Math.min(2, clock.rate));
}
// Now and then a shoal, or one big tuna, crosses the deep water behind the symbols: dim, so it never looks like something to win.
function passBy(sec, time) {
  if (calm) return;
  const o = passing;
  if (o.next > 0) {
    if ((o.next -= sec) > 0) return;
    const big = Math.random() < .3, way = Math.random() < .5 ? -1 : 1, y = .16 + Math.random() * .68;
    Object.assign(o, { big, way, y, x: 0, long: big ? 9 : 6.5 });
    o.fish.forEach((s, i) => {
      s.texture = big ? tex.giant?.[1] || tex.sym.tuna : tex.sym.herring;
      s.visible = !big || !i;
      s.k = big ? 2.3 : .5 + Math.random() * .22;
      s.dx = big ? 0 : -.055 * i - Math.random() * .03; s.dy = big ? 0 : (i % 3 - 1) * .075 + (Math.random() - .5) * .05;
      s.tint = big ? 0x2f7f9c : 0x8fd6ea;
    });
  }
  o.x += sec / o.long;
  let out = true;
  for (const s of o.fish) {
    if (!s.visible) continue;
    const u = o.x * 1.6 + s.dx - .05, edge = o.big ? .2 : .09; // how far across; it comes out of the murk at one side and is lost at the other
    if (u < 1) out = false;
    s.alpha = Math.max(0, Math.min(1, (u - edge) * 8, (1 - edge - u) * 8)) * (o.big ? .62 : .5);
    s.position.set(grid.x + grid.w * (o.way > 0 ? u : 1 - u), grid.y + grid.h * (o.y + s.dy + Math.sin(u * 6 + s.seed * .3) * .02));
    const k = s.k * grid.size / Math.max(s.texture.width, 1) * 1.1;
    s.scale.set(-o.way * k, k);
    s.rotation = Math.sin(time * (o.big ? 2.4 : 6) + s.seed) * .05;
  }
  if (out) { o.fish.forEach(s => { s.visible = false; }); o.next = 4 + Math.random() * 6; }
}
async function setScene(name, quick) {
  if (sceneName === name) return;
  const a = scenes[sceneName], b = scenes[name];
  sceneName = name;
  dressFrame();
  b.visible = true;
  L.scene.addChild(b);
  b.alpha = 0;
  await tween(b, { alpha: 1 }, quick ? 1 : 500, ease.linear);
  a.visible = false;
}

// ---- symbols
const label = (text, size, fill = '#fff', edge = '#7a1206', align = 'left') => new PIXI.BitmapText({ text, style: { fontFamily: 'Passion One', fontWeight: '700', fontSize: size, align, fill, stroke: { color: edge, width: size * .17, join: 'round' } } });
let fishLabel = v => v + '×'; // the game replaces this with coins

const WITH_RIBBON = { light: 'Bonus', skipper: 'Wild', shell: 'Mystery' };
function makeSym(x) {
  const s = new PIXI.Container(), pic = new PIXI.Sprite(tex.sym[picOf(x)] || PIXI.Texture.EMPTY); // nothing is drawn for a giant's body
  s.cell = x;
  s.pic = pic;
  pic.anchor.set(.5);
  s.base = x.s === 'water' ? .1 : (x.s === 'light' ? 1.1 : 1) * 96 / TILE;
  pic.scale.set(s.base);
  if (x.s === 'water') {
    pic.texture = tex.ripple; pic.scale.set(.32); pic.alpha = .13; s.base = .32;
  } else if (WITH_RIBBON[x.s]) {
    const g = s.halo = new PIXI.Sprite(tex.rays);
    g.anchor.set(.5); g.scale.set(.27); g.blendMode = 'add'; g.tint = x.s === 'light' ? 0xffd25e : x.s === 'shell' ? 0xb48cff : x.gold ? 0xffc21a : 0x59d8ff; g.alpha = .75;
    s.addChild(g);
    s.idle = t => { g.rotation = t * .5; g.alpha = .55 + .2 * Math.sin(t * 3); };
  }
  s.addChild(pic);
  if (WITH_RIBBON[x.s]) {
    // what it does, on a ribbon that also hides where the picture ends
    const r = new PIXI.Sprite(tex.ribbon), name = label(WITH_RIBBON[x.s], x.s === 'shell' ? 18 : 21, '#fff', '#5a1a04');
    r.anchor.set(.5); r.scale.set(98 / TILE); r.y = 36;
    name.anchor.set(.5); name.y = 35;
    s.addChild(r, name);
  }
  if (x.s === 'fish') {
    // the giant has its own painting, and makes do with the tuna's until that is in
    const big = x.giant ? 2 : 1, own = x.giant && tex.giant, size = own ? TILE * 2 : TILE;
    if (own) pic.texture = tex.giant[1];
    s.base = (x.giant ? 2.1 : .92) * 96 / size;
    pic.scale.set(s.base);
    const plate = s.plate = new PIXI.Sprite(own ? tex.giant[0] : tex.plate[PLATE[x.kind]]);
    plate.anchor.set(.5); plate.scale.set(98 * big / size);
    s.addChildAt(plate, 0);
    if (x.kind >= 5 && !x.giant) {
      const g = s.halo = new PIXI.Sprite(tex.rays);
      g.anchor.set(.5); g.y = -10; g.scale.set(.2); g.blendMode = 'add'; g.tint = 0xffe9a0; g.alpha = .6; s.addChildAt(g, 1);
    }
    s.tag = label(fishLabel(x.v), 27 * big, '#fff', '#5a1a04');
    s.tag.anchor.set(.5);
    s.tag.y = 32 * big + (own ? 5 : 0);
    s.tagRoom = 84 * big;
    if (s.tag.width > s.tagRoom) s.tag.scale.set(s.tagRoom / s.tag.width);
    s.addChild(s.tag);
    const seed = x.id % 7;
    s.idle = t => { pic.rotation = Math.sin(t * 2 + seed) * .06; pic.y = (-10 + Math.sin(t * 1.7 + seed) * 2) * big; if (s.halo) s.halo.rotation = t * .4; };
    s.idle(0);
  }
  if (x.s === 'bait') s.idle = t => { pic.rotation = Math.sin(t * 9) * .03; };
  return s;
}
const syms = new Map(); // cell id -> symbol
const at = (c, r) => ({ x: (c + .5) * UNIT, y: (r + .5) * UNIT });
// The middle of what lies at a square: the giant's is the corner its four squares share.
const spot = (g, c, r) => at(...(g[c][r].giant ? [c + .5, r + .5] : [c, r]));
const symAt = (g, c, r) => syms.get(g[c][r].id);
function clearGrid() { syms.forEach(s => s.destroy({ children: true })); syms.clear(); }
function place(x, c, r) {
  const s = makeSym(x), p = spot({ [c]: { [r]: x } }, c, r);
  s.position.set(p.x, p.y);
  syms.set(x.id, s);
  L.cells.addChild(s);
  return s;
}
function showGrid(g) { grid.shown = g; clearGrid(); g.forEach((col, c) => col.forEach((x, r) => place(x, c, r))); }

// Lets go of the old symbols, then drops a new grid in. `hold` lists the columns that make the player wait.
async function dropGrid(g, { hold = [], onLand } = {}) {
  const old = [...syms.values()];
  grid.shown = g;
  syms.clear();
  old.forEach(s => { const c = Math.floor(s.x / UNIT); tween(s, { y: s.y + (ROWS + 1) * UNIT }, 300, ease.in, c * 35 + (ROWS - s.y / UNIT) * 14).then(() => s.destroyed || s.destroy({ children: true })); });
  await wait(190);
  let delay = 0;
  await Promise.all(g.map(async (col, c) => {
    if (hold.includes(c)) delay += 620;
    const start = delay + c * 75;
    if (hold.includes(c)) wait(start - 600).then(() => suspense(c, 700));
    await Promise.all(col.map((x, r) => {
      const s = place(x, c, r), y = s.y;
      s.y = y - (ROWS + 1.2) * UNIT;
      return tween(s, { y }, hold.includes(c) ? 520 : 400, ease.drop, start + (ROWS - 1 - r) * 32);
    }));
    onLand?.(c, col);
  }));
}
function suspense(c, ms) {
  const g = new PIXI.Graphics().rect(c * UNIT, 0, UNIT, ROWS * UNIT).fill({ color: '#ffd25e', alpha: .3 }).rect(c * UNIT + 3, 3, UNIT - 6, ROWS * UNIT - 6).stroke({ color: '#ffe58a', width: 6 });
  g.blendMode = 'add';
  L.marks.addChild(g);
  onSuspense?.();
  return run(ms, t => { g.alpha = .5 + .5 * Math.sin(t * 20); }).then(() => g.destroy());
}
let onSuspense = null;
// Closes the gaps: what stays falls to its new space and the rest drops in from above.
async function fallTo(g) {
  await Promise.all(g.map((col, c) => {
    const fresh = col.filter(x => !syms.has(x.id)).length;
    return Promise.all(col.map((x, r) => {
      const y = at(c, r).y;
      let s = syms.get(x.id);
      if (!s) { s = place(x, c, r); s.y = y - (fresh + .6) * UNIT; }
      return s.y === y ? null : tween(s, { y }, 270 + Math.abs(y - s.y) * .32, ease.drop, c * 28 + (ROWS - r) * 16);
    }));
  }));
}

// Acts a symbol out, or gives the plainer ones a hop.
function perform(s, ms = 900) {
  if (s.acting || s.destroyed) return Promise.resolve();
  const name = s.cell.s === 'skipper' && s.cell.gold ? null : plays[s.cell.s] && s.cell.s, k = s.base;
  s.acting = true;
  if (name) {
    const p = PLAYS[name], a = new PIXI.Sprite(plays[name][0]);
    a.anchor.set(.5);
    a.scale.set(k * p.k);
    a.position.set(p.x * k, p.y * k);
    s.addChildAt(a, s.getChildIndex(s.pic) + 1); // under the ribbon
    s.pic.visible = false;
    return run(ms, t => { if (!a.destroyed) a.texture = plays[name][Math.min(p.n - 1, Math.floor(t * p.n))]; })
      .then(() => { if (!s.destroyed) { a.destroy(); s.pic.visible = true; s.acting = false; } });
  }
  const act = ACTS[s.cell.s] || ACTS.hop, { pic } = s, y = pic.y, lit = new PIXI.Sprite(pic.texture);
  lit.anchor.set(.5); lit.blendMode = 'add';
  s.addChildAt(lit, s.getChildIndex(pic) + 1);
  return run(ms * .8, t => {
    if (s.destroyed) return;
    const up = Math.sin(t * Math.PI);
    act(pic, t, up, k, y);
    lit.position.copyFrom(pic.position); lit.scale.copyFrom(pic.scale); lit.skew.copyFrom(pic.skew); lit.rotation = pic.rotation;
    lit.alpha = .5 * pic.alpha * Math.max(0, Math.sin(Math.min(1, t * 1.8) * Math.PI));
  }).then(() => {
    if (s.destroyed) return;
    lit.destroy();
    pic.scale.set(k); pic.rotation = 0; pic.skew.set(0); pic.y = y;
    s.acting = false;
  });
}
// How the symbols without frames of their own move: t runs from 0 to 1, up rises and falls, k is the resting size, y the resting height.
const ACTS = {
  hop(pic, t, up, k, y) { // letters crouch, jump and land
    const jump = Math.max(0, Math.sin((t - .18) / .5 * Math.PI)) * (t < .68), squash = (t < .18 ? Math.sin(t / .18 * Math.PI) : t > .68 ? Math.sin((t - .68) / .32 * Math.PI) * .7 : 0) * .16;
    pic.y = y - jump * 11 + squash * 34;
    pic.scale.set(k * (1 + squash + jump * .06), k * (1 - squash + jump * .1));
    pic.rotation = Math.sin(t * Math.PI * 4) * .06 * (1 - t);
  },
  shell(pic, t, up, k) { pic.rotation = Math.sin(t * 60) * .12 * t; pic.scale.set(k * (1 + .22 * t)); },
  ring(pic, t, up, k) { pic.rotation = ease.inOut(t) * Math.PI * 2; pic.scale.set(k * (1 + .14 * up)); },
  reel(pic, t, up, k) { pic.rotation = Math.sin(t * 46) * .09 * up; pic.scale.set(k * (1 + .15 * up)); },
  fish(pic, t, up, k) { pic.skew.y = Math.sin(t * 24) * .17 * up; pic.rotation = Math.sin(t * 12) * .14 * up; pic.scale.set(k * (1 + .2 * up)); },
  light(pic, t, up, k) { pic.scale.set(k * (1 + .14 * up)); }
};
// Between spins now and then somebody on the grid moves.
function fidget() {
  const cast = [...syms.values()].filter(s => !s.acting && (plays[s.cell.s] || s.cell.s === 'fish' || s.cell.s === 'light' || s.cell.s === 'bait'));
  if (!calm && cast.length) perform(cast[Math.floor(Math.random() * cast.length)], 1300);
}
// Draws the outline of a block of spaces.
function outline(cells, color) {
  const g = new PIXI.Graphics(), has = new Set(cells.map(String));
  for (const [c, r] of cells) {
    const x = c * UNIT, y = r * UNIT, i = 3;
    const side = (dc, dr, a, b) => { if (!has.has(`${c + dc},${r + dr}`)) g.moveTo(...a).lineTo(...b); };
    side(0, -1, [x, y + i], [x + UNIT, y + i]);
    side(0, 1, [x, y + UNIT - i], [x + UNIT, y + UNIT - i]);
    side(-1, 0, [x + i, y], [x + i, y + UNIT]);
    side(1, 0, [x + UNIT - i, y], [x + UNIT - i, y + UNIT]);
  }
  const glow = g.clone(true), core = g.clone(true);
  glow.stroke({ color, width: 20, cap: 'round', alpha: .45 });
  glow.blendMode = 'add';
  g.stroke({ color, width: 9, cap: 'round' });
  core.stroke({ color: '#fffbe0', width: 3.5, cap: 'round' });
  const back = new PIXI.Graphics();
  for (const [c, r] of cells) back.rect(c * UNIT, r * UNIT, UNIT, UNIT);
  back.fill({ color, alpha: .3 });
  const box = new PIXI.Container();
  box.addChild(back, glow, g, core);
  return box;
}
const GLOW = { puffin: '#ff9a3a', lobster: '#ff5a3a', reel: '#ffd25e', ring: '#ffffff', ace: '#ff6a5a', king: '#6aa8ff', queen: '#ffb14a', fish: '#7ff0ff' };

const middle = cells => ({ x: cells.reduce((a, [c]) => a + c + .5, 0) / cells.length * UNIT, y: cells.reduce((a, [, r]) => a + r + .5, 0) / cells.length * UNIT });
// The middle of each block, or another of its spaces where two numbers would print over each other.
function apart(blocks) {
  const taken = [], gap = (a, b) => Math.max(Math.abs(a.x - b.x) / 150, Math.abs(a.y - b.y) / 62);
  return blocks.map(cells => {
    const room = p => Math.min(9, ...taken.map(q => gap(p, q)));
    let spot = middle(cells);
    if (room(spot) < 1) spot = cells.map(([c, r]) => at(c, r)).reduce((a, p) => room(p) > room(a) ? p : a, spot);
    taken.push(spot);
    return spot;
  });
}
// A number that pops up, hangs and drifts away.
function pop(text, x, y, size = 46, fill = '#ffe24a', edge = '#8a1408', stay = 520) {
  const t = label(text, size, fill, edge);
  t.anchor.set(.5);
  t.position.set(Math.max(t.width / 2, Math.min(COLS * UNIT - t.width / 2, x)), y);
  t.scale.set(.2);
  L.top.addChild(t);
  return tween(t, { 'scale.x': 1, 'scale.y': 1 }, 240, ease.back).then(() => wait(stay)).then(() => tween(t, { y: t.y - 46, alpha: 0 }, 260, ease.in)).then(() => t.destroy());
}

// ---- particles: one pool for splashes, coins and sparks. Positions are on screen, not on the grid.
const bits = [];
function bit(texture, x, y, o) {
  if (bits.length > (calm ? 60 : 280)) return;
  const s = new PIXI.Sprite(texture);
  s.anchor.set(.5);
  s.position.set(x, y);
  s.scale.set(o.size || 1);
  Object.assign(s, { vx: 0, vy: 0, g: 0, life: 900, age: 0, spin: 0, fade: true, k: o.size || 1 }, o);
  if (o.add) s.blendMode = 'add';
  if (o.color) s.tint = o.color;
  (o.layer || L.fx).addChild(s);
  bits.push(s);
}
function particles(ms) {
  const dt = ms / 1000;
  for (let i = bits.length - 1; i >= 0; i--) {
    const s = bits[i];
    s.age += ms;
    if (s.age > s.life || s.y > air.H + 80) { s.destroy(); bits.splice(i, 1); continue; }
    s.vy += s.g * dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.rotation += s.spin * dt;
    if (s.flip) s.scale.x = s.k * Math.cos(s.age / 1000 * s.flip);
    if (s.fade) s.alpha = Math.min(1, (1 - s.age / s.life) * 2);
  }
}
const screenOf = p => ({ x: grid.x + p.x * grid.size / UNIT, y: grid.y + p.y * grid.size / UNIT });
function splash(p, n = 9, power = 1) {
  const { x, y } = screenOf(p), z = grid.size / 60;
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + (Math.random() - .5) * 2.6, v = (90 + Math.random() * 190) * power * z;
    bit(tex.drop, x, y, { vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 620 * z, size: (.14 + Math.random() * .3) * z, life: 480 + Math.random() * 320 });
  }
}
function sparkle(p, n = 6, color = 0xffe58a) {
  const { x, y } = screenOf(p), z = grid.size / 60;
  for (let i = 0; i < n; i++) {
    const a = Math.random() * 7, v = (30 + Math.random() * 110) * z;
    bit(tex.star, x, y, { vx: Math.cos(a) * v, vy: Math.sin(a) * v, size: (.12 + Math.random() * .25) * z, life: 420 + Math.random() * 380, add: true, color, spin: 3 });
  }
}
function coinBurst(x, y, n, layer) {
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + (Math.random() - .5) * 1.7, v = 380 + Math.random() * 620;
    bit(tex.sym.coin, x, y, { vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 1150, size: (.12 + Math.random() * .13) * Math.max(1, air.W / 600), life: 2600, spin: (Math.random() - .5) * 5, flip: 5 + Math.random() * 7, fade: false, layer });
  }
}

// A winning symbol goes off: a flash, a ring, chips in its own colour and a little water.
function burst(p, color) {
  const { x, y } = screenOf(p), z = grid.size / 60;
  bit(tex.glow, x, y, { size: .62 * z, life: 200, add: true, color: '#fff4c0' });
  const ring = new PIXI.Sprite(tex.shock);
  ring.anchor.set(.5); ring.position.set(p.x, p.y); ring.scale.set(.2); ring.tint = color; ring.blendMode = 'add';
  L.top.addChild(ring);
  tween(ring, { 'scale.x': .95, 'scale.y': .95, alpha: 0 }, 340, ease.out).then(() => ring.destroy());
  for (let i = 0; i < 6; i++) {
    const a = i * 1.047 + Math.random(), v = (110 + Math.random() * 170) * z;
    bit(tex.shard, x, y, { vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60 * z, g: 560 * z, size: (.13 + Math.random() * .18) * z, life: 420 + Math.random() * 260, spin: (Math.random() - .5) * 16, color });
  }
  splash(p, 3);
}

// ---- what happens on the grid, one function for each kind of step
// Winning blocks: glow, act, burst; stray copies are swept off or turn into fish.
async function actWins(step, before, coins, note) {
  const marks = step.wins.map(w => L.marks.addChild(outline(w.cells, GLOW[w.s])));
  const hit = new Set(step.wins.flatMap(w => w.cells.map(String)));
  syms.forEach(s => { const c = Math.floor(s.x / UNIT), r = Math.floor(s.y / UNIT); if (!hit.has(`${c},${r}`)) s.alpha = .38; });
  const spots = apart(step.wins.map(w => w.cells));
  step.wins.forEach((w, i) => {
    note?.(i);
    w.cells.forEach(([c, r]) => { const s = symAt(before, c, r); L.cells.addChild(s); perform(s); });
    const m = spots[i];
    pop(coins(w.amount), m.x, m.y, w.amount >= 10 ? 74 : w.amount >= 2 ? 60 : 48, '#ffe24a', '#8a1408', 420);
  });
  run(700, t => marks.forEach(m => { m.alpha = .6 + .4 * Math.sin(t * 18); }));
  await wait(780);
  marks.forEach(m => m.destroy({ children: true }));
  const goes = step.gone.map(([c, r]) => {
    const s = symAt(before, c, r), p = at(c, r);
    syms.delete(s.cell.id);
    if (hit.has(`${c},${r}`)) burst(p, GLOW[s.cell.s] || '#7fe8ff');
    s.alpha = 1;
    return tween(s, hit.has(`${c},${r}`) ? { 'scale.x': 1.35, 'scale.y': 1.35, alpha: 0 } : { x: s.x + 70, alpha: 0, rotation: .6 }, 210, ease.in).then(() => s.destroy({ children: true }));
  });
  const turns = step.turned.map(([c, r]) => become(before, step.after, c, r));
  await Promise.all([...goes, ...turns]);
  syms.forEach(s => { s.alpha = 1; });
}
// One symbol leaves a space and another takes it.
async function become(before, after, c, r) {
  const old = syms.get(before[c][r].id), x = after[c][r];
  if (old) { syms.delete(before[c][r].id); tween(old, { 'scale.x': 0, 'scale.y': 0 }, 150, ease.in).then(() => old.destroy({ children: true })); }
  const s = place(x, c, r);
  s.scale.set(0);
  splash(at(c, r), 8);
  await tween(s, { 'scale.x': 1, 'scale.y': 1 }, 300, ease.back, 120);
  return s;
}
// A wave rolls over the grid and leaves something behind.
async function rollWave(cells, before, after, over) {
  const w = new PIXI.Sprite(tex.wave), k = COLS * UNIT * 1.7 / tex.wave.width;
  w.scale.set(k);
  w.y = ROWS * UNIT * 1.05;
  w.x = -COLS * UNIT * .7;
  w.alpha = .94;
  L.cells.addChild(w);
  tween(w, { x: 0 }, 1150, ease.linear);
  await tween(w, { y: ROWS * UNIT * .04 }, 520, ease.out);
  cells.forEach(([c, r]) => { const old = syms.get(before[c][r].id); if (old) { syms.delete(before[c][r].id); old.destroy({ children: true }); } const s = place(after[c][r], c, r); L.cells.addChild(w); s.scale.set(0); tween(s, { 'scale.x': 1, 'scale.y': 1 }, 380, ease.back, 260); });
  over?.();
  await tween(w, { y: ROWS * UNIT * 1.1 }, 560, ease.in);
  w.destroy();
  cells.forEach(([c, r]) => splash(at(c, r), 6));
}
// The lighthouse beam swings across and lights more lighthouses.
async function sweepBeam(before, after, cells) {
  const from = [...syms.values()].find(s => s.cell.s === 'light') || { x: 0, y: 0 };
  const dim = L.marks.addChild(new PIXI.Graphics().rect(0, 0, COLS * UNIT, ROWS * UNIT).fill({ color: '#020a1c', alpha: .55 }));
  const b = new PIXI.Sprite(tex.beam);
  b.anchor.set(0, .5); b.scale.set(1.6, 1.2); b.blendMode = 'add'; b.position.set(from.x, from.y - 26);
  L.marks.addChild(b);
  await run(1100, t => { b.rotation = -Math.PI * .8 + t * Math.PI * 2; b.alpha = Math.min(1, t * 5); });
  for (const [c, r] of cells) {
    const p = at(c, r), a = Math.atan2(p.y - b.y, p.x - b.x);
    while (b.rotation > a + Math.PI) b.rotation -= Math.PI * 2;
    await tween(b, { rotation: a }, 340, ease.inOut);
    onHit?.();
    sparkle(p, 14);
    await become(before, after, c, r);
  }
  await tween(b, { alpha: 0 }, 220);
  b.destroy(); dim.destroy();
}
let onHit = null, onStrike = null;
// A skipper swings aboard on a rope.
async function climbAboard(before, after, [c, r]) {
  const old = symAt(before, c, r), p = at(c, r);
  syms.delete(before[c][r].id);
  const s = place(after[c][r], c, r), rope = new PIXI.Graphics();
  L.cells.addChildAt(rope, L.cells.children.length - 1);
  s.y = -UNIT;
  const draw = () => rope.clear().moveTo(p.x, -20).lineTo(s.x, s.y - 30).stroke({ color: '#d8b377', width: 7 });
  const swing = run(720, t => { s.y = -UNIT + (p.y + UNIT) * ease.out(t); s.x = p.x + Math.sin(t * 8) * 22 * (1 - t); draw(); });
  await wait(430);
  tween(old, { alpha: 0, 'scale.x': .3, 'scale.y': .3 }, 200).then(() => old.destroy({ children: true }));
  await swing;
  splash(p, 14, 1.2);
  tween(rope, { alpha: 0 }, 200).then(() => rope.destroy());
  await perform(s, 700);
}
// A net drops, bursts and spills fish.
async function castNet(before, after, cells) {
  const n = new PIXI.Sprite(tex.net);
  n.anchor.set(.5, .1); n.scale.set(.72); n.position.set(COLS * UNIT / 2, -330);
  L.top.addChild(n);
  await tween(n, { y: 60 }, 460, ease.back);
  await run(360, t => { n.rotation = Math.sin(t * 22) * .09; });
  splash({ x: n.x, y: 230 }, 26, 1.5);
  n.destroy();
  await Promise.all(cells.map(async ([c, r], i) => {
    const p = at(c, r), fly = new PIXI.Sprite(tex.sym[picOf(after[c][r])]);
    fly.anchor.set(.5); fly.scale.set(.42); fly.position.set(COLS * UNIT / 2, 220);
    L.top.addChild(fly);
    const x0 = fly.x, y0 = fly.y;
    await run(380 + i * 50, t => { fly.x = x0 + (p.x - x0) * t; fly.y = y0 + (p.y - y0) * t - Math.sin(t * Math.PI) * 120; fly.rotation = t * 6; });
    fly.destroy();
    await become(before, after, c, r);
  }));
}
// The keg rolls in over the grid, burns down and goes off; every space it hits turns into a fish.
// A stick of dynamite flies from a winning block to the keg.
// Lightning runs down from the top of the screen into `p`: a jagged line that is drawn anew a few times, with side branches.
function lightning(p, ms = 420) {
  const top = -grid.y * UNIT / grid.size - 30, from = p.x + (Math.random() - .5) * 260, g = L.top.addChild(new PIXI.Container());
  g.blendMode = 'add';
  const path = (x0, y0, x1, y1, n, rough) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, w = rough * Math.sin(t * Math.PI); return [x0 + (x1 - x0) * t + (Math.random() - .5) * w, y0 + (y1 - y0) * t + (Math.random() - .5) * w * .4]; });
  const draw = () => {
    g.removeChildren().forEach(x => x.destroy());
    const main = path(from, top, p.x, p.y, 13, 90), lines = [[main, 1]];
    for (const i of [4, 7, 9]) { const [x, y] = main[i], way = Math.random() < .5 ? -1 : 1; lines.push([path(x, y, x + way * (50 + Math.random() * 70), y + 60 + Math.random() * 70, 5, 34), .5]); }
    for (const [color, width, alpha] of [['#3f7dff', 26, .28], ['#8fc4ff', 11, .6], ['#ffffff', 4.5, 1]]) {
      const o = g.addChild(new PIXI.Graphics());
      for (const [pts, k] of lines) { o.moveTo(...pts[0]); pts.slice(1).forEach(q => o.lineTo(...q)); o.stroke({ color, width: width * k, alpha, cap: 'round', join: 'round' }); }
    }
  };
  let drawn = -1;
  return run(ms, t => { const k = calm ? 0 : Math.floor(t * 4); if (k !== drawn) { drawn = k; draw(); } g.alpha = t < .7 ? 1 : (1 - t) / .3; }).then(() => g.destroy({ children: true }));
}
// The mystery shells rattle, then all open to show the same symbol.
async function openShells(before, after, cells, onOpen) {
  cells.forEach(([c, r]) => { const s = symAt(before, c, r); L.cells.addChild(s); perform(s, 800); });
  await wait(620);
  onOpen?.();
  await Promise.all(cells.map(async ([c, r], i) => {
    await wait(i * 45);
    const p = at(c, r), glow = L.top.addChild(new PIXI.Sprite(tex.rays));
    glow.anchor.set(.5); glow.position.copyFrom(p); glow.blendMode = 'add'; glow.tint = 0xc6a4ff; glow.alpha = 0;
    run(520, t => { glow.scale.set(.12 + .2 * ease.out(t)); glow.rotation = t; glow.alpha = 1 - t; }).then(() => glow.destroy());
    sparkle(p, 9, 0xe3d0ff);
    const s = await become(before, after, c, r);
    perform(s, 600);
  }));
  await wait(240);
}
// Under the northern lights a curtain of green light sinks over each square instead.
function curtain(p, ms = 900) {
  const top = -grid.y * UNIT / grid.size - 30, g = L.top.addChild(new PIXI.Container()), high = p.y + 48 - top;
  g.blendMode = 'add';
  const rays = Array.from({ length: 9 }, (_, i) => {
    const s = g.addChild(new PIXI.Sprite(tex.shaft));
    s.anchor.set(.5, 0); s.position.set(p.x + (i - 4) * 13, top); s.tint = [0x3dffa0, 0x7dffd8, 0x9a7dff][i % 3]; s.width = 46; s.height = 1;
    return s;
  });
  return run(ms, t => {
    rays.forEach((s, i) => { s.x = p.x + (i - 4) * 13 + Math.sin(t * 5 + i) * 9; s.height = Math.max(1, high * ease.out(Math.min(1, t * 2.2))) * (.9 + .1 * Math.sin(i * 2.4 + t * 6)); s.alpha = .42 + .2 * Math.sin(t * 9 + i * 1.7); });
    g.alpha = t < .6 ? 1 : (1 - t) / .4;
  }).then(() => g.destroy({ children: true }));
}
async function lightGrid(before, after, cells, onLight) {
  const dim = L.marks.addChild(new PIXI.Graphics().rect(0, 0, COLS * UNIT, ROWS * UNIT).fill({ color: '#02141c', alpha: .55 }));
  dim.alpha = 0;
  await tween(dim, { alpha: 1 }, 260);
  await Promise.all(cells.map(async ([c, r], i) => {
    await wait(i * 260);
    const p = at(c, r);
    onLight?.(i);
    curtain(p);
    await wait(330);
    sparkle(p, 14, 0x9dffd0);
    await become(before, after, c, r);
  }));
  await tween(dim, { alpha: 0 }, 240);
  dim.destroy();
}
async function strikeGrid(before, after, cells, onStrike) {
  const dim = L.marks.addChild(new PIXI.Graphics().rect(0, 0, COLS * UNIT, ROWS * UNIT).fill({ color: '#020a1c', alpha: .6 }));
  dim.alpha = 0;
  await tween(dim, { alpha: 1 }, 260);
  await Promise.all(cells.map(async ([c, r], i) => {
    await wait(i * 330);
    const p = at(c, r);
    onStrike?.(i);
    lightning(p);
    if (!calm) run(260, t => { air.flash.alpha = .8 * (1 - t); });
    shake(16, 300);
    boom(p, 1);
    sparkle(p, 12, 0x9fd0ff);
    await become(before, after, c, r);
  }));
  await tween(dim, { alpha: 0 }, 200);
  dim.destroy();
}
async function throwStick(from, to) {
  if (!tex.stick) return;
  const s = L.top.addChild(new PIXI.Sprite(tex.stick));
  s.anchor.set(.5); s.scale.set(0);
  await run(220, t => { s.scale.set(.42 * ease.back(t)); s.position.set(from.x, from.y); });
  await run(480, t => { const e = ease.inOut(t); s.position.set(from.x + (to.x - from.x) * e, from.y + (to.y - from.y) * e - Math.sin(t * Math.PI) * 70); s.rotation = t * 9; s.scale.set(.42 - .16 * e); });
  sparkle(to, 8, 0xffc94a);
  s.destroy();
}
async function blowKeg(before, after, cells, sticks, from, onBang) {
  const k = new PIXI.Sprite(tex.keg || tex.sym.barrel), mid = { x: COLS * UNIT / 2, y: ROWS * UNIT / 2 };
  k.anchor.set(.5); k.scale.set(.2); k.position.set(from.x, from.y);
  L.top.addChild(k);
  await run(520, t => { const e = ease.out(t); k.x = from.x + (mid.x - from.x) * e; k.y = from.y + (mid.y - from.y) * e - Math.sin(t * Math.PI) * 60; k.rotation = (1 - e) * -5; k.scale.set(.2 + e * .8); });
  await run(620, t => { k.scale.set(1 + .1 * t + .06 * Math.sin(t * 50)); k.rotation = Math.sin(t * 60) * .05 * t; k.tint = Math.sin(t * t * 60) > .2 ? 0xffb080 : 0xffffff; if (Math.random() < .5) sparkle({ x: k.x + 6, y: k.y - 95 }, 2, 0xffc94a); });
  k.destroy();
  onBang?.();
  shake(26, 620);
  const flash = L.top.addChild(new PIXI.Graphics().rect(-400, -600, COLS * UNIT + 800, ROWS * UNIT + 1200).fill('#fff3c0'));
  flash.blendMode = 'add';
  run(300, t => { flash.alpha = .8 * (1 - t); }).then(() => flash.destroy());
  boom(mid, 2.1 + sticks * .18);
  await Promise.all(cells.map(async ([c, r], i) => {
    const p = at(c, r);
    await wait(90 + i * 60);
    boom(p, .75);
    await become(before, after, c, r);
  }));
}
// The painted explosion, played as light so its black background vanishes.
function boom(p, size) {
  if (!tex.boom) return splash(p, 12, 2);
  const s = new PIXI.Sprite(tex.boom[0]);
  s.anchor.set(.5); s.position.set(p.x, p.y); s.blendMode = 'add'; s.rotation = Math.random() * 6;
  L.top.addChild(s);
  splash(p, 5, 1 + size * .4);
  return run(430, t => { s.texture = tex.boom[Math.min(tex.boom.length - 1, Math.floor(t * tex.boom.length))]; s.scale.set(size * (.55 + .6 * ease.out(t))); s.alpha = t < .6 ? 1 : (1 - t) / .4; }).then(() => s.destroy());
}
// Worms fly from the buckets and every fish grows.
// The herring rush: a shoal pours over the whole screen from the right, and fish stay behind in the squares it passes.
async function herringRush(before, after, cells) {
  const { W, H } = air, box = L.over.addChild(new PIXI.Container()), far = grid.x + grid.w, z = grid.size / 96;
  const dim = box.addChild(new PIXI.Graphics().rect(0, 0, W, H).fill({ color: '#031226', alpha: .55 }));
  dim.alpha = 0;
  shake(6, 1900);
  // small ones far off first, large ones in front of them
  const shoal = Array.from({ length: calm ? 24 : 84 }, (_, i, n = calm ? 24 : 84) => {
    const f = box.addChild(new PIXI.Sprite(tex.sym[i % 9 === 8 ? 'mackerel' : i % 4 === 3 ? 'sprat' : 'herring'])), near = i / n;
    f.anchor.set(.5); f.k = (.3 + near * .75) * z; f.scale.set(f.k);
    f.tint = [0x6fa3c4, 0xa9cfe4, 0xffffff][Math.min(2, Math.floor(near * 3))];
    f.lane = grid.y - grid.h * .12 + Math.random() * grid.h * 1.24; f.from = Math.random() * .42; f.long = .46 + Math.random() * .12; f.seed = Math.random() * 7; f.x = -999;
    return f;
  });
  const big = new PIXI.Text({ text: 'Herring\nrush!', style: { fontFamily: 'Passion One', fontWeight: '900', fontSize: 120, align: 'center', lineHeight: 98, fill: gilt(), stroke: { color: '#0a3f8a', width: 22, join: 'round' }, padding: 24 } });
  big.anchor.set(.5); big.position.set(grid.x + grid.w / 2, grid.y + grid.h * .46); big.visible = false;
  box.addChild(big);
  const size = Math.min(1, grid.w * .8 / big.width), left = [...cells].sort((a, b) => b[0] - a[0]);
  let drops = 0;
  await run(2350, t => {
    dim.alpha = Math.min(1, t * 8, (1 - t) * 8);
    for (const f of shoal) {
      const u = (t - f.from) / f.long;
      if (u < 0 || u > 1) { f.visible = false; continue; }
      f.visible = true;
      f.position.set(W + 90 * z - (W + 180 * z) * u, f.lane + Math.sin(u * 7 + f.seed) * 26 * z);
      f.rotation = Math.cos(u * 7 + f.seed) * -.16 + Math.sin(t * 60 + f.seed) * .07;
    }
    while (left.length && t > .3 + (COLS - 1 - left[0][0]) * .07) { const [c, r] = left.shift(); become(before, after, c, r); }
    if (t * 14 > drops) { drops++; splash({ x: Math.random() * COLS * UNIT, y: Math.random() * ROWS * UNIT }, 5, 1.2); }
    if (t > .66) {
      const u = (t - .66) / .34;
      big.visible = true;
      big.scale.set(size * (u < .3 ? 2.2 - 1.2 * ease.in(u / .3) : 1 + .04 * Math.sin(u * 9)));
      big.alpha = Math.min(1, u * 6, (1 - u) * 6);
    }
  });
  box.destroy({ children: true });
}
// Mags casts from where she stands above the grid and swings one fish up to her.
async function castLine(g, [c, r], count, onHook) {
  const k = grid.size / UNIT, on = (x, y) => {
    const dx = (x - 240) * magsRest.s, dy = (y - 526) * magsRest.s, a = mags.rotation;
    return { x: (magsRest.x + dx * Math.cos(a) - dy * Math.sin(a) - grid.x) / k, y: (magsRest.y + dx * Math.sin(a) + dy * Math.cos(a) - grid.y) / k };
  };
  let tip = on(424, 22);
  const lean = calm ? () => {} : p => { mags.rotation = p; tip = on(424, 22); };
  const hand = on(300, 250), p = spot(g, c, r), s = symAt(g, c, r), line = L.top.addChild(new PIXI.Graphics()), float = L.top.addChild(new PIXI.Graphics());
  float.circle(0, 0, 9).fill('#ffffff').arc(0, 0, 9, Math.PI, 0).fill('#e02a1c').circle(0, 0, 9).stroke({ color: '#5a1a04', width: 2 });
  float.visible = false;
  const draw = (x, y, sag) => { float.visible = true; float.position.set(x, y); line.clear().moveTo(tip.x, tip.y).quadraticCurveTo((tip.x + x) / 2, (tip.y + y) / 2 + sag, x, y).stroke({ color: '#fffbe6', width: 3, alpha: .9 }); };
  mags.animationSpeed = .45;
  // back, then forward with the line, and back again once it bites
  await run(260, t => lean(.085 * ease.out(t)));
  await run(460, t => { lean(.085 - .16 * ease.out(Math.min(1, t * 1.8))); draw(tip.x + (p.x - tip.x) * t, tip.y + (p.y - tip.y) * ease.in(t) - Math.sin(t * Math.PI) * 60, 40 * (1 - t) - 60 * t * (1 - t)); });
  splash(p, 12);
  await run(300, t => draw(p.x, p.y + Math.sin(t * Math.PI * 3) * 8, 26 * (1 - t)));
  onHook?.();
  splash(p, 16, 1.3);
  const fish = L.top.addChild(new PIXI.Sprite(s.pic.texture));
  fish.anchor.set(.5);
  s.pic.alpha = 0; s.tag.alpha = .5; s.plate.tint = 0x5f7f95;
  await run(700, t => {
    const e = ease.in(t), x = p.x + (hand.x - p.x) * e, y = p.y + (hand.y - p.y) * e - Math.sin(t * Math.PI) * 50;
    lean(-.075 + .15 * ease.out(Math.min(1, t * 2.2)) - .075 * e);
    draw(x, y - 26, 0);
    fish.position.set(x, y); fish.rotation = -1.1 + Math.sin(t * 34) * .35; fish.scale.set(s.base * (1.2 + .5 * Math.sin(t * Math.PI)));
  });
  count();
  sparkle(hand, 14, 0xffd75a);
  line.destroy(); float.destroy(); fish.destroy();
  mags.rotation = 0; mags.animationSpeed = .2;
  const sum = L.top.addChild(label(fishLabel(g[c][r].v), 54, '#ffe24a', '#8a1408'));
  sum.anchor.set(.5); sum.position.set(p.x, p.y);
  sum.x = Math.max(sum.width / 2, Math.min(COLS * UNIT - sum.width / 2, sum.x));
  sum.scale.set(.4);
  await tween(sum, { 'scale.x': 1.2, 'scale.y': 1.2 }, 240, ease.back);
  s.plate.tint = 0xffffff; s.tag.alpha = 1;
  tween(s.pic, { alpha: 1 }, 300);
  await wait(420);
  await tween(sum, { alpha: 0, y: sum.y - 40 }, 200);
  sum.destroy();
}
// The giant passes under the grid as a shadow, then leaps out and comes down on four squares.
async function surface(before, after, [c, r], onLand) {
  const mid = spot(after, c, r), pic = tex.giant?.[1] || tex.sym.tuna, k = 200 / pic.width;
  const dark = L.cells.addChild(new PIXI.Sprite(pic));
  dark.anchor.set(.5); dark.tint = 0x021424; dark.alpha = 0;
  shake(5, 900);
  await run(950, t => {
    dark.position.set(COLS * UNIT + 160 - (COLS * UNIT + 320) * t, mid.y + Math.sin(t * 9) * 16);
    dark.scale.set(k * 1.7); dark.rotation = Math.sin(t * 14) * .07; dark.alpha = .62 * Math.min(1, 5 * t, 5 * (1 - t));
    if (Math.random() < .3) splash({ x: dark.x, y: dark.y }, 2, .6);
  });
  dark.destroy();
  const fish = L.top.addChild(new PIXI.Sprite(pic)), x0 = mid.x + 150, y0 = ROWS * UNIT + 180;
  fish.anchor.set(.5);
  splash({ x: x0, y: ROWS * UNIT }, 26, 1.7);
  await run(760, t => {
    fish.position.set(x0 + (mid.x - x0) * t, y0 + (mid.y - 16 - y0) * t - Math.sin(t * Math.PI) * 330);
    fish.scale.set(k * (.8 + .75 * Math.sin(Math.min(1, t * 1.15) * Math.PI * .5) - .5 * ease.in(t)));
    fish.rotation = (.75 - 1.05 * t) * (1 - ease.in(t));
  });
  fish.destroy();
  onLand?.();
  shake(20, 520);
  for (const [x, y] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
    const old = symAt(before, c + x, r + y);
    syms.delete(before[c + x][r + y].id);
    old.destroy({ children: true });
    if (x || y) place(after[c + x][r + y], c + x, r + y);
  }
  const s = place(after[c][r], c, r);
  splash(mid, 40, 1.9);
  sparkle(mid, 22, 0xffd75a);
  s.scale.set(1.3);
  await tween(s, { 'scale.x': 1, 'scale.y': 1 }, 420, ease.back);
  await wait(260);
}
async function feedFish(step, before) {
  step.buckets.forEach(([c, r]) => perform(symAt(before, c, r), 700));
  await wait(260);
  await Promise.all(step.raised.map(async (f, i) => {
    const [bc, br] = step.buckets[i % step.buckets.length], a = at(bc, br), p = spot(before, f.c, f.r), w = new PIXI.Sprite(tex.glow);
    w.anchor.set(.5); w.scale.set(.3); w.tint = 0xff8fa0;
    L.top.addChild(w);
    await run(360, t => { w.x = a.x + (p.x - a.x) * t; w.y = a.y + (p.y - a.y) * t - Math.sin(t * Math.PI) * 90; }).then(() => w.destroy());
    const s = symAt(before, f.c, f.r), next = step.grid[f.c][f.r];
    s.tag.text = fishLabel(next.v);
    s.tag.scale.set(1);
    const k = Math.min(1, s.tagRoom / s.tag.width);
    s.tag.scale.set(1.7 * k);
    s.tag.tint = 0xffe24a;
    sparkle(p, 5, 0xffb0c0);
    await tween(s.tag, { 'scale.x': k, 'scale.y': k }, 320, ease.back);
  }));
}
async function flyLight(from, to) {
  const s = L.top.addChild(new PIXI.Sprite(tex.glow));
  s.anchor.set(.5); s.blendMode = 'add'; s.tint = 0xffd25e;
  await run(520, t => {
    const e = ease.inOut(t);
    s.position.set(from.x + (to.x - from.x) * e, from.y + (to.y - from.y) * e - Math.sin(t * Math.PI) * 60);
    s.scale.set(.9 - .5 * e);
    if (Math.random() < .6) sparkle(s, 1, 0xffe08a);
  });
  s.destroy();
}
async function flyCoin(from, to) {
  const s = L.top.addChild(new PIXI.Sprite(tex.sym.coin)), side = (Math.random() - .5) * 150, k = .17 + Math.random() * .08, a = Math.random() * 6;
  s.anchor.set(.5);
  await run(420, t => {
    const e = ease.in(t), arc = Math.sin(t * Math.PI);
    s.position.set(from.x + (to.x - from.x) * e + arc * side, from.y + (to.y - from.y) * e - arc * 30);
    s.scale.set(k * Math.cos(a + t * 11), k);
  });
  s.destroy();
}
// Free games are won: the grid goes dark and the lighthouses light up one by one, then shine together.
async function lightUp(each) {
  const lit = [...syms.values()].filter(s => s.cell.s === 'light').sort((a, b) => a.x - b.x);
  if (!lit.length) return;
  syms.forEach(s => { tween(s, { alpha: lit.includes(s) ? 1 : .22 }, 220); });
  await wait(200);
  const rays = [];
  for (const [i, s] of lit.entries()) {
    const r = L.cells.addChild(new PIXI.Sprite(tex.rays));
    r.anchor.set(.5); r.position.set(s.x, s.y); r.width = r.height = UNIT * 3; r.tint = 0xffd873; r.blendMode = 'add'; r.alpha = 0;
    rays.push(r);
    tween(r, { alpha: .8 }, 200);
    L.cells.addChild(s);
    each?.(i);
    sparkle(s, 14, 0xffe28a);
    perform(s, 1100);
    await tween(s, { 'scale.x': 1.35, 'scale.y': 1.35 }, 260, ease.back);
  }
  await run(850, t => rays.forEach((r, i) => { r.rotation = t * (i % 2 ? -.7 : .7); r.alpha = .8 + .2 * Math.sin(t * 20); }));
  rays.forEach(r => { tween(r, { alpha: 0 }, 260).then(() => r.destroy()); });
  syms.forEach(s => { tween(s, { alpha: 1, 'scale.x': 1, 'scale.y': 1 }, 260); });
}
// One skipper reels in every fish. `count` hears of each one. The total then flies to `meter`, and `bank` is called as it gets there.
async function haulIn(g, haul, fish, last, count, tickSound, meter, bank) {
  const me = symAt(g, haul.c, haul.r), to = at(haul.c, haul.r);
  // the rest of the grid steps back, so the eye goes to her and the fish
  const seen = new Set([me, ...fish.map(([c, r]) => symAt(g, c, r))]);
  syms.forEach(s => { tween(s, { alpha: seen.has(s) ? 1 : .34 }, 180); });
  const halo = L.cells.addChild(new PIXI.Sprite(tex.glow));
  halo.anchor.set(.5); halo.position.set(to.x, to.y); halo.width = halo.height = UNIT * 2.7; halo.tint = haul.gold ? 0xffd04a : 0xffb347; halo.blendMode = 'add'; halo.alpha = 0;
  tween(halo, { alpha: .75 }, 260);
  L.cells.addChild(me);
  tween(me, { 'scale.x': 1.28, 'scale.y': 1.28 }, 260, ease.back);
  perform(me, 1000);
  sparkle(to, 10, haul.gold ? 0xffc21a : 0x8fe8ff);
  const sum = label(fishLabel(0), 50, '#ffe24a', '#8a1408');
  sum.anchor.set(.5); sum.position.set(to.x, to.y - 58);
  if (sum.y < 24) sum.y = to.y + 62;
  sum.visible = false; // until the first fish is in
  L.top.addChild(sum);
  const order = [...fish].sort((a, b) => g[a[0]][a[1]].v - g[b[0]][b[1]].v), gap = Math.max(70, 190 - order.length * 9);
  let got = 0;
  await Promise.all(order.map(async ([c, r], i) => {
    await wait(120 + i * gap);
    const s = symAt(g, c, r), p = spot(g, c, r), line = new PIXI.Graphics(), fly = new PIXI.Sprite(s.pic.texture);
    fly.anchor.set(.5); fly.scale.set(s.base);
    L.top.addChildAt(line, 0); L.top.addChild(fly);
    s.pic.alpha = 0; // the empty tile stays, so the grid never looks torn
    if (s.plate) s.plate.tint = 0x5f7f95;
    s.tag.alpha = .5;
    splash(p, 5);
    await run(330, t => {
      const e = ease.in(t);
      fly.x = p.x + (to.x - p.x) * e;
      fly.y = p.y + (to.y - p.y) * e - Math.sin(t * Math.PI) * 60;
      fly.rotation = Math.sin(t * 30) * .5;
      fly.scale.set(s.base * (1 - e * .55));
      line.clear().moveTo(to.x - 22, to.y - 40).lineTo(fly.x, fly.y).stroke({ color: '#ffffff', width: 3, alpha: .8 });
    });
    line.destroy(); fly.destroy();
    got += g[c][r].v;
    tickSound?.(i);
    count?.(g[c][r]);
    sum.text = fishLabel(Math.round(got * 100) / 100);
    sum.visible = true;
    sum.scale.set(1.35);
    tween(sum, { 'scale.x': 1, 'scale.y': 1 }, 130);
  }));
  if (haul.by > 1) {
    const m = label('×' + haul.by, 84, '#fff3a0', '#8a1408');
    m.anchor.set(.5); m.position.set(COLS * UNIT / 2, ROWS * UNIT / 2); m.scale.set(.2);
    L.top.addChild(m);
    await tween(m, { 'scale.x': 1.5, 'scale.y': 1.5 }, 300, ease.back);
    await tween(m, { x: sum.x, y: sum.y, 'scale.x': .3, 'scale.y': .3 }, 260, ease.in);
    m.destroy();
    sum.text = fishLabel(Math.round(haul.amount * 100) / 100);
    sparkle(sum, 20);
    onHit?.();
  }
  sum.x = Math.max(sum.width / 2, Math.min(COLS * UNIT - sum.width / 2, sum.x));
  await tween(sum, { 'scale.x': 1.45, 'scale.y': 1.45 }, 200, ease.back);
  await wait(340);
  const from = { x: sum.x, y: sum.y }, coins = Math.min(14, 3 + Math.round(haul.amount / 2));
  for (let i = 0; i < coins; i++) wait(i * 32).then(() => flyCoin(from, meter));
  await run(400, t => {
    const e = ease.in(t);
    sum.position.set(from.x + (meter.x - from.x) * e, from.y + (meter.y - from.y) * e - Math.sin(t * Math.PI) * 34);
    sum.scale.set(1.45 - .75 * e);
  });
  sum.destroy();
  sparkle(meter, 14, 0xffd75a);
  bank?.();
  tween(halo, { alpha: 0 }, 200).then(() => halo.destroy());
  tween(me, { 'scale.x': 1, 'scale.y': 1 }, 200);
  if (last) syms.forEach(s => { tween(s, { alpha: 1 }, 240); });
  await Promise.all(fish.map(async ([c, r]) => {
    const s = symAt(g, c, r);
    if (s.plate) s.plate.tint = 0xffffff;
    s.tag.alpha = 1;
    await tween(s.pic, { alpha: 1 }, last ? 260 : 120);
  }));
}

// ---- Mags, the big wins and the shaking
function cheer(big) {
  if (!mags) return;
  mags.animationSpeed = .45;
  const { x, y, s } = magsRest;
  return run(big ? 900 : 480, t => { mags.y = y - Math.abs(Math.sin(t * Math.PI * (big ? 3 : 1))) * 12 * s; mags.scale.set(s * (1 + .05 * Math.sin(t * Math.PI)), s * (1 + .03 * Math.sin(t * Math.PI))); mags.x = x; })
    .then(() => { mags.animationSpeed = .2; mags.position.set(magsRest.x, magsRest.y); mags.scale.set(magsRest.s); });
}
function shake(power = 8, ms = 380) {
  if (calm) return;
  return run(ms, t => { const p = power * (1 - t); L.board.position.set((Math.random() - .5) * p, (Math.random() - .5) * p); }).then(() => L.board.position.set(0, 0));
}
// Polished gold for the big letters: pale at the top, a hard shine line in the middle.
const gilt = () => new PIXI.FillGradient({ type: 'linear', start: { x: 0, y: 0 }, end: { x: 0, y: 1 }, colorStops: [[0, '#fffdf0'], [.3, '#ffe88a'], [.5, '#ffc62e'], [.52, '#f09a10'], [.72, '#ffd75a'], [1, '#fff3b8']].map(([offset, color]) => ({ offset, color })), textureSpace: 'local' });
// The whole screen lights up for a moment.
function flash(layer, color) {
  const f = layer.addChild(new PIXI.Graphics().rect(0, 0, air.W, air.H).fill(color));
  f.blendMode = 'add'; f.alpha = .5;
  tween(f, { alpha: 0 }, 380).then(() => f.destroyed || f.destroy());
}
// Counts a win up over the whole screen. Resolves when it is over; tapping hurries it along.
// Each title from its size of win up, with the edge of its letters and the light behind them.
const TITLES = [[15, 'Big win', '#8a0f0a', 0xffa928], [40, 'Huge win', '#0a3f9a', 0x3fc4ff], [100, 'Monster\ncatch', '#5a1190', 0xd06bff], [500, 'Harbour\nlegend', '#a3003c', 0xffd23c]];
async function bigWin(times, coins, fmt, onTitle, onTick) {
  const { W, H } = air, box = L.over.addChild(new PIXI.Container()), mid = H > W ? W / 2 : grid.x + grid.w / 2, wide = Math.min(W, H * .9, H > W ? W : grid.w);
  const dim = box.addChild(new PIXI.Graphics().rect(0, 0, W, H).fill({ color: '#04142a', alpha: .74 }));
  const rays = box.addChild(new PIXI.Sprite(tex.rays));
  rays.anchor.set(.5); rays.position.set(mid, H * .42); rays.scale.set(Math.max(W, H) / 330); rays.blendMode = 'add'; rays.tint = 0xffa928; rays.alpha = .55;
  const hero = box.addChild(new PIXI.AnimatedSprite(plays.big || plays.skipper || [tex.sym.skipper]));
  hero.anchor.set(.5, 1); hero.animationSpeed = .2; hero.play(); hero.scale.set(Math.min(wide * .7 / hero.width, H * .43 / hero.height)); hero.position.set(mid, H * .46);
  // her coat ends in the picture, so it fades out behind the title
  const fade = box.addChild(new PIXI.Sprite(tex.fade));
  fade.anchor.set(.5, 1); fade.position.copyFrom(hero.position); fade.width = hero.width; fade.height = hero.height; hero.mask = fade;
  // a heap of coins rises from below, higher with each title
  const floor = H > W ? $('bar').getBoundingClientRect().bottom + 12 : H + 6, heap = tex.pile && box.addChild(new PIXI.Sprite(tex.pile));
  if (heap) { heap.anchor.set(.5, 1); heap.scale.set(wide * 1.12 / heap.texture.width); heap.position.set(mid, floor + heap.height); }
  const plate = box.addChild(new PIXI.Container());
  const big = new PIXI.Text({ text: '', style: { fontFamily: 'Passion One', fontWeight: '900', fontSize: 120, align: 'center', lineHeight: 98, fill: gilt(), stroke: { color: '#8a0f0a', width: 22, join: 'round' }, dropShadow: { color: '#04142a', distance: 8, blur: 6, alpha: .8, angle: Math.PI / 2 }, padding: 24 } });
  big.anchor.set(.5); plate.addChild(big); plate.position.set(mid, H * .475);
  const sum = box.addChild(label('0', 110, '#ffe24a', '#8a1408'));
  sum.anchor.set(.5); sum.position.set(mid, H * .5 + wide * .2);
  box.alpha = 0;
  tween(box, { alpha: 1 }, 220);
  let level = -1, hurry = false, open = true;
  const tap = () => { if (!hurry) hurry = true; else open = false; };
  addEventListener('pointerdown', tap);
  addEventListener('keydown', tap);
  const raise = () => {
    level++;
    big.text = TITLES[level][1];
    big.style.stroke = { color: TITLES[level][2], width: 22, join: 'round' };
    rays.tint = TITLES[level][3]; rays.alpha = .5 + level * .12;
    if (level) flash(box, TITLES[level][3]);
    const k = Math.min(1.6, wide * .86 / big.width, H * .25 / big.height);
    plate.y = H * .52 - big.height * k / 2;
    plate.scale.set(k * 2.1);
    tween(plate, { 'scale.x': k, 'scale.y': k }, 420, ease.back);
    coinBurst(mid, H * .5, 26 + level * 10, box);
    shake(14 + level * 4);
    if (heap) tween(heap, { y: floor + heap.height * [.62, .4, .18, 0][Math.min(3, level)] }, 900, ease.back);
    onTitle?.(level);
  };
  raise();
  const top = TITLES.findLastIndex(t => times >= t[0]), length = 1700 + top * 1500, from = clock.now;
  let shown = 0, ticked = 0, rained = 0;
  while (shown < 1) {
    await wait(16);
    if (clock.now - ticked > 85) { ticked = clock.now; onTick?.(); }
    shown = hurry ? 1 : Math.min(1, (clock.now - from) / length);
    const e = shown * shown * (3 - 2 * shown);
    while (level < top && times * e >= TITLES[level + 1][0]) raise();
    sum.text = fmt(Math.round(coins * e));
    sum.scale.set(Math.min(1.6, wide * .17 / 110 * 1.25, wide * .88 / (sum.width / sum.scale.x)) * (1 + .03 * Math.sin(clock.now / 60)));
    rays.rotation = clock.now / 2600;
    if (clock.now - rained > 110 - level * 25) { rained = clock.now; for (const x of level ? [0, W] : [W * Math.random()]) coinBurst(x, H + 10, 1, box); }
  }
  coinBurst(mid, H * .55, 40, box);
  hurry = true;
  for (let i = 0; i < 26 && open; i++) { rays.rotation = clock.now / 2600; await wait(80); }
  removeEventListener('pointerdown', tap);
  removeEventListener('keydown', tap);
  await tween(box, { alpha: 0 }, 260);
  for (let i = bits.length - 1; i >= 0; i--) if (bits[i].parent === box) bits.splice(i, 1);
  box.destroy({ children: true });
}
