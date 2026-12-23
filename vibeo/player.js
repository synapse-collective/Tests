// The video player, the watch page around it and the mini player.
(function () {
  const V = window.V;
  const { state, icon, esc } = V;
  const $ = id => document.getElementById(id);
  const app = $('app'), watch = $('watch'), player = $('player'), screen = $('screen'), canvas = $('canvas'),
    file = $('fileVideo'), scrub = $('scrub'), bubble = $('bubble'), upnext = $('upnext'), body = $('watchBody'), mini = $('mini');
  const ctx = canvas.getContext('2d');
  const QUALITY = { auto: () => Math.min(window.devicePixelRatio || 1, 2), high: () => 2, low: () => 0.6, lowest: () => 0.2 };
  let raf = 0, last = 0, dirty = true, hideTimer = 0, tapTimer = 0, countdown = 0, scrubbing = false, press = null,
    shownSecond = -1, savedAt = 0, lastTap = { time: 0, side: 0 }, holdTimer = 0, boost = 0, watched = 0, sleep = '', sleepTimer = 0;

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
    <div class="ctl-bot"><button class="live-btn" data-act="go-live" id="liveButton" hidden>Live</button><span class="time" id="timeLabel"></span><span class="spacer"></span>
      <button class="icon-btn" data-act="next" aria-label="Next video">${icon('next')}</button>
      <button class="icon-btn" data-act="fullscreen" aria-label="Full screen">${icon('full')}</button></div>`;

  const P = (V.player = { video: null, t: 0, playing: false, mode: 'closed', full: false, loop: false });
  const speed = () => boost || (P.video?.live ? 1 : state.settings.speed);
  const chapterAt = t => P.video.chapters?.findLast(([from]) => from <= t)?.[1] || '';
  const ended = () => !!P.video && P.video.dur > 0 && P.t >= P.video.dur - 0.05;

  // ---------- playback ----------
  function load(video) {
    pause();
    stopCountdown();
    P.video = video;
    const seen = V.historyEntry(video.id);
    P.t = video.live ? V.liveNow() : seen && seen.t < video.dur * 0.95 ? seen.t : 0;
    V.queueSync(video.id);
    player.classList.toggle('live', !!video.live);
    $('ticks').innerHTML = (video.chapters || []).slice(1).map(([t]) => `<s style="left:${(t / video.dur) * 100}%"></s>`).join('');
    savedAt = P.t;
    shownSecond = -1;
    dirty = true;
    canvas.hidden = !!video.file;
    file.hidden = !video.file;
    if (video.file) {
      file.src = video.url;
      file.currentTime = P.t;
      file.muted = state.settings.muted;
      file.playbackRate = speed();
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
      V.sound.play(v, () => P.t, speed);
    }
    syncButtons();
    wake();
  }

  function pause() {
    if (!P.playing) return;
    P.playing = false;
    if (P.video.file) file.pause(); else V.sound.stop();
    keepPlace(P.t);
    syncButtons();
    if (P.mode === 'full') showControls();
  }

  function keepPlace(t) {
    savedAt = t;
    V.remember(P.video.id, t);
    V.addWatched(watched);
    watched = 0;
  }

  function seek(t) {
    if (!P.video) return;
    P.t = P.video.live ? Math.max(0, Math.min(V.liveNow(), t)) : Math.max(0, Math.min(P.video.dur, t));
    shownSecond = -1;
    if (P.video.file) file.currentTime = P.t;
    dirty = true;
    stopCountdown();
    syncButtons();
    wake();
  }

  function finish() {
    P.playing = false;
    V.sound.stop();
    keepPlace(P.video.dur);
    const stopHere = sleep === 'end';
    if (stopHere) setSleep('');
    if (P.loop && !stopHere) { play(); return; }
    syncButtons();
    if (P.mode === 'full') {
      showControls();
      if (state.settings.autoplay && !stopHere) startCountdown();
    }
  }

  function frame(now) {
    raf = P.video ? requestAnimationFrame(frame) : 0;
    if (!P.video) return;
    const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
    last = now;
    if (P.playing) watched += dt;
    if (P.video.file) {
      P.t = file.currentTime;
      if (!P.video.dur && Number.isFinite(file.duration)) P.video.dur = file.duration;
    } else if (P.playing) {
      P.t += dt * speed();
      if (!P.video.live && P.t >= P.video.dur) { P.t = P.video.dur; dirty = true; finish(); }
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
    const d = P.video.dur, f = P.video.live ? 1 : d ? Math.min(1, P.t / d) : 0;
    $('fill').style.transform = `scaleX(${f})`;
    $('knob').style.left = `${f * 100}%`;
    const miniFill = $('miniFill');
    if (miniFill) miniFill.style.transform = `scaleX(${f})`;
    const second = Math.floor(P.t);
    if (second === shownSecond) return;
    shownSecond = second;
    const behind = P.video.live ? Math.round(V.liveNow() - P.t) : 0, chapter = chapterAt(P.t);
    $('liveButton').setAttribute('aria-pressed', behind < 3);
    $('timeLabel').textContent = P.video.live ? (behind < 3 ? '' : `${V.time(behind)} behind`) : `${V.time(P.t)} / ${V.time(d)}${chapter ? `  ${chapter}` : ''}`;
    scrub.setAttribute('aria-valuenow', second);
    scrub.setAttribute('aria-valuetext', `${V.time(P.t)} of ${V.time(d)}`);
    caption();
    if (P.playing && Math.abs(P.t - savedAt) >= 5) keepPlace(P.t);
  }

  function caption() {
    const v = P.video, lines = v && !v.file && V.captionLines[v.scene];
    $('captions').innerHTML = state.settings.captions && lines ? `<span>${esc(lines[Math.floor(P.t / 3.5) % lines.length])}</span>` : '';
  }

  function syncButtons() {
    V.native?.playing(P.playing);
    const name = ended() ? 'replay' : P.playing ? 'pause' : 'play';
    const label = ended() ? 'Replay' : P.playing ? 'Pause' : 'Play';
    [$('bigButton'), $('miniToggle')].forEach(b => { if (b) { b.innerHTML = icon(name); b.setAttribute('aria-label', label); } });
    const muted = state.settings.muted;
    $('muteButton').innerHTML = icon(muted ? 'mute' : 'volume');
    $('muteButton').setAttribute('aria-label', muted ? 'Turn sound on' : 'Turn sound off');
    $('ccButton').setAttribute('aria-pressed', state.settings.captions);
    $('ccButton').hidden = !V.captionLines[P.video?.scene];
    $('liveButton').hidden = !P.video?.live;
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
    clearTimeout(holdTimer);
    if (P.playing && !P.video.live) holdTimer = setTimeout(() => setBoost(2), 450);
  });
  // Hold anywhere on the picture to play at double speed until you let go.
  function setBoost(value) {
    boost = value;
    file.playbackRate = speed();
    player.classList.toggle('boost', !!value);
    if (value) player.classList.remove('show');
  }
  player.addEventListener('pointermove', e => { if (press && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 14) clearTimeout(holdTimer); });
  player.addEventListener('contextmenu', e => e.preventDefault());
  ['pointerup', 'pointercancel'].forEach(type => window.addEventListener(type, () => { clearTimeout(holdTimer); if (boost) setBoost(0); }));
  player.addEventListener('pointerup', e => {
    if (!press) return;
    const dx = e.clientX - press.x, dy = e.clientY - press.y;
    press = null;
    if (boost) return; // letting go of a hold is not a tap
    if (!P.full && dy > 60 && dy > Math.abs(dx) * 1.3) { leave(); return; }
    if (Math.hypot(dx, dy) <= 14) tap(e);
  });
  player.addEventListener('pointercancel', () => { press = null; });

  const drag = e => {
    const f = Math.max(0, Math.min(1, along(e, $('track'))));
    seek(f * P.video.dur);
    bubble.hidden = false;
    const chapter = chapterAt(P.t), picture = $('bubbleCanvas');
    $('bubbleText').textContent = V.time(P.t) + (chapter ? `  ${chapter}` : '');
    picture.hidden = !!P.video.file;
    if (!P.video.file) V.drawScene(picture.getContext('2d'), picture.width, picture.height, P.video, P.t);
    const half = bubble.offsetWidth / 2 + 6, width = scrub.offsetWidth;
    bubble.style.left = `${Math.max(half, Math.min(width - half, f * width))}px`;
  };
  scrub.addEventListener('pointerdown', e => {
    e.stopPropagation();
    if (P.video.live) return;
    scrubbing = true;
    player.classList.add('scrubbing');
    scrub.setPointerCapture(e.pointerId);
    showControls();
    drag(e);
  });
  scrub.addEventListener('pointermove', e => { if (scrubbing) drag(e); });
  ['pointerup', 'pointercancel'].forEach(type => scrub.addEventListener(type, e => {
    e.stopPropagation();
    if (!scrubbing) return;
    scrubbing = false;
    player.classList.remove('scrubbing');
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
  const nextVideo = () => V.queueNext() || upNext(P.video)[0];
  function startCountdown() {
    const next = nextVideo();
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
  function renderBody() {
    const v = P.video, ch = V.channel(v.ch), rating = state.likes[v.id] || 0;
    body.innerHTML = `
      <h1>${esc(v.title)}</h1>
      <button class="peek" data-act="describe"><span ${v.live ? 'data-watching' : ''}>${V.stats(v)}</span> <b>…more</b></button>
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
      ${v.live ? V.chat.markup() : `<button class="comments-card" id="commentsCard" data-act="comments" data-id="${v.id}">${V.commentPeek(v)}</button>`}
      ${V.queuePanel()}
      <div class="next-head"><h2>Up next</h2><label>Autoplay <input id="autoplayNext" class="switch" type="checkbox" data-act="set-autoplay" ${state.settings.autoplay ? 'checked' : ''}></label></div>
      <div class="feed">${upNext(v).map(V.card).join('')}</div>`;
    body.scrollTop = 0;
    if (v.live) V.chat.start(v); else V.chat.stop();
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
    V.chat.stop();
    watch.hidden = true;
    renderMini();
  }
  function leave() {
    if (V.depth() > 0) history.back(); else V.go('home');
  }
  function close() {
    pause();
    V.chat.stop();
    stopCountdown();
    player.prepend(screen);
    P.video = null;
    P.mode = 'closed';
    mini.hidden = true;
    mini.innerHTML = '';
    watch.hidden = true;
  }
  function setFull(on) {
    if (on !== P.full) V.native?.fullscreen(on);
    P.full = on;
    player.classList.toggle('full', on);
    dirty = true;
  }
  // Redraw the watch page in place, for example after a video in "Up next" was hidden.
  const refresh = () => {
    if (P.mode !== 'full') return;
    const top = body.scrollTop;
    const draft = $('chatInput')?.value;
    renderBody();
    if (draft) $('chatInput').value = draft;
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
  A.next = () => { const next = nextVideo(); if (next) V.go(`watch-${next.id}`); };
  A['go-live'] = () => { seek(V.liveNow()); play(); showControls(); };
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
      body: `${P.video?.live ? '' : `<span class="label">Speed</span>${group('speed', [[0.5, '0.5×'], [1, '1×'], [1.25, '1.25×'], [1.5, '1.5×'], [2, '2×']], s.speed)}`}
        ${P.video?.file ? '' : `<span class="label">Picture</span>${group('quality', [['auto', 'Auto'], ['high', 'Sharp'], ['low', 'Data saver'], ['lowest', 'Blocky']], s.quality)}`}
        <span class="label">Sleep timer</span>${group('sleep', [['', 'Off'], [15, '15 min'], [30, '30 min'], [60, '1 hour'], ...(P.video?.live ? [] : [['end', 'End']])], sleep)}
        ${P.video?.live ? '' : `<label class="line"><span class="grow">Repeat this video</span><input class="switch" type="checkbox" data-act="repeat" ${P.loop ? 'checked' : ''}></label>`}`,
    });
  };
  const choose = el => el.parentElement.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b === el));
  A.speed = el => { state.settings.speed = Number(el.dataset.value); file.playbackRate = speed(); V.save(); choose(el); };
  function setSleep(value) {
    clearTimeout(sleepTimer);
    sleep = value;
    if (Number(value)) sleepTimer = setTimeout(() => { sleep = ''; stopCountdown(); pause(); V.toast('Sleep timer stopped the video'); }, Number(value) * 60000);
  }
  A.sleep = el => { setSleep(el.dataset.value); choose(el); };
  A.repeat = el => { P.loop = el.checked; };
  A.quality = el => { state.settings.quality = el.dataset.value; V.save(); choose(el); dirty = true; };

  const rate = (el, value) => {
    const id = el.dataset.id, now = state.likes[id] === value ? 0 : value;
    if (now) state.likes[id] = now; else delete state.likes[id];
    V.save();
    const group = el.closest('[data-rate]');
    if (!group) return;
    group.querySelector('[data-act="like"]').setAttribute('aria-pressed', now === 1);
    group.querySelector('[data-act="dislike"]').setAttribute('aria-pressed', now === -1);
    group.querySelector('[data-count]').textContent = V.count((V.item(id) || V.post(id)).likes + (now === 1 ? 1 : 0));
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
        <div class="stats"><div><b>${V.count(v.likes)}</b><span>Likes</span></div>${v.live ? `<div><b>${V.count(V.watching(v))}</b><span>Watching</span></div><div><b>Live</b><span>Right now</span></div>` : `<div><b>${V.count(v.views)}</b><span>Views</span></div><div><b>${esc(v.age.replace(' ago', ''))}</b><span>${v.age === 'just now' ? 'Posted' : 'Ago'}</span></div>`}</div>
        <p class="desc">${esc(v.desc || '')}</p>
        ${v.chapters ? `<h3 style="font-size:15px;margin:16px 0 4px">Chapters</h3>${v.chapters.map(([t, name]) => `<button class="chapter" data-act="chapter" data-t="${t}"><time>${V.time(t)}</time>${esc(name)}</button>`).join('')}` : ''}`,
    });
  };
  A.chapter = el => { V.sheet.close(); seek(Number(el.dataset.t)); play(); showControls(); };

  // Keep the screen crisp when the window or orientation changes.
  window.addEventListener('resize', () => { dirty = true; });
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
})();
