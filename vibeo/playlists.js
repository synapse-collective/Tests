// Playlists, the play queue, and the pages and sheets for them.
(function () {
  const V = window.V;
  const { state, icon, esc } = V;
  const A = V.actions;

  // ---------- queue: what plays next, kept until the page is closed ----------
  const empty = () => ({ name: '', ids: [], at: -1 });
  V.queue = empty();
  const playable = id => { const v = V.video(id); return v && !state.hidden.includes(id) ? v : null; };
  V.queueNext = () => {
    const { ids, at } = V.queue;
    for (let i = at + 1; i < ids.length; i++) if (playable(ids[i])) return playable(ids[i]);
    return null;
  };
  V.queueSync = id => { const at = V.queue.ids.indexOf(id); if (at >= 0) V.queue.at = at; };
  function start(name, ids, at = 0) {
    if (!ids.length) return;
    V.queue = { name, ids, at };
    V.go(`watch-${ids[at]}`);
    V.player.refresh();
  }

  V.queuePanel = () => {
    const { name, ids, at } = V.queue;
    if (!ids.slice(at + 1).some(playable)) return '';
    const rows = ids.map((id, i) => ({ v: playable(id), i })).filter(x => x.v).map(({ v, i }) => `
      <div class="q-row" ${i === at ? 'aria-current="true"' : ''}>
        <button data-act="queue-play" data-at="${i}"><img src="${V.thumb(v)}" alt=""><span>${esc(v.title)}</span></button>
        ${i === at ? '<em>Playing</em>' : `<button class="icon-btn" data-act="queue-remove" data-at="${i}" aria-label="Remove ${esc(v.title)} from the queue">${icon('close')}</button>`}
      </div>`).join('');
    return `<section class="queue"><div class="q-head"><b>${esc(name)}</b><button data-act="queue-clear">Clear</button></div><div class="q-list">${rows}</div></section>`;
  };
  A['queue-play'] = el => { V.queue.at = Number(el.dataset.at); V.go(`watch-${V.queue.ids[V.queue.at]}`); V.player.refresh(); };
  A['queue-remove'] = el => {
    const i = Number(el.dataset.at);
    V.queue.ids.splice(i, 1);
    if (i < V.queue.at) V.queue.at -= 1;
    V.player.refresh();
  };
  A['queue-clear'] = () => {
    const old = V.queue;
    V.queue = empty();
    V.player.refresh();
    V.toast('Queue cleared', { label: 'Undo', run: () => { V.queue = old; V.player.refresh(); } });
  };
  A['play-next'] = el => {
    const id = el.dataset.id, now = V.player.video?.id;
    V.sheet.close();
    if (id === now) { V.toast('That one is already playing'); return; }
    if (!V.queue.ids.length) V.queue = { name: 'Queue', ids: now ? [now] : [], at: now ? 0 : -1 };
    const q = V.queue, old = q.ids.indexOf(id);
    if (old >= 0) { q.ids.splice(old, 1); if (old <= q.at) q.at -= 1; }
    q.ids.splice(q.at + 1, 0, id);
    if (!now) { V.go(`watch-${id}`); return; }
    V.player.refresh();
    V.toast('Playing next');
  };

  // ---------- lists ----------
  const BUILT_IN = {
    later: { name: 'Watch later', ids: () => state.later, remove: id => V.toggleIn('later', id), hint: 'Tap Save under any video to keep it here.' },
    liked: { name: 'Liked videos', ids: () => Object.keys(state.likes).filter(id => state.likes[id] === 1), hint: 'Videos and Loops you like show up here.' },
    mine: { name: 'Your uploads', ids: () => [...V.uploads, ...state.myLoops].map(v => v.id), hint: 'Use the + button to add a video or a Loop.' },
  };
  const own = id => state.playlists.find(p => p.id === id);
  V.playlist = id => {
    if (BUILT_IN[id]) return { id, ...BUILT_IN[id], items: BUILT_IN[id].ids().map(V.item).filter(Boolean) };
    const p = own(id);
    return p && {
      id, name: p.name, custom: true, items: p.items.map(V.item).filter(Boolean), hint: 'Open the menu on any video and choose Save to playlist.',
      remove: video => { p.items = p.items.filter(x => x !== video); V.save(); },
    };
  };
  const create = (name, first) => {
    const p = { id: Date.now().toString(36), name, items: first ? [first] : [] };
    state.playlists.unshift(p);
    V.save();
    return p;
  };

  V.playlistShelf = () => `<section class="sec"><div class="sec-head"><h2>Playlists</h2><button data-act="playlist-new">New playlist</button></div>
    ${state.playlists.length ? `<div class="rail">${state.playlists.map(p => {
      const items = V.playlist(p.id).items;
      return `<a class="pl-tile" href="#playlist-${p.id}">${items[0] ? `<img src="${V.thumb(items[0])}" alt="">` : `<div class="pl-blank">${icon('library')}</div>`}
        <strong>${esc(p.name)}</strong><small>${count(items.length)}</small></a>`;
    }).join('')}</div>` : '<p class="note" style="padding-top:0">Group videos to play them back to back.</p>'}</section>`;
  const count = n => `${n} video${n === 1 ? '' : 's'}`;

  V.views.playlist = (root, id) => {
    const p = V.playlist(id);
    const menu = p?.custom ? `<button class="icon-btn" data-act="playlist-menu" data-list="${id}" aria-label="Playlist options">${icon('dots')}</button>` : '';
    const head = `<header class="top"><div class="bar sub"><button class="icon-btn" data-act="back" aria-label="Back">${icon('back')}</button><h1>${esc(p ? p.name : 'Playlist')}</h1>${menu}</div></header>`;
    if (!p) { root.innerHTML = head + '<div class="empty"><strong>That playlist isn’t here</strong>It may have been deleted.</div>'; return; }
    if (!p.items.length) { root.innerHTML = head + `<div class="empty"><strong>Nothing here yet</strong>${p.hint}</div>`; return; }
    const videos = p.items.filter(v => !v.loop), total = videos.reduce((n, v) => n + (v.dur || 0), 0);
    root.innerHTML = head + `<div class="pl-head"><img src="${V.thumb(p.items[0])}" alt=""><div><h2>${esc(p.name)}</h2><p>${count(p.items.length)}${total ? `, ${V.time(total)} in all` : ''}</p></div></div>
      ${videos.length ? `<div class="pl-play"><button class="primary-btn" data-act="playlist-play" data-list="${id}">${icon('play')}Play all</button>
        <button class="primary-btn quiet" data-act="playlist-play" data-list="${id}" data-shuffle="1">${icon('shuffle')}Shuffle</button></div>` : ''}
      <div class="pad">${p.items.map(v => {
        const button = p.remove ? `<button class="icon-btn" data-act="playlist-remove" data-list="${id}" data-id="${v.id}" aria-label="Remove ${esc(v.title)}">${icon('close')}</button>` : '';
        const row = button ? V.rowWith(v, button) : V.row(v);
        return v.loop ? row : `<div data-act="playlist-from" data-list="${id}" data-id="${v.id}">${row}</div>`;
      }).join('')}</div>`;
  };

  const videoIds = id => V.playlist(id).items.filter(v => !v.loop && playable(v.id)).map(v => v.id);
  A['playlist-play'] = el => {
    const ids = videoIds(el.dataset.list);
    if (el.dataset.shuffle) for (let i = ids.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [ids[i], ids[j]] = [ids[j], ids[i]]; }
    start(V.playlist(el.dataset.list).name, ids);
  };
  A['playlist-from'] = el => {
    const ids = videoIds(el.dataset.list), at = ids.indexOf(el.dataset.id);
    if (at < 0) V.go(`watch-${el.dataset.id}`); else start(V.playlist(el.dataset.list).name, ids, at);
  };
  A['playlist-remove'] = el => {
    const { list, id } = el.dataset, before = list === 'later' ? state.later.slice() : own(list).items.slice();
    V.playlist(list).remove(id);
    V.render();
    V.toast('Removed', { label: 'Undo', run: () => { if (list === 'later') state.later = before; else own(list).items = before; V.save(); V.render(); } });
  };
  A['playlist-new'] = el => {
    const id = el.dataset.id;
    V.ask({ title: 'New playlist', label: 'Name', placeholder: 'Weeknight dinners', button: 'Create', run: name => {
      const p = create(name, id);
      if (id) V.toast(`Saved to ${p.name}`); else V.go(`playlist-${p.id}`);
      V.render();
    } });
  };
  A['playlist-menu'] = el => {
    const data = `data-list="${el.dataset.list}"`;
    V.sheet.open({ title: own(el.dataset.list).name, body: V.line('playlist-rename', 'edit', 'Rename', '', data) + V.line('playlist-delete', 'trash', 'Delete playlist', '', data) });
  };
  A['playlist-rename'] = el => {
    const p = own(el.dataset.list);
    V.ask({ title: 'Rename playlist', label: 'Name', value: p.name, button: 'Save', run: name => { p.name = name; V.save(); V.render(); } });
  };
  A['playlist-delete'] = el => {
    const before = state.playlists, p = own(el.dataset.list);
    V.sheet.close();
    state.playlists = before.filter(x => x !== p);
    V.save();
    A.back();
    V.toast(`Deleted ${p.name}`, { label: 'Undo', run: () => { state.playlists = before; V.save(); V.render(); } });
  };

  // ---------- save to playlist ----------
  A['save-to'] = el => {
    const id = el.dataset.id;
    const box = (list, name, on) => `<label class="line"><span class="grow">${esc(name)}</span><input class="tick" type="checkbox" data-act="save-toggle" data-list="${list}" data-id="${id}" ${on ? 'checked' : ''}></label>`;
    V.sheet.open({
      title: 'Save to playlist',
      body: V.line('playlist-new', 'plus', 'New playlist', '', `data-id="${id}"`) + box('later', 'Watch later', state.later.includes(id))
        + state.playlists.map(p => box(p.id, p.name, p.items.includes(id))).join(''),
    });
  };
  A['save-toggle'] = el => {
    const { list, id } = el.dataset;
    if (list === 'later') {
      if (state.later.includes(id) !== el.checked) V.toggleIn('later', id);
      V.markSaved(id);
    } else {
      const p = own(list);
      p.items = p.items.filter(x => x !== id);
      if (el.checked) p.items.push(id);
      V.save();
    }
  };
})();
