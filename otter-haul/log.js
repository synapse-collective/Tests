// The catch log: which fish the player has landed, and their records. Kept on this device.
const log = { spins: 0, otters: 0, bestWin: 0, bestHaul: 0, dives: 0, goldPearls: 0, fish: {}, ...read('otterHaulLog', {}) };
const saveLog = () => write('otterHaulLog', log);
const record = (key, value) => { log[key] = Math.max(log[key], value); };

// Counts the fish on a caught screen and returns the names of any species seen for the first time.
function logCatch(fish) {
  const fresh = [];
  for (const { v } of fish) {
    const id = speciesOf(v), seen = log.fish[id] ??= { count: 0, best: 0 };
    if (!seen.count) fresh.push(id);
    seen.count++;
    seen.best = Math.max(seen.best, v);
  }
  return fresh;
}

function openLog() {
  $('species').innerHTML = SPECIES.map(([id]) => {
    const seen = log.fish[id], range = FISH.filter(f => speciesOf(f[0]) === id).map(f => f[0]);
    return `<li class="${seen ? '' : 'unseen'}">${sym(id)}<p><b>${seen ? NAMES[id] : 'Not caught yet'}</b><br>` +
      (seen ? `${fmt(seen.count)} caught<br>Best ${seen.best}× bet` : `Worth ${range[0]}× to ${range[range.length - 1]}× bet`) + '</p></li>';
  }).join('');
  $('records').innerHTML = [['Spins', log.spins], ['Best spin', log.bestWin], ['Best free spins haul', log.bestHaul],
    ['Otters in free spins', log.otters], ['Pearl dives', log.dives], ['Gold pearl prizes', log.goldPearls]]
    .map(([name, value]) => `<div><dt>${name}</dt><dd>${fmt(value)}</dd></div>`).join('');
  $('log').showModal();
}
$('book').onclick = openLog;
