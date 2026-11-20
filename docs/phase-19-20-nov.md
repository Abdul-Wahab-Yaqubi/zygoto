# Phase 19–20 Nov — grayscale rule prototype, three lessons, solver

Built deliverable for the first gate in the plan. Scope was kept to the rule
core: no finished art, no server persistence, no daily scheduling.

## What exists now

| Piece | File |
|---|---|
| Deterministic rules engine (four-cell body, tip-derived membranes, pre-move gate timing, docking) | `src/shared/puzzle.ts` |
| Exhaustive BFS solver, shortest route, hint move | `src/shared/solver.ts` |
| Three teaching chambers | `src/shared/teaching.ts` |
| Board / feedback / undo / restart / hint / D-pad UI | `src/client/game.tsx`, `src/client/components/PuzzleBoard.tsx` |
| Inline entry copy | `src/client/splash.tsx` |
| Offline content check | `tools/validate-puzzles.ts` |
| Engine + solver tests | `tests/puzzle.test.ts`, `tests/solver.test.ts` |

Grayscale is intentional: shapes and symbols carry meaning, so colour is not
doing the teaching work. **Do not invest in art until the gate below passes.**

## Rules as implemented

- Board 3x3 up to any size; state is `[head, middle, middle, tip]`.
- One move = head one orthogonal cell; body follows.
- Walls, board edges, the cell directly behind the head block. The cell the tip
  is leaving is legal.
- Only the tail tip activates a receptor, and only while it is standing on it.
  Membrane state is derived from the tip, never stored.
- Gates are edges, checked **before** the head crosses. A tip that arrives with
  this move opens the gate for a later move; a tip that leaves does not cancel
  the crossing.
- Fusion requires the head in the egg and the resulting tip on the dock in the
  same move. Entering the egg undocked is refused with an explanation.
- Undo and restart never cost anything.

## Teaching sequence (all solver-verified)

1. **The head leads** — movement and following; reach the ringed cell.
   Shortest 4 moves.
2. **Only the tip opens** — receptor A sits where the head starts; both
   entrances to the goal carry membrane A. Shortest 4 moves.
3. **Head and tip together** — the plan's worked example; open A with the tip,
   cross, and dock. Shortest `Right, Right, Down, Left` (4 moves).

## Commands

```bash
npm run content:verify   # validate + solve every teaching chamber
npm run test:unit        # engine and solver tests
npm run test:types       # TypeScript project build
npm run lint
npm run build            # client + server bundles
npm run preview:local    # after build: http://127.0.0.1:4173/game.html
```

`npm run dev` starts the Reddit playtest session (below).

## Playtest packaging

- `devvit.json` keeps the `default` (inline) entry on `splash.html` and the
  `game` entry on `game.html`; both paths are resolved from the webview root of
  `dist/client`, and the Vite plugin uses the same values to find
  `src/client/*.html` as build inputs.
- The inline entry is declared `height: "tall"` (the default) and hides its
  diagram below 620px of frame height so the Play button stays visible.
- The expanded board caps its width by viewport height on phones (40vh, 34vh on
  320x568) so the direction pad, Undo, Restart and Hint stay on screen without
  scrolling.
- No Devvit APIs are called by the game itself; the only platform call is the
  trusted-click `requestExpandedMode` in the inline entry.

Start a session with `npm run dev`. It builds in watch mode, uploads and prints
`https://www.reddit.com/r/zygotformer_dev/?playtest=zygotformer` plus the
uploaded version. The playtest subreddit is private by default; testers must be
approved members (or the subreddit made public) before they can open a post.

## Playtest with 5 unfamiliar players

Run each person alone, on a phone or a narrow browser window. Do not explain
the mechanic first; the three lessons are the explanation.

1. Open `/game.html`. Say only: **"Work out what this is asking you to do.
   Think aloud. There is no timer and you cannot lose."**
2. Say nothing while they play lesson 1. Note whether they move the head toward
   a legal cell without instruction.
3. Lesson 2: before they move, ask **"which cell opens membrane A?"** Record the
   answer. Then watch whether they expect the head to open it.
4. Lesson 3: ask **"when can you enter the egg?"** Note whether they predict the
   docking requirement before the refusal message.
5. After lesson 3, ask exactly:
   - "In one sentence: what does your tail tip do?"
   - "What decides whether a membrane is open?"
   - "Would you want to try another, bigger one tomorrow?" (note the actual
     words, not just yes/no)
   - "Was anything unclear, unfair, or slow?"
6. Do not defend the design. Record confusion where it happens, not a summary.

Record per player: lesson 1 completed unaided (Y/N), correct tip/gate
explanation (Y/N), correct docking explanation (Y/N), hints used, restarts,
total time, and whether they asked for another puzzle.

## Gate

Pass only if **4 of 5** can explain the head/tip timing in their own words and
**4 of 5** want another puzzle. If they describe it as "just a maze" or cannot
say what the tip does, the core is not communicating — fix the rule, chamber or
feedback before adding art, story or daily infrastructure.

If it fails, the useful next experiments are (in order): a smaller lesson 3, a
permanent "tip will be here after this move" ghost, or a stronger visual link
between receptor and membrane. Each is a rule-communication change, not a
content or art investment.
