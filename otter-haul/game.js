// Otter Haul: the reels and the flow of a spin. The rules are in math.js, the effects in fx.js,
// the dive in dive.js, the log in log.js, and the buttons and dialogs in panels.js.

/* ---------- what is kept on this device ---------- */
// bal: coins. round: a feature that is still being played. history: the last spins.
// Every result is saved before it is shown, so closing the page never loses a win.
const START_COINS = 5000, HISTORY = 25;
const save = { bal: read('otterHaul', START_COINS) || START_COINS, round: null, history: [], ...read('otterHaulSave', {}) };
const commit = () => write('otterHaulSave', save);
let bal = save.bal; // what the credit meter shows
let bi = 1, busy = false, bonus = null;
let auto = null, autoTimer = 0;
let running = [];   // reel animations in flight
let extra = false;  // the extra bet: a dearer spin with more lanterns and chests
const spinCost = (i = bi) => BETS[i] * (extra ? EXTRA_BET : 1);

/* ---------- reels ---------- */
const reels = Array.from({ length: COLS }, () => {
  const reel = el('div', 'reel'), strip = el('div', 'strip');
  reel.append(strip);
  $('reels').append(reel);
  return strip;
});
let grid = spinGrid(Math.random);
// fish are drawn as the species their value stands for
function cell(x) {
  if (x.deck) return deckCell(x);
  if (x.s === 'part') return el('div', 'cell');
  const id = x.s === 'fish' ? speciesOf(x.v) : x.open ? x.power : x.s;
  const node = el('div', 'cell', (x.big ? `<span class="actor">${pic(`big/${dressed(id)}`, NAMES[dressed(id)])}</span>` : actor(id, NAMES[dressed(id)])) + (x.v ? `<b>${short(x.v * BETS[bi])}</b>` : x.by ? `<b class="by">×${x.by}</b>` : ''));
  node.dataset.s = x.s;
  if (x.v) node.dataset.fish = id;
  if (x.big) node.dataset.big = x.big;
  if (x.open) node.dataset.power = x.power;
  return alive.add(node);
}
// The Captain in person fills a whole reel: his picture hangs from the middle cell.
function deckCell(x) {
  const node = el('div', 'cell', x.deck === 2 ? actor('captain', NAMES.otter) : '');
  node.dataset.s = 'otter';
  node.dataset.deck = x.deck;
  return x.deck === 2 ? alive.add(node) : node;
}
const show = () => reels.forEach((s, c) => {
  s.replaceChildren(...grid[c].map(cell));
  s.parentNode.classList.toggle('giant', grid[c].some(x => x.big));
});
const cellAt = key => { const [c, r] = key.split(',').map(Number); return reels[c].children[r]; };
const allCells = () => reels.flatMap((s, c) => [...s.children].map((node, r) => ({ node, key: c + ',' + r })));
const mark = (keys, cls = 'win') => keys.forEach(k => cellAt(k).classList.add(cls));
const unmark = () => { $('reels').classList.remove('lit'); allCells().forEach(({ node }) => { node.classList.remove('win', 'dim', 'collect', 'taken'); node.querySelector('.tally')?.remove(); }); };

