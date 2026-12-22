// Loops: the full-screen vertical feed. Swipe for the next one, tap to pause, double tap to like.
(function () {
  const V = window.V;
  const { state, icon, esc } = V;
  let observer = null, raf = 0, last = 0, active = null, tapTimer = 0, lastTap = 0, press = null, stillTimer = 0;

  function markup(l) {
    const ch = V.channel(l.ch), rating = state.likes[l.id] || 0;
    const side = (act, ic, label, extra = '') =>
      `<button data-act="${act}" data-id="${l.id}" ${extra}><span class="circle">${icon(ic)}</span>${label}</button>`;
    return `<section class="loop" data-id="${l.id}" aria-label="${esc(l.caption)}">
      <canvas role="img" aria-label="${esc(l.caption)}"></canvas><div class="shade"></div>
      <span class="paused-mark">${icon('play')}</span>
      <div class="loop-side" data-rate>
        ${side('like', 'like', `<span data-count>${V.count(l.likes + (rating === 1 ? 1 : 0))}</span>`, `aria-label="Like" aria-pressed="${rating === 1}"`)}
        ${side('dislike', 'dislike', '<span>Dislike</span>', `aria-pressed="${rating === -1}"`)}
        ${side('comments', 'comment', `<span data-comments>${V.count(V.commentCount(l))}</span>`, 'aria-label="Comments"')}
        ${side('share', 'share', '<span>Share</span>')}
        ${side('loop-mute', state.settings.muted ? 'mute' : 'volume', '<span>Sound</span>')}
        ${side('more', 'dots', '<span>More</span>')}
      </div>
      <div class="loop-info">
        <div class="loop-who"><a href="#channel-${ch.id}"><img class="avatar" src="${V.avatar(ch)}" alt=""><span>@${ch.handle}</span></a>${V.followButton(ch.id)}</div>
        <p>${esc(l.caption)}</p>
      </div>
      <div class="loop-progress"><i></i></div>
    </section>`;
  }

  function draw(el, loop, t) {
    const canvas = el.querySelector('canvas'), q = Math.min(window.devicePixelRatio || 1, 1.5);
    const w = Math.round(el.clientWidth * q), h = Math.round(el.clientHeight * q);
    if (!w || !h) return;
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    V.drawScene(canvas.getContext('2d'), w, h, loop, t);
  }

  const running = () => active && !active.userPaused && !active.held;
  function sound() {
    if (running()) { const mine = active; V.sound.play(mine.loop, () => mine.t, () => 1); }
    else V.sound.stop();
  }

  function activate(el) {
    if (active?.el === el) return;
    active?.el.classList.remove('paused');
    const loop = V.loop(el.dataset.id);
    if (!loop) return;
    active = { el, loop, t: 0, userPaused: false, held: false, bar: el.querySelector('.loop-progress i') };
    draw(el, loop, 0);
    // Only rewrite the address while the feed is the page on show.
    if (location.hash.startsWith('#loops')) {
      try { history.replaceState(history.state, '', `#loops-${loop.id}`); } catch (e) { /* address stays as it was */ }
    }
    sound();
  }

  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
    last = now;
    if (!running()) return;
    active.t += dt;
    if (active.t >= active.loop.dur) active.t = 0;
    draw(active.el, active.loop, active.t);
    active.bar.style.transform = `scaleX(${active.t / active.loop.dur})`;
  }

  function togglePause(el) {
    if (active?.el !== el) return;
    active.userPaused = !active.userPaused;
    el.classList.toggle('paused', active.userPaused);
    sound();
  }

  function doubleTap(el, e) {
    const like = el.querySelector('[data-act="like"]');
    if (like.getAttribute('aria-pressed') !== 'true') V.rate(like, 1);
    const box = el.getBoundingClientRect(), burst = document.createElement('span');
    burst.className = 'burst';
    burst.innerHTML = icon('like');
    burst.style.left = `${e.clientX - box.left}px`;
    burst.style.top = `${e.clientY - box.top}px`;
    el.appendChild(burst);
    setTimeout(() => burst.remove(), 700);
  }

  V.loopsView = {
    mount(root, startId) {
      this.unmount();
      const list = V.visible(V.allLoops());
      root.innerHTML = `<div class="loops" id="loopFeed" tabindex="0" aria-label="Loops feed">${list.map(markup).join('')}</div>
        <div class="loops-head"><h1>Loops</h1><button class="icon-btn" data-act="open-search" aria-label="Search">${icon('search')}</button></div>`;
      const scroller = V.$('#loopFeed', root), items = [...scroller.children];
      if (!items.length) return;
      const start = Math.max(0, items.findIndex(el => el.dataset.id === startId));
      scroller.scrollTop = start * scroller.clientHeight;
      activate(items[start]);

      // Paint a still frame on the others, nearest first, without blocking the first swipe.
      const queue = items.map((el, i) => [Math.abs(i - start), el]).filter(([d]) => d).sort((a, b) => a[0] - b[0]).map(([, el]) => el);
      const still = () => {
        const el = queue.shift();
        if (!el || !el.isConnected) return;
        if (active?.el !== el) draw(el, V.loop(el.dataset.id), 0);
        stillTimer = setTimeout(still, 16);
      };
      still();

      observer = new IntersectionObserver(entries => entries.forEach(entry => {
        if (entry.intersectionRatio >= 0.6) activate(entry.target);
      }), { root: scroller, threshold: 0.6 });
      items.forEach(el => observer.observe(el));

      scroller.addEventListener('pointerdown', e => { press = { x: e.clientX, y: e.clientY }; });
      scroller.addEventListener('pointerup', e => {
        const el = e.target.closest('.loop');
        if (!press || !el || e.target.closest('button, a') || Math.hypot(e.clientX - press.x, e.clientY - press.y) > 10) return;
        const now = performance.now();
        clearTimeout(tapTimer);
        if (now - lastTap < 300) doubleTap(el, e); else tapTimer = setTimeout(() => togglePause(el), 260);
        lastTap = now;
      });
      scroller.addEventListener('keydown', e => {
        const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
        if (step) { e.preventDefault(); scroller.scrollBy({ top: step * scroller.clientHeight, behavior: 'smooth' }); }
        else if (e.key === ' ' && active && !e.target.closest('button')) { e.preventDefault(); togglePause(active.el); }
      });
      last = 0;
      raf = requestAnimationFrame(frame);
    },
    unmount() {
      observer?.disconnect();
      observer = null;
      cancelAnimationFrame(raf);
      clearTimeout(tapTimer);
      clearTimeout(stillTimer);
      if (active) V.sound.stop();
      active = null;
    },
    // Hold while another page covers the feed, then carry on.
    hold() { if (active) { active.held = true; V.sound.stop(); } },
    resume() { if (active?.held) { active.held = false; sound(); } },
    currentId: () => active?.loop.id || '',
    neighbour(id) {
      const el = document.querySelector(`.loop[data-id="${id}"]`);
      return (el?.nextElementSibling || el?.previousElementSibling)?.dataset.id || '';
    },
    show(root, id) {
      const el = root.querySelector(`.loop[data-id="${id}"]`);
      if (el) el.scrollIntoView(); else this.mount(root, id);
    },
  };

  V.actions['loop-mute'] = () => V.setMuted(!state.settings.muted);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) V.loopsView.hold();
    else if (document.getElementById('watch').hidden && document.getElementById('searchPage').hidden) V.loopsView.resume();
  });
})();
