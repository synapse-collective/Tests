// Herring Rush rules and maths. No DOM in here, so Node can test and simulate it.
//
// A spin is settled in one go by playSpin(), which returns the steps the page then acts out:
//   land, open, win, fall, tide, rush, beam, keg, climb, net, giant, shoal, bait, catch, cast.
// Every amount is a multiple of the bet.
const COLS = 6, ROWS = 5, CAP = 10000;
const BETS = [20, 40, 100, 200, 400, 1000, 2000];

// Pays for blocks of 5, 6, 7, 8 to 9, 10 to 11, and 12 or more.
const SIZES = ['5', '6', '7', '8-9', '10-11', '12+'];
const PAY = {
  puffin:  [1, 2, 4, 8, 30, 150],
  lobster: [.6, 1, 2, 5, 15, 80],
  reel:    [.4, .7, 1.4, 3, 8, 40],
  ring:    [.3, .5, 1, 2, 5, 25],
  ace:     [.25, .4, .7, 1.2, 3, 15],
  king:    [.2, .3, .5, 1, 2.5, 12],
  queen:   [.2, .3, .4, .8, 2, 10],
  fish:    [.5, 1, 2, 5, 15, 50]
};
const KINDS = Object.keys(PAY).filter(s => s !== 'fish');
const bucket = n => n >= 12 ? 5 : n >= 10 ? 4 : n >= 8 ? 3 : n - 5;

// [name, value as a multiple of the bet, how often on ordinary spins, how often in free games]
const FISH = [
  ['sprat', 1, 760, 720], ['herring', 2, 160, 200], ['mackerel', 5, 26, 50], ['bass', 10, 5, 13],
  ['cod', 15, 3, 6], ['salmon', 25, 1.2, 2.6], ['tuna', 50, .45, 1.1], ['king', 1000, .02, .03]];
const TOP_LEVEL = 6; // at the top every fish is a 50x tuna, or the king

// How often each symbol lands, by way of playing.
const WEIGHTS = {
  base: { puffin: 7, lobster: 9, reel: 11, ring: 13, ace: 16, king: 18, queen: 20, fish: 4, skipper: .1, light: .75 },
  free: { puffin: 7, lobster: 9, reel: 11, ring: 13, ace: 16, king: 18, queen: 20, fish: 5, skipper: .235, bait: .3 },
  only: { water: 77, fish: 14, skipper: 1.35, light: 1.46 }
};
const CLUMP = { base: .09, free: .1, only: 0 }; // how often a symbol lands as a copy of the one below it or beside it
const GOLD = { base: .05, free: .1, only: .08 };                         // how many skippers are golden
const MULTS = [[2, 50], [3, 28], [5, 15], [10, 7]];                      // what a golden skipper multiplies by
const TURN = { base: .06, free: .05 };                                    // swept copies that turn into fish
const TIDE = [[15, 'shoal'], [24, 'bait'], [36, 'skipper']];             // symbols won in one spin that raise the tide
const BEAM = .0028, CLIMB = { base: 0, free: .036, only: .03 }, NET = { base: .3, free: .45, only: .5 };
// A giant tuna, two squares by two, may surface once a skipper is aboard. [value, how often]
const GIANT = { base: .028, free: .024, only: .02 }, GIANTS = [[10, 48], [15, 28], [25, 16], [50, 7], [100, 1]];
const CAST = { base: .005, free: 0, only: 0 }; // with fish in view and no skipper aboard, Mags may catch the best one from the quay
const QUIET = 18; // ordinary spins without a catch before she is sure to cast at the first fish in view
const RUSH = { base: .003, free: 0, only: 0 }, RUSH_FISH = [6, 9], LAST_FISH = [4, 6]; // a herring rush fills this many squares with fish and brings a skipper. The last game of a free round always has one
const SHELL = { base: .035, free: 0, only: 0 }, SHELLS = [6, 9], PEARLS = .15; // so often this many mystery shells land, which all open to the same symbol, now and then to fish
const PATIENCE = 4; // free games without a skipper before one is sure to climb aboard
const LAMP = 100; // lighthouses that fill the lamp, which then starts free games
const FREE = { 3: 10, 4: 15, 5: 20, 6: 30 }, CREW = 4, MORE = 5;

// Before the free games one of three bottles is opened. [id, how often, ...]
const BOTTLES = [['games', 30], ['head', 24], ['bait', 20], ['crew', 14], ['skippers', 12]];
const BOTTLE_GAMES = 5, BOTTLE_CREW = 3, BOTTLE_MORE = { bait: 4, skipper: 1.25 };
// The powder keg, in free games: every winning block with a 2 by 2 square in it adds a stick, up to KEG. The next spin
// with a skipper aboard sets it off, and each stick turns two symbols into fish.
const KEG = 5, KEG_FISH = 2;

