// Loading, the title screen, and picking up where the player left off.
const PICTURES = [...Object.keys(NAMES), 'logo', 'hero', 'captain', 'coin', 'hook', 'pelican', 'shut', 'gold', 'pearl', 'crab', 'wave', 'storm', 'medal', 'bottle', 'cannon', 'card', ...POWERS].map(x => `img/${x}.webp`);
const BLURS = [...SYMBOLS.map(x => x[0]).filter(x => x !== 'fish'), 'minnow'].map(x => `img/blur/${x}.webp`);
const tall = matchMedia('(max-aspect-ratio: 1/1)');
const scene = name => `img/${name}_${tall.matches ? 'p' : 'l'}.jpg`;
const kept = []; // held on to, so the browser keeps the decoded pictures ready

const picture = src => { const img = new Image(); img.src = src; kept.push(img); return img.decode().catch(() => {}); };

async function load() {
  // the tunes are big, so the game does not wait for them. The one for the place is on its way already.
  const jobs = [...[...PICTURES, ...BLURS, ...['night', 'wreck'].map(scene), ...placePictures(place)].map(picture), ...SAMPLES.map(audio.load)];
  let ready = 0;
  jobs.forEach(job => job.then(() => {
    ready++;
    $('loaded').style.width = `${ready / jobs.length * 100}%`;
    $('loadSay').textContent = ready < jobs.length ? `Heading out to ${placeName(place)} ${Math.round(ready / jobs.length * 100)}%` : 'Ready';
  }));
  audio.load('night');
  SPECIES.forEach(([id]) => picture(`img/big/${id}.webp`));
  PLACES.forEach(([id]) => picture(`img/place/${id}.jpg`));
  jobs.push(alive.ready());
  // a slow or broken connection still gets to play after a while
  await Promise.race([Promise.all(jobs), new Promise(go => setTimeout(go, 25000))]);
}
function play() {
  $('intro').hidden = true;
  $('game').inert = false;
  $('spin').focus({ preventScroll: true });
  chat();
  if (save.round) resume();
  else if (dailyStreak(save.daily, new Date())) openDaily();
  else if (save.bal < BETS[0]) outOfCoins();
}
$('go').onclick = () => { savePrefs(); sfx.tide(); play(); };

// Keeps the player's settings and place when a new version of the page loads.
async function start(data = {}) {
  const prefs = { ...read('otterHaulPrefs', {}), ...data };
  bi = BETS[prefs.bi] ? prefs.bi : 1;
  turbo = !!prefs.turbo;
  // older saves only had sound on or off
  extra = !!prefs.extra;
  setPlace(PLACES.some(p => p[0] === prefs.place) ? prefs.place : null);
  soundMode = ['all', 'sfx', 'off'].includes(prefs.soundMode) ? prefs.soundMode : prefs.sound === false ? 'off' : 'all';
  $('skipTitle').checked = !!prefs.skipTitle;
  show();
  paintToggles();
  ui();
  await load();
  const straightIn = prefs.seen || prefs.skipTitle;
  $('intro').hidden = !!straightIn;
  $('load').classList.add('gone');
  setTimeout(() => { $('load').hidden = true; }, 500);
  if (straightIn) play(); else $('go').focus({ preventScroll: true });
}
window.claude?.hot?.snapshot?.(() => ({ bi, turbo, extra, soundMode, place: chosen, seen: $('intro').hidden && $('load').hidden }));
if (window.claude?.hot?.ready) window.claude.hot.ready(start);
else start(window.claude?.hot?.data ?? {});
