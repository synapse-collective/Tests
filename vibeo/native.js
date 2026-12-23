// The link to the Android app. In a web browser this file does nothing.
(function () {
  const V = window.V, phone = window.VibeoNative;
  if (!phone) return;
  V.native = phone;
  const root = document.documentElement, $ = id => document.getElementById(id);
  root.dataset.native = '';

  // Called by the app when the system bars change size. Values are in CSS pixels.
  V.setInsets = (top, bottom) => {
    root.style.setProperty('--safe-top', `${top}px`);
    root.style.setProperty('--safe-bottom', `${bottom}px`);
  };

  // White status bar icons over the player, Loops and the dark theme; dark icons otherwise.
  // The navigation buttons always sit on the page colour, so they only follow the theme.
  const night = window.matchMedia('(prefers-color-scheme: dark)');
  let sent = null;
  const syncBars = () => {
    const mode = V.state.settings.mode, dark = mode === 'dark' || (mode === 'system' && night.matches);
    const loops = $('app').dataset.view === 'loops' && $('searchPage').hidden;
    const white = dark || loops || !$('watch').hidden;
    if (`${white} ${dark}` !== sent) { sent = `${white} ${dark}`; phone.bars(white, dark); }
  };
  const watcher = new MutationObserver(syncBars);
  [$('app'), $('watch'), $('searchPage'), root].forEach(el => watcher.observe(el, { attributes: true, attributeFilter: ['hidden', 'data-view', 'data-mode'] }));
  night.addEventListener('change', syncBars);
  syncBars();

  // The phone's back button. Returns false when there is nothing left to go back to.
  V.nativeBack = () => {
    if (V.sheet.el) V.sheet.close();
    else if (V.player.full) V.player.setFull(false);
    else if (V.depth() > 0) history.back();
    else if (!$('watch').hidden || !$('searchPage').hidden) V.go('home');
    else return false;
    return true;
  };

  // Picture in picture: only the video, filling the little window.
  V.pip = on => {
    if (on) {
      V.sheet.close(true);
      if (V.player.mode === 'mini') V.go(`watch-${V.player.video.id}`);
      root.dataset.pip = '';
    } else delete root.dataset.pip;
  };
})();
