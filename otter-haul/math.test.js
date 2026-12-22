// Run with: node --test
const test = require('node:test');
const assert = require('node:assert');
const m = require('./math.js');

// Build a grid (columns of cells) from three rows of space-separated names.
// "fish:2" is a fish worth 2x the bet.
function grid(...rows) {
  const cells = rows.map(r => r.trim().split(/\s+/).map(t => {
    const [s, v] = t.split(':');
    return { s, v: v ? Number(v) : 0 };
  }));
  return Array.from({ length: m.COLS }, (_, c) => cells.map(row => ({ ...row[c] })));
}
// Filler that can never line up.
const A = 'reed shell lily pebble boot';
const B = 'lure net boat reed shell';
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} != ${b}`);

test('every payline is one row per reel, inside the grid', () => {
  assert.strictEqual(m.PATHS.length, m.LINES);
  for (const p of m.PATHS) {
    assert.strictEqual(p.length, m.COLS);
    assert.ok(p.every(r => r >= 0 && r < m.ROWS));
  }
});

test('three matching from the left pays one line win', () => {
  const r = m.evaluate(grid(A, 'net net net boot reed', B));
  assert.strictEqual(r.wins.length, 1);
  assert.strictEqual(r.wins[0].symbol, 'net');
  assert.strictEqual(r.wins[0].count, 3);
  close(r.total, m.PAY.net[0] / m.LINES);
  assert.deepStrictEqual([...r.cells].sort(), ['0,1', '1,1', '2,1']);
});

test('otter stands in for a paying symbol', () => {
  const r = m.evaluate(grid(A, 'net otter net net reed', B));
  const w = r.wins.find(x => x.line === 0);
  assert.strictEqual(w.symbol, 'net');
  assert.strictEqual(w.count, 4);
});

test('three otters pay as the top symbol even when a fish follows', () => {
  const r = m.evaluate(grid(A, 'otter otter otter fish:1 reed', B));
  const w = r.wins.find(x => x.line === 0);
  assert.ok(w, 'line 0 should win');
  assert.strictEqual(w.symbol, 'boat');
  assert.strictEqual(w.count, 3);
});

test('two in a row, fish and lanterns pay nothing', () => {
  assert.strictEqual(m.evaluate(grid(A, 'net net boot net net', B)).total, 0);
  assert.strictEqual(m.evaluate(grid(A, 'fish:1 fish:1 fish:1 reed reed', B)).total, 0);
  assert.strictEqual(m.evaluate(grid(A, 'lantern lantern lantern reed reed', B)).total, 0);
});

test('a line win in coins is a whole number at every bet', () => {
  for (const [, pays] of Object.entries(m.PAY)) {
    for (const p of pays) {
      for (const bet of m.BETS) assert.ok(Number.isInteger(p * bet / m.LINES), `${p} at ${bet}`);
    }
  }
});

test('spins never put two lanterns on one reel, and bonus spins have none', () => {
  let seed = 7;
  const rand = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const values = new Set(m.FISH.map(f => f[0]));
  for (let i = 0; i < 3000; i++) {
    for (const col of m.spinGrid(rand)) {
      assert.ok(col.filter(x => x.s === 'lantern').length <= 1);
      for (const x of col) assert.strictEqual(x.s === 'fish', values.has(x.v));
    }
    assert.ok(m.spinGrid(rand, {}, true).flat().every(x => x.s !== 'lantern'));
  }
});

test('lantern counts give 8, 12 and 16 free spins', () => {
  assert.deepStrictEqual([2, 3, 4, 5].map(m.freeSpinsFor), [0, 8, 12, 16]);
});

test('every otter catches every fish at the current multiplier', () => {
  const b = m.newBonus(8);
  b.level = 1;
  const r = m.bonusStep(b, grid('otter reed fish:2 shell lily', 'boot fish:1 net lure boat', 'pebble reed otter shell net'));
  close(r.catchWin, 2 * 3 * m.MULT[1]);
  assert.strictEqual(b.left, 7);
  assert.strictEqual(b.otters, 2);
});

test('the fourth otter raises the multiplier and adds spins', () => {
  const b = m.newBonus(8);
  b.otters = 3;
  const r = m.bonusStep(b, grid('otter reed lily shell lily', B, A));
  assert.ok(r.upgraded);
  assert.strictEqual(b.level, 1);
  assert.strictEqual(b.left, 7 + m.RETRIGGER);
});

test('the free spins stop at the win cap', () => {
  const b = m.newBonus(8);
  b.won = m.CAP - 1;
  const r = m.bonusStep(b, grid('otter fish:50 lily shell lily', B, A));
  close(r.win, 1);
  close(b.won, m.CAP);
  assert.strictEqual(b.left, 0);
});

test('a splash brings fish to a lonely otter; a cast brings an otter to fish', () => {
  const always = () => 0;
  const splash = m.twist(grid('otter reed lily shell lily', B, A), always);
  assert.strictEqual(splash.type, 'splash');
  assert.strictEqual(splash.grid.flat().filter(x => x.s === 'fish').length, 3);
  assert.strictEqual(splash.grid[0][0].s, 'otter');
  const cast = m.twist(grid('fish:1 reed lily shell lily', B, A), always);
  assert.strictEqual(cast.type, 'cast');
  assert.strictEqual(cast.grid.flat().filter(x => x.s === 'otter').length, 1);
  assert.strictEqual(m.twist(grid('otter fish:1 lily shell lily', B, A), always).type, null);
});
