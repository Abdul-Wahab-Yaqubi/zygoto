# Devpost submission — current build (content v4)

Paste this into the hackathon Devpost form. The form itself is outside this
repository, so this file is the up-to-date copy of what the page should say.
The Reddit playtest thread gets the same changelog as a comment from the app
(`CONTENT_VERSION` + `CONTENT_HASH`).

## Elevator pitch

A daily logic puzzle inside Reddit where you guide a four-cell sperm through a
chamber. The head moves now; the tail tip is the key, and it arrives three moves
late.

## What it is

Zygot Former is a one-board-a-day puzzle for Reddit. Every chamber asks the same
question in a new shape: where must the head be when the tail tip finally reaches
a receptor? Receptors open colour-matched membranes. To form the zygote, the head
must enter the egg on the same move the tip lands on the dock.

- Undo is free and unlimited. No lives, no ads.
- Progress is saved for signed-in players; guests can play every chamber.
- Verified daily results rank first by moves, then by server-recorded solve time.
- A 7-day streak earns a rare in-game leaderboard flair.
- Players can copy and share spoiler-free results, then choose to comment them.

## How to play

1. Head moves one cell per press; the three body cells follow its path.
2. Only the tail tip activates a receptor, and only while it stands on it.
3. A membrane is open only while its receptor is held, so the tip has to arrive
   when the head is already in position.
4. Enter the egg on the move the tip lands on the dock. The fusion animation
   plays, then the result sheet shows your route against the best route.

Controls: arrow keys or WASD on desktop; swipe, tap a neighbouring cell, or use
the on-screen pad on touch.

## What changed in this build

- **Launch screen:** a clay-style sperm-and-egg hero introduces the game's
  origin-story hook and explains the zygote goal before the player enters the
  daily chamber.
- **Header:** the date is replaced by **DAY n**, with a Monday–Sunday streak row.
  Finished days fill with a vector zygote (purple core, blue corona).
- **Colour-only receptors:** red, blue and purple identify matching membranes;
  the small inner gems are removed, leaving the dotted receptor circle.
- **Characters:** the egg is a round white ball with pink cheeks and a small
  smile. The sperm head is smaller and pearlescent; each body cell is smaller
  than the last; the tail tip glows gold at rest and changes to the receptor
  colour while active.
- **Fusion:** on the winning move the head swims into the egg, the egg squishes,
  and a zygote pops out. The result sheet opens after the animation.
- **Result sheet:** big rounded **ZYGOT FORMED**, the streak week directly under
  it, best-route and your-route progress bars, and a leaderboard entry point.
  **Show details** reveals the histogram, spoiler-free share/copy/comment
  actions, and countdown. The sheet is closable and can be
  reopened with **See result**.
- **Navigation:** lessons and practice both have a top **Back to today’s
  chamber** button.
- **Keyboard:** arrows and WASD work immediately, without clicking the board
  first.
- **Feedback:** the tail tip glows in the active receptor colour, membranes
  animate open, and a blocked wall flashes. A blocked membrane pulses its
  receptor with a soft matching-colour glow.
- **Icons:** controls, navigation, actions and the direction pad use Font
  Awesome Free Solid icons.
- **Post updates:** every content build posts one changelog comment on the daily
  thread, because Reddit titles cannot be edited after submission.

## Built with

React, Vite, TypeScript, Hono and Devvit Web, with a deterministic rules engine
and an exhaustive BFS solver. Boards are validated and solver-checked before
they ship. Art is inline SVG so it scales with the board; the rounded display
font is bundled locally.

## Playtest

The playtest runs in the private test subreddit from `npm run dev`. Five
unfamiliar players are watched one at a time. The gate is whether four of five
can explain the head/tip timing in their own words and want another puzzle. The
script and recording sheet live in `docs/phase-19-20-nov.md`.

## Links

- Playtest: `https://www.reddit.com/r/zygotformer_dev/?playtest=zygotformer`
- Repository: this project
