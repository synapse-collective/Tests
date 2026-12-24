// The captain's log: fish landed, the last spins, trophies and records. Kept on this device.
const log = { spins: 0, otters: 0, bestWin: 0, bestHaul: 0, dives: 0, bestDive: 0, tide: 0, bestTimes: 0, fish: {}, ...read('otterHaulLog', {}) };
// 50× fish used to be drawn as sturgeon, so a record of one belongs to the king.
if (log.fish.sturgeon?.best >= 50) {
  log.fish.legend ??= { count: 1, best: 50 };
  log.fish.sturgeon.best = 10;
}
const saveLog = () => write('otterHaulLog', log);
const record = (key, value) => { log[key] = Math.max(log[key], value); };

// Counts the fish on a caught screen and returns any species seen for the first time.
function logCatch(fish) {
  const fresh = [];
  for (const { v } of fish) {
    const id = dressed(speciesOf(v)), seen = log.fish[id] ??= { count: 0, best: 0 };
    if (!seen.count) fresh.push(id);
    seen.count++;
    seen.best = Math.max(seen.best, v);
  }
  return fresh;
}
// The values a species comes in, as text: '2× to 5×'.
function worth(id) {
  const values = FISH.map(f => f[0]).filter(v => speciesOf(v) === id);
  return [...new Set([values[0], values.at(-1)])].map(v => `${v}×`).join(' to ');
}

function openLog() {
  $('species').innerHTML = KINDS.map(id => {
    const seen = log.fish[id], home = homeOf(id);
    return `<li class="${seen ? '' : 'unseen'}" data-fish="${kin(id)}"${home ? ` data-local="${id}"` : ''}>${pic(id)}<p><b>${seen ? NAMES[id] : 'Not caught yet'}</b>` +
      `<span>${seen ? `${fmt(seen.count)} caught, best ${seen.best}×` : `${home ? `Lives in ${placeName(home)}. ` : ''}Worth ${worth(kin(id))} your bet`}</span></p></li>`;
  }).join('');
  $('history').innerHTML = save.history.map(h => {
    const at = new Date(h.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }), bought = h.cost > h.bet;
    const how = [h.how.includes('dive') && 'Treasure dive', h.how.includes('bonus') && 'Free spins', h.how.includes('bottles') && !h.how.includes('bonus') && 'Bottles'].filter(Boolean).join(' + ');
    return `<li class="${h.won > h.cost ? 'up' : ''}"><time>${at}</time><span>${bought ? 'Bought' : 'Bet'} ${fmt(h.cost)}${how ? `<em>${how}</em>` : ''}</span><b>${h.won ? fmt(h.won) : '–'}</b></li>`;
  }).join('') || '<li class="none">Your spins will show up here.</li>';
  $('records').innerHTML = [['Spins', log.spins], ['Best spin', log.bestWin], ['Best free spins haul', log.bestHaul],
    ['Otters in free spins', log.otters], ['Treasure dives', log.dives], ['Best dive', log.bestDive]]
    .map(([name, value]) => `<div><dt>${name}</dt><dd>${fmt(value)}</dd></div>`).join('');
  fillOrders();
  fillTrophies();
  if (!$('log').open) $('log').showModal();
  fillTank();
}
const tabs = [...document.querySelectorAll('#log [role=tab]')];
function openTab(tab) {
  tabs.forEach(t => {
    t.setAttribute('aria-selected', t === tab);
    t.tabIndex = t === tab ? 0 : -1;
    $(t.getAttribute('aria-controls')).hidden = t !== tab;
  });
  fillTank();
}
tabs.forEach((tab, i) => {
  tab.onclick = () => openTab(tab);
  tab.onkeydown = e => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!step) return;
    const next = tabs[(i + step + tabs.length) % tabs.length];
    openTab(next);
    next.focus();
  };
});
$('book').onclick = openLog;
