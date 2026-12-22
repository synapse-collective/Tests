// Otter Haul: the screen and the flow of a spin. The rules are in math.js,
// the sounds in sound.js, the pearl dive in dive.js and the catch log in log.js.
const $ = id => document.getElementById(id);
const el = (tag, cls = '', html = '') => { const n = document.createElement(tag); n.className = cls; n.innerHTML = html; return n; };
const fmt = n => Math.round(n).toLocaleString();
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const sym = (s, label) => `<svg viewBox="0 0 64 64" ${label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"'}><use href="#sym-${s}"/></svg>`;
const restart = (node, cls) => { node.classList.remove(cls); void node.offsetWidth; node.classList.add(cls); };

const read = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } };
const write = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage is optional */ } };

let bal = read('otterHaul', 5000) || 5000;
let bi = 1, turbo = false;
let busy = false, hurry = false, bonus = null, party = null;
let auto = 0, autoTimer = 0, armed = 0;
let running = [];          // reel animations in flight
const flights = new Set(); // catch bubbles in flight
const waits = new Set();

/* ---------- art ---------- */
$('art').innerHTML = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>${GRADIENTS}</defs>` +
  Object.entries(SYMBOL_ART).map(([k, v]) => `<symbol id="sym-${k}" viewBox="0 0 64 64" overflow="visible">${SHADOW}${v}</symbol>`).join('') + '</svg>';
$('scene').innerHTML = SCENE;
$('brand').innerHTML = logo('a');
$('introLogo').innerHTML = logo('b');
$('mascot').innerHTML = MASCOT;
$('introOtter').innerHTML = MASCOT;
$('mute').innerHTML = ICONS.sound;
$('book').innerHTML = ICONS.log;
$('seabed').innerHTML = SEABED;
$('fast').innerHTML = ICONS.turbo;
$('help').innerHTML = ICONS.info;
[...$('floats').children].forEach(li => { li.innerHTML = sym('otter'); });
for (let i = 0; i < 16; i++) {
  const b = el('i'), size = 6 + Math.random() * 15;
  b.style.cssText = `left:${Math.random() * 100}%;width:${size}px;height:${size}px;animation-duration:${7 + Math.random() * 8}s;animation-delay:-${Math.random() * 12}s`;
  $('bubbles').append(b);
}

/* ---------- timing ---------- */
function wait(ms) {
  if (hurry) ms = Math.min(ms, 60);
  return new Promise(resolve => {
    const done = () => { waits.delete(done); clearTimeout(timer); resolve(); };
    const timer = setTimeout(done, turbo ? ms / 3 : ms);
    waits.add(done);
  });
}
function skip() {
  hurry = true;
  [...waits].forEach(done => done());
  flights.forEach(a => a.finish());
}

/* ---------- reels ---------- */
const reels = Array.from({ length: COLS }, () => {
  const reel = el('div', 'reel'), strip = el('div', 'strip');
  reel.append(strip);
  $('reels').append(reel);
  return strip;
});
let grid = spinGrid(Math.random);
// fish are drawn as the species their value stands for
const cell = x => el('div', x.v && speciesOf(x.v) === 'legend' ? 'cell legend' : 'cell', (x.s === 'fish' ? sym(speciesOf(x.v), NAMES[speciesOf(x.v)]) : sym(x.s, NAMES[x.s])) + (x.v ? `<b>${fmt(x.v * BETS[bi])}</b>` : ''));
const show = () => reels.forEach((s, c) => s.replaceChildren(...grid[c].map(cell)));
const cellAt = key => { const [c, r] = key.split(',').map(Number); return reels[c].children[r]; };
const allCells = () => reels.flatMap((s, c) => [...s.children].map((node, r) => ({ node, key: c + ',' + r })));
const mark = (keys, cls = 'win') => keys.forEach(k => cellAt(k).classList.add(cls));
const unmark = () => allCells().forEach(({ node }) => { node.classList.remove('win', 'dim', 'collect'); node.querySelector('.tally')?.remove(); });

async function animate(next) {
  clearWins();
  // once two lanterns or two chests are showing, each later reel holds back and flashes
  const seen = { lantern: 0, chest: 0 }, lit = { lantern: 0, chest: 0 };
  let delay = 0;
  const slow = next.map(col => {
    const tense = SCATTERS.some(s => seen[s] >= 2);
    SCATTERS.forEach(s => { seen[s] += col.some(x => x.s === s); });
    return tense;
  });
  const pool = bonus ? SYMBOLS.filter(x => !SCATTERS.includes(x[0])) : SYMBOLS;
  await Promise.all(reels.map(async (strip, c) => {
    if (slow[c]) delay += 900;
    const hold = delay, reel = strip.parentNode;
    reel.classList.add('rolling');
    const filler = Array.from({ length: 10 + c * 4 + Math.round(hold / 70) }, () => ({ s: pick(pool, Math.random)[0] }));
    const landing = next[c].map(cell);
    strip.replaceChildren(...landing, ...filler.map(cell), ...grid[c].map(cell));
    if (!calm.matches) {
      const distance = (filler.length + ROWS) * strip.firstChild.getBoundingClientRect().height;
      const duration = (650 + c * 200 + hold) / (turbo ? 3 : 1);
      const a = strip.animate([{ transform: `translateY(${-distance}px)` }, { transform: 'translateY(7px)', offset: .93 }, { transform: 'translateY(0)' }],
        { duration, easing: 'cubic-bezier(.25,.6,.35,1)' });
      running.push(a);
      ui();
      const flash = slow[c] && setTimeout(() => { if (a.playState === 'running') { reel.classList.add('tense'); sfx.tense(); } }, Math.max(0, duration - 900 / (turbo ? 3 : 1)));
      await a.finished;
      clearTimeout(flash);
      reel.classList.remove('tense');
    }
    strip.replaceChildren(...landing);
    reel.classList.remove('rolling');
    sfx.stop(c);
    next[c].forEach((x, r) => {
      if (SCATTERS.includes(x.s) || x.s === 'otter' || x.s === 'fish') landing[r].classList.add('land');
      if (SCATTERS.includes(x.s)) sfx[x.s](lit[x.s]++);
      if (x.v && speciesOf(x.v) === 'legend') { sfx.legend(); shake(); }
    });
  }));
  grid = next;
  running = [];
  ui();
}

/* ---------- win lines ---------- */
const LINE_COLOURS = ['#ff6257', '#ffd21f', '#4fce3f', '#a773ff', '#ff6fae', '#ff9d2e', '#14b8a6', '#2f8fff', '#e3263a', '#8bc34a'];
let shownWins = [], lineTimer = 0;
function centre(key) {
  const board = $('board').getBoundingClientRect(), box = cellAt(key).getBoundingClientRect();
  return [box.left + box.width / 2 - board.left, box.top + box.height / 2 - board.top];
}
function drawLines(wins) {
  const board = $('board').getBoundingClientRect();
  $('lines').setAttribute('viewBox', `0 0 ${board.width} ${board.height}`);
  $('lines').innerHTML = wins.map(w => {
    const points = w.cells.map(k => centre(k).map(Math.round).join()).join(' ');
    return `<polyline points="${points}" stroke="#0b2a3c" stroke-width="9"/><polyline points="${points}" stroke="${LINE_COLOURS[w.line]}" stroke-width="5"/>`;
  }).join('');
  $('fx').querySelectorAll('.tag').forEach(t => t.remove());
  if (wins.length !== 1) return;
  const [w] = wins, [x, y] = centre(w.cells[w.cells.length - 1]), tag = el('span', 'tag', `+${fmt(w.amount * BETS[bi])}`);
  tag.style.cssText = `left:${x}px;top:${y}px;background:${LINE_COLOURS[w.line]}`;
  $('fx').append(tag);
}
function showWins(wins) {
  shownWins = wins;
  mark(wins.flatMap(w => w.cells));
  drawLines(wins);
}
// while the player looks on, walk through the winning lines one at a time
function cycleWins() {
  if (shownWins.length < 2) return drawLines(shownWins);
  let i = 0;
  lineTimer = setInterval(() => {
    const w = shownWins[i++ % shownWins.length];
    unmark();
    mark(w.cells);
    drawLines([w]);
  }, 1200);
}
function clearWins() {
  clearInterval(lineTimer);
  shownWins = [];
  $('lines').innerHTML = '';
  $('fx').replaceChildren();
  unmark();
}

/* ---------- effects ---------- */
const say = text => { $('info').textContent = text; };
function setWin(value, bump) {
  $('win').textContent = fmt(value);
  if (bump) restart($('winBox'), 'bump');
}
function mood(name) { if (!calm.matches) restart($('mascot'), name); }
$('mascot').addEventListener('animationend', e => { if (e.animationName === 'cheer' || e.animationName === 'cast') $('mascot').classList.remove(e.animationName); });
function shower(n) {
  if (calm.matches) return;
  for (let i = 0; i < n; i++) {
    const c = el('i');
    c.style.cssText = `left:${Math.random() * 100}%;animation-duration:${1.2 + Math.random() * 1.4}s;animation-delay:${Math.random() * .8}s`;
    c.onanimationend = () => c.remove();
    $('coins').append(c);
  }
}
const shake = () => restart($('cab'), 'shake');

async function banner(title, sub, ms = 1100, art = '') {
  const b = $('banner');
  b.classList.toggle('royal', !!art);
  b.innerHTML = `<div>${art}<b>${title}</b><span>${sub}</span></div>`;
  b.classList.add('on');
  await wait(ms);
  b.classList.remove('on');
}

// Full-screen moment. A first tap finishes the count, a second closes it.
function celebrate({ title, amount, big = '', art = '', list = [], hold = 2400 }) {
  return new Promise(resolve => {
    const box = $('celebrate'), num = box.querySelector('.big');
    box.hidden = false;
    $('cTitle').textContent = title;
    box.querySelector('.art').innerHTML = art && sym(art);
    box.querySelector('ul').replaceChildren(...list.map((text, i) => {
      const li = el('li');
      li.textContent = text;
      li.style.animationDelay = `${.25 + i * .18}s`;
      return li;
    }));
    let counting = amount !== undefined, rush = false, timer = 0;
    const close = () => { clearTimeout(timer); box.hidden = true; party = null; box.onclick = null; resolve(); };
    const settle = () => { counting = false; timer = setTimeout(close, turbo ? hold / 2 : hold); };
    party = () => { if (counting) rush = true; else close(); };
    box.onclick = () => party?.();
    box.focus({ preventScroll: true });
    if (!counting) { num.textContent = big; settle(); return; }
    const ms = calm.matches ? 0 : Math.min(3600, 900 + amount / BETS[bi] * 18) / (turbo ? 2.5 : 1);
    const t0 = performance.now();
    let ticked = 0;
    const frame = now => {
      const k = rush || !ms ? 1 : Math.min(1, (now - t0) / ms);
      num.textContent = fmt(amount * (1 - (1 - k) ** 3));
      if (now - ticked > 80) { sfx.tick(); ticked = now; }
      if (k < 1) requestAnimationFrame(frame); else settle();
    };
    requestAnimationFrame(frame);
  });
}
const tier = x => x >= 100 ? 'Monster haul' : x >= 30 ? 'Big haul' : 'Nice catch';

/* ---------- free spins ---------- */
function setTide(level) {
  document.body.classList.toggle('night', level !== null);
  audio.tide(level);
  if (level === null) delete document.body.dataset.tide;
  else document.body.dataset.tide = level;
}
function setHud(state) {
  $('hud').hidden = !state;
  $('info').hidden = !!state;
  if (!state) return;
  $('left').textContent = state.left;
  const full = state.level >= MULT.length - 1 ? OTTERS_PER_LEVEL : state.otters - state.level * OTTERS_PER_LEVEL;
  [...$('floats').children].forEach((li, i) => li.classList.toggle('full', i < full));
  [...$('mults').children].forEach((li, i) => { li.className = i < state.level ? 'done' : i === state.level ? 'now' : ''; });
}
async function fillFloats(before, caught) {
  const floats = [...$('floats').children];
  for (let i = 1; i <= caught; i++) {
    const slot = floats[before.otters + i - 1 - before.level * OTTERS_PER_LEVEL];
    if (!slot || slot.classList.contains('full')) continue;
    slot.classList.add('full');
    sfx.gulp();
    await wait(160);
  }
}

// a value in a bubble, floating from a fish to the otter
function fly(from, to, text) {
  const [x0, y0] = centre(from), [x1, y1] = centre(to), bubble = el('span', 'fly');
  bubble.textContent = text;
  $('fx').append(bubble);
  const at = (x, y, s) => `translate(${x}px, ${y}px) translate(-50%, -50%) scale(${s})`;
  const a = bubble.animate([{ transform: at(x0, y0, .7) }, { transform: at((x0 + x1) / 2, (y0 + y1) / 2 - 34, 1.15), offset: .5 }, { transform: at(x1, y1, .7) }],
    { duration: calm.matches || hurry ? 0 : 460 / (turbo ? 2.2 : 1), easing: 'ease-in', fill: 'forwards' });
  flights.add(a);
  return a.finished.then(() => { flights.delete(a); bubble.remove(); });
}

// each otter in turn pulls in every fish on screen
async function playCatch(result, start, most) {
  const bet = BETS[bi], keys = new Set([...result.otters, ...result.fish].map(x => x.key));
  allCells().forEach(({ node, key }) => node.classList.toggle('dim', !keys.has(key)));
  const king = result.fish.find(f => speciesOf(f.v) === 'legend');
  if (king) {
    mark([king.key], 'reeled');
    sfx.king();
    shake();
    shower(60);
    await banner(`${king.v}× catch!`, 'You hooked the Lagoon King', 2000, sym('legend'));
  }
  const gap = Math.max(50, Math.min(140, 800 / result.fish.length));
  let total = 0, pops = 0;
  for (const catcher of result.otters) {
    const home = cellAt(catcher.key), tally = el('b', 'tally');
    tally.hidden = true;
    home.classList.add('collect');
    home.append(tally);
    let mine = 0;
    await wait(220);
    await Promise.all(result.fish.map(async (f, i) => {
      await wait(i * gap);
      const value = f.v * result.mult * bet;
      restart(cellAt(f.key), 'land');
      await fly(f.key, catcher.key, fmt(value));
      mine += value;
      total += value;
      tally.hidden = false;
      tally.textContent = fmt(mine);
      restart(home, 'gulp');
      setWin(Math.min(start + total, most), true);
      if (f.v >= 2 && !turbo) sfx.trophy(); else sfx.pop(pops++);
    }));
    home.classList.remove('collect');
    await wait(200);
  }
  allCells().forEach(({ node }) => node.classList.remove('dim'));
}

async function rescue(t) {
  sfx.splash();
  shake();
  await banner(t.type === 'splash' ? 'Splash!' : 'Cast!', t.type === 'splash' ? 'Fish jump in' : 'An otter swims up', 950);
  grid = t.grid;
  show();
  mark(t.keys, 'drop');
  await wait(600);
}

// The pelican flies over the reels and lets go of its otters.
async function pelican(t) {
  say('A pelican drops in some otters!');
  sfx.pelican();
  if (!calm.matches && !hurry) {
    const bird = el('div', 'pelican', PELICAN), w = $('board').clientWidth;
    $('fx').append(bird);
    const a = bird.animate([{ transform: `translate(${-w * .5}px, 0)` }, { transform: `translate(${w * .3}px, ${w * .05}px)`, offset: .5 }, { transform: `translate(${w * 1.15}px, ${-w * .06}px)` }],
      { duration: 1700 / (turbo ? 2.5 : 1), easing: 'linear' });
    flights.add(a);
    a.finished.then(() => { flights.delete(a); bird.remove(); });
    await wait(700);
  }
  for (const key of t.keys) {
    const [c, r] = key.split(',').map(Number);
    grid[c][r] = t.grid[c][r];
    cellAt(key).replaceWith(cell(grid[c][r]));
    mark([key], 'drop');
    sfx.plop();
    await wait(230);
  }
  grid = t.grid;
  mood('cheer');
  await wait(450);
}

// A hook comes down on one reel and pulls up the third lantern.
async function hook(t) {
  const [key] = t.keys, [c, r] = key.split(',').map(Number);
  say('Something on the line…');
  mood('cast');
  sfx.reel();
  if (!calm.matches && !hurry) {
    const line = el('div', 'hook', HOOK), box = cellAt(key), [x, y] = centre(key), up = `translateY(${-y - box.clientHeight}px)`;
    line.style.cssText = `left:${x}px;top:${y - box.clientHeight * .5}px`;
    $('fx').append(line);
    const a = line.animate([{ transform: up }, { transform: 'none', offset: .45 }, { transform: 'none', offset: .6 }, { transform: up }],
      { duration: 1800 / (turbo ? 2.5 : 1), easing: 'ease-in-out' });
    flights.add(a);
    a.finished.then(() => { flights.delete(a); line.remove(); });
    await wait(1000);
  }
  grid = t.grid;
  cellAt(key).replaceWith(cell(grid[c][r]));
  mark([key], 'haul');
  sfx.lantern(2);
  sfx.plop();
  await wait(850);
}

async function playBonus(spins, base) {
  const bet = BETS[bi], boost = rollBoosts(Math.random);
  bonus = newBonus(spins, boost);
  clearWins();
  setTide(0);
  const fresh = [];
  sfx.tide();
  await celebrate({ title: 'Free spins', big: String(bonus.left), art: 'lantern', list: BOOSTS.filter(x => boost[x[0]]).map(x => x[1]), hold: 2600 });
  setHud(bonus);
  while (bonus.left > 0) {
    hurry = false;
    await animate(spinGrid(Math.random, boost, true));
    const t = twist(grid, Math.random);
    if (t.type) await rescue(t);
    const before = { otters: bonus.otters, level: bonus.level }, start = base + Math.round(bonus.won * bet);
    const result = bonusStep(bonus, grid);
    const gained = (bonus.level - before.level) * RETRIGGER;
    $('left').textContent = Math.max(0, bonus.left - gained); // the new spins appear with the tide
    log.otters += result.otters.length;
    if (result.catchWin) {
      fresh.push(...logCatch(result.fish));
      await playCatch(result, start, base + CAP * bet);
      shower(Math.min(50, 6 + Math.round(result.catchWin * 4)));
      mood('cheer');
    }
    if (result.line.wins.length) { showWins(result.line.wins); sfx.line(result.line.total >= 10); }
    const now = base + Math.round(bonus.won * bet);
    setWin(now, now !== start);
    await fillFloats(before, result.otters.length);
    if (result.upgraded) {
      await wait(350);
      setTide(bonus.level);
      setHud(bonus);
      sfx.tide();
      shake();
      shower(18);
      await banner(`Catch ×${MULT[bonus.level]}`, `The tide rises: +${gained} spins`, 1700);
    }
    setHud(bonus);
    await wait(result.win ? 800 : 300);
    clearWins();
  }
  const haul = { won: Math.round(bonus.won * bet), otters: bonus.otters - (boost.head ? 1 : 0), fresh };
  bonus = null;
  setHud(null);
  return haul;
}

/* ---------- a spin ---------- */
async function spin(bought = false) {
  if (party) return party();
  if (busy) return running.length ? running.forEach(a => a.finish()) : skip();
  clearTimeout(autoTimer);
  if (bal < BETS[0]) {
    bal = 5000;
    write('otterHaul', bal);
    say('Refilled with 5,000 play coins.');
    return ui();
  }
  if (!bought && bal < BETS[bi]) {
    while (BETS[bi] > bal) bi--;
    auto = 0;
    say(`Bet lowered to ${fmt(BETS[bi])} to fit your coins.`);
    show();
    return ui();
  }
  const bet = BETS[bi], cost = bought ? bet * BUY : bet;
  if (bal < cost) return;
  busy = true;
  hurry = false;
  bal -= cost;
  setWin(0);
  say('Casting…');
  ui();
  mood('cast');
  sfx.cast();
  const first = spinGrid(Math.random);
  if (bought) {
    first.forEach(col => col.forEach(x => { if (SCATTERS.includes(x.s)) x.s = 'reed'; }));
    [0, 2, 4].forEach(c => { first[c][1] = { s: 'lantern', v: 0 }; });
  }
  await animate(first);
  const t = bought ? { type: null } : surprise(grid, Math.random);
  if (t.type === 'pelican') await pelican(t);
  if (t.type === 'hook') await hook(t);

  const result = evaluate(grid), lanterns = all(grid, 'lantern'), chests = all(grid, 'chest'), spins = freeSpinsFor(lanterns.length);
  const scoop = catchFish(grid), total = result.total + scoop.catchWin;
  let won = Math.round(total * bet);
  if (scoop.catchWin) {
    say('Your otter is fishing!');
    mood('cheer');
    const fresh = logCatch(scoop.fish);
    await playCatch(scoop, 0, scoop.catchWin * bet);
    say(fresh.length ? `New in your log: ${NAMES[fresh.at(-1)]}` : `Your otter caught ${fmt(scoop.catchWin * bet)}`);
  }
  if (won) {
    if (result.total) {
      showWins(result.wins);
      sfx.line(result.total >= 10);
      say(`You landed ${fmt(won)}`);
      setWin(won, true);
    }
    if (total >= 1) mood('cheer');
    if (total >= 3) shower(Math.min(60, Math.round(total * 5)));
  } else say('Nothing biting.');

  if (chests.length >= 3) {
    auto = 0;
    ui();
    mark(chests.map(x => x.key));
    say('Three chests! Time to dive.');
    sfx.trigger();
    mood('cheer');
    await wait(1300);
    const prize = Math.round(await playDive() * bet);
    clearWins();
    won += prize;
    setWin(won, true);
    say(`The dive paid ${fmt(prize)}`);
  }
  if (spins) {
    auto = 0;
    ui();
    mark(lanterns.map(x => x.key));
    sfx.trigger();
    mood('cheer');
    await wait(1300);
    const haul = await playBonus(spins, won);
    won += haul.won;
    setWin(won);
    shower(90);
    sfx.fanfare();
    await celebrate({ title: 'Free spins haul', amount: won, list: [`${haul.otters} ${haul.otters === 1 ? 'otter' : 'otters'} went fishing`,
      ...haul.fresh.map(id => `New in your log: ${NAMES[id]}`)], hold: 3500 });
    setTide(null);
    say(`Free spins paid ${fmt(haul.won)}`);
    record('bestHaul', haul.won);
  } else if (total >= 10) {
    await wait(500);
    shower(70);
    sfx.fanfare();
    await celebrate({ title: tier(total), amount: Math.round(total * bet) });
  }

  bal += won;
  write('otterHaul', bal);
  log.spins++;
  record('bestWin', won);
  saveLog();
  busy = false;
  ui();
  cycleWins();
  if (auto) {
    auto--;
    if (auto && bal >= BETS[bi]) autoTimer = setTimeout(() => spin(), turbo ? 300 : 700);
    else auto = 0;
    ui();
  }
}

/* ---------- controls ---------- */
function ui() {
  const bet = BETS[bi], mode = running.length ? 'stop' : busy ? 'skip' : 'spin', confirming = Date.now() < armed;
  $('bal').textContent = fmt(bal);
  $('bet').textContent = fmt(bet);
  $('spin').dataset.mode = mode;
  $('spin').textContent = mode === 'stop' ? 'Stop' : mode === 'skip' ? 'Skip' : bal < BETS[0] ? 'Refill' : 'Spin';
  $('less').disabled = busy || bi === 0;
  $('more').disabled = busy || bi === BETS.length - 1;
  $('buy').disabled = busy || bal < bet * BUY;
  $('buy').classList.toggle('armed', confirming);
  $('buy').textContent = confirming ? 'Tap again to buy' : `Buy free spins ${fmt(bet * BUY)}`;
  $('auto').textContent = auto ? `Stop auto (${auto})` : 'Auto ×10';
}
function paintToggles() {
  $('mute').dataset.mode = soundMode;
  $('mute').setAttribute('aria-label', { all: 'Sound: music and effects', sfx: 'Sound: effects only', off: 'Sound: off' }[soundMode]);
  $('fast').setAttribute('aria-pressed', turbo);
}
const savePrefs = () => write('otterHaulPrefs', { bi, turbo, soundMode });
function changeBet(step) {
  bi = Math.max(0, Math.min(BETS.length - 1, bi + step));
  clearWins();
  show();
  ui();
  savePrefs();
}
function fillRules() {
  const bet = BETS[bi];
  $('rulesBet').textContent = fmt(bet);
  $('pays').innerHTML = Object.entries(PAY).reverse().map(([s, pays]) =>
    `<li>${sym(s)}<p><b>${NAMES[s]}</b><br>${pays.map((p, i) => `<em>×${i + 3}</em>${fmt(p * bet / LINES)}`).join('<br>')}</p></li>`).join('');
  $('specials').innerHTML = [
    ['otter', `<b>Otter</b> is wild, and on every spin each otter also catches every fish on screen. In free spins every ${OTTERS_PER_LEVEL}th otter raises the tide: ${RETRIGGER} more spins, and the catch goes ×2, then ×3, then ×5.`],
    ['lantern', `<b>Lantern</b>: 3, 4 or 5 start ${[3, 4, 5].map(freeSpinsFor).join(', ').replace(/, (\d+)$/, ' or $1')} free spins, sometimes with a boost. You can also buy free spins for ${BUY}× your bet.`],
    ['chest', `<b>Chest</b>: 3 or more start a treasure dive. Pick from ${CHESTS.length} chests: ${CHESTS.filter(x => x[0] === 'coins').length} hold coins worth ${CHESTS[0][1]}× to ${Math.max(...CHESTS.map(x => x[1]))}× your bet, one holds a pearl that doubles your haul, and ${CHESTS.filter(x => x[0] === 'crab').length} hold crabs. The second crab ends the dive. Every dive pays at least ${MIN_DIVE}× your bet.`],
    ['legend', '<b>Fish</b> carry a value, up to 50× your bet for the Lagoon King. It is paid whenever an otter lands with them. In free spins a Splash or a Cast can rescue a spin.'],
    ['lure', '<b>Surprises</b>: now and then a pelican drops otters on the reels, or a hook pulls up a third lantern.']
  ].map(([s, text]) => `<li>${sym(s)}<p>${text}</p></li>`).join('');
  $('paths').innerHTML = PATHS.map((path, i) => `<li><svg viewBox="0 0 50 30" role="img" aria-label="Line ${i + 1}">` +
    Array.from({ length: COLS * ROWS }, (_, k) => {
      const c = k % COLS, r = Math.floor(k / COLS);
      return `<rect x="${c * 10 + 1}" y="${r * 10 + 1}" width="8" height="8" rx="2" fill="${path[c] === r ? LINE_COLOURS[i] : '#ffffff26'}"/>`;
    }).join('') + '</svg></li>').join('');
}

$('spin').onclick = () => spin();
$('cab').onclick = () => { if (busy) spin(); };
$('less').onclick = () => changeBet(-1);
$('more').onclick = () => changeBet(1);
$('auto').onclick = () => {
  clearTimeout(autoTimer);
  auto = auto ? 0 : 10;
  ui();
  if (auto && !busy) spin();
};
$('buy').onclick = () => {
  if (busy) return;
  if (Date.now() >= armed) {
    armed = Date.now() + 3000;
    setTimeout(ui, 3050);
    return ui();
  }
  armed = 0;
  auto = 0;
  spin(true);
};
$('mute').onclick = () => {
  soundMode = { all: 'sfx', sfx: 'off', off: 'all' }[soundMode];
  audio.levels();
  say({ all: 'Music and effects on.', sfx: 'Effects only.', off: 'Sound off.' }[soundMode]);
  paintToggles();
  savePrefs();
};
// iPhones do not count pointerdown as a tap for sound, but do count these
for (const type of ['pointerdown', 'touchend', 'click']) addEventListener(type, audio.start, true);
addEventListener('keydown', audio.start);
$('fast').onclick = () => { turbo = !turbo; paintToggles(); savePrefs(); };
$('help').onclick = () => { fillRules(); $('rules').showModal(); };
$('go').onclick = () => {
  $('intro').hidden = true;
  $('game').inert = false;
  sfx.line(true);
  $('spin').focus({ preventScroll: true });
};
addEventListener('keydown', e => {
  const reading = $('rules').open || $('log').open;
  if (party && !reading) {
    if (['Space', 'Enter', 'Escape'].includes(e.code)) { e.preventDefault(); if (!e.repeat) party(); }
    return;
  }
  if (e.code !== 'Space' || reading || !$('intro').hidden || !$('dive').hidden || e.target.closest?.('button')) return;
  e.preventDefault();
  if (!e.repeat) spin();
});
// The mascot stands beside the cabinet when the screen is wide, sits on top of it
// when the screen is tall, and stays out of the way when there is no room.
function placeMascot() {
  const stage = $('stage'), cab = $('cab'), m = $('mascot');
  const side = (stage.clientWidth - cab.offsetWidth) / 2 - 20, free = stage.clientHeight - cab.offsetHeight;
  const ratio = 220 / 340;
  let width = Math.min(250, side, stage.clientHeight * .92 * ratio), left = side + 8 - width, bottom = 0;
  cab.style.marginTop = '';
  if (width < 90) {
    // on tall screens the cabinet sits a little low, leaving room for the mascot on top
    const drop = Math.max(0, free * .4);
    width = Math.min(150, ((free + drop) / 2 - 8) * ratio * 1.04);
    if (width >= 56) cab.style.marginTop = drop + 'px';
    left = cab.offsetLeft + cab.offsetWidth * .04;
    bottom = stage.clientHeight - cab.offsetTop + 6;
  }
  m.style.cssText = width < 56 ? 'display:none' : `width:${width}px;left:${left}px;bottom:${bottom}px`;
}
new ResizeObserver(() => {
  placeMascot();
  if (shownWins.length) drawLines(shownWins);
}).observe($('stage'));

// Keep the player's settings and place when a new version of the page loads.
function start(data = {}) {
  const prefs = { ...read('otterHaulPrefs', {}), ...data };
  bi = BETS[prefs.bi] ? prefs.bi : 1;
  turbo = !!prefs.turbo;
  // older saves only had sound on or off
  soundMode = ['all', 'sfx', 'off'].includes(prefs.soundMode) ? prefs.soundMode : prefs.sound === false ? 'off' : 'all';
  show();
  paintToggles();
  ui();
  $('intro').hidden = !!prefs.seen;
  $('game').inert = !prefs.seen;
}
window.claude?.hot?.snapshot?.(() => ({ bi, turbo, soundMode, seen: $('intro').hidden }));
if (window.claude?.hot?.ready) window.claude.hot.ready(start);
else start(window.claude?.hot?.data ?? {});
