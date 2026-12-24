// The control deck, the toolbar and every dialog.

/* ---------- control deck ---------- */
const MODES = { spin: 'Spin', stop: 'Stop', skip: 'Skip', refill: 'Get coins' };
function ui() {
  const bet = BETS[bi], mode = running.length ? 'stop' : busy ? 'skip' : save.bal < BETS[0] ? 'refill' : 'spin';
  setCredit(bal);
  $('bet').textContent = fmt(spinCost());
  if ($('spin').dataset.mode !== mode) {
    $('spin').dataset.mode = mode;
    $('spin').querySelector('i').innerHTML = ICONS[mode];
    $('spin').setAttribute('aria-label', MODES[mode]);
  }
  $('less').disabled = busy || bi === 0;
  $('more').disabled = busy || bi === BETS.length - 1;
  $('betBox').disabled = busy;
  $('buy').disabled = busy || !!auto;
  $('buyDive').disabled = busy || !!auto;
  $('book').classList.toggle('ready', ordersReady());
  $('extra').disabled = $('map').disabled = busy || !!auto;
  $('extra').setAttribute('aria-pressed', extra);
  $('extraCost').textContent = fmt(bet * EXTRA_BET);
  $('buyCost').textContent = fmt(bet * BUY);
  $('diveCost').textContent = fmt(bet * BUY_DIVE);
  $('auto').classList.toggle('on', !!auto);
  $('auto').innerHTML = auto ? `<b>${auto.left}</b>` : ICONS.auto;
  $('auto').setAttribute('aria-label', auto ? `Stop autoplay, ${auto.left} spins left` : 'Autoplay');
  $('auto').disabled = !!bonus || (busy && !auto);
}
// Winnings run up on the credit meter; a bet comes off at once.
let shownCredit = 0, creditFrame = 0;
function setCredit(to) {
  if (to === shownCredit) return;
  cancelAnimationFrame(creditFrame);
  const from = shownCredit, t0 = performance.now(), put = n => { $('bal').textContent = fmt(n); };
  shownCredit = to;
  if (to < from || turbo || calm.matches || $('game').inert) return put(to);
  const step = now => {
    const k = Math.min(1, Math.max(0, (now - t0) / 700));
    put(from + (to - from) * (1 - (1 - k) ** 3));
    if (k < 1) creditFrame = requestAnimationFrame(step);
  };
  step(t0);
}
function paintToggles() {
  $('mute').dataset.mode = soundMode;
  $('mute').setAttribute('aria-label', { all: 'Sound: music and effects', sfx: 'Sound: effects only', off: 'Sound: off' }[soundMode]);
  $('fast').setAttribute('aria-pressed', turbo);
}
const savePrefs = () => write('otterHaulPrefs', { bi, turbo, extra, soundMode, place: chosen, skipTitle: $('skipTitle').checked });
function setBet(i) {
  bi = Math.max(0, Math.min(BETS.length - 1, i));
  clearWins();
  show();
  ui();
  savePrefs();
}

$('mute').innerHTML = ICONS.sound;
$('book').innerHTML = ICONS.log;
$('map').innerHTML = ICONS.map;
$('help').innerHTML = ICONS.info;
$('fast').innerHTML = ICONS.turbo;
[...$('floats').children].forEach(li => { li.innerHTML = pic('otter'); });
for (let i = 0; i < 28; i++) {
  const b = el('i', i < 14 ? '' : 'flurry'), size = 4 + Math.random() * 12;
  b.style.cssText = `left:${Math.random() * 100}%;width:${size}px;height:${size}px;animation-duration:${8 + Math.random() * 9}s;animation-delay:-${Math.random() * 16}s`;
  $('bubbles').append(b);
}

