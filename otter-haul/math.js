// Otter Haul rules and maths. No DOM in here, so Node can test and simulate it.
const ROWS = 3, COLS = 5, LINES = 10, CAP = 5000;
// What a feature costs to buy, as a multiple of the bet.
const BUY = 63, BUY_DIVE = 13.5;
// What each way of playing pays back in the long run, in percent. Measured with sim.js.
const RETURNS = { play: 99, bonus: 99, dive: 96 };
const BETS = [20, 40, 100, 200, 500, 1000];
const RETRIGGER = 10, OTTERS_PER_LEVEL = 4;

// [id, weight, pays for 3, 4, 5 in line stakes (one line stake = bet / 10)]
const SYMBOLS = [
  ['jack', 20, 5, 12, 40], ['queen', 17, 6, 14, 45], ['king', 13, 8, 18, 60], ['ace', 10, 9, 22, 75],
  ['compass', 6, 15, 45, 150], ['lure', 5, 22, 75, 240], ['net', 4, 33, 130, 420], ['boat', 3, 55, 190, 1000],
  ['fish', 9], ['otter', 1.8], ['lantern', 2.4], ['chest', 2.5]];
// At most one of each of these lands on a reel, and none in free spins.
const SCATTERS = ['lantern', 'chest'];
// The extra bet costs half as much again and makes the scatters this much more common.
const EXTRA_BET = 1.5, EXTRA_SCATTERS = 1.4;
// Free spins draw from the same weights, except for these.
const FREE_SPIN_WEIGHTS = { fish: 10, otter: 1.08 };
const PAY = Object.fromEntries(SYMBOLS.filter(s => s.length > 2).map(s => [s[0], s.slice(2)]));
// [fish value as a multiple of the bet, weight]
const FISH = [[.1, 58], [.2, 25], [.5, 9], [1, 4], [2, 2.5], [5, .7], [10, .25], [50, .1], [1000, .002]];
// How a storm multiplies a fish, and how an otter on an ordinary spin multiplies what he catches. [multiplier, weight]
const STRIKES = [[2, 50], [3, 30], [5, 15], [10, 5]], CAPTAIN_BONUS = .06;
const PATHS = ['11111', '00000', '22222', '01210', '21012', '00100', '22122', '12221', '10001', '01110']
  .map(x => [...x].map(Number));

function pick(list, rand) {
  let t = rand() * list.reduce((a, x) => a + x[1], 0);
  for (const x of list) if ((t -= x[1]) < 0) return x;
  return list[list.length - 1];
}
const TOP_FISH = 1000;
const fishValue = rand => pick(FISH, rand)[0];

// A grid is a list of reels, each a list of {s: symbol, v: fish value}. An otter may carry `by`, a multiplier for
// his own catch. In free spins there may be a fourth row, which holds fish and otters but takes no part in the lines.
function spinGrid(rand, boost = {}, bonus = false) {
  const pool = SYMBOLS.filter(x => !(bonus && SCATTERS.includes(x[0]))).map(x => [x[0],
    (bonus && FREE_SPIN_WEIGHTS[x[0]] || x[1]) * (x[0] === 'fish' && boost.fish ? 1.4 : x[0] === 'otter' && boost.otters ? 1.3 : boost.extra && SCATTERS.includes(x[0]) ? EXTRA_SCATTERS : 1)]);
  return Array.from({ length: COLS }, () => {
    let left = pool;
    return Array.from({ length: bonus && boost.row ? ROWS + 1 : ROWS }, () => {
      const s = pick(left, rand)[0];
      if (s === 'otter' && !bonus && rand() < CAPTAIN_BONUS) return { s, v: 0, by: pick(STRIKES, rand)[0] };
      if (SCATTERS.includes(s)) left = left.filter(x => x[0] !== s);
      return { s, v: s === 'fish' ? fishValue(rand) : 0 };
    });
  });
}

