// Trophies: goals for the long run, on the last page of the log. Each pays its prize once.
save.trophies ??= []; // the ones collected
const landed = () => Object.values(log.fish).reduce((n, f) => n + f.count, 0);
const caught = id => Math.min(1, log.fish[id]?.count ?? 0);
// [id, icon, text, prize, how far the player is, how far to go]
const TROPHIES = [
  ['fish100', 'net', 'Catch 100 fish', 2000, landed, 100],
  ['spins500', 'compass', 'Play 500 spins', 2500, () => log.spins, 500],
  ['dives10', 'chest', 'Finish 10 treasure dives', 3000, () => log.dives, 10],
  ['week', 'gold', 'Open the daily chest 7 days in a row', 5000, () => save.daily?.streak ?? 0, 7],
  ['tide', 'lantern', 'Raise the tide to the top in free spins', 5000, () => log.tide, MULT.length - 1],
  ['times50', 'coin', 'Win 50× your bet in one round', 5000, () => Math.floor(log.bestTimes), 50],
  ['king', 'legend', 'Land the Lagoon King', 5000, () => caught('legend'), 1],
  ['skipper', 'medal', 'Reach the rank of Skipper', 7500, () => orders.done, RANKS[4][1]],
  ['fish1000', 'boat', 'Catch 1,000 fish', 10000, landed, 1000],
  ['locals', 'frost', 'Catch the fish of all three other places', 10000, () => Object.values(LOCAL_FISH).reduce((n, id) => n + caught(id), 0), 3],
  ['times250', 'pearl', 'Win 250× your bet in one round', 15000, () => Math.floor(log.bestTimes), 250],
  ['leviathan', 'leviathan', 'Land the Leviathan', 25000, () => caught('leviathan'), 1]
];
const earned = ([id, , , , have, need]) => !save.trophies.includes(id) && have() >= need;
const trophiesReady = () => TROPHIES.some(earned);
// the ones that were waiting when the game opened are not news
const told = new Set(TROPHIES.filter(earned).map(t => t[0]));
function newTrophy() {
  const won = TROPHIES.find(t => earned(t) && !told.has(t[0]));
  if (won) told.add(won[0]);
  return won;
}
function fillTrophies() {
  const have = TROPHIES.filter(t => save.trophies.includes(t[0])).length;
  $('trophyCount').textContent = `Trophies ${have}/${TROPHIES.length}`;
  // what can be collected comes first, then what is still open
  const order = t => earned(t) ? 0 : save.trophies.includes(t[0]) ? 2 : 1;
  $('trophies').replaceChildren(...TROPHIES.toSorted((a, b) => order(a) - order(b)).map(t => {
    const [id, art, text, prize, now, need] = t, state = order(t), have = Math.min(need, now());
    const li = el('li', ['ready', '', 'owned'][state], `${pic(art)}<div><b>${text}</b>${state === 2 ? '' : meter(have, need)}</div>`);
    const end = el(state ? 'span' : 'button', state ? 'left' : 'claim', state === 2 ? '✓' : state ? `${fmt(have)}/${fmt(need)}<small>${fmt(prize)} coins</small>` : `Collect<br>${fmt(prize)}`);
    if (!state) end.onclick = () => {
      if (!earned(t)) return;
      save.trophies.push(id);
      gift(prize);
      fillTrophies();
    };
    li.append(end);
    return li;
  }));
}
