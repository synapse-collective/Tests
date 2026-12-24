// Herring Rush panels: rules, catch book, last spins, settings, bets, autoplay and boosts.
const svg = d => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const ICONS = {
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>', loud: '<path d="M4 9.5v5h3.5L12 18V6L7.500 9.500zM15.500 9a4 4 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11"/>', mute: '<path d="M4 9.5v5h3.5L12 18V6L7.500 9.500zM16 10l5 5M21 10l-5 5"/>',
  boosts: '<path d="M12 3l2.600 5.600 6 .7-4.500 4.100 1.200 6L12 16.400 6.700 19.400l1.200-6L3.400 9.300l6-.7z"/>', fast: '<path d="M13 2.500L5 13.500h6l-1 8 8-11h-6z"/>',
  auto: '<path d="M20 11a8 8 0 0 0-14.500-3.500M4 4v4h4M4 13a8 8 0 0 0 14.500 3.500M20 20v-4h-4"/>', spin: '<path d="M20 11.500A8 8 0 1 0 17.500 18M20.500 5.500v6h-6"/>'
};
$('menu').innerHTML = svg(ICONS.menu);
$('less').innerHTML = svg('<path d="M6 12h12"/>');
$('more').innerHTML = svg('<path d="M12 6v12M6 12h12"/>');
$('rules').firstElementChild.innerHTML = svg('<path d="M12 11v7M12 6.200v.1"/>');
for (const id of ['boosts', 'fast', 'auto']) $(id).firstElementChild.innerHTML = svg(ICONS[id]);
$('spin').querySelector('i').innerHTML = svg(ICONS.spin);
function paintSound() {
  const on = save.music || save.effects || save.voice;
  Object.assign(audio.on, { music: save.music && save.musicVol > 0, effects: save.effects && save.effectsVol > 0, voice: save.voice && save.voiceVol > 0, musicVol: save.musicVol / 70, effectsVol: save.effectsVol / 70, voiceVol: save.voiceVol / 70 });
  audio.volumes();
  $('mute').innerHTML = svg(on ? ICONS.loud : ICONS.mute);
  $('mute').setAttribute('aria-pressed', !on);
}

const panel = $('panel');
function openPanel(title, html, tabs) {
  if (!panel.open) sfx.open();
  $('panelTitle').textContent = title;
  $('tabs').hidden = !tabs;
  $('sheet').innerHTML = html;
  $('sheet').scrollTop = 0;
  if (!panel.open) panel.showModal();
}
// A tap outside the board closes it; its painted frame belongs to the board.
panel.addEventListener('click', e => { const r = panel.getBoundingClientRect(); if (e.clientX && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) panel.close(); });
const each = (sel, fn) => $('sheet').querySelectorAll(sel).forEach(b => { b.onclick = () => { sfx.tap(); fn(b); }; });
const img = name => `<img src="img/pic/${name}.webp" alt="">`;
const title = s => s[0].toUpperCase() + s.slice(1);

