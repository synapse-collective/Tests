// Herring Rush rules and maths. No DOM in here, so Node can test and simulate it.
//
// A spin is settled in one go by playSpin(), which returns the steps the page then acts out:
//   land, win, fall, tide, beam, climb, net, shoal, bait, catch.
// Every amount is a multiple of the bet.
const COLS = 6, ROWS = 5, CAP = 10000;
const BETS = [20, 40, 100, 200, 400, 1000, 2000];

// Pays for blocks of 5, 6, 7, 8 to 9, 10 to 11, and 12 or more.
const SIZES = ['5', '6', '7', '8-9', '10-11', '12+'];
const PAY = {
  puffin:  [5, 10, 20, 50, 100, 500],
  lobster: [2, 5, 10, 20, 50, 250],
  reel:    [1, 2, 5, 10, 25, 100],
  ring:    [.5, 1, 2, 4, 10, 50],
  ace:     [.25, .5, .8, 2, 5, 25],
  king:    [.15, .3, .6, 1.5, 4, 20],
  queen:   [.1, .2, .5, 1.2, 3, 15],
  fish:    [.5, 1, 2, 5, 15, 50]
};
const bucket = n => n >= 12 ? 5 : n >= 10 ? 4 : n >= 8 ? 3 : n - 5;

// [name, value as a multiple of the bet, how often on ordinary spins, how often in free games]
const FISH = [
  ['sprat', 1, 700, 680], ['herring', 2, 190, 210], ['mackerel', 5, 60, 75], ['bass', 10, 16, 24],
  ['cod', 15, 5, 8], ['salmon', 25, 2, 3.5], ['tuna', 50, .8, 1.5], ['king', 1000, .03, .03]];
const TOP_LEVEL = 6; // at the top every fish is a 50x tuna, or the king

// How often each symbol lands, by way of playing.
const WEIGHTS = {
  base: { puffin: 4.2, lobster: 6, reel: 8, ring: 12, ace: 19, king: 23, queen: 27, fish: 6, skipper: .082, light: .91 },
  free: { puffin: 4.2, lobster: 6, reel: 8, ring: 12, ace: 18, king: 22, queen: 26, fish: 6, skipper: .8, bait: .3 },
  only: { water: 77, fish: 14, skipper: 1.35, light: 1.5 }
};
const GOLD = { base: .05, free: .1, only: .08 };                         // how many skippers are golden
const MULTS = [[2, 50], [3, 28], [5, 15], [10, 7]];                      // what a golden skipper multiplies by
const TURN = { base: .1, free: .08 };                                    // swept copies that turn into fish
const TIDE = [[14, 'shoal'], [22, 'bait'], [30, 'skipper']];             // symbols won in one spin that raise the tide
const BEAM = .008, CLIMB = { base: .008, free: .05, only: .03 }, NET = { base: .3, free: .45, only: .5 };
const FREE = { 3: 10, 4: 15, 5: 20, 6: 30 }, CREW = 4, MORE = 5;

// Other ways to stake. The extra bet makes lighthouses more common; Fish only plays on open water.
const EXTRA = { cost: 1.5, light: 1.64 }, ONLY_COST = 5;
const BUY = { free: 66, super: 148 }, SUPER_LEVEL = 2;
// What each way of playing pays back in the long run, in percent. Measured with sim.js.
const RETURNS = { play: 98, extra: 95, only: 97, free: 97, super: 97 };

function pick(list, rand, w = x => x[1]) {
  let t = rand() * list.reduce((a, x) => a + w(x), 0);
  for (const x of list) if ((t -= w(x)) < 0) return x;
  return list[list.length - 1];
}
function shuffle(list, rand) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

let nextId = 1;
// A cell keeps its id while it falls, so the page can follow it. `level` is the smallest fish still swimming.
const cell = (s, rest) => ({ id: nextId++, s, ...rest });
function newFish(mode, rand, level = 0) {
  const kind = FISH.indexOf(pick(FISH, rand, f => mode === 'free' ? f[3] : f[2]));
  return fishOf(Math.max(kind, level));
}
const fishOf = kind => cell('fish', { kind, v: FISH[kind][1] });
function newSkipper(mode, rand) {
  return rand() < GOLD[mode] ? cell('skipper', { gold: true, by: pick(MULTS, rand)[0] }) : cell('skipper');
}
function newCell(mode, rand, { extra, level, noLight } = {}) {
  const pool = Object.entries(WEIGHTS[mode]).filter(x => !(noLight && x[0] === 'light'));
  const s = pick(pool, rand, x => x[0] === 'light' && extra ? x[1] * EXTRA.light : x[1])[0];
  return s === 'fish' ? newFish(mode, rand, level) : s === 'skipper' ? newSkipper(mode, rand) : cell(s);
}

