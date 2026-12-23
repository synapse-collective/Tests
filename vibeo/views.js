// Home, Following, Library, channel pages, search and the menus that go with them.
(function () {
  const V = window.V;
  const { esc, icon, state } = V;

  // ---------- video pieces ----------
  const progress = v => {
    const h = V.historyEntry(v.id);
    return h && v.dur ? `<span class="seen"><i style="width:${Math.min(100, Math.max(5, (h.t / v.dur) * 100))}%"></i></span>` : '';
  };
  const hrefOf = v => `#${v.loop ? 'loops' : 'watch'}-${v.id}`;
  V.thumbLink = (v, preview) => `<a class="thumb" href="${hrefOf(v)}" tabindex="-1" aria-label="Play ${esc(v.title)}" ${preview ? `data-preview="${v.id}"` : ''}>
    <img src="${V.thumb(v)}" alt="">${v.live ? '<span class="dur live">Live</span>' : v.dur ? `<span class="dur">${V.time(v.dur)}</span>` : ''}${v.loop ? '' : progress(v)}</a>`;

  const moreButton = v => `<button class="icon-btn" data-act="more" data-id="${v.id}" aria-label="More options for ${esc(v.title)}">${icon('dots')}</button>`;

  V.card = v => {
    const ch = V.channel(v.ch);
    return `<article>${V.thumbLink(v, true)}
      <div class="meta">
        <a href="#channel-${ch.id}" aria-label="${esc(ch.name)}"><img class="avatar" src="${V.avatar(ch)}" alt=""></a>
        <a href="${hrefOf(v)}"><h3>${esc(v.title)}</h3><p>${esc(ch.name)} · ${V.stats(v)}</p></a>
        ${moreButton(v)}
      </div></article>`;
  };
  V.rowWith = (v, button) => `<div class="row">${V.thumbLink(v)}
    <a href="${hrefOf(v)}"><h3>${esc(v.title)}</h3><p>${esc(V.channel(v.ch).name)}<br>${v.loop ? 'Loop' : V.stats(v)}</p></a>
    ${button}</div>`;
  V.row = v => V.rowWith(v, moreButton(v));
  V.loopTile = l => `<a class="loop-tile" href="#loops-${l.id}"><img src="${V.thumb(l, 270, 480)}" alt="${esc(l.caption)}"><span aria-hidden="true">${esc(l.caption)}</span></a>`;

  const channelLine = ch => `<div class="channel-line">
    <a href="#channel-${ch.id}"><img class="avatar" src="${V.avatar(ch)}" alt=""><div><strong>${esc(ch.name)}</strong><small>${V.count(ch.followers)} followers</small></div></a>
    ${V.followButton(ch.id)}</div>`;

  const empty = (title, text) => `<div class="empty"><strong>${title}</strong>${text}</div>`;
  const searchButton = () => `<button class="icon-btn" data-act="open-search" aria-label="Search">${icon('search')}</button>`;

  // ---------- home ----------
  const unseen = () => {
    const week = V.videos.filter(v => state.follows.includes(v.ch) && V.ageHours(v.age) <= 168).length;
    return state.notifSeen || !week ? '' : `<span class="badge">${week}</span>`;
  };
  V.views.home = root => {
    const cat = V.homeCat || 'All';
    const videos = V.visible(V.allVideos()).filter(v => cat === 'All' || (cat === 'Live' ? v.live : v.cat === cat));
    const loops = V.visible(V.allLoops());
    const feed = videos.map(V.card);
    if (cat === 'All' && loops.length) {
      feed.splice(2, 0, `<section class="shelf"><h2>${icon('loops')}Loops</h2><div class="rail">${loops.slice(0, 8).map(V.loopTile).join('')}</div></section>`);
    }
    const post = V.posts.find(p => state.follows.includes(p.ch));
    if (cat === 'All' && post) feed.splice(5, 0, V.postCard(post));
    root.innerHTML = `<header class="top">
        <div class="bar"><a class="brand" href="#home">${V.logo}<span>vibeo</span></a>
          <button class="icon-btn" data-act="notifications" aria-label="Notifications">${icon('bell')}${unseen()}</button>${searchButton()}</div>
        <div class="chips">${V.categories.map(c => `<button class="chip" data-act="category" data-cat="${c}" aria-pressed="${c === cat}">${c}</button>`).join('')}</div>
      </header>
      <div class="feed">${feed.join('') || empty('Nothing here yet', 'You have hidden every video in this topic. Pick another one above.')}</div>`;
    const picked = V.$('.chip[aria-pressed="true"]', root), chips = V.$('.chips', root);
    chips.scrollLeft = Math.max(0, picked.offsetLeft - 120);
  };
  V.actions.category = el => {
    V.homeCat = el.dataset.cat;
    V.render();
    V.$('#view').scrollTop = 0;
  };

  // ---------- following ----------
  V.views.following = root => {
    const follows = state.follows.filter(id => V.channels[id]);
    const head = `<header class="top"><div class="bar"><h1>Following</h1>${searchButton()}</div></header>`;
    if (!follows.length) {
      root.innerHTML = head + `<div class="pad">${empty('Follow a channel to fill this page', 'New videos from channels you follow show up here.')}
        ${Object.values(V.channels).slice(0, 6).map(channelLine).join('')}</div>`;
      return;
    }
    const pick = follows.includes(V.followPick) ? V.followPick : null;
    const person = (id, label, face) => `<button class="person" data-act="follow-pick" data-ch="${id}" aria-pressed="${(pick || '') === id}">${face}<span>${esc(label)}</span></button>`;
    const videos = V.visible(V.allVideos())
      .filter(v => (pick ? v.ch === pick : follows.includes(v.ch)))
      .sort((a, b) => V.ageHours(a.age) - V.ageHours(b.age));
    root.innerHTML = head + `<div class="people">
        ${person('', 'All', `<span class="all">${icon('following')}</span>`)}
        ${follows.map(id => person(id, V.channels[id].name, `<img ${V.videos.some(v => v.live && v.ch === id) ? 'class="on-air"' : ''} src="${V.avatar(V.channels[id])}" alt="">`)).join('')}
      </div>
      <div class="feed">${pick ? channelLine(V.channels[pick]) : ''}${videos.map(V.card).join('')}</div>`;
  };
  V.actions['follow-pick'] = el => { V.followPick = el.dataset.ch; V.render(); };
  V.actions.follow = el => {
    const id = el.dataset.ch, on = V.toggleIn('follows', id);
    document.querySelectorAll(`.follow[data-ch="${id}"]`).forEach(b => {
      b.setAttribute('aria-pressed', on);
      b.textContent = V.followLabel(id);
    });
    V.toast(on ? `Following ${V.channel(id).name}` : `Unfollowed ${V.channel(id).name}`);
  };

  // ---------- library ----------
  const line = (act, ic, label, extra = '', data = '') =>
    `<button class="line" data-act="${act}" ${data}>${icon(ic)}<span class="grow">${label}</span>${extra}</button>`;

  V.line = line;

  V.views.library = root => {
    const history = state.history.map(h => V.video(h.id)).filter(Boolean);
    const count = kind => `<em>${V.playlist(kind).items.length}</em>`;
    const mode = state.settings.mode;
    root.innerHTML = `<header class="top"><div class="bar"><h1>Library</h1>${searchButton()}</div></header>
      <div class="pad" style="padding-bottom:0"><div class="channel-line">
        <a href="#channel-you"><img class="avatar" src="${V.avatar(V.you)}" alt=""><div><strong>${esc(V.you.name)}</strong><small>View your channel</small></div></a></div></div>
      <section class="sec"><div class="sec-head"><h2>History</h2>${history.length ? '<button data-act="clear-history">Clear</button>' : ''}</div>
        ${history.length ? `<div class="rail">${history.map(v => `<div class="hist">${V.thumbLink(v)}<a href="#watch-${v.id}"><h3>${esc(v.title)}</h3><p>${esc(V.channel(v.ch).name)}</p></a></div>`).join('')}</div>`
          : empty('No history', 'Videos you watch appear here.')}
      </section>
      ${V.playlistShelf()}
      <section class="sec">
        ${line('playlist', 'clock', 'Watch later', count('later'), 'data-kind="later"')}
        ${line('playlist', 'like', 'Liked videos', count('liked'), 'data-kind="liked"')}
        ${line('playlist', 'library', 'Your uploads', count('mine'), 'data-kind="mine"')}
        ${line('upload', 'upload', 'Upload a video')}
        ${line('make-loop', 'spark', 'Make a Loop')}
        ${line('write-post', 'post', 'Write a post')}
      </section>
      <section class="sec"><div class="sec-head"><h2>Settings</h2></div>
        <div class="line"><span class="grow">Appearance</span><div class="segmented" role="group" aria-label="Appearance">
          ${[['system', 'Auto'], ['light', 'Light'], ['dark', 'Dark']].map(([k, l]) => `<button data-act="appearance" data-value="${k}" aria-pressed="${mode === k}">${l}</button>`).join('')}</div></div>
        <label class="line"><span class="grow">Sound</span><input id="setSound" class="switch" type="checkbox" data-act="set-sound" ${state.settings.muted ? '' : 'checked'}></label>
        <label class="line"><span class="grow">Autoplay next video</span><input id="setAutoplay" class="switch" type="checkbox" data-act="set-autoplay" ${state.settings.autoplay ? 'checked' : ''}></label>
        <label class="line"><span class="grow">Keep watch history<small>${state.settings.history ? `Watched today: ${V.watchedToday()} min` : 'Paused. Nothing you watch is remembered.'}</small></span><input id="setHistory" class="switch" type="checkbox" data-act="set-history" ${state.settings.history ? 'checked' : ''}></label>
      </section>
      <p class="note">Vibeo is a demo. Its channels, videos and comments are made up.</p>
      <div class="artifact-tools"><claude-share></claude-share><claude-comment></claude-comment></div>`;
  };

  V.actions.playlist = el => V.go(`playlist-${el.dataset.kind}`);
  V.actions['set-history'] = el => { state.settings.history = el.checked; V.save(); V.render(); };
  V.actions.appearance = el => { state.settings.mode = el.dataset.value; V.save(); V.applyMode(); V.render(); };
  V.actions['set-sound'] = el => V.setMuted(!el.checked);
  V.actions['set-autoplay'] = el => { state.settings.autoplay = el.checked; V.save(); };
  V.actions['clear-history'] = () => {
    const old = state.history;
    state.history = [];
    V.save(); V.render();
    V.toast('History cleared', { label: 'Undo', run: () => { state.history = old; V.save(); V.render(); } });
  };

  // ---------- channel ----------
  V.views.channel = (root, id) => {
    const ch = V.channel(id);
    const head = title => `<header class="top"><div class="bar sub"><button class="icon-btn" data-act="back" aria-label="Back">${icon('back')}</button><h1>${esc(title)}</h1>${searchButton()}</div></header>`;
    if (!ch) { root.innerHTML = head('Channel') + empty('That channel isn’t here', 'Go back and pick another one.'); return; }
    const videos = V.visible(V.allVideos()).filter(v => v.ch === id), loops = V.visible(V.allLoops()).filter(v => v.ch === id);
    const posts = V.allPosts().filter(p => p.ch === id), tab = V.channelTab || 'videos';
    const content = {
      videos: videos.length ? videos.map(V.row).join('') : empty('No videos yet', id === 'you' ? 'Use the + button to add one from this device.' : ''),
      loops: loops.length ? `<div class="grid">${loops.map(V.loopTile).join('')}</div>` : empty('No Loops yet', id === 'you' ? 'Use the + button to make one.' : ''),
      posts: posts.length ? posts.map(V.postCard).join('') : empty('No posts yet', id === 'you' ? 'Use the + button to write one.' : ''),
      about: `<p class="desc">${esc(ch.about)}</p>`,
    }[tab];
    root.innerHTML = head(ch.name) + `<img class="banner" src="${V.banner(ch)}" alt="">
      <div class="ch-head"><img src="${V.avatar(ch)}" alt=""><div><h2>${esc(ch.name)}</h2><p>@${ch.handle}</p><p>${V.count(ch.followers)} followers · ${videos.length + loops.length} uploads</p></div></div>
      <p class="ch-about">${esc(ch.about)}</p>
      ${id === 'you' ? '<button class="follow wide" aria-pressed="true" data-act="edit-profile">Edit profile</button>' : V.followButton(id, 'wide')}
      <div class="tabs" role="tablist">${[['videos', 'Videos'], ['loops', 'Loops'], ['posts', 'Posts'], ['about', 'About']].map(([k, l]) => `<button class="tab" role="tab" data-act="channel-tab" data-tab="${k}" aria-selected="${tab === k}">${l}</button>`).join('')}</div>
      <div class="pad">${content}</div>`;
  };
  V.actions['channel-tab'] = el => { V.channelTab = el.dataset.tab; V.render(); };

  // ---------- search ----------
  const matches = (text, q) => q.toLowerCase().split(/\s+/).filter(Boolean).every(word => text.toLowerCase().includes(word));
  V.search = {
    query: '', submitted: false, filter: 'All',
    show() {
      const el = V.$('#searchPage');
      if (!el.hidden) return;
      el.hidden = false;
      el.innerHTML = `<div class="search-bar">
          <button class="icon-btn" data-act="back" aria-label="Back">${icon('back')}</button>
          <form id="searchForm" role="search">
            <input id="searchInput" type="search" placeholder="Search Vibeo" aria-label="Search Vibeo" autocomplete="off" enterkeyhint="search" value="${esc(this.query)}">
            <button type="button" class="icon-btn" data-act="search-clear" aria-label="Clear search">${icon('close')}</button>
          </form>
        </div><div class="search-body" id="searchBody"></div>`;
      V.$('#searchInput', el).addEventListener('input', e => { this.query = e.target.value; this.submitted = false; this.body(); });
      V.$('#searchForm', el).addEventListener('submit', e => { e.preventDefault(); this.run(this.query); });
      this.body();
    },
    hide() {
      const el = V.$('#searchPage');
      el.hidden = true;
      el.innerHTML = '';
    },
    run(text) {
      const q = text.trim();
      if (!q) return;
      this.query = q;
      this.submitted = true;
      this.filter = 'All';
      state.searches = [q, ...state.searches.filter(s => s !== q)].slice(0, 6);
      V.save();
      V.$('#searchInput').value = q;
      V.$('#searchInput').blur();
      this.body();
    },
    body() {
      const host = V.$('#searchBody'), q = this.query.trim();
      const videos = V.visible(V.allVideos()).filter(v => matches(`${v.title} ${V.channel(v.ch).name} ${v.cat} ${v.scene || ''} ${v.desc || ''}`, q));
      const loops = V.visible(V.allLoops()).filter(v => matches(`${v.caption} ${V.channel(v.ch).name} ${v.scene}`, q));
      const channels = Object.values(V.channels).filter(c => matches(`${c.name} ${c.about}`, q));
      const suggestion = (text, ic, removable) => `<div class="sugg">
        <button data-act="search-run" data-q="${esc(text)}">${icon(ic)}<span>${esc(text)}</span></button>
        ${removable ? `<button class="icon-btn" data-act="search-forget" data-q="${esc(text)}" aria-label="Remove ${esc(text)} from recent searches">${icon('close')}</button>` : icon('fill')}</div>`;
      if (!q) {
        host.innerHTML = `${state.searches.length ? '<h2>Recent</h2>' + state.searches.map(s => suggestion(s, 'clock', true)).join('') : ''}
          <h2>Popular on Vibeo</h2>${['ramen', 'piano', 'mars', 'skate', 'rain', 'desk'].map(s => suggestion(s, 'search')).join('')}`;
        return;
      }
      if (!this.submitted) {
        const titles = [...channels.map(c => c.name), ...videos.map(v => v.title), ...loops.map(v => v.caption)].slice(0, 8);
        host.innerHTML = (titles.length ? titles : [q]).map(t => suggestion(t, 'search')).join('');
        return;
      }
      const f = this.filter;
      const parts = [];
      if (channels.length && (f === 'All' || f === 'Channels')) parts.push(channels.map(channelLine).join(''));
      if (videos.length && (f === 'All' || f === 'Videos')) parts.push(videos.map(V.row).join(''));
      if (loops.length && (f === 'All' || f === 'Loops')) parts.push(`<h2>Loops</h2><div class="grid">${loops.map(V.loopTile).join('')}</div>`);
      host.innerHTML = `<div class="chips">${['All', 'Videos', 'Loops', 'Channels'].map(c => `<button class="chip" data-act="search-filter" data-f="${c}" aria-pressed="${c === f}">${c}</button>`).join('')}</div>
        ${parts.join('') || empty(`No results for “${esc(q)}”`, 'Try a channel name, or a topic like cooking or space.')}`;
    },
  };
  V.actions['open-search'] = () => {
    Object.assign(V.search, { query: '', submitted: false });
    V.search.show();
    V.$('#searchInput').focus();
    V.go('search');
  };
  V.actions['search-run'] = el => V.search.run(el.dataset.q);
  V.actions['search-clear'] = () => {
    Object.assign(V.search, { query: '', submitted: false });
    const input = V.$('#searchInput');
    input.value = '';
    input.focus();
    V.search.body();
  };
  V.actions['search-forget'] = el => { state.searches = state.searches.filter(s => s !== el.dataset.q); V.save(); V.search.body(); };
  V.actions['search-filter'] = el => { V.search.filter = el.dataset.f; V.search.body(); };

  // ---------- menus ----------
  V.actions.more = el => {
    const v = V.item(el.dataset.id), saved = state.later.includes(v.id), mine = v.ch === 'you';
    const data = `data-id="${v.id}"`;
    V.sheet.open({
      title: v.title.length > 34 ? v.title.slice(0, 33) + '…' : v.title,
      body: (v.loop ? '' : line('play-next', 'playnext', 'Play next', '', data) + line('save-to', 'library', 'Save to playlist', '', data))
        + (mine ? line('rename', 'edit', 'Rename', '', data) : '')
        + line('later', 'save', saved ? 'Remove from Watch later' : 'Save to Watch later', '', data)
        + line('share', 'share', 'Share', '', data)
        + line('go-channel', 'following', `Go to ${esc(V.channel(v.ch).name)}`, '', `data-ch="${v.ch}"`)
        + (mine ? line('delete', 'trash', 'Delete', '', data) : line('hide', 'ban', 'Not interested', '', data)),
    });
  };
  V.actions['go-channel'] = el => { V.sheet.close(true); V.go(`channel-${el.dataset.ch}`); };
  V.actions.later = el => {
    const id = el.dataset.id, on = V.toggleIn('later', id);
    if (el.closest('.sheet')) V.sheet.close();
    V.markSaved(id);
    V.toast(on ? 'Saved to Watch later' : 'Removed from Watch later', on && V.video(id) ? { label: 'Playlists', run: () => V.actions['save-to'](el) } : null);
  };
  V.markSaved = id => document.querySelectorAll(`.pill[data-act="later"][data-id="${id}"]`).forEach(b => b.setAttribute('aria-pressed', state.later.includes(id)));
  V.actions.rename = el => {
    const v = V.item(el.dataset.id);
    V.ask({ title: 'Rename', label: v.loop ? 'Caption' : 'Title', value: v.title, button: 'Save', run: name => {
      v.title = name;
      if (v.loop) v.caption = name; else V.store.put(v).catch(() => {});
      V.save(); V.render(); V.player.refresh();
    } });
  };
  V.actions.hide = el => {
    const id = el.dataset.id;
    V.sheet.close();
    V.toggleIn('hidden', id);
    V.afterRemove(id);
    V.toast('We won’t show that one again', { label: 'Undo', run: () => { V.toggleIn('hidden', id); V.render(); } });
  };
  V.actions.delete = el => {
    const id = el.dataset.id, loops = state.myLoops, uploads = V.uploads.slice();
    V.sheet.close();
    state.myLoops = loops.filter(v => v.id !== id);
    const file = uploads.find(v => v.id === id);
    V.uploads = V.uploads.filter(v => v.id !== id);
    if (file) V.store.remove(id);
    V.save();
    V.afterRemove(id);
    V.toast('Deleted', { label: 'Undo', run: () => { state.myLoops = loops; V.uploads = uploads; if (file) V.store.put(file).catch(() => {}); V.save(); V.render(); } });
  };

  V.actions.share = el => {
    const v = V.item(el.dataset.id);
    // Inside a Claude artifact the page cannot see its own public address, so offer the details instead.
    const linkable = location.protocol.startsWith('http') && !V.native && !window.claude && !v.file && v.ch !== 'you';
    const text = linkable ? location.href.split('#')[0] + hrefOf(v) : `“${v.title}” by ${V.channel(v.ch).name}, on Vibeo`;
    if (V.native) { V.sheet.close(); V.native.share(text); return; }
    V.sheet.open({
      title: 'Share',
      body: `<p class="desc" style="user-select:all;overflow-wrap:anywhere">${esc(text)}</p>
        <button class="primary-btn" data-act="copy" data-text="${esc(text)}">${linkable ? 'Copy link' : 'Copy title and channel'}</button>`,
    });
  };
  V.actions.copy = async el => {
    try {
      await navigator.clipboard.writeText(el.dataset.text);
      V.sheet.close();
      V.toast('Copied');
    } catch (e) {
      V.toast('Copying is blocked here. Select the text and copy it.');
    }
  };

  V.actions.notifications = () => {
    const latest = V.visible(V.videos).filter(v => state.follows.includes(v.ch)).sort((a, b) => V.ageHours(a.age) - V.ageHours(b.age)).slice(0, 5);
    state.notifSeen = true;
    V.save();
    V.$('.badge')?.remove();
    V.sheet.open({ title: 'Notifications', tall: true, body: latest.length ? latest.map(V.row).join('') : empty('No notifications', 'Follow a channel to hear about new videos.') });
  };
})();