$('spin').onclick = () => spin();
$('cab').onclick = () => { if (busy) spin(); };
$('less').onclick = () => { sfx.press(); setBet(bi - 1); };
$('more').onclick = () => { sfx.press(); setBet(bi + 1); };
$('fast').onclick = () => { turbo = !turbo; sfx.press(); say(turbo ? 'Turbo on' : 'Turbo off'); paintToggles(); savePrefs(); };
$('extra').onclick = () => {
  extra = !extra;
  sfx[extra ? 'lantern' : 'press'](0);
  say(extra ? `Extra bet on: ${fmt(spinCost())} a spin` : 'Extra bet off');
  ui();
  savePrefs();
};
$('mute').onclick = () => {
  soundMode = { all: 'sfx', sfx: 'off', off: 'all' }[soundMode];
  audio.levels();
  say({ all: 'Music and effects on', sfx: 'Effects only', off: 'Sound off' }[soundMode]);
  paintToggles();
  savePrefs();
};

/* ---------- dialogs ---------- */
// a tap on the dark area outside closes a dialog
document.querySelectorAll('dialog').forEach(d => d.addEventListener('click', e => {
  if (e.target !== d) return;
  const box = d.getBoundingClientRect();
  if (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom) d.close();
}));
function chips(host, options, chosen, choose) {
  host.replaceChildren(...options.map(([value, text]) => {
    const b = el('button');
    b.textContent = text;
    b.setAttribute('aria-pressed', value === chosen);
    b.onclick = () => {
      [...host.children].forEach(x => x.setAttribute('aria-pressed', x === b));
      sfx.press();
      choose(value);
    };
    return b;
  }));
}

$('betBox').onclick = () => {
  chips($('bets'), BETS.map((b, i) => [i, fmt(spinCost(i))]), bi, i => { setBet(i); $('betPick').close(); });
  $('betPick').showModal();
};

const plan = { left: 25, win: 0, floor: 0 };
$('auto').onclick = () => {
  if (auto) {
    clearTimeout(autoTimer);
    auto = null;
    say('Autoplay stopped');
    return ui();
  }
  chips($('autoCount'), [10, 25, 50, 100].map(n => [n, n]), plan.left, n => { plan.left = n; });
  chips($('autoWin'), [[0, 'Off'], [10, '10× bet'], [25, '25× bet'], [50, '50× bet']], plan.win, n => { plan.win = n; });
  plan.floor = 0;
  chips($('autoFloor'), [[0, 'Off'], ...[.75, .5, .25].map(k => +(bal * k).toPrecision(2)).map(n => [n, fmt(n)])], 0, n => { plan.floor = n; });
  $('autoPick').showModal();
};
$('autoGo').onclick = () => {
  $('autoPick').close();
  auto = { ...plan };
  spin();
};

// One question with one big button.
function ask({ title, text, yes, art, onYes }) {
  $('askTitle').textContent = title;
  $('askText').textContent = text;
  $('askArt').innerHTML = pic(art);
  $('askYes').textContent = yes;
  $('askYes').onclick = () => { $('ask').close(); onYes(); };
  $('ask').showModal();
}
function buyFeature(kind) {
  if (busy) return;
  const bet = BETS[bi], [cost, title, text, art] = kind === 'bonus'
    ? [bet * BUY, 'Buy free spins', `${freeSpinsFor(3)} free spins at a bet of ${fmt(bet)}, with a boost card to pick.`, 'lantern']
    : [bet * BUY_DIVE, 'Buy a treasure dive', `One dive at a bet of ${fmt(bet)}. It pays at least ${fmt(bet * MIN_DIVE)}.`, 'chest'];
  if (save.bal < cost) return tooDear(cost);
  sfx.press();
  ask({ title, text, art, yes: `Buy for ${fmt(cost)}`, onYes: () => spin(kind) });
}
$('buy').onclick = () => buyFeature('bonus');
$('buyDive').onclick = () => buyFeature('dive');