// A grid is a list of columns, each from the top down.
const copy = grid => grid.map(col => [...col]);
const find = (grid, test) => grid.flatMap((col, c) => col.map((x, r) => ({ c, r, x })).filter(o => test(o.x)));
const all = (grid, s) => find(grid, x => x.s === s);
const plain = x => x.s in PAY && x.s !== 'fish' || x.s === 'water';

// At most one lighthouse in a column.
function fillColumn(col, mode, rand, ctx) {
  while (col.length < ROWS) col.unshift(newCell(mode, rand, { ...ctx, noLight: col.some(x => x.s === 'light') }));
  return col;
}
const newGrid = (mode, rand, ctx) => Array.from({ length: COLS }, () => fillColumn([], mode, rand, ctx));

// Blocks of 5 or more of `s` that touch up, down or sideways. Skippers stand in for anything but fish.
function blocks(grid, s) {
  const fits = (c, r) => grid[c]?.[r] && (grid[c][r].s === s || s !== 'fish' && grid[c][r].s === 'skipper');
  const seen = new Set(), found = [];
  for (let c = 0; c < COLS; c++) for (let r = 0; r < ROWS; r++) {
    if (grid[c][r].s !== s || seen.has(c * ROWS + r)) continue;
    const cells = [], stack = [[c, r]], mine = new Set([c * ROWS + r]);
    while (stack.length) {
      const [x, y] = stack.pop();
      cells.push([x, y]);
      if (grid[x][y].s === s) seen.add(x * ROWS + y);
      for (const [a, b] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
        if (fits(a, b) && !mine.has(a * ROWS + b)) { mine.add(a * ROWS + b); stack.push([a, b]); }
      }
    }
    if (cells.length >= 5) found.push({ s, cells, amount: PAY[s][bucket(cells.length)] });
  }
  return found;
}
const KINDS = Object.keys(PAY).filter(s => s !== 'fish');
const evaluate = grid => KINDS.flatMap(s => blocks(grid, s));

// Swaps `n` plain symbols for what `make` returns, and says where.
function swap(grid, n, make, rand) {
  const free = shuffle(find(grid, plain), rand).slice(0, n);
  free.forEach(({ c, r }) => { grid[c][r] = make(); });
  return free.map(({ c, r }) => [c, r]);
}
const between = (a, b, rand) => a + Math.floor(rand() * (b - a + 1));

// Settles one spin. ctx: { extra, level }.
function playSpin(mode, rand, ctx = {}) {
  const level = ctx.level || 0, steps = [];
  let grid = newGrid(mode, rand, ctx), won = 0, swept = 0, tide = 0, rescued = false;
  const step = (type, more) => steps.push({ type, grid: copy(grid), won, swept, ...more });
  const fish = () => newFish(mode, rand, level);
  step('land');
  while (true) {
    const wins = mode === 'only' ? [] : evaluate(grid);
    if (wins.length) {
      const total = wins.reduce((a, w) => a + w.amount, 0), kinds = new Set(wins.map(w => w.s));
      const hit = new Set(wins.flatMap(w => w.cells.map(([c, r]) => c + ',' + r)));
      const gone = [], turned = [];
      won += total;
      find(grid, x => kinds.has(x.s)).forEach(({ c, r }) => {
        const inWin = hit.has(c + ',' + r);
        if (inWin) swept++;
        if (!inWin && rand() < TURN[mode]) turned.push([c, r]); else gone.push([c, r]);
      });
      turned.forEach(([c, r]) => { grid[c][r] = fish(); });
      step('win', { wins, total, gone, turned });
      gone.forEach(([c, r]) => { grid[c][r] = null; });
      grid = grid.map(col => fillColumn(col.filter(Boolean), mode, rand, ctx));
      step('fall');
      continue;
    }
    // The tide: the more is won in one spin, the more it brings in.
    if (tide < TIDE.length && swept >= TIDE[tide][0]) {
      const what = TIDE[tide++][1];
      const cells = swap(grid, what === 'shoal' ? between(3, 5, rand) : 1,
        () => what === 'shoal' ? fish() : what === 'bait' ? cell('bait') : newSkipper(mode, rand), rand);
      step('tide', { what, cells });
      continue;
    }
    if (rescued) break;
    rescued = true;
    // The beam: one or two lighthouses may light up enough others to start the free games.
    const lit = all(grid, 'light').length;
    if (lit && lit < 3 && rand() < BEAM) step('beam', { cells: swap(grid, 3 - lit + (rand() < .15 ? 1 : 0), () => cell('light'), rand) });
    // Rescues: a skipper with nothing to catch may cast a net, and fish with no skipper may be given one.
    const aboard = all(grid, 'skipper').length, swimming = all(grid, 'fish').length;
    if (aboard && !swimming && rand() < NET[mode]) step('net', { cells: swap(grid, between(3, 5, rand), fish, rand) });
    else if (!aboard && swimming && rand() < CLIMB[mode]) step('climb', { cells: swap(grid, 1, () => newSkipper(mode, rand), rand) });
    // round again, because a new skipper can complete a block
  }
  const shoals = blocks(grid, 'fish');
  if (shoals.length) {
    const total = shoals.reduce((a, w) => a + w.amount, 0);
    won += total;
    step('shoal', { wins: shoals, total });
  }
  // What the skippers haul in: each one takes every fish in view.
  const crew = all(grid, 'skipper'), catchable = all(grid, 'fish'), lights = all(grid, 'light').length;
  let caught = 0;
  if (crew.length && catchable.length) {
    const buckets = all(grid, 'bait');
    if (buckets.length) {
      const raised = catchable.map(({ c, r, x }) => {
        const by = buckets.reduce(a => a + between(1, 5, rand), 0);
        grid[c][r] = { ...x, v: x.v + by };
        return { c, r, by, v: x.v + by };
      });
      step('bait', { raised, buckets: buckets.map(({ c, r }) => [c, r]) });
    }
    const sum = all(grid, 'fish').reduce((a, o) => a + o.x.v, 0);
    const hauls = crew.map(({ c, r, x }) => ({ c, r, gold: !!x.gold, by: x.by || 1, amount: sum * (x.by || 1) }));
    caught = hauls.reduce((a, h) => a + h.amount, 0);
    won += caught;
    step('catch', { hauls, sum, total: caught, fish: all(grid, 'fish').map(({ c, r }) => [c, r]) });
  }
  return { mode, steps, grid, won: Math.min(CAP, round(won)), caught, lights, spins: FREE[Math.min(6, lights)] || 0, skippers: crew.length, swept };
}
const round = x => Math.round(x * 100) / 100;

