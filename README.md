# Zygot Former

A calm, turn-based spatial puzzle for Reddit, built with Devvit Web and React. A
four-cell sperm moves one cell per press. Its glowing **tail tip** is a key that
arrives three moves late: only the tip activates a receptor, and only while it
stands on it. Open the membranes, then dock head and tip at the egg.

One chamber per UTC day. Solve at your own pace; verified scores rank by moves,
then server-recorded completion time. No lives, energy, ads or biology knowledge.

## How to play

- The **head** moves up/down/left/right by one cell; the three tail cells follow
  the path the head leaves. Length never changes.
- Walls, the board edge and the two middle body cells block the head. Entering
  the cell the tip is vacating is legal.
- A tail tip standing on receptor `A` opens every membrane labelled `A`. The
  state is read **before** the head crosses, so a tip arriving this move opens a
  gate for a later move, and a tip leaving does not cancel a legal crossing.
- Membranes restrict head entry only; the thin tail may remain threaded through
  a closed membrane. Closing a gate is not a collision.
- Enter the egg on the move the resulting tip lands on the dock. A mistimed
  attempt is blocked with an explanation and does not end the run.
- Undo is free and unlimited. Hints are progressive and allowed for
  everyone. Completion counts once per player per day; your best route is kept.

Controls: tap a cell next to the head, use the direction pad, or use arrow keys
/ WASD. Keyboard auto-repeat is ignored.

## Repository layout

| Path | Responsibility |
|---|---|
| `src/shared/puzzle.ts` | Rules engine, transition function, replay and validation |
| `src/shared/solver.ts` | Bounded breadth-first search and hint move |
| `src/shared/daily.ts` | UTC date keys, reset, grace window, labels |
| `src/shared/teaching.ts` | The three teaching chambers |
| `src/shared/api.ts` | Client/server request and response contracts |
| `src/client/game.tsx` | Tutorial, daily and practice flows |
| `src/client/components/Chamber.tsx` | Board session, controls, feedback |
| `src/client/components/PuzzleBoard.tsx` | Accessible SVG board renderer |
| `src/client/components/ResultCard.tsx` | Result, leaderboard, spoiler-free sharing, histogram, countdown |
| `src/server/content/puzzles.ts` | **Server-only** 30-day manifest and practice set |
| `src/server/core/daily.ts` | Immutable date/post binding and board lookup |
| `src/server/core/progress.ts` | Saves, verified completion, streak, leaderboard, histogram |
| `src/server/core/post.ts` | Retry-safe daily post creation |
| `src/server/routes/api.ts` | Public API |
| `src/server/routes/scheduler.ts` | Periodic daily maintenance |
| `src/server/routes/menu.ts`, `triggers.ts` | Moderator recovery and lifecycle |
| `tools/generate-puzzles.ts` | Seeded route-first candidate generator (offline) |
| `tools/build-content.ts` | Selection → server manifest and content hash |
| `tools/validate-puzzles.ts` | Validation, solver report and gate-cut check |

`src/client/GardenScene.ts` is the previous platformer prototype. It is not
imported by any entrypoint and is not part of the shipped experience.

## Setup

Requires Node >= 24 and the Devvit CLI authenticated to the test account.

```bash
npm install
npm run dev          # devvit playtest against the configured test subreddit
```

Other commands:

```bash
npm run test:unit     # engine, solver, calendar and content tests
npm run test:types    # tsc --build across all projects
npm run lint
npm run build         # Vite client + Devvit server bundle
npm run content:verify
npm run preview:local # static preview only; it does not run the Devvit API
```

`npm run preview:local` serves the built client on `127.0.0.1:4173` without the
Devvit server, so the game will report that the chamber is unavailable. Use
`npm run dev` for the real server and Redis.

## Daily calendar

- Content starts at **2026-11-20** (`START_DATE` in `src/shared/daily.ts`) and
  runs for 30 days to **2026-12-19**, covering the judging period.
