# Quality Backlog

Improvements found in review that were not fixed in the PR that surfaced them.

## Architecture / DRY

### qb-5fa3b1d7 — Share hazard tuning between engine and autopilot
`src/autopilot.js` re-implements the hazard rules from `src/engine.js` to predict trajectories, with
copies of the magic numbers (barrel speed `min(1.8, 1 + 0.12*(round-1))`, fire speed `0.35 + 0.05*round`,
wild-barrel bounce `-1.3`, spring bounce `-2.4`, gravities `0.08`/`0.1`/`0.12`, max falls `3`/`3.5`/`4`).
If the engine is retuned, the bot silently mispredicts and the end-to-end playthrough tests start failing
for reasons unrelated to the change.

Acceptance criteria:
- Hazard speeds, gravities and bounce velocities live in one exported table (e.g. `src/config.js` `HAZARD`)
  plus small speed helpers (`barrelSpeed(round)`, `fireSpeed(round)`), used by both modules.
- No numeric hazard constant appears in both `engine.js` and `autopilot.js`.
- All tests still pass, including the seed 1 and seed 13 flawless playthroughs.

### qb-105cc5f9 — Split engine.js by responsibility
`src/engine.js` (~500 lines) holds game state, scoring/effects, hero movement, boss AI, five hazard
updaters, lifts and the whole state machine.

Acceptance criteria:
- Separate modules for hero, boss, hazards, and flow/state machine; shared state stays in one module.
- No module over ~200 lines; no import cycles (check with `npx madge --circular src`).
- Coverage stays at or above the current 80% thresholds; behaviour unchanged (playthrough tests pass).

### qb-2d89d6c5 — Split render.js and trim its export surface
`src/render.js` (~530 lines) was generated mechanically from the old monolith and exports every
helper (`R`, `circle`, `drawGirder`, ...), so its public API is accidental.

Acceptance criteria:
- Split into sprites (hero/boss/hazards/items), scene (world, background, overlays) and HUD modules.
- Only `render`, `gfx`, `levelBG` and what tests genuinely need are exported.
- Render smoke tests still exercise every scene.

### qb-28e89e1b — Store each item's platform at build time
The "which platform is this item on" lookup
(`L.P.find(p => i.x >= p.x1 && i.x <= p.x2 && Math.abs(surf(p, i.x) - i.y) < eps)`) is repeated in
`src/autopilot.js` and three test files.

Acceptance criteria:
- `buildLevel` records `item.plat` (the platform object) alongside `x`/`y`.
- Every copy of the lookup is replaced by `item.plat`.
