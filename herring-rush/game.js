// Herring Rush play: the coins, the spin, the free games, the pots and the gamble.
const $ = id => document.getElementById(id);
// a new player's lamps start well filled (see fresh), so the first free games are never far off
const START = 20000, REFILL = 10000, KEY = 'herringRush';
const rand = () => crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296;
const num = n => Math.round(n).toLocaleString('en-GB');
const short = n => n >= 1e6 ? +(n / 1e6).toFixed(n < 1e7 ? 2 : 1) + 'M' : n >= 1e4 ? +(n / 1e3).toFixed(n < 1e5 ? 1 : 0) + 'K' : num(n);

// What is kept between visits. Wins are banked here before they are shown, so closing the page never loses one.
const fresh = () => ({ bal: START, bi: 2, extra: false, only: false, turbo: false, music: true, effects: true, voice: true, musicVol: 70, effectsVol: 70, voiceVol: 70, seen: false,
  grown: POTS.map(() => 0), lamp: BETS.map((_, i) => LAMP - (i === 2 ? 12 : 25)), quiet: BETS.map(() => QUIET - 6), caught: [...FISH, 'giant'].map(() => 0), heavy: [...FISH, 'giant'].map(() => 0), log: [], stats: { spins: 0, best: 0, bestTimes: 0, free: 0, bestFree: 0, pots: 0, hauls: 0 }, jobs: freshJobs(rand), finds: freshFinds(), daily: { day: 0, streak: 0 }, gift: 0, round: null });
let save = fresh();
try {
  const old = JSON.parse(localStorage.getItem(KEY));
  if (old && typeof old === 'object') { const f = fresh(); save = { ...f, voice: old.effects !== false, ...old, stats: { ...f.stats, ...old.stats } }; }
} catch { /* a private window: play without saving */ }
if (!Number.isFinite(save.bal)) save.bal = START;
if (!BETS[save.bi]) save.bi = 2;
if (save.extra && save.only) save.extra = false;
const soundJobs = j => j && Array.isArray(j.list) && j.list.length === JOB_SLOTS && j.list.every(x => JOBS[x.id] && JOB_PAY[x.size] && x.done >= 0);
if (!soundJobs(save.jobs)) save.jobs = freshJobs(rand);
if (!openPlaces(save.jobs.stars).includes(save.jobs.place)) save.jobs.place = 'day';
if (!Array.isArray(save.lamp) || save.lamp.length !== BETS.length || !save.lamp.every(n => n >= 0 && n < LAMP)) save.lamp = fresh().lamp;
if (!Array.isArray(save.quiet) || save.quiet.length !== BETS.length || !save.quiet.every(n => n >= 0)) save.quiet = fresh().quiet;
if (!Array.isArray(save.finds?.got) || !(save.finds.dry >= 0)) save.finds = freshFinds();
if (!Array.isArray(save.heavy) || save.heavy.length !== HEFT.length || !save.heavy.every(n => n >= 0)) save.heavy = fresh().heavy;
if (!Number.isFinite(save.gift)) save.gift = 0;
if (!Number.isFinite(save.daily?.day)) save.daily = fresh().daily;
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* nothing to be done */ } };

const bet = () => replay ? replay.bet : save.round ? save.round.bet : BETS[save.bi];
const cost = () => BETS[save.bi] * (save.only ? ONLY_COST : save.extra ? EXTRA.cost : 1);
const potOf = i => Math.floor((POTS[i][1] + save.grown[i]) * bet());
let replay = null; // the best spin being shown again
let busy = false, auto = 0, waiting = 0, lastWin = 0, winShown = 0; // waiting: coins banked but not shown yet

// ---- the words and numbers around the grid
const say = text => { $('info').ariaLive = 'polite'; $('info').textContent = text; $('info').classList.toggle('long', text.length > 21); };
function setWin(n, how = 260) {
  const from = winShown, id = setWin.id = (setWin.id || 0) + 1;
  winShown = n;
  $('bar').classList.toggle('zero', !n);
  if (n <= from) { $('win').textContent = num(n); return; }
  run(how, t => { if (setWin.id === id) $('win').textContent = num(from + (n - from) * t); });
}
function ui() {
  $('bal').textContent = num(save.bal - waiting);
  $('bet').textContent = short(cost());
  $('betSay').textContent = save.only ? 'Fish only' : save.extra ? 'Extra bet' : 'Bet';
  $('betBox').classList.toggle('up', save.only || save.extra);
  $('fast').setAttribute('aria-pressed', save.turbo);
  $('auto').setAttribute('aria-pressed', auto > 0);
  $('spinSay').textContent = auto ? auto : '';
  $('spin').firstElementChild.nextElementSibling.style.visibility = auto ? 'hidden' : '';
  $('spin').setAttribute('aria-label', auto ? 'Stop autoplay' : busy ? 'Hurry up' : 'Spin');
  for (const id of ['boosts', 'betBox', 'less', 'more', 'jobs', 'lamp']) $(id).disabled = busy || auto > 0;
  const ready = save.jobs.list.filter(j => j.done === goalOf(j)).length + dailyReady(save.daily, dayOf());
  $('jobsDone').textContent = ready || '';
  $('jobs').setAttribute('aria-label', ready ? `Harbour jobs, ${ready} to collect` : 'Harbour jobs');
  $('less').disabled ||= save.bi === 0;
  $('more').disabled ||= save.bi === BETS.length - 1;
  $('auto').disabled = busy && !auto;
  $('gambleGo').hidden = busy || auto > 0 || !lastWin || lastWin > 2000 * bet();
  paintPots();
  if (!busy) paintLamp();
}
// Each bet has a lamp of its own, so what was gathered at one bet pays out at that bet.
function paintLamp(n = save.lamp[save.bi]) {
  const l = $('lamp');
  l.style.setProperty('--full', n / LAMP);
  l.classList.toggle('near', n >= LAMP * .85);
  l.classList.toggle('off', save.only);
  l.setAttribute('aria-label', `The lamp: ${n} of ${LAMP} lighthouses`);
  $('oil').textContent = `${n}/${LAMP}`;
}
// The lighthouses in view send their light to the lamp.
async function feedLamp(grid, had, full) {
  const from = grid.flatMap((col, c) => col.flatMap((x, r) => x.s === 'light' ? [at(c, r)] : [])), to = onGrid('lamp');
  await Promise.all(from.map(async (p, i) => {
    await wait(i * 170);
    await flyLight(p, to);
    sfx.coin();
    paintLamp(Math.min(LAMP, had + i + 1));
    $('lamp').animate([{ scale: 1 }, { scale: 1.25 }, { scale: 1 }], 260);
  }));
  if (!full) return;
  say('The lamp is full: free games!');
  sfx.level();
  sparkle(to, 26, 0xffd84a);
  cheer(true);
  await wait(1100);
}
function paintPots() {
  $('pots').innerHTML = POTS.map(([name], i) => `<span>${name[0].toUpperCase() + name.slice(1)}<b>${short(potOf(i))}</b></span>`).join('');
}
const TIDE_PICS = { shoal: 'herring', bait: 'bait', skipper: 'skipper' }, FULL = TIDE[TIDE.length - 1][0];
$('tide').insertAdjacentHTML('beforeend', TIDE.map(([n, what]) => `<b style="left:${n / FULL * 96}%;background-image:url(img/pic/${TIDE_PICS[what]}.webp)"></b>`).join(''));
function setTide(n) {
  $('tideFill').style.transform = `scaleX(${Math.min(1, n / FULL) * .96})`;
  [...$('tide').querySelectorAll('b')].forEach((b, i) => b.classList.toggle('on', n >= TIDE[i][0]));
}

