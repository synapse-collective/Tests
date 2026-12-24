// Otter Haul pictures: the painted ones are in img/, the button icons are drawn here.
const NAMES = {
  jack: 'Jack', queen: 'Queen', king: 'King', ace: 'Ace', compass: 'Compass', lure: 'Lure', net: 'Full net', boat: 'Trawler',
  otter: 'Captain Otter', lantern: 'Lantern', chest: 'Treasure chest',
  minnow: 'Silver minnow', perch: 'Tiger perch', koi: 'Ember koi', sturgeon: 'Golden pike', legend: 'Lagoon King', leviathan: 'The Leviathan', frost: 'Frost char', ember: 'Magma snapper', ghost: 'Jade spirit', shell: 'Golden shell'
};
const pic = (name, alt = '') => `<img src="img/${name}.webp" alt="${alt}" draggable="false" decoding="sync">`;
// Some pictures have another version for the place the player is fishing in. places.js fills this in.
let outfit = {};
const dressed = name => outfit[name] ?? name;
const smear = name => `<img src="img/blur/${name}.webp" alt="" draggable="false" decoding="sync">`;

const icon = (body, cls = '') => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
const ICONS = {
  sound: icon('<path d="M4 9.500h3.500L12 5.500v13l-4.500-4H4Z" fill="currentColor"/><path class="on" d="M15.500 9.500a3.600 3.600 0 0 1 0 5"/><path class="tune" d="M18 7a7.200 7.200 0 0 1 0 10"/><path class="off" d="m16 9.500 5 5m0-5-5 5"/>'),
  log: icon('<path d="M12 6.500C9.500 4.800 6.500 4.700 3.500 5.500v13c3-.8 6-.7 8.500 1 2.500-1.700 5.500-1.800 8.500-1v-13c-3-.8-6-.7-8.500 1Zm0 0v13"/>'),
  info: icon('<path d="M12 11v6"/><circle cx="12" cy="7" r=".9" fill="currentColor"/>'),
  map: icon('<path d="M12 21.500s7-6.300 7-11.800a7 7 0 0 0-14 0c0 5.500 7 11.800 7 11.800Z"/><circle cx="12" cy="9.700" r="2.300"/>'),
  turbo: icon('<path d="M13 3 5 13.500h6L10 21l9-11h-6.500Z" fill="currentColor" stroke-width="1"/>'),
  auto: icon('<path d="M8 5.500v13l10.500-6.500Z" fill="currentColor"/>'),
  spin: icon('<path d="M20 11.500A8 8 0 0 0 5.600 7.200M4 12.500a8 8 0 0 0 14.400 4.300"/><path d="M5.200 2.800v4.800H10M18.800 21.200v-4.800H14"/>'),
  stop: icon('<rect x="6.500" y="6.500" width="11" height="11" rx="1.500" fill="currentColor"/>'),
  skip: icon('<path d="m5 6 6.500 6L5 18Zm7.500 0 6.500 6-6.500 6Z" fill="currentColor"/>'),
  refill: icon('<path d="M12 5v14M5 12h14"/>')
};
