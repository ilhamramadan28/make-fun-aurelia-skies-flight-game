# Aurelia Skies — Ring Runner of the Dawn Archipelago

[![make.fun bounty](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/ilhamramadan28/make-fun-aurelia-skies-flight-game/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/ilhamramadan28/make-fun-aurelia-skies-flight-game/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)

A complete, original flight game in plain static files. At dawn over a
seeded archipelago, thread **eight golden rings** weaving between green
islands, pine forests and snowcaps — then bring her home and land on the
one lit runway, PAPI lights and all.

- **Real flying feel**: bank-to-turn, energy trading between speed and
  altitude, a genuine stall with warning beep, sink-rate callouts, and a
  graded landing (silk / firm / undercarriage opinions) scored on sink,
  centreline and touchdown speed. Fast rings pay more.
- **Lit instruments**: compass tape, knots and altitude gauges, artificial
  horizon, throttle bar, target guidance arrow with range and
  climb/descend cue, plus a live minimap of rings, runway and you.
- **The world**: perspective-projected island terrain with sand, meadow,
  forest, rock and snow, dawn sun and halo, drifting clouds, contrail
  ribbons, nav lights and a blinking tail strobe.
- **Keyboard + mouse**: `← →` bank, `↑ ↓` pitch, `W / S` throttle,
  `Shift` boost, mouse steers, `P` pause, `R` restart. Synthesised
  WebAudio engine, wind, ring chimes and landing fanfare — no files,
  no network requests, no build step.

Serve `game/` with any static server and open `index.html`.
`MAKEFUN_OUTPUT_DIR=out node main.ts` writes the hand-in (game, screenshots,
dossier.json) to `out/`. Screenshot scenes: `?shot=ring|bank|runway|title`.

Source layout: `game/src/world.js` (archipelago, rings, runway),
`flight.js` (flight model, stall, landing grades), `render.js`
(projector, terrain, aeroplane, HUD), `screens.js` (title, pause,
debrief), `sound.js` (synth audio), `main.js` (input and loop).

[make.fun](https://make.fun/?ref=wa8qfxzr)