function tooDear(cost) {
  const fits = BETS.findLastIndex((b, i) => spinCost(i) <= save.bal);
  if (fits < 0) return ask({ title: 'Turn off the extra bet?', text: `You have ${fmt(save.bal)} coins left, too few for a spin with the extra bet.`, yes: 'Turn it off', art: 'coin', onYes: () => $('extra').click() });
  if (cost > spinCost()) return ask({ title: 'Not enough coins', text: `That costs ${fmt(cost)} and you have ${fmt(save.bal)}. Try it at a lower bet.`, yes: 'Back to the reels', art: 'coin', onYes: () => {} });
  ask({ title: 'Lower your bet?', text: `You have ${fmt(save.bal)} coins left, less than your bet of ${fmt(cost)}.`, yes: `Bet ${fmt(spinCost(fits))}`, art: 'coin', onYes: () => setBet(fits) });
}
function outOfCoins() {
  ask({ title: 'Out of coins', text: `Every captain has a bad day. Take ${fmt(START_COINS)} play coins and get back out there.`, yes: `Take ${fmt(START_COINS)} coins`, art: 'hero', onYes: () => {
    save.bal += START_COINS;
    bal = save.bal;
    commit();
    sfx.loot(8);
    shower(40);
    say('Back in business!');
    ui();
  } });
}