// Free games. Every fourth skipper retires the smallest fish and adds five spins.
const newFree = (spins, level = 0) => ({ spins, left: spins, level, crew: 0, won: 0, played: 0 });
function freeStep(b, spin) {
  const win = round(Math.min(spin.won, CAP - b.won)), up = [];
  b.left--;
  b.played++;
  b.won = round(b.won + win);
  for (let i = 0; i < spin.skippers; i++) {
    if (b.level >= TOP_LEVEL) break;
    if (++b.crew < CREW) continue;
    b.crew = 0;
    b.level++;
    b.left += MORE;
    up.push(b.level);
  }
  if (b.won >= CAP) b.left = 0;
  return { win, up };
}

// The harbour pots. Any ordinary spin may ring the bell; three matching barrels win that pot. The pots grow with every spin.
const POTS = [['dinghy', 10, .002, 80], ['trawler', 50, .002, 17.5], ['liner', 500, .001, 2.5]];
const BELL = 1 / 800, BARRELS = 12;
// The winner is drawn first, then the order in which barrels show their boats: the winner is the first to three.
function newBarrels(rand) {
  const win = POTS.indexOf(pick(POTS, rand, p => p[3])), others = [0, 1, 2].filter(i => i !== win);
  const before = [win, win, ...others.flatMap(i => Array(between(0, 2, rand)).fill(i))];
  const order = [...shuffle(before, rand), win], rest = [0, 1, 2].flatMap(i => Array(4 - order.filter(x => x === i).length).fill(i));
  return { win, order, rest: shuffle(rest, rand) };
}

// The card gamble: red or black doubles, the right suit pays four times. No edge either way.
const SUITS = ['hearts', 'diamonds', 'clubs', 'spades'], GAMBLE_ROUNDS = 5;
function gamble(guess, rand) {
  const suit = SUITS[Math.floor(rand() * 4)], colour = suit === 'hearts' || suit === 'diamonds' ? 'red' : 'black';
  return { suit, colour, times: guess === suit ? 4 : guess === colour ? 2 : 0 };
}

if (typeof module === 'object') {
  module.exports = { COLS, ROWS, CAP, BETS, SIZES, PAY, FISH, TOP_LEVEL, WEIGHTS, MULTS, TIDE, FREE, CREW, MORE, EXTRA, ONLY_COST, BUY, SUPER_LEVEL, RETURNS,
    pick, shuffle, cell, fishOf, blocks, evaluate, playSpin, newFree, freeStep, POTS, BELL, BARRELS, newBarrels, SUITS, GAMBLE_ROUNDS, gamble, all };
}
