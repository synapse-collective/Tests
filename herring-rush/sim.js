// Payout simulation. Usage: node sim.js [spins] [seed] [play|extra|only|free|super]
const m = require('./math.js');
let seed = +process.argv[3] || 1;
const rand = () => {
  seed = (seed + 0x6D2B79F5) | 0;
  let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
  t ^= t + Math.imul(t ^ t >>> 7, 61 | t);
  return ((t ^ t >>> 14) >>> 0) / 4294967296;
};
const N = +process.argv[2] || 2e5, way = process.argv[4] || 'play';
const levels = Array(m.TOP_LEVEL + 1).fill(0);
function free(spins, level) {
  const b = m.newFree(spins, level, process.env.PERK || m.newBottles(rand).win);
  while (b.left > 0) {
    const s = m.playSpin('free', rand, b);
    if (s.steps.some(x => x.type === 'keg')) kegs++;
    m.freeStep(b, s);
  }
  levels[b.level]++;
  return b.won;
}
const t = { block: 0, shoal: 0, catch: 0, cast: 0, free: 0, pots: 0 };
let kegs = 0, hits = 0, catches = 0, bonuses = 0, top = 0, square = 0;
const events = {};
if (way === 'free' || way === 'super') {
  for (let i = 0; i < N; i++) { const w = free(10, way === 'super' ? m.SUPER_LEVEL : 0); t.free += w; top = Math.max(top, w); square += w * w; }
  const avg = t.free / N;
  console.log(JSON.stringify({ way, avg: +avg.toFixed(2), rtp: +(avg / m.BUY[way]).toFixed(4), kegs: +(kegs / N).toFixed(2), error: +(Math.sqrt(square / N - avg * avg) / Math.sqrt(N) / m.BUY[way]).toFixed(4), top, levels: levels.map(x => +(x / N).toFixed(4)) }));
} else {
  let oil = 0, lamps = 0, quiet = 0, lands = 0;
  const cost = way === 'extra' ? m.EXTRA.cost : way === 'only' ? m.ONLY_COST : 1;
  for (let i = 0; i < N; i++) {
    const s = m.playSpin(way === 'only' ? 'only' : 'base', rand, { extra: way === 'extra', quiet });
    let w = s.won;
    s.steps.forEach(x => {
      if (x.type === 'win') t.block += x.total; else if (x.type === 'shoal') t.shoal += x.total; else if (x.type === 'catch') { t.catch += x.total; catches++; } else if (x.type === 'cast') t.cast += x.total;
      const k = x.type + (x.what ? ' ' + x.what : '');
      events[k] = (events[k] || 0) + 1;
    });
    if (m.caughtOne(s)) { quiet = 0; lands++; } else quiet++;
    if (w) hits++;
    const lamp = m.fillLamp(oil, s);
    oil = lamp.oil;
    if (lamp.full) lamps++;
    if (s.spins || lamp.full) { bonuses++; const f = free(s.spins || m.FREE[3]); t.free += f; w += f; }
    // the pots are worth their seeds plus everything they grow by
    if (way !== 'only') t.pots += m.POTS.reduce((a, p) => a + p[2], 0) + m.BELL * m.POTS.reduce((a, p) => a + p[1] * p[3], 0) / 100;
    top = Math.max(top, w); square += w * w;
  }
  const paid = Object.fromEntries(Object.entries(t).map(([k, x]) => [k, +(x / N / cost).toFixed(4)])), sum = Object.values(t).reduce((a, x) => a + x) / N;
  console.log(JSON.stringify({ way, rtp: +(sum / cost).toFixed(4), error: +(Math.sqrt(square / N) / Math.sqrt(N) / cost).toFixed(4), ...paid, hitRate: +(hits / N).toFixed(3), catchOneIn: Math.round(N / catches), fishOneIn: +(N / lands).toFixed(1), bonusOneIn: Math.round(N / bonuses), lampOneIn: Math.round(N / lamps), bonusAvg: +(t.free / bonuses).toFixed(1), top,
    oneIn: Object.fromEntries(Object.entries(events).map(([k, n]) => [k, +(N / n).toFixed(1)])), levels: levels.map(x => +(x / Math.max(1, bonuses)).toFixed(3)) }));
}
