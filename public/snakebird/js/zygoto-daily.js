const ZygotoDaily = (() => {
  const START_DATE = '2026-11-29';
  const STORE_KEY = 'zygotoDailyState';
  const PARS = {
    3: 27, 4: 30, 5: 24, 6: 43, 7: 29, 9: 33, 10: 35, 11: 52, 12: 44,
    13: 24, 14: 34, 16: 69, 17: 35, 19: 50, 20: 39, 21: 45, 23: 26, 25: 38,
    26: 49, 29: 15, 30: 8, 31: 21, 32: 42, 33: 17, 34: 29, 35: 29, 36: 16,
    37: 28, 38: 57, 40: 34, 41: 42, 42: 36, 43: 36, 46: 60,
  };
  const dailyLevels = std_levels.slice(3).filter(level => level.notFinished !== true);
  const defaultState = () => ({
    version: 1,
    progress: {},
    archive: {},
    tutorial: [],
    streak: 0,
    bestStreak: 0,
    lastDate: null,
    leaderboard: {},
  });

  const read = () => {
    const stored = STORAGE.get(STORE_KEY);
    return stored && stored.version === 1 ? { ...defaultState(), ...stored } : defaultState();
  };
  const write = state => STORAGE.set(STORE_KEY, state);
  const dayIndex = date => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
    const start = Date.parse(`${START_DATE}T00:00:00Z`);
    const value = Date.parse(`${date}T00:00:00Z`);
    if (!Number.isFinite(value)) return null;
    return Math.round((value - start) / 86400000);
  };
  const dateForIndex = index => new Date(Date.parse(`${START_DATE}T00:00:00Z`) + index * 86400000)
    .toISOString().slice(0, 10);
  const todayKey = () => new Date().toISOString().slice(0, 10);
  const resetAt = () => {
    const now = new Date();
    return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1)).toISOString();
  };
  const emptyProgress = () => ({
    moves: [], revision: 0, completed: false, best: null, elapsedMs: null,
    grade: null, startedAt: null,
  });
  const progressFor = (state, date) => ({ ...emptyProgress(), ...(state.progress[date] || {}) });
  const gradeForMoves = (moves, par) => {
    if (!par) return 'Finisher';
    if (moves <= par) return 'Perfect';
    if (moves <= Math.ceil(par * 1.15)) return 'Brilliant';
    if (moves <= Math.ceil(par * 1.35)) return 'Great';
    return 'Finisher';
  };
  const difficultyLabel = score => {
    if (score < 35) return { label: 'Easy', category: 'easy', tone: 'easy' };
    if (score < 60) return { label: 'Moderate', category: 'medium', tone: 'medium' };
    if (score < 82) return { label: 'Hard', category: 'hard', tone: 'hard' };
    return { label: 'Expert', category: 'hard', tone: 'expert' };
  };
  const heuristicDifficulty = levelIndex => {
    const level = std_levels[levelIndex];
    const snakes = (level.board.match(/[A-U]/g) || []).length;
    const blocks = (level.board.match(/[a-u]/g) || []).length;
    const mechanics = Number(level.changeGravity === true) + Number(level.fallThrough === true)
      + Number(Object.keys(level.options || {}).length > 0);
    const par = PARS[levelIndex] || 20;
    const score = Math.max(8, Math.min(94, Math.round(8 + par * 0.72
      + Math.max(0, snakes - 1) * 8 + blocks * 1.5 + mechanics * 7)));
    return { score, moves: par, states: null, ...difficultyLabel(score) };
  };
  const difficultyForIndex = levelIndex => {
    const measured = typeof ZYGOTO_DIFFICULTY !== 'undefined' ? ZYGOTO_DIFFICULTY[levelIndex] : null;
    return measured ? { ...difficultyLabel(measured.score), ...measured } : heuristicDifficulty(levelIndex);
  };
  const difficultyForDate = date => {
    const puzzle = puzzleForDate(date);
    return puzzle ? difficultyForIndex(puzzle.levelIndex) : null;
  };
  const puzzleForDate = date => {
    const index = dayIndex(date);
    if (index === null || index < 0 || date > todayKey()) return null;
    const poolIndex = ((index * 17) % dailyLevels.length + dailyLevels.length) % dailyLevels.length;
    const level = dailyLevels[poolIndex];
    const levelIndex = std_levels.indexOf(level);
    const difficulty = difficultyForIndex(levelIndex);
    return {
      id: `zygoto-level-${levelIndex + 1}:${date}`,
      date,
      dayNumber: index + 1,
      levelIndex,
      title: `Zygoto Day #${index + 1}`,
      difficulty: difficulty.category,
      difficultyScore: difficulty.score,
      difficultyLabel: difficulty.label,
      difficultyTone: difficulty.tone,
      par: PARS[levelIndex] ?? null,
      board: level.board,
      fallThrough: level.fallThrough === true,
      changeGravity: level.changeGravity === true,
      options: { ...(level.options || {}) },
    };
  };
  const nextStreak = (state, date) => {
    if (state.lastDate === date) return Math.max(1, state.streak);
    return state.lastDate === dateForIndex(dayIndex(date) - 1) ? state.streak + 1 : 1;
  };
  const visit = date => {
    const state = read();
    if (date !== todayKey() || !puzzleForDate(date)) {
      return { streak: state.streak, bestStreak: state.bestStreak };
    }
    state.streak = nextStreak(state, date);
    state.bestStreak = Math.max(state.bestStreak, state.streak);
    state.lastDate = date;
    write(state);
    return { streak: state.streak, bestStreak: state.bestStreak };
  };
  const init = (requestedDate = null) => {
    const date = requestedDate || todayKey();
    const puzzle = puzzleForDate(date);
    const state = read();
    const mode = date === todayKey() ? 'daily' : 'archive';
    const progress = puzzle ? progressFor(state, date) : null;
    return {
      type: 'init', status: puzzle ? 'ready' : 'unavailable', mode, date: puzzle ? date : null,
      dayNumber: puzzle ? puzzle.dayNumber : null, puzzle, serverTime: new Date().toISOString(),
      resetAt: resetAt(), signedIn: false, saveable: true, progress, community: null,
      streak: state.streak, bestStreak: state.bestStreak, postId: null, postUrl: null, canShare: false,
    };
  };
  const start = (date, activeElapsedMs = 0) => {
    const state = read();
    const current = progressFor(state, date);
    const elapsedMs = current.completed
      ? 0
      : Math.max(current.elapsedMs || 0, Number(activeElapsedMs) || 0);
    state.progress[date] = {
      ...current,
      ...(current.completed ? { moves: [], completed: false, grade: null } : {}),
      startedAt: new Date().toISOString(),
      elapsedMs,
      revision: current.revision + (current.completed ? 1 : 0),
    };
    write(state);
    const streak = date === todayKey()
      ? visit(date)
      : { streak: state.streak, bestStreak: state.bestStreak };
    return { type: 'start', ...progressFor(read(), date), ...streak };
  };
  const saveProgress = (date, moves, revision, elapsedMs) => {
    const state = read();
    const current = progressFor(state, date);
    if (current.revision !== revision) return { status: 'conflict', saved: current };
    state.progress[date] = {
      ...current, moves, revision: current.revision + 1,
      startedAt: new Date().toISOString(),
      elapsedMs: Math.max(current.elapsedMs || 0, Number(elapsedMs) || 0),
    };
    write(state);
    return { type: 'progress', revision: state.progress[date].revision, savedAt: new Date().toISOString() };
  };
  const complete = (puzzle, moves, elapsedMs) => {
    const state = read();
    const current = progressFor(state, puzzle.date);
    const best = current.best === null ? moves.length : Math.min(current.best, moves.length);
    const bestElapsed = current.best === moves.length
      ? Math.min(current.elapsedMs ?? elapsedMs, elapsedMs)
      : current.best === null ? elapsedMs : current.elapsedMs;
    const grade = gradeForMoves(moves.length, puzzle.par);
    const bestGrade = gradeForMoves(best, puzzle.par);
    state.progress[puzzle.date] = {
      ...current, moves, revision: current.revision + 1, completed: true, best,
      elapsedMs: bestElapsed, grade: bestGrade, startedAt: current.startedAt || new Date(Date.now() - elapsedMs).toISOString(),
    };
    state.archive[puzzle.date] = { completed: true, best };
    if (puzzle.date === todayKey()) {
      const streak = nextStreak(state, puzzle.date);
      state.streak = streak;
      state.bestStreak = Math.max(state.bestStreak, streak);
      state.lastDate = puzzle.date;
      const entries = state.leaderboard[puzzle.date] || [];
      const existing = entries.find(entry => entry.username === 'You');
      const entry = { rank: 1, username: 'You', moves: best, elapsedMs: bestElapsed, grade: bestGrade };
      if (existing) Object.assign(existing, entry);
      else entries.push(entry);
      entries.sort((a, b) => a.moves - b.moves || a.elapsedMs - b.elapsedMs);
      entries.forEach((item, index) => { item.rank = index + 1; });
      state.leaderboard[puzzle.date] = entries;
    }
    write(state);
    const streak = puzzle.date === todayKey() ? visit(puzzle.date) : { streak: state.streak, bestStreak: state.bestStreak };
    return {
      type: 'complete', verified: true, scored: puzzle.date === todayKey(), moves: moves.length,
      par: puzzle.par, best, elapsedMs, grade, ...streak,
      progress: state.progress[puzzle.date], community: null, canShare: false,
    };
  };
  const archive = () => {
    const state = read();
    const today = dayIndex(todayKey());
    const entries = [];
    for (let index = today - 1; index >= 0 && entries.length < 60; index -= 1) {
      const date = dateForIndex(index);
      const puzzle = puzzleForDate(date);
      if (!puzzle) continue;
      const stored = state.archive[date] || {};
      const difficulty = difficultyForIndex(puzzle.levelIndex);
      entries.push({
        date, dayNumber: puzzle.dayNumber, title: puzzle.title, difficulty: difficulty.category,
        difficultyScore: difficulty.score, difficultyLabel: difficulty.label, difficultyTone: difficulty.tone,
        completed: stored.completed === true, best: stored.best ?? null,
      });
    }
    return { type: 'archive', entries };
  };
  const leaderboard = date => {
    const entries = read().leaderboard[date] || [];
    return { type: 'leaderboard', entries, yourEntry: entries.find(entry => entry.username === 'You') || null };
  };
  const tutorial = () => std_levels.slice(0, 3).map((level, index) => ({
    index, levelIndex: index, title: level.name, board: level.board, fallThrough: level.fallThrough === true,
    changeGravity: level.changeGravity === true, options: { ...(level.options || {}) },
  }));
  const finishTutorial = index => {
    const state = read();
    if (!state.tutorial.includes(index)) state.tutorial.push(index);
    write(state);
  };

  return {
    START_DATE, PARS, todayKey, resetAt, dayIndex, dateForIndex, gradeForMoves, read, write,
    emptyProgress, progressFor, puzzleForDate, difficultyForIndex, difficultyForDate, init, start, saveProgress, complete, visit,
    archive, leaderboard, tutorial, finishTutorial,
  };
})();
