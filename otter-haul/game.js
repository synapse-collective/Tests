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
  const id = x.s === 'fish' ? speciesOf(x.v) : x.s, node = el('div', 'cell', pic(id, NAMES[id]) + (x.v ? `<b>${short(x.v * BETS[bi])}</b>` : ''));
  node.dataset.s = x.s;
  if (x.v) node.dataset.fish = id;
  return node;
}
const show = () => reels.forEach((s, c) => s.replaceChildren(...grid[c].map(cell)));
const cellAt = key => { const [c, r] = key.split(',').map(Number); return reels[c].children[r]; };
const allCells = () => reels.flatMap((s, c) => [...s.children].map((node, r) => ({ node, key: c + ',' + r })));
const mark = (keys, cls = 'win') => keys.forEach(k => cellAt(k).classList.add(cls));
const unmark = () => { $('reels').classList.remove('lit'); allCells().forEach(({ node }) => { node.classList.remove('win', 'dim', 'collect'); node.querySelector('.tally')?.remove(); }); };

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
      const height = strip.firstChild.getBoundingClientRect().height, distance = (filler.length + ROWS) * height;
      const duration = (620 + c * 190 + hold) / pace;
      const a = strip.animate([
        { transform: `translateY(${-distance}px)`, easing: 'ease-out' },
        { transform: `translateY(${-distance - height * .12}px)`, offset: Math.min(.12, 80 / duration), easing: 'cubic-bezier(.32,.35,.45,.98)' },
        { transform: `translateY(${height * .1}px)`, offset: 1 - Math.min(.2, 130 / duration), easing: 'ease-in-out' },
        { transform: 'translateY(0)' }], { duration });
      running.push(a);
      ui();
      const flash = slow[c] && setTimeout(() => { if (a.playState === 'running') { reel.classList.add('tense'); sfx.tense(); } }, Math.max(0, duration - 1300 / pace));
      await a.finished;
      clearTimeout(flash);
      reel.classList.remove('tense');
    }
    strip.replaceChildren(...landing);
    reel.classList.remove('rolling');
    sfx.stop(c);
    next[c].forEach((x, r) => {
      if (SCATTERS.includes(x.s) || x.s === 'otter' || x.s === 'fish') landing[r].classList.add('land');
      if (SCATTERS.includes(x.s)) { sfx[x.s](lit[x.s]++); sparkle(landing[r], 18); }
      if (x.v && speciesOf(x.v) === 'legend') { sfx.legend(); shake(); sparkle(landing[r], 30, '#e77bff'); }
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
// a value floating from a fish to the otter
function fly(from, to, text) {
  const [x0, y0] = centre(from), [x1, y1] = centre(to), prize = el('span', 'fly');
  prize.textContent = text;
  $('fx').append(prize);
  const at = (x, y, s) => `translate(${x}px, ${y}px) translate(-50%, -50%) scale(${s})`;
  const a = prize.animate([{ transform: at(x0, y0, .8) }, { transform: at((x0 + x1) / 2, (y0 + y1) / 2 - 34, 1.35), offset: .5 }, { transform: at(x1, y1, .7) }],
    { duration: calm.matches || hurry ? 0 : 480 / (turbo ? 2.2 : 1), easing: 'ease-in', fill: 'forwards' });
  flights.add(a);
  return a.finished.then(() => { flights.delete(a); prize.remove(); });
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
    particles.fountain(50);
    await banner(`${king.v}× catch!`, 'You hooked the Lagoon King', 2300, pic('legend'));
  }
  const gap = Math.max(60, Math.min(160, 900 / result.fish.length));
  let total = 0, pops = 0;
  for (const catcher of result.otters) {
    const home = cellAt(catcher.key), tally = el('b', 'tally');
    tally.hidden = true;
    home.classList.add('collect');
    home.append(tally);
    let mine = 0;
    await wait(240);
    await Promise.all(result.fish.map(async (f, i) => {
      await wait(i * gap);
      const value = f.v * result.mult * bet;
      restart(cellAt(f.key), 'land');
      await fly(f.key, catcher.key, short(value));
      mine += value;
      total += value;
      tally.hidden = false;
      tally.textContent = short(mine);
      restart(home, 'gulp');
      if (!hurry) sparkle(home, 8);
      setWin(Math.min(start + total, most));
      restart($('winBox'), 'bump');
      if (f.v >= 2 && !turbo) sfx.trophy(); else sfx.pop(pops++);
    }));
    home.classList.remove('collect');
    await wait(220);
  }
  allCells().forEach(({ node }) => node.classList.remove('dim'));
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

// The pelican flies over the reels and lets go of its otters.
async function pelican(t) {
  say('The pelican is dropping otters!');
  sfx.pelican();
  if (!calm.matches && !hurry) {
    const bird = el('div', 'pelican', pic('pelican')), w = $('board').clientWidth;
    $('fx').append(bird);
    const a = bird.animate([{ transform: `translate(${-w * .55}px, ${w * .06}px) rotate(4deg)` }, { transform: `translate(${w * .12}px, ${w * .02}px) rotate(-3deg)`, offset: .35 },
      { transform: `translate(${w * .5}px, ${w * .07}px) rotate(3deg)`, offset: .62 }, { transform: `translate(${w * 1.2}px, ${-w * .1}px) rotate(-10deg)` }],
      { duration: 1900 / (turbo ? 2.5 : 1), easing: 'linear' });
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
    sparkle(cellAt(key), 10, '#8fe9ff');
    await wait(230);
  }
  grid = t.grid;
  mood('cheer');
  await wait(450);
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
    sparkle(slot, 8);
    await wait(180);
  }
}

// Plays the free spins held in `round.bonus`, saving after each one. Picks up part way through too.
async function playBonus(round, resumed) {
  const { bet } = round, state = bonus = round.bonus, base = round.total, fresh = [];
  clearWins();
  setTide(state.level);
  if (!resumed) await awardFreeSpins(state);
  setHud(state);
  setWin(base + Math.round(state.won * bet));
  while (state.left > 0) {
    hurry = false;
    const first = spinGrid(Math.random, state.boost, true), t = twist(first, Math.random);
    const before = { ...state }, start = base + Math.round(state.won * bet);
    const result = bonusStep(state, t.grid), gained = (state.level - before.level) * RETRIGGER;
    log.otters += result.otters.length;
    if (result.catchWin) fresh.push(...logCatch(result.fish));
    if (!state.left) settle(round, Math.round(state.won * bet), 'bonus');
    commit();
    saveLog();

    $('left').textContent = before.left - 1; // any new spins appear with the tide
    say(before.left === 1 ? 'Last free spin' : 'Good fishing!');
    await animate(first);
    if (t.type) await rescue(t);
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
    if (result.upgraded) {
      await wait(350);
      setTide(state.level);
      setHud(state);
      sfx.tide();
      shake();
      particles.fountain(20);
      await banner(`Catch ×${MULT[state.level]}`, `The tide rises: +${gained} spins`, 1900);
    }
    setHud(state);
    await wait(result.win ? 850 : 300);
    clearWins();
  }
  const paid = Math.round(state.won * bet), otters = state.otters - (state.boost.head ? 1 : 0);
  if (state.won >= CAP) await banner('Maximum win!', `${fmt(CAP)}× your bet. The lagoon is empty.`, 3500, pic('legend'));
  await wait(400);
  await celebrate({ title: 'Free spins haul', amount: paid, bet, art: 'hero', hold: 4000, list: [
    `${otters} ${otters === 1 ? 'otter' : 'otters'} went fishing`, ...[...new Set(fresh)].map(id => `New in your log: ${NAMES[id]}`)] });
  bonus = null;
  setHud(null);
  setTide(null);
  record('bestHaul', paid);
  say(`Free spins paid ${fmt(paid)}`);
}

/* ---------- a spin ---------- */
// Adds a feature's prize to the saved coins and marks that feature as finished.
function settle(round, prize, feature) {
  save.bal += prize;
  round.total += prize;
  round[feature] = null;
  if (!round.dive && !round.bonus) finish(round);
}
function finish(round) {
  save.round = null;
  save.history = [{ at: Date.now(), bet: round.bet, cost: round.cost, won: round.total, how: round.how }, ...save.history].slice(0, HISTORY);
  record('bestWin', round.total);
}

// Plays whatever features are left in the round.
async function playFeatures(round, resumed = false) {
  if (round.dive) {
    const prize = await playDive(round, resumed);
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

// `buying` is 'bonus' or 'dive' when the player bought that feature.
async function spin(buying = null) {
  if (party) return party();
  if (busy) return running.length ? running.forEach(a => a.finish()) : skip();
  clearTimeout(autoTimer);
  clearInterval(tipTimer);
  if (save.bal < BETS[0]) return outOfCoins();
  const bet = BETS[bi], cost = Math.round(bet * (buying === 'bonus' ? BUY : buying === 'dive' ? BUY_DIVE : 1));
  if (save.bal < cost) {
    auto = null;
    ui();
    return tooDear(cost);
  }
  busy = true;
  hurry = false;

  // settle the whole spin first, then show it
  const first = spinGrid(Math.random);
  if (buying) {
    first.forEach(col => col.forEach(x => { if (SCATTERS.includes(x.s)) x.s = 'jack'; }));
    [0, 2, 4].forEach(c => { first[c][1] = { s: buying === 'bonus' ? 'lantern' : 'chest', v: 0 }; });
  }
  const t = buying ? { type: null, grid: first } : surprise(first, Math.random), last = t.grid;
  const result = evaluate(last), lanterns = all(last, 'lantern'), chests = all(last, 'chest'), spins = freeSpinsFor(lanterns.length);
  const scoop = catchFish(last), total = result.total + scoop.catchWin, won = Math.round(total * bet);
  const how = [chests.length >= 3 && 'dive', spins && 'bonus'].filter(Boolean);
  const round = { bet, cost, total: won, how, dive: chests.length >= 3 ? newDive(Math.random) : null, bonus: spins ? newBonus(spins, rollBoosts(Math.random)) : null };
  const fresh = scoop.catchWin ? logCatch(scoop.fish) : [];
  save.bal += won - cost;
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
  if (t.type === 'pelican') await pelican(t);
  if (t.type === 'hook') await hook(t);
  if (scoop.catchWin) {
    say('The Captain is reeling them in!');
    mood('cheer');
    await playCatch(scoop, 0, scoop.catchWin * bet);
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
const TIPS = ['Spin to win!', '3 lanterns start free spins', 'The Captain reels in every fish he sees', '3 chests start a treasure dive', 'The Lagoon King pays 50× your bet', 'Tap your bet to change it'];
let tipTimer = 0, tip = 0;
function chat() {
  clearInterval(tipTimer);
  tipTimer = setInterval(() => { if (busy) return clearInterval(tipTimer); say(TIPS[tip = (tip + 1) % TIPS.length]); }, 6500);
}
// The round is over: show the saved balance and hand the controls back.
function done(total) {
  bal = save.bal;
  busy = false;
  if (auto) {
    auto.left--;
    if (!auto.left || (auto.win && total >= auto.win) || bal < Math.max(auto.floor, BETS[bi])) {
      auto = null;
      say('Autoplay finished');
    } else autoTimer = setTimeout(() => spin(), turbo ? 300 : shownWins.length ? 1300 : 650);
  }
  ui();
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
