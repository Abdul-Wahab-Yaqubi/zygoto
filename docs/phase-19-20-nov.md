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

## 2026-11-21 — colour pass, deep calendar, storage revisions

The prototype gate is still the gate, but the shell around it changed:

- **Colour.** Warm cream paper, plum ink, mint egg, coral sperm. The board now
  draws the four-cell body as a character (head with eyes and blush, two sleepy
  segments, a glowing key tip) and the egg has a face that tracks the head.
  Reactions: idle bob, attentive look when a membrane opens, a shake and sweat
  drop on a refused move, a hop with sparkles on fusion.
- **Controls.** Arrow keys and WASD on desktop, swipe or tap plus the on-screen
  pad on touch. Undo and restart use inline Font Awesome style icons.
- **First screen is the game.** The wordmark bar, footer, readout strip, legend
  and save-status text are gone. The daily board is the landing screen; lessons
  remain one tap away in the header.
- **Deep calendar.** Every remaining hard slot (23 Nov, 29 Nov, 3, 7, 11, 15 and
  19 Dec) plus tomorrow (22 Nov) is a solver-verified 27-move board with three
  membranes, produced by `tools/apply-deep-boards.ts` from the deep-chamber
  searches. `npm run content:verify` covers all of them.
- **Storage revisions.** `ContentPuzzle.boardRevision` (2 for 21 Nov) is part of
  the progress, completion-guard and community keys, and of the client draft
  key. An edited board therefore starts from an empty route, canvas and tally:
  the old result cannot be shown or counted. `deletePlayerData` clears both the
  current and superseded revisions.
- **Post updates.** A post title cannot be edited after submission, so
  `ensureDailyPost` posts one changelog comment on the daily thread per content
  build (`CONTENT_VERSION` + `CONTENT_HASH`). It is stamped only after Reddit
  accepts it, so retrying does not duplicate it.

Checks: `npm run content:verify`, `npm run test:unit`, `npm run test:types`,
`npm run lint`, `npm run build`, and the local harness route suite.

## 2026-11-21b — playtest fixes, colour-only gates, fusion and result sheet

This build is content version 3. It closes the issues found in the first
playtest and makes the result a moment instead of a panel at the bottom.

- **Keyboard.** A window-level listener handles arrows and WASD, so the keys
  work before the board has been clicked. The old board-level handler was
  removed so a focused board cannot move twice. Arrow keys no longer scroll.
- **Closable result.** The result is a modal sheet with an X, a backdrop click
  and a **See result** button that reopens it. The board stays inspectable.
  Practice and lessons also have a top **Back to today’s chamber** bar.
- **Header.** The date is gone; it reads **DAY n**. Below it, seven Monday to
  Sunday cells fill with a formed-zygote vector as days are completed.
- **Receptors.** No letter tags. Red / blue / purple gems, matching membrane
  bars, and feedback copy that names the colour. Shapes (circle, diamond,
  triangle) give a second cue.
- **Characters.** The egg is a round white ball with pink cheeks and a small
  smile. The sperm head is smaller and pearly; the two body cells shrink in
  turn; the tail tip is a glowing golden bead.
- **Fusion.** On the winning move the head swims into the egg, the egg squishes,
  and a purple-core / blue-corona zygote pops out. Only then does the result
  sheet open.
- **Result sheet.** Big rounded **ZYGOT FORMED**, the same streak week directly
  under it, best and your-route progress bars (your bar grows past the shortest
  route), a pink **See details** button and purple action pills with icons. The
  “verified and saved” line and the finisher count are gone; the community
  histogram, share tools and countdown live under details.
- **Post.** `CONTENT_VERSION` is 3, so the daily thread receives one changelog
  comment describing this build. The same copy is in
  `docs/devpost-submission.md` for the hackathon page.

Still not verified in this environment: the live Reddit webview, a signed-in
completion, real Reddit comment delivery and deployment. The local harness
route suite plus a browser pass cover the rendering and keyboard paths.

## 2026-11-21c — visual pass against the reference art

Screenshots were captured from the running harness through the browser's
DevTools protocol at exactly 390×780 (DPR 2) and 1280×900 (DPR 1), with
`prefers-reduced-motion` emulated as `no-preference` for the primary shots.

- The egg is a 58-unit circle (white/pearl with a pink edge, blush, freckles
  and round eyes), not the old ovoid.
- The four body cells form one tapered band (26 → 18 → 12 → 8 units) with joint
  circles blended into it, ending in a 11-unit glowing bead. Head 36 × 32,
  segments 18 and 12, tip 11: the width decreases monotonically.
- Receptors use colour plus shape only: red circle, blue diamond, purple
  triangle. `.receptor-label` / `.membrane-label` are absent from the DOM.
- The winning move now animates the head from the **previous cell** into the
  egg (the winning state already has the head on the egg, so the old animation
  had zero distance). The head fades over 720 ms, then the purple/blue zygote
  pops at 720 ms; the result sheet opens at 1.65 s.
- Result pills are purple, including **See details**. “Best” is the shortest
  route, so a 31-move run shows Best 27 and a visibly longer You bar with the
  optimal tick at 27.
- The prototype's blanket reduced-motion rule is overridden for the fusion and
  streak beats with short fade/scale versions, so the result sequence still
  reads when the OS asks for reduced motion. All other decorative motion stays
  disabled.
- Audits from the capture run: no monospace text, no overflow at either size,
  no receptor letters, no “verified and saved”/finisher copy, 7 header streak
  cells, and the result sheet fits at 358 × 386 on the phone.

The final shots are in `screenshots/` (phone header/board, fusion, zygote,
result, details; desktop equivalents).

Still not verified: live Reddit rendering, signed-in completion, and
publication. The reference comparison is a visual judgment; the exact colours
and facial proportions remain an art choice.
