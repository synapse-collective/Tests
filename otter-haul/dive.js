// The pearl dive: a screen of twelve clams, opened one at a time until three pearls match.
// Resolves with the prize as a multiple of the bet.
function playDive() {
  const dive = newDive(Math.random), box = $('dive'), bet = BETS[bi];
  const ladder = [...PEARLS].reverse();
  let opened = 0;
  $('ladder').innerHTML = ladder.map(([id, , prize]) =>
    `<li data-pearl="${id}"><span>${`<svg viewBox="-11 -11 22 22" aria-hidden="true">${pearl(id)}</svg>`.repeat(MATCH)}</span><b>${fmt(prize * bet)}</b></li>`).join('');
  $('clams').innerHTML = dive.clams.map((_, i) => `<button class="clam" aria-label="Clam ${i + 1}">${clam()}</button>`).join('');
  const shells = [...$('clams').children];
  const reveal = (i, id) => {
    shells[i].querySelector('.pearl').innerHTML = pearl(id, 15);
    shells[i].classList.add('open');
    shells[i].setAttribute('aria-label', `Clam ${i + 1}, ${id} pearl`);
  };
  $('diveSay').textContent = 'Open clams until three pearls match.';
  $('game').inert = true;
  box.hidden = false;
  audio.under(true);
  sfx.dive();
  shells[0].focus({ preventScroll: true });
  return new Promise(resolve => shells.forEach((shell, i) => {
    shell.onclick = async () => {
      const id = openClam(dive, i);
      if (!id) return;
      reveal(i, id);
      sfx.clam();
      sfx.pearl(PEARLS.findIndex(p => p[0] === id));
      const pips = $('ladder').querySelector(`[data-pearl="${id}"]`);
      pips.querySelectorAll('svg')[dive.found[id] - 1].classList.add('got');
      restart(pips, 'bump');
      opened++;
      if (!dive.pearl) {
        $('diveSay').textContent = dive.found[id] === MATCH - 1 ? `One more ${id} pearl wins ${fmt(PEARLS.find(p => p[0] === id)[2] * bet)}.` : `A ${id} pearl.`;
        return;
      }
      // over: show the match, then what was in the rest
      $('diveSay').textContent = `Three ${id} pearls!`;
      pips.classList.add('won');
      shells.forEach((s, k) => s.classList.toggle('match', dive.opened.includes(k) && dive.clams[k] === id));
      sfx.match();
      hurry = false;
      await wait(900);
      shells.forEach((s, k) => { if (!dive.opened.includes(k)) { reveal(k, dive.clams[k]); s.classList.add('missed'); } });
      await wait(1500);
      const won = dive.prize * bet;
      log.dives++;
      if (id === 'gold') log.goldPearls++;
      shower(id === 'gold' ? 90 : 30);
      sfx.fanfare();
      await celebrate({ title: 'Pearl dive', amount: won, pearl: id, list: [`${opened} clams opened`] });
      box.hidden = true;
      $('game').inert = false;
      audio.under(false);
      hurry = false;
      $('spin').focus({ preventScroll: true });
      resolve(dive.prize);
    };
  }));
}
