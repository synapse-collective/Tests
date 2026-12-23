// The treasure dive: twelve chests on the sea floor, opened one at a time until the second crab.
// Each pick is saved before it is shown. Resolves with the prize in coins.
function playDive(round, resumed) {
  const { dive, bet } = round, box = $('dive');
  const haul = () => dive.coins * (dive.pearl ? 2 : 1) * bet, best = Math.max(...CHESTS.map(x => x[1]));
  const count = () => { $('haulCoins').textContent = fmt(haul()); };
  $('crabs').innerHTML = `<li>${pic('crab')}</li>`.repeat(LIVES);
  $('chests').innerHTML = dive.chests.map((_, i) => `<button class="box" aria-label="Chest ${i + 1}">${actor('shut')}<b></b></button>`).join('');
  alive.add($('chests'));
  const chests = [...$('chests').children];
  const reveal = (i, { id, v }) => {
    const [art, tag, name] = id === 'coins' ? ['gold', short(v * bet), `${fmt(v * bet)} coins`] : id === 'pearl' ? ['pearl', '×2', 'pearl'] : ['crab', '', 'crab'];
    chests[i].firstChild.outerHTML = actor(art);
    alive.add(chests[i]);
    chests[i].lastChild.textContent = tag;
    chests[i].classList.add('open', id);
    if (v === best) chests[i].classList.add('best');
    chests[i].setAttribute('aria-label', `Chest ${i + 1}, ${name}`);
  };
  const meters = () => {
    count();
    $('haulPearl').className = dive.pearl ? 'got' : '';
    [...$('crabs').children].forEach((li, i) => li.classList.toggle('got', i < dive.crabs));
  };
  dive.opened.forEach(i => reveal(i, dive.chests[i]));
  meters();
  $('diveSay').textContent = resumed ? 'Your dive goes on. Pick a chest.' : 'Pick a chest. The second crab ends the dive.';
  $('game').inert = true;
  box.hidden = false;
  audio.under(true);
  sfx.dive();
  chests.find(c => !c.classList.contains('open')).focus({ preventScroll: true });
  return new Promise(resolve => chests.forEach((chest, i) => {
    chest.onclick = async () => {
      const item = openChest(dive, i);
      if (!item) return;
      const prize = dive.prize * bet;
      if (dive.over) {
        log.dives++;
        record('bestDive', prize);
        settle(round, prize, 'dive');
      }
      commit();
      saveLog();

      reveal(i, item);
      meters();
      sfx.creak();
      if (item.id === 'crab') {
        sfx.crab();
        if (!calm.matches) restart(box, 'shake');
        $('diveSay').textContent = 'A crab! One more ends the dive.';
      } else {
        if (item.id === 'pearl') { sfx.pearl(); sparkle(chest, 34, '#dff6ff'); $('diveSay').textContent = 'The pearl doubles your haul!'; }
        else { sfx.loot(item.v); sparkle(chest, 10 + item.v * 5); $('diveSay').textContent = item.v === best ? `The big one! ${fmt(item.v * bet)} coins.` : `${fmt(item.v * bet)} coins. Keep going!`; }
        restart($('haulCoins'), 'bump');
        if (item.v === best) shower(36);
      }
      if (!dive.over) return;
      // over: show what was in the rest
      $('diveSay').textContent = dive.crabs < LIVES ? 'You found all the treasure!' : prize > haul() ? `The crabs win, but you still get ${fmt(prize)}.` : 'Two crabs. Time to swim up!';
      hurry = false;
      await wait(1100);
      chests.forEach((c, k) => { if (!dive.opened.includes(k)) { reveal(k, dive.chests[k]); c.classList.add('missed'); } });
      await wait(1700);
      await celebrate({ title: 'Treasure haul', amount: prize, bet, art: 'chest', list: [`${dive.opened.length} chests opened`, ...(dive.pearl && dive.coins ? ['Doubled by the pearl'] : [])] });
      await wave(() => { box.hidden = true; $('game').inert = false; audio.under(false); }, true);
      hurry = false;
      $('spin').focus({ preventScroll: true });
      resolve(prize);
    };
  }));
}
