let FONTS_WERE_LOADED = false;
let levelSel;
let zygotoApp;

function main() {
  if (levelSel || zygotoApp) return;
  const params = new URLSearchParams(window.location.search);
  if (params.has('levelSel')) {
    levelSel = new LevelSelector(document.body, [
      new LevelCollection('Zygoto Puzzles', std_levels),
    ]);
  } else {
    zygotoApp = new ZygotoApp(document.body);
  }
  trackGameActivity();
  addPointerControls();
}

function trackGameActivity() {
  const updateVisibility = () => {
    document.body.classList.toggle('snakebird-game-active', Boolean(zygotoApp?.board && zygotoApp?.session));
  };
  new MutationObserver(updateVisibility).observe(document.body, { childList: true });
  updateVisibility();
}

function addPointerControls() {
  const stepDistance = 34;
  let gesture = null;
  let suppressClick = false;

  const directionFor = (dx, dy) => Math.abs(dx) > Math.abs(dy)
    ? (dx > 0 ? 'right' : 'left')
    : (dy > 0 ? 'down' : 'up');

  window.addEventListener('pointerdown', event => {
    if (!document.body.classList.contains('snakebird-game-active') || event.button !== 0
        || !event.target.closest('canvas')
        || event.target.closest('button, .lvl-menu-outer-container, .sb-panel-overlay, .zygoto-game-hud, .zygoto-game-actions')) {
      gesture = null;
      return;
    }
    gesture = { id: event.pointerId, x: event.clientX, y: event.clientY, moved: false };
  });

  window.addEventListener('pointermove', event => {
    if (!gesture || event.pointerId !== gesture.id || !zygotoApp?.board) return;
    const dx = event.clientX - gesture.x;
    const dy = event.clientY - gesture.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < stepDistance) return;
    if (event.cancelable) event.preventDefault();
    gesture.moved = true;
    suppressClick = true;
    zygotoApp.board.move(directionFor(dx, dy));
    gesture.x = event.clientX;
    gesture.y = event.clientY;
  }, { passive: false });

  const finish = event => {
    if (!gesture || event.pointerId !== gesture.id) return;
    gesture = null;
    window.setTimeout(() => { suppressClick = false; }, 0);
  };
  window.addEventListener('pointerup', finish);
  window.addEventListener('pointercancel', finish);
  window.addEventListener('click', event => {
    if (!suppressClick || !event.target.closest('canvas')) return;
    event.preventDefault();
    event.stopImmediatePropagation();
  }, true);
}

document.addEventListener('DOMContentLoaded', () => {
  document.fonts.ready.then(() => {
    FONTS_WERE_LOADED = true;
    main();
  });
}, { once: true });
