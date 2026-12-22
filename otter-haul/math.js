// Otter Haul rules and maths. No DOM in here, so Node can test and simulate it.
const ROWS = 3, COLS = 5, LINES = 10, CAP = 5000, BUY = 40;
const BETS = [20, 40, 100, 200, 500, 1000];
const RETRIGGER = 8, OTTERS_PER_LEVEL = 4;

// [id, weight, pays for 3, 4, 5 in line stakes (one line stake = bet / 10)]
const SYMBOLS = [
  ['reed', 20, 8, 20, 60], ['shell', 17, 10, 25, 75], ['lily', 13, 12, 30, 100], ['pebble', 10, 15, 40, 125],
  ['boot', 6, 25, 75, 250], ['lure', 5, 40, 125, 400], ['net', 4, 50, 200, 600], ['boat', 3, 75, 250, 1200],
  ['fish', 11], ['otter', 3.4], ['lantern', 3.4]];
// Free spins draw from the same weights, except for these.
const FREE_SPIN_WEIGHTS = { otter: 2.7 };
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
  const pool = SYMBOLS.filter(x => !(bonus && x[0] === 'lantern')).map(x => [x[0],
    (bonus && FREE_SPIN_WEIGHTS[x[0]] || x[1]) * (x[0] === 'fish' && boost.fish ? 1.5 : x[0] === 'otter' && boost.otters ? 1.4 : 1)]);
  return Array.from({ length: COLS }, () => {
    let scattered = false;
    return Array.from({ length: ROWS }, () => {
      const s = pick(scattered ? pool.filter(x => x[0] !== 'lantern') : pool, rand)[0];
      if (s === 'lantern') scattered = true;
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
const freeSpinsFor = n => n >= 5 ? 16 : n === 4 ? 12 : n === 3 ? 8 : 0;

const MULT = [1, 2, 3, 5];
const BOOSTS = [['spins', '+2 free spins'], ['fish', 'More fish in the water'], ['otters', 'More otters about'], ['head', 'One otter already aboard']];
const rollBoosts = rand => Object.fromEntries(BOOSTS.filter(() => rand() < .3).map(x => [x[0], true]));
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

// Plays one free spin: mutates the bonus state and returns what happened.
function bonusStep(b, grid) {
  b.left--;
  const line = evaluate(grid), otters = all(grid, 'otter'), fish = all(grid, 'fish');
  const mult = MULT[b.level];
  const catchWin = otters.length * fish.reduce((a, f) => a + f.v, 0) * mult;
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

if (typeof module === 'object') {
  module.exports = { ROWS, COLS, LINES, CAP, BUY, BETS, RETRIGGER, OTTERS_PER_LEVEL, SYMBOLS, FREE_SPIN_WEIGHTS, PAY, FISH, PATHS,
    MULT, BOOSTS, pick, spinGrid, lineWin, evaluate, all, freeSpinsFor, rollBoosts, newBonus, twist, bonusStep };
}
