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
  const on = save.music || save.effects;
  Object.assign(audio.on, { music: save.music && save.musicVol > 0, effects: save.effects && save.effectsVol > 0, musicVol: save.musicVol / 70, effectsVol: save.effectsVol / 70 });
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
const PAGES = {
  Rules: () => {
    const b = BETS[save.bi], li = (pic, name, text) => `<li class="sym">${img(pic)}<p><b>${name}.</b> ${text}</p></li>`;
    return `<p>Five or more of a symbol touching side by side or up and down make a block and pay. Paid blocks burst with every other copy of that symbol, new ones drop in, and it goes on until nothing pays. Some of the copies swept off turn into fish.</p>
    <h3>Special symbols</h3><ul>
    ${li('skipper', 'Mags the skipper', 'She stands in for everything but fish, bait and lighthouses. Once the blocks are done she pays the value of every fish in view. Two skippers each pay for all of them.')}
    ${li('gold', 'Golden skipper', `The same, but you pick one of three barrels to multiply her catch by ${MULTS.map(m => m[0]).join(', ').replace(/, (\d+)$/, ' or $1')}. Your barrel is settled before you pick.`)}
    ${li('light', 'Lighthouse', `3, 4, 5 or 6 anywhere start ${FREE[3]}, ${FREE[4]}, ${FREE[5]} or ${FREE[6]} free games. With one or two in view, the beam sometimes finds the rest.`)}
    ${li('bait', 'Bait bucket', 'If a skipper is there to catch, it adds 1 to 5 times your bet to every fish first.')}</ul>
    <h3>The tide</h3><p>Every symbol you win in a spin raises the tide along the top of the grid. ${TIDE[0][0]} bring in a shoal of fish, ${TIDE[1][0]} a bait bucket and ${TIDE[2][0]} a skipper.</p>
    <h3>Free games</h3><p>Skippers and fish land more often. Every ${CREW} skippers turn the smallest fish into the next size up and add ${MORE} games, until every fish pays at least ${FISH[TOP_LEVEL][1]}× your bet. Lighthouses don't land in free games.</p>
    <h3>What blocks pay</h3><p>In coins, at your bet of ${num(b)}.</p>
    <table><tr><th>Block</th>${SIZES.map(s => `<th>${s}</th>`).join('')}</tr>${Object.entries(PAY).map(([s, p]) => `<tr><td>${img(s === 'fish' ? 'herring' : s).replace('alt=""', `alt="${SHOWN[s]}"`)}</td>${p.map(v => `<td>${short(v * b)}</td>`).join('')}</tr>`).join('')}</table>
    <h3>What the fish are worth</h3><ul class="fishes">${FISH.map((f, i) => `<li>${img(fishPic(i))}<b>${num(f[1] * b)}</b>${f[0] === 'king' ? 'King herring' : title(f[0])}</li>`).join('')}</ul>
    <h3>The harbour pots</h3><p>On any spin the bell can ring, about once in ${Math.round(1 / BELL)}. Turn barrels until three boats match and win that pot. The pots grow with every spin you play. The winner is drawn before your first barrel. The bell never rings in Fish only.</p>
    <h3>Gamble</h3><p>After a win you can put it all on a card: red or black doubles it, the right suit pays four times. The odds are exactly even, up to ${GAMBLE_ROUNDS} cards in a row.</p>
    <h3>Good to know</h3><p>In the long run this game pays back about ${RETURNS.play}% of what is bet, ${RETURNS.extra}% with the extra bet, ${RETURNS.only}% in Fish only, and ${RETURNS.free}% and ${RETURNS.super}% of the price of bought free games. One spin or one round of free games pays at most ${num(CAP)}× your bet. Coins are for play only. They can't be bought, cashed in or swapped for anything.</p>`;
  },
  'Catch book': () => `<p>Catch 10, 100 and 1,000 of a kind for ${MEDALS.map(m => num(m[1])).join(', ').replace(/, ([\d,]+)$/, ' and $1')} coins.</p><ul class="fishes">${FISH.map((f, i) => `<li class="${save.caught[i] ? '' : 'none'}">${img(fishPic(i))}<b>${num(save.caught[i])}</b>${f[0] === 'king' ? 'King herring' : title(f[0])}<span class="medals">${MEDALS.map(m => `<i class="${save.caught[i] >= m[0] ? 'on' : ''}"></i>`).join('')}</span></li>`).join('')}</ul>
    <h3>Records</h3><dl>${[['Spins played', num(save.stats.spins)], ['Biggest win', num(save.stats.best)], ['Best win against the bet', save.stats.bestTimes + '×'], ['Best free games', num(save.stats.bestFree)], ['Free games rounds', num(save.stats.free)], ['Pots won', num(save.stats.pots)]].map(([a, v]) => `<dt>${a}</dt><dd>${v}</dd>`).join('')}</dl>`,
  'Last spins': () => save.log.length ? `<table><tr><th>What happened</th><th>Bet</th><th>Win</th></tr>${save.log.map(l => `<tr><td>${l.note}</td><td>${l.bet ? num(l.bet) : ''}</td><td>${num(l.win)}</td></tr>`).join('')}</table>` : '<p>Your last 30 spins will be listed here.</p>',
  Settings: () => `${[['music', 'Music'], ['effects', 'Sound effects']].map(([k, t]) => `<label class="slide"><span>${t}</span><input type="range" min="0" max="100" step="5" data-vol="${k}" value="${save[k] ? save[k + 'Vol'] : 0}" style="--at:${save[k] ? save[k + 'Vol'] : 0}%"></label>`).join('')}
    <button class="switch" data-k="turbo" aria-pressed="${save.turbo}">Turbo spins</button>
    <button class="plain" id="again">Start over</button><p>Starting over sets your coins back to ${num(START)} and clears the catch book.</p>`
};
function openMenu(page) {
  $('tabs').innerHTML = Object.keys(PAGES).map(p => `<button role="tab" aria-selected="${p === page}">${p}</button>`).join('');
  [...$('tabs').children].forEach(b => { b.onclick = () => { sfx.tap(); openMenu(b.textContent); }; });
  openPanel(page, PAGES[page](), true);
  each('.switch', b => { save[b.dataset.k] = !save[b.dataset.k]; b.setAttribute('aria-pressed', save[b.dataset.k]); keep(); paintSound(); ui(); });
  $('sheet').querySelectorAll('[data-vol]').forEach(x => {
    const k = x.dataset.vol;
    x.oninput = () => { x.style.setProperty('--at', x.value + '%'); save[k + 'Vol'] = +x.value; save[k] = +x.value > 0; paintSound(); };
    x.onchange = () => { if (!save[k]) save[k + 'Vol'] = 70; keep(); if (k === 'effects') sfx.coin(); };
  });
  const again = $('again');
  if (again) again.onclick = () => {
    if (busy) { again.textContent = 'Finish this spin first'; return; }
    if (again.dataset.sure) { const { music, effects, musicVol, effectsVol, turbo } = save; save = { ...fresh(), music, effects, musicVol, effectsVol, turbo, seen: true }; lastWin = 0; setWin(0); keep(); ui(); panel.close(); } else { again.dataset.sure = 1; again.textContent = 'Tap again to clear'; }
  };
}
$('menu').onclick = () => { sfx.tap(); openMenu('Settings'); };
$('rules').onclick = () => { sfx.tap(); openMenu('Rules'); };
const nudge = by => { sfx.tap(); save.bi = Math.max(0, Math.min(BETS.length - 1, save.bi + by)); lastWin = 0; keep(); ui(); relabel(); };
$('less').onclick = () => nudge(-1);
$('more').onclick = () => nudge(1);
$('pots').onclick = () => { sfx.tap(); openPanel('Harbour pots', `<ul>${POTS.map(([name, seed], i) => `<li class="sym"><img src="img/${name}.webp" alt=""><p><b>${title(name)}: ${num(potOf(i))}</b><br>Starts at ${seed}× your bet and grows with every spin.</p></li>`).join('')}</ul><p>The bell can ring on any spin. Turn barrels until three boats match, and that pot is yours.</p>`); };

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
    <p>It always stops for free games and the harbour bell. Tap the big button to stop it yourself.</p><button class="cta" id="autoGo">Start</button>`);
  each('.chips button', b => { [...b.parentNode.children].forEach(o => o.setAttribute('aria-pressed', o === b)); });
  const chosen = id => +$(id).querySelector('[aria-pressed=true]').dataset.v;
  $('autoGo').onclick = () => { const n = chosen('spins'), limits = { loss: chosen('loss'), win: chosen('gain') }; panel.close(); autoplay(n, limits); };
};
$('boosts').onclick = () => {
  sfx.tap();
  const b = BETS[save.bi], row = (id, pic, name, text, price, on) => `<button class="row" data-b="${id}" ${on === undefined ? '' : `aria-pressed="${on}"`} ${on === undefined && save.bal < price ? 'disabled' : ''}>${img(pic)}<b>${name}</b><span>${text}</span><em>${short(price)}</em></button>`;
  openPanel('Boosts', `<h3>On every spin</h3>
    ${row('extra', 'light', 'Extra bet', `Free games come ${EXTRA_SAY} as often.`, b * EXTRA.cost, save.extra)}
    ${row('only', 'salmon', 'Fish only', 'Only fish, skippers and lighthouses land. No blocks.', b * ONLY_COST, save.only)}
    <h3>Go straight to sea</h3>
    ${row('free', 'skipper', `${FREE[3]} free games`, 'The usual start, with sprats.', b * BUY.free)}
    ${row('super', 'mackerel', `${FREE[3]} big free games`, `Starts with ${FISH[SUPER_LEVEL][0]}: every fish pays ${FISH[SUPER_LEVEL][1]}× or more.`, b * BUY.super)}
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
      openPanel(big ? 'Big free games' : 'Free games', `<div class="deal">${img(big ? 'mackerel' : 'light')}<p>${FREE[3]} free games${big ? `, starting with ${FISH[SUPER_LEVEL][0]} or bigger` : ''}, at your bet of ${num(b)}.</p><b>${num(price)}</b><small>You have ${num(save.bal)}</small></div><button class="cta" id="yes">Buy</button>`);
      $('yes').onclick = () => { panel.close(); buy(id); };
    }
  });
};
const EXTRA_SAY = 'about two and a half times';
function outOfCoins() {
  const poor = save.bal < BETS[0] * 50;
  openPanel('Not enough coins', poor ? `<p>The harbour master stands you ${num(REFILL)} coins to get going again.</p><button class="cta" id="refill">Take the coins</button>` : `<p>That spin costs ${num(cost())} and you have ${num(save.bal)}. Lower your bet or turn off a boost.</p><button class="cta" id="lower">Change bet</button>`);
  if (poor) $('refill').onclick = () => { save.bal += REFILL; while (save.bi && cost() * 20 > save.bal) { save.only = save.extra = false; save.bi--; } keep(); ui(); relabel(); sfx.coin(); panel.close(); };
  else $('lower').onclick = () => { panel.close(); $('betBox').click(); };
}
