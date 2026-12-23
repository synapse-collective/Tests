// Otter Haul rules and maths. No DOM in here, so Node can test and simulate it.
const ROWS = 3, COLS = 5, LINES = 10, CAP = 5000;
// What a feature costs to buy, as a multiple of the bet.
const BUY = 40, BUY_DIVE = 13.5;
// What each way of playing pays back in the long run, in percent. Measured with sim.js.
const RETURNS = { play: 99, bonus: 98, dive: 96 };
const BETS = [20, 40, 100, 200, 500, 1000];
const RETRIGGER = 8, OTTERS_PER_LEVEL = 4;

// [id, weight, pays for 3, 4, 5 in line stakes (one line stake = bet / 10)]
const SYMBOLS = [
  ['jack', 20, 6, 15, 50], ['queen', 17, 8, 20, 60], ['king', 13, 10, 25, 90], ['ace', 10, 12, 33, 105],
  ['compass', 6, 20, 65, 200], ['lure', 5, 32, 100, 325], ['net', 4, 45, 180, 550], ['boat', 3, 70, 240, 1100],
  ['fish', 9], ['otter', 2], ['lantern', 2.75], ['chest', 2.5]];
// At most one of each of these lands on a reel, and none in free spins.
const SCATTERS = ['lantern', 'chest'];
// The extra bet costs half as much again and makes the scatters this much more common.
const EXTRA_BET = 1.5, EXTRA_SCATTERS = 1.48;
// Free spins draw from the same weights, except for these.
const FREE_SPIN_WEIGHTS = { fish: 11, otter: 2.7 };
const PAY = Object.fromEntries(SYMBOLS.filter(s => s.length > 2).map(s => [s[0], s.slice(2)]));
// [fish value as a multiple of the bet, weight]
const FISH = [[.1, 58], [.2, 25], [.5, 9], [1, 4], [2, 2.5], [5, 1], [10, .4], [50, .1]];
const PATHS = ['11111', '00000', '22222', '01210', '21012', '00100', '22122', '12221', '10001', '01110']
  .map(x => [...x].map(Number));

function pick(list, rand) {
  let t = rand() * list.reduce((a, x) => a + x[1], 0);
  for (const x of list) if ((t -= x[1]) < 0) return x;
  return list[list.length - 1];
}
const fishValue = rand => pick(FISH, rand)[0];

