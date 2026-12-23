// Channel posts with polls, writing your own post, and editing your profile.
(function () {
  const V = window.V;
  const { state, icon, esc } = V;
  const A = V.actions;

  V.allPosts = () => [...state.myPosts, ...V.posts];
  V.post = id => V.allPosts().find(p => p.id === id);

  const poll = p => {
    const mine = state.votes[p.id], voted = mine !== undefined;
    const total = p.poll.reduce((n, [, votes]) => n + votes, 0) + (voted ? 1 : 0);
    return `<div class="poll">${p.poll.map(([label, votes], i) => {
      const share = Math.round(((votes + (mine === i ? 1 : 0)) / total) * 100);
      return `<button data-act="vote" data-id="${p.id}" data-i="${i}" aria-pressed="${mine === i}">${voted ? `<i style="width:${share}%"></i>` : ''}<span>${esc(label)}</span>${voted ? `<b>${share}%</b>` : ''}</button>`;
    }).join('')}<small>${V.count(total)} votes</small></div>`;
  };
  V.postCard = p => {
    const ch = V.channel(p.ch), rating = state.likes[p.id] || 0;
    return `<section class="post" data-post="${p.id}" aria-label="Post from ${esc(ch.name)}">
      <div class="post-by"><a href="#channel-${ch.id}"><img class="avatar" src="${V.avatar(ch)}" alt=""><span><strong>${esc(ch.name)}</strong><small>${p.at ? V.ago(p.at) : p.age}</small></span></a>
        ${p.ch === 'you' ? `<button class="icon-btn" data-act="post-delete" data-id="${p.id}" aria-label="Delete post">${icon('trash')}</button>` : ''}</div>
      <p>${esc(p.text)}</p>${p.poll ? poll(p) : ''}
      <div class="seg" data-rate>
        <button class="pill" data-act="like" data-id="${p.id}" aria-pressed="${rating === 1}" aria-label="Like">${icon('like')}<span data-count>${V.count(p.likes + (rating === 1 ? 1 : 0))}</span></button>
        <button class="pill" data-act="dislike" data-id="${p.id}" aria-pressed="${rating === -1}" aria-label="Dislike">${icon('dislike')}</button>
      </div></section>`;
  };
  A.vote = el => {
    const id = el.dataset.id, i = Number(el.dataset.i);
    if (state.votes[id] === i) delete state.votes[id]; else state.votes[id] = i;
    V.save();
    document.querySelectorAll(`[data-post="${id}"]`).forEach(card => { card.outerHTML = V.postCard(V.post(id)); });
  };

  A['write-post'] = () => {
    const wrap = V.sheet.open({
      title: 'Write a post',
      body: `<form id="postForm"><textarea id="postText" class="field area" maxlength="400" rows="4" placeholder="Share something with your channel" aria-label="Post text"></textarea>
        <button class="primary-btn">Post</button></form>`,
    });
    const input = V.$('#postText', wrap);
    input.focus();
    V.$('#postForm', wrap).addEventListener('submit', e => {
      e.preventDefault();
      const text = input.value.trim();
      if (!text) { input.focus(); return; }
      state.myPosts.unshift({ id: `post-${Date.now().toString(36)}`, ch: 'you', text, at: Date.now(), likes: 0 });
      V.save();
      V.sheet.close();
      V.openChannel('you', 'posts');
      V.toast('Posted to your channel');
    });
  };
  A['post-delete'] = el => {
    const before = state.myPosts;
    state.myPosts = before.filter(p => p.id !== el.dataset.id);
    V.save(); V.render();
    V.toast('Post deleted', { label: 'Undo', run: () => { state.myPosts = before; V.save(); V.render(); } });
  };

  // ---------- profile ----------
  const COLORS = [['#ffae1f', 'Mango'], ['#ff7f9f', 'Pink'], ['#6fd3b0', 'Mint'], ['#7cc4ff', 'Sky'], ['#b9a2ff', 'Lilac'], ['#d9e26a', 'Lime']];
  V.applyProfile = () => {
    const { name, color, about } = state.profile;
    Object.assign(V.you, { name, color, about, handle: name.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '') || 'you' });
  };
  V.applyProfile();
  A['edit-profile'] = () => {
    const p = state.profile;
    const wrap = V.sheet.open({
      title: 'Edit profile',
      body: `<form id="profileForm"><label class="label" for="profileName" style="margin-top:0">Name</label>
        <input id="profileName" class="field" maxlength="30" value="${esc(p.name)}" autocomplete="off">
        <label class="label" for="profileAbout">About</label>
        <textarea id="profileAbout" class="field area" maxlength="160" rows="2">${esc(p.about)}</textarea>
        <span class="label">Color</span>
        <div class="swatches">${COLORS.map(([hex, name]) => `<label title="${name}"><input type="radio" name="color" value="${hex}" aria-label="${name}" ${hex === p.color ? 'checked' : ''}><span style="background:${hex}"></span></label>`).join('')}</div>
        <button class="primary-btn">Save</button></form>`,
    });
    V.$('#profileForm', wrap).addEventListener('submit', e => {
      e.preventDefault();
      state.profile = { name: V.$('#profileName', wrap).value.trim() || 'You', about: V.$('#profileAbout', wrap).value.trim(), color: V.$('input[name="color"]:checked', wrap).value };
      V.applyProfile();
      V.save();
      V.sheet.close();
      V.render();
      V.toast('Profile saved');
    });
  };
})();