async function animate(next) {
  clearWins();
  // once two lanterns or two chests are showing, each later reel holds back and glows
  const seen = { lantern: 0, chest: 0 }, lit = { lantern: 0, chest: 0 };
  let delay = 0;
  const slow = next.map(col => {
    const tense = SCATTERS.some(s => seen[s] >= 2);
    SCATTERS.forEach(s => { seen[s] += col.some(x => x.s === s); });
    return tense;
  });
  const pool = bonus ? SYMBOLS.filter(x => !SCATTERS.includes(x[0])) : SYMBOLS;
  const pace = turbo ? 3 : 1;
  // a giant fish dives away before its reels can turn
  const whale = document.querySelector('.cell[data-big]');
  if (whale && !calm.matches && !turbo) await whale.animate([{ transform: 'none' }, { transform: 'translateY(30%) scale(.3)', opacity: 0 }], { duration: 220, easing: 'ease-in', fill: 'forwards' }).finished;
  grid = grid.map(col => col.map(x => x.big || x.s === 'part' ? { s: pick(pool, Math.random)[0] } : x));
  show();
  await Promise.all(reels.map(async (strip, c) => {
    if (slow[c]) delay += 1300;
    const hold = delay, reel = strip.parentNode;
    reel.classList.add('rolling');
    const filler = Array.from({ length: 11 + c * 4 + Math.round(hold / 60) }, () => {
      const id = pick(pool, Math.random)[0];
      return el('div', 'cell', smear(id === 'fish' ? 'minnow' : id));
    });
    const landing = next[c].map(cell);
    if (!calm.matches) {
      strip.replaceChildren(...landing, ...filler, ...grid[c].map(cell));
      const height = strip.firstChild.getBoundingClientRect().height, distance = (filler.length + next[c].length) * height;
      const duration = (620 + c * 190 + hold) / pace;
      const a = strip.animate([
        { transform: `translateY(${-distance}px)`, easing: 'ease-out' },
        { transform: `translateY(${-distance - height * .12}px)`, offset: Math.min(.12, 80 / duration), easing: 'cubic-bezier(.32,.35,.45,.98)' },
        { transform: `translateY(${height * .1}px)`, offset: 1 - Math.min(.2, 130 / duration), easing: 'ease-in-out' },
        { transform: 'translateY(0)' }], { duration });
      running.push(a);
      ui();
      const flash = slow[c] && setTimeout(() => { if (a.playState === 'running') { reel.classList.add('tense'); $('reels').classList.add('waiting'); sfx.tense(); } }, Math.max(0, duration - 1300 / pace));
      await a.finished;
      clearTimeout(flash);
      reel.classList.remove('tense');
    }
    strip.replaceChildren(...landing);
    reel.classList.remove('rolling');
    if (c === COLS - 1) $('reels').classList.remove('waiting');
    sfx.stop(c);
    next[c].forEach((x, r) => {
      if (SCATTERS.includes(x.s) || ['otter', 'fish', 'shell'].includes(x.s)) { landing[r].classList.add('land'); alive.act(landing[r], 'land'); }
      if (SCATTERS.includes(x.s)) { sfx[x.s](lit[x.s]++); sparkle(landing[r], 18); }
      if (x.s === 'shell') { sfx.pearl(); sparkle(landing[r], 24); }
      if (x.v >= 50) { sfx.legend(); shake(); sparkle(landing[r], 30, '#e77bff'); }
    });
  }));
  grid = next;
  running = [];
  ui();
}

/* ---------- win lines ---------- */
const LINE_COLOURS = ['#ff4d4d', '#ffc531', '#48d95f', '#a878ff', '#ff6fb5', '#ff8c2e', '#20d3c2', '#3fa2ff', '#ff5f8f', '#b5e853'];
let shownWins = [], lineTimer = 0;
function centre(key) {
  const board = $('board').getBoundingClientRect(), box = cellAt(key).getBoundingClientRect();
  return [box.left + box.width / 2 - board.left, box.top + box.height / 2 - board.top];
}
function drawLines(wins) {
  const board = $('board').getBoundingClientRect();
  $('lines').setAttribute('viewBox', `0 0 ${board.width} ${board.height}`);
  $('lines').innerHTML = wins.map(w => {
    const points = w.cells.map(k => centre(k).map(Math.round).join()).join(' '), colour = LINE_COLOURS[w.line];
    return `<polyline points="${points}" stroke="${colour}" stroke-opacity=".35" stroke-width="13"/><polyline points="${points}" stroke="${colour}" stroke-width="5"/><polyline points="${points}" stroke="#fff" stroke-width="1.600"/>`;
  }).join('');
  $('fx').querySelectorAll('.tag').forEach(t => t.remove());
  if (wins.length !== 1) return;
  const [w] = wins, [x, y] = centre(w.cells[w.cells.length - 1]), tag = el('span', 'tag', fmt(w.amount * BETS[bi]));
  tag.style.cssText = `left:${x}px;top:${y}px`;
  $('fx').append(tag);
}
function showWins(wins) {
  shownWins = wins;
  $('reels').classList.add('lit');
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
    $('reels').classList.add('lit');
    mark(w.cells);
    drawLines([w]);
    say(`Line ${w.line + 1}: ${w.count} × ${NAMES[w.symbol]} pays ${fmt(w.amount * BETS[bi])}`);
  }, 1300);
}
function clearWins() {
  clearInterval(lineTimer);
  shownWins = [];
  $('lines').innerHTML = '';
  $('fx').replaceChildren();
  unmark();
}

