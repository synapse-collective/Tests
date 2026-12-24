// Run with: node --test
const test = require('node:test');
const assert = require('node:assert');
const m = require('./math.js');

const seeded = seed => () => {
  seed = (seed + 0x6D2B79F5) | 0;
  let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
  t ^= t + Math.imul(t ^ t >>> 7, 61 | t);
  return ((t ^ t >>> 14) >>> 0) / 4294967296;
};
const close = (a, b, why = '') => assert.ok(Math.abs(a - b) < .006, `${a} != ${b} ${why}`);
// A grid (columns of cells) from five rows of letters: Q K A O(ring) R(reel) L(lobster) P(puffin) S(skipper) F(sprat) H(lighthouse).
const NAMES = { Q: 'queen', K: 'king', A: 'ace', O: 'ring', R: 'reel', L: 'lobster', P: 'puffin', S: 'skipper', H: 'light' };
const grid = rows => Array.from({ length: m.COLS }, (_, c) => rows.map(r => r[c] === 'F' ? m.fishOf(0) : m.cell(NAMES[r[c]])));

test('five touching symbols pay, four do not, and corners do not count as touching', () => {
  assert.deepStrictEqual(m.evaluate(grid(['QQKAOR', 'QQAOKL', 'KAOKAP', 'AOKAOK', 'OKAOKA'])), []);
  const wins = m.evaluate(grid(['QQKAOR', 'QQQOKL', 'KAOKAP', 'AOKAOK', 'OKAOKA']));
  assert.strictEqual(wins.length, 1);
  assert.strictEqual(wins[0].s, 'queen');
  assert.strictEqual(wins[0].cells.length, 5);
  assert.strictEqual(wins[0].amount, m.PAY.queen[0]);
});
test('a skipper completes a block, and can serve two blocks at once', () => {
  const wins = m.evaluate(grid(['QQKAOR', 'QQSAAL', 'KROAAP', 'AOKOKO', 'OKAKOK']));
  assert.deepStrictEqual(wins.map(w => w.s).sort(), ['ace', 'queen']);
});
test('bigger blocks never pay less, and every pay is whole coins at every bet', () => {
  for (const [s, pays] of Object.entries(m.PAY)) {
    assert.strictEqual(pays.length, m.SIZES.length);
    pays.forEach((p, i) => {
      if (i) assert.ok(p > pays[i - 1], s);
      m.BETS.forEach(b => assert.ok(Number.isInteger(Math.round(p * b * 1e6) / 1e6), `${s} ${p} at ${b}`));
    });
  }
});

