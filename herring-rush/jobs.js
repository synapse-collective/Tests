// Herring Rush harbour jobs: three small tasks at a time. Finished jobs raise your rank, and ranks open new places to fish.
// No DOM in here, so Node can test it.
if (typeof module !== 'undefined') Object.assign(globalThis, require('./math.js'));

const winsOf = r => r.steps.flatMap(s => s.type === 'win' ? s.wins : []);
const kindsWon = (r, s) => winsOf(r).filter(w => w.s === s).length;
const names = { puffin: 'puffins', lobster: 'lobsters', reel: 'reels', ring: 'lifebuoys', ace: 'aces', king: 'kings', queen: 'queens', fish: 'fish' };
const plural = (n, one, many = one + 's') => n === 1 ? `a ${one}` : `${n} ${many}`;
const blockJob = (s, n) => ({ n, pic: s, say: k => `Win ${plural(k, 'block')} of ${names[s]}`, count: r => kindsWon(r, s) });
// n: how many for a small, a middling and a big job. count: how much one settled spin adds.
const JOBS = {
  spins: { n: [25, 60, 120], pic: 'light', say: n => `Play ${n} spins`, count: () => 1 },
  blocks: { n: [20, 45, 90], pic: 'queen', say: n => `Win ${n} blocks of anything`, count: r => winsOf(r).length },
  queen: blockJob('queen', [6, 14, 28]),
  king: blockJob('king', [5, 12, 24]),
  ace: blockJob('ace', [4, 9, 18]),
  ring: blockJob('ring', [2, 5, 9]),
  reel: blockJob('reel', [1, 3, 5]),
  large: { n: [2, 5, 10], pic: 'puffin', say: n => `Win ${plural(n, 'block')} of 8 or more`, count: r => winsOf(r).filter(w => w.cells.length >= 8).length },
  chain: { n: [1, 3, 6], pic: 'ace', say: n => `Get three wins in one spin${n > 1 ? `, ${n} times` : ''}`, count: r => r.steps.filter(s => s.type === 'win').length >= 3 ? 1 : 0 },
  shoal: { n: [2, 5, 9], pic: 'herring', say: n => `Bring in ${n} shoals with the tide`, count: r => r.steps.filter(s => s.what === 'shoal').length },
  fish: { n: [3, 6, 12], pic: 'mackerel', say: n => `Catch ${n} fish`, count: r => r.steps.reduce((a, s) => a + (s.type === 'catch' ? s.fish.length : s.type === 'cast' ? 1 : 0), 0) },
  catch: { n: [1, 2, 4], pic: 'skipper', say: n => n === 1 ? 'Have Mags reel in a catch' : `Have Mags reel in ${n} catches`, count: r => r.steps.some(s => s.type === 'catch') ? 1 : 0 },
  shell: { n: [1, 2, 4], pic: 'shell', say: n => `Open mystery shells${n > 1 ? ` on ${n} spins` : ''}`, count: r => r.steps.some(s => s.type === 'open') ? 1 : 0 },
  big: { n: [1, 2, 3], pic: 'gold', say: n => `Win 5× your bet in one spin${n > 1 ? `, ${n} times` : ''}`, count: r => r.won >= 5 ? 1 : 0 }
};
const JOB_PAY = [500, 1500, 4000], JOB_SLOTS = 3;
// [jobs finished, rank, coins for reaching it, the place it opens]
const RANKS = [[0, 'Deckhand', 0, 'day'], [3, 'Bosun', 2500, 'night'], [8, 'First mate', 5000, 'winter'], [15, 'Skipper', 10000, 'island'], [25, 'Harbour master', 25000, 'wreck'], [50, 'Legend of the harbour', 100000, 'festival']];
const PLACES = { day: 'Home harbour', night: 'Moonlit harbour', winter: 'Winter harbour', island: 'Island lagoon', wreck: 'Shipwreck cove', festival: 'Lantern festival' };

