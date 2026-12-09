const ZYGOTO_HINT_LIMIT = 6;
const ZYGOTO_HINT_STORE = 'hintQuota';

class ZygotoApp {
  constructor(parent) {
    this.parent = parent;
    this.root = document.createElement('div');
    this.root.className = 'zygoto-app';
    this.parent.appendChild(this.root);
    this.board = null;
    this.homeBoard = null;
    this.hintButton = null;
    this.hintBanner = null;
    this.hintPending = false;
    this.hintArrow = null;
    this.hintTimer = null;
    this.hintTicker = null;
    this.hintsUsed = 0;
    this.hintCountEl = null;
    this.lastHintKey = null;
    this.creator = null;
    this.creatorReturn = null;
    this.session = null;
    this.panel = null;
    this.online = false;
    this.initData = null;
    this.saveTimer = null;
    this.timer = null;
    this.toastTimer = null;
    this.initRequest = 0;
    this.tutorialLevels = null;
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.pauseTimer();
      else this.resumeTimer();
    });
    window.addEventListener('blur', () => this.pauseTimer());
    window.addEventListener('focus', () => this.resumeTimer());
    window.addEventListener('resize', () => requestAnimationFrame(() => this.alignHomeAcid()));
    document.addEventListener('keydown', event => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) return;
      if (!this.board || this.panel || this.session?.completing) return;
      if (event.key === 'Escape') {
        this.clearHint();
        return;
      }
      if (event.key === 'h' || event.key === 'H' || event.key === '?') {
        event.preventDefault();
        this.requestHint();
      }
    });
    this.renderHome();
    this.refreshInit().then(() => this.recordVisit());
  }

  el(tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
  }

  icon(name) {
    return createLucideIcon(name);
  }

  button(label, icon, className, action) {
    const button = this.el('button', className || 'lvl-menu-button');
    button.type = 'button';
    if (icon) button.appendChild(this.icon(icon));
    if (label) button.appendChild(this.el('span', '', label));
    if (action) button.addEventListener('click', action);
    return button;
  }

  async api(path, options = {}) {
    const response = await fetch(`/api/zygoto${path}`, {
      ...options,
      headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    });
    const data = await response.json().catch(() => null);
    if (!response.ok || !data) {
      const error = new Error(data?.message || 'Zygoto could not connect.');
      error.code = data?.code;
      error.data = data;
      throw error;
    }
    return data;
  }

  async refreshInit(date = null) {
    const request = ++this.initRequest;
    let data;
    try {
      data = await this.api(`/init${date ? `?date=${encodeURIComponent(date)}` : ''}`);
      this.online = true;
    } catch {
      data = ZygotoDaily.init(date);
      this.online = false;
    }
    if (request === this.initRequest && (!date || date === this.session?.puzzle?.date)) {
      this.initData = data;
      if (!this.session && this.root.classList.contains('zygoto-home')) {
        this.updateHomeSummary(data);
        this.startHomeBackdrop();
      }
    }
    return data;
  }

  async recordVisit() {
    if (!this.initData || this.initData.status !== 'ready' || this.initData.mode !== 'daily') return;
    const date = this.initData.date || ZygotoDaily.todayKey();
    if (this.online && this.initData?.signedIn) {
      try {
        const result = await this.api('/visit', {
          method: 'POST', body: JSON.stringify({ date }),
        });
        this.initData.streak = result.streak;
        this.initData.bestStreak = result.bestStreak;
      } catch {
        return;
      }
    } else if (!this.online) {
      const result = ZygotoDaily.visit(date);
      if (this.initData) Object.assign(this.initData, result);
    }
    if (this.root.classList.contains('zygoto-home')) this.renderHome();
  }

  clearTimers() {
    window.clearTimeout(this.saveTimer);
    window.clearInterval(this.timer);
    this.saveTimer = null;
    this.timer = null;
  }

  closeBoard() {
    this.pauseTimer();
    this.clearTimers();
    if (this.board) this.board.shutDown();
    this.board = null;
    this.session = null;
    this.parent.querySelectorAll('.zygoto-game-hud, .zygoto-game-actions, .zygoto-hint-banner').forEach(element => element.remove());
    this.removeHintArrow();
    window.clearTimeout(this.hintTimer);
    window.clearInterval(this.hintTicker);
    this.hintTicker = null;
    this.hintButton = null;
    this.hintCountEl = null;
    this.hintBanner = null;
    this.hintPending = false;
    this.lastHintKey = null;
  }

  closeHomeBackdrop() {
    if (this.homeBoard) this.homeBoard.shutDown();
    this.homeBoard = null;
    this.root.querySelector('.zygoto-home-backdrop')?.remove();
  }

  closeCreator() {
    this.creator?.shutDown();
    this.creator = null;
  }

  showCreator(snapshot = this.creatorReturn) {
    this.closePanel();
    this.closeBoard();
    this.closeHomeBackdrop();
    this.closeCreator();
    this.root.className = 'zygoto-app';
    this.creator = new ZygotoCreator(this.root, {
      onBack: () => this.renderHome(),
      onPlaytest: puzzle => this.startCustom(puzzle),
      toast: message => this.toast(message),
    }, snapshot);
  }

  startCustom(puzzle, snapshot = this.creator?.capture() || this.creatorReturn) {
    this.creatorReturn = snapshot || null;
    this.startBoard({
      puzzle: { ...puzzle, title: puzzle.name, dayNumber: null, par: null },
      progress: ZygotoDaily.emptyProgress(), mode: 'custom',
      streak: 0, bestStreak: 0, startedAt: new Date().toISOString(), saveable: false,
      elapsedMs: 0,
    });
  }

  startHomeBackdrop() {
    if (!this.initData?.puzzle || this.homeBoard) return;
    const backdrop = this.el('div', 'zygoto-home-backdrop');
    backdrop.setAttribute('aria-hidden', 'true');
    this.root.prepend(backdrop);
    this.homeBoard = fromLevelDescription(backdrop, this.initData.puzzle,
      STORAGE.get('noCyclicAni'), STORAGE.get('noAni'), 0);
    this.homeBoard._noOps = true;
    window.removeEventListener('wheel', this.homeBoard.mouseWheel);
    this.homeBoard._canvasArr[2].style.display = 'none';
  }

  alignHomeAcid() {
    const backdrop = this.root.querySelector('.zygoto-home-backdrop');
    const play = this.root.querySelector('#zygoto-play');
    const practice = this.root.querySelector('.zygoto-practice-button');
    const options = this.root.querySelector('.zygoto-options-button');
    if (!backdrop || !play || !practice || !options || !this.homeBoard?._drawer) return;
    play.style.setProperty('--play-lift', '0px');
    const cornerTop = Math.min(practice.getBoundingClientRect().top, options.getBoundingClientRect().top);
    const lift = Math.max(0, play.getBoundingClientRect().bottom + 10 - (cornerTop - 6));
    play.style.setProperty('--play-lift', `${Math.min(lift, 84)}px`);
    const [, height, , ay, bSize] = this.homeBoard._drawer.getDimVars();
    const riverRatio = this.homeBoard._drawer._riverRatio || 1;
    const localRiverY = ay + (Math.round(height / bSize * riverRatio) + 0.5) * bSize;
    const targetY = play.getBoundingClientRect().bottom + 10;
    const backdropTop = targetY - localRiverY;
    backdrop.style.transform = 'none';
    backdrop.style.top = `${backdropTop}px`;
    backdrop.style.bottom = '0';
    backdrop.style.height = 'auto';
    backdrop.style.setProperty('--home-acid-top', `${localRiverY}px`);
  }

  renderHome() {
    if (typeof resetOvumWake === 'function') resetOvumWake();
    this.closePanel();
    this.closeBoard();
    this.closeHomeBackdrop();
    this.closeCreator();
    this.root.className = 'lvl-sel-outer-container zygoto-home';
    const inner = this.el('div', 'lvl-sel-inner-container zygoto-home-inner');
    const top = this.el('div', 'zygoto-home-top');
    const streak = this.el('div', 'zygoto-streak-badge');
    const streakLabel = this.el('span', 'zygoto-streak-label', '0 day streak');
    streakLabel.prepend(this.icon('fire'));
    const streakCells = this.el('div', 'zygoto-streak-cells');
    streak.append(streakLabel, streakCells);
    streakCells.setAttribute('aria-label', 'Seven-day streak');
    for (let day = 0; day < 7; day += 1) {
      const cell = this.el('i');
      cell.title = `Day ${day + 1}`;
      streakCells.appendChild(cell);
    }
    top.appendChild(streak);

    const center = this.el('div', 'zygoto-home-center');
    center.appendChild(createZygotoLogo('zygoto-logo'));
    center.appendChild(this.el('p', 'sb-home-copy', 'Eat every protein, then guide each sperm into the egg.'));
    const daily = this.el('div', 'zygoto-daily-meta');
    daily.appendChild(this.icon('calendarDays'));
    daily.appendChild(this.el('span', '', 'Zygoto Day #1'));
    center.appendChild(daily);
    const best = this.el('p', 'zygoto-home-best');
    center.appendChild(best);

    const bottom = this.el('div', 'zygoto-home-bottom');
    const practice = this.button('', 'bookOpen', 'lvl-menu-button zygoto-corner-action zygoto-practice-button', () => this.showInstructions());
    practice.title = 'Instructions and learning';
    practice.setAttribute('aria-label', 'Practice and instructions');
    const options = this.button('', 'gear', 'lvl-menu-button zygoto-corner-action zygoto-options-button', () => this.showOptions());
    options.title = 'Archive, puzzle creator, and settings';
    options.setAttribute('aria-label', 'Options');
    const play = this.button('Play daily #1', 'play', 'sb-home-button zygoto-play-button', () => {
      if (this.initData?.progress?.completed) this.showDailyResult(this.initData);
      else this.playDaily();
    });
    play.id = 'zygoto-play';
    bottom.append(practice, play, options);
    inner.append(top, center, bottom);
    this.root.replaceChildren(inner);
    this.startHomeBackdrop();
    if (this.initData) this.updateHomeSummary(this.initData);
    this.alignHomeAcid();
    requestAnimationFrame(() => this.alignHomeAcid());
  }

  formatPuzzleDate(date) {
    return new Intl.DateTimeFormat(undefined, {
      month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC',
    }).format(new Date(`${date}T00:00:00Z`));
  }

  updateHomeSummary(data) {
    const streak = this.root.querySelector('.zygoto-streak-label');
    const streakCells = this.root.querySelectorAll('.zygoto-streak-cells i');
    const daily = this.root.querySelector('.zygoto-daily-meta span');
    const best = this.root.querySelector('.zygoto-home-best');
    const play = this.root.querySelector('#zygoto-play');
    const available = data.status === 'ready' && data.puzzle !== null;
    const streakCount = data.streak || 0;
    const completed = data.progress?.completed === true;
    if (streak) streak.lastChild.textContent = `${streakCount} day${streakCount === 1 ? '' : 's'} streak`;
    streakCells.forEach((cell, index) => cell.classList.toggle('present', index < Math.min(7, streakCount)));
    if (daily) daily.textContent = available
      ? `Zygoto Day #${data.dayNumber} · ${this.formatPuzzleDate(data.date)}`
      : 'Today’s puzzle is unavailable';
    if (best) {
      const progress = data.progress;
      best.textContent = progress?.completed ? `Best: ${progress.best} moves · ${progress.grade}` : '';
    }
    if (play) {
      play.disabled = !available;
      play.setAttribute('aria-disabled', String(!available));
      play.title = completed ? 'Show today’s result' : available ? 'Play today’s daily puzzle' : 'Today’s puzzle opens at midnight UTC.';
      const label = play.querySelector('span');
      if (label) label.textContent = completed ? 'Show result' : `Play daily #${data.dayNumber || 1}`;
      const mode = completed ? 'result' : 'play';
      if (play.dataset.mode !== mode) {
        play.dataset.mode = mode;
        play.querySelector('.lucide-icon')?.replaceWith(this.icon(completed ? 'trophy' : 'play'));
      }
    }
  }

  showDailyResult(data = this.initData) {
    const progress = data?.progress;
    if (!data?.puzzle || !progress?.completed) {
      this.playDaily();
      return;
    }
    this.lastPuzzle = data.puzzle;
    this.showResult({
      type: 'complete', verified: false, scored: data.mode === 'daily',
      moves: progress.best ?? progress.moves?.length ?? 0,
      par: data.puzzle.par, best: progress.best,
      elapsedMs: progress.elapsedMs ?? 0, grade: progress.grade ?? 'Finisher',
      streak: data.streak || 0, bestStreak: data.bestStreak || 0,
      progress, community: data.community, canShare: data.canShare,
    });
  }

  openPanel(title) {
    this.closePanel();
    const previousFocus = document.activeElement;
    const overlay = this.el('div', 'sb-panel-overlay zygoto-panel-overlay');
    overlay.setAttribute('role', 'presentation');
    const panel = this.el('section', 'sb-panel');
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-modal', 'true');
    panel.setAttribute('aria-labelledby', 'zygoto-panel-title');
    const header = this.el('div', 'sb-panel-header');
    const heading = this.el('h2', 'sb-panel-title', title);
    heading.id = 'zygoto-panel-title';
    const close = this.button('', 'xmark', 'sb-panel-close', () => this.closePanel());
    close.setAttribute('aria-label', 'Close panel');
    header.append(heading, close);
    const content = this.el('div', 'sb-panel-content');
    panel.append(header, content);
    overlay.appendChild(panel);
    overlay.addEventListener('click', event => {
      if (event.target === overlay) this.closePanel();
    });
    const keyHandler = event => {
      if (event.key === 'Escape') {
        event.preventDefault();
        this.closePanel();
      } else if (event.key === 'Tab') {
        const focusable = [...panel.querySelectorAll('button, [href], input, [tabindex="0"]')]
          .filter(element => !element.disabled);
        if (!focusable.length) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    overlay._keyHandler = keyHandler;
    overlay._previousFocus = previousFocus;
    document.addEventListener('keydown', keyHandler);
    this.parent.appendChild(overlay);
    this.panel = overlay;
    this.pauseTimer();
    return content;
  }

  closePanel() {
    if (!this.panel) return;
    const panel = this.panel;
    this.panel = null;
    document.removeEventListener('keydown', panel._keyHandler);
    if (typeof panel._onClose === 'function') panel._onClose();
    panel.remove();
    if (panel._previousFocus?.isConnected) panel._previousFocus.focus();
    this.resumeTimer();
  }

  toast(message) {
    let toast = this.root.querySelector('.sb-toast');
    if (!toast) {
      toast = this.el('div', 'sb-toast');
      toast.setAttribute('role', 'status');
      this.root.appendChild(toast);
    }
    toast.textContent = message;
    toast.classList.add('visible');
    window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => toast.classList.remove('visible'), 3200);
  }

  showInstructions() {
    const content = this.openPanel('Quick instructions');
    content.appendChild(this.el('p', 'sb-panel-lead', 'The whole game in four lines.'));
    const rows = [
      ['arrowRight', 'Move', 'Use arrow keys or WASD, or hold and drag in any of the four directions. Tap a sperm to select it.'],
      ['squareCheck', 'Grow', 'Eat every protein. When the egg wakes, guide every sperm inside.'],
      ['undo', 'Fix a mistake', 'Ctrl/Shift + Z to undo, Y to redo, R to restart. If you are stuck, watch the Undo button.'],
      ['ban', 'Stay safe', 'Yellow acid is lethal. Portals, blocks, and gravity arrows can help.'],
    ];
    for (const [icon, title, text] of rows) {
      const row = this.el('div', 'zygoto-instruction-row');
      row.appendChild(this.icon(icon));
      const copy = this.el('div');
      copy.appendChild(this.el('strong', '', title));
      copy.appendChild(this.el('p', '', text));
      row.appendChild(copy);
      content.appendChild(row);
    }
    const actions = this.el('div', 'zygoto-instruction-actions');
    actions.appendChild(this.button('Learn practically', 'bookOpen', 'lvl-menu-button sb-panel-primary', () => this.showLearn()));
    actions.appendChild(this.button('Got it', 'squareCheck', 'lvl-menu-button sb-panel-white', () => this.closePanel()));
    content.appendChild(actions);
  }

  async loadTutorial() {
    if (this.tutorialLevels) return this.tutorialLevels;
    try {
      const data = await this.api('/tutorial');
      this.tutorialLevels = data.levels;
    } catch {
      this.tutorialLevels = ZygotoDaily.tutorial();
    }
    return this.tutorialLevels;
  }

  async showLearn() {
    const content = this.openPanel('Learn Zygoto');
    content.appendChild(this.el('p', 'sb-panel-lead', 'Three short lessons teach the basics, one mechanic at a time.'));
    const list = this.el('div', 'zygoto-lesson-list');
    const loading = this.el('p', '', 'Loading lessons…');
    list.appendChild(loading);
    content.appendChild(list);
    const levels = await this.loadTutorial();
    if (!list.isConnected) return;
    const state = ZygotoDaily.read();
    const lessons = [
      ['Move & grow', 'Eat the protein, then reach the egg.'],
      ['Follow gravity', 'Arrows change your path. Plan the landing.'],
      ['Team up', 'Select and guide both sperm to the egg.'],
    ];
    list.replaceChildren();
    levels.forEach((level, index) => {
      const row = this.el('div', 'zygoto-lesson-row');
      const number = this.el('span', 'zygoto-lesson-number', String(index + 1));
      if (state.tutorial.includes(index)) number.appendChild(this.icon('squareCheck'));
      const copy = this.el('div');
      copy.appendChild(this.el('strong', '', lessons[index][0]));
      copy.appendChild(this.el('p', '', lessons[index][1]));
      row.append(number, copy);
      list.appendChild(row);
    });
    const firstIncomplete = levels.findIndex((level, index) => !state.tutorial.includes(index));
    const startIndex = firstIncomplete === -1 ? 0 : firstIncomplete;
    content.appendChild(this.button(firstIncomplete === -1 ? 'Practice lessons' : 'Start learning', 'bookOpen',
      'lvl-menu-button sb-panel-primary', () => this.startTutorial(startIndex)));
  }

  async startTutorial(index) {
    this.closePanel();
    const levels = await this.loadTutorial();
    const level = levels[index];
    if (!level) return;
    this.startBoard({
      puzzle: { ...level, title: `Lesson ${index + 1}`, dayNumber: index + 1, par: null },
      progress: ZygotoDaily.emptyProgress(), mode: 'tutorial', tutorialIndex: index,
      streak: 0, bestStreak: 0, startedAt: new Date().toISOString(), saveable: false,
    });
  }

  showLessonComplete(index) {
    if (this.board) this.board._noOps = true;
    const content = this.openPanel(`Lesson ${index + 1} complete`);
    const emblem = this.el('div', 'zygoto-result-emblem');
    emblem.appendChild(this.icon('squareCheck'));
    content.appendChild(emblem);
    content.appendChild(this.el('p', 'sb-panel-lead', index === 2
      ? 'You know the basics. Today’s egg is waiting.'
      : 'Nicely done. One more mechanic to learn.'));
    if (index < 2) {
      content.appendChild(this.button('Next lesson', 'arrowRight', 'lvl-menu-button sb-panel-primary',
        () => this.startTutorial(index + 1)));
    } else {
      content.appendChild(this.button('Play today’s Zygoto', 'play', 'lvl-menu-button sb-panel-primary',
        () => this.playDaily()));
    }
    content.appendChild(this.button('Back home', 'house', 'lvl-menu-button', () => {
      this.closePanel();
      this.renderHome();
    }));
  }

  showOptions() {
    const content = this.openPanel('Options');
    content.appendChild(this.el('p', 'sb-panel-lead', 'Replay a favorite, build a puzzle, or tune your game.'));
    const option = (icon, title, description, action, className = '') => {
      const button = this.el('button', `lvl-menu-button zygoto-option-button${className ? ` ${className}` : ''}`);
      button.type = 'button';
      button.appendChild(this.icon(icon));
      const copy = this.el('span', 'zygoto-option-copy');
      copy.appendChild(this.el('strong', '', title));
      copy.appendChild(this.el('small', '', description));
      button.appendChild(copy);
      button.appendChild(this.icon('arrowRight'));
      button.addEventListener('click', action);
      content.appendChild(button);
    };
    option('archive', 'Daily archive', 'Replay previous daily puzzles.', () => this.showArchive(), 'zygoto-archive-option');
    option('blocks', 'Puzzle creator', 'Build, save, and play your own Zygoto.', () => this.showCreator());
    option('gear', 'Settings', 'Sound and game preferences.', () => this.showSettings());
  }

  showSettings() {
    const content = this.openPanel('Settings');
    const muted = STORAGE.get('muted') === true;
    const row = this.el('div', 'zygoto-setting-row');
    const copy = this.el('div');
    copy.appendChild(this.el('strong', '', 'Sound effects'));
    copy.appendChild(this.el('p', '', muted ? 'Muted' : 'On'));
    const toggle = this.button(muted ? 'Unmute' : 'Mute', muted ? 'volumeXmark' : 'volumeHigh',
      'lvl-menu-button zygoto-sound-toggle', () => {
        const next = STORAGE.get('muted') !== true;
        STORAGE.set('muted', next);
        toggle.replaceChildren(this.icon(next ? 'volumeXmark' : 'volumeHigh'), this.el('span', '', next ? 'Unmute' : 'Mute'));
        toggle.setAttribute('aria-pressed', String(next));
        copy.querySelector('p').textContent = next ? 'Muted' : 'On';
        this.toast(next ? 'Sound muted.' : 'Sound unmuted.');
      });
    toggle.setAttribute('aria-pressed', String(muted));
    row.append(copy, toggle);
    content.appendChild(row);
    content.appendChild(this.el('p', 'sb-settings-note', 'Sound effects are coming soon. Your preference will be remembered.'));
  }

  async showArchive() {
    const content = this.openPanel('Daily archive');
    content.appendChild(this.el('p', 'sb-panel-lead', 'Replay any previous daily. Archive runs never change your streak.'));
    const list = this.el('div', 'zygoto-archive-list');
    list.appendChild(this.el('p', '', 'Loading archive…'));
    content.appendChild(list);
    let data;
    try {
      data = this.online ? await this.api('/archive') : ZygotoDaily.archive();
    } catch {
      data = ZygotoDaily.archive();
    }
    if (!list.isConnected) return;
    list.replaceChildren();
    if (!data.entries.length) {
      list.appendChild(this.el('p', 'zygoto-empty-state', 'No earlier puzzles yet. The archive begins tomorrow.'));
      return;
    }
    for (const entry of data.entries) {
      const row = this.button('', null, 'zygoto-archive-row', () => this.playDate(entry.date));
      const number = this.el('span', 'zygoto-archive-number', `#${entry.dayNumber}`);
      const copy = this.el('span', 'zygoto-archive-copy');
      copy.appendChild(this.el('strong', '', entry.title));
      const meta = this.el('span', 'zygoto-archive-meta');
      meta.appendChild(this.el('span', '', this.formatPuzzleDate(entry.date)));
      const difficulty = ZygotoDaily.difficultyForDate(entry.date) || {
        score: null, label: entry.difficulty, tone: entry.difficulty,
      };
      const difficultyBadge = this.el('span', `zygoto-difficulty zygoto-difficulty-${difficulty.tone}`,
        difficulty.score === null ? difficulty.label : `${difficulty.score}/100 · ${difficulty.label}`);
      difficultyBadge.title = `Solver difficulty ${difficulty.score ?? '—'}/100`;
      meta.appendChild(difficultyBadge);
      copy.appendChild(meta);
      const status = this.el('span', 'zygoto-archive-status', entry.completed ? `${entry.best} moves` : 'Play');
      row.append(number, copy, status, this.icon('arrowRight'));
      list.appendChild(row);
    }
  }

  async playDaily() {
    const data = await this.refreshInit();
    if (data.status !== 'ready' || !data.puzzle) {
      this.toast('Today’s puzzle is not available yet.');
      return;
    }
    await this.startPuzzle(data);
  }

  async playDate(date) {
    this.closePanel();
    const data = await this.refreshInit(date);
    if (data.status !== 'ready' || !data.puzzle) {
      this.toast('That archive puzzle is unavailable.');
      return;
    }
    await this.startPuzzle(data);
  }

  async startPuzzle(data) {
    this.closePanel();
    let progress = data.progress || ZygotoDaily.emptyProgress();
    let startedAt = progress.startedAt || new Date().toISOString();
    let elapsedMs = progress.elapsedMs || 0;
    let revision = progress.revision;
    let streak = data.streak || 0;
    let bestStreak = data.bestStreak || 0;
    if (this.online && data.signedIn) {
      try {
        const result = await this.api('/start', { method: 'POST', body: JSON.stringify({ date: data.date, elapsedMs }) });
        startedAt = result.startedAt;
        elapsedMs = result.elapsedMs ?? elapsedMs;
        revision = result.revision;
        streak = result.streak;
        bestStreak = result.bestStreak;
      } catch {
        this.toast('Playing offline; this run cannot be ranked.');
      }
    } else if (!this.online) {
      const result = ZygotoDaily.start(data.date, elapsedMs);
      startedAt = result.startedAt;
      elapsedMs = result.elapsedMs || 0;
      revision = result.revision;
      streak = result.streak;
      bestStreak = result.bestStreak;
      progress = result;
    }
    this.startBoard({
      puzzle: data.puzzle, progress: { ...progress, startedAt }, mode: data.mode, date: data.date,
      streak, bestStreak, startedAt, elapsedMs, revision, saveable: this.online && data.signedIn,
      canShare: data.canShare, community: data.community,
    });
  }

  startBoard(session) {
    this.closeBoard();
    this.closeCreator();
    this.hintsUsed = 0;
    this.lastHintKey = null;
    this.session = {
      ...session, moves: [...(session.progress.moves || [])], completing: false,
      elapsedMs: session.elapsedMs || 0, timerStartedAt: null,
    };
    this.root.replaceChildren();
    this.root.className = 'zygoto-app zygoto-game-shell';
    const toolbar = this.el('div', 'zygoto-game-hud');
    const custom = this.session.mode === 'custom';
    const home = this.button('', custom ? 'arrowLeft' : 'house', 'zygoto-game-home', () => this.leaveGame());
    home.title = custom ? 'Back to editor' : 'Save and return home';
    home.setAttribute('aria-label', custom ? 'Back to editor' : 'Save and return home');
    const badge = this.el('div', 'zygoto-game-badge');
    badge.appendChild(this.icon(this.session.mode === 'tutorial' ? 'bookOpen'
      : this.session.mode === 'custom' ? 'blocks' : 'calendarDays'));
    const badgeCopy = this.el('div', 'zygoto-game-badge-copy');
    badgeCopy.appendChild(this.el('strong', '', this.session.mode === 'tutorial'
      ? this.session.puzzle.title : this.session.mode === 'custom'
        ? this.session.puzzle.title : `Zygoto Day #${this.session.puzzle.dayNumber}`));
    badgeCopy.appendChild(this.el('small', 'zygoto-game-subtitle zygoto-save-status',
      this.session.mode === 'tutorial' ? 'Eat all proteins, then enter the egg.'
        : this.session.mode === 'custom' ? 'Custom puzzle · Ready' : 'Ready'));
    badge.appendChild(badgeCopy);
    const hint = this.button('', 'lightbulb', 'zygoto-game-hint', () => this.requestHint());
    const hintCount = this.el('span', 'zygoto-game-hint-count');
    hintCount.setAttribute('aria-hidden', 'true');
    hint.appendChild(hintCount);
    this.hintButton = hint;
    this.hintCountEl = hintCount;
    toolbar.append(home, badge, hint);
    this.parent.appendChild(toolbar);
    this.updateHintButton();

    const hintBanner = this.el('div', 'zygoto-hint-banner');
    hintBanner.setAttribute('role', 'status');
    hintBanner.setAttribute('aria-live', 'polite');
    this.hintBanner = hintBanner;

    const actions = this.el('div', 'zygoto-game-actions');
    actions.setAttribute('role', 'group');
    actions.setAttribute('aria-label', 'Move history');
    const undo = this.button('Undo', 'undo', 'zygoto-game-action zygoto-game-undo', () => this.board?.undo());
    undo.title = 'Undo the last move';
    undo.setAttribute('aria-label', 'Undo the last move');
    const redo = this.button('Redo', 'redo', 'zygoto-game-action zygoto-game-redo', () => this.board?.redo());
    redo.title = 'Redo the last undone move';
    redo.setAttribute('aria-label', 'Redo the last undone move');
    // The banner sits between Undo and Redo so it never covers the board.
    actions.append(undo, hintBanner, redo);
    this.parent.appendChild(actions);

    if (typeof resetOvumWake === 'function') resetOvumWake();
    const boardOffset = Math.ceil(toolbar.getBoundingClientRect().bottom + 8);
    this.board = fromLevelDescription(this.parent, this.session.puzzle,
      STORAGE.get('noCyclicAni'), STORAGE.get('noAni'), boardOffset);
    if (!this.board) {
      this.toast('Could not open this puzzle.');
      this.renderHome();
      return;
    }
    this.board.addEventListener('move recorded', trace => {
      this.clearHint();
      this.onMove(trace);
      this.updateHistoryControls();
    });
    this.board.addEventListener('move blocked', () => {
      if (this.board?.isTrapped()) this.pulseUndo();
    });
    this.board.addEventListener('game won', () => this.onWon());
    this.board.addEventListener('open menu', () => this.showPause());
    const savedMoves = this.session.progress.moves || [];
    if (savedMoves.length && !this.session.progress.completed) this.board.restoreMoveTrace(savedMoves);
    this.updateHistoryControls();
    this.startTimer();
    this.toast(this.session.mode === 'tutorial' ? 'Tap a sperm to select it.'
      : this.session.mode === 'custom' ? 'Playtest started. Guide every sperm into the egg.'
        : savedMoves.length ? 'Your saved route is restored.' : 'Guide every sperm into the egg.');
  }

  /**
   * Daily runs get a fixed number of hints per day; archive, tutorial and
   * custom runs are unlimited and therefore report null (no count shown).
   * @return {?object} the day's budget, or null when hints are unlimited
   */
  hintBudget() {
    if (this.session?.mode !== 'daily') return null;
    const date = this.session.date || ZygotoDaily.todayKey();
    const stored = STORAGE.get(ZYGOTO_HINT_STORE);
    const used = stored && stored.date === date ? Math.max(0, Number(stored.used) || 0) : 0;
    return { date, used, left: Math.max(0, ZYGOTO_HINT_LIMIT - used) };
  }

  spendHint() {
    const budget = this.hintBudget();
    if (!budget) return;
    STORAGE.set(ZYGOTO_HINT_STORE, { date: budget.date, used: budget.used + 1 });
    this.updateHintButton();
  }

  updateHintButton() {
    const hint = this.hintButton;
    if (!hint) return;
    const budget = this.hintBudget();
    const left = budget ? budget.left : null;
    const empty = left === 0;
    hint.classList.toggle('is-empty', empty);
    if (!this.hintPending) hint.disabled = empty;
    hint.dataset.hintsLeft = left === null ? '' : String(left);
    if (this.hintCountEl) {
      this.hintCountEl.hidden = left === null;
      this.hintCountEl.textContent = left === null ? '' : String(left);
    }
    const description = budget
      ? (empty ? 'No hints left today' : `Show a hint · ${left} of ${ZYGOTO_HINT_LIMIT} left today`)
      : 'Show the next optimal move';
    hint.title = description;
    hint.setAttribute('aria-label', description);
  }

  setHintPending(pending) {
    this.hintPending = pending;
    window.clearInterval(this.hintTicker);
    this.hintTicker = null;
    const hint = this.hintButton;
    if (!hint?.isConnected) return;
    hint.classList.toggle('is-solving', pending);
    hint.setAttribute('aria-busy', String(pending));
    if (!pending) {
      this.updateHintButton();
      return;
    }
    hint.disabled = true;
    const startedAt = Date.now();
    this.showHintProgress(0);
    this.hintTicker = window.setInterval(() => {
      if (!this.hintPending) {
        window.clearInterval(this.hintTicker);
        this.hintTicker = null;
        return;
      }
      this.showHintProgress(Math.floor((Date.now() - startedAt) / 1000));
    }, 1000);
  }

  showHintProgress(seconds) {
    if (!this.hintBanner?.isConnected) return;
    const copy = this.el('div', 'zygoto-hint-copy');
    copy.appendChild(this.el('strong', '', 'Searching for the best move'));
    copy.appendChild(this.el('small', '', seconds > 0 ? `Still searching · ${seconds}s` : 'Reading the solver…'));
    this.hintBanner.replaceChildren(this.icon('lightbulb'), copy);
    this.hintBanner.classList.add('visible');
    this.hintBanner.classList.remove('zygoto-hint-actionable');
    window.clearTimeout(this.hintTimer);
    this.hintTimer = window.setTimeout(() => this.clearHint(), 24000);
  }

  removeHintArrow() {
    this.hintArrow?.remove();
    this.hintArrow = null;
  }

  clearHint() {
    this.hintBanner?.classList.remove('visible', 'zygoto-hint-actionable');
    window.clearTimeout(this.hintTimer);
    this.removeHintArrow();
  }

  /**
   * A pulsing ring and chevron over the hinted snake's head. The board draws in
   * CSS pixels on a full-viewport canvas, so the drawer's own cell mapping puts
   * the marker exactly on the head cell.
   */
  drawHintArrow(board, move) {
    this.removeHintArrow();
    if (!board?._drawer || !board._state || !move) return;
    if ((board._drawer._zoomLevel || 1) > 1.01) return;
    const snakeIndex = board._state.snakeToCharacter.indexOf(move.snake);
    const snake = snakeIndex >= 0 ? board._state.snakes[snakeIndex] : null;
    const head = snake && typeof snake.getFront === 'function' ? snake.getFront() : null;
    if (!head) return;
    const dims = board._drawer.getDimVars();
    const cellSize = dims[4];
    const centre = dims[5](head[0], head[1]);
    const canvas = board._canvasArr?.[1];
    if (!canvas || !centre) return;
    const rect = canvas.getBoundingClientRect();
    const angle = { right: 0, down: 90, left: 180, up: 270 }[move.direction] ?? 0;
    const size = Math.max(26, Math.round(cellSize * 0.82));
    const arrow = this.el('div', 'zygoto-hint-arrow');
    arrow.setAttribute('aria-hidden', 'true');
    arrow.dataset.direction = move.direction;
    arrow.style.left = `${rect.left + centre[0]}px`;
    arrow.style.top = `${rect.top + centre[1]}px`;
    arrow.style.width = `${size}px`;
    arrow.style.height = `${size}px`;
    arrow.style.setProperty('--zygoto-hint-angle', `${angle}deg`);
    document.body.appendChild(arrow);
    this.hintArrow = arrow;
  }

  showHint(result) {
    if (!this.hintBanner?.isConnected || !result?.move) return;
    const directionIcons = { left: 'arrowLeft', right: 'arrowRight', up: 'arrowUp', down: 'arrowDown' };
    const snake = ZygotoSolver.snakeName(result.move.snake);
    const copy = this.el('div', 'zygoto-hint-copy');
    copy.appendChild(this.el('strong', '', `Move the ${snake} sperm ${result.move.direction}.`));
    copy.appendChild(this.el('small', '',
      result.source === 'cached' ? 'Recorded route' : 'From the solver'));
    this.hintBanner.replaceChildren(
      this.icon(directionIcons[result.move.direction] || 'lightbulb'),
      copy
    );
    this.hintBanner.classList.add('visible');
    this.hintBanner.classList.remove('zygoto-hint-actionable');
    window.clearTimeout(this.hintTimer);
    this.hintTimer = window.setTimeout(() => this.clearHint(), 14000);
  }

  showHintNotice(title, detail, actionLabel, action) {
    if (!this.hintBanner?.isConnected) return;
    const copy = this.el('div', 'zygoto-hint-copy');
    copy.appendChild(this.el('strong', '', title));
    if (detail) copy.appendChild(this.el('small', '', detail));
    const children = [this.icon('lightbulb'), copy];
    if (actionLabel && action) {
      children.push(this.button(actionLabel, 'undo', 'zygoto-hint-action', action));
    }
    this.hintBanner.replaceChildren(...children);
    this.hintBanner.classList.add('visible');
    this.hintBanner.classList.toggle('zygoto-hint-actionable', Boolean(action));
    window.clearTimeout(this.hintTimer);
    this.hintTimer = window.setTimeout(() => this.clearHint(), 12000);
  }

  async requestHint() {
    const board = this.board;
    const session = this.session;
    if (!board || !session || session.completing || this.hintPending) return;
    const budget = this.hintBudget();
    if (budget && budget.left === 0) {
      this.showHintNotice('No hints left today',
        `You have used all ${ZYGOTO_HINT_LIMIT} daily hints. Archive puzzles stay unlimited.`);
      return;
    }
    const stateString = board._state.toString();
    this.clearHint();
    this.setHintPending(true);
    try {
      const result = await ZygotoSolver.nextMove(session.puzzle, stateString,
        board._fallThrough, board._changeGravity, board._options);
      if (this.board !== board || board._state.toString() !== stateString) return;
      if (!result.move) {
        this.showHintNotice(
          result.status === TIME_LIMIT ? 'Still searching this position' : 'No route from here',
          result.status === TIME_LIMIT
            ? 'Undo a move and ask again: hints on the recorded line are instant.'
            : 'Every move from here loses. Undo to the last safe position.',
          'Undo',
          () => {
            this.clearHint();
            board.undo();
          }
        );
        return;
      }
      board._activeSnake = result.move.snake;
      board._drawer.setActiveSnake(result.move.snake);
      board.redraw();
      this.drawHintArrow(board, result.move);
      if (this.lastHintKey !== stateString) {
        this.lastHintKey = stateString;
        this.hintsUsed += 1;
        this.spendHint();
      }
      this.showHint(result);
    } catch {
      this.showHintNotice('Hint unavailable', 'The solver could not read this position. Try restarting the puzzle.');
    } finally {
      if (this.board === board) this.setHintPending(false);
    }
  }

  pulseUndo() {
    const undo = this.parent.querySelector('.zygoto-game-undo');
    if (!undo) return;
    const rect = undo.getBoundingClientRect();
    const colors = ['#fff8ef', '#ffd75e', '#df7780', '#ba3f4c'];
    for (let i=0; i<18; i++) {
      const particle = this.el('i', 'zygoto-blocked-particle');
      particle.style.left = `${rect.left + rect.width / 2}px`;
      particle.style.top = `${rect.top + rect.height / 2}px`;
      particle.style.background = colors[i % colors.length];
      particle.style.setProperty('--dx', `${Math.cos(i / 18 * Math.PI * 2) * (48 + (i % 4) * 12)}px`);
      particle.style.setProperty('--dy', `${Math.sin(i / 18 * Math.PI * 2) * (42 + (i % 3) * 14)}px`);
      document.body.appendChild(particle);
      particle.addEventListener('animationend', () => particle.remove(), { once: true });
    }
    undo.animate([
      { transform: 'translateY(0) scale(1)' },
      { transform: 'translateY(2px) scale(1.08)' },
      { transform: 'translateY(0) scale(1)' },
    ], { duration: 320, easing: 'ease-out' });
  }

  updateHistoryControls() {
    const undo = this.parent.querySelector('.zygoto-game-undo');
    const redo = this.parent.querySelector('.zygoto-game-redo');
    if (!undo || !redo || !this.board) return;
    const completing = this.session?.completing;
    undo.disabled = completing || !this.board.canUndo();
    redo.disabled = completing || !this.board.canRedo();
  }

  startTimer() {
    window.clearInterval(this.timer);
    this.timer = window.setInterval(() => this.updateTimerDisplay(), 1000);
    this.resumeTimer();
  }

  resumeTimer() {
    if (!this.session || this.session.completing || this.panel || document.hidden
        || this.session.timerStartedAt !== null) return;
    this.session.timerStartedAt = Date.now();
    this.updateTimerDisplay();
  }

  pauseTimer() {
    if (!this.session || this.session.timerStartedAt === null) return;
    this.session.elapsedMs += Math.max(0, Date.now() - this.session.timerStartedAt);
    this.session.timerStartedAt = null;
    this.updateTimerDisplay();
  }

  getElapsedMs() {
    if (!this.session) return 0;
    return this.session.elapsedMs + (this.session.timerStartedAt === null
      ? 0 : Math.max(0, Date.now() - this.session.timerStartedAt));
  }

  updateTimerDisplay() {
    if (!this.session) return;
    const elapsed = this.getElapsedMs();
    const minutes = Math.floor(elapsed / 60000);
    const seconds = Math.floor((elapsed % 60000) / 1000);
    const status = this.parent.querySelector('.zygoto-save-status');
    if (status && this.session.mode !== 'tutorial') status.textContent = `${minutes}:${String(seconds).padStart(2, '0')}`;
  }

  onMove(trace) {
    if (!this.session || this.session.mode === 'tutorial' || this.session.mode === 'custom' || this.session.completing) return;
    this.session.moves = trace;
    window.clearTimeout(this.saveTimer);
    const status = this.parent.querySelector('.zygoto-save-status');
    if (status) status.textContent = 'Saving…';
    this.saveTimer = window.setTimeout(() => this.saveTrace(), 650);
  }

  async saveTrace() {
    if (!this.session || this.session.mode === 'tutorial' || this.session.mode === 'custom' || this.session.completing) return;
    const session = this.session;
    try {
      let result;
      if (session.saveable) {
        result = await this.api('/progress', {
          method: 'POST',
          body: JSON.stringify({ date: session.puzzle.date, moves: session.moves, revision: session.revision, elapsedMs: this.getElapsedMs() }),
        });
      } else {
        result = ZygotoDaily.saveProgress(session.puzzle.date, session.moves, session.revision, this.getElapsedMs());
      }
      if (this.session !== session) return;
      if (result.status === 'conflict') {
        session.progress = result.saved;
        session.revision = result.saved.revision;
        session.moves = [...result.saved.moves];
        this.board.restoreMoveTrace(session.moves);
        this.toast('A newer saved route was restored.');
        return;
      }
      session.revision = result.revision;
      session.progress = { ...session.progress, moves: session.moves, revision: result.revision, completed: false };
      const status = this.parent.querySelector('.zygoto-save-status');
      if (status) status.textContent = 'Saved';
    } catch {
      if (this.session !== session) return;
      const status = this.parent.querySelector('.zygoto-save-status');
      if (status) status.textContent = 'Save pending';
      this.saveTimer = window.setTimeout(() => this.saveTrace(), 4000);
    }
  }

  async leaveGame() {
    if (!this.session) return;
    if (this.session.mode === 'custom') {
      const snapshot = this.creatorReturn;
      this.creatorReturn = null;
      this.showCreator(snapshot);
      return;
    }
    if (this.session.mode !== 'tutorial' && !this.session.completing) {
      this.pauseTimer();
      window.clearTimeout(this.saveTimer);
      await this.saveTrace();
    }
    this.renderHome();
    await this.refreshInit();
  }

  showPause() {
    if (!this.board || this.session?.completing) return;
    this.board._noOps = true;
    const content = this.openPanel('Paused');
    content.appendChild(this.el('p', 'sb-panel-lead', this.session.mode === 'custom'
      ? 'Take a breath. This playtest is not ranked.' : 'Take a breath. Your route is saved.'));
    const resume = () => {
      this.closePanel();
      if (this.board) this.board._noOps = false;
    };
    content.appendChild(this.button('Resume', 'play', 'lvl-menu-button sb-panel-primary', resume));
    content.appendChild(this.button('Restart puzzle', 'reset', 'lvl-menu-button', () => {
      this.closePanel();
      if (this.board) {
        this.board._noOps = false;
        this.board.restart();
      }
    }));
    content.appendChild(this.button('Back home', 'house', 'lvl-menu-button', () => this.leaveGame()));
    this.panel._previousFocus = null;
    this.panel._onClose = () => {
      if (this.board) this.board._noOps = false;
    };
  }

  async onWon() {
    if (!this.session || this.session.completing) return;
    const session = this.session;
    session.completing = true;
    this.pauseTimer();
    this.updateHistoryControls();
    window.clearTimeout(this.saveTimer);
    const moves = this.board.getMoveTrace();
    session.moves = moves;
    const elapsedMs = this.getElapsedMs();
    if (session.mode === 'custom') {
      this.board._noOps = true;
      const content = this.openPanel('Playtest complete');
      content.appendChild(this.el('p', 'sb-panel-lead', `Every sperm reached the ovum in ${moves.length} moves.`));
      content.appendChild(this.button('Back to editor', 'blocks', 'lvl-menu-button sb-panel-primary', () => {
        const snapshot = this.creatorReturn;
        this.creatorReturn = null;
        this.showCreator(snapshot);
      }));
      content.appendChild(this.button('Play again', 'reset', 'lvl-menu-button', () =>
        this.startCustom(session.puzzle, this.creatorReturn)));
      content.appendChild(this.button('Home', 'house', 'lvl-menu-button', () => this.renderHome()));
      this.panel._previousFocus = null;
      return;
    }
    let result;
    if (session.mode === 'tutorial') {
      ZygotoDaily.finishTutorial(session.tutorialIndex);
      this.showLessonComplete(session.tutorialIndex);
      return;
    }
    if (session.saveable) {
      try {
        result = await this.api('/complete', {
          method: 'POST',
          body: JSON.stringify({ date: session.puzzle.date, moves, revision: session.revision, elapsedMs }),
        });
      } catch (error) {
        this.toast(error.message || 'Result saved on this device instead.');
      }
    }
    if (!result) result = ZygotoDaily.complete(session.puzzle, moves, elapsedMs);
    session.result = result;
    this.showResult(result);
  }

  showResult(result) {
    this.lastPuzzle = this.session?.puzzle || this.lastPuzzle;
    this.closePanel();
    this.closeBoard();
    this.root.className = 'zygoto-result-screen';
    const screen = this.el('div', 'zygoto-result-shell');
    const home = this.button('Home', 'house', 'zygoto-result-home', () => {
      this.renderHome();
      this.refreshInit();
    });
    const card = this.el('section', 'zygoto-result-card');
    const award = this.el('div', 'zygoto-result-award');
    const confettiLeft = this.el('img', 'zygoto-result-confetti zygoto-result-confetti-left');
    confettiLeft.src = '/art/result-confetti.svg';
    confettiLeft.alt = '';
    const cup = this.el('div', 'zygoto-result-cup');
    cup.appendChild(this.icon('trophy'));
    const confettiRight = this.el('img', 'zygoto-result-confetti zygoto-result-confetti-right');
    confettiRight.src = '/art/result-confetti.svg';
    confettiRight.alt = '';
    award.append(confettiLeft, cup, confettiRight);
    card.appendChild(award);
    card.appendChild(this.el('p', 'zygoto-result-kicker', this.lastPuzzle
      ? `Zygoto Day #${this.lastPuzzle.dayNumber} · ${this.formatPuzzleDate(this.lastPuzzle.date)}`
      : 'Daily complete'));
    card.appendChild(this.el('h1', '', result.grade));
    card.appendChild(this.el('p', 'zygoto-result-subtitle', result.grade === 'Perfect'
      ? 'An optimal route. Beautifully done.'
      : result.grade === 'Brilliant' ? 'So close to perfect.'
        : result.grade === 'Great' ? 'A strong route today.' : 'You got every sperm home.'));
    const stats = this.el('div', 'zygoto-result-stats');
    const stat = (value, label) => {
      const item = this.el('div');
      item.appendChild(this.el('strong', '', value));
      item.appendChild(this.el('span', '', label));
      return item;
    };
    const seconds = Math.floor(result.elapsedMs / 1000);
    stats.append(stat(String(result.moves), 'moves'), stat(result.par ? String(result.par) : '—', 'par'),
      stat(`${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`, 'time'),
      stat(String(result.streak || 0), 'day streak'));
    card.appendChild(stats);
    if (result.par === null) card.appendChild(this.el('p', 'zygoto-par-note', 'Optimal benchmark not available for this puzzle.'));
    if (this.hintsUsed > 0) {
      card.appendChild(this.el('p', 'zygoto-par-note zygoto-hint-note',
        `Solved with ${this.hintsUsed} hint${this.hintsUsed === 1 ? '' : 's'}.`));
    }
    if (result.community?.finishers) {
      const community = this.el('div', 'zygoto-community');
      community.appendChild(this.el('strong', '', `${result.community.finishers} finishers today`));
      if (result.community.yourBest) community.appendChild(this.el('span', '', `Your best: ${result.community.yourBest} moves`));
      card.appendChild(community);
    }
    const actions = this.el('div', 'zygoto-result-actions');
    const comment = this.button('Comment', 'messageCircle', 'lvl-menu-button sb-panel-primary zygoto-result-comment',
      () => this.commentResult(comment));
    const leaderboard = this.button('Leaderboard', 'trophy', 'lvl-menu-button sb-panel-primary',
      () => this.showLeaderboard());
    actions.append(comment, leaderboard);
    card.appendChild(actions);
    const secondary = this.el('div', 'zygoto-result-secondary');
    const utilities = this.el('div', 'zygoto-result-utilities');
    const playAgain = this.button('', 'reset', 'zygoto-result-icon-button', () => this.playAgain());
    playAgain.title = 'Play again';
    playAgain.setAttribute('aria-label', 'Play again');
    const copyScore = this.button('', 'copy', 'zygoto-result-icon-button', () => this.copyScore());
    copyScore.title = 'Copy score';
    copyScore.setAttribute('aria-label', 'Copy score');
    const homeIcon = this.button('', 'house', 'zygoto-result-icon-button', () => {
      this.renderHome();
      this.refreshInit();
    });
    homeIcon.title = 'Home';
    homeIcon.setAttribute('aria-label', 'Home');
    utilities.append(playAgain, copyScore, homeIcon);
    secondary.appendChild(utilities);
    secondary.appendChild(this.el('span', '', 'Comments include no board or route spoilers.'));
    card.appendChild(secondary);
    screen.append(home, card);
    this.root.replaceChildren(screen);
    this.lastResult = result;
    this.lastPuzzle = this.session?.puzzle || this.lastPuzzle;
  }

  resultScoreText() {
    const result = this.lastResult;
    if (!result) return '';
    const dayNumber = this.lastPuzzle?.dayNumber || ZygotoDaily.dayIndex(this.lastResultDate()) + 1;
    const seconds = Math.floor(result.elapsedMs / 1000);
    const time = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
    return `Zygoto Day #${dayNumber}\n${result.grade}\n${result.moves} moves · par ${result.par ?? '—'} · ${time}\n${result.streak || 0} day streak`;
  }

  async copyResultText() {
    const text = this.resultScoreText();
    if (navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(text);
        return;
      } catch {
      }
    }
    const textarea = this.el('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    window.focus();
    textarea.focus();
    textarea.select();
    const copied = document.execCommand('copy');
    textarea.remove();
    if (!copied) throw new Error('Copy failed');
  }

  async copyScore() {
    try {
      await this.copyResultText();
      this.toast('Score copied.');
    } catch {
      this.toast('Could not copy the score.');
    }
  }

  async commentResult(button) {
    button.disabled = true;
    try {
      if (this.online && this.lastResult?.canShare) {
        await this.api('/share', { method: 'POST', body: JSON.stringify({ date: this.lastResultDate() }) });
        this.toast('Spoiler-free result posted.');
        button.replaceChildren(this.icon('squareCheck'), this.el('span', '', 'Result posted'));
      } else {
        await this.copyResultText();
        this.toast('Result copied for commenting.');
        button.replaceChildren(this.icon('squareCheck'), this.el('span', '', 'Result copied'));
      }
    } catch {
      button.disabled = false;
      this.toast('Could not post the result.');
    }
  }

  lastResultDate() {
    return this.lastPuzzle?.date || ZygotoDaily.todayKey();
  }

  async playAgain() {
    const puzzle = this.lastPuzzle;
    if (!puzzle) return;
    const data = await this.refreshInit(puzzle.date);
    await this.startPuzzle(data);
  }

  async showLeaderboard() {
    const date = this.lastPuzzle?.date || ZygotoDaily.todayKey();
    const content = this.openPanel(`Leaderboard · Zygoto Day #${this.lastPuzzle?.dayNumber || ZygotoDaily.dayIndex(date) + 1}`);
    content.appendChild(this.el('p', 'sb-panel-lead', 'Fewest moves wins. Time breaks ties.'));
    const list = this.el('div', 'zygoto-leaderboard-list');
    list.appendChild(this.el('p', '', 'Loading rankings…'));
    content.appendChild(list);
    let data;
    try {
      data = this.online ? await this.api(`/leaderboard?date=${encodeURIComponent(date)}`) : ZygotoDaily.leaderboard(date);
    } catch {
      data = ZygotoDaily.leaderboard(date);
    }
    if (!list.isConnected) return;
    list.replaceChildren();
    if (!data.entries.length) {
      list.appendChild(this.el('p', 'zygoto-empty-state', 'No verified results yet. Set the first one.'));
      return;
    }
    data.entries.forEach(entry => {
      const row = this.el('div', `zygoto-leaderboard-row${entry.username === data.yourEntry?.username ? ' is-you' : ''}`);
      const rank = this.el('span', 'zygoto-rank');
      rank.appendChild(entry.rank === 1 ? this.icon('crown') : this.el('span', '', `#${entry.rank}`));
      const player = this.el('span', 'zygoto-player');
      player.appendChild(this.el('strong', '', entry.username === 'Redditor'
        ? entry.username
        : `u/${entry.username}`));
      player.appendChild(this.el('small', '', entry.grade));
      row.append(rank, player, this.el('span', 'zygoto-rank-moves', `${entry.moves} moves`),
        this.el('span', 'zygoto-rank-time', `${Math.floor(entry.elapsedMs / 60000)}:${String(Math.floor(entry.elapsedMs / 1000) % 60).padStart(2, '0')}`));
      list.appendChild(row);
    });
  }
}