for (const [mode, ctx] of [['base', {}], ['base', { extra: true }], ['only', {}], ['free', { level: 0 }], ['free', { level: 4 }]]) {
  test(`${mode} ${JSON.stringify(ctx)}: every step adds up`, () => {
    const rand = seeded(7);
    for (let i = 0; i < 6000; i++) {
      const s = m.playSpin(mode, rand, ctx);
      let paid = 0;
      for (const x of s.steps) {
        assert.strictEqual(x.grid.length, m.COLS);
        x.grid.forEach(col => { assert.strictEqual(col.length, m.ROWS); assert.ok(col.every(Boolean)); });
        const ids = x.grid.flat().map(y => y.id);
        assert.strictEqual(new Set(ids).size, ids.length, 'no cell twice');
        if (x.type === 'win' || x.type === 'shoal' || x.type === 'catch' || x.type === 'cast') paid += x.total;
        if (x.type === 'catch') close(x.total, x.hauls.length ? x.hauls.reduce((a, h) => a + x.sum * h.by, 0) : 0, 'each skipper takes the lot');
      }
      close(s.won, Math.min(m.CAP, paid));
      assert.strictEqual(m.evaluate(s.grid).length, 0, 'nothing left unpaid');
      if (mode === 'free') {
        assert.strictEqual(s.lights, 0);
        assert.ok(m.all(s.grid, 'fish').every(o => o.x.kind >= ctx.level));
      }
      const crew = m.all(s.grid, 'skipper').length, fish = m.all(s.grid, 'fish').length;
      assert.strictEqual(crew > 0 && fish > 0, s.caught > 0, 'a skipper with fish in view always catches');
      assert.strictEqual(s.spins, s.lights >= 3 ? m.FREE[Math.min(6, s.lights)] : 0);
    }
  });
}
test('every fourth skipper makes the smallest fish bigger and adds five games, up to the top', () => {
  const b = m.newFree(10), up = n => m.freeStep(b, { won: 1, skippers: n }).up;
  assert.deepStrictEqual(up(3), []);
  assert.deepStrictEqual(up(1), [1]);
  assert.strictEqual(b.left, 13);
  assert.deepStrictEqual(up(9), [2, 3]);
  assert.strictEqual(b.crew, 1);
  up(30);
  assert.strictEqual(b.level, m.TOP_LEVEL);
  close(b.won, 4);
});
test('the bottle holds one of the five upgrades, about as often as its weight says, and the other two differ', () => {
  const rand = seeded(11), n = {}, all = m.BOTTLES.reduce((a, x) => a + x[1], 0);
  for (let i = 0; i < 20000; i++) {
    const { win, rest } = m.newBottles(rand);
    n[win] = (n[win] || 0) + 1;
    assert.strictEqual(new Set([win, ...rest]).size, 3);
  }
  m.BOTTLES.forEach(([id, w]) => assert.ok(Math.abs(n[id] / 20000 - w / all) < .02, id));
  assert.strictEqual(m.newFree(10, 0, 'games').left, 15);
  assert.strictEqual(m.newFree(10, 0, 'head').level, 1);
  const b = m.newFree(10, 0, 'crew');
  assert.deepStrictEqual(m.freeStep(b, { won: 0, skippers: 3 }).up, [1]);
});
test('the keg gains a stick from each square block and only goes up with a skipper aboard', () => {
  assert.ok(m.hasSquare([[0, 0], [0, 1], [1, 0], [1, 1], [2, 1]]));
  assert.ok(!m.hasSquare([[0, 0], [0, 1], [0, 2], [0, 3], [1, 3]]));
  const rand = seeded(13);
  let bangs = 0;
  for (let i = 0; i < 16000; i++) {
    const before = i % 4, s = m.playSpin('free', rand, { level: 1, keg: before });
    let sticks = before;
    for (const x of s.steps) {
      if (x.type === 'win') { sticks = Math.min(m.KEG, sticks + x.wins.filter(w => m.hasSquare(w.cells)).length); assert.strictEqual(x.keg, sticks); }
      if (x.type !== 'keg') continue;
      bangs++;
      assert.strictEqual(x.sticks, sticks);
      assert.ok(x.cells.length <= sticks * m.KEG_FISH);
      assert.ok(m.all(x.grid, 'skipper').length, 'a skipper is aboard');
      x.cells.forEach(([c, r]) => assert.strictEqual(x.grid[c][r].s, 'fish'));
      sticks = 0;
    }
    assert.strictEqual(s.keg, sticks);
  }
  assert.ok(bangs > 500);
});
test('a round stops at the most it can pay', () => {
  const b = m.newFree(10);
  m.freeStep(b, { won: m.CAP - 1, skippers: 0 });
  assert.strictEqual(m.freeStep(b, { won: 50, skippers: 0 }).win, 1);
  assert.strictEqual(b.left, 0);
});
test('the winning pot is the first to three barrels, and all twelve barrels are used', () => {
  const rand = seeded(3);
  for (let i = 0; i < 3000; i++) {
    const { win, order, rest } = m.newBarrels(rand), n = [0, 0, 0];
    order.forEach((p, k) => { n[p]++; assert.strictEqual(n[p] === 3, k === order.length - 1); });
    assert.strictEqual(order[order.length - 1], win);
    assert.strictEqual(order.length + rest.length, m.BARRELS);
  }
});
test('the gamble is even', () => {
  const rand = seeded(5);
  for (const g of ['red', 'black', ...m.SUITS]) {
    let back = 0;
    for (let i = 0; i < 40000; i++) back += m.gamble(g, rand).times;
    assert.ok(Math.abs(back / 40000 - 1) < .04, `${g} ${back / 40000}`);
  }
});
test('the returns on the rules page are filled in and below 100%', () => {
  for (const [way, r] of Object.entries(m.RETURNS)) assert.ok(r > 90 && r < 100, `${way} ${r}`);
});

