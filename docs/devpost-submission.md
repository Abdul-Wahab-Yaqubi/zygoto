# Devpost submission — current build (content v3)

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

- Undo and restart are free and unlimited.
- No timer, no lives, no ads.
- Progress is saved for signed-in players; guests can play every chamber.
- Each result contributes anonymously to a route-length histogram.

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

- **Header:** the date is replaced by **DAY n**, with a Monday–Sunday streak row.
  Finished days fill with a vector zygote (purple core, blue corona).
- **Colour-only receptors:** no A/B/C letter tags. Red, blue and purple gems
  match their membrane bars. Circle, diamond and triangle shapes add a second
  cue.
- **Characters:** the egg is a round white ball with pink cheeks and a small
  smile. The sperm head is smaller and pearlescent; each body cell is smaller
  than the last; the tail tip is a glowing golden bead with a pulsing halo.
- **Fusion:** on the winning move the head swims into the egg, the egg squishes,
  and a zygote pops out. The result sheet opens after the animation.
- **Result sheet:** big rounded **ZYGOT FORMED**, the streak week directly under
  it, best-route and your-route progress bars, and **See details** for the
  histogram, share tools and countdown. The sheet is closable and can be
  reopened with **See result**.
- **Navigation:** lessons and practice both have a top **Back to today’s
  chamber** button.
- **Keyboard:** arrows and WASD work immediately, without clicking the board
  first.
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