// The best pay for one line read from the left. Otters stand in for any paying
// symbol, and a run of otters can also pay on its own as the top symbol.
function lineWin(symbols) {
  let run = 0;
  while (run < COLS && symbols[run] === 'otter') run++;
  const target = symbols[run];
  let n = run;
  while (n < COLS && (symbols[n] === target || symbols[n] === 'otter')) n++;
  const matched = PAY[target] && n >= 3 ? { symbol: target, count: n, pay: PAY[target][n - 3] } : null;
  const otters = run >= 3 ? { symbol: 'boat', count: run, pay: PAY.boat[run - 3] } : null;
  return otters && (!matched || otters.pay > matched.pay) ? otters : matched;
}

// Line wins are in multiples of the total bet.
function evaluate(grid) {
  const wins = [];
  PATHS.forEach((path, line) => {
    const best = lineWin(path.map((r, c) => grid[c][r].s));
    if (!best) return;
    wins.push({ line, symbol: best.symbol, count: best.count, amount: best.pay / LINES,
      cells: path.slice(0, best.count).map((r, c) => c + ',' + r) });
  });
  return { wins, total: wins.reduce((a, w) => a + w.amount, 0), cells: new Set(wins.flatMap(w => w.cells)) };
}

const all = (grid, s) => grid.flatMap((col, c) => col.map((x, r) => ({ ...x, key: c + ',' + r })).filter(x => x.s === s));
// Every otter scoops every fish on screen, on any spin. The win is a multiple of the bet.
function catchFish(grid, mult = 1) {
  const otters = all(grid, 'otter'), fish = all(grid, 'fish');
  return { otters, fish, mult, catchWin: otters.reduce((a, o) => a + (o.by || 1), 0) * fish.reduce((a, f) => a + f.v, 0) * mult };
}
const freeSpinsFor = n => n >= 5 ? 20 : n === 4 ? 15 : n === 3 ? 10 : 0;

// What fish pay at each level of the tide, without and with the 'tide' boost.
const MULT = [1, 2, 3, 10], HIGH_MULT = [1, 4, 6, 20];
const BOOSTS = { spins: '3 more free spins', fish: 'More fish', otters: 'More otters', head: '2 otters aboard already', row: 'A fourth row of reels',
  crew: '3 otters raise the tide, not 4', tide: 'Fish pay up to ×20', all: 'Every boost at once' };
// Before free spins the player turns over one of these twelve cards.
const CARDS = ['spins', 'spins', 'spins', 'fish', 'fish', 'otters', 'otters', 'head', 'row', 'crew', 'tide', 'all'];
function shuffle(list, rand) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}
const newBonus = (spins, cards = []) => ({ start: spins, left: spins, otters: 0, level: 0, won: 0, cards, card: null, boost: {} });
function pickCard(b, i) {
  if (b.card !== null || !b.cards[i]) return;
  b.card = i;
  b.boost = Object.fromEntries((b.cards[i] === 'all' ? Object.keys(BOOSTS).filter(x => x !== 'all') : [b.cards[i]]).map(x => [x, true]));
  if (b.boost.spins) b.left += 3;
  if (b.boost.head) b.otters = 2;
}
const multsOf = b => b.boost.tide ? HIGH_MULT : MULT;
const crewOf = b => b.boost.crew ? OTTERS_PER_LEVEL - 1 : OTTERS_PER_LEVEL;

// Two lanterns may wash up three bottles. One holds free spins, the others coins. The player opens one.
function newBottles(rand) {
  return { items: shuffle([{ spins: pick([[10, 78], [15, 18], [20, 4]], rand)[0] }, { v: pick([[1, 60], [2, 40]], rand)[0] }, { v: pick([[3, 70], [5, 30]], rand)[0] }], rand), opened: null };
}