/* ---------- otters reeling in fish ---------- */
// The otter casts a line to a fish and pulls it in, value and all.
function fly(from, to, fish, text) {
  const [x0, y0] = centre(from), [x1, y1] = centre(to), far = Math.hypot(x1 - x0, y1 - y0);
  const prize = el('div', 'fly', `${actor(speciesOf(fish.v))}<b></b>`), line = el('i', 'line');
  prize.lastChild.textContent = text;
  if (fish.big) prize.style.cssText = `width:${fish.big * 19}%;height:${fish.big * 31}%`;
  $('fx').append(line, prize);
  const at = (x, y, s, r = 0) => `translate(${x}px, ${y}px) translate(-50%, -50%) scale(${s}) rotate(${r}deg)`;
  const tilt = `translate(${x1}px, ${y1}px) rotate(${Math.atan2(y0 - y1, x0 - x1)}rad)`, reach = k => `${tilt} scaleX(${far * k})`;
  const back = [x0 - (x1 - x0) * .08, y0 - (y1 - y0) * .08];
  const time = { duration: calm.matches || hurry ? 0 : 620 / (turbo ? 2.2 : 1), fill: 'both' };
  const moves = [
    // the fish takes the hook, tugs back, then comes in
    prize.animate([{ transform: at(x0, y0, 1) }, { transform: at(x0, y0, 1.08, 4), offset: .25, easing: 'ease-out' }, { transform: at(...back, 1.18, -7), offset: .45, easing: 'ease-in' }, { transform: at(x1, y1, .45, 8) }], time),
    line.animate([{ transform: reach(0), easing: 'ease-out' }, { transform: reach(1), offset: .25, easing: 'ease-out' }, { transform: reach(1.08), offset: .45, easing: 'ease-in' }, { transform: reach(0) }], time)];
  moves.forEach(a => flights.add(a));
  alive.add(prize);
  alive.hook(prize, true);
  return Promise.all(moves.map(a => a.finished)).then(() => { moves.forEach(a => flights.delete(a)); prize.remove(); line.remove(); });
}

// each otter in turn pulls in every fish on screen
async function playCatch(result, start, most) {
  const bet = BETS[bi], keys = new Set([...result.otters, ...result.fish].map(x => x.key));
  allCells().forEach(({ node, key }) => node.classList.toggle('dim', !keys.has(key)));
  const king = result.fish.toSorted((a, b) => b.v - a.v).find(f => f.v >= 50);
  if (king) {
    mark([king.key], 'reeled');
    sfx.king();
    shake();
    particles.fountain(50);
    await banner(king.v >= TOP_FISH ? `${fmt(king.v)}×!` : `${king.v}× catch!`, `You hooked ${king.v >= TOP_FISH ? 'the Leviathan' : 'the Lagoon King'}`, king.v >= TOP_FISH ? 3600 : 2300, actor(speciesOf(king.v)));
  }
  const gap = Math.max(60, Math.min(160, 900 / result.fish.length));
  let total = 0, pops = 0;
  result.fish.forEach(f => alive.hook(cellAt(f.key), true));
  // the whole Captain on a reel reels each fish in once, for three times the value
  const catchers = result.otters.filter(o => (o.deck ?? 2) === 2);
  for (const catcher of catchers) {
    const home = cellAt(catcher.key), tally = el('b', 'tally');
    tally.hidden = true;
    home.classList.add('collect');
    home.append(tally);
    let mine = 0;
    await wait(240);
    await Promise.all(result.fish.map(async (f, i) => {
      await wait(i * gap);
      const value = f.v * result.mult * bet * (catcher.deck ? 3 : catcher.by || 1);
      cellAt(f.key).classList.add('taken');
      await fly(f.key, catcher.key, f, short(value));
      if (catcher !== catchers.at(-1)) cellAt(f.key).classList.remove('taken');
      mine += value;
      total += value;
      tally.hidden = false;
      tally.textContent = short(mine);
      restart(home, 'gulp');
      alive.act(home, 'gulp');
      mood('gulp');
      if (!hurry) sparkle(home, 8);
      setWin(Math.min(start + total, most));
      restart($('winBox'), 'bump');
      if (f.v >= 2 && !turbo) sfx.trophy(); else sfx.pop(pops++);
    }));
    home.classList.remove('collect');
    await wait(220);
  }
  allCells().forEach(({ node }) => node.classList.remove('dim', 'taken'));
}

