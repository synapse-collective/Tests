// Payout simulation. Usage: node sim.js [spins] [seed]
const m = require('./math.js');
let seed = +process.argv[3] || 1;
const rand = () => {
  seed = (seed + 0x6D2B79F5) | 0;
  let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
  t ^= t + Math.imul(t ^ t >>> 7, 61 | t);
  return ((t ^ t >>> 14) >>> 0) / 4294967296;
};
const N = +process.argv[2] || 1e6;
function play(spins) {
  const boost = m.rollBoosts(rand), b = m.newBonus(spins, boost);
  let n = 0;
  while (b.left > 0 && n++ < 500) m.bonusStep(b, m.twist(m.spinGrid(rand, boost, true), rand).grid);
  return b.won;
}
let base = 0, bonus = 0, hits = 0, triggers = 0, bought = 0;
for (let i = 0; i < N; i++) {
  const g = m.spinGrid(rand), w = m.evaluate(g).total;
  base += w;
  if (w) hits++;
  const spins = m.freeSpinsFor(m.all(g, 'lantern').length);
  if (spins) { triggers++; bonus += play(spins); }
}
const B = Math.round(N / 20);
for (let i = 0; i < B; i++) bought += play(8);
console.log({ base: +(base / N).toFixed(4), bonus: +(bonus / N).toFixed(4), rtp: +((base + bonus) / N).toFixed(4),
  hitRate: +(hits / N).toFixed(4), bonusOneIn: Math.round(N / triggers), boughtAvg: +(bought / B).toFixed(2),
  boughtRtp: +(bought / B / m.BUY).toFixed(4) });