test('the lamp keeps lighthouses, and starts free games once it is full', () => {
  const spin = (lights, spins = 0, mode = 'base') => ({ mode, lights, spins });
  assert.deepStrictEqual(m.fillLamp(5, spin(2)), { oil: 7, full: false });
  assert.deepStrictEqual(m.fillLamp(m.LAMP - 1, spin(2)), { oil: 1, full: true });
  // a spin that starts free games by itself keeps its lighthouses, and Fish only never fills the lamp
  assert.deepStrictEqual(m.fillLamp(m.LAMP - 1, spin(3, 10)), { oil: m.LAMP - 1, full: false });
  assert.deepStrictEqual(m.fillLamp(m.LAMP - 1, spin(2, 0, 'only')), { oil: m.LAMP - 1, full: false });
});

test('after four free games without a skipper, one is sure to come once a fish is in view', () => {
  const rand = seeded(8);
  let seen = 0;
  for (let i = 0; i < 400; i++) {
    const spin = m.playSpin('free', rand, { dry: m.PATIENCE });
    if (spin.skippers) seen++;
    else assert.ok(!spin.grid.flat().some(x => x.s === 'fish'));
  }
  assert.ok(seen > 300, seen);
  const b = m.newFree(10);
  m.freeStep(b, { won: 0, skippers: 0 });
  m.freeStep(b, { won: 0, skippers: 0 });
  assert.strictEqual(b.dry, 2);
  m.freeStep(b, { won: 0, skippers: 1 });
  assert.strictEqual(b.dry, 0);
});
test('the giant only comes with a skipper aboard, covers four plain squares, and is one fish to catch', () => {
  const rand = seeded(5);
  let seen = 0;
  for (const mode of ['base', 'free', 'only']) for (let i = 0; i < 60000; i++) {
    const s = m.playSpin(mode, rand, { level: mode === 'free' ? 2 : 0 }), at = s.steps.findIndex(x => x.type === 'giant');
    if (at < 0) { assert.strictEqual(m.all(s.grid, 'body').length, 0); continue; }
    seen++;
    const before = s.steps[at - 1].grid, [c, r] = s.steps[at].cells[0], now = s.steps[at].grid;
    for (const [x, y] of [[c, r], [c + 1, r], [c, r + 1], [c + 1, r + 1]]) assert.ok(before[x][y].s in m.PAY && before[x][y].s !== 'fish' || before[x][y].s === 'water');
    assert.ok(now[c][r].giant && now[c][r].v >= 10 && now[c][r].v <= 100);
    assert.strictEqual(m.all(now, 'body').length, 3);
    assert.ok(m.all(s.grid, 'skipper').length > 0);
    const haul = s.steps.find(x => x.type === 'catch');
    assert.strictEqual(haul.fish.filter(f => String(f) === String([c, r])).length, 1);
  }
  assert.ok(seen > 100, `${seen} giants`);
});
test('a giant counts as four squares of a shoal', () => {
  const grid = m.playSpin('base', seeded(1)).steps[0].grid.map(col => col.map(() => m.cell('water')));
  grid[0][0] = m.cell('fish', { kind: 6, v: 10, giant: true });
  for (const [c, r] of [[1, 0], [0, 1], [1, 1]]) grid[c][r] = m.cell('body');
  assert.strictEqual(m.blocks(grid, 'fish').length, 0);
  grid[2][0] = m.fishOf(0);
  assert.strictEqual(m.blocks(grid, 'fish')[0].cells.length, 5);
});
test('a herring rush always brings a catch', () => {
  const rand = seeded(13);
  let seen = 0;
  for (let i = 0; i < 40000; i++) {
    const s = m.playSpin('base', rand), x = s.steps.find(y => y.type === 'rush');
    if (!x) continue;
    seen++;
    assert.ok(x.cells.length <= m.RUSH_FISH[1] && x.who.length === 1);
    assert.ok(s.caught >= x.cells.length, `${s.caught} caught`);
  }
  assert.ok(seen > 80, `${seen} rushes`);
});
test('the last free game ends in one herring rush, with a skipper aboard to catch it', () => {
  const rand = seeded(21);
  for (let i = 0; i < 1500; i++) {
    const b = m.newFree(5, i % 3, 'games');
    let rushes = 0;
    while (b.left > 0) {
      const last = b.left === 1 && !b.ended, s = m.playSpin('free', rand, b), x = s.steps.find(y => y.type === 'rush');
      assert.strictEqual(!!x, last);
      if (x) { rushes++; assert.ok(s.caught >= x.cells.length && s.skippers >= 1); }
      m.freeStep(b, s);
    }
    assert.strictEqual(rushes, 1);
  }
});
test('Mags only casts on ordinary spins with fish in view and no skipper, and lands the best fish', () => {
  const rand = seeded(9);
  let casts = 0;
  for (const mode of ['base', 'free', 'only']) for (let i = 0; i < 20000; i++) {
    const s = m.playSpin(mode, rand, { quiet: i % 25 }), x = s.steps.at(-1);
    if (x.type !== 'cast') continue;
    casts++;
    assert.strictEqual(mode, 'base');
    assert.strictEqual(m.all(s.grid, 'skipper').length, 0);
    assert.strictEqual(x.total, Math.max(...m.all(s.grid, 'fish').map(o => o.x.v)));
    assert.strictEqual(s.grid[x.at[0]][x.at[1]].v, x.total);
  }
  assert.ok(casts > 400, `${casts} casts`);
});

