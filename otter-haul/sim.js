// Payout simulation. Usage: node sim.js [spins] [seed] [extra]. With 'extra' every spin has the extra bet on.
const m = require('./math.js');
let seed = +process.argv[3] || 1;
const rand = () => {
  seed = (seed + 0x6D2B79F5) | 0;
  let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
  t ^= t + Math.imul(t ^ t >>> 7, 61 | t);
  return ((t ^ t >>> 14) >>> 0) / 4294967296;
};
const N = +process.argv[2] || 1e6, extra = process.argv[4] === 'extra', cost = extra ? m.EXTRA_BET : 1;
function play(spins) {
  const b = m.newBonus(spins, m.shuffle([...m.CARDS], rand));
  m.pickCard(b, 0);
  let n = 0;
  while (b.left > 0 && n++ < 500) m.bonusStep(b, m.bonusSpin(b, rand), rand);
  const card = cards[b.cards[0]] ??= [0, 0];
  card[0] += b.won;
  card[1]++;
  return b.won;
}
// Chests are opened in order: they are shuffled, so any order pays the same on average.
function dive() {
  const d = m.newDive(rand);
  for (let i = 0; !d.over; i++) m.openChest(d, i);
  return d.prize;
}
const cards = {};
let cannon = 0, cannons = 0, bottles = 0, bottled = 0, base = 0, caught = 0, catches = 0, pelican = 0, deck = 0, decks = 0, storm = 0, storms = 0, dives = 0, bonus = 0, hits = 0, triggers = 0, hooks = 0, dived = 0, pelicans = 0, bought = 0;
for (let i = 0; i < N; i++) {
  const t = m.surprise(m.spinGrid(rand, { extra }), rand), line = m.evaluate(t.grid).total, scoop = m.catchFish(t.grid).catchWin, w = line + scoop;
  if (t.type === 'deck') { deck += w; decks++; } else if (t.type === 'storm') { storm += w; storms++; } else if (t.type === 'cannon') { cannon += w; cannons++; } else if (t.type === 'pelican') { pelican += w; pelicans++; } else { base += line; caught += scoop; }
  if (scoop) catches++;
  if (t.type === 'hook') hooks++;
  if (w) hits++;
  if (m.all(t.grid, 'chest').length >= 3) { dived++; dives += dive(); }
  if (t.type === 'bottles') {
    const item = m.newBottles(rand).items[0];
    bottled++;
    bottles += item.v || play(item.spins);
  }
  const spins = m.freeSpinsFor(m.all(t.grid, 'lantern').length);
  if (spins) { triggers++; bonus += play(spins); }
}
const B = Math.round(N / 20);
for (let i = 0; i < B; i++) bought += play(10);
const share = x => +(x / N).toFixed(4), paid = x => share(x / cost), oneIn = n => Math.round(N / n);
console.log(JSON.stringify({ rtp: paid(base + caught + pelican + deck + storm + cannon + bottles + dives + bonus), base: paid(base), catch: paid(caught), pelican: paid(pelican), deck: paid(deck), storm: paid(storm), cannon: paid(cannon), bottles: paid(bottles), dive: paid(dives), bonus: paid(bonus),
  hitRate: share(hits), catchRate: share(catches), cannonOneIn: oneIn(cannons), cannonAvg: +(cannon / cannons).toFixed(2), bottlesOneIn: oneIn(bottled), bottlesAvg: +(bottles / bottled).toFixed(2), bonusOneIn: oneIn(triggers), bonusAvg: +(bonus / triggers).toFixed(1), cards: Object.fromEntries(Object.entries(cards).map(([k, [w, n]]) => [k, +(w / n).toFixed(1)])), hookOneIn: oneIn(hooks), diveOneIn: oneIn(dived), diveAvg: +(dives / dived).toFixed(2),
  pelicanOneIn: oneIn(pelicans), pelicanAvg: +(pelican / pelicans).toFixed(2), deckOneIn: oneIn(decks), deckAvg: +(deck / decks).toFixed(2), stormOneIn: oneIn(storms), stormAvg: +(storm / storms).toFixed(2), boughtRtp: +(bought / B / m.BUY).toFixed(4), boughtDiveRtp: +(dives / dived / m.BUY_DIVE).toFixed(4) }, null, 1));
