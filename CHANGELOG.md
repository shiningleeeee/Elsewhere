# Changelog

All notable changes to **Elsewhere** are documented in this file.

## [1.9.0] - 2026-12-30

### Added

- **Nevermore (永不复焉)** joins Elsewhere as its sixth theme (**Dark mode only**), inspired by Edgar Allan Poe's *The Raven*.
  - **Home (`assets/nevermore/home-dark.webp`)**: An 11-second, 190-frame, `1920×1080` single-play Animated WebP (`3.15 MiB`, `ANIM loop = 1`) following a feathered raven from a foggy Victorian street past an amber study window, through the carved garnet rose window, to rest on the inner stone sill—with a subtle `280 ms` delayed near-wing shadow on the upper-right fluted columns before settling cleanly onto the final resting still.
  - **Chat (`assets/nevermore/chat-dark.webp` + `assets/nevermore/chat-column-dark.svg`)**: A static `1920×1080` inset composition (`134 KiB`) that keeps the perched raven intact across wide, `4:3`, narrow-split, and open right-panel viewports, paired with a `583 B` feathered reading-column backing and charcoal/aged-lead/garnet dark palette (`>= 4.5:1` prose/link/code contrast, `>= 3.0:1` control borders).
  - **Zero runtime overhead**: Uses local WebP and SVG assets only—adds no scripts, MCP servers, or background processes.

## [1.8.1] - 2026-12-30

### Improved

- **A Crossing in Ink (墨渡) Home Exit Pacing (`assets/a-crossing-in-ink/home-light.webp`)**: Refined the boat's departure so it maintains its heading, decelerates naturally as the ferryman rests the oar, and fades gradually into the river mist—reflection, wake, and hull in turn—instead of accelerating toward the horizon. Preserves the opening rain, camera rise, final ink drop, 36-second single-play runtime (`641` frames, `3.99 MiB`, `1280×720`, `loop = 1`), and static 4K Chat wallpaper unchanged.

## [1.8.0] - 2026-12-29

### Added

- **A Crossing in Ink (墨渡)** brings Chinese ink wash to Elsewhere in Light mode. A 36-second Home animation plays once and settles on the last ripple. The static 4K Chat wallpaper keeps the boat in view and leaves the center open for reading.
- The gallery includes both stills and a link to the full Home animation. A Crossing in Ink uses local WebP files and adds no scripts or background processes.

## [1.7.3] - 2026-12-28

Stability & physics hotfix making playback controls strictly idempotent and cleanly separating physical stellar escape, camera framing, and civilization extinction.

### Fixed
- **Idempotent Pause & Resume (`mcp_server.cjs`, Engine `v2.6`)**: Calling `no_fixed_sun_resume` while already running (or `no_fixed_sun_pause` while already paused) now returns the current status without advancing physics, rewriting theme/SVG files, or flipping slots; added early-startup initialization guard and publish-failure state rollback.
- **Escape Classification for Distant Bound Orbits (`epoch.js`)**: Removed the unconditional `dist > 45 AU` shortcut that misclassified gravitationally bound inward-falling stars as hyperbolic escapees. Physical escape now requires isolation from both remaining stars (`> 26 AU`), outward radial velocity (`rdot > 0`), positive relative orbital energy (`E_rel > 0`), a bound inner binary (`E_pair < 0`), `30` days of continuous hysteresis, and an explicit two-body planetary binding check (`e_pk < 0`) before classifying a civilization as `escaped_alive`.
- **Surviving Civilization Visuals (`epoch.js`, `pass.js`, `home.js`, `paint.js`)**: Replaced overloaded `!!e.cause` death detection with explicit structured `outcome` states (`active`, `extinct`, `escaped_alive`, `dissolved_binary`, `observation_ended`). Civilizations alive when observation ends keep their living blue planetary glow and warm night-side city lights (zero 4-band extinction blackout, ash fade, or death radio echo) and are no longer counted as extinct.

### Improved
- **Smart Focus Camera for Distant Bound Orbits (`home.js`)**: Smoothly weights observatory framing toward the planet and its active gravitating neighbors (`<= 12–22 AU`) while gently clamping distant outliers near the viewport perimeter, keeping long-period bound orbits visibly animated without perturbing the physics.
- **Granular Civilization Outcome Tracking (`epoch.js`, `mcp_server.cjs`)**: Separated `extinctCivilizationsCount`, `survivedCivilizationsCount`, `transitionEndedCount`, `observedCivilizationsCount`, and `longestObservedRecord` (`observedDays`), with full backward-compatible migration for `v2`/`v3` universe saves.
- **Zero-Dependency Regression Suite (`tests/`)**: Added built-in `node:test` suites (`tests/resume-idempotency.cjs`, `tests/escape-classification.cjs`, `tests/physics-regression.cjs`) covering idempotency, 15 escape/camera/extinction cases (A–O), and physics/asset invariants.

## [1.7.2] - 2026-12-28

