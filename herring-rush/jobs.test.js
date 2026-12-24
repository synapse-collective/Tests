// Run with: node --test
const test = require('node:test');
const assert = require('node:assert');
const m = require('./math.js');
const k = require('./jobs.js');

const seeded = seed => () => {
  seed = (seed + 0x6D2B79F5) | 0;
  let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
  t ^= t + Math.imul(t ^ t >>> 7, 61 | t);
  return ((t ^ t >>> 14) >>> 0) / 4294967296;
};
test('three different jobs are always up, and ordinary spins finish every kind', () => {
  const rand = seeded(2), jobs = k.freshJobs(rand), seen = new Set();
  let spins = 0;
  while (seen.size < Object.keys(k.JOBS).length && spins < 40000) {
    spins++;
    k.countJobs(jobs, m.playSpin('base', rand));
    jobs.list.forEach((j, i) => { if (j.done === k.goalOf(j)) { seen.add(j.id); assert.ok(k.collectJob(jobs, i, rand).coins > 0); } });
    assert.strictEqual(new Set(jobs.list.map(j => j.id)).size, k.JOB_SLOTS);
  }
  assert.strictEqual(seen.size, Object.keys(k.JOBS).length);
});
test('a job is announced once, never overfills, and pays only when it is done', () => {
  const rand = seeded(4), jobs = { list: [{ id: 'spins', size: 0, done: 0 }, { id: 'king', size: 2, done: 0 }, { id: 'big', size: 2, done: 0 }], stars: 2, place: 'day' }, spin = m.playSpin('base', rand);
  assert.strictEqual(k.collectJob(jobs, 0, rand), null);
  let told = 0;
  for (let i = 0; i < 30; i++) told += k.countJobs(jobs, spin).filter(j => j.id === 'spins').length;
  assert.strictEqual(told, 1);
  assert.strictEqual(jobs.list[0].done, 25);
  const got = k.collectJob(jobs, 0, rand);
  assert.strictEqual(got.up[1], 'Bosun');
  assert.strictEqual(got.coins, k.JOB_PAY[0] + 2500);
  assert.deepStrictEqual(k.openPlaces(jobs.stars, new Date(2027, 5, 1)), ['day', 'night']);
});
test('every place is opened by a rank', () => assert.deepStrictEqual(k.openPlaces(999, new Date(2027, 5, 1)), Object.keys(k.PLACES)));
test('the winter harbour opens for everyone over Christmas only', () => {
  for (const [y, m, d, open] of [[2026, 11, 1, true], [2027, 0, 6, true], [2027, 0, 7, false], [2027, 10, 30, false]]) assert.strictEqual(k.openPlaces(0, new Date(y, m, d, 12)).includes('winter'), open);
});
test('the daily catch comes once a day and grows with days in a row', () => {
  const eve = k.dayOf(new Date(2026, 11, 24, 0, 5));
  assert.strictEqual(k.dayOf(new Date(2026, 11, 24, 23, 55)), eve);
  assert.strictEqual(k.dayOf(new Date(2026, 11, 25, 0, 1)), eve + 1);
  assert.ok(!k.dailyReady({ day: eve, streak: 1 }, eve));
  assert.ok(k.dailyReady({ day: eve, streak: 1 }, eve + 1));
  assert.strictEqual(k.dailyStreak({ day: eve, streak: 1 }, eve + 1), 2);
  assert.strictEqual(k.dailyStreak({ day: eve, streak: 7 }, eve + 1), 7);
  assert.strictEqual(k.dailyStreak({ day: eve, streak: 5 }, eve + 2), 1);
});
test('treasures come within the promised spins, each set pays once and a second of a kind is sold', () => {
  const rand = seeded(9), finds = k.freshFinds(), paid = [], all = k.SETS.flatMap(s => Object.keys(s[2]));
  let gap = 0, first = 0, n = 0;
  for (let i = 1; i <= 20000; i++) {
    const had = [...finds.got], f = k.dredge(finds, rand);
    if (!f) { assert.ok(++gap < k.FIND.sure); continue; }
    gap = 0; n++; first ||= i;
    assert.strictEqual(f.again, had.includes(f.id));
    if (f.again) assert.strictEqual(f.coins, k.FIND.again);
    if (f.set) paid.push(f.coins);
  }
  assert.ok(first <= k.FIND.sure - k.FIND.first);
  assert.deepStrictEqual([...finds.got].sort(), [...all].sort());
  assert.deepStrictEqual(paid.sort((a, b) => a - b), k.SETS.map(s => s[1]));
  assert.ok(n > 20000 / 30 && n < 20000 / 15);
});
test('the wheel is what the rules say: eight parts, from 1 to 10 times', () => {
  assert.strictEqual(k.WHEEL.length, 8);
  assert.deepStrictEqual([...new Set(k.WHEEL)].sort((a, b) => a - b), [1, 2, 3, 5, 10]);
});
test('every kind of fish has a weight range, and weights stay inside it', () => {
  const rand = seeded(4);
  assert.strictEqual(k.HEFT.length, FISH.length + 1);
  k.HEFT.forEach(([lo, hi], kind) => { for (let i = 0; i < 500; i++) { const g = k.weigh(kind, rand); assert.ok(g >= lo && g <= hi); } });
  assert.deepStrictEqual([950, 1240, 99960, 402600].map(k.sayWeight), ['950 g', '1.2 kg', '100.0 kg', '403 kg']);
});
test('presents come on three days of Christmas, with every sum in one of them', () => {
  assert.deepStrictEqual([23, 24, 25, 26, 27].map(d => k.isGiftDay(new Date(2026, 11, d))), [false, true, true, true, false]);
  assert.ok(!k.isGiftDay(new Date(2026, 0, 25)));
  assert.deepStrictEqual([[11, 30], [11, 31], [0, 1], [0, 2]].map(([a, b]) => k.isNewYear(new Date(2026, a, b))), [false, true, true, false]);
  const rand = seeded(6), first = {};
  for (let i = 0; i < 3000; i++) { const g = k.newGifts(rand); assert.deepStrictEqual([...g].sort((a, b) => a - b), k.GIFTS); first[g[0]] = (first[g[0]] || 0) + 1; }
  assert.ok(Object.values(first).every(n => n > 850 && n < 1150));
});