// Turns some of the plain symbols into fish or otters.
const plain = x => PAY[x.s] !== undefined;
function scatter(grid, s, n, rand) {
  const next = grid.map(col => col.map(x => ({ ...x }))), keys = [];
  const free = next.flatMap((col, c) => col.map((x, r) => [c, r])).filter(([c, r]) => plain(next[c][r]));
  for (; n > 0 && free.length; n--) {
    const [c, r] = free.splice(Math.floor(rand() * free.length), 1)[0];
    next[c][r] = { s, v: s === 'fish' ? fishValue(rand) : 0 };
    keys.push(c + ',' + r);
  }
  return { grid: next, keys };
}

// Rescues: an otter with nothing to scoop may get fish, and fish with no otter may get one.
function twist(grid, rand) {
  const otters = all(grid, 'otter').length, fish = all(grid, 'fish').length;
  const type = otters && !fish && rand() < .25 ? 'splash' : fish && !otters && rand() < .05 ? 'cast' : null;
  if (!type) return { grid, type, keys: [] };
  return { type, ...(type === 'splash' ? scatter(grid, 'fish', 3, rand) : scatter(grid, 'otter', 1, rand)) };
}

// A giant fish covers 2 by 2 or 3 by 3 spaces and is worth that many fish. It never lands on an otter or a shell.
// Its first cell holds the fish and its size, the others are 'part'.
const GIANT_CHANCE = .05, SHELL_CHANCE = .06;
function giant(grid, rand) {
  const size = rand() < .2 ? 3 : 2, block = (c, r) => Array.from({ length: size * size }, (_, i) => [c + i % size, r + Math.floor(i / size)]);
  const spots = grid.slice(0, COLS - size + 1).flatMap((col, c) => col.slice(0, col.length - size + 1).map((_, r) => block(c, r)))
    .filter(cells => cells.every(([c, r]) => grid[c][r].s === 'fish' || plain(grid[c][r])));
  if (!spots.length) return null;
  const next = grid.map(col => col.map(x => ({ ...x }))), cells = spots[Math.floor(rand() * spots.length)], [[c, r]] = cells;
  cells.forEach(([c, r]) => { next[c][r] = { s: 'part', v: 0 }; });
  next[c][r] = { s: 'fish', v: Math.round(Math.max(.5, Math.min(50, fishValue(rand))) * size * size * 10) / 10, big: size };
  return { type: 'giant', grid: next, keys: [c + ',' + r] };
}

// Everything that lands on one free spin: `first` as the reels stop, then what happens in order. A golden shell opens
// into a power for this spin: double pays twice, shoal brings fish and crew brings otters. The last cast always has one.
const POWERS = ['double', 'shoal', 'crew'];
function bonusSpin(b, rand) {
  let grid = spinGrid(rand, b.boost, true), shell = null, times = 1;
  const events = [], add = e => { events.push(e); grid = e.grid; };
  if (b.last || rand() < SHELL_CHANCE) {
    const spots = grid.flatMap((col, c) => col.map((x, r) => [c, r])).filter(([c, r]) => plain(grid[c][r]));
    if (spots.length) {
      const [c, r] = spots[Math.floor(rand() * spots.length)];
      grid[c][r] = { s: 'shell', v: 0, power: POWERS[Math.floor(rand() * POWERS.length)] };
      shell = { key: c + ',' + r, power: grid[c][r].power };
    }
  }
  const first = grid;
  if (rand() < GIANT_CHANCE) { const g = giant(grid, rand); if (g) add(g); }
  if (shell) {
    if (shell.power === 'double') times = 2;
    add({ type: 'shell', ...shell, keys: [], grid, ...(shell.power === 'shoal' ? scatter(grid, 'fish', 4, rand) : shell.power === 'crew' ? scatter(grid, 'otter', 1 + Math.floor(rand() * 2), rand) : {}) });
  }
  const t = twist(grid, rand);
  if (t.type) add(t);
  return { first, events, grid, times };
}