// The sky over a trip turns once for each time the fish grow: sunset, storm, northern lights. Big trips start in the storm.
// From the storm on, lightning may strike and turn a few symbols into fish. [fewest, most]
const skyOf = (b, level = b.level) => Math.min(2, Math.max(0, level - (b.from || 0) + (b.from ? 1 : 0)));
const BOLT = .15, BOLT_FISH = [2, 4];

// Other ways to stake. The extra bet makes lighthouses more common; Fish only plays on open water.
const EXTRA = { cost: 1.5, light: 1.68 }, ONLY_COST = 4.4;
const BUY = { free: 75, super: 205 }, SUPER_LEVEL = 2;
// What each way of playing pays back in the long run, in percent. Measured with sim.js.
const RETURNS = { play: 98, extra: 97, only: 95, free: 97, super: 97 };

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
// What can land, by way of playing and what is changed by the extra bet, a bottle or a lighthouse already in the column.
const pools = {};
const pool = (mode, light, bait, skipper) => pools[[mode, light, bait, skipper]] ||= Object.entries(WEIGHTS[mode]).map(([s, w]) => [s, w * ({ light, bait, skipper }[s] ?? 1)]);
function newCell(mode, rand, { extra, level, noLight, perk } = {}, beside = []) {
  const s = pick(pool(mode, noLight ? 0 : extra ? EXTRA.light : 1, perk === 'bait' ? BOTTLE_MORE.bait : 1, perk === 'skippers' ? BOTTLE_MORE.skipper : 1), rand)[0];
  if (s === 'fish') return newFish(mode, rand, level);
  if (s === 'skipper') return newSkipper(mode, rand);
  if (KINDS.includes(s) && rand() < CLUMP[mode]) {
    const x = beside[Math.floor(rand() * beside.length)];
    if (x && KINDS.includes(x.s)) return cell(x.s);
  }
  return cell(s);
}

// A grid is a list of columns, each from the top down.
const copy = grid => grid.map(col => [...col]);
const find = (grid, test) => grid.flatMap((col, c) => col.map((x, r) => ({ c, r, x })).filter(o => test(o.x)));
const all = (grid, s) => find(grid, x => x.s === s);
const plain = x => x.s in PAY && x.s !== 'fish' || x.s === 'water';

// At most one lighthouse in a column.
function fillColumn(col, mode, rand, ctx, left) {
  while (col.length < ROWS) {
    const beside = [col[0], left?.[ROWS - 1 - col.length]].filter(Boolean);
    col.unshift(newCell(mode, rand, { ...ctx, noLight: col.some(x => x.s === 'light') }, beside));
  }
  return col;
}
// Tops up every column, from the left.
const fill = (grid, mode, rand, ctx) => grid.reduce((done, col) => [...done, fillColumn(col, mode, rand, ctx, done.at(-1))], []);
const newGrid = (mode, rand, ctx) => fill(Array.from({ length: COLS }, () => []), mode, rand, ctx);

// Blocks of 5 or more of `s` that touch up, down or sideways. Skippers stand in for anything but fish.
function blocks(grid, s) {
  const is = (c, r) => grid[c][r].s === s || s === 'fish' && grid[c][r].s === 'body';
  const fits = (c, r) => grid[c]?.[r] && (is(c, r) || s !== 'fish' && grid[c][r].s === 'skipper');
  const seen = new Set(), found = [];
  for (let c = 0; c < COLS; c++) for (let r = 0; r < ROWS; r++) {
    if (grid[c][r].s !== s || seen.has(c * ROWS + r)) continue;
    const cells = [], stack = [[c, r]], mine = new Set([c * ROWS + r]);
    while (stack.length) {
      const [x, y] = stack.pop();
      cells.push([x, y]);
      if (is(x, y)) seen.add(x * ROWS + y);
      for (const [a, b] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
        if (fits(a, b) && !mine.has(a * ROWS + b)) { mine.add(a * ROWS + b); stack.push([a, b]); }
      }
    }
    if (cells.length >= 5) found.push({ s, cells, amount: PAY[s][bucket(cells.length)] });
  }
  return found;
}
const evaluate = grid => KINDS.flatMap(s => blocks(grid, s));