const rankOf = stars => RANKS.findLastIndex(r => stars >= r[0]);
// From 1 December to 6 January the winter harbour is open whatever your rank.
const isChristmas = (d = new Date()) => d.getMonth() === 11 || d.getMonth() === 0 && d.getDate() < 7;
const openPlaces = (stars, date) => Object.keys(PLACES).filter(p => RANKS.some((r, i) => r[3] === p && i <= rankOf(stars)) || p === 'winter' && isChristmas(date));
// The daily catch: 1,000 coins, and 1,000 more for each day in a row, up to a week.
const DAILY = 1000, DAILY_TOP = 7;
// The wheel that multiplies it: eight equal parts, each as likely as the next.
const WHEEL = [1, 3, 2, 5, 1, 3, 2, 10];
const dayOf = (d = new Date()) => Math.floor((d - d.getTimezoneOffset() * 6e4) / 864e5);
const dailyStreak = (daily, today) => today === daily.day + 1 ? Math.min(DAILY_TOP, daily.streak + 1) : 1;
const dailyReady = (daily, today) => today > daily.day;
function newJob(taken, stars, rand) {
  const id = pick(Object.keys(JOBS).filter(k => !taken.includes(k)).map(k => [k, 1]), rand)[0];
  return { id, size: Math.min(2, Math.floor(rand() * (1.5 + stars / 6))), done: 0 };
}
const freshJobs = rand => {
  const list = [];
  while (list.length < JOB_SLOTS) list.push(newJob(list.map(j => j.id), 0, rand));
  return { list, stars: 0, place: 'day' };
};
const goalOf = j => JOBS[j.id].n[j.size];
// Counts one settled spin towards every job, and returns the jobs it finished.
function countJobs(jobs, result) {
  return jobs.list.filter(j => {
    const goal = goalOf(j), was = j.done;
    j.done = Math.min(goal, was + JOBS[j.id].count(result));
    return was < goal && j.done === goal;
  });
}
// Pays out finished job `i` and pins up a new one. Returns the coins and the new rank, if there is one.
function collectJob(jobs, i, rand) {
  const j = jobs.list[i];
  if (!j || j.done < goalOf(j)) return null;
  const was = rankOf(jobs.stars), rank = rankOf(++jobs.stars), up = rank > was ? RANKS[rank] : null;
  jobs.list[i] = newJob(jobs.list.map(x => x.id), jobs.stars, rand);
  return { coins: JOB_PAY[j.size] + (up ? up[2] : 0), up };
}
// Treasures: ordinary spins now and then bring one up. A finished set pays once, and a second of a kind is sold.
// [the set, its coins, the treasures in it]
const SETS = [
  ['The old wreck', 5000, { compass: 'ship\'s compass', spyglass: 'spyglass', bell: 'ship\'s bell', finder: 'star finder' }],
  ['Smugglers\' cargo', 15000, { watch: 'gold watch', teapot: 'silver teapot', ring: 'ruby ring', dragon: 'jade dragon' }],
  ['The sea queen', 50000, { pearl: 'giant pearl', shell: 'jewelled shell', chest: 'jewel casket', crown: 'coral crown' }]];
const FIND = { odds: 1 / 25, sure: 40, again: 100, first: 28 }; // sure: spins without one before the next must come; first: a new player starts this far along
const freshFinds = () => ({ got: [], dry: FIND.first });
// One settled spin: null, or the treasure it brought up, with what it pays and the set it finished.
function dredge(finds, rand) {
  if (++finds.dry < FIND.sure && rand() >= FIND.odds) return null;
  finds.dry = 0;
  const id = pick(SETS.flatMap(s => Object.keys(s[2])).map(k => [k, finds.got.includes(k) ? 1 : 2]), rand)[0], set = SETS.find(s => s[2][id]), again = finds.got.includes(id);
  if (!again) finds.got.push(id);
  const whole = !again && Object.keys(set[2]).every(k => finds.got.includes(k));
  return { id, name: set[2][id], again, set: whole ? set[0] : null, coins: again ? FIND.again : whole ? set[1] : 0 };
}
// Christmas: from 24 to 26 December Mags brings three presents a day, and you open one.
const GIFTS = [2000, 5000, 15000];
const isGiftDay = (d = new Date()) => d.getMonth() === 11 && d.getDate() >= 24 && d.getDate() <= 26;
// New Year's Eve and New Year's Day: fireworks over every harbour, and one more present on each.
const isNewYear = (d = new Date()) => d.getMonth() === 11 && d.getDate() === 31 || d.getMonth() === 0 && d.getDate() === 1;
const newGifts = rand => shuffle([...GIFTS], rand);
// What each kind can weigh in grams, in the order of FISH with the giant tuna last. Heavy ones are rare, and weight never changes the pay.
const HEFT = [[8, 34], [90, 680], [180, 2400], [400, 8600], [700, 26000], [1200, 32000], [4000, 88000], [2000, 14000], [210000, 680000]];
const weigh = (kind, rand) => { const [lo, hi] = HEFT[kind]; return Math.round(lo * (hi / lo) ** (rand() ** 1.8)); };
const sayWeight = g => g < 1000 ? `${g} g` : `${g < 100000 ? (g / 1000).toFixed(1) : Math.round(g / 1000)} kg`;
if (typeof module !== 'undefined') module.exports = { GIFTS, isGiftDay, isNewYear, newGifts, HEFT, weigh, sayWeight, WHEEL, SETS, FIND, freshFinds, dredge, JOBS, JOB_PAY, JOB_SLOTS, RANKS, PLACES, rankOf, openPlaces, isChristmas, DAILY, DAILY_TOP, dayOf, dailyStreak, dailyReady, newJob, freshJobs, goalOf, countJobs, collectJob };
