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
const A = 'jack queen king ace compass';
const B = 'lure net boat jack queen';
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} != ${b}`);

test('every payline is one row per reel, inside the grid', () => {
  assert.strictEqual(m.PATHS.length, m.LINES);
  for (const p of m.PATHS) {
    assert.strictEqual(p.length, m.COLS);
    assert.ok(p.every(r => r >= 0 && r < m.ROWS));
  }
});

test('three matching from the left pays one line win', () => {
  const r = m.evaluate(grid(A, 'net net net compass jack', B));
  assert.strictEqual(r.wins.length, 1);
  assert.strictEqual(r.wins[0].symbol, 'net');
  assert.strictEqual(r.wins[0].count, 3);
  close(r.total, m.PAY.net[0] / m.LINES);
  assert.deepStrictEqual([...r.cells].sort(), ['0,1', '1,1', '2,1']);
});

test('otter stands in for a paying symbol', () => {
  const r = m.evaluate(grid(A, 'net otter net net jack', B));
  const w = r.wins.find(x => x.line === 0);
  assert.strictEqual(w.symbol, 'net');
  assert.strictEqual(w.count, 4);
});

test('three otters pay as the top symbol even when a fish follows', () => {
  const r = m.evaluate(grid(A, 'otter otter otter fish:1 jack', B));
  const w = r.wins.find(x => x.line === 0);
  assert.ok(w, 'line 0 should win');
  assert.strictEqual(w.symbol, 'boat');
  assert.strictEqual(w.count, 3);
});

test('two in a row, fish and lanterns pay nothing', () => {
  assert.strictEqual(m.evaluate(grid(A, 'net net compass net net', B)).total, 0);
  assert.strictEqual(m.evaluate(grid(A, 'fish:1 fish:1 fish:1 jack jack', B)).total, 0);
  assert.strictEqual(m.evaluate(grid(A, 'lantern lantern lantern jack jack', B)).total, 0);
});

test('a line win in coins is a whole number at every bet', () => {
  for (const [, pays] of Object.entries(m.PAY)) {
    for (const p of pays) {
      for (const bet of m.BETS) assert.ok(Number.isInteger(p * bet / m.LINES), `${p} at ${bet}`);
    }
  }
});

test('spins never put two lanterns or two chests on one reel, and bonus spins have none', () => {
  let seed = 7;
  const rand = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const values = new Set(m.FISH.map(f => f[0]));
  for (let i = 0; i < 3000; i++) {
    for (const col of m.spinGrid(rand)) {
      for (const s of m.SCATTERS) assert.ok(col.filter(x => x.s === s).length <= 1);
      for (const x of col) {
        assert.strictEqual(x.s === 'fish', values.has(x.v));
        assert.ok(!x.by || x.s === 'otter');
      }
    }
    assert.ok(m.spinGrid(rand, {}, true).flat().every(x => !m.SCATTERS.includes(x.s)));
  }
});

test('lantern counts give 10, 15 and 20 free spins', () => {
  assert.deepStrictEqual([2, 3, 4, 5].map(m.freeSpinsFor), [0, 10, 15, 20]);
});

const never = () => .999;
test('every otter catches every fish at the current multiplier', () => {
  const b = m.newBonus(8);
  b.level = 1;
  const r = m.bonusStep(b, { grid: grid('otter jack fish:2 queen king', 'compass fish:1 net lure boat', 'ace jack otter queen net') }, never);
  close(r.catchWin, 2 * 3 * m.MULT[1]);
  assert.strictEqual(b.left, 7);
  assert.strictEqual(b.otters, 2);
});

test('an otter catches the fish on an ordinary spin, at face value', () => {
  // one otter, one perch worth half the bet, no line
  const g = grid('ace ace jack king king', 'lantern otter jack ace queen', 'net net queen fish:.5 jack');
  assert.strictEqual(m.evaluate(g).total, 0);
  close(m.catchFish(g).catchWin, .5);
  close(m.catchFish(grid('otter fish:1 king queen otter', B, 'ace jack fish:2 king queen')).catchWin, 6);
  assert.strictEqual(m.catchFish(grid('fish:1 jack king queen king', B, A)).catchWin, 0);
  assert.strictEqual(m.catchFish(grid('otter jack king queen king', B, A)).catchWin, 0);
});

test('the fourth otter raises the multiplier and adds spins', () => {
  const b = m.newBonus(8);
  b.otters = 3;
  const r = m.bonusStep(b, { grid: grid('otter jack king queen king', B, A) }, never);
  assert.strictEqual(r.gained, m.RETRIGGER);
  assert.strictEqual(b.level, 1);
  assert.strictEqual(b.left, 7 + m.RETRIGGER);
});

test('the free spins stop at the win cap', () => {
  const b = m.newBonus(8);
  b.won = m.CAP - 1;
  const r = m.bonusStep(b, { grid: grid('otter fish:50 king queen king', B, A) }, never);
  close(r.win, 1);
  close(b.won, m.CAP);
  assert.strictEqual(b.left, 0);
});

test('a splash brings fish to a lonely otter; a cast brings an otter to fish', () => {
  const always = () => 0;
  const splash = m.twist(grid('otter jack king queen king', B, A), always);
  assert.strictEqual(splash.type, 'splash');
  assert.strictEqual(splash.grid.flat().filter(x => x.s === 'fish').length, 3);
  assert.strictEqual(splash.grid[0][0].s, 'otter');
  const cast = m.twist(grid('fish:1 jack king queen king', B, A), always);
  assert.strictEqual(cast.type, 'cast');
  assert.strictEqual(cast.grid.flat().filter(x => x.s === 'otter').length, 1);
  assert.strictEqual(m.twist(grid('otter fish:1 king queen king', B, A), always).type, null);
});

test('the hook turns two lanterns into three, on a reel without one', () => {
  const g = grid('lantern jack king queen lantern', 'chest net boat jack queen', A);
  const r = m.surprise(g, () => 0);
  assert.strictEqual(r.type, 'hook');
  assert.deepStrictEqual(r.keys, ['1,0']);
  assert.strictEqual(m.all(r.grid, 'lantern').length, 3);
  assert.strictEqual(m.all(r.grid, 'chest').length, 1);
  assert.strictEqual(m.all(g, 'lantern').length, 2, 'the original grid is untouched');
  assert.strictEqual(m.surprise(g, () => .99).type, null);
});

test('the pelican drops 2 or 3 otters that always win, and spares lanterns and chests', () => {
  let seed = 11;
  const rand = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  for (let i = 0; i < 300; i++) {
    let first = true;
    const g = grid('chest jack king queen lantern', B, A);
    const r = m.surprise(g, () => first ? (first = false, .015) : rand());
    assert.strictEqual(r.type, 'pelican');
    assert.ok(r.keys.length >= 2 && r.keys.length <= 3);
    assert.strictEqual(m.all(r.grid, 'otter').length, r.keys.length);
    assert.ok(m.evaluate(r.grid).total > 0);
    assert.strictEqual(r.grid[0][0].s, 'chest');
    assert.strictEqual(r.grid[4][0].s, 'lantern');
  }
});

test('the whole Captain fills a reel, always wins, and spares lanterns and chests', () => {
  let seed = 7;
  const rand = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  for (let i = 0; i < 100; i++) {
    let first = true;
    const g = grid('chest queen king queen lantern', 'jack fish:2 jack king ace', B);
    const r = m.surprise(g, () => first ? (first = false, 0) : rand());
    assert.strictEqual(r.type, 'deck');
    const c = +r.keys[0][0];
    assert.ok(c > 0 && c < 4);
    assert.deepStrictEqual(r.grid[c].map(x => x.s), ['otter', 'otter', 'otter']);
    assert.ok(m.evaluate(r.grid).total > m.evaluate(g).total);
  }
});

test('a storm strikes every fish when an otter is there, and only then', () => {
  const rolls = [.5, 0]; // no Captain or pelican, then a storm
  const with_ = list => { let i = 0; return () => list[i++] ?? .99; };
  const g = grid('fish:0.5 otter king queen ace', B, 'lure net boat fish:5 queen'), r = m.surprise(g, with_(rolls));
  assert.strictEqual(r.type, 'storm');
  assert.deepStrictEqual(r.keys, ['0,0', '3,2']);
  assert.strictEqual(r.grid[0][0].v, .5 * r.strikes[0]);
  assert.strictEqual(r.grid[3][2].v, 5 * r.strikes[1]);
  assert.strictEqual(g[0][0].v, .5);
  assert.strictEqual(m.surprise(grid('fish:0.5 jack king queen ace', B, A), with_(rolls)).type, null);
});

test('orders count up to their goal, finish once, and come in three different kinds', () => {
  const list = [{ id: 'fish', need: 10, have: 0, prize: 300 }, { id: 'spin', need: 1, have: 0, prize: 5 }];
  assert.deepStrictEqual(m.countOrders(list, { fish: 6 }), []);
  assert.deepStrictEqual(m.countOrders(list, { fish: 6, spin: true }).map(o => o.id), ['fish', 'spin']);
  assert.strictEqual(list[0].have, 10);
  assert.deepStrictEqual(m.countOrders(list, { fish: 6 }), []);
  for (let done = 0; done < 80; done++) {
    const o = m.newOrder(Math.random, ['fish', 'spin'], done);
    assert.ok(!['fish', 'spin'].includes(o.id) && o.need > 0 && o.prize > 0);
  }
  assert.strictEqual(m.rankOf(0), 0);
  assert.strictEqual(m.rankOf(7), 2);
  assert.strictEqual(m.rankOf(500), m.RANKS.length - 1);
});

test('the daily chest opens once a day and keeps its streak over a month end', () => {
  const day = (y, mo, d) => new Date(y, mo - 1, d, 13);
  assert.strictEqual(m.dailyStreak(undefined, day(2026, 12, 31)), 1);
  assert.strictEqual(m.dailyStreak({ day: '2026-12-31', streak: 4 }, day(2026, 12, 31)), 0);
  assert.strictEqual(m.dailyStreak({ day: '2026-12-31', streak: 4 }, day(2027, 1, 1)), 5);
  assert.strictEqual(m.dailyStreak({ day: '2026-12-31', streak: 4 }, day(2027, 1, 2)), 1);
});

test('a card gives its boost once, and the best card gives them all', () => {
  assert.strictEqual(m.CARDS.length, 12);
  assert.ok(m.CARDS.every(id => m.BOOSTS[id]));
  const b = m.newBonus(10, ['spins', 'all']);
  m.pickCard(b, 0);
  m.pickCard(b, 1);
  assert.deepStrictEqual([b.card, b.boost, b.left], [0, { spins: true }, 13]);
  const every = m.newBonus(10, ['spins', 'all']);
  m.pickCard(every, 1);
  assert.deepStrictEqual([every.left, every.otters, m.crewOf(every), m.multsOf(every)], [13, 2, 3, m.HIGH_MULT]);
  assert.ok(m.spinGrid(Math.random, every.boost, true).every(col => col.length === 4));
});

test('three bottles hold one lot of free spins and two of coins', () => {
  for (let i = 0; i < 50; i++) {
    const { items } = m.newBottles(Math.random);
    assert.strictEqual(items.filter(x => [10, 15, 20].includes(x.spins)).length, 1);
    assert.strictEqual(items.filter(x => x.v >= 1).length, 2);
  }
});

test('an otter with a number multiplies his own catch only', () => {
  const g = grid('otter fish:2 king otter queen', B, A);
  g[0][0].by = 5;
  close(m.catchFish(g).catchWin, 12);
});

test('the cannon fires fish at an otter who has none, and spares him', () => {
  const rolls = [.5, 0, .5];
  let i = 0;
  const r = m.surprise(grid('otter jack king queen lantern', B, A), () => rolls[i++] ?? .3);
  assert.strictEqual(r.type, 'cannon');
  assert.strictEqual(m.all(r.grid, 'fish').length, r.keys.length);
  assert.strictEqual(r.grid[0][0].s + r.grid[4][0].s, 'otterlantern');
});

test('a giant fish covers its block, is worth that many fish, and never lands on an otter', () => {
  for (let i = 0; i < 500; i++) {
    const g = grid('otter jack king queen king', B, 'fish:1 jack queen king otter'), r = m.giant(g, Math.random);
    if (!r) continue;
    const fish = m.all(r.grid, 'fish').find(f => f.big);
    assert.strictEqual(m.all(r.grid, 'part').length, fish.big ** 2 - 1);
    assert.strictEqual(m.all(r.grid, 'otter').length, 2);
    assert.ok(fish.v >= .5 * fish.big ** 2);
    assert.ok(m.BETS.every(bet => Number.isInteger(Math.round(fish.v * bet * 1e6) / 1e6)));
  }
});

test('the last cast has a golden shell on every spin, and each power does its job', () => {
  const seen = new Set();
  for (let i = 0; i < 400; i++) {
    const s = m.bonusSpin({ last: true, boost: {} }, Math.random), shell = s.first.flat().find(x => x.s === 'shell');
    if (!shell) continue;
    const e = s.events.find(x => x.type === 'shell');
    seen.add(shell.power);
    assert.strictEqual(e.power, shell.power);
    assert.strictEqual(s.times, shell.power === 'double' ? 2 : 1);
    for (const key of e.keys) { const [c, r] = key.split(','); assert.strictEqual(e.grid[c][r].s, shell.power === 'shoal' ? 'fish' : 'otter'); }
  }
  assert.strictEqual(seen.size, 3);
});

test('a green shell doubles lines and catches; the spins can end in a last cast or go round again', () => {
  const g = grid('otter net net fish:1 queen', B, A), plain = m.bonusStep(m.newBonus(8), { grid: g }, never), twice = m.bonusStep(m.newBonus(8), { grid: g, times: 2 }, never);
  close(twice.win, plain.win * 2);
  close(twice.line.wins[0].amount, plain.line.wins[0].amount * 2);
  const at = luck => { const b = { ...m.newBonus(8), left: 1, level: 2, otters: 9 }; return [m.bonusStep(b, { grid: grid(A, B, A) }, () => luck).more, b]; };
  let [more, b] = at(0);
  assert.deepStrictEqual([more, b.left, b.level, b.otters], ['encore', 8, 0, 0]);
  [more, b] = at(.1);
  assert.deepStrictEqual([more, b.left, b.last], ['last', 1, true]);
  b.left = 1;
  assert.strictEqual(m.bonusStep(b, { grid: grid(A, B, A) }, () => 0).more, null, 'only once');
  assert.strictEqual(at(.9)[0], null);
});

test('the extra bet makes lanterns and chests more common and is a whole number of coins', () => {
  const count = extra => {
    let seed = 5, n = 0;
    const rand = () => (seed = seed * 48271 % 2147483647) / 2147483647;
    for (let i = 0; i < 20000; i++) n += m.spinGrid(rand, { extra }).flat().filter(x => m.SCATTERS.includes(x.s)).length;
    return n;
  };
  const more = count(true) / count(false);
  assert.ok(more > 1.3 && more < m.EXTRA_SCATTERS, `${more}`);
  for (const bet of m.BETS) assert.strictEqual(bet * m.EXTRA_BET % 1, 0);
});

test('no surprise when a bonus has already landed', () => {
  assert.strictEqual(m.surprise(grid('lantern lantern lantern queen king', B, A), () => 0).type, null);
  assert.strictEqual(m.surprise(grid('chest chest chest queen king', B, A), () => 0).type, null);
});

test('a dive adds up the coins and ends at the second crab', () => {
  const d = m.newDive(() => .5);
  assert.strictEqual(d.chests.length, 12);
  assert.strictEqual(d.chests.reduce((a, x) => a + x.v, 0), m.CHESTS.reduce((a, x) => a + x[1], 0));
  d.chests = ['crab', 3, 10, 'pearl', 'crab', 1].map(x => typeof x === 'number' ? { id: 'coins', v: x } : { id: x, v: 0 });
  assert.strictEqual(m.openChest(d, 0).id, 'crab');
  assert.strictEqual(m.openChest(d, 0), null, 'the same chest does not count twice');
  m.openChest(d, 1);
  m.openChest(d, 3);
  assert.strictEqual(d.over, false);
  m.openChest(d, 4);
  assert.strictEqual(d.over, true);
  assert.strictEqual(d.prize, 6, 'the pearl doubles the haul');
  assert.strictEqual(m.openChest(d, 2), null, 'the dive is over');
});

test('a dive never pays nothing, and stops once all the treasure is out', () => {
  const set = (...items) => ({ ...m.newDive(() => 0), chests: items.map(x => typeof x === 'number' ? { id: 'coins', v: x } : { id: x, v: 0 }) });
  const unlucky = set('crab', 'crab', 10);
  m.openChest(unlucky, 0);
  m.openChest(unlucky, 1);
  assert.strictEqual(unlucky.prize, m.MIN_DIVE);
  const clean = set(10, 'pearl', 'crab', 'crab');
  m.openChest(clean, 0);
  m.openChest(clean, 1);
  assert.strictEqual(clean.over, true);
  assert.strictEqual(clean.prize, 20);
});

test('every fish value has a species', () => {
  assert.deepStrictEqual(m.FISH.map(f => m.speciesOf(f[0])),
    ['minnow', 'minnow', 'perch', 'perch', 'koi', 'koi', 'sturgeon', 'legend', 'leviathan']);
  assert.strictEqual(m.speciesOf(undefined), 'minnow');
});

test('places open with rank, and Winter Harbour also over Christmas', () => {
  const july = new Date(2026, 6, 1), open = (id, done, now = july) => m.placeOpen(id, done, now);
  const needs = id => m.RANKS[m.PLACES.find(p => p[0] === id)[2]][1];
  assert.strictEqual(open('lagoon', 0), true);
  for (const id of ['winter', 'volcano', 'city']) {
    assert.strictEqual(open(id, needs(id) - 1), false);
    assert.strictEqual(open(id, needs(id)), true);
  }
  assert.strictEqual(open('winter', 0, new Date(2026, 11, 24)), true);
  assert.strictEqual(open('winter', 0, new Date(2027, 0, 6)), true);
  assert.strictEqual(open('winter', 0, new Date(2027, 0, 7)), false);
  assert.strictEqual(open('volcano', 0, new Date(2026, 11, 24)), false);
  Object.keys(m.LOCAL_FISH).forEach(id => assert.ok(m.PLACES.some(p => p[0] === id)));
});