- Dates map to manifest entries by index. A post's `postData` carries
  `{ date, puzzleId, rulesVersion, contentVersion }`; the post stays that
  immutable puzzle forever. A post without a mapping is a **preview**: playable,
  non-scoring, and labelled as such in the UI.
- Old dates opened from their own posts are **archive** chambers: playable,
  practice only, with no streak or tally effect.
- A completion for the previous UTC day is accepted until 00:10 UTC only, and is
  credited to the original date.

Difficulty rhythm for the 30 days: easy–medium–easy–medium–hard–medium–easy,
repeating. The medium and hard selection is drawn from the shortest-route bucket
reported by the solver.

## Content pipeline

```bash
npm run content:generate   # seeded, solver-filtered candidates → tools/out/
npm run content:build      # selection → src/server/content/puzzles.ts
npm run content:verify     # validates every teaching/daily/practice board
```

The generator builds a route first, derives the body and the egg/dock from it,
cuts gates into that route where the tip is on a receptor, and pinches the gate
into a chokepoint. A board is kept only when:

- every segment/edge reference is valid and the board is not already solved;
- the full ordered-body state graph is solvable and the route replays to a win;
- the shortest route is at least 8 moves and crosses a membrane while open;
- the egg is unreachable on the floor graph when every membrane edge is blocked,
  so no route can bypass all gates.

`content:build` writes a content hash over the whole manifest. Reordering or
editing a released board changes the hash and must be treated as a content
release, not a quiet fix.

Adding a day: generate more candidates, extend the manifest, verify, then assign
the date. Never select a board at request time and never expose a future board
through a public endpoint.

## API

| Route | Behaviour |
|---|---|
| `GET /api/init?date=` | Trusted post context, the bound board, server time/reset, progress, community, streak, saveability |
| `POST /api/progress` | Saves a legal move prefix with a revision; `409` returns the saved route |
| `POST /api/start` | Records the server-side start time for the signed-in daily attempt |
| `POST /api/complete` | Replays the submitted route and records moves, server elapsed time, streak, flair and histogram |
| `GET /api/leaderboard?date=` | Top ten verified Reddit usernames; fewest moves, then fastest time |
| `GET /api/community?date=` | Anonymous route-length buckets and unique finisher count |
| `GET /api/practice` | The four single-gate practice chambers |
| `POST /api/privacy/delete` | Deletes the signed-in player's progress, streak, index and histogram contribution |

The client sends only `{ date, moves, revision }`. It never sends a score, user
id, subreddit, "won" flag or elapsed time. The server derives identity and the
Reddit username from Devvit, replays every trace against canonical content, and
uses server timestamps for ranking. Traces are capped at 2,048 moves; writes
are rate limited per user/day.

Completion uses Redis `WATCH`/`MULTI`/`EXEC` over the player's progress, the
first-completion guard, the player record, histogram and leaderboard. An improved
route moves one user's contribution between buckets; retries never add a
finisher twice. A transaction conflict is retried a few times and then reported
as an error, not silently dropped.

## Storage and retention

Installation-scoped Devvit Redis keys:

- `progress:{date}:{userId}` — move trace, revision, best, completion flag, start and elapsed time
- `first:{date}:{userId}` — first verified completion guard
- `player:{userId}` — streak and last eligible date
- `community:{date}` — anonymous histogram buckets and finisher count
- `leaderboard:{date}` — ordered user IDs by moves and elapsed time
- `leaderboard-users:{date}` — usernames, ranked scores and earned streak flair
- `index:{userId}` — dates the player has touched, for bounded deletion
- `daily:{date}`, `post:{postId}` — post orchestration and immutable mapping
- `rl:{date}:{userId}`, `wipe:{userId}` — write limiting and deletion guard