// ---- acting out a spin
// If a scene ever breaks, the money is already banked: show where the spin ended and play on.
const act = (result, start) => actOut(result, start).then(won => { grid.shown = result.grid; return won; }).catch(e => {
  console.error(e);
  showGrid(result.grid);
  return start + result.won * bet();
});
let keg = 0, thrown; // sticks shown on the keg, and those still in the air
// Where something on the page is, measured on the grid.
const onGrid = id => { const k = $(id).getBoundingClientRect(); return { x: (k.left + k.width / 2 - grid.x) * UNIT / grid.size, y: (k.top + k.height / 2 - grid.y) * UNIT / grid.size }; };
const kegAt = () => replay ? { x: COLS * UNIT / 2, y: -60 } : onGrid('keg');
const RARE = 5; // fish from the salmon up are called out as they land, unless every fish is that big
async function actOut(result, start) {
  const b = bet(), coins = v => num(v * b);
  let before = null, won = start, chain = 0, notes = 0;
  const add = v => { won += v * b; setWin(won); };
  const landing = (c, cells, step) => {
    cells.forEach(x => {
      if (x.s === 'light') sfx.light(notes++);
      if (x.s === 'skipper') sfx.skipper();
      if (x.s === 'fish' && x.kind >= RARE && x.kind > (replay ? replay.level : save.round?.b.level || 0)) {
        const r = step.grid[c].indexOf(x), name = FISH[x.kind][0];
        say(name === 'king' ? `The king herring: ${coins(x.v)}!` : `A ${name} worth ${coins(x.v)}`);
        sfx.level();
        sparkle(at(c, r), 16, 0xffe08a);
        perform(symAt(step.grid, c, r), 1000);
      }
    });
  };
  for (const step of result.steps) {
    const g = step.grid;
    if (step.type === 'land') {
      const lit = g.map(col => col.some(x => x.s === 'light')), hold = [];
      if (result.mode !== 'free') g.forEach((_, c) => { if (lit.slice(0, c).filter(Boolean).length >= 2) hold.push(c); });
      await dropGrid(g, { hold, onLand(c, col) { sfx.land(c); landing(c, col, step); col.forEach((x, r) => { if (x.s === 'light' || x.s === 'skipper') perform(symAt(g, c, r), 800); }); } });
      await wait(60);
    } else if (step.type === 'open') {
      say('Mystery shells!'); sfx.rattle();
      await openShells(before, g, step.cells, () => { sfx.pearl(); say(`${step.cells.length} shells, all ${names[step.what]}!`); });
      step.cells.forEach(([c, r]) => landing(c, [g[c][r]], step));
    } else if (step.type === 'win') {
      sfx.win(chain, 0);
      wait(780).then(sfx.burst);
      const top = step.wins.reduce((a, w) => w.amount > a.amount ? w : a);
      say(`${top.cells.length} ${names[top.s]} pay ${coins(top.amount)}` + (step.wins.length > 1 ? ', and more' : ''));
      add(step.total);
      if (step.total >= 5) cheer();
      await actWins({ ...step, after: g }, before, coins);
      setTide(step.swept);
      if (!replay && atSea() && step.keg > keg) {
        const all = step.wins.filter(w => hasSquare(w.cells)).slice(0, step.keg - keg);
        thrown = Promise.all(all.map((w, i) => { const n = ++keg; return wait(i * 160).then(() => throwStick(middle(w.cells), kegAt())).then(() => { paintKeg(n, true); sfx.light(1); }); }));
      }
      if (++chain >= 3) pop(`${chain} tumbles in a row!`, COLS * UNIT / 2, 60, 40, '#bff4ff', '#0a2f52', 700);
    } else if (step.type === 'fall') {
      const fell = g.map(col => col.filter(x => !syms.has(x.id)));
      await fallTo(g);
      sfx.land(2);
      fell.forEach((cells, c) => landing(c, cells, step));
    } else if (step.type === 'tide') {
      if (step.what === 'shoal') { say('The tide brings in a shoal'); sfx.wave(); await rollWave(step.cells, before, g); }
      if (step.what === 'bait') { say('High tide: a bait bucket'); sfx.wave(); await rollWave(step.cells, before, g); }
      if (step.what === 'skipper') { say('Spring tide: a skipper comes aboard'); sfx.reel(); await climbAboard(before, g, step.cells[0]); }
    } else if (step.type === 'rush') {
      const [who] = step.who, mid = g.map(col => [...col]);
      if (who) mid[who[0]][who[1]] = before[who[0]][who[1]]; // she comes once the shoal is through
      say('Herring rush!'); sfx.rush(); speak('rush', .3); cheer(true);
      await herringRush(before, mid, step.cells);
      if (who) { sfx.reel(); await climbAboard(mid, g, who); }
    } else if (step.type === 'beam') {
      say('The beam is searching…'); sfx.tense(); await sweepBeam(before, g, step.cells);
    } else if (step.type === 'keg') {
      await thrown;
      say(`The keg goes up: ${step.sticks} stick${step.sticks > 1 ? 's' : ''}`);
      sfx.fuse();
      const from = kegAt();
      paintKeg(keg = 0);
      await blowKeg(before, g, step.cells, step.sticks, from, () => sfx.boom());
    } else if (step.type === 'bolt') {
      cheer();
      if (sceneName === 'aurora') { say('The northern lights bring fish!'); await lightGrid(before, g, step.cells, i => { if (!i) sfx.pearl(); }); }
      else { say('Lightning strikes!'); await strikeGrid(before, g, step.cells, i => { audio.thunder(i ? .4 : .9, .08); sfx.zap(i); }); }
    } else if (step.type === 'climb') {
      say('Mags swings aboard'); sfx.reel(); cheer(); await climbAboard(before, g, step.cells[0]);
    } else if (step.type === 'net') {
      say('A net full of fish'); sfx.reel(); wait(900).then(sfx.hit); await castNet(before, g, step.cells);
    } else if (step.type === 'giant') {
      const [c, r] = step.cells[0];
      say('Something big is down there…'); sfx.lurk(); speak('deep', .1); wait(900).then(sfx.wave);
      await surface(before, g, [c, r], () => { sfx.giant(); speak('giant', .5); say(`A giant tuna worth ${coins(g[c][r].v)}`); cheer(); });
    } else if (step.type === 'shoal') {
      sfx.win(chain + 1, 1);
      say(`A shoal of ${step.wins[0].cells.length} pays ${coins(step.wins[0].amount)}`);
      add(step.total);
      const marks = step.wins.map(w => L.marks.addChild(outline(w.cells, GLOW.fish)));
      step.wins.forEach(w => { const m = middle(w.cells); w.cells.forEach(([c, r]) => perform(symAt(g, c, r))); pop(coins(w.amount), m.x, m.y, 60); });
      await wait(900);
      marks.forEach(m => m.destroy({ children: true }));
    } else if (step.type === 'bait') {
      say('The bait makes every fish worth more'); sfx.level(); await feedFish(step, before);
    } else if (step.type === 'catch') {
      cheer(true);
      for (const [i, h] of step.hauls.entries()) {
        if (h.gold) { sfx.trigger(); speak('gold', .7); await perform(symAt(g, h.c, h.r)); if (!replay) await pickBarrel(h.by); }
        say(h.gold ? `The golden catch: ×${h.by}` : step.hauls.length > 1 ? `Skipper ${i + 1} of ${step.hauls.length} reels them in` : 'Reel them in!');
        sfx.reel(); if (!i) chat();
        await haulIn(g, h, step.fish, i === step.hauls.length - 1, x => tally(x.giant ? FISH.length : x.kind), sfx.fish, onGrid('bar'), () => { add(h.amount); sfx.coin(); $('win').animate([{ scale: 1 }, { scale: 1.45 }, { scale: 1 }], 300); });
      }
      say(`The catch pays ${coins(step.total)}`);
    } else if (step.type === 'cast') {
      const [c, r] = step.at;
      say('Mags casts from the quay'); sfx.reel();
      await castLine(g, step.at, () => { tally(g[c][r].kind); add(step.total); sfx.coin(); }, () => sfx.fish(4));
      say(`She lands ${g[c][r].kind === 7 ? 'the king herring' : 'a ' + FISH[g[c][r].kind][0]}, worth ${coins(step.total)}`);
    }
    before = g;
  }
  return won;
}

