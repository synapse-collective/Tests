// The aquarium on the Fish page of the log. Every kind of fish the player has caught swims in it, and more
// of a kind join as more are caught. Tap a fish to see its name.
const TANK_SIZE = { minnow: 58, perch: 72, koi: 84, sturgeon: 100, legend: 122, leviathan: 150 };
const tankFull = () => KINDS.filter(id => log.fish[id]?.count);
let swimmers = [];
const tankLine = () => {
  const n = tankFull().length;
  return n ? `${n} of ${KINDS.length} kinds caught${n === KINDS.length ? '. The whole sea is in here!' : ''}` : 'Your aquarium is empty. Catch a fish with the Captain.';
};

function fillTank() {
  const tank = $('tank'), showing = $('log').open && !$('pageFish').hidden;
  swimmers.forEach(s => s.swim.cancel());
  swimmers = [];
  tank.replaceChildren();
  if (!showing) return;
  $('tankSay').textContent = tankLine();
  $('feed').hidden = !tankFull().length;
  const width = tank.clientWidth, height = tank.clientHeight;
  // one of each first, then company for the ones caught often
  const crowd = [0, 10, 40].flatMap(n => tankFull().filter(id => log.fish[id].count > n)).slice(0, 11);
  crowd.forEach((id, i) => {
    const size = TANK_SIZE[kin(id)] * (width < 340 ? .8 : 1) * (i < KINDS.length ? 1 : .8), node = el('button', 'swims', puppet(id));
    const low = height - size * .8, top = Math.max(0, low * ((i * .38 + .15) % 1));
    node.style.cssText = `top:${top}px;width:${size}px;height:${size * .8}px;z-index:${Math.round(200 - size)}`;
    node.setAttribute('aria-label', NAMES[id]);
    // there and back, turning round at each side
    const left = -size * .25, right = width - size * .75, at = (x, face) => ({ transform: `translateX(${x}px) scaleX(${face})` });
    const swim = node.animate([{ ...at(right, 1), offset: 0 }, { ...at(left, 1), offset: .47 }, { ...at(left, -1), offset: .5 }, { ...at(right, -1), offset: .97 }, { ...at(right, 1), offset: 1 }],
      { duration: (13 + size * .07 + i % 3 * 3) * 1000, iterations: Infinity });
    swim.currentTime = (i * .31 + .1) % 1 * swim.effect.getTiming().duration;
    if (calm.matches) swim.pause();
    node.onclick = () => {
      $('tankSay').textContent = `${NAMES[id]}: ${fmt(log.fish[id].count)} caught, best ${fmt(log.fish[id].best)}×`;
      sfx.plop();
      dart([swimmers.find(s => s.node === node)]);
    };
    tank.append(node);
    swimmers.push({ node, swim });
  });
  alive.add(tank);
}
// a burst of speed
function dart(some) {
  some.forEach(({ node, swim }) => {
    alive.act(node, 'gulp');
    swim.playbackRate = 3.5;
    setTimeout(() => { swim.playbackRate = 1; }, 900);
  });
}
$('feed').onclick = () => {
  if ($('tank').querySelector('.flake')) return;
  sfx.splash?.();
  for (let i = 0; i < 16; i++) {
    const flake = el('i', 'flake');
    flake.style.cssText = `left:${10 + Math.random() * 80}%;animation-delay:${Math.random() * .8}s`;
    flake.onanimationend = () => flake.remove();
    $('tank').append(flake);
  }
  setTimeout(() => dart(swimmers), 500);
  setTimeout(() => dart(swimmers), 1700);
};
$('log').addEventListener('close', fillTank);
addEventListener('resize', () => { if ($('log').open) fillTank(); });
openTab(tabs[0]);