// Surprises on an ordinary spin. The hook can pull up a missing third lantern.
// The pelican drops otters, always somewhere that makes a line. And the whole Captain may step onto
// a reel: it turns wild from top to bottom, and he counts as three otters.
// Two lanterns can wash up bottles. When an otter lands with no fish at all, the cannon may fire some onto the reels.
const HOOK_CHANCE = .04, BOTTLE_CHANCE = .07, CANNON_CHANCE = .15, PELICAN_CHANCE = 1 / 150, DECK_CHANCE = 1 / 110;
// When an otter and fish have landed together, a storm may strike each fish and multiply its value.
const STORM_CHANCE = .042;
function surprise(grid, rand) {
  const none = { grid, type: null, keys: [] };
  const copy = () => grid.map(col => col.map(x => ({ ...x })));
  const lanterns = all(grid, 'lantern'), chests = all(grid, 'chest');
  if (lanterns.length === 2) {
    const luck = rand();
    if (luck >= HOOK_CHANCE) return luck < HOOK_CHANCE + BOTTLE_CHANCE && chests.length < 3 ? { grid, type: 'bottles', keys: lanterns.map(x => x.key) } : none;
    const free = grid.map((col, c) => c).filter(c => !grid[c].some(x => x.s === 'lantern'));
    const c = free[Math.floor(rand() * free.length)];
    const rows = [0, 1, 2].filter(r => grid[c][r].s !== 'chest'), r = rows[Math.floor(rand() * rows.length)];
    const next = copy();
    next[c][r] = { s: 'lantern', v: 0 };
    return { grid: next, type: 'hook', keys: [c + ',' + r] };
  }
  if (lanterns.length > 2 || chests.length > 2) return none;
  const luck = rand(), before = evaluate(grid).total;
  if (luck < DECK_CHANCE) {
    // only onto a reel where he makes a line, and never over a lantern or a chest
    const spots = grid.map((col, c) => c).filter(c => !grid[c].some(x => SCATTERS.includes(x.s))).map(c => {
      const next = copy();
      next[c] = [1, 2, 3].map(deck => ({ s: 'otter', v: 0, deck }));
      return { grid: next, type: 'deck', keys: [0, 1, 2].map(r => c + ',' + r) };
    }).filter(t => evaluate(t.grid).total > before);
    return spots.length ? spots[Math.floor(rand() * spots.length)] : none;
  }
  if (luck >= DECK_CHANCE + PELICAN_CHANCE) {
    const fish = all(grid, 'fish');
    if (!all(grid, 'otter').length) return none;
    if (!fish.length) return rand() < CANNON_CHANCE ? { type: 'cannon', ...scatter(grid, 'fish', 3 + Math.floor(rand() * 3), rand) } : none;
    if (rand() >= STORM_CHANCE) return none;
    const next = copy(), strikes = fish.map(({ key }) => {
      const [c, r] = key.split(',').map(Number), by = pick(STRIKES, rand)[0];
      next[c][r].v = Math.min(TOP_FISH, Math.round(next[c][r].v * by * 10) / 10);
      return by;
    });
    return { grid: next, type: 'storm', keys: fish.map(f => f.key), strikes };
  }
  for (let tries = 0; tries < 200; tries++) {
    const next = copy(), keys = [];
    const free = next.flatMap((col, c) => col.map((x, r) => ({ x, key: c + ',' + r }))).filter(f => f.x.s !== 'otter' && !SCATTERS.includes(f.x.s));
    for (let i = 2 + Math.floor(rand() * 2); i > 0 && free.length; i--) {
      const { x, key } = free.splice(Math.floor(rand() * free.length), 1)[0];
      x.s = 'otter';
      x.v = 0;
      keys.push(key);
    }
    if (evaluate(next).total > before) return { grid: next, type: 'pelican', keys };
  }
  return none;
}