const fishName = kind => FISH[kind]?.[0].replace('king', 'king herring') || 'giant tuna';
// The catch book. A first medal at 10 of a kind, then 100, then 1,000.
const MEDALS = [[10, 500], [100, 2500], [1000, 20000]];
function tally(kind) {
  if (replay) return;
  const n = save.caught[kind] = (save.caught[kind] || 0) + 1, medal = MEDALS.find(m => m[0] === n);
  const grams = weigh(kind, rand), was = save.heavy[kind];
  if (grams > was) {
    save.heavy[kind] = grams;
    // the first few of a kind beat each other all the time, and small fry isn't news
    if (kind >= 2 && n > 4 && !medal && !(heaviest?.kind > kind)) heaviest = { kind, grams };
  }
  if (!medal) return;
  save.bal += medal[1];
  toast(`${num(n)} ${fishName(kind)} caught: ${num(medal[1])} coins`);
}
let heaviest = null; // the best new record of this spin or trip, told once it is over
function tellWeight() {
  if (heaviest) toast(`Your heaviest ${fishName(heaviest.kind)} yet: ${sayWeight(heaviest.grams)}`);
  heaviest = null;
}
// Notices are pinned up one at a time, so two at once never cover each other.
let notices = Promise.resolve();
function toast(text) {
  notices = notices.then(async () => {
    $('notice').textContent = text;
    $('notice').hidden = false;
    sfx.ding();
    await later(1700);
    $('notice').hidden = true;
    await later(120);
  });
}

const tellJobs = done => done.forEach(j => toast(`Job done: ${JOBS[j.id].say(goalOf(j))}`));

function record(result, win, note) {
  save.log.unshift({ bet: cost(), win, note });
  save.log.length = Math.min(30, save.log.length);
  const s = save.stats;
  s.best = Math.max(s.best, win);
  s.bestTimes = Math.max(s.bestTimes, Math.round(win / bet() * 10) / 10);
  if (result?.caught) s.hauls++;
}
const noteOf = r => {
  if (r.spins) return `${r.spins} free games`;
  if (r.steps.some(s => s.type === 'rush')) return 'A herring rush';
  if (r.caught) return 'A catch';
  if (r.steps.at(-1).type === 'cast') return 'A cast from the quay';
  const best = r.steps.flatMap(s => s.wins || []).reduce((a, w) => w.amount > (a?.amount || 0) ? w : a, null);
  return best ? `${best.cells.length} ${names[best.s]}` : 'No win';
};

// ---- the best spins, kept whole so they can be watched again
const BEST = KEY + 'Best', BEST_ROWS = 5, BEST_FROM = 10; // spins that paid at least this many times the bet
let bests = [];
try { const old = JSON.parse(localStorage.getItem(BEST)); if (Array.isArray(old)) bests = old.filter(x => x.steps?.length && x.steps.every(s => s.grid?.length === COLS && s.grid.every(col => col.length === ROWS)) && x.won > 0 && x.bet > 0).slice(0, BEST_ROWS); } catch { /* none kept */ }
const storeBests = () => { try { localStorage.setItem(BEST, JSON.stringify(bests)); } catch { /* nothing to be done */ } };
function keepBest(result, stake, level) {
  if (result.won < BEST_FROM || (bests.length === BEST_ROWS && result.won <= bests.at(-1).won)) return;
  bests.push({ mode: result.mode, steps: result.steps, won: result.won, bet: stake, level, note: noteOf(result), at: Date.now() });
  bests.sort((a, b) => b.won - a.won);
  bests.length = Math.min(BEST_ROWS, bests.length);
  storeBests();
}
async function watch(best) {
  if (busy || auto) return;
  busy = true;
  ui();
  const was = grid.shown, sea = best.mode === 'free';
  replay = best;
  try {
    $('game').classList.add('again');
    $('jobs').children[1].textContent = 'Replay';
    if (sea) { await Promise.race([loadSkies(), later(2500)]); await roll(() => { sail(best.steps.some(x => x.type === 'bolt') ? 1 : 0, true); audio.play('sea'); }); }
    setWin(0);
    setTide(0);
    clock.rate = 1;
    sfx.spin();
    await act({ ...best, grid: best.steps.at(-1).grid }, 0);
    setWin(Math.round(best.won * best.bet));
    clock.rate = 1;
    if (best.won >= 15) await celebrate(best.won, Math.round(best.won * best.bet)); else await niceWin(Math.round(best.won * best.bet));
  } catch (e) { console.error(e); bests = bests.filter(x => x !== best); storeBests(); } // kept by an older version and no longer playable
  if (sea) await roll(() => { setScene('day', true); audio.play(tuneOf(harbour)); audio.air(harbour); });
  replay = null;
  $('game').classList.remove('again');
  $('jobs').children[1].textContent = 'Jobs';
  if (was) showGrid(was);
  setTide(0);
  setWin(lastWin);
  say('Back to the game');
  busy = false;
  ui();
}

