const ZygotoSolver = (() => {
  // Keyed by "x,y": the solver hands back direction vectors such as [-1, 0],
  // and an array key would never match by value.
  const directionNames = new Map([
    ['-1,0', 'left'],
    ['1,0', 'right'],
    ['0,-1', 'up'],
    ['0,1', 'down'],
  ]);
  const snakeNames = {
    A: 'pink', B: 'blue', C: 'purple', D: 'violet', E: 'indigo', F: 'sky-blue',
    G: 'green', H: 'teal', I: 'lime', J: 'cyan', K: 'light-green', L: 'yellow-green',
    M: 'yellow', N: 'gold', O: 'orange', P: 'tangerine', Q: 'brown', R: 'red',
    S: 'wine', T: 'navy', U: 'olive',
  };
  const workerUrl = typeof document !== 'undefined' && document.currentScript
    ? new URL('./zygoto-solver.worker.js', document.currentScript.src).href
    : null;
  let worker = null;
  let requestId = 0;
  const pending = new Map();

  const directionName = vector => directionNames.get(`${vector[0]},${vector[1]}`) || null;

  const routeFromSolver = (solver, moveIndex) => {
    const route = [];
    let index = moveIndex;
    while (index >= 0) {
      const move = solver.movesArray[index];
      if (!move) return [];
      route.push({ snake: move[0], direction: directionName(move[1]) });
      index = move[2];
    }
    return route.reverse();
  };

  const solveFromState = (stateString, fallThrough, changeGravity, options, maxTime = 5000) => {
    const solver = new GameSolver(new GameState(stateString));
    const result = solver.solve(fallThrough === true, changeGravity === true, options || {}, maxTime);
    const [status, statesSeen, , moves, moveIndex] = result;
    const route = status === FOUND_SOLUTION ? routeFromSolver(solver, moveIndex) : [];
    return { status, statesSeen, remaining: moves, moves, route, move: route[0] || null };
  };

  /**
   * Replays the recorded optimal route for a level. A state that sits anywhere
   * on that route gets an instant answer plus the rest of the plan, so hints on
   * the solution line never wait for a search.
   */
  const cachedPlan = (puzzle, stateString, fallThrough, changeGravity, options) => {
    if (typeof ZYGOTO_SOLUTIONS === 'undefined' || !puzzle) return null;
    const route = ZYGOTO_SOLUTIONS[puzzle.levelIndex];
    if (!Array.isArray(route) || !route.length) return null;
    const directions = { left: LEFT, right: RIGHT, up: UP, down: DOWN };
    let state = new GameState(puzzle.board);
    for (let index = 0; index < route.length; index += 1) {
      if (state.toString() === stateString) {
        const rest = route.slice(index);
        return { index, remaining: rest.length, route: rest };
      }
      const move = route[index];
      if (state.gameEnded) break;
      const vector = directions[move.direction];
      if (!vector) break;
      const next = gameTransition(state, move.snake, vector, fallThrough === true,
        state.gravity, false, changeGravity === true, { ...(options || {}) });
      if (!next) break;
      state = next;
    }
    return null;
  };

  const resetWorker = () => {
    worker?.terminate();
    worker = null;
  };

  const getWorker = () => {
    if (!workerUrl || typeof Worker === 'undefined') return null;
    if (worker) return worker;
    try {
      worker = new Worker(workerUrl);
      worker.onmessage = event => {
        const response = event.data || {};
        const request = pending.get(response.id);
        if (!request) return;
        pending.delete(response.id);
        if (response.error) request.reject(new Error(response.error));
        else request.resolve(response.result);
      };
      worker.onerror = () => {
        const requests = [...pending.values()];
        pending.clear();
        resetWorker();
        for (const request of requests) request.reject(new Error('Solver worker failed.'));
      };
      return worker;
    } catch {
      return null;
    }
  };

  const solveInWorker = (stateString, fallThrough, changeGravity, options) => new Promise((resolve, reject) => {
    const activeWorker = getWorker();
    if (!activeWorker) {
      reject(new Error('Solver worker unavailable.'));
      return;
    }
    const id = ++requestId;
    pending.set(id, { resolve, reject });
    activeWorker.postMessage({ id, stateString, fallThrough, changeGravity, options });
  });

  const nextMove = async (puzzle, stateString, fallThrough, changeGravity, options) => {
    const cached = cachedPlan(puzzle, stateString, fallThrough, changeGravity, options);
    if (cached) {
      return { ...cached, move: cached.route[0], source: 'cached' };
    }
    try {
      const result = await solveInWorker(stateString, fallThrough, changeGravity, options);
      return { ...result, source: 'worker' };
    } catch {
      // Keep this short: it runs on the main thread and blocks the board.
      return { ...solveFromState(stateString, fallThrough, changeGravity, options, 1500), source: 'local' };
    }
  };

  return {
    nextMove,
    solveFromState,
    cachedPlan,
    routeFromSolver,
    snakeName: snake => snakeNames[snake] || snake,
  };
})();