Detailed progress, player records, community data and post mappings expire after
30–90 days. Deletion removes progress, guard, index, player record and the
player's histogram and leaderboard entries. A 60-second wipe guard
prevents an in-flight save from recreating deleted data; play after that window
creates fresh records. Deleting a Reddit post does not automatically call the
app, so post cleanup is also handled by the 90-day mapping expiry.

Daily leaderboard entries publicly show the Reddit username, move count,
elapsed time and any earned streak flair. These entries are held in the app's
installation-scoped Redis and are removed by the player's data deletion action.

Guest play is intentionally not stored under a shared account. Guests can solve
locally; only signed-in results are saved.

## Posting and recovery

- Install and upgrade triggers call the same idempotent orchestrator.
- The scheduler task `daily-maintenance` runs every 30 minutes and evaluates the
  server UTC date itself, so cron timezone assumptions do not choose content.
- The date record is reserved before Reddit is called. Success stores the post id
  and mapping. A lost response marks the day `review` instead of posting again.
- Moderator menu items: **Ensure today's puzzle post** and **Daily post status**.
  A `review` day must be checked in the subreddit before retrying.
- `suppressed` means a moderator deliberately removed a daily post; the app must
  not resurrect it.

## Deployment vs. playtest

This repository is set up for `devvit playtest` (`npm run dev`) on the test
subreddit in `devvit.json`. Do **not** run `npm run launch` or `devvit publish`
as part of hackathon playtesting; publishing is a separate, owner-authorized
action with its own review.

## Content revisions

`ContentPuzzle.boardRevision` is part of every stored route, completion guard,
community tally and client draft key. When an already-published board is edited,
bump it (21 Nov 2026 is revision 2): the day starts from an empty route and a
fresh tally, so a player who finished the earlier version cannot be shown a
stale result. `CONTENT_VERSION` + `CONTENT_HASH` identify a build; the daily
post gets one changelog comment per build because Reddit titles cannot be edited
after submission.

`tools/apply-deep-boards.ts` writes the deep 27-move, three-membrane boards into
tomorrow plus the remaining hard slots. Run `npm run content:verify` after it.

## Interface (current build)

The game opens straight onto the daily chamber. The header reads **DAY n** and
shows a Monday–Sunday streak row: finished days hold a formed-zygote vector.
The first screen introduces the sperm-and-egg story over a playful clay-style
hero image and offers a daily Play, Continue, or result action.
Membranes are identified by colour (red / blue / purple), not letters. Arrow
keys and WASD work without focusing the board; touch uses swipe, a tap on a
neighbouring cell, or the Font Awesome direction pad. Receptors and membranes
use colour as their only marker identifier. The tail tip takes the active
receptor's colour, membranes animate open, blocked walls flash, and receptor
circles glow in their matching colours when blocked. The result is a closable sheet
with a big **ZYGOT FORMED** title, the streak row, best/your route bars and a
**Show details** toggle. The result also links to the daily leaderboard with
move/time ranking and 7-day streak flair. Lessons and practice both have a top back bar to the
daily chamber. `CONTENT_VERSION` is 4.

## Known limits

- The daily calendar has 30 boards. Extend it before 2026-12-19.
- Journeys analytics are not integrated; the app works without them.
- Scores are verified as legal routes, not as proof that a human solved unaided.
- Daily leaderboards show Reddit usernames and verified moves/time; scores prove
  a legal route, not that a human solved unaided.
- Automated tests cover the engine, solver, calendar and every published board.
  Reddit-client, iframe and authenticated save flows still require a signed-in
  playtest on a device; they are not simulated in this repository.

## Credits

Original code, puzzle design and SVG geometry for this project. Built with
React, Vite, Hono and Devvit Web. The biological theme is a fictional logic
mechanism, not a simulation or medical content. Display type is Fredoka (SIL
Open Font License 1.1; license text in `public/fonts/OFL.txt`).
Controls and result actions use Font Awesome Free Solid icons (Fonticons, Inc.;
CC BY 4.0 and MIT; [license](https://fontawesome.com/license/free)).
