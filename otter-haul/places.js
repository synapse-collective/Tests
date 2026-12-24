// Places to fish. Each has its own scenery, music and reel colours, and one fish that lives nowhere else.
// The rules (which rank opens a place) are in math.js.
const PLACE_LOOK = {
  lagoon: { scene: 'day', tune: 'day', about: 'Where every captain starts' },
  winter: { scene: 'winter', tune: 'winter', about: 'Snow, lights and frost char' },
  volcano: { scene: 'volcano', tune: 'ruins', about: 'Hot water and magma snapper' },
  city: { scene: 'city', tune: 'ruins', about: 'Old gold and jade spirits' }
};
const SANTA = { otter: 'otter_x', hero: 'hero_x', captain: 'captain_x' };
const placeName = id => PLACES.find(p => p[0] === id)[1].replace('The L', 'the L');
let chosen = null;     // the place the player picked, or null for the usual one
let place = 'lagoon';  // where they are

// Over Christmas a new game starts in Winter Harbour, and the Captain wears his red hat everywhere.
const outfitFor = id => ({
  ...(id === 'winter' || isChristmas(new Date()) ? SANTA : {}),
  ...(LOCAL_FISH[id] ? { sturgeon: LOCAL_FISH[id] } : {})
});
// everything to fetch before the place can be shown
function placePictures(id) {
  const local = LOCAL_FISH[id];
  return [scene(PLACE_LOOK[id].scene), ...Object.values(outfitFor(id)).map(x => `img/${x}.webp`), ...(local ? [`img/big/${local}.webp`] : [])];
}
function setPlace(id) {
  const now = new Date(), done = save.orders?.done ?? 0;
  chosen = id && placeOpen(id, done, now) ? id : null;
  place = chosen ?? (isChristmas(now) ? 'winter' : 'lagoon');
  outfit = outfitFor(place);
  document.body.dataset.place = place;
  audio.place(PLACE_LOOK[place].tune);
  // a close-up of the Captain on tall screens, all of him on wide ones
  document.querySelectorAll('#mascot, .hero').forEach(host => { host.innerHTML = actor('hero') + actor('captain'); alive.add(host); });
}
async function travel(id) {
  $('places').close();
  if (busy || id === place) return;
  busy = true;
  clearInterval(tipTimer);
  clearWins();
  ui();
  say(`Setting sail for ${placeName(id)}…`);
  // a slow connection gets there a little less pretty
  await Promise.race([Promise.all(placePictures(id).map(picture)), new Promise(go => setTimeout(go, 8000))]);
  await wave(() => { setPlace(id); setWin(0); show(); }, true);
  savePrefs();
  busy = false;
  say(`Welcome to ${placeName(id)}!`);
  ui();
  chat();
}
function openPlaces() {
  const now = new Date();
  $('placeList').replaceChildren(...PLACES.map(([id, name, rank]) => {
    const open = placeOpen(id, orders.done, now), li = el('li'), b = el('button');
    const about = open ? PLACE_LOOK[id].about : `Opens at the rank of ${RANKS[rank][0]}. ${RANKS[rank][1] - orders.done} more ${RANKS[rank][1] - orders.done === 1 ? 'order' : 'orders'} to go.`;
    b.innerHTML = `<b>${name}</b><span>${about}</span><em>${id === place ? 'You are here' : open ? 'Sail there' : 'Locked'}</em>`;
    b.style.setProperty('--view', `url(img/place/${id}.jpg)`);
    b.disabled = !open;
    if (id === place) b.setAttribute('aria-current', 'true');
    b.onclick = () => { sfx.press(); travel(id); };
    li.append(b);
    return li;
  }));
  $('places').showModal();
}
$('map').onclick = openPlaces;

/* ---------- every kind of fish there is ---------- */
const homeOf = id => Object.keys(LOCAL_FISH).find(p => LOCAL_FISH[p] === id);
// a local fish is worth as much as the golden pike it replaces
const kin = id => homeOf(id) ? 'sturgeon' : id;
const KINDS = SPECIES.flatMap(([id]) => id === 'sturgeon' ? [id, ...Object.values(LOCAL_FISH)] : [id]);
