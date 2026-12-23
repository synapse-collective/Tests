// Live streams: a moving viewer count and a simulated chat you can join.
(function () {
  const V = window.V;
  const { icon, esc } = V;
  const logs = {}; // messages per stream, so the chat is still there when you come back
  let timer = 0, counter = 0, video = null;

  // Everyone "tunes in" to the same moment, taken from the clock.
  V.liveNow = () => (Date.now() / 1000) % 86400;
  V.watching = v => Math.round(v.watching * (1 + 0.04 * Math.sin(Date.now() / 47000 + v.seed) + 0.015 * Math.sin(Date.now() / 9000)));

  const pick = list => list[Math.floor(Math.random() * list.length)];
  const message = v => ({ name: pick(V.chatNames), text: pick(Math.random() < 0.6 ? V.chatLines[v.scene] : V.chatLines.any) });
  const line = m => `<p ${m.mine ? 'class="mine"' : ''}><b style="color:${m.mine ? 'inherit' : `var(--name-${[...m.name].reduce((n, c) => n + c.charCodeAt(0), 0) % 4})`}">${esc(m.name)}</b> ${esc(m.text)}</p>`;

  function push(m) {
    const log = logs[video.id], list = V.$('#chatList');
    log.push(m);
    if (log.length > 80) log.shift();
    if (!list) return;
    // Follow new messages unless the viewer has scrolled up to read.
    const following = m.mine || list.scrollHeight - list.scrollTop - list.clientHeight < 40;
    list.insertAdjacentHTML('beforeend', line(m));
    if (list.children.length > 80) list.firstElementChild.remove();
    if (following) list.scrollTop = list.scrollHeight;
  }
  function next() {
    timer = setTimeout(() => {
      if (!document.hidden) {
        const last = logs[video.id].at(-1)?.text;
        let m = message(video);
        if (m.text === last) m = message(video);
        push(m);
      }
      next();
    }, 900 + Math.random() * 2300);
  }

  V.chat = {
    markup: () => `<section class="chat" aria-label="Live chat"><div class="chat-head"><b>Live chat</b></div>
      <div class="chat-list" id="chatList" tabindex="0"></div>
      <form class="composer" id="chatForm"><input id="chatInput" placeholder="Say something" aria-label="Say something in chat" maxlength="200" autocomplete="off" enterkeyhint="send">
        <button class="icon-btn" aria-label="Send">${icon('send')}</button>
        <button type="button" class="icon-btn heart" data-act="heart" aria-label="Send a heart">${icon('heart')}</button></form></section>`,
    start(v) {
      this.stop();
      video = v;
      logs[v.id] = logs[v.id] || Array.from({ length: 7 }, () => message(v));
      const list = V.$('#chatList');
      list.innerHTML = logs[v.id].map(line).join('');
      list.scrollTop = list.scrollHeight;
      V.$('#chatForm').addEventListener('submit', e => {
        e.preventDefault();
        const input = V.$('#chatInput'), text = input.value.trim();
        if (!text) return;
        push({ name: V.you.name, text, mine: true });
        input.value = '';
      });
      next();
      counter = setInterval(() => document.querySelectorAll('[data-watching]').forEach(el => { el.textContent = V.stats(v); }), 4000);
    },
    stop() { clearTimeout(timer); clearInterval(counter); },
  };
  V.actions.heart = () => {
    const heart = document.createElement('span');
    heart.className = 'float-heart';
    heart.style.right = `${4 + Math.random() * 16}%`;
    heart.innerHTML = icon('heart');
    V.$('#player').appendChild(heart);
    setTimeout(() => heart.remove(), 1600);
  };
})();
