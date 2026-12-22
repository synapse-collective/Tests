// The video player, the watch page around it, the mini player and comments.
(function () {
  const V = window.V;
  const { state, icon, esc } = V;
  const $ = id => document.getElementById(id);
  const app = $('app'), watch = $('watch'), player = $('player'), screen = $('screen'), canvas = $('canvas'),
    file = $('fileVideo'), scrub = $('scrub'), bubble = $('bubble'), upnext = $('upnext'), body = $('watchBody'), mini = $('mini');
  const ctx = canvas.getContext('2d');
  const QUALITY = { auto: () => Math.min(window.devicePixelRatio || 1, 2), high: () => 2, low: () => 0.6, lowest: () => 0.2 };
  let raf = 0, last = 0, dirty = true, hideTimer = 0, tapTimer = 0, countdown = 0, scrubbing = false, press = null,
    shownSecond = -1, savedAt = 0, lastTap = { time: 0, side: 0 };

  $('controls').innerHTML = `
    <div class="ctl-top">
      <button class="icon-btn" data-act="minimize" aria-label="Minimize player">${icon('down')}</button><span class="spacer"></span>
      <button class="icon-btn" data-act="mute" id="muteButton"></button>
      <button class="icon-btn" data-act="captions" id="ccButton" aria-label="Captions">${icon('cc')}</button>
      <button class="icon-btn" data-act="player-settings" aria-label="Playback settings">${icon('tune')}</button>
    </div>
    <div class="ctl-mid">
      <button data-act="rew" aria-label="Back 10 seconds">${icon('rew')}</button>
      <button class="big" data-act="toggle" id="bigButton"></button>
      <button data-act="fwd" aria-label="Forward 10 seconds">${icon('fwd')}</button>
    </div>
    <div class="ctl-bot"><span class="time" id="timeLabel"></span><span class="spacer"></span>
      <button class="icon-btn" data-act="fullscreen" aria-label="Full screen">${icon('full')}</button></div>`;

  const P = (V.player = { video: null, t: 0, playing: false, mode: 'closed', full: false });
  const ended = () => !!P.video && P.video.dur > 0 && P.t >= P.video.dur - 0.05;

  // ---------- playback ----------
  function load(video) {
    pause();
    stopCountdown();
    P.video = video;
    const seen = V.historyEntry(video.id);
    P.t = seen && seen.t < video.dur * 0.95 ? seen.t : 0;
    savedAt = P.t;
    shownSecond = -1;
    dirty = true;
    canvas.hidden = !!video.file;
    file.hidden = !video.file;
    if (video.file) {
      file.src = video.url;
      file.currentTime = P.t;
      file.muted = state.settings.muted;
      file.playbackRate = state.settings.speed;
    } else {
      file.removeAttribute('src');
      file.load();
      canvas.setAttribute('aria-label', `Playing: ${video.title}`);
    }
    scrub.setAttribute('aria-valuemax', Math.round(video.dur));
    V.remember(video.id, P.t);
  }

  function play() {
    const v = P.video;
    if (!v) return;
    stopCountdown();
    if (ended()) P.t = 0;
    P.playing = true;
    if (v.file) {
      file.currentTime = P.t;
      file.play().catch(() => { P.playing = false; syncButtons(); });
    } else {
      V.sound.play(v, () => P.t, () => state.settings.speed);
    }
    syncButtons();
    wake();
  }

  function pause() {
    if (!P.playing) return;
    P.playing = false;
    if (P.video.file) file.pause(); else V.sound.stop();
    V.remember(P.video.id, P.t);
    syncButtons();
    if (P.mode === 'full') showControls();
  }

  function seek(t) {
    if (!P.video) return;
    P.t = Math.max(0, Math.min(P.video.dur, t));
    if (P.video.file) file.currentTime = P.t;
    dirty = true;
    stopCountdown();
    syncButtons();
    wake();
  }

  function finish() {
    P.playing = false;
    V.sound.stop();
    V.remember(P.video.id, P.video.dur);
    syncButtons();
    if (P.mode === 'full') {
      showControls();
      if (state.settings.autoplay) startCountdown();
    }
  }

  function frame(now) {
    raf = P.video ? requestAnimationFrame(frame) : 0;
    if (!P.video) return;
    const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
    last = now;
    if (P.video.file) {
      P.t = file.currentTime;
      if (!P.video.dur && Number.isFinite(file.duration)) P.video.dur = file.duration;
    } else if (P.playing) {
      P.t += dt * state.settings.speed;
      if (P.t >= P.video.dur) { P.t = P.video.dur; dirty = true; finish(); }
    }
    draw();
    paint();
  }
  function wake() {
    if (!raf && P.video) { last = 0; raf = requestAnimationFrame(frame); }
  }

  function draw() {
    if (P.video.file || !screen.clientWidth) return;
    const q = QUALITY[state.settings.quality] || QUALITY.auto;
    const w = Math.max(16, Math.round(screen.clientWidth * q())), h = Math.max(9, Math.round(screen.clientHeight * q()));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; dirty = true; }
    if (!P.playing && !dirty) return;
    V.drawScene(ctx, w, h, P.video, P.t);
    dirty = false;
  }

  function paint() {
    const d = P.video.dur, f = d ? Math.min(1, P.t / d) : 0;
    $('fill').style.transform = `scaleX(${f})`;
    $('knob').style.left = `${f * 100}%`;
    const miniFill = $('miniFill');
    if (miniFill) miniFill.style.transform = `scaleX(${f})`;
    const second = Math.floor(P.t);
    if (second === shownSecond) return;
    shownSecond = second;
    $('timeLabel').textContent = `${V.time(P.t)} / ${V.time(d)}`;
    scrub.setAttribute('aria-valuenow', second);
    scrub.setAttribute('aria-valuetext', `${V.time(P.t)} of ${V.time(d)}`);
    caption();
    if (P.playing && Math.abs(P.t - savedAt) >= 5) { savedAt = P.t; V.remember(P.video.id, P.t); }
  }

  function caption() {
    const v = P.video, lines = v && !v.file && V.captionLines[v.scene];
    $('captions').innerHTML = state.settings.captions && lines ? `<span>${esc(lines[Math.floor(P.t / 3.5) % lines.length])}</span>` : '';
  }

  function syncButtons() {
    const name = ended() ? 'replay' : P.playing ? 'pause' : 'play';
    const label = ended() ? 'Replay' : P.playing ? 'Pause' : 'Play';
    [$('bigButton'), $('miniToggle')].forEach(b => { if (b) { b.innerHTML = icon(name); b.setAttribute('aria-label', label); } });
    const muted = state.settings.muted;
    $('muteButton').innerHTML = icon(muted ? 'mute' : 'volume');
    $('muteButton').setAttribute('aria-label', muted ? 'Turn sound on' : 'Turn sound off');
    $('ccButton').setAttribute('aria-pressed', state.settings.captions);
    $('ccButton').hidden = !!P.video?.file;
  }

  // ---------- controls and gestures ----------
  function showControls() {
    player.classList.add('show');
    clearTimeout(hideTimer);
    if (P.playing && !scrubbing) hideTimer = setTimeout(() => player.classList.remove('show'), 2600);
  }
  const rotated = () => P.full && app.clientWidth < app.clientHeight;
  // Position of a pointer along an element, 0 to 1, also when fullscreen has turned the player sideways.
  const along = (e, el) => {
    const r = el.getBoundingClientRect();
    return rotated() ? (e.clientY - r.top) / r.height : (e.clientX - r.left) / r.width;
  };
  function ripple(side) {
    const el = $('dbl');
    el.className = `dbl ${side > 0 ? 'right' : ''}`;
    el.textContent = side > 0 ? '+10 seconds' : '−10 seconds';
    void el.offsetWidth; // restart the animation
    el.classList.add('go');
  }
  function tap(e) {
    const f = along(e, player), side = f < 0.36 ? -1 : f > 0.64 ? 1 : 0, now = performance.now();
    clearTimeout(tapTimer);
    if (side && side === lastTap.side && now - lastTap.time < 320) {
      lastTap.time = now;
      seek(P.t + side * 10);
      ripple(side);
      return;
    }
    lastTap = { time: now, side };
    tapTimer = setTimeout(() => {
      if (player.classList.contains('show')) player.classList.remove('show'); else showControls();
    }, side ? 260 : 0);
  }
  player.addEventListener('pointerdown', e => {
    if (e.target.closest('button, .upnext')) { showControls(); return; }
    press = { x: e.clientX, y: e.clientY };
  });
  player.addEventListener('pointerup', e => {
    if (!press) return;
    const dx = e.clientX - press.x, dy = e.clientY - press.y;
    press = null;
    if (!P.full && dy > 60 && dy > Math.abs(dx) * 1.3) { leave(); return; }
    if (Math.hypot(dx, dy) <= 14) tap(e);
  });
  player.addEventListener('pointercancel', () => { press = null; });

  const drag = e => {
    const f = Math.max(0, Math.min(1, along(e, $('track'))));
    seek(f * P.video.dur);
    bubble.hidden = false;
    bubble.textContent = V.time(P.t);
    bubble.style.left = `${Math.max(7, Math.min(93, f * 100))}%`;
  };
  scrub.addEventListener('pointerdown', e => {
    e.stopPropagation();
    scrubbing = true;
    scrub.setPointerCapture(e.pointerId);
    showControls();
    drag(e);
  });
  scrub.addEventListener('pointermove', e => { if (scrubbing) drag(e); });
  ['pointerup', 'pointercancel'].forEach(type => scrub.addEventListener(type, e => {
    e.stopPropagation();
    if (!scrubbing) return;
    scrubbing = false;
    bubble.hidden = true;
    showControls();
  }));
  scrub.addEventListener('keydown', e => {
    const to = { ArrowLeft: P.t - 5, ArrowRight: P.t + 5, Home: 0, End: P.video?.dur }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    e.stopPropagation();
    seek(to);
    showControls();
  });
  file.addEventListener('ended', () => { if (P.playing) finish(); });

  // ---------- up next ----------
  function upNext(v) {
    const others = V.visible(V.allVideos()).filter(x => x.id !== v.id);
    const score = x => (x.cat === v.cat ? 2 : 0) + (x.ch === v.ch ? 1 : 0) + (V.historyEntry(x.id) ? -3 : 0);
    return others.sort((a, b) => score(b) - score(a)).slice(0, 8);
  }
  function startCountdown() {
    const next = upNext(P.video)[0];
    if (!next) return;
    let left = 5;
    const show = () => {
      upnext.innerHTML = `<span>Up next in ${left}</span><strong>${esc(next.title)}</strong>
        <div><button data-act="countdown-cancel">Cancel</button><button class="primary" data-act="countdown-go" data-id="${next.id}">Play now</button></div>`;
    };
    upnext.hidden = false;
    show();
    countdown = setInterval(() => {
      left -= 1;
      if (left > 0) show(); else { stopCountdown(); V.go(`watch-${next.id}`); }
    }, 1000);
  }
  function stopCountdown() {
    clearInterval(countdown);
    upnext.hidden = true;
  }

  // ---------- watch page ----------
  const ago = at => {
    const minutes = Math.round((Date.now() - at) / 60000);
    return minutes < 1 ? 'just now' : minutes < 60 ? `${minutes} min ago` : minutes < 1440 ? `${Math.round(minutes / 60)} h ago` : `${Math.round(minutes / 1440)} days ago`;
  };
  function commentsFor(item) {
    const own = (state.comments[item.id] || []).map(c => ({ name: 'You', text: c.text, likes: 0, age: ago(c.at), mine: true }));
    if (item.ch === 'you') return own;
    let h = 0;
    for (const letter of item.id) h = (h * 31 + letter.charCodeAt(0)) >>> 0;
    const picks = Array.from({ length: 5 }, (_, i) => V.commentPool[(h + i * 3) % V.commentPool.length]);
    return [...own, ...(V.videoComments[item.id] || []), ...picks];
  }
  const commentCount = item => (item.comments || 0) + (state.comments[item.id] || []).length;
  V.commentCount = commentCount;

  function commentPeek(item) {
    const first = commentsFor(item)[0];
    return `<b>Comments</b><em>${V.count(commentCount(item))}</em>
      <div class="peekline">${first ? `<span class="dot" style="background:${tint(first.name)}">${esc(first.name[0].toUpperCase())}</span><span>${esc(first.text)}</span>` : '<span>Be the first to comment.</span>'}</div>`;
  }
  const tint = name => ['#7c5cff', '#d6276f', '#0f8f7e', '#b4610a', '#2563c9'][[...name].reduce((n, c) => n + c.charCodeAt(0), 0) % 5];

  function renderBody() {
    const v = P.video, ch = V.channel(v.ch), rating = state.likes[v.id] || 0;
    body.innerHTML = `
      <h1>${esc(v.title)}</h1>
      <button class="peek" data-act="describe">${V.stats(v)} <b>…more</b></button>
      <div class="chan">
        <a href="#channel-${ch.id}" tabindex="-1" aria-hidden="true"><img class="avatar" src="${V.avatar(ch)}" alt=""></a>
        <a class="cn" href="#channel-${ch.id}"><strong>${esc(ch.name)}</strong><small>${V.count(ch.followers)} followers</small></a>
        ${V.followButton(ch.id)}
      </div>
      <div class="actions">
        <div class="seg" data-rate>
          <button class="pill" data-act="like" data-id="${v.id}" aria-pressed="${rating === 1}" aria-label="Like">${icon('like')}<span data-count>${V.count(v.likes + (rating === 1 ? 1 : 0))}</span></button>
          <button class="pill" data-act="dislike" data-id="${v.id}" aria-pressed="${rating === -1}" aria-label="Dislike">${icon('dislike')}</button>
        </div>
        ${v.ch === 'you' ? '' : `<button class="pill" data-act="share" data-id="${v.id}">${icon('share')}Share</button>`}
        <button class="pill" data-act="later" data-id="${v.id}" aria-pressed="${state.later.includes(v.id)}">${icon('save')}Save</button>
        ${v.ch === 'you' ? `<button class="pill" data-act="delete" data-id="${v.id}">${icon('trash')}Delete</button>` : ''}
      </div>
      <button class="comments-card" id="commentsCard" data-act="comments" data-id="${v.id}">${commentPeek(v)}</button>
      <div class="next-head"><h2>Up next</h2><label>Autoplay <input id="autoplayNext" class="switch" type="checkbox" data-act="set-autoplay" ${state.settings.autoplay ? 'checked' : ''}></label></div>
      <div class="feed">${upNext(v).map(V.card).join('')}</div>`;
    body.scrollTop = 0;
  }

  // ---------- open, minimize, close ----------
  function open(id) {
    const v = V.video(id);
    if (!v) { V.toast('That video isn’t available'); V.go('home'); return; }
    const same = P.video?.id === id;
    P.mode = 'full';
    player.prepend(screen);
    mini.hidden = true;
    mini.innerHTML = '';
    watch.hidden = false;
    if (!same) load(v);
    dirty = true;
    renderBody();
    if (!same) play();
    syncButtons();
    showControls();
    wake();
  }

  function renderMini() {
    const v = P.video;
    mini.innerHTML = `<div class="mini-screen" data-act="expand"></div>
      <button class="mini-info" data-act="expand" aria-label="Open player: ${esc(v.title)}"><strong>${esc(v.title)}</strong><span>${esc(V.channel(v.ch).name)}</span></button>
      <button class="icon-btn" data-act="toggle" id="miniToggle"></button>
      <button class="icon-btn" data-act="close-mini" aria-label="Close player">${icon('close')}</button>
      <div class="mini-bar"><i id="miniFill"></i></div>`;
    mini.firstElementChild.appendChild(screen);
    mini.hidden = false;
    dirty = true;
    syncButtons();
    wake();
  }

  // Called when the route moves away from the watch page.
  function minimize() {
    if (P.mode !== 'full') return;
    setFull(false);
    stopCountdown();
    P.mode = 'mini';
    watch.hidden = true;
    renderMini();
  }
  function leave() {
    if (V.depth() > 0) history.back(); else V.go('home');
  }
  function close() {
    pause();
    stopCountdown();
    player.prepend(screen);
    P.video = null;
    P.mode = 'closed';
    mini.hidden = true;
    mini.innerHTML = '';
    watch.hidden = true;
  }
  function setFull(on) {
    P.full = on;
    player.classList.toggle('full', on);
    dirty = true;
  }
  // Redraw the watch page in place, for example after a video in "Up next" was hidden.
  const refresh = () => {
    if (P.mode !== 'full') return;
    const top = body.scrollTop;
    renderBody();
    body.scrollTop = top;
  };
  Object.assign(P, { open, play, pause, seek, minimize, close, leave, setFull, showControls, refresh, toggle: () => (P.playing ? pause() : play()) });

  V.setMuted = muted => {
    state.settings.muted = muted;
    V.save();
    V.sound.setMuted(muted);
    file.muted = muted;
    syncButtons();
    document.querySelectorAll('[data-act="loop-mute"] .circle').forEach(el => { el.innerHTML = icon(muted ? 'mute' : 'volume'); });
  };

  // ---------- actions ----------
  const A = V.actions;
  A.toggle = () => { P.toggle(); if (P.mode === 'full') showControls(); };
  A.rew = () => { seek(P.t - 10); showControls(); };
  A.fwd = () => { seek(P.t + 10); showControls(); };
  A.minimize = () => (P.full ? setFull(false) : leave());
  A.fullscreen = () => { setFull(!P.full); showControls(); };
  A.expand = () => V.go(`watch-${P.video.id}`);
  A['close-mini'] = close;
  A.mute = () => { V.setMuted(!state.settings.muted); showControls(); };
  A.captions = () => { state.settings.captions = !state.settings.captions; V.save(); syncButtons(); caption(); showControls(); };
  A['countdown-cancel'] = stopCountdown;
  A['countdown-go'] = el => { stopCountdown(); V.go(`watch-${el.dataset.id}`); };

  A['player-settings'] = () => {
    const s = state.settings;
    const group = (act, list, current) => `<div class="segmented" role="group">${list.map(([value, label]) => `<button data-act="${act}" data-value="${value}" aria-pressed="${String(value) === String(current)}">${label}</button>`).join('')}</div>`;
    V.sheet.open({
      title: 'Playback',
      body: `<span class="label">Speed</span>${group('speed', [[0.5, '0.5×'], [1, '1×'], [1.25, '1.25×'], [1.5, '1.5×'], [2, '2×']], s.speed)}
        ${P.video?.file ? '' : `<span class="label">Picture</span>${group('quality', [['auto', 'Auto'], ['high', 'Sharp'], ['low', 'Data saver'], ['lowest', 'Blocky']], s.quality)}`}`,
    });
  };
  const choose = el => el.parentElement.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b === el));
  A.speed = el => { state.settings.speed = Number(el.dataset.value); file.playbackRate = state.settings.speed; V.save(); choose(el); };
  A.quality = el => { state.settings.quality = el.dataset.value; V.save(); choose(el); dirty = true; };

  const rate = (el, value) => {
    const id = el.dataset.id, now = state.likes[id] === value ? 0 : value;
    if (now) state.likes[id] = now; else delete state.likes[id];
    V.save();
    const group = el.closest('[data-rate]');
    group.querySelector('[data-act="like"]').setAttribute('aria-pressed', now === 1);
    group.querySelector('[data-act="dislike"]').setAttribute('aria-pressed', now === -1);
    group.querySelector('[data-count]').textContent = V.count(V.item(id).likes + (now === 1 ? 1 : 0));
  };
  A.like = el => rate(el, 1);
  A.dislike = el => rate(el, -1);
  V.rate = rate;

  A.describe = () => {
    const v = P.video;
    V.sheet.open({
      title: 'Description',
      tall: true,
      body: `<h3 style="font-size:16px;line-height:1.3;margin-bottom:12px">${esc(v.title)}</h3>
        <div class="stats"><div><b>${V.count(v.likes)}</b><span>Likes</span></div><div><b>${V.count(v.views)}</b><span>Views</span></div><div><b>${esc(v.age.replace(' ago', ''))}</b><span>${v.age === 'just now' ? 'Posted' : 'Ago'}</span></div></div>
        <p class="desc">${esc(v.desc || '')}</p>
        ${v.chapters ? `<h3 style="font-size:15px;margin:16px 0 4px">Chapters</h3>${v.chapters.map(([t, name]) => `<button class="chapter" data-act="chapter" data-t="${t}"><time>${V.time(t)}</time>${esc(name)}</button>`).join('')}` : ''}`,
    });
  };
  A.chapter = el => { V.sheet.close(); seek(Number(el.dataset.t)); play(); showControls(); };

  V.openComments = item => {
    const wrap = V.sheet.open({
      title: 'Comments',
      tall: true,
      body: '<div id="commentList"></div>',
      foot: `<form id="commentForm" class="composer"><img class="avatar" src="${V.avatar(V.you)}" alt="">
        <input id="commentInput" placeholder="Add a comment" aria-label="Add a comment" maxlength="500" autocomplete="off" enterkeyhint="send">
        <button class="icon-btn" aria-label="Post comment">${icon('send')}</button></form>`,
    });
    const list = V.$('#commentList', wrap), input = V.$('#commentInput', wrap);
    const render = () => {
      const items = commentsFor(item);
      list.innerHTML = items.length ? items.map(c => {
        const key = `${item.id}:${c.name}:${c.text.slice(0, 24)}`, liked = !!state.commentLikes[key];
        return `<div class="comment"><span class="dot" style="background:${tint(c.name)}">${esc(c.name[0].toUpperCase())}</span>
          <div><div class="who">${esc(c.name)} · ${c.age}</div><p>${esc(c.text)}</p>
          <button data-act="comment-like" data-key="${esc(key)}" data-likes="${c.likes}" aria-pressed="${liked}" aria-label="Like comment">${icon('like')}<span>${V.count(c.likes + (liked ? 1 : 0))}</span></button></div></div>`;
      }).join('') : '<div class="empty"><strong>No comments yet</strong>Be the first to say something.</div>';
    };
    render();
    V.$('#commentForm', wrap).addEventListener('submit', e => {
      e.preventDefault();
      const text = input.value.trim();
      if (!text) return;
      state.comments[item.id] = [{ text, at: Date.now() }, ...(state.comments[item.id] || [])];
      V.save();
      input.value = '';
      render();
      V.$('.sheet-body', wrap).scrollTop = 0;
      const card = $('commentsCard');
      if (card && card.dataset.id === item.id) card.innerHTML = commentPeek(item);
      document.querySelectorAll(`[data-act="comments"][data-id="${item.id}"] [data-comments]`).forEach(el => { el.textContent = V.count(commentCount(item)); });
    });
  };
  A.comments = el => V.openComments(V.item(el.dataset.id));
  A['comment-like'] = el => {
    const key = el.dataset.key, on = !state.commentLikes[key];
    if (on) state.commentLikes[key] = 1; else delete state.commentLikes[key];
    V.save();
    el.setAttribute('aria-pressed', on);
    el.querySelector('span').textContent = V.count(Number(el.dataset.likes) + (on ? 1 : 0));
  };

  // Keep the screen crisp when the window or orientation changes.
  window.addEventListener('resize', () => { dirty = true; });
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
})();
