// Herring Rush loading, the title screen, and picking up an unfinished round.
const cutSheet = (texture, cols, n, w, h) => Array.from({ length: n }, (_, i) => new PIXI.Texture({ source: texture.source, frame: new PIXI.Rectangle(i % cols * w, Math.floor(i / cols) * h, w, h) }));

// The first screen waits only for what it shows. The rest arrives behind the title.
const HAVE = { frame: 'frame.webp', gull: 'gull.webp', net: 'net.webp', wave: 'wave.webp', symbols: 'symbols.webp', mags: 'mags_play.webp', under: 'under.jpg', tiles: 'tiles.webp', ribbon: 'ribbon.webp', panel: 'panel.webp' };
const LATER = { keg: 'keg.webp', stick: 'stick.webp', giants: 'giant.webp', booms: 'boom.jpg', pile: 'pile.webp' };
// On the three Christmas days Mags wears a Santa hat.
if (isGiftDay()) { HAVE.mags = 'mags_santa.webp'; HAVE.santa = 'skipper_santa.webp'; document.querySelector('#splash .hero').src = 'img/mags_title_santa.webp'; }
let restReady;
async function load() {
  harbour = save.jobs.place;
  if (harbour !== 'day') for (const [k, v] of [['--tall', '_p'], ['--wide', '_l']]) $('splash').style.setProperty(k, `url(img/${harbour}${v}.jpg)`);
  const wide = innerWidth > innerHeight ? 1 : 0;
  let ready = 0, view;
  const step = () => { ready++; for (const id of ['loaded', 'loading']) $(id).style.transform = `scaleX(${ready / jobs.length})`; };
  const jobs = [...Object.entries(HAVE).map(([k, f]) => async () => { tex[k] = await picture('img/' + f); }),
    async () => { view = await picture(`img/${harbour + SIDES[wide]}.jpg`); },
    async () => { await Promise.race([Promise.all(['900 40px "Passion One"', '700 40px "Passion One"', '600 20px "Barlow Condensed"'].map(f => document.fonts.load(f))), later(5000)]); },
    openStage];
  // the title comes up first, and fills its bar while the rest loads
  await Promise.all([picture(`img/${harbour + SIDES[wide]}.jpg`, true), ...[...$('splash').querySelectorAll('.hero, .logo')].map(i => i.decode())]).catch(console.error);
  showTitle();
  audio.load('kit');
  await Promise.all(jobs.map(j => j().then(step)));
  paintShapes();
  tex.sym = Object.fromEntries(Object.entries(SHEET).map(([k, [x, y]]) => [k, new PIXI.Texture({ source: tex.symbols.source, frame: new PIXI.Rectangle(x * TILE, y * TILE, TILE, TILE) })]));
  if (tex.santa) tex.sym.skipper = tex.santa;
  tex.plate = cutSheet(tex.tiles, 6, 6, TILE, TILE);
  plays.mags = cutSheet(tex.mags, 8, 48, 480, 526);
  buildStage();
  putPicture('day', wide, harbour, view);
  dressFrame();
  // a first grid to look at, with nothing on it that pays
  let g;
  do g = playSpin('base', rand).steps[0].grid; while (evaluate(g).length || all(g, 'light').length > 1 || all(g, 'skipper').length || all(g, 'fish').length < 2);
  showGrid(g);
  restReady = loadRest(wide);
}
// A picture that fails here is only missed: its moment plays without it.
async function loadRest(wide) {
  const get = (src, use) => picture('img/' + src).then(warm).then(use).catch(console.error), home = harbour;
  audio.load(tuneOf(harbour)); audio.load('air');
  SAMPLES.forEach(audio.load);
  await Promise.all([get('sea' + SIDES[wide] + '.jpg', t => putPicture('sea', wide, 'sea', t)), ...Object.entries(LATER).map(([k, f]) => get(f, t => { tex[k] = t; })),
    ...Object.keys(PLAYS).map(k => get(k + (k === 'skipper' && isGiftDay() ? '_play_santa.webp' : '_play.webp'), t => { plays[k] = cutSheet(t, PLAYS[k].cols, PLAYS[k].n, 200, 200); }))]);
  if (tex.giants) tex.giant = cutSheet(tex.giants, 2, 2, TILE * 2, TILE * 2);
  if (tex.booms) tex.boom = cutSheet(tex.booms, 4, 6, 256, 256);
  audio.load('sea');
  dressFrame('sea');
  // the same views for when the phone is turned, and the large Mags for big wins
  get(home + SIDES[1 - wide] + '.jpg', t => home === harbour && putPicture('day', 1 - wide, home, t));
  get('sea' + SIDES[1 - wide] + '.jpg', t => putPicture('sea', 1 - wide, 'sea', t));
  get(isGiftDay() ? 'skipper_big_santa.webp' : 'skipper_big.webp', t => { plays.big = cutSheet(t, 6, 30, 480, 480); });
  ['boost_extra', 'boost_only', 'boost_free', 'boost_super', 'bottle', 'barrel'].forEach(n => { new Image().src = `img/${n}.webp`; }); // for the pop-ups
}
// The title screen shows the features three at a time.
const MORE_FEATURES = [[['img/bottle.webp', 'Bottles', 'One of five upgrades for your free games'], ['img/keg.webp', 'Powder keg', 'Every stick blows symbols into fish'], ['img/bolt.webp', 'Lightning', 'In a storm it turns symbols into fish']],
  [['img/pic/giant.webp', 'Giant tuna', 'Two squares wide, worth up to 100× your bet'], ['img/pic/shell.webp', 'Mystery shells', 'They all open to the same symbol'], ['img/trawler.webp', 'Harbour pots', 'Match three boats to win one']],
  [['img/find/pearl.webp', 'Treasures', 'Find all twelve to fill three paying sets'], ['img/wheel.webp', 'Daily wheel', 'Free coins every day, up to ten times over'], ['img/rank3.webp', 'Jobs', 'Rise in rank and open new places to fish']]];
