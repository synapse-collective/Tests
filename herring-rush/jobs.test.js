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
