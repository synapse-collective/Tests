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
        if (x.type === 'win' || x.type === 'shoal' || x.type === 'catch') paid += x.total;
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
