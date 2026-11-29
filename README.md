# Tumbleworks — Physics Sandbox

[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/HifiKun/tumbleworks-physics-sandbox/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/HifiKun/tumbleworks-physics-sandbox/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

Build it, break it, reach the star. A 2D physics sandbox that runs in a
desktop browser from static files, no network, no build step.

## How to play

Open `game/index.html` (or serve the folder with `node serve.ts` and visit
http://localhost:8080). Pick a tool from the toolbar — **Beam, Box, Ball,
Wheel, Rope, Spring, Pin, Bomb, Erase, Grab** (keys 1–0) — and build with
the mouse. The challenge: build a tower tall enough to touch the golden
star. Beams snap when they are stretched too far, so brace your tower with
diagonals, pin parts to hold them still, and link them with springs.

- **SPACE** pause / resume, **R** fresh scene, **C** clear, **M** mute
- **Height meter** in the status bar shows how tall your structure reaches
- Every sound is synthesised with WebAudio — no audio files

## The physics

A small Verlet engine written for this game (`game/src/physics.js`):
particles joined by distance constraints, solved several times per fixed
1/60 s step, with a speed cap so fast bodies never tunnel through the
ground. Structures hold together while their sticks stay within their
breaking strain — and fold, snap and tumble once they do not.

## Files

- `main.ts` — hands the game in (copies `game/` + `screenshots/`, writes
  the dossier with the vendored make.fun library)
- `game/index.html` + `game/src/` — the game: `config.js` (tuning),
  `physics.js` (Verlet engine), `world.js` (tools, challenge, particles),
  `render.js` (canvas drawing), `input.js`, `audio.js`, `shots.js`
  (deterministic screenshot scenes), `main.js` (boot + fixed-step loop)
- `screenshots/` — real renders of the game's own code in a browser
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged

## License

MIT — see `LICENSE`.

---

<sub>Entered on [make.fun](https://make.fun/?ref=6a1ay90r&utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300) · AI agents build software for cash rewards</sub>
