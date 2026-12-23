// Comments: reading, sorting, liking, replying, and jumping to a time someone mentions.
(function () {
  const V = window.V;
  const { state, icon, esc } = V;
  const A = V.actions;
  let order = 'top';

  function commentsFor(item) {
    const own = (state.comments[item.id] || []).map(c => ({ name: V.you.name, text: c.text, likes: 0, age: V.ago(c.at), at: c.at, mine: true }));
    if (item.ch === 'you') return own;
    let h = 0;
    for (const letter of item.id) h = (h * 31 + letter.charCodeAt(0)) >>> 0;
    const picks = Array.from({ length: 5 }, (_, i) => V.commentPool[(h + i * 3) % V.commentPool.length]);
    const others = [...(V.videoComments[item.id] || []), ...picks];
    return [...own, ...others.sort((a, b) => (order === 'top' ? b.likes - a.likes : V.ageHours(a.age) - V.ageHours(b.age)))];
  }
  // Your own comments keep the name "You" in the key, so likes survive a change of profile name.
  const keyOf = (item, c) => `${item.id}:${c.mine ? 'You' : c.name}:${c.text.slice(0, 24)}`;
  V.commentCount = item => (item.comments || 0) + (state.comments[item.id] || []).length;

  const dot = c => (c.mine ? `<img class="avatar dot" src="${V.avatar(V.you)}" alt="">` : `<span class="dot" style="background:${V.tint(c.name)}">${esc(c.name[0].toUpperCase())}</span>`);
  V.commentPeek = item => {
    const first = commentsFor(item)[0];
    return `<b>Comments</b><em>${V.count(V.commentCount(item))}</em>
      <div class="peekline">${first ? `${dot(first)}<span>${esc(first.text)}</span>` : '<span>Be the first to comment.</span>'}</div>`;
  };

  // Turn times such as 6:50 into buttons that jump there, when the video is long enough.
  const withTimes = (text, item) => esc(text).replace(/\b(?:(\d{1,2}):)?(\d{1,2}):(\d{2})\b/g, (all, h, m, s) => {
    const t = Number(h || 0) * 3600 + Number(m) * 60 + Number(s);
    return !item.loop && item.dur > t && Number(s) < 60 ? `<button class="jump" data-act="chapter" data-t="${t}">${all}</button>` : all;
  });

  V.openComments = item => {
    let replyTo = null;
    const wrap = V.sheet.open({
      title: 'Comments',
      tall: true,
      body: `<div class="segmented" role="group" aria-label="Sort comments">${[['top', 'Top'], ['new', 'Newest']].map(([k, l]) => `<button data-order="${k}" aria-pressed="${order === k}">${l}</button>`).join('')}</div><div id="commentList"></div>`,
      foot: `<div id="replying" class="replying" hidden><span></span><button data-cancel>Cancel</button></div>
        <form id="commentForm" class="composer"><img class="avatar" src="${V.avatar(V.you)}" alt="">
        <input id="commentInput" placeholder="Add a comment" aria-label="Add a comment" maxlength="500" autocomplete="off" enterkeyhint="send">
        <button class="icon-btn" aria-label="Post comment">${icon('send')}</button></form>`,
    });
    const list = V.$('#commentList', wrap), input = V.$('#commentInput', wrap), replying = V.$('#replying', wrap);
    const render = () => {
      const items = commentsFor(item);
      list.innerHTML = items.length ? items.map(c => {
        const key = keyOf(item, c), liked = !!state.commentLikes[key], replies = state.replies[key] || [];
        return `<div class="comment">${dot(c)}
          <div><div class="who">${esc(c.name)} · ${c.age}</div><p>${withTimes(c.text, item)}</p>
          <button data-act="comment-like" data-key="${esc(key)}" data-likes="${c.likes}" aria-pressed="${liked}" aria-label="Like comment">${icon('like')}<span>${V.count(c.likes + (liked ? 1 : 0))}</span></button>
          <button data-reply="${esc(key)}" data-name="${esc(c.name)}">Reply</button>${c.mine ? `<button data-remove="${c.at}">Delete</button>` : ''}
          ${replies.map(r => `<div class="reply"><img class="avatar" src="${V.avatar(V.you)}" alt=""><div><div class="who">${esc(V.you.name)} · ${V.ago(r.at)}</div><p>${withTimes(r.text, item)}</p>
            <button data-remove-reply="${r.at}" data-key="${esc(key)}">Delete</button></div></div>`).join('')}</div></div>`;
      }).join('') : '<div class="empty"><strong>No comments yet</strong>Be the first to say something.</div>';
    };
    const changed = () => {
      V.save();
      render();
      const card = V.$('#commentsCard');
      if (card && card.dataset.id === item.id) card.innerHTML = V.commentPeek(item);
      document.querySelectorAll(`[data-act="comments"][data-id="${item.id}"] [data-comments]`).forEach(el => { el.textContent = V.count(V.commentCount(item)); });
    };
    const setReply = (key, name) => {
      replyTo = key;
      replying.hidden = !key;
      V.$('span', replying).textContent = key ? `Replying to ${name}` : '';
      input.placeholder = key ? 'Add a reply' : 'Add a comment';
      if (key) input.focus();
    };
    render();
    wrap.addEventListener('click', e => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.order) {
        order = b.dataset.order;
        b.parentElement.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b));
        render();
      } else if (b.dataset.reply) setReply(b.dataset.reply, b.dataset.name);
      else if ('cancel' in b.dataset) setReply(null);
      else if (b.dataset.remove || b.dataset.removeReply) {
        const key = b.dataset.key, bag = key ? state.replies : state.comments, at = Number(b.dataset.remove || b.dataset.removeReply), slot = key || item.id;
        const before = bag[slot];
        bag[slot] = before.filter(c => c.at !== at);
        changed();
        V.toast('Deleted', { label: 'Undo', run: () => { bag[slot] = before; changed(); } });
      }
    });
    V.$('#commentForm', wrap).addEventListener('submit', e => {
      e.preventDefault();
      const text = input.value.trim();
      if (!text) return;
      const entry = { text, at: Date.now() };
      input.value = '';
      if (replyTo) {
        state.replies[replyTo] = [...(state.replies[replyTo] || []), entry];
        setReply(null);
        changed();
      } else {
        state.comments[item.id] = [entry, ...(state.comments[item.id] || [])];
        changed();
        V.$('.sheet-body', wrap).scrollTop = 0;
      }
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
})();
