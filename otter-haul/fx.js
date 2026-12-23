// Otter Haul effects: helpers, timing, coins and sparks, win lines, banners and big win moments.
const $ = id => document.getElementById(id);
const el = (tag, cls = '', html = '') => { const n = document.createElement(tag); n.className = cls; n.innerHTML = html; return n; };
const fmt = n => Math.round(n).toLocaleString('en');
// Values printed on a fish have to fit the cell: 12,500 becomes 12.5K.
const short = n => n >= 10000 ? `${+(n / 1000).toFixed(1)}K` : fmt(n);
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const restart = (node, cls) => { node.classList.remove(cls); void node.offsetWidth; node.classList.add(cls); };
const read = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } };
const write = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage is optional */ } };

/* ---------- timing ---------- */
let turbo = false, hurry = false;
let party = null;          // what a tap does while a full-screen moment is up
const flights = new Set(); // animations a skip should finish
const waits = new Set();
function wait(ms) {
  if (hurry) ms = Math.min(ms, 60);
  return new Promise(resolve => {
    const done = () => { waits.delete(done); clearTimeout(timer); resolve(); };
    const timer = setTimeout(done, turbo ? ms / 2.5 : ms);
    waits.add(done);
  });
}
function skip() {
  hurry = true;
  [...waits].forEach(done => done());
  flights.forEach(a => a.finish());
}

/* ---------- coins and sparks ---------- */
const particles = (() => {
  const canvas = $('sparks'), g = canvas.getContext('2d'), coin = new Image(), live = [];
  coin.src = 'img/coin.webp';
  let last = 0, ratio = 1;
  function frame(now) {
    const dt = Math.min(.04, (now - last) / 1000);
    last = now;
    g.clearRect(0, 0, canvas.width, canvas.height);
    for (let i = live.length - 1; i >= 0; i--) {
      const p = live[i];
      if ((p.wait -= dt) > 0) continue;
      p.age += dt;
      p.vy += p.pull * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.age > p.life || p.y > innerHeight + 60) { live.splice(i, 1); continue; }
      if (p.coin) {
        // a spinning coin is the same picture squeezed sideways
        const turn = Math.cos(p.turn + p.age * p.speed), w = Math.max(.12, Math.abs(turn)) * p.size;
        g.save();
        g.translate(p.x * ratio, p.y * ratio);
        g.rotate(p.tilt);
        g.drawImage(coin, -w / 2 * ratio, -p.size / 2 * ratio, w * ratio, p.size * ratio);
        g.restore();
      } else {
        g.globalCompositeOperation = 'lighter';
        g.globalAlpha = 1 - p.age / p.life;
        g.fillStyle = p.colour;
        g.beginPath();
        g.arc(p.x * ratio, p.y * ratio, p.size * (1 - p.age / p.life * .6) * ratio, 0, 7);
        g.fill();
        g.globalAlpha = 1;
        g.globalCompositeOperation = 'source-over';
      }
    }
    if (live.length) requestAnimationFrame(frame);
    else { last = 0; canvas.hidden = true; }
  }
  function add(list) {
    if (calm.matches || !list.length) return;
    if (!last) {
      ratio = Math.min(2, devicePixelRatio || 1);
      canvas.width = innerWidth * ratio;
      canvas.height = innerHeight * ratio;
      canvas.hidden = false;
      last = performance.now();
      requestAnimationFrame(frame);
    }
    live.push(...list.slice(0, 260 - live.length));
  }
  const between = (a, b) => a + Math.random() * (b - a);
  const newCoin = over => ({ coin: coin.naturalWidth > 0, colour: '#ffc84a', age: 0, wait: 0, life: 5, pull: 1500, turn: between(0, 6), speed: between(7, 15), tilt: between(-.6, .6), size: between(18, 36), ...over });
  return {
    // thrown up from below the screen
    fountain: n => add(Array.from({ length: n }, () => newCoin({ x: innerWidth * between(.3, .7), y: innerHeight + 20, vx: between(-.45, .45) * innerWidth, vy: -between(1, 1.62) * Math.sqrt(1500 * innerHeight), wait: between(0, .7) }))),
    rain: n => add(Array.from({ length: n }, () => newCoin({ x: between(0, innerWidth), y: -40, vx: between(-40, 40), vy: between(60, 360), pull: 900, wait: between(0, 1.1) }))),
    sparks: (x, y, n = 14, colour = '#ffd566') => add(Array.from({ length: n }, () => {
      const a = between(0, 6.283), v = between(40, 260);
      return { colour, age: 0, wait: 0, life: between(.3, .8), pull: 260, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, size: between(1.5, 4.500) };
    }))
  };
})();
const shower = n => particles.rain(n);
function sparkle(node, n, colour) {
  const box = node.getBoundingClientRect();
  particles.sparks(box.left + box.width / 2, box.top + box.height / 2, n, colour);
}
const shake = () => { if (!calm.matches) restart($('cab'), 'shake'); };

