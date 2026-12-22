// Saved state, small helpers, icons, sheets and toasts.
(function () {
  const V = window.V;
  const KEY = 'vibeo:v1';
  const fresh = () => ({
    likes: {}, follows: ['norinook', 'alderandash', 'orbitlab'], later: ['tuesday'], hidden: [], comments: {}, commentLikes: {}, searches: [], myLoops: [],
    history: [{ id: 'sunrise', t: 250, at: Date.now() - 36e5 }, { id: 'vase', t: 421, at: Date.now() - 864e5 }],
    settings: { mode: 'system', muted: false, autoplay: true, captions: false, speed: 1, quality: 'auto' },
    notifSeen: false,
  });
  const state = fresh();
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || '{}');
    Object.assign(state, saved, { settings: Object.assign(state.settings, saved.settings) });
  } catch (e) { /* storage blocked or damaged: start fresh */ }
  V.state = state;
  V.save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* not kept */ } };
  V.uploads = []; // videos added from this device; they last until the page is closed

  V.you = {
    id: 'you', name: 'You', handle: 'you', followers: 0, color: '#ffae1f', scene: 'balloon',
    about: 'Videos and Loops you add show up here.',
    mark: '<circle cx="20" cy="15" r="7" fill="#261600"/><path d="M7 38c1-10 7-14 13-14s12 4 13 14z" fill="#261600"/>',
  };

  // ---- lookups and formatting ----
  V.$ = (sel, el = document) => el.querySelector(sel);
  V.esc = s => String(s).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  V.channel = id => (id === 'you' ? V.you : V.channels[id]);
  V.allVideos = () => [...V.uploads, ...V.videos];
  V.allLoops = () => [...state.myLoops, ...V.loops];
  V.video = id => V.allVideos().find(v => v.id === id);
  V.loop = id => V.allLoops().find(v => v.id === id);
  V.item = id => V.video(id) || V.loop(id);
  V.visible = list => list.filter(v => !state.hidden.includes(v.id));
  V.count = n => {
    const short = (x, unit) => (x >= 10 ? Math.round(x) : x.toFixed(1).replace(/\.0$/, '')) + unit;
    return n >= 1e6 ? short(n / 1e6, 'M') : n >= 1e3 ? short(n / 1e3, 'K') : String(n);
  };
  V.views = {};
  V.time = s => {
    s = Math.max(0, Math.floor(s || 0));
    const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = String(s % 60).padStart(2, '0');
    return h ? `${h}:${String(m).padStart(2, '0')}:${x}` : `${m}:${x}`;
  };
  V.ageHours = age => {
    const m = /(\d+)\s+(hour|day|week|month|year)/.exec(age || '');
    return m ? Number(m[1]) * { hour: 1, day: 24, week: 168, month: 730, year: 8760 }[m[2]] : 0;
  };
  V.stats = v => (v.views ? `${V.count(v.views)} views · ${v.age}` : v.age);

  // ---- viewer actions ----
  V.historyEntry = id => state.history.find(h => h.id === id);
  V.remember = (id, t) => {
    state.history = [{ id, t, at: Date.now() }, ...state.history.filter(h => h.id !== id)].slice(0, 30);
    V.save();
  };
  V.followLabel = id => (state.follows.includes(id) ? 'Following' : 'Follow');
  V.followButton = (id, extra = '') =>
    id === 'you' ? '' : `<button class="follow ${extra}" data-act="follow" data-ch="${id}" aria-pressed="${state.follows.includes(id)}">${V.followLabel(id)}</button>`;
  V.toggleIn = (key, id) => {
    const list = state[key], at = list.indexOf(id);
    if (at < 0) list.unshift(id); else list.splice(at, 1);
    V.save();
    return at < 0;
  };

  // ---- icons ----
  const thumbUp = '<path d="M7 11v9H4v-9zM7 11l4-7c1.7 0 2.6 1.2 2.2 2.9L12.5 10H18a2 2 0 0 1 2 2.3l-1 6a2 2 0 0 1-2 1.700H7"/>';
  const speaker = '<path d="M4 9h3.500L12 5v14l-4.500-4H4z"/>';
  const ten = '<text x="12" y="15.500" font-size="7.500" text-anchor="middle" fill="currentColor" stroke="none" font-weight="700">10</text>';
  const ICONS = {
    home: '<path d="M4 11.500 12 5l8 6.500V19a1.500 1.500 0 0 1-1.500 1.500h-4v-6h-5v6h-4A1.500 1.500 0 0 1 4 19z"/>',
    loops: '<rect x="2.500" y="6.500" width="19" height="11" rx="5.500"/><path d="m10.500 9.500 4 2.500-4 2.500z"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    following: '<circle cx="9" cy="8" r="3.500"/><path d="M3 20c0-3.500 2.700-6 6-6s6 2.500 6 6M16 5a3.500 3.500 0 0 1 0 6.500M18 14.500c1.900.9 3 3 3 5.500"/>',
    library: '<rect x="3.500" y="7" width="14" height="13" rx="3"/><path d="M7 3.500h10A3.500 3.500 0 0 1 20.500 7v9M8.500 11l5 2.500-5 2.500z"/>',
    search: '<circle cx="11" cy="11" r="6.500"/><path d="m16 16 4.500 4.500"/>',
    bell: '<path d="M6 16v-5a6 6 0 0 1 12 0v5l1.500 2h-15zM10 21h4"/>',
    back: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
    down: '<path d="m6 9 6 6 6-6"/>',
    play: '<path d="M8 5.500v13l11-6.500z" fill="currentColor"/>',
    pause: '<path d="M8 5v14M16 5v14" stroke-width="3.400"/>',
    replay: '<path d="M4 5v5h5"/><path d="M4.500 10A8 8 0 1 1 5 15"/>',
    rew: '<path d="M4 4v5h5"/><path d="M4.500 9A8.500 8.500 0 1 1 4 14"/>' + ten,
    fwd: '<path d="M20 4v5h-5"/><path d="M19.500 9A8.500 8.500 0 1 0 20 14"/>' + ten,
    cc: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M10.500 10.200a2.400 2.400 0 1 0 0 3.600M17 10.200a2.400 2.400 0 1 0 0 3.600"/>',
    tune: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
    volume: speaker + '<path d="M15.500 8.500a5 5 0 0 1 0 7M18 6a8.500 8.500 0 0 1 0 12"/>',
    mute: speaker + '<path d="m16 9.500 5 5M21 9.500l-5 5"/>',
    full: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
    like: thumbUp,
    dislike: `<g transform="rotate(180 12 12)">${thumbUp}</g>`,
    comment: '<path d="M5 4.500h14A1.500 1.500 0 0 1 20.500 6v10a1.500 1.500 0 0 1-1.500 1.500h-7L7.500 21v-3.500H5A1.500 1.500 0 0 1 3.500 16V6A1.500 1.500 0 0 1 5 4.500z"/>',
    share: '<path d="m14 5 6.500 6-6.500 6v-3.500c-5.500 0-8.500 2-10 5.500 0-6 3.500-10 10-10.500z"/>',
    save: '<path d="M6 4h12v16l-6-4-6 4z"/>',
    dots: '<circle cx="12" cy="5" r="1.400" fill="currentColor"/><circle cx="12" cy="12" r="1.400" fill="currentColor"/><circle cx="12" cy="19" r="1.400" fill="currentColor"/>',
    close: '<path d="M6 6l12 12M18 6 6 18"/>',
    check: '<path d="m5 12.500 4.500 4.500L19 7.500"/>',
    clock: '<circle cx="12" cy="12" r="8.500"/><path d="M12 7.500V12l3 2"/>',
    upload: '<path d="M12 16V5M7.500 9.500 12 5l4.500 4.500M5 19.500h14"/>',
    spark: '<path d="m12 3 2.200 6.800L21 12l-6.800 2.200L12 21l-2.200-6.800L3 12l6.800-2.200z"/>',
    send: '<path d="M4 11.500 20 4l-6 16-3-6.500zM11 13.500 20 4"/>',
    ban: '<circle cx="12" cy="12" r="8.500"/><path d="m6 6 12 12"/>',
    trash: '<path d="M5 7h14M10 7V4.500h4V7M7 7l1 13h8l1-13"/>',
    fill: '<path d="M17 17 7 7M7 15V7h8"/>',
    copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15H4V4h11v1"/>',
  };
  V.icon = name => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name] || ''}</svg>`;
  V.logo = '<svg viewBox="0 0 32 32" aria-hidden="true"><rect x="8.040" y="2" width="9" height="26" rx="4.500" transform="rotate(-24 12.540 15)" fill="#ffae1f"/><rect x="14.960" y="2" width="9" height="26" rx="4.500" transform="rotate(24 19.460 15)" fill="#e8408a"/><circle cx="16" cy="22.800" r="4.500" fill="#ff7659"/></svg>';

  // ---- toast ----
  let toastTimer = 0;
  V.toast = (message, action) => {
    const host = V.$('#toasts');
    host.innerHTML = `<div class="toast"><span>${V.esc(message)}</span></div>`;
    if (action) {
      const button = document.createElement('button');
      button.textContent = action.label;
      button.onclick = () => { host.innerHTML = ''; action.run(); };
      host.firstChild.appendChild(button);
    }
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { host.innerHTML = ''; }, action ? 5000 : 3000);
  };

  // ---- bottom sheet ----
  let open = null, lastFocus = null;
  V.sheet = {
    get el() { return open; },
    open({ title, body, foot = '', tall = false }) {
      this.close(true);
      lastFocus = document.activeElement;
      const wrap = document.createElement('div');
      wrap.className = 'sheet-wrap';
      wrap.innerHTML = `<div class="scrim" data-act="sheet-close"></div>
        <div class="sheet ${tall ? 'tall' : ''}" role="dialog" aria-modal="true" aria-label="${V.esc(title)}" tabindex="-1">
          <div class="sheet-top"><div class="grab" aria-hidden="true"></div>
            <div class="sheet-head"><h2>${V.esc(title)}</h2><button class="icon-btn" data-act="sheet-close" aria-label="Close">${V.icon('close')}</button></div>
          </div>
          <div class="sheet-body">${body}</div>
          ${foot ? `<div class="sheet-foot">${foot}</div>` : ''}
        </div>`;
      V.$('#sheets').appendChild(wrap);
      open = wrap;
      const sheet = V.$('.sheet', wrap), top = V.$('.sheet-top', wrap);
      let from = null;
      top.addEventListener('pointerdown', e => {
        if (e.target.closest('button')) return;
        from = e.clientY;
        top.setPointerCapture(e.pointerId);
      });
      top.addEventListener('pointermove', e => { if (from !== null) sheet.style.transform = `translateY(${Math.max(0, e.clientY - from)}px)`; });
      const release = e => {
        if (from === null) return;
        const moved = e.clientY - from;
        from = null;
        if (moved > 80) this.close(); else sheet.style.transform = '';
      };
      top.addEventListener('pointerup', release);
      top.addEventListener('pointercancel', release);
      sheet.focus({ preventScroll: true });
      return wrap;
    },
    close(instant) {
      if (!open) return;
      const el = open;
      open = null;
      if (instant) el.remove();
      else {
        V.$('.sheet', el).style.transform = '';
        el.classList.add('closing');
        setTimeout(() => el.remove(), 190);
      }
      lastFocus?.focus?.({ preventScroll: true });
    },
  };

  // ---- one click handler for everything with data-act ----
  V.actions = { 'sheet-close': () => V.sheet.close() };
  document.addEventListener('click', e => {
    V.sound.unlock();
    const el = e.target.closest('[data-act]');
    const run = el && V.actions[el.dataset.act];
    if (!run) return;
    if (el.tagName !== 'INPUT') e.preventDefault();
    run(el, e);
  });
})();