/* ---------- helping hands ---------- */
async function rescue(t) {
  sfx.splash();
  shake();
  await banner(t.type === 'splash' ? 'Splash!' : 'Man overboard!', t.type === 'splash' ? 'Fish leap onto the reels' : 'The Captain swims up', 1050);
  grid = t.grid;
  show();
  mark(t.keys, 'drop');
  await wait(600);
}

// Puts the changed cells of t.grid on the reels one at a time.
async function dropIn(t, sound, gap = 190) {
  for (const key of t.keys) {
    const [c, r] = key.split(',').map(Number);
    grid[c][r] = t.grid[c][r];
    cellAt(key).replaceWith(cell(grid[c][r]));
    mark([key], 'drop');
    sound();
    sparkle(cellAt(key), 10, '#8fe9ff');
    await wait(gap);
  }
  grid = t.grid;
}

// A giant fish crashes down over four or nine spaces.
async function giantFish(t) {
  const [c, r] = t.keys[0].split(',').map(Number), fish = t.grid[c][r];
  say('Something huge is coming up!');
  shake();
  await wait(500);
  grid = t.grid;
  show();
  const node = cellAt(t.keys[0]);
  node.classList.add('crash');
  await wait(300);
  sfx.giant();
  shake();
  sparkle(node, 46, '#8fe9ff');
  say(`A giant ${NAMES[dressed(speciesOf(fish.v))].replace(/^The /, '')} worth ${fmt(fish.v * BETS[bi])}!`);
  await wait(900);
}

// A golden shell opens into its power.
const POWER_TEXT = { double: ['×2', 'Everything pays double on this spin!'], shoal: ['Fish', 'A shoal of fish swims in!'], crew: ['Crew', 'More otters come aboard!'] };
async function openShell(t) {
  const [c, r] = t.key.split(',').map(Number), [label, text] = POWER_TEXT[t.power];
  const node = cellAt(t.key);
  node.classList.add('wobble');
  await wait(520);
  t.grid[c][r].open = grid[c][r].open = true;
  const open = cell(grid[c][r]);
  open.append(el('b', '', label));
  node.replaceWith(open);
  restart(open, 'land');
  sfx.shell();
  sparkle(open, 34, { double: '#7dff9a', shoal: '#ff8f8f', crew: '#8fc7ff' }[t.power]);
  say(text);
  await wait(750);
  await dropIn(t, sfx.plop);
  if (t.keys.length) await wait(350);
}

// The Captain is on the reels with nothing to catch, so the cannon fires fish at them.
async function cannon(t) {
  say('Load the cannon!');
  const gun = el('div', 'cannon', pic('cannon'));
  $('fx').append(gun);
  await wait(650);
  for (const key of t.keys) {
    const [x, y] = centre(key), box = $('board').getBoundingClientRect(), from = [box.width * .3, box.height * .74];
    sfx.cannon();
    if (!calm.matches && !hurry) {
      gun.animate([{ transform: 'none' }, { transform: 'translate(-9%, 6%) rotate(-4deg)', offset: .2 }, { transform: 'none' }], { duration: 330 });
      const ball = el('i', 'ball'), a = ball.animate([{ transform: `translate(${from[0]}px, ${from[1]}px) scale(.6)` }, { transform: `translate(${(from[0] + x) / 2}px, ${Math.min(from[1], y) - box.height * .18}px) scale(1.2)`, easing: 'ease-in' }, { transform: `translate(${x}px, ${y}px) scale(.9)` }], { duration: turbo ? 120 : 300 });
      $('fx').append(ball);
      flights.add(a);
      await a.finished;
      flights.delete(a);
      ball.remove();
    }
    await dropIn({ grid: t.grid, keys: [key] }, sfx.plop, 150);
  }
  grid = t.grid;
  gun.remove();
  await wait(250);
}