const SHOWN = { puffin: 'Puffin', lobster: 'Lobster', reel: 'Reel', ring: 'Lifebuoy', ace: 'Ace', king: 'King', queen: 'Queen', fish: 'Any fish' };
// A heading in the rules with its own painting.
const chapter = (pic, name) => `<h3 class="chapter" style="--pic:url(img/${pic === 'free' ? 'boost_free' : `ch_${pic}`}.webp)">${name}</h3>`;
const PAGES = {
  Rules: () => {
    const b = BETS[save.bi], li = (pic, name, text) => `<li class="sym">${img(pic)}<p><b>${name}.</b> ${text}</p></li>`;
    return `<p>Five or more of a symbol touching side by side or up and down make a block and pay. Paid blocks burst with every other copy of that symbol, new ones drop in, and it goes on until nothing pays. Some of the copies swept off turn into fish.</p>
    <h3>What blocks pay</h3><p>In coins, at your bet of ${num(b)}.</p>
    <table><tr><th>Block</th>${SIZES.map(s => `<th>${s}</th>`).join('')}</tr>${Object.entries(PAY).map(([s, p]) => `<tr><td>${img(s === 'fish' ? 'herring' : s).replace('alt=""', `alt="${SHOWN[s]}"`)}</td>${p.map(v => `<td>${short(v * b)}</td>`).join('')}</tr>`).join('')}</table>
    ${chapter('fish', 'What the fish are worth')}<ul class="fishes">${FISH.map((f, i) => `<li>${img(fishPic(i))}<b>${num(f[1] * b)}</b>${f[0] === 'king' ? 'King herring' : title(f[0])}</li>`).join('')}<li>${img('giant')}<b>${num(GIANTS[0][0] * b)}+</b>Giant tuna</li></ul>
    <h3>Special symbols</h3><ul>
    ${li('skipper', 'Mags the skipper', 'She is wild: she stands in for everything but fish, bait and lighthouses. Once the blocks are done she pays the value of every fish in view. Two skippers each pay for all of them.')}
    ${li('shell', 'Mystery shells', `About one ordinary spin in ${Math.round(1 / SHELL.base)} lands ${SHELLS[0]} to ${SHELLS[1]} shells. They all open to the same symbol, now and then to fish.`)}
    ${li('herring', 'Herring rush', `Now and then on an ordinary spin a shoal storms the grid. It turns up to ${RUSH_FISH[1]} symbols into fish and brings a skipper to catch them.`)}
    ${li('mackerel', 'Mags on the quay', `On ordinary spins with fish in view but no skipper, she sometimes casts her own line. She pulls in the best fish and you win its value. After ${QUIET} spins at one bet without a catch, she casts at the next fish you see.`)}
    ${li('gold', 'Golden skipper', `The same, but you pick one of three barrels to multiply her catch by ${MULTS.map(m => m[0]).join(', ').replace(/, (\d+)$/, ' or $1')}. Your barrel is settled before you pick.`)}
    ${li('light', 'Lighthouse', `The bonus symbol. 3, 4, 5 or 6 anywhere start ${FREE[3]}, ${FREE[4]}, ${FREE[5]} or ${FREE[6]} free games. With one or two in view, the beam sometimes finds the rest. If not, they go to the lamp beside the win meter, and ${LAMP} of them fill it and start ${FREE[3]} free games. Each bet has its own lamp, and Fish only doesn't fill it.`)}
    ${li('bait', 'Bait bucket', 'If a skipper is there to catch, it adds 1 to 5 times your bet to every fish first.')}
    ${li('giant', 'Giant tuna', `Once a skipper is aboard, a giant may leap out and land on four symbols. It is one fish, worth ${GIANTS[0][0]} to ${GIANTS.at(-1)[0]} times your bet, and counts as four squares in a shoal.`)}</ul>
    ${chapter('tide', 'The tide')}<p>Every symbol you win in a spin raises the tide along the top of the grid. ${TIDE[0][0]} bring in a shoal of fish, ${TIDE[1][0]} a bait bucket and ${TIDE[2][0]} a skipper.</p>
    ${chapter('free', 'Free games')}<p>Skippers and fish land more often. Every ${CREW} skippers turn the smallest fish into the next size up and add ${MORE} games, until every fish pays at least ${FISH[TOP_LEVEL][1]}× your bet. If ${PATIENCE} free games pass without a skipper, Mags climbs aboard in the next one that has a fish in view. The last game ends in a herring rush, with a skipper there to catch it. The sky turns stormy when the fish grow, and after that come the northern lights. Lighthouses don't land in free games.</p>
    <ul><li class="sym"><img src="img/bottle.webp" alt=""><p><b>Message in a bottle.</b> Before the first free game you open one of three bottles. One of five things is inside, and it lasts for the whole round: ${BOTTLE_GAMES} more games, fish that start one size bigger, bait buckets ${BOTTLE_MORE.bait} times as often, ${BOTTLE_CREW} skippers instead of ${CREW} for bigger fish, or a quarter more skippers. What you get is drawn before you pick.</p></li>
    <li class="sym"><img src="img/keg.webp" alt=""><p><b>Powder keg.</b> In free games, every winning block with a two by two square in it adds a stick of dynamite, up to ${KEG}. The next skipper aboard sets it off, and each stick turns up to ${KEG_FISH} symbols into fish.</p></li>
    <li class="sym"><img src="img/bolt.webp" alt=""><p><b>Lightning.</b> In the storm it strikes about one game in ${Math.round(1 / BOLT)} and turns ${BOLT_FISH[0]} to ${BOLT_FISH[1]} symbols into fish. After the storm the northern lights do the same.</p></li></ul>
    ${chapter('pots', 'The harbour pots')}<p>On any spin the bell can ring, about once in ${Math.round(1 / BELL)}. Turn barrels until three boats match and win that pot. The pots grow with every spin you play. The winner is drawn before your first barrel. The bell never rings in Fish only.</p>
    ${chapter('jobs', 'Harbour jobs')}<p>Three jobs are always up, and spins in free games count too. A finished job pays ${JOB_PAY.map(num).join(', ').replace(/, ([\d,]+)$/, ' or $1')} coins, whatever your bet. Jobs raise your rank, and ranks open new places to fish. A place changes the view, never the odds. The winter harbour is open to everyone from 1 December to 6 January.</p><p>The daily catch is worth ${num(DAILY)} coins, and ${num(DAILY)} more for each day in a row, up to ${num(DAILY * DAILY_TOP)}. One turn of the ship's wheel multiplies it by 1, 2, 3, 5 or 10. Its eight parts are equally likely.</p><p>From 24 to 26 December Mags brings three presents a day, worth ${GIFTS.map(num).join(', ').replace(/, ([\d,]+)$/, ' and $1')} coins, and you open one.</p>
    ${chapter('finds', 'Treasures')}<p>About one spin in ${Math.round(1 / FIND.odds)} brings up a treasure, and after ${FIND.sure} spins without one the next is sure. There are three sets of four in the catch book. A full set pays ${SETS.map(s => num(s[1])).join(', ').replace(/, ([\d,]+)$/, ' or $1')} coins, and a second of a kind sells for ${FIND.again}.</p>
    <h3>Gamble</h3><p>After a win you can put it all on a card: red or black doubles it, the right suit pays four times. The odds are exactly even, up to ${GAMBLE_ROUNDS} cards in a row.</p>
    <h3>Good to know</h3><p>Hold the spin button down for one quick spin after another. Tap any symbol between spins to see what it pays.</p><p>In the long run this game pays back about ${RETURNS.play}% of what is bet, ${RETURNS.extra}% with the extra bet, ${RETURNS.only}% in Fish only, and ${RETURNS.free}% and ${RETURNS.super}% of the price of bought free games. Coins from jobs and the catch book come on top. One spin or one round of free games pays at most ${num(CAP)}× your bet. Coins are for play only. They can't be bought, cashed in or swapped for anything.</p>`;
  },
  'Catch book': () => `<p>Catch 10, 100 and 1,000 of a kind for ${MEDALS.map(m => num(m[1])).join(', ').replace(/, ([\d,]+)$/, ' and $1')} coins. The weight is your heaviest so far.</p><ul class="fishes">${[...FISH, ['giant']].map((f, i) => `<li class="${save.caught[i] ? '' : 'none'}">${img(FISH[i] ? fishPic(i) : 'giant')}<b>${num(save.caught[i] || 0)}</b>${{ king: 'King herring', giant: 'Giant tuna' }[f[0]] || title(f[0])}${save.heavy[i] ? `<small>${sayWeight(save.heavy[i])}</small>` : ''}<span class="medals">${MEDALS.map(m => `<i class="${save.caught[i] >= m[0] ? 'on' : ''}"></i>`).join('')}</span></li>`).join('')}</ul>
    <h3>Treasures</h3><p>Spins now and then bring one up. A full set pays its coins once.</p>${SETS.map(([name, pay, items]) => { const n = Object.keys(items).filter(k => save.finds.got.includes(k)).length; return `<div class="find ${n === 4 ? 'whole' : ''}"><b>${name}</b><em>${n === 4 ? 'Paid' : ''} ${num(pay)}</em>${Object.entries(items).map(([id, t]) => `<span class="${save.finds.got.includes(id) ? '' : 'none'}"><img src="img/find/${id}.webp" alt="" loading="lazy">${save.finds.got.includes(id) ? title(t) : 'Not found'}</span>`).join('')}</div>`; }).join('')}
    <h3>Records</h3><dl>${[['Spins played', num(save.stats.spins)], ['Biggest win', num(save.stats.best)], ['Best win against the bet', save.stats.bestTimes + '×'], ['Best free games', num(save.stats.bestFree)], ['Free games rounds', num(save.stats.free)], ['Pots won', num(save.stats.pots)]].map(([a, v]) => `<dt>${a}</dt><dd>${v}</dd>`).join('')}</dl>`,
  'Last spins': () => (bests.length ? `<h3>Watch your best again</h3><div id="bests">${bests.map((x, i) => `<button class="row" data-w="${i}" ${busy || auto ? 'disabled' : ''}>${img(BEST_PIC(x))}<b>${num(x.won * x.bet)}</b><span>${x.note}${x.mode === 'free' ? ' in free games' : ''}, ${num(x.won)}× the bet</span><em aria-hidden="true">&#9654;</em></button>`).join('')}</div><h3>Last 30 spins</h3>` : '') + (save.log.length ? `<table class="log"><tr><th>What happened</th><th>Bet</th><th>Win</th></tr>${save.log.map(l => `<tr><td>${linePic(l.note) ? `<img src="img/${linePic(l.note)}.webp" alt="">` : '<i></i>'}<span>${l.note}</span></td><td>${l.bet ? num(l.bet) : ''}</td><td>${num(l.win)}</td></tr>`).join('')}</table>` : `<p>Your last 30 spins will be listed here. A spin that pays ${BEST_FROM}× your bet or more is kept, so you can watch it again.</p>`),
  Settings: () => `${[['music', 'Music'], ['effects', 'Sound effects'], ['voice', 'Mags\'s voice']].map(([k, t]) => `<label class="slide"><span>${t}</span><input type="range" min="0" max="100" step="5" data-vol="${k}" value="${save[k] ? save[k + 'Vol'] : 0}" style="--at:${save[k] ? save[k + 'Vol'] : 0}%"></label>`).join('')}
    <button class="switch" data-k="turbo" aria-pressed="${save.turbo}">Turbo spins</button>
    <button class="plain" id="again">Start over</button><p>Starting over sets your coins back to ${num(START)} and clears the catch book, your jobs and your rank.</p>`
};
// A small picture for each line of the last spins.
const linePic = note => {
  const block = Object.keys(names).find(k => note.endsWith(' ' + names[k])), boat = POTS.find(x => note === `The ${x[0]} pot`);
  return block ? `pic/${block === 'fish' ? 'herring' : block}` : boat ? boat[0] : { 'A catch': 'pic/skipper', 'A herring rush': 'pic/herring', 'A cast from the quay': 'pic/mackerel', 'The harbour bell': 'barrel' }[note] || (/free games/i.test(note) ? 'pic/light' : /^Gamble/.test(note) ? 'pic/gold' : '');
};
const BEST_PIC = x => x.note === 'A herring rush' ? 'herring' : x.note === 'A catch' ? 'skipper' : x.note === 'A cast from the quay' ? 'mackerel' : 'puffin';
function openMenu(page) {
  $('tabs').innerHTML = Object.keys(PAGES).map(p => `<button role="tab" aria-selected="${p === page}">${p}</button>`).join('');
  [...$('tabs').children].forEach(b => { b.onclick = () => { sfx.tap(); openMenu(b.textContent); }; });
  openPanel(page, PAGES[page](), true);
  each('.switch', b => { save[b.dataset.k] = !save[b.dataset.k]; b.setAttribute('aria-pressed', save[b.dataset.k]); keep(); paintSound(); ui(); });
  $('sheet').querySelectorAll('[data-vol]').forEach(x => {
    const k = x.dataset.vol;
    x.oninput = () => { x.style.setProperty('--at', x.value + '%'); save[k + 'Vol'] = +x.value; save[k] = +x.value > 0; paintSound(); };
    x.onchange = () => { if (!save[k]) save[k + 'Vol'] = 70; keep(); if (k === 'effects') sfx.coin(); if (k === 'voice') speak('got'); };
  });
  each('[data-w]', b => { const best = bests[+b.dataset.w]; panel.close(); watch(best); });
  const again = $('again');
  if (again) again.onclick = () => {
    if (busy) { again.textContent = 'Finish this spin first'; return; }
    if (again.dataset.sure) { const { music, effects, voice, musicVol, effectsVol, voiceVol, turbo, daily, gift } = save; save = { ...fresh(), music, effects, voice, musicVol, effectsVol, voiceVol, turbo, daily, gift, seen: true }; placePics('day').then(p => { usePlace('day', p); audio.play('day'); audio.air('day'); }).catch(console.error); lastWin = 0; bests = []; storeBests(); setWin(0); keep(); ui(); panel.close(); } else { again.dataset.sure = 1; again.textContent = 'Tap again to clear'; }
  };
}
$('menu').onclick = () => { sfx.tap(); openMenu('Settings'); };
$('rules').onclick = () => { sfx.tap(); openMenu('Rules'); };
const nudge = by => { sfx.tap(); save.bi = Math.max(0, Math.min(BETS.length - 1, save.bi + by)); lastWin = 0; keep(); ui(); relabel(); };
$('less').onclick = () => nudge(-1);
$('more').onclick = () => nudge(1);
$('lamp').onclick = () => { sfx.tap(); openPanel('The lamp', `<ul><li class="sym">${img('light')}<p>Every lighthouse that lands is kept here. ${LAMP} of them fill the lamp and start ${FREE[3]} free games.</p></li></ul><p>You have ${save.lamp[save.bi]} of ${LAMP} at your bet of ${num(BETS[save.bi])}. Each bet has a lamp of its own. Fish only doesn't fill it.</p>`); };
$('pots').onclick = () => { sfx.tap(); openPanel('Harbour pots', `<ul>${POTS.map(([name, seed], i) => `<li class="sym"><img src="img/${name}.webp" alt=""><p><b>${title(name)}: ${num(potOf(i))}</b><br>Starts at ${seed}× your bet and grows with every spin.</p></li>`).join('')}</ul><p>The bell can ring on any spin. Turn barrels until three boats match, and that pot is yours.</p>`); };

// The jobs board: three jobs, your rank, and the places it opens.
function openJobs() {
  const { list, stars, place } = save.jobs, rank = rankOf(stars), next = RANKS[rank + 1], open = openPlaces(stars);
  const today = dayOf(), fresh = dailyReady(save.daily, today), days = fresh ? dailyStreak(save.daily, today) : Math.min(DAILY_TOP, save.daily.streak + 1);
  openPanel('Harbour jobs', `<ul class="jobs"><li class="${fresh ? 'done' : ''}"><img src="img/net.webp" alt=""><p>${fresh ? `Today's catch${days > 1 ? `, day ${days} in a row` : ''}` : `Tomorrow's catch is worth ${num(DAILY * days)}`}</p>${fresh ? `<button class="pay" id="daily">Spin the wheel</button>` : `<div class="week">${Array.from({ length: DAILY_TOP }, (_, i) => `<i class="${i < save.daily.streak ? 'on' : ''}"></i>`).join('')}</div>`}</li>${list.map((j, i) => {
    const goal = goalOf(j), done = j.done === goal;
    return `<li class="${done ? 'done' : ''}">${img(JOBS[j.id].pic)}<p>${JOBS[j.id].say(goal)}</p>${done ? `<button class="pay" data-job="${i}">Collect ${short(JOB_PAY[j.size])}</button>` : `<div class="meter"><i style="width:${j.done / goal * 100}%"></i><span>${j.done} of ${goal}</span></div><em>${short(JOB_PAY[j.size])}</em>`}</li>`;
  }).join('')}</ul>
    <div class="rank"><img src="img/rank${rank}.webp" alt=""><h3>${RANKS[rank][1]}</h3>${next ? `<div class="meter big"><i style="width:${(stars - RANKS[rank][0]) / (next[0] - RANKS[rank][0]) * 100}%"></i><span>${next[0] - stars} more job${next[0] - stars > 1 ? 's' : ''} to go</span></div><p>Next rank: ${next[1]}. It brings ${num(next[2])} coins${next[3] ? ` and opens the ${PLACES[next[3]]}` : ''}.</p>` : '<p>You have reached the highest rank.</p>'}</div>
    <ul class="ranks">${RANKS.map(([, name], i) => `<li class="${i > rank ? 'none' : i === rank ? 'on' : ''}"><img src="img/rank${i}.webp" alt="${name}"></li>`).join('')}</ul>
    <h3>Where to fish</h3><div class="places">${Object.entries(PLACES).map(([id, name]) => `<button data-place="${id}" aria-pressed="${id === place}" ${open.includes(id) ? '' : 'disabled'} style="background-image:url(img/${id}_s.webp)"><b>${name}</b><span>${id === place ? 'Fishing here' : id === 'winter' && open.includes(id) && rank < RANKS.findIndex(r => r[3] === id) ? 'Open for Christmas' : open.includes(id) ? 'Fish here' : `Opens at ${RANKS.find(r => r[3] === id)[1]}`}</span></button>`).join('')}</div>`);
  if (fresh) $('daily').onclick = () => { sfx.tap(); panel.close(); turnWheel(); };
  each('[data-job]', b => {
    const got = collectJob(save.jobs, +b.dataset.job, rand);
    if (!got) return;
    save.bal += got.coins;
    keep(); ui(); sfx.coin();
    if (!got.up) return openJobs();
    panel.close();
    sfx.trigger();
    const [, name, , opens] = got.up;
    award({ pic: `img/rank${rankOf(save.jobs.stars)}.webp`, title: name, big: num(got.coins), say: opens ? `A new rank, and the ${PLACES[opens]} is open to fish.` : 'A new rank for your work around the harbour.', go: opens ? 'Go there' : 'Collect', after: 0, view: opens || harbour })
      .then(() => opens && moveTo(opens));
  });
  each('[data-place]', b => { panel.close(); moveTo(b.dataset.place); });
}
// The daily catch: one turn of the ship's wheel. What it stops at is drawn and banked before it moves.
async function turnWheel() {
  const today = dayOf();
  if (busy || auto || !dailyReady(save.daily, today)) return;
  busy = true;
  ui();
  await Promise.race([Promise.all(['wheel', 'hub'].map(n => Object.assign(new Image(), { src: `img/${n}.webp` }).decode().catch(() => {}))), later(4000)]);
  const streak = dailyStreak(save.daily, today), base = DAILY * streak, part = 360 / WHEEL.length;
  openChoose('Today\'s catch', `${streak > 1 ? `Day ${streak} in a row. ` : ''}The wheel multiplies ${num(base)} coins`, `<div id="wheel"><div class="disc">${WHEEL.map((x, i) => `<b style="rotate:${i * part}deg">×${x}</b>`).join('')}</div><i></i></div><button class="cta" id="turn">Spin</button>`, false, harbour);
  $('turn').focus({ preventScroll: true });
  await new Promise(go => { $('turn').onclick = go; });
  const at = some(WHEEL.length), pay = base * WHEEL[at];
  save.daily = { day: today, streak };
  save.bal += pay;
  waiting = pay;
  keep();
  $('turn').disabled = true;
  sfx.reel();
  // Slows down over four seconds, with a click for each part that passes the pointer.
  const wheel = $('wheel').firstElementChild, end = 360 * 5 - at * part + (rand() - .5) * part * .7;
  let gone = 0;
  await new Promise(done => {
    const from = performance.now();
    const step = now => {
      const k = Math.min(1, Math.max(0, now - from) / 4200), a = end * (1 - (1 - k) ** 3), n = Math.floor(a / part + .5);
      wheel.style.rotate = a + 'deg';
      if (n !== gone) { gone = n; sfx.tick(); }
      if (k < 1) requestAnimationFrame(step); else done();
    };
    requestAnimationFrame(step);
  });
  wheel.children[at].classList.add('on');
  sfx.hit(); sfx.level();
  await later(900);
  $('choose').hidden = true;
  sfx.trigger();
  await award({ pic: 'img/net.webp', title: 'Today\'s catch', big: pay, say: `${num(base)} coins, ×${WHEEL[at]}. Come back tomorrow for ${num(DAILY * Math.min(DAILY_TOP, streak + 1))} or more.`, go: 'Collect', after: 9, view: harbour });
  waiting = 0;
  busy = false;
  ui();
}
async function moveTo(place) {
  if (busy || place === save.jobs.place) return;
  busy = true;
  ui();
  say('Setting sail…');
  try {
    const pics = await placePics(place);
    await roll(() => { usePlace(place, pics); audio.play(tuneOf(place)); audio.air(place); save.jobs.place = place; if (place === 'winter') save.wintered = true; keep(); say(PLACES[place]); });
  } catch (e) { console.error(e); say('That place could not load. Try again in a moment.'); }
  busy = false;
  ui();
}
$('jobs').onclick = () => { sfx.tap(); openJobs(); };

$('betBox').onclick = () => {
  sfx.tap();
  openPanel('Your bet', `<div class="chips">${BETS.map((b, i) => `<button data-i="${i}" aria-pressed="${i === save.bi}">${num(b)}</button>`).join('')}</div><p>Wins, fish and pots all grow with your bet.${save.only ? ` Fish only costs ${ONLY_COST} times this.` : save.extra ? ' The extra bet adds half again.' : ''}</p>`);
  each('[data-i]', b => { save.bi = +b.dataset.i; lastWin = 0; keep(); ui(); relabel(); panel.close(); });
};
// Fish on the grid show what they would pay at the new bet.
function relabel() { syms.forEach(s => { if (s.tag) { s.tag.text = fishLabel(s.cell.v); s.tag.scale.set(1); if (s.tag.width > 84) s.tag.scale.set(84 / s.tag.width); } }); }
$('auto').onclick = () => {
  sfx.tap();
  if (auto) { auto = 0; return ui(); }
  const pickOne = (id, list, on) => `<div class="chips" id="${id}">${list.map(([v, t]) => `<button data-v="${v}" aria-pressed="${v === on}">${t}</button>`).join('')}</div>`, c = cost();
  openPanel('Autoplay', `<h3>Spins</h3>${pickOne('spins', [10, 25, 50, 100, 250, 500].map(n => [n, n]), 25)}
    <h3>Stop if I lose</h3>${pickOne('loss', [[0, 'Off'], ...[10, 25, 100].map(k => [k * c, short(k * c)])], 0)}
    <h3>Stop on a win of</h3>${pickOne('gain', [[0, 'Off'], ...[10, 50, 200].map(k => [k * bet(), short(k * bet())])], 0)}
    <p>It always stops for free games and the harbour bell. Tap the big button to stop it yourself.</p><div id="autoFoot"><button class="cta" id="autoGo">Start</button></div>`);
  each('.chips button', b => { [...b.parentNode.children].forEach(o => o.setAttribute('aria-pressed', o === b)); });
  const chosen = id => +$(id).querySelector('[aria-pressed=true]').dataset.v;
  $('autoGo').onclick = () => { const n = chosen('spins'), limits = { loss: chosen('loss'), win: chosen('gain') }; panel.close(); autoplay(n, limits); };
};
$('boosts').onclick = () => {
  sfx.tap();
  const b = BETS[save.bi], card = (id, name, text, price, on) => `<button class="boost" style="--pic:url(img/boost_${id}.webp)" data-b="${id}" ${on === undefined ? '' : `aria-pressed="${on}"`} ${on === undefined && save.bal < price ? 'disabled' : ''}><b>${name}</b><span>${text}</span><em>${short(price)}</em></button>`;
  openPanel('Boosts', `<h3>On every spin</h3>
    ${card('extra', 'Extra bet', `Free games come ${EXTRA_SAY} as often.`, b * EXTRA.cost, save.extra)}
    ${card('only', 'Fish only', 'Only fish, skippers and lighthouses land. No blocks.', b * ONLY_COST, save.only)}
    <h3>Go straight to sea</h3>
    ${card('free', `${FREE[3]} free games`, 'The usual start, with sprats.', b * BUY.free)}
    ${card('super', `${FREE[3]} big free games`, `Starts with ${FISH[SUPER_LEVEL][0]}: every fish pays ${FISH[SUPER_LEVEL][1]}× or more.`, b * BUY.super)}
    <p>Prices are for your bet of ${num(b)}.</p>`);
  each('[data-b]', x => {
    const id = x.dataset.b;
    if (id === 'extra' || id === 'only') {
      save[id] = !save[id];
      if (save[id]) save[id === 'extra' ? 'only' : 'extra'] = false;
      keep(); ui();
      $('sheet').querySelectorAll('[aria-pressed]').forEach(o => o.setAttribute('aria-pressed', save[o.dataset.b]));
    } else {
      const big = id === 'super', price = b * BUY[id];
      openPanel(big ? 'Big free games' : 'Free games', `<div class="deal" style="--pic:url(img/boost_${id}.webp)"><p>${FREE[3]} free games${big ? `, starting with ${FISH[SUPER_LEVEL][0]} or bigger` : ''}, at your bet of ${num(b)}.</p><b>${num(price)}</b><small>You have ${num(save.bal)}</small></div><button class="cta" id="yes">Buy</button>`);
      $('yes').onclick = () => { panel.close(); buy(id); };
    }
  });
};
const EXTRA_SAY = 'more than twice';
function outOfCoins() {
  const poor = save.bal < BETS[0] * 50;
  openPanel('Not enough coins', poor ? `<p>The harbour master stands you ${num(REFILL)} coins to get going again.</p><button class="cta" id="refill">Take the coins</button>` : `<p>That spin costs ${num(cost())} and you have ${num(save.bal)}. Lower your bet or turn off a boost.</p><button class="cta" id="lower">Change bet</button>`);
  if (poor) $('refill').onclick = () => { save.bal += REFILL; while (save.bi && cost() * 20 > save.bal) { save.only = save.extra = false; save.bi--; } keep(); ui(); relabel(); sfx.coin(); panel.close(); };
  else $('lower').onclick = () => { panel.close(); $('betBox').click(); };
}