/* ---------- messages ---------- */
const say = text => { $('info').textContent = text; };
// The win meter counts up to a new amount instead of jumping.
let shownWin = 0, winFrame = 0;
function setWin(value, bump) {
  cancelAnimationFrame(winFrame);
  const from = shownWin, put = n => { shownWin = n; $('win').textContent = fmt(n); };
  $('bar').classList.toggle('won', value > 0);
  if (!bump || calm.matches || turbo || value <= from) return put(value);
  const t0 = performance.now();
  restart($('winBox'), 'bump');
  const step = now => {
    const k = Math.min(1, Math.max(0, (now - t0) / 420));
    put(k < 1 ? from + (value - from) * k : value);
    if (k < 1) winFrame = requestAnimationFrame(step);
  };
  winFrame = requestAnimationFrame(step);
}
// The Captain beside the reels: 'cast', 'cheer' or 'gulp'.
function mood(name) { alive.act($('mascot'), name); }

async function banner(title, sub, ms = 1100, art = '', look = art ? 'royal' : '') {
  const b = $('banner');
  b.className = look;
  b.innerHTML = `${art}<b class="gold">${title}</b><span>${sub}</span>`;
  alive.add(b);
  b.querySelectorAll('.actor').forEach(a => { a.dataset.mood = 'win'; });
  b.classList.add('on');
  await wait(ms);
  b.classList.remove('on');
}

// A wave rises over the whole screen and `change` runs while it hides everything. Then the water
// clears, to be under it from now on, or drops away again when the scene is above it.
async function wave(change, drop = false) {
  const sea = $('wave');
  hurry = false;
  sfx.wave();
  if (calm.matches) return change();
  sea.hidden = false;
  const pace = turbo ? 2.5 : 1, move = (frames, duration, easing) => {
    const a = sea.animate(frames, { duration: duration / pace, easing, fill: 'both' });
    flights.add(a);
    return a.finished.then(() => { flights.delete(a); return a; });
  };
  const low = 'translateY(108vh)', high = 'translateY(0)';
  const up = await move([{ transform: low }, { transform: high }], 900, 'cubic-bezier(.5, .05, .4, 1)');
  await change();
  await wait(160);
  const out = move(drop ? [{ transform: high }, { transform: low }] : [{ opacity: 1 }, { opacity: 0 }], 800, drop ? 'cubic-bezier(.6, 0, .8, .6)' : 'ease-in');
  up.cancel();
  // play goes on while the last of the water clears
  out.then(a => { a.cancel(); sea.hidden = true; });
}

/* ---------- big moments ---------- */
// [smallest win as a multiple of the bet, name]
const TIERS = [[10, 'Big haul'], [25, 'Mega haul'], [50, 'Epic haul'], [100, 'Legendary haul']];
const tierOf = x => TIERS.findLastIndex(t => x >= t[0]);

// Full-screen count of a win. The title climbs through the tiers as the count passes them.
// A first tap finishes the count, a second closes it.
function celebrate({ title, amount, bet, art = '', list = [], hold = 2600 }) {
  return new Promise(resolve => {
    const box = $('celebrate'), num = box.querySelector('.big'), top = tierOf(amount / bet);
    let tier = -1, counting = true, rush = false, timer = 0, ticked = 0;
    box.hidden = false;
    $('cTitle').textContent = title ?? TIERS[0][1];
    box.querySelector('.art').innerHTML = art && actor(art);
    box.querySelectorAll('.art .actor').forEach(a => { a.dataset.mood = 'win'; });
    alive.add(box);
    box.querySelector('ul').replaceChildren(...list.map((text, i) => {
      const li = el('li');
      li.textContent = text;
      li.style.animationDelay = `${.3 + i * .18}s`;
      return li;
    }));
    box.classList.remove('counted');
    audio.duck(true);
    if (top >= 0) sfx.fanfare(); else sfx.coins();
    const climb = to => {
      if (to <= tier) return;
      tier = to;
      box.dataset.tier = tier;
      if (!title) $('cTitle').textContent = TIERS[tier][1];
      restart($('cTitle'), 'slam');
      if (tier) sfx.tier(tier);
      particles.fountain(26 + tier * 22);
    };
    delete box.dataset.tier;
    const close = () => {
      clearTimeout(timer);
      box.hidden = true;
      party = null;
      audio.duck(false);
      resolve();
    };
    const settle = () => {
      counting = false;
      climb(top);
      box.classList.add('counted');
      restart(num, 'slam');
      sfx.coins();
      timer = setTimeout(close, turbo ? hold / 2 : hold);
    };
    party = () => { if (counting) rush = true; else close(); };
    box.focus({ preventScroll: true });
    const ms = calm.matches ? 0 : (1300 + Math.max(0, top + 1) * 1500) / (turbo ? 2.500 : 1), t0 = performance.now();
    const frame = now => {
      const k = rush || !ms ? 1 : Math.min(1, Math.max(0, (now - t0) / ms));
      const value = amount * (k * .35 + k ** 3 * .65);
      num.textContent = fmt(k < 1 ? value : amount);
      if (k < 1) climb(tierOf(value / bet));
      if (now - ticked > 70) { sfx.tick(); ticked = now; }
      if (k < 1) requestAnimationFrame(frame); else settle();
    };
    requestAnimationFrame(frame);
  });
}
$('celebrate').onclick = () => party?.();