// Treasure dive: three chests on the reels lay out twelve more on the sea floor. What is
// in them is settled before the first pick. Coins add up, the pearl doubles the haul,
// and the second crab ends the round.
// [what is inside, its prize as a multiple of the bet]
const CHESTS = [['coins', 1], ['coins', 1], ['coins', 1], ['coins', 1], ['coins', 1], ['coins', 1], ['coins', 2], ['coins', 8],
  ['pearl', 0], ['crab', 0], ['crab', 0], ['crab', 0]];
const LIVES = 2, MIN_DIVE = 2;
function newDive(rand) {
  const chests = CHESTS.map(([id, v]) => ({ id, v }));
  shuffle(chests, rand);
  return { chests, opened: [], coins: 0, pearl: false, crabs: 0, over: false, prize: 0 };
}
// Opens one chest and returns what was in it. Does nothing if it is open already or the dive is over.
function openChest(dive, i) {
  if (dive.over || dive.opened.includes(i) || !dive.chests[i]) return null;
  const item = dive.chests[i];
  dive.opened.push(i);
  if (item.id === 'crab') dive.crabs++;
  if (item.id === 'pearl') dive.pearl = true;
  dive.coins += item.v;
  const treasure = dive.chests.some((x, k) => x.id !== 'crab' && !dive.opened.includes(k));
  dive.over = dive.crabs === LIVES || !treasure;
  if (dive.over) dive.prize = Math.max(MIN_DIVE, dive.coins * (dive.pearl ? 2 : 1));
  return item;
}

// Which fish a value looks like: the last one whose smallest value it reaches.
const SPECIES = [['minnow', 0], ['perch', .5], ['koi', 2], ['sturgeon', 10], ['legend', 50], ['leviathan', 1000]];
const speciesOf = v => SPECIES.findLast(x => (v || 0) >= x[1])[0];

// Plays one free spin: mutates the bonus state and returns what happened. `spin` comes from bonusSpin.
// When the spins run out there may be `more`: a last cast of a few spins, or the whole round once again.
const LAST_CHANCE = .25, ENCORE_CHANCE = .04;
function bonusStep(b, { grid, times = 1 }, rand) {
  b.left--;
  const line = evaluate(grid), { otters, fish, mult, catchWin } = catchFish(grid, multsOf(b)[b.level] * times);
  line.wins.forEach(w => { w.amount *= times; });
  line.total *= times;
  const win = Math.min(line.total + catchWin, CAP - b.won);
  b.won += win;
  b.otters += otters.length;
  let gained = 0, more = null;
  while (b.level < MULT.length - 1 && b.otters >= crewOf(b) * (b.level + 1)) {
    b.level++;
    gained += RETRIGGER;
  }
  b.left += gained;
  if (b.won >= CAP) b.left = 0;
  else if (!b.left && !b.last) {
    const luck = rand();
    if (luck < ENCORE_CHANCE && !b.encore) {
      more = 'encore';
      Object.assign(b, { encore: true, left: b.start || 10, level: 0, otters: 0 });
    } else if (luck < ENCORE_CHANCE + LAST_CHANCE) {
      more = 'last';
      Object.assign(b, { last: true, left: 1 + Math.floor(rand() * 5) });
    }
  }
  return { win, catchWin, mult, otters, fish, line, gained, more };
}

// Captain's orders: three goals at a time, each with a prize in coins. They are extras and not part
// of what a spin pays back. [what is counted, icon, text, how many at each level, prizes]
const ORDERS = [
  ['spin', 'compass', n => `Play ${n} spins`, [20, 40, 80], [300, 600, 1200]],
  ['win', 'net', n => `Win on ${n} spins`, [8, 15, 30], [300, 600, 1200]],
  ['fish', 'minnow', n => `Catch ${n} fish`, [10, 25, 60], [300, 700, 1500]],
  ['otter', 'otter', n => `Land ${n} otters`, [4, 8, 20], [300, 600, 1400]],
  ['line', 'boat', n => `Get 4 or more in a row, ${n === 1 ? 'once' : `${n} times`}`, [1, 3, 6], [300, 800, 1500]],
  ['koi', 'koi', n => `Catch ${n} Ember koi or better`, [1, 2, 4], [400, 800, 1600]],
  ['big', 'gold', n => `Win 10× your bet or more, ${n === 1 ? 'once' : `${n} times`}`, [1, 2, 3], [600, 1200, 2000]],
  ['feature', 'lantern', n => `Start ${n === 1 ? 'free spins or a dive' : `${n} free spins or dives`}`, [1, 2, 3], [600, 1200, 2000]]];
