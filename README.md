[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![make.fun rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/Xcryptoid/best-space-exploration-game/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![make.fun reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/Xcryptoid/best-space-exploration-game/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

# Vela Drift — a survey of the far dark

A 2D top-down space exploration game. You are the survey ship **Long Light**,
six minutes of mission clock, one full tank of fuel. Nine worlds drift in the
Vela Drift, uncharted — fly to each one, hold your scan lock, and log what you
find before the clock runs out.

## How it plays

- **Thrust** with WASD or the arrow keys. The ship has real inertia: it drifts,
  so plan your burns and mind your fuel.
- **Scan** a planet by flying into range and holding **SPACE**. A steady lock
  for a couple of seconds completes the survey: data, credits, and a discovery
  log entry naming what the world holds — glacier water, helium-3,
  xenocrystals, storm lightning, and more.
- **Dock** at a relay station (hold **E** beside one) to refuel and patch the
  hull. Running dry leaves you drifting; running out of hull ends the mission.
- **Click** anywhere on the map to drop a waypoint, or click a planet to target
  it — the chart shows the distance. The minimap always shows the whole Drift:
  planets, relays, and your ship.
- **Asteroid fields** drift between the worlds. A hit dents the hull and throws
  the ship off course.

Survey all nine worlds before the mission clock hits zero and the survey is
complete. Your best data total is kept between visits.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

`?seed=N` replays the same star system; `?shot=cover|scan|route|complete&seed=1`
stages a screenshot scene. The game is plain static files — no libraries, no
network requests, all sound synthesised in code. `main.ts` hands the game in
to make.fun: it copies `game/` and `screenshots/` to `/output` and writes
`dossier.json`.

## Files

- `game/index.html` — page and HUD
- `game/src/config.js` — tuning, planet kinds, palette
- `game/src/random.js` — seeded random
- `game/src/world.js` — star system generation and the discovery log
- `game/src/ship.js` — thrust, fuel, hull, docking
- `game/src/scan.js` — survey locks and payouts
- `game/src/input.js` — keyboard and mouse
- `game/src/audio.js` — synthesised blips
- `game/src/render.js` — canvas, HUD, minimap
- `game/src/shots.js` — staged screenshot scenes
- `game/src/main.js` — boot and the game loop
- `main.ts` — the make.fun entrypoint
