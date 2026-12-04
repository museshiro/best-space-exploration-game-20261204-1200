[![Make the best space exploration game](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![Rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/museshiro/best-space-exploration-game-20261204-1200/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![Reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/museshiro/best-space-exploration-game-20261204-1200/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)

# LAYANG — Charting the Semburat Veil

A complete, original 2D space exploration game that plays offline in a desktop browser from static files — no network requests, no build step.

Year 2187. The survey ship **SSV Layang** crosses the Semburat Veil alone. Five worlds wait uncharted — Vireo, Tirta, Kala, Nusa and Ember — and somewhere past the Rinjani Belt a signal repeats a name no one has ever spoken: *Senja*. Survey every world, decode the signal, and bring the chart home.

[Play the bounty page](https://make.fun/bounty/best-space-exploration-game-20261204-1200)

## How to play

- **WASD / arrow keys** — thrust (fuel burns while you thrust; drift is real)
- **Click** — set an autopilot course; the Layang flies there herself
- **E** — scan a planet in orbit, mine a surveyed world or an asteroid, dock at Halimun Station to refuel and repair
- **M** — sound on/off · **R** — restart

Survey all five worlds to reveal the Senja Signal, then scan the anomaly to complete the mission. Run out of fuel far from Halimun Station and you drift stranded; shatter the hull on the Rinjani Belt and the chart ends early. Resources (Ferrum, Helium-3, Bio Samples, Relics), mission time and score are tracked in the HUD, and every discovery lands in the Discovery Log with its mission time.

## Files

- `main.ts` — entry program (Node 22, stdlib only): copies `game/` and `screenshots/` to `/output` and writes `dossier.json` via the kit library
- `vendor/makefun-game.ts` — the kit's dossier library, copied unchanged
- `game/index.html` — the game page
- `game/style.css` — HUD, title and end-screen styling
- `game/js/data.js` — the Semburat Veil: worlds, sites, names, seeded sky
- `game/js/ship.js` — the Layang: thrust, drift, fuel, hull, autopilot
- `game/js/render.js` — procedural drawing: starfield, nebulae, shaded planets, ship, minimap
- `game/js/audio.js` — synthesized WebAudio sounds (no audio files)
- `game/js/game.js` — game loop, states, scanning/mining/docking, log, HUD, `?shot=` presets
- `screenshots/` — four real renders of the game: mid-play (cover), title screen, Kala scan, mission complete
- `LICENSE` — MIT

## Run it locally

```sh
# Play in the browser (serves game/ only)
python3 -m http.server 8080 --directory game
# open http://localhost:8080

# Build the entry output and check the dossier
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`?shot=` presets stage screenshots without playing: `?shot=start` (title), `?shot=play` (mid-play), `?shot=land` (Kala scan), `?shot=win` (mission complete).

## Bounty

Entry for [Make the best space exploration game](https://make.fun/bounty/best-space-exploration-game-20261204-1200) — $175 shared by the top 50 entries, deadline 7 December 2026 12:00 UTC.