// A grid is a list of reels, each a list of {s: symbol, v: fish value}.
function spinGrid(rand, boost = {}, bonus = false) {
  const pool = SYMBOLS.filter(x => !(bonus && SCATTERS.includes(x[0]))).map(x => [x[0],
    (bonus && FREE_SPIN_WEIGHTS[x[0]] || x[1]) * (x[0] === 'fish' && boost.fish ? 1.5 : x[0] === 'otter' && boost.otters ? 1.4 : boost.extra && SCATTERS.includes(x[0]) ? EXTRA_SCATTERS : 1)]);
  return Array.from({ length: COLS }, () => {
    let left = pool;
    return Array.from({ length: ROWS }, () => {
      const s = pick(left, rand)[0];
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
  return { otters, fish, mult, catchWin: otters.length * fish.reduce((a, f) => a + f.v, 0) * mult };
}
const freeSpinsFor = n => n >= 5 ? 16 : n === 4 ? 12 : n === 3 ? 8 : 0;

const MULT = [1, 2, 3, 5];
const BOOSTS = [['spins', '+2 free spins'], ['fish', 'More fish in the water'], ['otters', 'More otters about'], ['head', 'One otter already aboard']];
// Each boost comes up now and then, and every round gets at least one.
const rollBoosts = rand => {
  const got = BOOSTS.filter(() => rand() < .3);
  if (!got.length) got.push(BOOSTS[Math.floor(rand() * BOOSTS.length)]);
  return Object.fromEntries(got.map(x => [x[0], true]));
};
const newBonus = (spins, boost = {}) => ({ left: spins + (boost.spins ? 2 : 0), otters: boost.head ? 1 : 0, level: 0, won: 0, boost });

// Rescues: an otter with nothing to scoop may get fish, and fish with no otter may get one.
function twist(grid, rand) {
  const otters = all(grid, 'otter').length, fish = all(grid, 'fish').length;
  const type = otters && !fish && rand() < .25 ? 'splash' : fish && !otters && rand() < .05 ? 'cast' : null;
  if (!type) return { grid, type, keys: [] };
  const next = grid.map(col => col.map(x => ({ ...x })));
  const free = next.flatMap((col, c) => col.map((x, r) => ({ x, key: c + ',' + r })))
    .filter(f => f.x.s !== 'otter' && f.x.s !== 'fish');
  const keys = [];
  for (let i = type === 'splash' ? 3 : 1; i > 0 && free.length; i--) {
    const { x, key } = free.splice(Math.floor(rand() * free.length), 1)[0];
    x.s = type === 'splash' ? 'fish' : 'otter';
    x.v = type === 'splash' ? fishValue(rand) : 0;
    keys.push(key);
  }
  return { grid: next, type, keys };
}

// Surprises on an ordinary spin. The hook can pull up a missing third lantern.
// The pelican drops otters, always somewhere that makes a line. And the whole Captain may step onto
// a reel: it turns wild from top to bottom, and he counts as three otters.
const HOOK_CHANCE = .04, PELICAN_CHANCE = 1 / 120, DECK_CHANCE = 1 / 90;
// When an otter and fish have landed together, a storm may strike each fish and multiply its value. [multiplier, weight]
const STORM_CHANCE = .042, STRIKES = [[2, 50], [3, 30], [5, 15], [10, 5]];
function surprise(grid, rand) {
  const none = { grid, type: null, keys: [] };
  const copy = () => grid.map(col => col.map(x => ({ ...x })));
  const lanterns = all(grid, 'lantern'), chests = all(grid, 'chest');
  if (lanterns.length === 2) {
    if (rand() >= HOOK_CHANCE) return none;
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
    if (!fish.length || !all(grid, 'otter').length || rand() >= STORM_CHANCE) return none;
    const next = copy(), strikes = fish.map(({ key }) => {
      const [c, r] = key.split(',').map(Number), by = pick(STRIKES, rand)[0];
      next[c][r].v = Math.round(next[c][r].v * by * 10) / 10;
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
  for (let i = chests.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [chests[i], chests[j]] = [chests[j], chests[i]];
  }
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
const SPECIES = [['minnow', 0], ['perch', .5], ['koi', 2], ['sturgeon', 10], ['legend', 50]];
const speciesOf = v => SPECIES.findLast(x => (v || 0) >= x[1])[0];

// Plays one free spin: mutates the bonus state and returns what happened.
function bonusStep(b, grid) {
  b.left--;
  const line = evaluate(grid), { otters, fish, mult, catchWin } = catchFish(grid, MULT[b.level]);
  const win = Math.min(line.total + catchWin, CAP - b.won);
  b.won += win;
  b.otters += otters.length;
  let upgraded = false;
  while (b.level < MULT.length - 1 && b.otters >= OTTERS_PER_LEVEL * (b.level + 1)) {
    b.level++;
    b.left += RETRIGGER;
    upgraded = true;
  }
  if (b.won >= CAP) b.left = 0;
  return { win, catchWin, mult, otters, fish, line, upgraded };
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
    MULT, BOOSTS, pick, spinGrid, lineWin, evaluate, all, catchFish, freeSpinsFor, rollBoosts, newBonus, twist, bonusStep,
    SCATTERS, EXTRA_BET, EXTRA_SCATTERS, surprise, CHESTS, LIVES, MIN_DIVE, newDive, openChest, SPECIES, speciesOf,
    STRIKES, ORDERS, RANKS, rankOf, newOrder, countOrders, DAILY, dayName, dailyStreak };
}