// The pelican flies over the reels and lets go of its otters.
async function pelican(t) {
  say('The pelican is dropping otters!');
  sfx.pelican();
  if (!calm.matches && !hurry) {
    const bird = alive.add(el('div', 'pelican', actor('pelican'))), w = $('board').clientWidth;
    $('fx').append(bird);
    const a = bird.animate([{ transform: `translate(${-w * .55}px, ${w * .06}px) rotate(4deg)` }, { transform: `translate(${w * .12}px, ${w * .02}px) rotate(-3deg)`, offset: .35 },
      { transform: `translate(${w * .5}px, ${w * .07}px) rotate(3deg)`, offset: .62 }, { transform: `translate(${w * 1.2}px, ${-w * .1}px) rotate(-10deg)` }],
      { duration: 1900 / (turbo ? 2.5 : 1), easing: 'linear' });
    flights.add(a);
    a.finished.then(() => { flights.delete(a); bird.remove(); });
    await wait(700);
  }
  await dropIn(t, sfx.plop, 230);
  mood('cheer');
  await wait(450);
}

// All hands on deck: the whole Captain drops onto a reel and turns it wild.
async function onDeck(t) {
  const c = +t.keys[0][0], reel = reels[c].parentNode;
  say('All hands on deck!');
  reel.classList.add('tense');
  sfx.horn();
  await wait(1000);
  reel.classList.remove('tense');
  grid = t.grid;
  reels[c].replaceChildren(...grid[c].map(cell));
  const man = cellAt(t.keys[1]);
  man.classList.add('aboard');
  await wait(300);
  sfx.plop();
  shake();
  alive.act(man, 'land');
  sparkle(cellAt(t.keys[2]), 30);
  sparkle(cellAt(t.keys[0]), 14);
  await wait(500);
  alive.act(man, 'cheer');
  await wait(500);
}

// A storm rolls in and strikes each fish in turn. What it hits is worth more, and may turn into a rarer fish.
async function storm(t) {
  const sky = $('storm'), bolts = $('bolts');
  say('A storm is rolling in!');
  sky.hidden = false;
  await wait(700);
  for (const [i, key] of t.keys.entries()) {
    const [c, r] = key.split(',').map(Number);
    sfx.thunder(i);
    if (!calm.matches && !hurry) strike(cellAt(key), bolts);
    await wait(110);
    grid[c][r] = t.grid[c][r];
    cellAt(key).replaceWith(cell(grid[c][r]));
    const node = cellAt(key), by = el('b', 'struck', `×${t.strikes[i]}`);
    node.append(by);
    node.classList.add('land');
    alive.act(node, 'land');
    sparkle(node, 12 + t.strikes[i] * 3, '#bfe6ff');
    if (t.strikes[i] >= 5) shake();
    await wait(480);
  }
  grid = t.grid;
  await wait(350);
  document.querySelectorAll('.struck').forEach(n => n.remove());
  sky.classList.add('over');
  await wait(300);
  sky.hidden = true;
  sky.classList.remove('over');
}
// one jagged bolt from the clouds to a fish
function strike(node, bolts) {
  const box = node.getBoundingClientRect(), x1 = box.left + box.width / 2, y1 = box.top + box.height / 2;
  const x0 = Math.min(innerWidth - 20, Math.max(20, x1 + (Math.random() - .5) * innerWidth * .5)), y0 = innerHeight * .06, n = 9;
  const points = Array.from({ length: n + 1 }, (_, i) => {
    const k = i / n, off = i % n ? (Math.random() - .5) * 46 : 0;
    return `${Math.round(x0 + (x1 - x0) * k + off)},${Math.round(y0 + (y1 - y0) * k)}`;
  }).join(' ');
  bolts.setAttribute('viewBox', `0 0 ${innerWidth} ${innerHeight}`);
  bolts.innerHTML = `<polyline points="${points}" stroke="#7fc4ff" stroke-opacity=".5" stroke-width="14"/><polyline points="${points}" stroke="#d6efff" stroke-width="5"/><polyline points="${points}" stroke="#fff" stroke-width="2"/>`;
  bolts.animate([{ opacity: 1 }, { opacity: .35, offset: .25 }, { opacity: 1, offset: .35 }, { opacity: 0 }], { duration: 420, fill: 'forwards' });
}