test('after enough ordinary spins without a catch, Mags casts at the first fish in view', () => {
  const rand = seeded(77);
  let seen = 0;
  for (let i = 0; i < 4000; i++) {
    const s = m.playSpin('base', rand, { quiet: m.QUIET }), end = s.steps.at(-1).grid.flat();
    const had = end.some(x => x.s === 'fish');
    if (!had && !m.caughtOne(s)) continue;
    seen++;
    assert.ok(m.caughtOne(s), 'fish in view were left');
  }
  assert.ok(seen > 2000, `${seen} spins with fish`);
});

test('lightning strikes only from the storm on, and turns plain symbols into fish that are big enough', () => {
  const rand = seeded(12);
  assert.deepStrictEqual([m.skyOf(m.newFree(10)), m.skyOf(m.newFree(10, 0, 'head')), m.skyOf(m.newFree(10, m.SUPER_LEVEL)), m.skyOf({ from: 2, level: 3 }), m.skyOf({ level: 1 })], [0, 1, 1, 2, 1]);
  let struck = 0;
  for (let i = 0; i < 4000; i++) {
    assert.ok(!m.playSpin('free', rand, m.newFree(10)).steps.some(x => x.type === 'bolt'));
    const spin = m.playSpin('free', rand, m.newFree(10, m.SUPER_LEVEL)), at = spin.steps.findIndex(x => x.type === 'bolt');
    if (at < 0) continue;
    struck++;
    const { grid, cells } = spin.steps[at], was = spin.steps[at - 1].grid;
    assert.ok(cells.length <= m.BOLT_FISH[1]);
    for (const [c, r] of cells) { assert.ok(!['fish', 'skipper', 'bait'].includes(was[c][r].s)); assert.ok(grid[c][r].kind >= m.SUPER_LEVEL); }
  }
  assert.ok(Math.abs(struck / 4000 - m.BOLT) < .02);
});

test('mystery shells all open to the same symbol, on ordinary spins only', () => {
  const rand = seeded(77);
  let seen = 0;
  for (let i = 0; i < 6000; i++) {
    const mode = ['base', 'free', 'only'][i % 3], s = m.playSpin(mode, rand), at = s.steps.findIndex(x => x.type === 'open');
    const left = s.steps.slice(at < 0 ? 0 : 1).some(x => m.all(x.grid, 'shell').length);
    assert.ok(!left, 'no shell is left shut');
    if (at < 0) continue;
    seen++;
    assert.equal(mode, 'base');
    assert.equal(at, 1);
    const { cells, what, grid } = s.steps[1];
    assert.ok(cells.length >= m.SHELLS[0] && cells.length <= m.SHELLS[1]);
    assert.equal(m.all(s.steps[0].grid, 'shell').length, cells.length);
    assert.ok(cells.every(([c, r]) => grid[c][r].s === what));
  }
  assert.ok(seen > 40 && seen < 110, seen);
});
