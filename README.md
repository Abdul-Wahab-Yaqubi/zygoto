# Zygoto on Reddit

**Play right now:** <https://zygoto-nrqe51.freebuff.site> (no Reddit account needed)

**Reddit app:** <https://developers.reddit.com/apps/zygotformer>

**Demo subreddit:** <https://www.reddit.com/r/zygoto>

Zygoto is a daily puzzle game for Reddit communities, built with Devvit. One
hand-crafted level unlocks each day at midnight UTC: eat every protein with your
sperm, then guide every sperm into the ovum. Results are verified on the server,
feed a daily leaderboard that shows Reddit usernames, and every earlier day stays
playable in the archive.

**Who it is for:** players who enjoy short daily logic puzzles, and subreddits
that want a shared daily challenge with a leaderboard.

**Operational notes:** the game keeps all state inside Reddit (Devvit Redis and
post data). It makes no external network requests, uses no analytics, and shows
no ads or purchases.

## How to play

1. Open today's Zygoto post and choose **Play**.
2. Tap a sperm to select it, then use the arrow keys, WASD, or drag in a direction
   to move the selected sperm.
3. Eat every protein (blue fish). The ovum wakes when the last protein is gone.
4. Guide every sperm into the ovum. Yellow acid is lethal; blocks, portals and
   gravity arrows can be used to reach the exit.
5. Undo (Ctrl/Shift+Z), redo (Y) and restart (R) are always available.

Daily puzzles offer six hints per day; archive, tutorial and custom puzzles have
unlimited hints. A hint points at the next move of an optimal route.

## Features

- A new daily puzzle with a solver-measured difficulty score for every day
- Verified results, streak tracking, and a daily leaderboard keyed by Reddit
  username (fewest moves wins, time breaks ties)
- Daily archive of every previous day, with hints
- Three tutorial lessons and a built-in level creator with playtest
- Optional score sharing as a comment on the daily post

## Reddit integration

- `devvit.json` maps the inline preview to `splash.html` and the expanded game to
  `game.html`; menu actions create and inspect the launch post.
- All game assets (scripts, canvas renderer, levels, styles, font, icons) are
  served from the app bundle. There is no remote font or CDN.
- Result verification replays the submitted moves on the server, so leaderboard
  entries and streaks cannot be forged from the client.

## Data and privacy

- Stored per player: Reddit user id, Reddit username, the verified move count,
  elapsed time, streak counters and the dates played. This is the minimum needed
  for progress, streaks, the archive and the leaderboard.
- Stored per day: an anonymous finish count and finish-move buckets, plus the
  leaderboard table (user ids and usernames).
- No email addresses, passwords, location data or device data are collected, and
  nothing is sent to third parties. The app only reads and writes its own keys in
  Devvit Redis.
- A player's data can be removed by uninstalling the app from the subreddit or by
  asking the developer.

## Local development

Requires Node.js 24+ and the Devvit CLI.

```bash
npm install
npm run dev       # devvit playtest on the configured test subreddit
npm run build     # build the web client and the server bundle
npm run preview:local
```

The static local preview does not run Devvit APIs or create Reddit posts; the
game falls back to local storage when the API is unavailable.

## Deploying

```bash
npm run test:types
npm run lint
npm run build
npx devvit upload --bump patch
npx devvit install r/<subreddit>
```

Uploaded versions can be installed on a small test subreddit. Making the app
publicly available in the App Directory requires Reddit app review.

## Support

Questions, bug reports or data removal requests: message
[u/VillageOk1754](https://www.reddit.com/user/VillageOk1754) on Reddit.

## Credits

The canvas game runtime is the Snakebird JavaScript reimplementation by Fabian
Michel, distributed under the MIT license; see
`public/snakebird/LICENSE.md` and `public/snakebird/README-upstream.md`.
Original Snakebird level designs are credited to Noumenon Games; Snakefall
community levels are credited in the upstream README. Zygoto adds its own daily
mode, solver, difficulty scoring, hints, archive, leaderboard, tutorial and
creator on top of that runtime.