// A hook comes down on one reel and pulls up the third lantern.
async function hook(t) {
  const [key] = t.keys, [c, r] = key.split(',').map(Number);
  say('Something heavy on the line…');
  mood('cast');
  sfx.reel();
  if (!calm.matches && !hurry) {
    const line = el('div', 'hook', pic('hook')), box = cellAt(key), [x, y] = centre(key), up = `translateY(${-y - box.clientHeight * 2}px)`;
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
  sparkle(cellAt(key), 24);
  await wait(850);
}

/* ---------- free spins ---------- */
function setTide(level) {
  document.body.classList.toggle('night', level !== null);
  audio.tide(level);
  if (level === null) delete document.body.dataset.tide;
  else document.body.dataset.tide = level;
}
function setHud(state) {
  $('hud').hidden = !state;
  $('plates').hidden = !!state;
  if (!state) return;
  $('left').textContent = state.left;
  const crew = crewOf(state), full = state.level >= MULT.length - 1 ? crew : state.otters - state.level * crew;
  [...$('floats').children].forEach((li, i) => { li.hidden = i >= crew; li.classList.toggle('full', i < full); });
  [...$('mults').children].forEach((li, i) => { li.textContent = `×${multsOf(state)[i]}`; li.className = i < state.level ? 'done' : i === state.level ? 'now' : ''; });
}
async function fillFloats(before, caught) {
  const floats = [...$('floats').children];
  for (let i = 1; i <= caught; i++) {
    const slot = floats[before.otters + i - 1 - before.level * crewOf(before)];
    if (!slot || slot.hidden || slot.classList.contains('full')) continue;
    slot.classList.add('full');
    sfx.gulp();
    sparkle(slot, 8);
    await wait(180);
  }
}

// Plays the free spins held in `round.bonus`, saving after each one. Picks up part way through too.
async function playBonus(round, resumed) {
  const { bet } = round, state = bonus = round.bonus, base = round.total, fresh = [];
  let otters = 0;
  clearWins();
  const water = () => {
    grid = spinGrid(Math.random, state.boost, true);
    $('reels').classList.toggle('tall', !!state.boost.row);
    show();
  };
  const enter = () => { setTide(state.level); setHud(state); water(); setWin(base + Math.round(state.won * bet)); };
  // the card may still be waiting to be picked
  if (resumed && state.card !== null) enter(); else { await awardFreeSpins(state); await wave(enter); }
  while (state.left > 0) {
    hurry = false;
    const spin = bonusSpin(state, Math.random);
    const before = { ...state }, start = base + Math.round(state.won * bet);
    const result = bonusStep(state, spin, Math.random), { gained, more } = result;
    otters += result.otters.length;
    log.otters += result.otters.length;
    record('tide', state.level);
    countScreen(result, result.line);
    if (result.catchWin) fresh.push(...logCatch(result.fish));
    if (!state.left) settle(round, Math.round(state.won * bet), 'bonus');
    commit();
    saveLog();

    $('left').textContent = before.left - 1; // any new spins appear with the tide
    say(before.last ? 'The last cast' : before.left === 1 ? 'Last free spin' : 'Good fishing!');
    await animate(spin.first);
    for (const t of spin.events) await ({ giant: giantFish, shell: openShell }[t.type] ?? rescue)(t);
    if (result.catchWin) {
      say(result.mult > 1 ? `Every fish pays ×${result.mult}` : 'Reel them in!');
      await playCatch(result, start, base + CAP * bet);
      if (result.catchWin >= 3) shower(Math.min(50, 6 + Math.round(result.catchWin * 3)));
      mood('cheer');
    }
    if (result.line.wins.length) { showWins(result.line.wins); sfx.line(result.line.total >= 5); }
    const now = base + Math.round(state.won * bet);
    setWin(now, now !== start);
    await fillFloats(before, result.otters.length);
    if (gained) {
      const level = before.level + gained / RETRIGGER;
      await wait(350);
      setTide(level);
      setHud(more ? { ...state, level, left: 0 } : state);
      sfx.tide();
      shake();
      particles.fountain(20);
      await banner(`Catch ×${multsOf(state)[level]}`, `The tide rises: +${gained} spins`, 2100, actor('hero'), 'tide');
    }
    if (!more) setHud(state);
    await wait(result.win ? 850 : 300);
    clearWins();
    if (more) {
      sfx.horn();
      particles.fountain(40);
      if (more === 'encore') await banner('Once more!', `The Captain sails out again: ${state.left} more spins`, 2800, actor('hero'));
      else await banner('Last cast!', state.left === 1 ? 'One more spin, with a golden shell' : `${state.left} more spins, each with a golden shell`, 2600, actor('shell'));
      setTide(state.level);
      setHud(state);
    }
  }
  const paid = Math.round(state.won * bet);
  if (state.won >= CAP) await banner('Maximum win!', `${fmt(CAP)}× your bet. The lagoon is empty.`, 3500, actor('legend'));
  await wait(400);
  await celebrate({ title: 'Free spins haul', amount: paid, bet, art: 'hero', hold: 4000, list: [
    `${otters} ${otters === 1 ? 'otter' : 'otters'} went fishing`, ...[...new Set(fresh)].map(id => `New in your log: ${NAMES[id]}`)] });
  bonus = null;
  await wave(() => { setHud(null); setTide(null); $('reels').classList.remove('tall'); grid = spinGrid(Math.random); show(); }, true);
  record('bestHaul', paid);
  say(`Free spins paid ${fmt(paid)}`);
}

/* ---------- a spin ---------- */
// Adds a feature's prize to the saved coins and marks that feature as finished.
function settle(round, prize, feature) {
  save.bal += prize;
  round.total += prize;
  round[feature] = null;
  if (!round.dive && !round.bonus && !round.bottles) finish(round);
}
function finish(round) {
  save.round = null;
  count({ win: round.total > 0, big: round.total >= 10 * round.bet });
  save.history = [{ at: Date.now(), bet: round.bet, cost: round.cost, won: round.total, how: round.how }, ...save.history].slice(0, HISTORY);
  record('bestWin', round.total);
  record('bestTimes', round.total / round.bet);
}

// Plays whatever features are left in the round.
async function playFeatures(round, resumed = false) {
  if (round.bottles) {
    await playBottles(round);
    setWin(round.total);
    resumed = false;
  }
  if (round.dive) {
    let prize;
    if (resumed) prize = await playDive(round, true);
    else { let dive; await wave(() => { dive = playDive(round, false); }); prize = await dive; }
    clearWins();
    setWin(round.total, true);
    say(`The dive paid ${fmt(prize)}`);
    resumed = false;
  }
  if (round.bonus) {
    await playBonus(round, resumed);
    setWin(round.total);
  }
}

const deal = spins => newBonus(spins, shuffle([...CARDS], Math.random));

// `buying` is 'bonus' or 'dive' when the player bought that feature.
async function spin(buying = null) {
  if (party) return party();
  if (busy) return running.length ? running.forEach(a => a.finish()) : skip();
  clearTimeout(autoTimer);
  clearInterval(tipTimer);
  if (save.bal < BETS[0]) return outOfCoins();
  const bet = BETS[bi], cost = Math.round(buying === 'bonus' ? bet * BUY : buying === 'dive' ? bet * BUY_DIVE : spinCost());
  if (save.bal < cost) {
    auto = null;
    ui();
    return tooDear(cost);
  }
  busy = true;
  hurry = false;

  // settle the whole spin first, then show it
  const first = spinGrid(Math.random, { extra });
  if (buying) {
    first.forEach(col => col.forEach(x => { if (SCATTERS.includes(x.s)) x.s = 'jack'; }));
    [0, 2, 4].forEach(c => { first[c][1] = { s: buying === 'bonus' ? 'lantern' : 'chest', v: 0 }; });
  }
  const t = buying ? { type: null, grid: first } : surprise(first, Math.random), last = t.grid;
  const result = evaluate(last), lanterns = all(last, 'lantern'), chests = all(last, 'chest'), spins = freeSpinsFor(lanterns.length);
  const scoop = catchFish(last), total = Math.min(CAP, result.total + scoop.catchWin), won = Math.round(total * bet);
  const how = [t.type === 'bottles' && 'bottles', chests.length >= 3 && 'dive', spins && 'bonus'].filter(Boolean);
  const round = { bet, cost, total: won, how, dive: chests.length >= 3 ? newDive(Math.random) : null, bonus: spins ? deal(spins) : null, bottles: t.type === 'bottles' ? newBottles(Math.random) : null };
  const fresh = scoop.catchWin ? logCatch(scoop.fish) : [];
  save.bal += won - cost;
  count({ spin: !buying, feature: how.filter(x => x !== 'bottles').length });
  countScreen(scoop, result);
  log.spins++;
  if (how.length) save.round = round; else finish(round);
  commit();
  saveLog();

  bal -= cost;
  setWin(0);
  say(['Lines are out…', 'Casting…', 'Good luck!', 'Feels like a big one…'][Math.floor(Math.random() * 4)]);
  ui();
  mood('cast');
  sfx.cast();
  await animate(first);
  await { pelican, deck: onDeck, storm, hook, cannon }[t.type]?.(t);
  if (scoop.catchWin) {
    say('The Captain is reeling them in!');
    mood('cheer');
    await playCatch(scoop, 0, Math.min(CAP, scoop.catchWin) * bet);
    say(fresh.length ? `New in your log: ${NAMES[fresh.at(-1)]}` : `The Captain caught ${fmt(scoop.catchWin * bet)}`);
  }
  if (won) {
    if (result.total) {
      showWins(result.wins);
      sfx.line(result.total >= 5);
      setWin(won, true);
      if (result.wins.length > 1) say(`${result.wins.length} winning lines`);
      else say(`${result.wins[0].count} × ${NAMES[result.wins[0].symbol]} pays ${fmt(result.wins[0].amount * bet)}`);
    }
    if (total >= 1) mood('cheer');
    if (total >= 3 && total < TIERS[0][0]) shower(Math.min(40, Math.round(total * 4)));
  } else if (!how.length) say('Spin to win!');

  if (total >= TIERS[0][0]) {
    await wait(600);
    await celebrate({ amount: won, bet, art: scoop.catchWin > result.total ? 'hero' : 'chest' });
  }
  if (how.length) {
    auto = null;
    ui();
    if (round.dive) await trigger(chests, 'Three chests! Time to dive.');
    if (round.bottles) await trigger(lanterns, 'Bottles are washing up!');
    if (round.bonus && !round.dive) await trigger(lanterns, 'The lanterns are lit!');
    await playFeatures(round);
  }
  done(total);
}
async function trigger(cells, text) {
  clearWins();
  $('reels').classList.add('lit');
  mark(cells.map(x => x.key));
  cells.forEach(x => sparkle(cellAt(x.key), 20));
  say(text);
  sfx.trigger();
  mood('cheer');
  await wait(1700);
}
// Between spins the message bar passes on a few tips.
const TIPS = ['Spin to win!', 'Tap the map pin to fish somewhere else', 'Every place has a fish of its own', 'Your catch swims in the log. Feed it!', 'The whole Captain may step onto a reel', 'Storms make fish worth more', 'Two lanterns may wash up bottles', 'The Leviathan pays 1,000× your bet', 'Giant fish leap in during free spins', '3 lanterns start free spins', 'The Captain reels in every fish he sees', '3 chests start a treasure dive', 'The Lagoon King pays 50× your bet', 'Tap your bet to change it', 'The extra bet brings more lanterns and chests'];
let tipTimer = 0, tip = 0;
function chat() {
  clearInterval(tipTimer);
  tipTimer = setInterval(() => { if (busy) return clearInterval(tipTimer); say(++tip % 3 ? TIPS[tip % TIPS.length] : nextOrder()); }, 6500);
}
// The round is over: show the saved balance and hand the controls back.
function done(total) {
  bal = save.bal;
  busy = false;
  if (auto) {
    auto.left--;
    if (!auto.left || (auto.win && total >= auto.win) || bal < Math.max(auto.floor, spinCost())) {
      auto = null;
      say('Autoplay finished');
    } else autoTimer = setTimeout(() => spin(), turbo ? 300 : shownWins.length ? 1300 : 650);
  }
  ui();
  announce();
  if (!auto) { cycleWins(); if (!total) chat(); }
  if (save.bal < BETS[0]) outOfCoins();
}
// A dive or free spins cut short by closing the page carry on from the last saved step.
async function resume() {
  const round = save.round;
  if (!round) return;
  busy = true;
  hurry = false;
  bi = Math.max(0, BETS.indexOf(round.bet));
  show();
  setWin(round.total);
  say('Picking up where you left off');
  ui();
  await playFeatures(round, true);
  done(0);
}
