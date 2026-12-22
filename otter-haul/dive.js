// The treasure dive: twelve chests on the sea floor, opened one at a time until the second crab.
// Resolves with the prize as a multiple of the bet.
function playDive() {
  const dive = newDive(Math.random), box = $('dive'), bet = BETS[bi];
  const haul = () => dive.coins * (dive.pearl ? 2 : 1) * bet;
  $('haulCoins').textContent = 0;
  $('haulPearl').className = '';
  $('haulPearl').innerHTML = `${PEARL}×2`;
  $('crabs').innerHTML = `<li>${CRAB}</li>`.repeat(LIVES);
  $('chests').innerHTML = dive.chests.map((_, i) => `<button class="box" aria-label="Chest ${i + 1}">${chestArt()}</button>`).join('');
  const chests = [...$('chests').children];
  const reveal = (i, { id, v }) => {
    const [art, tag, name] = id === 'coins' ? [COINS, fmt(v * bet), `${fmt(v * bet)} coins`] : id === 'pearl' ? [PEARL, '×2', 'pearl'] : [CRAB, 'Snap!', 'crab'];
    chests[i].querySelector('.loot').innerHTML = `<span class="${id}">${art}<b>${tag}</b></span>`;
    chests[i].classList.add('open');
    chests[i].setAttribute('aria-label', `Chest ${i + 1}, ${name}`);
  };
  $('diveSay').textContent = 'Pick a chest. The second crab ends the dive.';
  $('game').inert = true;
  box.hidden = false;
  audio.under(true);
  sfx.dive();
  chests[0].focus({ preventScroll: true });
  return new Promise(resolve => chests.forEach((chest, i) => {
    chest.onclick = async () => {
      const item = openChest(dive, i);
      if (!item) return;
      reveal(i, item);
      sfx.creak();
      if (item.id === 'crab') {
        sfx.crab();
        $('crabs').children[dive.crabs - 1].classList.add('got');
        $('diveSay').textContent = 'A crab! One more ends the dive.';
      } else {
        if (item.id === 'pearl') { sfx.pearl(); $('haulPearl').className = 'got bump'; $('diveSay').textContent = 'The pearl doubles your haul!'; }
        else { sfx.loot(item.v); $('diveSay').textContent = `${fmt(item.v * bet)} coins. Keep going!`; }
        $('haulCoins').textContent = fmt(haul());
        restart($('haulCoins'), 'bump');
        if (item.v === Math.max(...CHESTS.map(x => x[1]))) shower(30);
      }
      if (!dive.over) return;
      // over: show what was in the rest
      const prize = dive.prize * bet;
      $('diveSay').textContent = dive.crabs < LIVES ? 'You found all the treasure!' : prize > haul() ? `The crabs win, but you still get ${fmt(prize)}.` : 'Two crabs. Time to swim up!';
      hurry = false;
      await wait(1000);
      chests.forEach((c, k) => { if (!dive.opened.includes(k)) { reveal(k, dive.chests[k]); c.classList.add('missed'); } });
      await wait(1500);
      log.dives++;
      record('bestDive', prize);
      shower(dive.prize >= 15 ? 90 : 30);
      sfx.fanfare();
      await celebrate({ title: 'Treasure haul', amount: prize, art: 'chest', list: [`${dive.opened.length} chests opened`, ...(dive.pearl && dive.coins ? ['Doubled by the pearl'] : [])] });
      box.hidden = true;
      $('game').inert = false;
      audio.under(false);
      hurry = false;
      $('spin').focus({ preventScroll: true });
      resolve(dive.prize);
    };
  }));
}