/* ---------- rules ---------- */
function fillRules() {
  const bet = BETS[bi], coins = v => fmt(v * bet);
  const row = ([s, text]) => `<li>${pic(s)}<p>${text}</p></li>`;
  $('rulesBet').textContent = fmt(bet);
  $('specials').innerHTML = [
    ['otter', '<b>Captain Otter</b> is wild for every paying symbol. On any spin, each otter also reels in the value of every fish on screen.'],
    ['lantern', `<b>Lanterns</b>: 3, 4 or 5 start ${[3, 4, 5].map(freeSpinsFor).join(', ').replace(/, (\d+)$/, ' or $1')} free spins.`],
    ['chest', `<b>Chests</b>: 3 or more start a treasure dive. Pick from ${CHESTS.length} chests. ${CHESTS.filter(x => x[0] === 'coins').length} hold ${coins(CHESTS[0][1])} to ${coins(Math.max(...CHESTS.map(x => x[1])))} coins, one holds a pearl that doubles your haul, and ${CHESTS.filter(x => x[0] === 'crab').length} hide crabs. The second crab ends the dive. A dive always pays at least ${coins(MIN_DIVE)}.`],
    ['lantern', `<b>Extra bet</b>: a spin costs ${fmt(bet * EXTRA_BET)} instead of ${fmt(bet)}, and free spins and dives come more than twice as often. Wins are still counted on ${fmt(bet)}.`],
    ['pelican', '<b>The pelican</b> may fly over after any spin and drop otters where they make a winning line.'],
    ['captain', '<b>All hands on deck</b>: the whole Captain may step onto a reel. It turns wild from top to bottom, always makes a winning line, and he reels in every fish three times.'],
    ['perch', `<b>Storm</b>: when an otter and fish land together, lightning may strike. Each fish is then worth ×${STRIKES.map(x => x[0]).join(', ×').replace(/, (×\d+)$/, ' or $1')}.`],
    ['otter', `<b>A Captain with a number</b> multiplies his own catch by ×${STRIKES.map(x => x[0]).join(', ×').replace(/, (×\d+)$/, ' or $1')}.`],
    ['cannon', '<b>The cannon</b> may fire fish onto the reels when an otter lands without any.'],
    ['bottle', '<b>Bottles</b> may wash up when two lanterns land. Pick one of three: one holds free spins, the others coins.'],
    ['hook', '<b>The hook</b> may pull up a third lantern when two have landed.']
  ].map(row).join('');
  $('pays').innerHTML = Object.entries(PAY).reverse().map(([s, pays]) =>
    `<li>${pic(s, NAMES[s])}<p>${pays.map((p, i) => `<span><em>${i + 3}</em>${fmt(p * bet / LINES)}</span>`).reverse().join('')}</p></li>`).join('');
  $('fishPays').innerHTML = SPECIES.map(([id]) => {
    const values = FISH.map(f => f[0]).filter(v => speciesOf(v) === id);
    return `<li data-fish="${id}">${pic(dressed(id))}<b>${NAMES[dressed(id)]}</b><span>${[...new Set([values[0], values.at(-1)])].map(coins).join(' to ')}</span></li>`;
  }).join('');
  $('freeRules').innerHTML = [
    ['otter', `Every ${OTTERS_PER_LEVEL}th otter raises the tide: ${RETRIGGER} more free spins, and all fish then pay ×${MULT[1]}, then ×${MULT[2]}, then ×${MULT[3]}.`],
    ['card', `Pick one of ${CARDS.length} cards before you start. It may hold ${Object.values(BOOSTS).map(b => b.replace(/^[A-Z]/, x => x.toLowerCase())).join('; ').replace(/; ([^;]*)$/, ' or $1')}. A fourth row holds fish and otters but no winning lines.`],
    ['koi', '<b>Giant fish</b> cover 2 by 2 or 3 by 3 spaces, and are worth 4 or 9 fish.'],
    ['shell', '<b>Golden shells</b> open on the spin they land: green pays everything double, red brings fish and blue brings otters.'],
    ['hook', '<b>Last cast</b>: when the spins run out you may get 1 to 5 more, each with a golden shell. Now and then the whole round starts again.'],
    ['perch', 'Fish may leap in when an otter lands alone, and the Captain may swim up when fish land without him.'],
    ['legend', `Free spins can pay up to ${fmt(CAP)}× your bet. The round ends if you get there.`]
  ].map(row).join('');
  $('paths').innerHTML = PATHS.map((path, i) => `<li><svg viewBox="0 0 50 30" role="img" aria-label="Line ${i + 1}">` +
    Array.from({ length: COLS * ROWS }, (_, k) => {
      const c = k % COLS, r = Math.floor(k / COLS);
      return `<rect x="${c * 10 + 1}" y="${r * 10 + 1}" width="8" height="8" rx="1.500" fill="${path[c] === r ? LINE_COLOURS[i] : '#ffffff1c'}"/>`;
    }).join('') + `</svg><span>${i + 1}</span></li>`).join('');
  $('notes').innerHTML = [
    'Line wins, fish and features are added together.',
    `Over a very long time the game pays back about ${RETURNS.play}% of what is bet, with or without the extra bet. Bought free spins pay back about ${RETURNS.bonus}%, and bought dives about ${RETURNS.dive}%.`,
    'Every place to fish pays the same. Each has its own scenery, and a fish that lives nowhere else.',
    'Tap the reels or press Space to stop them early or to skip ahead.',
    'If you close the game in the middle of free spins or a dive, it carries on from there next time.',
    'Captain\'s orders and the daily chest pay extra coins on top of that.',
    'Play coins only. They cannot be bought, sold or cashed in.'
  ].map(x => `<li>${x}</li>`).join('');
}
$('help').onclick = () => { fillRules(); $('rules').showModal(); $('rules').querySelector('.sheet').scrollTop = 0; };

/* ---------- keyboard and sound ---------- */
// iPhones do not count pointerdown as a tap for sound, but do count these
for (const type of ['pointerdown', 'touchend', 'click', 'keydown']) addEventListener(type, audio.start, true);
addEventListener('keydown', e => {
  if (document.querySelector('dialog[open]')) return;
  if (party) {
    if (['Space', 'Enter', 'Escape'].includes(e.code)) { e.preventDefault(); if (!e.repeat) party(); }
    return;
  }
  if (e.code !== 'Space' || $('game').inert || e.target.closest?.('button')) return;
  e.preventDefault();
  if (!e.repeat) spin();
});
