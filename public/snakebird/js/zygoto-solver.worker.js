importScripts(
  'ds.js',
  'GameState.js',
  'gameTransition.js',
  'GameSolver.js',
  'zygoto-solver.js'
);

self.onmessage = event => {
  const { id, stateString, fallThrough, changeGravity, options } = event.data || {};
  try {
    // Off the main thread, so a hard position may search for a while without
    // freezing the board. The UI shows elapsed seconds while this runs.
    const result = ZygotoSolver.solveFromState(stateString, fallThrough, changeGravity, options, 20000);
    self.postMessage({ id, result });
  } catch (error) {
    self.postMessage({ id, error: error instanceof Error ? error.message : 'Solver failed.' });
  }
};
