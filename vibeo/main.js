// Routing, the bottom bar, feed previews, adding your own videos, and start-up.
(function () {
  const V = window.V;
  const { state, icon } = V;
  const $ = id => document.getElementById(id);
  const app = $('app'), view = $('view'), tabbar = $('tabbar'), watch = $('watch'), search = $('searchPage'), fileInput = $('fileInput');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const scrolls = {};
  let viewKey = '', depth = 0, lastY = 0, previewTimer = 0, preview = null, nextTab = '';

  // ---------- routing ----------
  const parse = () => {
    const hash = location.hash.slice(1), at = hash.indexOf('-');
    return at < 0 ? { name: hash || 'home', arg: '' } : { name: hash.slice(0, at), arg: hash.slice(at + 1) };
  };
  const current = () => {
    const at = viewKey.indexOf('-');
    return at < 0 ? { name: viewKey, arg: '' } : { name: viewKey.slice(0, at), arg: viewKey.slice(at + 1) };
  };
  const setHistory = () => { try { history.replaceState({ vibeo: depth }, ''); } catch (e) { /* back still works */ } };

  V.depth = () => depth;
  V.go = hash => { if (location.hash === `#${hash}`) V.route(); else location.hash = hash; };
  V.actions.back = () => { if (depth > 0) history.back(); else V.go('home'); };

  V.openChannel = (id, tab) => {
    if (viewKey === `channel-${id}`) { V.channelTab = tab; V.render(); } else nextTab = tab;
    V.go(`channel-${id}`);
  };

  function markTab(name) {
    tabbar.querySelectorAll('a').forEach(a => {
      if (a.dataset.tab === name) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
  }

  function show(name, arg) {
    const key = ['channel', 'playlist'].includes(name) ? `${name}-${arg}` : name;
    if (key === viewKey) {
      if (name === 'loops') { if (arg) V.loopsView.show(view, arg); V.loopsView.resume(); }
      return;
    }
    if (viewKey) scrolls[viewKey] = view.scrollTop;
    viewKey = key;
    stopPreview();
    V.loopsView.unmount();
    app.dataset.view = name;
    markTab(name === 'playlist' ? 'library' : name);
    if (name === 'loops') {
      V.player.pause();
      view.scrollTop = 0;
      V.loopsView.mount(view, arg);
      return;
    }
    if (name === 'channel') { V.channelTab = nextTab || 'videos'; nextTab = ''; }
    V.views[name](view, arg);
    view.scrollTop = scrolls[key] || 0;
  }

  V.route = () => {
    const { name, arg } = parse();
    V.sheet.close(true);
    if (name === 'watch') {
      V.search.hide();
      if (!viewKey) show('home', '');
      V.loopsView.hold();
      V.player.open(arg);
    } else {
      V.player.minimize();
      if (name === 'search') {
        if (!viewKey) show('home', '');
        V.loopsView.hold();
        V.search.show();
      } else {
        V.search.hide();
        show(['home', 'loops', 'following', 'library', 'channel', 'playlist'].includes(name) ? name : 'home', arg);
      }
    }
    queuePreview();
  };

  // Redraw the page under the player after something on it changed.
  V.render = () => {
    const { name, arg } = current();
    const top = view.scrollTop;
    stopPreview();
    if (name === 'loops') V.loopsView.mount(view, V.loopsView.currentId() || arg);
    else { V.views[name](view, arg); view.scrollTop = top; }
    queuePreview();
  };

  V.afterRemove = id => {
    if (V.player.video?.id === id) {
      V.player.close();
      if (parse().name === 'watch') V.go('home');
    }
    if (current().name === 'loops') V.loopsView.mount(view, V.loopsView.neighbour(id));
    else V.render();
    V.player.refresh();
  };

  window.addEventListener('hashchange', () => {
    const known = history.state?.vibeo;
    if (known === undefined) { depth += 1; setHistory(); } else depth = known;
    V.route();
  });
  // A link to the page you are already on would do nothing, so run the route again.
  document.addEventListener('click', e => {
    const link = e.target.closest('a[href^="#"]');
    if (link && !link.dataset.act && link.getAttribute('href') === location.hash) { e.preventDefault(); V.route(); }
  });

  // ---------- header and feed previews ----------
  function stopPreview() {
    if (!preview) return;
    cancelAnimationFrame(preview.raf);
    preview.canvas.remove();
    preview = null;
  }
  // The first fully visible card plays silently, like a feed should.
  function startPreview() {
    if (reducedMotion.matches || document.hidden || viewKey === 'loops' || !watch.hidden || !search.hidden || V.sheet.el) { stopPreview(); return; }
    const frame = view.getBoundingClientRect();
    const pick = [...view.querySelectorAll('[data-preview]')].find(el => {
      const r = el.getBoundingClientRect();
      return r.top >= frame.top + 40 && r.bottom <= frame.bottom;
    });
    if (preview && preview.host === pick) return;
    stopPreview();
    const video = pick && V.video(pick.dataset.preview);
    if (!video || video.file) return;
    const canvas = document.createElement('canvas');
    canvas.width = 480;
    canvas.height = 270;
    canvas.setAttribute('aria-hidden', 'true');
    pick.insertBefore(canvas, pick.querySelector('.dur'));
    const ctx = canvas.getContext('2d');
    let t = video.thumbAt ?? video.dur * 0.4, last = 0;
    preview = { host: pick, canvas, raf: 0 };
    const step = now => {
      preview.raf = requestAnimationFrame(step);
      if (last && now - last < 30) return;
      t += last ? Math.min(0.1, (now - last) / 1000) : 0;
      last = now;
      V.drawScene(ctx, 480, 270, video, t);
    };
    preview.raf = requestAnimationFrame(step);
  }
  function queuePreview() {
    clearTimeout(previewTimer);
    previewTimer = setTimeout(startPreview, 600);
  }
  view.addEventListener('scroll', () => {
    const y = view.scrollTop, top = view.querySelector('.top');
    if (top) {
      if (y > lastY + 6 && y > 120) top.classList.add('away');
      else if (y < lastY - 6 || y < 60) top.classList.remove('away');
    }
    lastY = y;
    queuePreview();
  }, { passive: true });

  // ---------- bottom bar and adding videos ----------
  const tab = (name, label) => `<a href="#${name}" data-tab="${name}" data-act="tab">${icon(name)}<span>${label}</span></a>`;
  tabbar.innerHTML = tab('home', 'Home') + tab('loops', 'Loops')
    + `<button class="create" data-act="create" aria-label="Add a video"><span>${icon('plus')}</span></button>`
    + tab('following', 'Following') + tab('library', 'Library');
  V.actions.tab = el => {
    const name = el.dataset.tab;
    if (viewKey === name && name !== 'loops') view.scrollTo({ top: 0, behavior: 'smooth' });
    V.go(name);
  };

  V.actions.create = () => V.sheet.open({
    title: 'Add to Vibeo',
    body: `<button class="line" data-act="upload">${icon('upload')}<span class="grow">Upload a video<small>Kept on this device. Nothing is sent anywhere.</small></span></button>
      <button class="line" data-act="make-loop">${icon('spark')}<span class="grow">Make a Loop<small>Pick a scene and write a caption.</small></span></button>
      <button class="line" data-act="write-post">${icon('post')}<span class="grow">Write a post<small>Shows on your channel.</small></span></button>`,
  });
  V.actions.upload = () => { V.sheet.close(); fileInput.click(); };

  fileInput.addEventListener('change', () => {
    const chosen = fileInput.files[0];
    fileInput.value = '';
    if (!chosen) return;
    const url = URL.createObjectURL(chosen), probe = document.createElement('video');
    let done = false;
    const add = () => {
      if (done) return;
      done = true;
      const shot = document.createElement('canvas');
      shot.width = 480;
      shot.height = 270;
      const ctx = shot.getContext('2d'), vw = probe.videoWidth, vh = probe.videoHeight;
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, 480, 270);
      if (vw) {
        const k = Math.min(480 / vw, 270 / vh);
        ctx.drawImage(probe, (480 - vw * k) / 2, (270 - vh * k) / 2, vw * k, vh * k);
      }
      const video = {
        id: `up-${Date.now().toString(36)}`, ch: 'you', title: chosen.name.replace(/\.[^.]+$/, '') || 'My video',
        views: 0, at: Date.now(), get age() { return V.ago(this.at); }, blob: chosen, dur: Number.isFinite(probe.duration) ? probe.duration : 0, cat: 'Uploads',
        likes: 0, comments: 0, desc: 'Added from this device.', file: true, url, thumbURL: shot.toDataURL('image/jpeg', 0.8),
      };
      V.uploads.unshift(video);
      V.store.put(video).catch(() => V.toast('There is no room to keep this video. It will be gone when you close Vibeo.'));
      V.render();
      V.toast('Added to your uploads');
      V.go(`watch-${video.id}`);
    };
    probe.muted = true;
    probe.playsInline = true;
    probe.preload = 'auto';
    // Grab a frame a second in for the thumbnail.
    let framing = false;
    const frameIt = () => {
      if (framing) return;
      framing = true;
      probe.addEventListener('seeked', add, { once: true });
      probe.currentTime = Math.min(1, (probe.duration || 3) / 3);
      setTimeout(add, 2500); // some browsers never report the seek
    };
    probe.addEventListener('loadeddata', () => {
      if (Number.isFinite(probe.duration)) { frameIt(); return; }
      // Some recordings only report their length after a jump to the far end.
      probe.addEventListener('durationchange', () => { if (Number.isFinite(probe.duration)) frameIt(); });
      probe.currentTime = 1e101;
      setTimeout(frameIt, 1500);
    }, { once: true });
    probe.addEventListener('error', () => {
      done = true;
      URL.revokeObjectURL(url);
      V.toast('That file can’t be played here. Try an MP4 or WebM video.');
    }, { once: true });
    probe.src = url;
  });

  const SCENES = { peaks: 'Mountains', tide: 'Sea', city: 'City', ramen: 'Ramen', orbit: 'Space', campfire: 'Campfire', skate: 'Skate', wheel: 'Pottery', keys: 'Piano', desk: 'Desk', court: 'Hoops', rain: 'Rain', balloon: 'Balloons' };
  V.actions['make-loop'] = () => {
    const seed = 1 + Math.floor(Math.random() * 900);
    const wrap = V.sheet.open({
      title: 'Make a Loop',
      tall: true,
      body: `<form id="loopForm"><span class="label" style="margin-top:0">Scene</span>
        <div class="scene-pick">${Object.entries(SCENES).map(([key, name], i) => `<label title="${name}"><input id="scene-${key}" type="radio" name="scene" value="${key}" aria-label="${name}" ${i ? '' : 'checked'}><img src="${V.thumb({ id: `pick-${key}-${seed}`, scene: key, seed, dur: 20 }, 180, 280)}" alt=""></label>`).join('')}</div>
        <label class="label" for="loopCaption">Caption</label>
        <input id="loopCaption" class="field" maxlength="80" placeholder="What is this Loop about?" autocomplete="off">
        <button class="primary-btn">Post Loop</button></form>`,
    });
    wrap.querySelector('#loopForm').addEventListener('submit', e => {
      e.preventDefault();
      const scene = wrap.querySelector('input[name="scene"]:checked').value;
      const caption = wrap.querySelector('#loopCaption').value.trim() || SCENES[scene];
      const loop = { id: `mine-${Date.now().toString(36)}`, ch: 'you', title: caption, caption, scene, seed, dur: 20, likes: 0, comments: 0, views: 0, age: 'just now', loop: true, thumbAt: 8 };
      state.myLoops.unshift(loop);
      V.save();
      V.sheet.close();
      V.toast('Your Loop is posted');
      V.go(`loops-${loop.id}`);
    });
  };

  // ---------- settings, keys, start ----------
  V.applyMode = () => {
    const mode = state.settings.mode;
    if (mode === 'system') delete document.documentElement.dataset.mode;
    else document.documentElement.dataset.mode = mode;
  };

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      if (V.sheet.el) V.sheet.close();
      else if (V.player.full) V.player.setFull(false);
      else if (!search.hidden || !watch.hidden) V.actions.back();
      return;
    }
    if (watch.hidden || V.sheet.el || e.target.closest('input, textarea, button, a, [role="slider"]')) return;
    const act = { ' ': 'toggle', k: 'toggle', j: 'rew', l: 'fwd', m: 'mute', f: 'fullscreen', n: 'next' }[e.key];
    if (act) { e.preventDefault(); V.actions[act](); }
  });

  function start(saved) {
    if (saved?.hash && !location.hash) { try { history.replaceState(null, '', saved.hash); } catch (e) { /* start at home */ } }
    V.applyMode();
    V.sound.setMuted(state.settings.muted);
    setHistory();
    V.route();
    if (saved?.id && V.video(saved.id)) {
      if (saved.mode === 'mini') { V.player.open(saved.id); V.player.minimize(); }
      if (saved.mode !== 'closed') V.player.seek(saved.t || 0);
    }
    V.native?.ready();
    // Thumbnails with lettering are drawn again once the display font has arrived.
    document.fonts?.load('700 24px Unbounded').then(found => { if (found.length) { V.thumbCache.clear(); V.render(); } }).catch(() => {});
  }

  // Keeps your place when a new version of the page is published while it is open.
  const hot = window.claude?.hot;
  hot?.snapshot?.(() => ({ hash: location.hash, id: V.player.video?.id || null, t: V.player.t, mode: V.player.mode }));
  const ready = Promise.race([V.store.load(), new Promise(r => setTimeout(r, 1500))]);
  ready.then(() => { if (hot?.ready) hot.ready(start); else start(hot?.data ?? {}); });
})();