// Swaps `n` plain symbols for what `make` returns, and says where.
function swap(grid, n, make, rand) {
  const free = shuffle(find(grid, plain), rand).slice(0, n);
  free.forEach(({ c, r }) => { grid[c][r] = make(); });
  return free.map(({ c, r }) => [c, r]);
}
// The two by two squares, by their top left corner, that hold nothing but plain symbols.
const plainSquares = grid => find(grid, plain).filter(({ c, r }) => [[1, 0], [0, 1], [1, 1]].every(([x, y]) => grid[c + x]?.[r + y] && plain(grid[c + x][r + y]))).map(({ c, r }) => [c, r]);
const between = (a, b, rand) => a + Math.floor(rand() * (b - a + 1));

const hasSquare = cells => { const has = new Set(cells.map(String)); return cells.some(([c, r]) => has.has(`${c + 1},${r}`) && has.has(`${c},${r + 1}`) && has.has(`${c + 1},${r + 1}`)); };

// Settles one spin. ctx: { extra, level, perk, keg }.
function playSpin(mode, rand, ctx = {}) {
  const level = ctx.level || 0, steps = [];
  let grid = newGrid(mode, rand, ctx), won = 0, swept = 0, tide = 0, rescued = false, keg = ctx.keg || 0;
  const sure = mode === 'free' && ctx.dry >= PATIENCE;
  const step = (type, more) => steps.push({ type, grid: copy(grid), won, swept, ...more });
  const fish = () => newFish(mode, rand, level);
  // Mystery shells land with the rest, then open together.
  const inside = rand() < SHELL[mode] ? rand() < PEARLS ? 'fish' : KINDS[Math.floor(rand() * KINDS.length)] : null;
  const shells = inside ? swap(grid, between(...SHELLS, rand), () => cell('shell'), rand) : [];
  step('land');
  if (inside) {
    shells.forEach(([c, r]) => { grid[c][r] = inside === 'fish' ? fish() : cell(inside); });
    step('open', { cells: shells, what: inside });
  }
  while (true) {
    const wins = mode === 'only' ? [] : evaluate(grid);
    if (wins.length) {
      const total = wins.reduce((a, w) => a + w.amount, 0), kinds = new Set(wins.map(w => w.s));
      const hit = new Set(wins.flatMap(w => w.cells.map(([c, r]) => c + ',' + r)));
      const gone = [], turned = [];
      won += total;
      if (mode === 'free') keg = Math.min(KEG, keg + wins.filter(w => hasSquare(w.cells)).length);
      find(grid, x => kinds.has(x.s)).forEach(({ c, r }) => {
        const inWin = hit.has(c + ',' + r);
        if (inWin) swept++;
        if (!inWin && rand() < TURN[mode]) turned.push([c, r]); else gone.push([c, r]);
      });
      turned.forEach(([c, r]) => { grid[c][r] = fish(); });
      step('win', { wins, total, gone, turned, keg });
      gone.forEach(([c, r]) => { grid[c][r] = null; });
      grid = fill(grid.map(col => col.filter(Boolean)), mode, rand, ctx);
      step('fall');
      continue;
    }
    // The tide: the more is won in one spin, the more it brings in.
    if (tide < TIDE.length && swept >= TIDE[tide][0]) {
      const what = TIDE[tide++][1];
      const cells = swap(grid, what === 'shoal' ? between(2, 4, rand) : 1,
        () => what === 'shoal' ? fish() : what === 'bait' ? cell('bait') : newSkipper(mode, rand), rand);
      step('tide', { what, cells });
      continue;
    }
    if (rescued) break;
    rescued = true;
    // The herring rush: a shoal storms in with a skipper behind it.
    const last = mode === 'free' && ctx.left === 1 && !ctx.ended;
    if (last || rand() < RUSH[mode]) {
      const cells = swap(grid, between(...(last ? LAST_FISH : RUSH_FISH), rand), fish, rand);
      const who = last && all(grid, 'skipper').length ? [] : swap(grid, 1, () => newSkipper(mode, rand), rand);
      step('rush', { cells, who });
    }
    // The beam: one or two lighthouses may light up enough others to start the free games.
    const lit = all(grid, 'light').length;
    if (lit && lit < 3 && rand() < BEAM) step('beam', { cells: swap(grid, 3 - lit + (rand() < .15 ? 1 : 0), () => cell('light'), rand) });
    if (mode === 'free' && skyOf(ctx) && rand() < BOLT) step('bolt', { cells: swap(grid, between(...BOLT_FISH, rand), fish, rand) });
    if (keg && all(grid, 'skipper').length) {
      const sticks = keg;
      keg = 0;
      step('keg', { sticks, cells: swap(grid, sticks * KEG_FISH, fish, rand) });
    }
    // Rescues: a skipper with nothing to catch may cast a net, and fish with no skipper may be given one.
    const aboard = all(grid, 'skipper').length, swimming = all(grid, 'fish').length;
    if (aboard && !swimming && rand() < NET[mode]) step('net', { cells: swap(grid, between(3, 5, rand), fish, rand) });
    else if (!aboard && swimming && (sure || rand() < CLIMB[mode])) step('climb', { cells: swap(grid, 1, () => newSkipper(mode, rand), rand) });
    // round again, because a new skipper can complete a block
  }
  // The giant swims as one fish in its top left square. Its other three squares are only its body, which counts towards a shoal.
  const room = all(grid, 'skipper').length && rand() < GIANT[mode] ? plainSquares(grid) : [];
  if (room.length) {
    const [c, r] = room[Math.floor(rand() * room.length)], v = Math.max(pick(GIANTS, rand)[0], FISH[level][1]);
    grid[c][r] = cell('fish', { kind: TOP_LEVEL, v, giant: true });
    for (const [x, y] of [[1, 0], [0, 1], [1, 1]]) grid[c + x][r + y] = cell('body');
    step('giant', { cells: [[c, r]] });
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
  if (!crew.length && catchable.length && (mode === 'base' && ctx.quiet >= QUIET || rand() < CAST[mode])) {
    const best = catchable.reduce((a, o) => o.x.v > a.x.v ? o : a);
    won += best.x.v;
    step('cast', { at: [best.c, best.r], total: best.x.v });
  }
  return { mode, steps, grid, won: Math.min(CAP, round(won)), caught, lights, spins: FREE[Math.min(6, lights)] || 0, skippers: crew.length, swept, keg, last: mode === 'free' && ctx.left === 1 };
}
const round = x => Math.round(x * 100) / 100;

// Did Mags land anything on this spin?
const caughtOne = result => result.steps.some(x => x.type === 'catch' || x.type === 'cast');
// The lamp keeps the lighthouses of ordinary spins that did not start free games by themselves.
function fillLamp(oil, spin) {
  if (spin.mode !== 'base' || spin.spins) return { oil, full: false };
  const now = oil + spin.lights;
  return now >= LAMP ? { oil: now - LAMP, full: true } : { oil: now, full: false };
}

// Free games. Every fourth skipper retires the smallest fish and adds five spins.
const newFree = (spins, level = 0, perk = null) => {
  const n = spins + (perk === 'games' ? BOTTLE_GAMES : 0);
  return { spins: n, left: n, from: level, level: level + (perk === 'head' ? 1 : 0), crew: 0, won: 0, played: 0, perk, keg: 0, dry: 0 };
};
const crewOf = b => b.perk === 'crew' ? BOTTLE_CREW : CREW;
// What the opened bottle holds, and what was in the other two.
function newBottles(rand) {
  const win = pick(BOTTLES, rand)[0];
  return { win, rest: shuffle(BOTTLES.map(x => x[0]).filter(x => x !== win), rand).slice(0, 2) };
}
function freeStep(b, spin) {
  const win = round(Math.min(spin.won, CAP - b.won)), up = [];
  b.left--;
  b.keg = spin.keg || 0;
  b.played++;
  b.dry = spin.skippers ? 0 : (b.dry || 0) + 1;
  b.won = round(b.won + win);
  for (let i = 0; i < spin.skippers; i++) {
    if (b.level >= TOP_LEVEL) break;
    if (++b.crew < crewOf(b)) continue;
    b.crew = 0;
    b.level++;
    b.left += MORE;
    up.push(b.level);
  }
  if (b.won >= CAP) b.left = 0;
  b.ended ||= !!spin.last;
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
  module.exports = { COLS, ROWS, CAP, BETS, SIZES, PAY, FISH, TOP_LEVEL, WEIGHTS, MULTS, TIDE, FREE, PATIENCE, CAST, QUIET, caughtOne, RUSH, RUSH_FISH, LAST_FISH, SHELL, SHELLS, GIANT, GIANTS, LAMP, fillLamp, CREW, MORE, EXTRA, ONLY_COST, BUY, SUPER_LEVEL, RETURNS,
    pick, shuffle, cell, fishOf, blocks, evaluate, playSpin, newFree, freeStep, newBottles, crewOf, BOTTLES, KEG, KEG_FISH, skyOf, BOLT, BOLT_FISH, hasSquare, POTS, BELL, BARRELS, newBarrels, SUITS, GAMBLE_ROUNDS, gamble, all };
}
