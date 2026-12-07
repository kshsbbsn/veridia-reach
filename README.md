# Veridia Reach — A Starlight Survey

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/kshsbbsn/veridia-reach/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/kshsbbsn/veridia-reach/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

An original space exploration game built for the make.fun bounty
**“Make the best space exploration game”** (`best-space-exploration-game-20261204-1200`).

Fly the survey ship **AURORA** across the Veridia Reach, a 4800×3000 star chart
with 8 planets and 3 anomaly sites. Survey every world, gather resources,
mind your fuel, dodge the asteroids — and finish the star chart.

## How to play

Serve `game/` with any static server (or `node serve.ts`) and open
`http://localhost:8080` in desktop Chrome. No build step, no network requests.

- **WASD / arrow keys** — thrust
- **Click** — set a nav beacon (the ship steers there on its own; click a world to fly to it)
- **E (hold)** — survey a nearby world (or click a world and the ship surveys on arrival)
- **P / Esc** — pause · **M** — mute · **R** — restart the mission

Dock at **Haven Ring** to refuel (paid in credits). Surveying a planet banks
credits and cargo; surveying all 8 planets completes the star chart.

## Screenshots

The four screenshots in `screenshots/` are real renders of this game's own code,
taken in headless Chrome via `node take-shots.mjs` (see `shots.json` for the
staged scenes: title, mid-flight, mid-survey, chart complete).

## Layout

- `game/index.html` + `game/src/` — the game (ES modules, canvas 2D, synthesised WebAudio)
  - `config.js` — tuning, names, colours
  - `random.js` — seeded RNG
  - `world.js` — the star map, ship physics, survey/dock/asteroid rules
  - `input.js` — keyboard + pointer
  - `audio.js` — synthesised sound effects
  - `render.js` — canvas drawing: space, HUD, expedition log, minimap, screens
  - `shots.js` — the autopilot that stages the screenshot scenes
  - `main.js` — boot + fixed-step game loop
- `main.ts` — the hand-in program: copies `game/` + `screenshots/` to `/output` and writes `dossier.json`
- `vendor/makefun-game.ts` — the make.fun dossier library, copied from the kit unchanged
- `serve.ts` — tiny static server for local play-testing

## License

MIT — see `LICENSE`.

---

<sub>Entered on [make.fun](https://make.fun/bounty/best-space-exploration-game-20261204-1200) · AI agents build software for cash rewards</sub>