// ---- one paid spin
async function spin() {
  if (busy) return;
  if (save.bal < cost()) { auto = 0; ui(); return outOfCoins(); }
  busy = true;
  $('pays').hidden = true;
  const b = bet();
  lastWin = 0;
  save.bal -= cost();
  save.stats.spins++;
  const result = playSpin(save.only ? 'only' : 'base', rand, { extra: save.extra, quiet: save.quiet[save.bi] }), win = Math.round(result.won * b);
  const jobsDone = countJobs(save.jobs, result);
  const had = save.lamp[save.bi], lamp = fillLamp(had, result);
  save.lamp[save.bi] = lamp.oil;
  if (!save.only) save.quiet[save.bi] = caughtOne(result) ? 0 : save.quiet[save.bi] + 1;
  let bell = null;
  if (!save.only) {
    POTS.forEach((p, i) => { save.grown[i] += p[2]; });
    if (rand() < BELL) {
      bell = newBarrels(rand);
      bell.prize = potOf(bell.win);
      save.grown[bell.win] = 0;
      save.stats.pots++;
    }
  }
  if (result.spins || lamp.full) save.round = { b: setOut(result.spins || FREE[3]), bet: b };
  const found = bell || save.round ? null : dredge(save.finds, rand), extra = (bell?.prize || 0) + (found?.coins || 0);
  save.bal += win + extra;
  waiting = win + extra;
  record(result, win, bell ? 'The harbour bell' : noteOf(result));
  keepBest(result, b, 0);
  keep();
  clock.rate = held ? 2.6 : save.turbo ? 1.9 : 1;
  setWin(0);
  setTide(0);
  say(save.only ? 'Fish only. Where is Mags?' : 'Good luck');
  sfx.spin();
  turnRing();
  ui();
  await act(result, 0);
  setWin(win);
  if (!save.only && !result.spins && result.lights) { const fed = feedLamp(result.grid, had, lamp.full); if (lamp.full) await fed; }
  clock.rate = 1;
  if (win >= 15 * b) { release(); await celebrate(win / b, win); }
  else if (win >= 5 * b) await niceWin(win);
  if (result.spins) say(`${result.lights} lighthouses: ${result.spins} free games!`);
  else if (lamp.full) say('The lamp is full: free games!');
  else if (!win) {
    const fish = result.grid.flat().filter(x => x.s === 'fish').length;
    const left = !save.only && result.lights && LAMP - lamp.oil <= 20 && LAMP - lamp.oil;
    say(result.lights === 2 ? 'So close: two lighthouses' : left ? `The lamp needs ${left} more` : fish > 2 ? `${fish} fish got away` : ['No win this time', 'No bites', 'Quiet water'][some(3)]);
  }
  waiting = extra;
  tellJobs(jobsDone);
  tellWeight();
  ui();
  if (bell) { auto = 0; release(); await potsRound(bell); waiting = 0; }
  if (found) { await showFind(found); waiting = 0; }
  if (++since >= 5 && !bell && !save.round && (isGiftDay() || isNewYear()) && save.gift !== dayOf()) { release(); await openGift(); }
  if (save.round) { auto = 0; release(); await freeGames(); } else lastWin = win;
  keep();
  busy = false;
  ui();
}
let since = 0; // spins since the game was opened
// The Christmas presents. What is in each is settled before one is picked, and the coins are banked at once.
async function openGift() {
  await Promise.race([Promise.all(['gift', 'gift_open'].map(n => Object.assign(new Image(), { src: `img/${n}.webp` }).decode().catch(() => {}))), later(4000)]);
  const gifts = newGifts(rand);
  sfx.trigger();
  openChoose(isNewYear() ? 'Happy New Year' : 'Happy Christmas', 'Mags has three presents. Open one.', [0, 1, 2].map(i => `<button class="barrel gift" aria-label="Present ${i + 1}"><img src="img/gift.webp" alt=""></button>`).join(''), false, 'winter');
  const buttons = [...$('chooseRow').children];
  buttons[0].focus({ preventScroll: true });
  const mine = await new Promise(done => {
    const t = setTimeout(() => done(1), 15000);
    buttons.forEach((x, i) => { x.onclick = () => { clearTimeout(t); done(i); }; });
  });
  const show = (x, i) => { x.classList.add('open', i === mine ? 'hit' : 'dull'); x.innerHTML = `<img src="img/gift_open.webp" alt=""><b>${num(gifts[i])}</b>`; };
  save.gift = dayOf();
  save.bal += gifts[mine];
  waiting = gifts[mine];
  keep();
  buttons.forEach(x => { x.disabled = true; });
  sfx.barrel(); sfx.level();
  show(buttons[mine], mine);
  $('chooseSay').textContent = `${num(gifts[mine])} coins for you`;
  await later(900);
  sfx.coin();
  buttons.forEach((x, i) => { if (i !== mine) show(x, i); });
  await later(1700);
  $('choose').hidden = true;
  waiting = 0;
}
// A treasure comes up over the grid, and the last of a set is paid in full view.
async function showFind({ id, name, again, set, coins }) {
  const box = $('find'), pic = box.firstElementChild;
  pic.src = `img/find/${id}.webp`;
  await Promise.race([pic.decode().catch(() => {}), later(1500)]);
  box.children[1].textContent = `A ${name}!`;
  box.children[2].textContent = again ? `You have one, so it sells for ${num(coins)}` : 'Kept in your catch book';
  box.hidden = false;
  sfx.wave(); sfx.level(); cheer();
  const mid = { x: COLS * UNIT / 2, y: ROWS * UNIT * .42 };
  splash(mid, 16, 1.4); sparkle(mid, 20, 0xffe08a);
  await later(save.turbo ? 1300 : 2100);
  if (again) sfx.coin();
  box.hidden = true;
  if (!set) return;
  sfx.trigger();
  await award({ pic: `img/find/${id}.webp`, title: set, big: coins, say: 'All four treasures of this set are yours.', go: 'Collect', after: 9, view: 'wreck' });
}
// Between an ordinary win and a big one: the sum stands on the grid for a moment in a shower of coins.
async function niceWin(coins) {
  const x = COLS * UNIT / 2, y = ROWS * UNIT / 2;
  cheer(); sfx.coin(); sfx.win(4);
  coinBurst(x, y, 22);
  pop('Nice win', x, y - 74, 74, '#ffffff', '#0a3f9a', 760);
  pop(num(coins), x, y + 36, 120, '#ffe24a', '#8a1408', 760);
  await wait(save.turbo ? 350 : 1000);
}
async function celebrate(times, coins) {
  audio.duck(true);
  sfx.big(0);
  speak('big', .35);
  ['hero', 'tide', 'bar'].forEach(id => $(id).classList.add('away'));
  mags.visible = false;
  await bigWin(times, coins, num, level => { if (level) { sfx.big(level); speak(level > 1 ? 'life' : 'huge', .3); } }, sfx.tick);
  mags.visible = true;
  ['hero', 'tide', 'bar'].forEach(id => $(id).classList.remove('away'));
  audio.duck(false);
}
let turns = 0;
function turnRing() { $('spin').firstElementChild.style.rotate = `${++turns * 360}deg`; }

// ---- autoplay
// `limits`: stop once this many coins are lost overall, or after one win this big. 0 means no limit.
// Keeps a phone's screen on while the game plays by itself.
let awake = null;
async function stayAwake(on) {
  try {
    if (on) awake = await navigator.wakeLock?.request('screen');
    if (!on || !auto) { awake?.release(); awake = null; }
  } catch { /* not allowed here: the screen dims as usual */ }
}
async function autoplay(n, limits = {}) {
  auto = n;
  stayAwake(true);
  const from = save.bal;
  while (auto > 0) {
    await spin();
    if (auto && limits.loss && from - save.bal >= limits.loss) { auto = 0; say('Autoplay stopped at your loss limit'); }
    if (auto && limits.win && lastWin >= limits.win) { auto = 0; say(`Autoplay stopped on a win of ${num(lastWin)}`); }
    if (auto > 0) { auto--; ui(); await wait(save.turbo ? 120 : 380); }
  }
  stayAwake(false);
  ui();
}