/* ---------- picking a card or a bottle ---------- */
// Shows face-down things and waits for the player to pick one, then for a tap to go on. `choose(i)` settles the pick
// and returns the heading and hint to show after it. `face(i)` is what each one turns out to hold.
function pickOne({ look, lead, big, title, hint, back, count, face, choose, go }) {
  return new Promise(resolve => {
    const box = $('award');
    box.dataset.look = look;
    $('awardLead').textContent = lead;
    $('awardSpins').textContent = big;
    $('awardTitle').textContent = title;
    $('awardHint').textContent = hint;
    $('awardGo').textContent = go;
    $('awardGo').style.visibility = 'hidden';
    $('picks').innerHTML = Array.from({ length: count }, (_, i) => `<button aria-label="${look === 'cards' ? 'Card' : 'Bottle'} ${i + 1}">${back}</button>`).join('');
    const items = [...$('picks').children];
    box.hidden = false;
    items[0].focus({ preventScroll: true });
    let chosen = false, ended = false, timer = 0;
    const close = () => {
      if (ended) return;
      ended = true;
      clearTimeout(timer);
      box.hidden = true;
      party = null;
      resolve();
    };
    const turn = (i, cls) => {
      items[i].innerHTML = face(i);
      items[i].classList.add('turned', cls);
    };
    const take = async i => {
      if (chosen) return;
      chosen = true;
      clearTimeout(timer);
      const after = choose(i);
      turn(i, 'mine');
      sfx.pearl();
      sparkle(items[i], 40);
      $('awardHint').textContent = after.hint;
      if (after.big !== undefined) { $('awardSpins').textContent = after.big; restart($('awardSpins'), 'slam'); }
      if (after.title) $('awardTitle').textContent = after.title;
      if (after.great) { sfx.fanfare(); shower(50); }
      $('awardGo').style.visibility = '';
      $('awardGo').focus({ preventScroll: true });
      timer = setTimeout(close, 9000);
      await wait(700);
      items.forEach((_, k) => { if (k !== i) turn(k, 'other'); });
    };
    items.forEach((node, i) => { node.onclick = e => { e.stopPropagation(); if (chosen) close(); else take(i); }; });
    const any = () => take(Math.floor(Math.random() * count));
    timer = setTimeout(any, 25000); // nobody there: play on
    party = () => { if (chosen) close(); else any(); };
  });
}

// Free spins are won: the player turns over one of twelve cards. The pick is saved at once.
function awardFreeSpins(state) {
  sfx.tide();
  particles.fountain(40);
  const name = id => BOOSTS[id];
  return pickOne({ look: 'cards', lead: 'You have won', big: state.left, title: 'Free spins', hint: 'Pick a card', go: 'Start', back: pic('card'), count: state.cards.length,
    face: i => `<i>${pic(BOOST_ART[state.cards[i]])}</i><span>${BOOST_TAG[state.cards[i]]}</span>`,
    choose: i => {
      pickCard(state, i);
      commit();
      return { hint: name(state.cards[i]), big: state.left, great: state.cards[i] === 'all' };
    } });
}
const BOOST_ART = { spins: 'lantern', fish: 'perch', otters: 'otter', head: 'hook', row: 'net', crew: 'boat', tide: 'legend', all: 'gold' };
const BOOST_TAG = { spins: '+3', fish: 'Fish', otters: 'Otters', head: '+2', row: '4 rows', crew: '3 crew', tide: '×20', all: 'All' };

// Two lanterns washed up three bottles: one holds free spins, the others coins.
async function playBottles(round) {
  const { items } = round.bottles, { bet } = round;
  sfx.wave();
  await pickOne({ look: 'bottles', lead: 'Washed ashore', big: '3', title: 'Bottles', hint: 'Pick one. One of them holds free spins.', go: 'Go on', back: pic('bottle'), count: items.length,
    face: i => items[i].spins ? `<i>${pic('lantern')}</i><span>${items[i].spins} spins</span>` : `<i>${pic('gold')}</i><span>${fmt(items[i].v * bet)}</span>`,
    choose: i => {
      const { spins, v } = items[i];
      if (spins) {
        round.bottles = null;
        round.bonus = deal(spins);
        round.how.push('bonus');
        count({ feature: 1 });
      } else settle(round, v * bet, 'bottles');
      commit();
      return spins ? { hint: 'The message says: set sail!', big: spins, title: 'Free spins', great: true } : { hint: 'A purse of coins', big: fmt(v * bet), title: 'Coins' };
    } });
}
$('award').onclick = () => party?.();
