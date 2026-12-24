// Herring Rush loading, the title screen, and picking up an unfinished round.
const cutSheet = (texture, cols, n, w, h) => Array.from({ length: n }, (_, i) => new PIXI.Texture({ source: texture.source, frame: new PIXI.Rectangle(i % cols * w, Math.floor(i / cols) * h, w, h) }));

async function load() {
  const wide = innerWidth > innerHeight, names = { frame: 'frame.webp', gull: 'gull.webp', net: 'net.webp', wave: 'wave.webp', symbols: 'symbols.webp',
    puffin: 'puffin_play.webp', lobster: 'lobster_play.webp', skipper: 'skipper_play.webp', mags: 'mags_play.webp', under: 'under.jpg', tiles: 'tiles.webp', panel: 'panel.webp', day: 'day_p.jpg', day_l: 'day_l.jpg', sea: 'sea_p.jpg', sea_l: 'sea_l.jpg' };
  let ready = 0;
  const step = () => { ready++; $('loaded').style.transform = `scaleX(${ready / jobs.length})`; };
  const jobs = [...Object.entries(names).map(([k, f]) => async () => { tex[k] = await picture('img/' + f); }),
    async () => { await Promise.race([Promise.all(['900 40px "Passion One"', '700 40px "Passion One"', '600 20px "Barlow Condensed"'].map(f => document.fonts.load(f))), later(5000)]); },
    openStage, ...SAMPLES.map(s => () => audio.load(s))];
  audio.load('day');
  await Promise.all(jobs.map(j => j().then(step)));
  audio.load('sea');
  paintShapes();
  tex.sym = Object.fromEntries(Object.entries(SHEET).map(([k, [x, y]]) => [k, new PIXI.Texture({ source: tex.symbols.source, frame: new PIXI.Rectangle(x * TILE, y * TILE, TILE, TILE) })]));
  tex.plate = cutSheet(tex.tiles, 6, 6, TILE, TILE);
  for (const k in PLAYS) plays[k] = cutSheet(tex[k], PLAYS[k].cols, PLAYS[k].n, 200, 200);
  plays.mags = cutSheet(tex.mags, 8, 48, 480, 526);
  buildStage();
  // a first grid to look at, with nothing on it that pays
  let g;
  do g = playSpin('base', rand).steps[0].grid; while (evaluate(g).length || all(g, 'light').length > 1 || all(g, 'skipper').length || all(g, 'fish').length < 2);
  showGrid(g);
}
async function begin() {
  $('splash').hidden = true;
  $('game').inert = false;
  save.seen = true;
  keep();
  audio.play('day');
  $('spin').focus({ preventScroll: true });
  if (!save.round) return;
  busy = true;
  ui();
  await freeGames(true);
  busy = false;
  ui();
}
(async () => {
  paintSound();
  setWin(0);
  ui();
  try { await load(); } catch (e) {
    console.error(e);
    $('loadSay').textContent = 'The game could not load. Check your connection and reload the page.';
    return;
  }
  $('load').classList.add('gone');
  setTimeout(() => { $('load').hidden = true; }, 500);
  // The large Mags for big wins can come in late; until then the small one stands in.
  picture('img/skipper_big.webp').then(t => { plays.big = cutSheet(t, 6, 30, 480, 480); }).catch(() => {});
  $('splash').hidden = false;
  setInterval(() => { if (!busy && !document.hidden && !panel.open && $('splash').hidden) fidget(); }, 3200);
  $('go').onclick = () => { sfx.tap(); begin(); };
  $('go').focus({ preventScroll: true });
})();
