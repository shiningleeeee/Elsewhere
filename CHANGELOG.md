# Changelog

All notable changes to **Elsewhere** are documented in this file.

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
