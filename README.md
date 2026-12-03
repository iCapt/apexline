# APEXLINE — 10 cars, 3 laps: 3 tracks, 26 corners, 3 setups, 10 feats

[![APEXLINE on make.fun](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/c/best-racing-game-20261202-2000)
[![APEXLINE rank](https://make.fun/badge/best-racing-game-20261202-2000/icapt/apexline/rank.svg)](https://make.fun/c/best-racing-game-20261202-2000)
[![APEXLINE reward](https://make.fun/badge/best-racing-game-20261202-2000/icapt/apexline/reward.svg)](https://make.fun/c/best-racing-game-20261202-2000)

A top-down circuit racer built for the [Make the best racing game](https://make.fun/c/best-racing-game-20261202-2000) bounty on [make.fun](https://make.fun). Race 3 laps of one of 3 circuits against 9 AI cars, drift the corners for boost, and finish top 3 to win.

## The race

- **10 cars** on the grid (you + 9 AI), each with its own colour, number and skill
- **3 laps** of one of **3 tracks** (pick on the menu — LEFT/RIGHT or click), **26 named corners** in total:
  - **Crescent Loop** — 2.4 km, 9 corners (PIT BEND, FINAL BEND, HAIRPIN, CRESCENT, KINK, ESSES, SWEEPER, CAROUSEL, DIPPER)
  - **Needle Circuit** — 1.8 km, 11 corners (NEEDLE, HOOK, COIL, PINCH, KNOT, SNAKE, TWIST, CORK, LOOP, WIGGLE, VICE) — tight and technical
  - **Gale Ring** — 1.9 km, 6 corners (GALE, SWEEPER, BANKER, RING, DRAFT, SLIPSTREAM) — fast flowing oval/sweeper
- **3 setups** to choose from at race start — NITRO (+15% top speed, −20% grip), GRIP (+20% cornering, −10% top speed), BALANCED (no trade-off). Every choice prints its benefit and its cost.
- **10 feats** earnable in one run — POLE, CLEAN LAP, FASTEST LAP, PODIUM, COMEBACK, DRIFT KING, OVERTAKER, BOOSTER, TOP SPEED, FINISHER
- **3 weathers** (CLEAR, DUSK, RAIN) from a palette table; the race weather follows the seed
- **Drift boost**: hold SPACE through a corner, release for +25% speed. Cyan strips are boost pads (+15%). Grass slows you to half speed. Bumps cost speed.

**Win: finish Top 3 (podium). Lose: finish 4th or lower.**

## Controls

- Up — accelerate · Down — brake · Left / Right — steer · SPACE — drift · P — pause
- Menu: Up / Down + Enter, or click. Track: Left / Right or click a track row. Setup: 1 / 2 / 3 or click, Enter to race.

## Play it

Vanilla JS + Canvas 2D, no engine, no build step, no network. Serve `game/` with any static server and open `game/index.html` in desktop Chrome:

```sh
node tools/serve.mjs   # then open http://localhost:8080
```

Or open `game/index.html` directly from the file system in a browser that allows ES modules from `file:` URLs.

Seeded and deterministic: `?seed=N` fixes the AI spread, the weather and the grid, and `SAME SEED` replays the same race. The four screenshots in `screenshots/` are real renders of the game's own code (`?shot=cover|menu|choice|end&seed=20261203`), staged by `game/src/shots.js`.

## Structure

```
main.ts                  — entry point (Node 22): copies game/ + screenshots/, writes dossier.json
game/index.html          — page, canvas, minimal HUD DOM
game/src/config.js       — tuning + content tables (tracks, cars, corners, setups, feats, weather)
game/src/random.js       — seeded RNG
game/src/track.js        — circuit spline from a data table, arc table, corners, boost pads
game/src/car.js          — car state + player physics (accel/brake/steer/drift)
game/src/ai.js           — 9 AI drivers on the racing line
game/src/race.js         — laps, positions, feats, collisions, race state machine
game/src/render.js       — canvas drawing: track, cars, HUD, menu, choice, results
game/src/audio.js        — original WebAudio bleeps
game/src/dialog.js       — commentator lines
game/src/input.js        — keyboard + pointer input
game/src/shots.js        — guided capture of the 4 screenshots + autopilot
game/src/main.js         — boot + fixed-timestep loop
vendor/makefun-game.ts   — make.fun library (unmodified)
```

## License

MIT — see [LICENSE](LICENSE).