// [rank, orders finished to reach it]. A promotion pays RANK_PRIZE coins for each step climbed so far.
const RANKS = [['Deckhand', 0], ['Angler', 3], ['Bosun', 7], ['First mate', 12], ['Skipper', 18], ['Captain', 26], ['Commodore', 36], ['Admiral', 48], ['Legend of the lagoon', 64]];
const RANK_PRIZE = 1000;
const rankOf = done => RANKS.findLastIndex(r => done >= r[1]);
// A new order of a kind that isn't in `taken`. Orders get longer as the rank rises.
function newOrder(rand, taken, done) {
  const open = ORDERS.filter(o => !taken.includes(o[0])), [id, , , needs, prizes] = open[Math.floor(rand() * open.length)];
  const level = Math.min(2, Math.floor(rankOf(done) / 3) + (rand() < .3 ? 1 : 0));
  return { id, need: needs[level], have: 0, prize: prizes[level] };
}
// Counts what happened towards the orders and returns those it finished.
function countOrders(list, happened) {
  return list.filter(o => {
    const open = o.have < o.need;
    o.have = Math.min(o.need, o.have + (Number(happened[o.id]) || 0));
    return open && o.have === o.need;
  });
}

// Places to fish: [id, name, the rank that opens it]. They look and sound different and each has a fish of its
// own, but every place pays the same. Winter Harbour is open to everyone over Christmas.
const PLACES = [['lagoon', 'The Lagoon', 0], ['winter', 'Winter Harbour', 1], ['volcano', 'Volcano Cove', 2], ['city', 'Sunken City', 3]];
const isChristmas = now => now.getMonth() === 11 || (now.getMonth() === 0 && now.getDate() <= 6);
const placeOpen = (id, done, now) => (id === 'winter' && isChristmas(now)) || rankOf(done) >= PLACES.find(p => p[0] === id)[2];
// The fish that takes the place of the golden pike there.
const LOCAL_FISH = { winter: 'frost', volcano: 'ember', city: 'ghost' };

// The daily chest grows for seven days in a row, then starts again. Days are 'YYYY-MM-DD'.
const DAILY = [500, 750, 1000, 1500, 2000, 3000, 5000];
const dayName = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
// The streak a chest opened now would make, or 0 when today's is already open.
function dailyStreak(last, now) {
  if (last?.day === dayName(now)) return 0;
  const before = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  return last?.day === dayName(before) ? last.streak + 1 : 1;
}

if (typeof module === 'object') {
  module.exports = { ROWS, COLS, LINES, CAP, BUY, BUY_DIVE, RETURNS, BETS, RETRIGGER, OTTERS_PER_LEVEL, SYMBOLS, FREE_SPIN_WEIGHTS, PAY, FISH, PATHS,
    MULT, HIGH_MULT, BOOSTS, CARDS, POWERS, shuffle, pick, spinGrid, lineWin, evaluate, all, catchFish, freeSpinsFor, newBonus, pickCard, multsOf, crewOf, newBottles,
    twist, giant, bonusSpin, bonusStep, CAPTAIN_BONUS, TOP_FISH,
    SCATTERS, EXTRA_BET, EXTRA_SCATTERS, surprise, CHESTS, LIVES, MIN_DIVE, newDive, openChest, SPECIES, speciesOf,
    STRIKES, ORDERS, RANKS, rankOf, newOrder, countOrders, PLACES, isChristmas, placeOpen, LOCAL_FISH, DAILY, dayName, dailyStreak };
}
