[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/bright-otter-20/pitchflare-soccer/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/bright-otter-20/pitchflare-soccer/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

# PITCHFLARE — 5v5 Floodlight Arcade Soccer

A complete, original arcade soccer game for the make.fun
`best-soccer-game-20261207-1600` bounty. Static files only: open
`game/index.html` in desktop Chrome and play offline — no network, no build.

## The match

**SOLARIS FC** (red-orange, you) vs **CRYO UNITED** (ice blue). 5v5, one
2:00 half, first to bragging rights. Kick off, work the ball upfield, and
beat the keeper — or grind out a draw and take it to the full-time card.

## Controls

| Input | Action |
| --- | --- |
| WASD / arrow keys | Move your #9 |
| Shift (hold) | Sprint — drains BOOST, refills when you ease off |
| Space (hold + release) | Charge and fire a shot (longer hold = harder, up to 114+ km/h) |
| Space (no ball) | Slide tackle — win it back clean or foul the move |
| Click the pitch | Pass to the teammate nearest the click |
| Enter / click KICK OFF | Start the match |
| Click a difficulty capsule | ROOKIE / PRO / LEGEND |

## What is in the game

- **Real match flow** — kickoff, live 2:00 clock, goal celebrations with
  hit-stop, camera punch-in and confetti, kickoff resets, full-time whistle
  and a glass stats card (possession / shots / on target / tackles).
- **Teammate + opponent AI** — support runs, pressing, passing lanes,
  shooting from range, and a goalkeeper who patrols the line and dives at
  fast shots.
- **Feel** — sprint stamina, shot-charge ring, flame-trailed shots, ball
  lift on struck balls, slide tackles with kicked-up turf, crowd sparkle
  under four floodlight cones.
- **Broadcast look** — skewed score bug with a draining match-progress
  line, 140×90 tactical radar, BOOST bar, diagonal GOAL! banner with the
  scorer and shot speed, hexagon crests (sun vs bolt).

## Files

- `game/index.html` — the page; `game/src/` holds the game, one job per file:
  `config.js` (colours/pitch/teams), `rng.js`, `state.js` (match state),
  `input.js`, `ai.js` (team + keeper brains), `physics.js` (ball, shots,
  tackles, the phase-guarded goal check), `render.js` (all canvas art + HUD),
  `world.js` (phase machine + player controls), `shots.js` (screenshot
  staging), `main.js` (boot + loop).
- `screenshots/` — 4 real renders of this code in headless Chrome:
  title, shot on goal, GOAL! banner, full-time VICTORY card.
- `tools/shoot.mjs` — the CDP screenshot tool (Node stdlib only).
- `shots.json` — the scene list the tool shoots.
- `main.ts` — the make.fun hand-in program (copies `game/` +
  `screenshots/` and writes `dossier.json`).

## Play it

```sh
node serve.ts        # then open http://localhost:8080
```

## Screenshots

```sh
node tools/shoot.mjs   # stages ?shot= scenes and captures screenshots/
```

## Verify the hand-in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## License

MIT — see `LICENSE`.