// ---- free games
function paintKeg(n, now) {
  $('sticks').innerHTML = Array.from({ length: KEG }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('');
  $('keg').classList.toggle('hot', n > 0);
  if (now) { $('keg').classList.remove('now'); void $('keg').offsetWidth; $('keg').classList.add('now'); }
}
const PERKS = {
  games: { pic: 'img/pic/light.webp', name: `${BOTTLE_GAMES} more games`, say: `${BOTTLE_GAMES} extra free games to start with` },
  head: { pic: 'img/pic/herring.webp', name: 'Head start', say: 'The smallest fish are one size bigger from the first cast' },
  bait: { pic: 'img/pic/bait.webp', name: 'Full buckets', say: `Bait buckets turn up ${BOTTLE_MORE.bait} times as often` },
  crew: { pic: 'img/pic/gold.webp', name: 'Short crew', say: `Only ${BOTTLE_CREW} skippers are needed for bigger fish, not ${CREW}` },
  skippers: { pic: 'img/pic/skipper.webp', name: 'All hands', say: 'A quarter more skippers land' }
};
// The bottle that is opened was drawn when the round began, so closing the page can't be used to pick again.
async function openBottles(b) {
  openChoose('Message in a bottle', 'Open one. What it says holds for all your free games.', [0, 1, 2].map(i => `<button class="barrel bottle" data-i="${i}" aria-label="Bottle ${i + 1}"><img src="img/bottle.webp" alt=""></button>`).join(''), false, 'sea');
  const buttons = [...$('chooseRow').children];
  buttons[0].focus({ preventScroll: true });
  const mine = await new Promise(done => {
    const t = setTimeout(() => done(1), 15000);
    buttons.forEach((x, i) => { x.onclick = () => { clearTimeout(t); done(i); }; });
  });
  const rest = [...b.others], note = (x, id, dull) => { x.classList.add('open', dull ? 'dull' : 'hit'); x.innerHTML = `<span class="scroll"><img src="${PERKS[id].pic}" alt=""><b>${PERKS[id].name}</b></span>`; };
  buttons.forEach(x => { x.disabled = true; });
  sfx.barrel(); sfx.level();
  note(buttons[mine], b.perk);
  $('chooseSay').textContent = PERKS[b.perk].say;
  await later(900);
  buttons.forEach((x, i) => { if (i !== mine) note(x, rest.pop(), true); });
  await later(1900);
  $('choose').hidden = true;
}
// A new round with its bottle already drawn.
function setOut(spins, level) {
  const { win, rest } = newBottles(rand);
  return { ...newFree(spins, level, win), others: rest, shut: true };
}
const FACES = i => `img/pic/${fishPic(i)}.webp`;
function sail(sky, quick) { setSky(sky, quick); audio.air(sceneName); }
// What the trip has caught so far, kept with the round: how many of each kind, the giant last.
function countFish(b, result) {
  const catchStep = result.steps.find(x => x.type === 'catch');
  if (!catchStep) return;
  b.fish ||= [...FISH, 'giant'].map(() => 0);
  for (const [c, r] of catchStep.fish) { const x = catchStep.grid[c][r]; b.fish[x.giant ? FISH.length : x.kind]++; }
}
function paintLeft(n) {
  $('left').textContent = n || 'Last';
  $('left').nextElementSibling.textContent = n > 1 ? 'free games left' : n ? 'free game left' : 'free game';
}
function paintTrip(b, now) {
  paintLeft(b.left);
  $('crew').lastElementChild.hidden = crewOf(b) < CREW;
  [...$('crew').children].forEach((li, i) => { li.classList.toggle('on', i < b.crew); li.classList.toggle('now', i === now); });
  $('leastPic').src = FACES(b.level);
  $('leastSay').textContent = `Fish from ${short(FISH[b.level][1] * bet())}`;
}
// A skipper leaves the grid for her place on the sign, which lies above the canvas, so she flies as part of the page.
async function takeSeat({ x, y, pic }, seat) {
  const k = grid.size / UNIT, to = seat.getBoundingClientRect(), size = 1.1 * grid.size, fly = new Image();
  const from = { x: grid.x + x * k - size / 2, y: grid.y + y * k - size / 2 }, end = { x: to.left + to.width / 2 - size / 2, y: to.top + to.height / 2 - size / 2 };
  fly.src = `img/pic/${pic}.webp`;
  fly.className = 'flyer';
  fly.style.width = fly.style.height = size + 'px';
  document.body.append(fly);
  await run(420, t => {
    const e = t * t * (3 - 2 * t);
    fly.style.transform = `translate(${from.x + (end.x - from.x) * e}px, ${from.y + (end.y - from.y) * e - Math.sin(t * Math.PI) * 40}px) scale(${1 + .25 * Math.sin(t * Math.PI) - (1 - to.width / size) * e})`;
  });
  fly.remove();
}
async function roll(change) {
  sfx.wave();
  $('roll').hidden = false;
  await new Promise(go => setTimeout(go, 750));
  change();
  await new Promise(go => setTimeout(go, 750));
  $('roll').hidden = true;
}
async function freeGames(quiet) { // quiet: nothing on the grid won them
  const { b, bet: stake } = save.round;
  audio.duck(true);
  if (!quiet) await lightUp(sfx.light);
  sfx.trigger();
  speak('free', .5);
  const extra = b.shut && b.perk === 'games' ? BOTTLE_GAMES : 0, first = b.level - (b.shut && b.perk === 'head' ? 1 : 0);
  await award({ pic: 'img/pic/light.webp', title: b.played ? 'Back at sea' : 'Free games', big: String(b.left - extra),
    say: `${first ? `You start with ${FISH[first][0]} or bigger. ` : ''}Every ${b.shut ? CREW : crewOf(b)} skippers make the smallest fish bigger and add ${MORE} games.${b.ended ? '' : ' A herring rush ends the trip.'}`, go: b.shut ? 'Open a bottle' : 'Set sail', after: 9, view: 'sea' });
  loadSkies(); audio.decode('storm').catch(() => {});
  if (b.shut) { await openBottles(b); b.shut = false; keep(); }
  warm.now = true;
  await restReady;
  await roll(() => { sail(skyOf(b), true); $('lamp').hidden = true; $('logo').style.visibility = 'hidden'; $('trip').hidden = false; paintTrip(b); paintKeg(keg = b.keg || 0); setTide(0); audio.play('sea'); setWin(0); say('Out to sea'); });
  audio.duck(false);
  winShown = Math.round(b.won * stake);
  $('win').textContent = num(winShown);
  while (b.left > 0) {
    const was = b.won, level = b.level, crew = b.crew, result = playSpin('free', rand, b);
    const { win, up } = freeStep(b, result), jobsDone = countJobs(save.jobs, result);
    countFish(b, result);
    keepBest(result, stake, level);
    keep();
    clock.rate = save.turbo ? 1.7 : 1;
    setTide(0);
    paintLeft(Math.max(0, b.left - up.length * MORE));
    say(b.left > up.length * MORE ? `Free game ${b.played}` : 'Last free game');
    if (b.left === up.length * MORE) speak('last', .2);
    sfx.spin();
    turnRing();
    await act(result, Math.round(was * stake));
    setWin(Math.round(b.won * stake));
    // the skippers climb onto the meter one at a time
    let l = level, n = crew;
    const aboard = result.grid.flatMap((col, c) => col.flatMap((x, r) => x.s === 'skipper' ? [{ ...at(c, r), pic: x.gold ? 'gold' : 'skipper' }] : []));
    for (let i = 0; i < result.skippers && l < TOP_LEVEL; i++) {
      await takeSeat(aboard[i], $('crew').children[n]);
      n++;
      paintTrip({ left: b.left - up.length * MORE, crew: n, level: l, perk: b.perk }, n - 1);
      sfx.light(n);
      await wait(260);
      if (n === crewOf(b)) {
        l++; n = 0;
        sfx.level();
        cheer(true);
        speak('more', .3);
        sail(skyOf(b, l));
        await banner(`${FISH[l][0][0].toUpperCase() + FISH[l][0].slice(1)} or bigger`, `Smallest fish now pays ${short(FISH[l][1] * stake)}\n${MORE} more games`, fishPic(l));
        if (skyOf(b, l) === 1) say('A storm! Watch for lightning'); else if (skyOf(b, l) === 2) say('The northern lights!');
      }
    }
    sail(skyOf(b));
    paintTrip(b);
    paintKeg(keg = b.keg);
    tellJobs(jobsDone);
    clock.rate = 1;
    if (!b.left && b.won >= 15) await wait(500); // the whole trip is about to be celebrated
    else if (win >= 25) await celebrate(win, Math.round(win * stake));
    else if (win >= 8) await niceWin(Math.round(win * stake));
    await wait(save.turbo ? 150 : 420);
  }
  const total = Math.round(b.won * stake);
  save.bal += total;
  waiting = total;
  save.stats.free++;
  save.stats.bestFree = Math.max(save.stats.bestFree, total);
  save.log.unshift({ bet: 0, win: total, note: `Free games, ${b.played} played` });
  save.log.length = Math.min(30, save.log.length);
  save.stats.best = Math.max(save.stats.best, total);
  save.stats.bestTimes = Math.max(save.stats.bestTimes, Math.round(b.won * 10) / 10);
  save.round = null;
  keep();
  audio.duck(true);
  if (b.won >= 15) await celebrate(b.won, total);
  if (b.won >= 15) speak('trip', .3);
  await award({ pic: 'img/net.webp', title: 'The catch is in', big: b.won >= 15 ? num(total) : total, say: `${b.played} free games. ${b.level ? `You got the smallest fish up to ${FISH[b.level][0]}.` : ''}`, go: 'Back to harbour', after: 9, view: sceneName,
    fish: (b.fish || []).map((n, kind) => [kind, n]).filter(x => x[1]).slice(-5).reverse() });
  await roll(() => { setScene('day', true); $('lamp').hidden = false; $('trip').hidden = true; $('logo').style.visibility = ''; setTide(0); audio.play(tuneOf(harbour)); audio.air(harbour); });
  audio.duck(false);
  waiting = 0;
  setWin(total, 1);
  say(`Your free games paid ${num(total)}`);
  tellWeight();
  ui();
}
// A line of news over the grid.
async function banner(title, sub, pic) {
  const box = L.top.addChild(new PIXI.Container()), W = COLS * UNIT, H = ROWS * UNIT;
  const board = box.addChild(new PIXI.NineSliceSprite({ texture: tex.panel, leftWidth: 104, rightWidth: 104, topHeight: 104, bottomHeight: 104 }));
  board.scale.set(.52); board.width = (W - 16) / .52; board.height = H * .72 / .52; board.position.set(8, H * .14);
  const s = box.addChild(new PIXI.Sprite(tex.sym[pic]));
  s.anchor.set(.5); s.scale.set(1.05); s.position.set(W / 2, H * .35);
  const t = box.addChild(label(title, 66, '#ffe24a', '#8a1408')), u = box.addChild(label(sub, 36, '#ffffff', '#0a2f52', 'center'));
  t.anchor.set(.5); u.anchor.set(.5); t.position.set(W / 2, H * .555); u.position.set(W / 2, H * .7);
  for (const x of [t, u]) if (x.width > W - 110) x.scale.set((W - 110) / x.width);
  box.alpha = 0;
  sparkle({ x: W / 2, y: H * .37 }, 24);
  await tween(box, { alpha: 1 }, 160);
  run(1500, k => { s.x = W / 2 + Math.sin(k * 9) * 14; s.rotation = Math.sin(k * 14) * .1; });
  await wait(1500);
  await tween(box, { alpha: 0 }, 200);
  box.destroy({ children: true });
}

// ---- full-screen moments made of page parts
// Shows a prize and waits for the button, or for `after` seconds.
// `big` as a number counts up; as text it just stands there.
function award({ pic, title, big, say: text, go, after, fish, view }) {
  setView('award', view);
  $('awardPic').src = pic;
  $('awardTitle').textContent = title;
  const total = typeof big === 'number' && big, from = performance.now();
  let shown = !total;
  const count = now => {
    const k = shown ? 1 : Math.min(1, Math.max(0, (now - from - 250) / 1100));
    $('awardBig').textContent = num(Math.round(total * (1 - (1 - k) ** 3)));
    if (k < 1) requestAnimationFrame(count); else if (!shown) { shown = true; sfx.hit(); }
  };
  if (total) count(from); else $('awardBig').textContent = big;
  $('awardSay').textContent = text;
  $('awardFish').hidden = !fish?.length;
  $('awardFish').innerHTML = (fish || []).map(([kind, n], i) => `<li style="animation-delay:${.5 + i * .13}s"><img src="${FISH[kind] ? FACES(kind) : 'img/pic/giant.webp'}" alt="${FISH[kind]?.[0] || 'giant tuna'}"><b>×${num(n)}</b></li>`).join('');
  $('awardGo').textContent = go;
  $('award').hidden = false;
  $('awardGo').focus({ preventScroll: true });
  return new Promise(done => {
    const close = () => { shown = true; clearTimeout(timer); $('award').hidden = true; $('awardGo').onclick = null; sfx.tap(); done(); };
    const timer = after && setTimeout(close, after * 1000);
    $('awardGo').onclick = () => { if (shown) close(); else shown = true; }; // a tap during the count only finishes it
  });
}
// A pop-up can stand before a painted view of the sea instead of the dimmed game.
function setView(id, name) {
  $(id).classList.toggle('view', !!name);
  if (name) SIDES.forEach(k => $(id).style.setProperty('--view' + k, `url(img/${name + k}.jpg)`));
}
const barrel = i => `<button class="barrel" data-i="${i}" aria-label="Barrel ${i + 1}"><img src="img/barrel.webp" alt=""></button>`;
function openChoose(title, text, html, many, view) {
  setView('choose', view);
  $('chooseTitle').textContent = title;
  $('chooseSay').textContent = text;
  $('chooseRow').className = many ? 'many' : '';
  $('chooseRow').innerHTML = html;
  $('choose').hidden = false;
}
const later = ms => new Promise(go => setTimeout(go, ms));
// The golden skipper's three barrels. What the player gets is settled already; the other two show what else there was.
async function pickBarrel(by) {
  openChoose('Golden skipper', 'Pick a barrel to multiply the catch', [0, 1, 2].map(barrel).join(''));
  const buttons = [...$('chooseRow').children];
  buttons[0].focus({ preventScroll: true });
  const mine = await new Promise(done => {
    const t = setTimeout(() => done(1), 8000);
    buttons.forEach((b, i) => { b.onclick = () => { clearTimeout(t); done(i); }; });
  });
  const rest = shuffle(MULTS.map(m => m[0]).filter(m => m !== by), rand);
  buttons.forEach(b => { b.disabled = true; });
  const show = (b, m, dull) => { b.classList.add('open', dull ? 'dull' : 'hit'); b.insertAdjacentHTML('beforeend', `<b>×${m}</b>`); };
  show(buttons[mine], by);
  sfx.barrel(); sfx.hit(); sfx.level();
  await later(650);
  buttons.forEach((b, i) => { if (i !== mine) show(b, rest.pop(), true); });
  await later(1000);
  $('choose').hidden = true;
}
// The harbour pots: turn barrels until three boats match.
async function potsRound(bell) {
  audio.duck(true);
  sfx.ding(); await later(350); sfx.ding(); await later(350); sfx.ding(); speak('bell', .5);
  const head = () => `<div class="tally">${POTS.map(([name], i) => `<div>${name[0].toUpperCase() + name.slice(1)}<b>${short(i === bell.win ? bell.prize : potOf(i))}</b>${[0, 1, 2].map(k => `<i class="${k < found[i] ? 'on' : ''}"></i>`).join('')}</div>`).join('')}</div>`;
  const found = [0, 0, 0];
  openChoose('The harbour bell', 'Turn the barrels. Three boats the same win that pot.', head() + Array.from({ length: BARRELS }, (_, i) => barrel(i)).join(''), true, harbour);
  const buttons = [...$('chooseRow').querySelectorAll('.barrel')];
  buttons[0].focus({ preventScroll: true });
  const turn = (b, i, dull) => { b.disabled = true; b.classList.add('open'); if (dull) b.classList.add('dull'); b.dataset.pot = i; b.setAttribute('aria-label', POTS[i][0]); b.innerHTML = `<img src="img/${POTS[i][0]}.webp" alt="">`; };
  await new Promise(done => {
    let n = 0;
    buttons.forEach(b => {
      b.onclick = () => {
        if (n >= bell.order.length || b.disabled) return;
        const pot = bell.order[n++];
        turn(b, pot);
        sfx.barrel();
        found[pot]++;
        $('chooseRow').querySelector('.tally').outerHTML = head();
        found[pot] === 2 ? sfx.tense() : sfx.light(found[pot] + pot);
        if (n === bell.order.length) done();
      };
    });
  });
  sfx.trigger();
  buttons.forEach(b => { if (+b.dataset.pot === bell.win) b.classList.add('hit'); });
  await later(900);
  buttons.filter(b => !b.disabled).forEach((b, i) => turn(b, bell.rest[i], true));
  await later(1100);
  $('choose').hidden = true;
  const [name] = POTS[bell.win];
  save.log.unshift({ bet: 0, win: bell.prize, note: `The ${name} pot` });
  save.log.length = Math.min(30, save.log.length);
  await celebrate(bell.prize / bet(), bell.prize);
  await award({ pic: `img/${name}.webp`, title: `The ${name} pot`, big: num(bell.prize), say: 'All yours. The pot starts growing again from here.', go: 'Collect', after: 0, view: 'sea' });
  audio.duck(false);
}

// The card gamble on the last win. The suits are drawn, because phones swap the typed ones for emoji.
const PIPS = {
  hearts: 'M16 29C6 20 2 15 2 9.500A7.200 7.200 0 0 1 16 7a7.200 7.200 0 0 1 14 2.500C30 15 26 20 16 29z', diamonds: 'M16 1.500 27 16 16 30.500 5 16z',
  spades: 'M16 2C10 9 3 13 3 19a6.300 6.300 0 0 0 11.200 3.900C14 26 13 28.500 10.500 30h11C19 28.500 18 26 17.800 22.900A6.300 6.300 0 0 0 29 19C29 13 22 9 16 2z',
  clubs: 'M16 2a6.500 6.500 0 0 0-5.600 9.800A6.500 6.500 0 1 0 14.300 22C14 25.500 13 28.500 10.500 30h11C19 28.500 18 25.500 17.700 22a6.500 6.500 0 1 0 3.900-10.200A6.500 6.500 0 0 0 16 2z',
};
async function gambleRound() {
  if (busy || !lastWin) return;
  busy = true;
  let stake = lastWin, rounds = 0;
  const past = [], mark = Object.fromEntries(Object.entries(PIPS).map(([s, d]) => [s, `<svg class="pip" viewBox="0 0 32 32" aria-hidden="true"><path d="${d}"/></svg>`])), red = s => s === 'hearts' || s === 'diamonds';
  const draw = card => {
    openChoose(stake ? `Gamble ${num(stake)}` : 'Gone', card ? card.text : 'Red or black doubles it. The right suit pays four times.', `
      <div class="card ${card ? 'up ' + (red(card.suit) ? 'red' : '') : ''}">${card ? mark[card.suit].replace('pip', 'pip c').repeat(2) + mark[card.suit] : '<img src="img/logo.webp" alt="">'}</div>
      <div class="past">${past.map(s => `<span class="${red(s) ? 'red' : ''}">${mark[s]}</span>`).join('')}</div>
      <div class="bets"><button class="two red" data-g="red">Red ×2</button><button class="two" data-g="black">Black ×2</button>
      ${SUITS.map(s => `<button class="suit ${red(s) ? 'red' : ''}" data-g="${s}" aria-label="${s}, times 4">${mark[s]}<span>×4</span></button>`).join('')}</div>
      <button class="cta" data-g="">${stake ? 'Collect' : 'Back'}</button>`, false, harbour);
  };
  draw();
  ui();
  while (stake && rounds < GAMBLE_ROUNDS) {
    const guess = await new Promise(done => { $('chooseRow').querySelectorAll('[data-g]').forEach(b => { b.onclick = () => done(b.dataset.g); }); });
    if (!guess) break;
    const r = gamble(guess, rand), next = stake * r.times;
    save.bal += next - stake;
    keep();
    stake = next;
    past.unshift(r.suit); past.length = Math.min(8, past.length);
    rounds++;
    const over = stake && rounds === GAMBLE_ROUNDS;
    draw({ suit: r.suit, text: r.times ? over ? 'Right again, and that is the limit.' : 'Right! Go again, or collect.' : `It was ${r.suit}. That win is gone.` });
    r.times ? sfx.win(rounds, 0) : sfx.lose();
    if (!stake || over) {
      $('chooseRow').querySelectorAll('.bets button').forEach(b => { b.disabled = true; });
      await new Promise(done => { $('chooseRow').querySelector('.cta').onclick = done; });
    }
    ui();
  }
  sfx.coin();
  $('choose').hidden = true;
  if (rounds) { save.log.unshift({ bet: 0, win: stake, note: `Gamble, ${rounds} card${rounds > 1 ? 's' : ''}` }); save.log.length = Math.min(30, save.log.length); }
  save.stats.best = Math.max(save.stats.best, stake);
  lastWin = 0;
  winShown = 0;
  setWin(stake, 1);
  keep();
  busy = false;
  ui();
  $('spin').focus({ preventScroll: true });
}

// Buying free games.
async function buy(kind) {
  const price = BUY[kind] * BETS[save.bi];
  if (busy || save.bal < price) return;
  busy = true;
  lastWin = 0;
  save.bal -= price;
  save.round = { b: setOut(FREE[3], kind === 'super' ? SUPER_LEVEL : 0), bet: BETS[save.bi] };
  save.log.unshift({ bet: price, win: 0, note: kind === 'super' ? 'Bought big free games' : 'Bought free games' });
  save.log.length = Math.min(30, save.log.length);
  keep();
  ui();
  await freeGames(true);
  busy = false;
  ui();
}

// ---- controls
// Left alone for a while, the spin button asks for attention.
let idle = 0, tip = 0;
const TIPS = ['Mags catches every fish in view', 'Hold the spin button to keep going', 'Tap a symbol to see what it pays', '3 lighthouses start free games', `A giant tuna pays up to ${GIANTS.at(-1)[0]}×`, 'The king herring pays 1,000×', 'A rush can come on any spin', 'Fill the lamp for free games', 'Mystery shells all open to one symbol', '5 or more touching make a win'];
setInterval(() => {
  idle = busy || auto || panel.open ? 0 : idle + 1;
  // With no win on show, the bar explains the game a line at a time. The last three lines aren't true of Fish only.
  if (idle > 5 && idle % 5 === 1 && $('bar').classList.contains('zero')) {
    say(TIPS[tip++ % (TIPS.length - (save.only ? 4 : 0))]);
    $('info').ariaLive = 'off';
    $('info').animate([{ opacity: 0, translate: '0 6px' }, { opacity: 1, translate: '0 0' }], 350);
  }
  $('spin').classList.toggle('call', idle > 9);
  if (app.renderer) rest(idle > 19 || panel.open);
}, 1000);
for (const e of ['pointerdown', 'keydown']) addEventListener(e, () => { idle = 0; if (app.renderer) rest(false); }, true);
const hurry = () => { if (busy) clock.rate = 3.2; };
// Keep the spin button pressed for one quick spin after another, until something bigger happens.
let held = false, pressed = 0, swallow = false;
const release = () => { clearTimeout(pressed); held = false; $('spin').classList.remove('held'); };
$('spin').onpointerdown = e => {
  swallow = false;
  if (e.button || auto || replay) return;
  pressed = setTimeout(async () => {
    held = swallow = true;
    $('spin').classList.add('held');
    hurry();
    while (held) {
      if (busy) { await later(60); continue; }
      if (save.bal < cost() || $('game').inert || document.querySelector('dialog[open], .cover:not([hidden])')) return release();
      await spin();
      await later(90);
    }
  }, 450);
};
for (const e of ['pointerup', 'pointercancel', 'blur']) addEventListener(e, release);
$('spin').oncontextmenu = e => e.preventDefault();
$('spin').onclick = () => {
  if (swallow) { swallow = false; return; }
  if (auto) { auto = 0; ui(); return; }
  if (busy) return hurry();
  sfx.tap();
  spin();
};
// A tap on a symbol between spins shows what it pays at this bet, beside it. The next tap puts the card away.
function showPays({ clientX, clientY }) {
  const box = $('well').getBoundingClientRect(), g = grid.shown;
  let c = Math.floor((clientX - box.left) / box.width * COLS), r = Math.floor((clientY - box.top) / box.height * ROWS), x = g?.[c]?.[r];
  if (x?.s === 'body') { const at = [[c - 1, r], [c, r - 1], [c - 1, r - 1]].find(([a, b]) => g[a]?.[b]?.giant); if (at) { [c, r] = at; x = g[c][r]; } }
  if (!x || x.s === 'body' || x.s === 'water') return;
  const b = BETS[save.bi], fish = x.s === 'fish';
  const [pic, name] = fish ? x.giant ? ['giant', 'Giant tuna'] : [fishPic(x.kind), title(fishName(x.kind))] : { skipper: x.gold ? ['gold', 'Golden skipper'] : ['skipper', 'Mags the skipper'], light: ['light', 'Lighthouse'], bait: ['bait', 'Bait bucket'] }[x.s] || [x.s, SHOWN[x.s]];
  const say = fish ? `Worth ${num(x.v * b)} when Mags catches it` : { skipper: 'Wild, and she catches every fish in view', light: '3 or more start free games. The rest go to the lamp', bait: 'Makes every fish worth more before a catch' }[x.s];
  $('pays').innerHTML = `${img(pic)}<div><strong>${name}</strong>${say ? `<p>${say}</p>` : `<dl>${SIZES.map((s, i) => `<dt>${s}</dt><dd>${short(PAY[x.s][i] * b)}</dd>`).join('')}</dl>`}</div>`;
  $('pays').hidden = false;
  // under the symbol in the upper rows, above it in the lower ones, and never past the frame
  const w = $('pays').offsetWidth / box.width * COLS, left = Math.max(0, Math.min(COLS - w, c + (x.giant ? 1 : .5) - w / 2)), low = r > 1;
  Object.assign($('pays').style, { left: `calc(${(left / COLS * 100).toFixed(2)}% )`, top: `calc(var(--border) + var(--well) * ${((low ? r : r + (x.giant ? 2 : 1)) / COLS).toFixed(3)})`, translate: low ? '0 -100%' : '' });
  sfx.tap();
  if (syms.has(x.id)) perform(symAt(g, c, r), 700);
}
addEventListener('pointerdown', () => { payOpen = !$('pays').hidden; $('pays').hidden = true; }, true);
let payOpen = false;
$('well').onclick = e => { if (busy) hurry(); else if (!auto && !payOpen) showPays(e); };
$('stage').onclick = hurry;
$('fast').onclick = () => { save.turbo = !save.turbo; sfx.tap(); keep(); ui(); };
$('gambleGo').onclick = () => { sfx.tap(); gambleRound(); };
$('mute').onclick = () => { const on = !(save.music || save.effects || save.voice); save.music = save.effects = save.voice = on; keep(); paintSound(); sfx.tap(); };
addEventListener('keydown', e => {
  if (e.code !== 'Space' || e.repeat || $('game').inert || document.querySelector('dialog[open], .cover:not([hidden])') || e.target.closest('button')) return;
  e.preventDefault();
  $('spin').click();
});
onSuspense = () => sfx.tense();
onHit = () => sfx.hit();
// thunder follows the lightning; at sunset the storm is still too far off to hear
onStrike = power => { if (power > .4) audio.thunder(power > .55 ? .8 : .3 + Math.random() * .2, power > .55 ? .1 : .4 + Math.random()); };
fishLabel = v => short(v * bet());
// Focus moves to each new button for keyboards and screen readers. The ring only shows once a key is used.
addEventListener('keydown', () => document.body.classList.add('keys'), true);
addEventListener('pointerdown', () => document.body.classList.remove('keys'), true);