if (isGiftDay()) MORE_FEATURES.unshift([['img/gift.webp', 'Presents', 'Mags brings one a day until 26 December'], ['img/winter_s.webp', 'Winter harbour', 'Open to everyone until 6 January'], ['img/find/pearl.webp', 'Treasures', 'Find all twelve to fill three paying sets']]);
function turnFeatures() {
  const ul = $('splash').querySelector('ul'), sets = [ul.innerHTML, ...MORE_FEATURES.map(set => set.map(([pic, name, text]) => `<li><img src="${pic}" alt=""><b>${name}</b><span>${text}</span></li>`).join(''))];
  let i = 0;
  const t = setInterval(() => {
    if ($('splash').hidden) return clearInterval(t);
    ul.classList.add('away');
    setTimeout(() => { ul.innerHTML = sets[++i % sets.length]; ul.classList.remove('away'); }, 380);
  }, 4500);
}
function showTitle() {
  $('load').classList.add('gone');
  setTimeout(() => { $('load').hidden = true; }, 500);
  $('splash').hidden = false;
  turnFeatures();
}
async function begin() {
  $('splash').hidden = true;
  $('game').inert = false;
  save.seen = true;
  keep();
  audio.play(tuneOf(harbour));
  audio.air(harbour);
  if (!save.round) speak('welcome', .5);
  $('spin').focus({ preventScroll: true });
  if (!save.round) {
    await later(800);
    await turnWheel();
    if (isChristmas() && !save.wintered && harbour !== 'winter') setTimeout(() => toast('The winter harbour is open. Find it in Jobs'), 900);
    return;
  }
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
    $('splash').querySelector('small').textContent = $('loadSay').textContent = 'The game could not load. Check your connection and reload the page.';
    return;
  }
  $('splash').classList.remove('loading');
  setInterval(() => { if (!busy && !document.hidden && !panel.open && $('splash').hidden) fidget(); }, 3200);
  $('go').onclick = () => { sfx.tap(); begin(); };
  $('go').focus({ preventScroll: true });
})();