### Fixed
- **Hyperbolic Three-Body Dissolution Camera Stall (`epoch.js`)**: Detected genuine hyperbolic three-body disintegration when one star becomes gravitationally unbound from the remaining pair (`E_rel > 0`, receding past `26 AU` from both remaining stars, or extreme separation `> 45 AU`). Previously, a star carrying a habitable planet onto a permanent escape trajectory would drift thousands of AU away and zoom the observatory camera out until all bodies appeared frozen on screen. Escaped habitable systems are now recorded as rare survivor epochs (`脱离三体引力 · 驶入单星恒纪元`) before the observatory transitions cleanly to the next triple-star system.
- **Standalone Preview Sync**: Rebuilt `bridge/no-fixed-sun/No-Fixed-Sun-Sightline.html` from canonical modules via `build-preview.cjs`.

### Docs
- Added zero-network release subscription guidance (**Watch → Custom → Releases**) and optional Antigravity CLI install command in `README.md`.

## [1.7.1] - 2026-12-28

Quality & refinement release focusing on naming consistency, gravitational simulation accuracy, playback/pause synchronization, and documentation clarity.

### Fixed
- **Theme 03 Naming Consistency**: Migrated `assets/where-light-ends/` and `themes/where-light-ends-{light,dark}.json` to `assets/the-sea-above-us/` and `themes/the-sea-above-us-{light,dark}.json` (with matching `the-sea-above-us-{light,dark}` IDs and wallpaper paths).
  - *Upgrade note*: If you previously selected **The Sea Above Us** in `v1.7.0` and the preset falls back after upgrading, re-select **The Sea Above Us** under **Settings → Appearance → Preset** (or click **Apply** on **Elsewhere**).
- **Legacy Internal Names**: Removed residual `Afterlight`, `Last Light`, and obsolete module globals (`AfterPhysics`, `AfterEpoch`), standardizing on `NoFixedSunPhysics` and `NoFixedSunEpoch` while maintaining full backward compatibility with existing universe saves.
- **Close-Range Gravity Discontinuity (`free.js`)**: Replaced the piecewise linear softening factor (which spiked to `4×` Newtonian gravity inside `0.108 AU` / `0.0576 AU` before dropping discontinuously to `1×`) with the compact-support Hernquist–Katz (1989) / Springel (2005) W₂ cubic-spline kernel (`h_s = 0.040 AU` star–star, `0.030 AU` planet–star), reducing 24-seed 3-body relative energy drift from median `68.6%` (max `11,920%`) to median `2.6 × 10⁻⁷` (max `1.9 × 10⁻⁶`).
- **Completed-Step Collision Checks (`free.js`)**: Deferred physical contact and Roche tidal disruption checks to completed Yoshida-4 steps so negative intermediate substeps (`W₀ < 0`) cannot trigger false positives.
- **Playback State Synchronization (`mcp_server.cjs`, Engine `v2.5`)**: Separated simulation state, wall-clock playback estimate, and persisted state so `no_fixed_sun_status` reports the currently playing civilization/era/temperature instead of jumping ahead to the end of the pre-rendered `75–180 s` segment.
- **True Visual Pause & Exact-Moment Resume (`mcp_server.cjs`)**: `no_fixed_sun_pause` now renders zero-`@keyframes` static Home and Chat snapshots at the current playback moment and persists that exact state; `no_fixed_sun_resume` continues from the same physical moment without skipping ahead.
- **Unbounded Civilization History Counter (`epoch.js`, `mcp_server.cjs`)**: Added `endedCount` (with automatic migration for `v2` universe saves) so `pastCivilizationsCount` accurately reflects total ended civilizations beyond the 12-entry trailing `records` buffer.
- **README Fixes**: Corrected the Antigravity homepage link (`https://antigravity.google`), accurate `mcpServers.no_fixed_sun` vs runtime `elsewhere_no_fixed_sun` naming, safe Git update instructions that protect custom user palette edits, and local-browser guidance for standalone HTML previews.

### Changed
- **Single Physics Source for Standalone Preview**: Consolidated obsolete divergent previews (`No-Fixed-Sun-Live.html`, `No-Fixed-Sun-Views.html`) into the single canonical `bridge/no-fixed-sun/No-Fixed-Sun-Sightline.html`, synced verbatim from core modules via `bridge/no-fixed-sun/build-preview.cjs`.
- **Redesigned GitHub Showcase**: Refactored `README.md` into a visual-first gallery with uniform `docs/previews/` stills (Home & Chat, Light & Dark) for all four themes plus real-engine accelerated animated WebP captures of **No Fixed Sun**; moved deep engineering notes to `docs/architecture.md` and `docs/no-fixed-sun.md`.

## [1.7.0] - 2026-12-27

- Initial public GitHub release.
- Included four themes: **Silent Orbit**, **The Shape of Wind**, **The Sea Above Us**, and **No Fixed Sun**.
- Introduced dual-camera live three-body simulation for **No Fixed Sun** (`agy-node` MCP server, true 3D tangent-plane multi-sun sightline, 4-band regional city-light extinction, and isolated per-civilization orbital trails).
