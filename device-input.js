(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    root.DeviceInput = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  function detect(navigatorLike = {}, windowLike = {}) {
    const userAgent = typeof navigatorLike.userAgent === 'string' ? navigatorLike.userAgent : '';
    const platform = typeof navigatorLike.platform === 'string' ? navigatorLike.platform : '';
    const touchPoints = Number.isFinite(Number(navigatorLike.maxTouchPoints)) ? Number(navigatorLike.maxTouchPoints) : 0;
    const mobileFlag = Boolean(navigatorLike.userAgentData && navigatorLike.userAgentData.mobile);
    const media = typeof windowLike.matchMedia === 'function' ? windowLike.matchMedia('(pointer: coarse)') : null;
    const fineMedia = typeof windowLike.matchMedia === 'function' ? windowLike.matchMedia('(pointer: fine)') : null;
    const coarsePointer = Boolean(media && media.matches);
    const finePointer = Boolean(fineMedia && fineMedia.matches);
    const width = Number.isFinite(windowLike.innerWidth) ? windowLike.innerWidth : Infinity;
    const mobileUserAgent = /iPad|iPhone|iPod|Android|Windows Phone|webOS|BlackBerry|IEMobile|Opera Mini|Mobile/i.test(userAgent);
    const iPadOS = /iPad/i.test(platform) || (/Macintosh/i.test(userAgent) && touchPoints > 1);
    const touchFallback = touchPoints > 0 && coarsePointer && !finePointer && width <= 1024;
    return mobileFlag || mobileUserAgent || iPadOS || touchFallback ? 'touch' : 'keyboard';
  }

  function apply(documentLike, mode) {
    if (!documentLike || !documentLike.body) return;
    const inputMode = mode === 'touch' ? 'touch' : 'keyboard';
    documentLike.body.dataset.inputMode = inputMode;
    documentLike.body.classList.toggle('touch-mode', inputMode === 'touch');
    documentLike.body.classList.toggle('keyboard-mode', inputMode === 'keyboard');
    const controls = documentLike.querySelector('.touch-controls');
    if (controls) controls.hidden = inputMode !== 'touch';
  }

  function preventTextCallout(element, preventTouchStart = false) {
    if (!element || typeof element.addEventListener !== 'function') return;
    element.draggable = false;
    ['contextmenu', 'selectstart', 'copy', 'cut'].forEach((type) => {
      element.addEventListener(type, (event) => event.preventDefault());
    });
    if (preventTouchStart) {
      element.addEventListener('touchstart', (event) => {
        if (event.cancelable) event.preventDefault();
      }, { passive: false });
    }
  }

  return { detect, apply, preventTextCallout };
});
