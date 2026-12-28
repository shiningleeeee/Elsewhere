# No Fixed Sun（无定之日）· Live Simulation Engine (`v2.6`)

> *Three suns. A fragile world. No promise of tomorrow.*

## Automatic Operation inside Antigravity

When **Elsewhere** is enabled, Antigravity launches `mcp_server.cjs` via its bundled `agy-node` runtime (`mcp_config.json` → `mcpServers.no_fixed_sun`, exposed at runtime as `elsewhere_no_fixed_sun`). No separate Node.js, Python, or terminal window is required.

- **Physics (`free.js`)**: 4th-order symplectic Yoshida (1990) integrator with compact-support Hernquist–Katz / Springel W₂ cubic-spline softening (`h_s = 0.040 AU` star–star, `0.030 AU` planet–star) and completed-step collision / Roche tidal disruption checks.
- **Climate, Escape & Chronicle (`epoch.js`)**: Multi-star inverse-square irradiance, simplified gray-body Stefan–Boltzmann temperature estimate (`℃`) with ice-albedo ramp and 14-day thermal lag, Three-Body eras (`恒纪元` / `乱纪元` / `凌空` / `飞星`), `浸泡 / 脱水` resilience, structured outcome separation (`active`, `extinct`, `escaped_alive`, `dissolved_binary`, `observation_ended`), and separate counters for confirmed extinctions, escaped survivors, and observation transitions.
- **Dual Cameras (`home.js`, `pass.js`, `paint.js`, `surface.js`, `compact-sky.cjs`, `lens.cjs`)**:
  - **Home**: Upper cosmic observatory (`8%–37%` height) framed above Antigravity's vertical fade mask with smooth active-cluster focus weighting for distant bound orbits and isolated per-civilization Catmull–Rom Bézier trails.
  - **Chat**: Low-orbit portside blue planet with 3D tangent-plane companion sun projection, 4-band regional city-light extinction & anchored radio echo on confirmed extinction (while preserving warm city lights & blue glow on surviving departures), clear central reading space, and a synchronized lower-right miniature star chart.
- **Idempotent Controls & Playback Sync (`mcp_server.cjs`)**: Streams `75–180 s` pure CSS `@keyframes` segments (`<= 512 KiB`) staged off-tree in `$PLUGIN_DATA/.staging/`, synchronizes `no_fixed_sun_status` to wall-clock playback elapsed time, freezes both wallpapers to zero-`@keyframes` static snapshots on `no_fixed_sun_pause`, and guarantees idempotent `pause`/`resume` with publish-failure rollback.

## Standalone Local Browser Preview

Open `No-Fixed-Sun-Sightline.html` locally in any modern browser to explore both **Home** and **Chat** perspectives interactively at 60 fps.

To rebuild or verify that `No-Fixed-Sun-Sightline.html` matches the canonical source modules verbatim:

```bash
node bridge/no-fixed-sun/build-preview.cjs
node bridge/no-fixed-sun/build-preview.cjs --check
node --test tests/*.cjs
```

For full mathematical formulas, verification metrics, and known limitations, see [`docs/no-fixed-sun.md`](../../docs/no-fixed-sun.md).
