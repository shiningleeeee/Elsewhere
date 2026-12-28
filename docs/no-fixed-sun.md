# No Fixed Sun — Simulation, Climate & Rendering Reference

This document details the numerical model, simplified climate approximation, dual-camera projection, playback synchronization, and known limitations of **No Fixed Sun（无定之日）** (Engine `v2.6`, shipped in Elsewhere `v1.7.3`).

---

## 1. Gravitational Dynamics (`bridge/no-fixed-sun/free.js`)

### Units & Physical Model

- **Units**: Astronomical Units (`AU`), solar masses (`M☉`), and Earth days (`d`), with Gaussian gravitational constant $G = 0.0002959122082855911\ \mathrm{AU}^3\ M_\odot^{-1}\ \mathrm{d}^{-2}$.
- **Bodies**: Three gravitating main-sequence stars (`mass ∈ [0.62, 1.34] M☉`, luminosity $L \propto M^{3.85}$, radius $R \propto M^{0.8} R_\odot$) plus one massless terrestrial test planet (`j = 3`). Because the planet is treated as a restricted test particle, the three-star subsystem forms an autonomous Newtonian three-body problem conserving 3-star linear momentum, center of mass, angular momentum, and mechanical energy.
- **Initial Conditions**: Each seed deterministically generates a hierarchical inner binary plus an incoming host star carrying the planet in a near-circular orbit scaled to $\sqrt{L_2}$. The seed determines initial conditions only—there are no scripted trajectories or forced return-to-center constraints.

### Close-Range Gravity Softening (`W₂` Cubic Spline)

Prior to `v1.7.1`, `free.js` contained a piecewise linear transition factor that climbed to $4\times$ Newtonian gravity at the inner side of $r = 2.4\,r_{\mathrm{as}}$ before dropping discontinuously to $1\times$ outside it.

Starting in `v1.7.1`, pairwise gravity uses the **compact-support Monaghan–Lattanzio / Hernquist & Katz (1989) / Springel (2005) cubic-spline kernel ($W_2$)** with support radius $h_s$:

- **Star–Star pairs**: $h_s = 0.040\ \mathrm{AU}$ (Plummer-equivalent $\varepsilon = h_s / 2.8 \approx 0.0143\ \mathrm{AU}$).
- **Planet–Star pairs**: $h_s = 0.030\ \mathrm{AU}$ ($\varepsilon \approx 0.0107\ \mathrm{AU}$), strictly inside the planetary tidal disruption threshold ($0.032\ \mathrm{AU}$), so **all surviving planetary motion outside the Roche threshold experiences exact unsoftened $1/r^2$ Newtonian gravity**.

For normalized radius $u = r / h_s$, the force factor $g(u) / h_s^3$ (where $\mathbf{a} \propto g(u)\,h_s^{-3}\,\mathbf{r}$) and matching dimensionless potential $W_2(u)$ (where $U_{ij} = G m_i m_j W_2(u) / h_s$) are:

- **$r \ge h_s$ ($u \ge 1$)**: exact Newtonian gravity,
  $$g(u) = \frac{1}{u^3}, \qquad W_2(u) = -\frac{1}{u}.$$
- **$0 \le u < 0.5$**:
  $$g(u) = \frac{32}{3} - \frac{192}{5}u^2 + 32u^3, \qquad W_2(u) = \frac{16}{3}u^2 - \frac{48}{5}u^4 + \frac{32}{5}u^5 - \frac{14}{5}.$$
- **$0.5 \le u < 1$**:
  $$g(u) = \frac{64}{3} - 48u + \frac{192}{5}u^2 - \frac{32}{3}u^3 - \frac{1}{15u^3},$$
  $$W_2(u) = \frac{32}{3}u^2 - 16u^3 + \frac{48}{5}u^4 - \frac{32}{15}u^5 - \frac{16}{5} + \frac{1}{15u}.$$

**Properties verified numerically**:
1. Exact $1/r^2$ gravity for all $r \ge h_s$ (zero long-range perturbation).
2. $C^1$-continuous force kernel $r^{-3}_{\mathrm{eff}}$ ($C^2$-continuous acceleration, $C^3$-continuous potential) across both knots $u = 0.5$ and $u = 1.0$.
3. Non-negative enclosed mass density guarantees $0 \le F_{\mathrm{soft}} / F_{\mathrm{Newton}} \le 1$ monotonically everywhere—no non-physical force amplification is possible.
4. Finite and smooth at $r \to 0$ ($g(0) = 32/3$, $W_2(0) = -14/5$).

### Integrator & Collision Detection

- **Integrator**: 4th-order symplectic Yoshida (1990) composition (4 drifts, 3 kicks) combined with a pairwise dynamical step-size limiter `safeStep(s)` floored at $h_{\min} = 0.002\ \mathrm{d}$ (~3 minutes).
- **Symplectic Caveat**: Variable step sizes break exact shadow-Hamiltonian symplecticity over arbitrarily long timescales (Hairer, Lubich & Wanner 2006), trading exact fixed-step symplectic preservation for strong close-encounter stability. Empirically across 24 random seeds (3,240 simulated days each), relative 3-star energy drift stays within median $2.6 \times 10^{-7}$ and worst-case $1.9 \times 10^{-6}$, angular momentum within $8.6 \times 10^{-13}$, and short-term 120-day positions agree with a fixed $h = 0.002\ \mathrm{d}$ reference integrator to $< 1.1 \times 10^{-7}\ \mathrm{AU}$.
- **Collision & Tidal Disruption Checks**: Evaluated only at completed physical step endpoints (never during Yoshida's intermediate backward substep $W_0 = -1.7024 < 0$):
  - Physical contact: $r \le R_i + R_j$ (`stars` or `planet`).
  - Planetary tidal disruption (`roche`): scaled artistic/astrophysical threshold $r \le 0.032\ \mathrm{AU}$.

---

## 2. Simplified Climate & Civilization Model (`bridge/no-fixed-sun/epoch.js`)

To keep the distinction between physics and artistic design explicit:

- **Physical Input**: Total bolometric irradiance ratio $F / F_\oplus = \sum_{i=1}^{3} L_i / \max(r_{ip}^2, (R_i + R_p)^2)$ in units of Earth's solar constant ($1361\ \mathrm{W\ m^{-2}}$).
- **Simplified Climate Approximation** (not a 3D atmospheric or ocean circulation model):
  - Gray-body Stefan–Boltzmann equilibrium temperature with base Bond albedo $\alpha_0 = 0.30$ and a simplified $+33\ \mathrm{K}$ Earth-like greenhouse offset so $F/F_\oplus = 1$ yields $\approx +14.6^\circ\mathrm{C}$.
  - Below $0^\circ\mathrm{C}$, albedo ramps linearly from $0.30$ to $0.58$ over a $24^\circ\mathrm{C}$ cooling span (simplified snow/ice-albedo feedback) while partially weakening the greenhouse term.
  - Surface temperature relaxes toward equilibrium exponentially with a 14-day thermal lag ($\tau = 14\ \mathrm{d}$).
- **Artistic Civilization State Machine**:
  - Classifies astronomical eras (`恒纪元`, `乱纪元`, `巨日/双日/三日凌空`, `飞星/双飞星/三飞星`) and hydration state (`浸泡` within $[-45^\circ\mathrm{C}, +65^\circ\mathrm{C}]$, `脱水` outside).
  - **Structured Outcomes** (`e.outcome`): Explicitly separates `'active'`, confirmed `'extinct'` (collision, Roche tidal disruption, sustained extreme heat $> 95^\circ\mathrm{C}$ or freeze $< -62^\circ\mathrm{C}$, or rogue planet flung $> 16\ \mathrm{AU}$ from all three stars), `'escaped_alive'` (sustained hyperbolic escape with a gravitationally bound living planet), `'dissolved_binary'` (sustained hyperbolic escape of a third star while the planet remains bound to the inner binary), and `'observation_ended'` (extreme bound excursion $> 120\ \mathrm{AU}$ sustained $> 1,800\ \mathrm{d}$, never labeled as physical escape or death).
  - **Physical Escape Criteria (Approximation Notes)**: A star $k$ is classified as hyperbolically escaping only when it is separated from **both** remaining stars by $> 26\ \mathrm{AU}$, moving outward ($\dot{r} > 0$) with positive relative two-body energy ($E_{\mathrm{rel}} > 0$) against a genuinely bound, compact inner pair ($E_{\mathrm{pair}} < 0$, $d_{ab} < 0.35\,r$), sustained continuously for $30\ \mathrm{d}$ of hysteresis. Planetary co-escape (`escaped_alive`) additionally requires a negative planet–star two-body energy ($e_{pk} < 0$, $r_{pk} < 5\ \mathrm{AU}$, $a_{pk} < 6.5\ \mathrm{AU}$). Note that in chaotic three-body dynamics, finite-time two-body energy against the binary center of mass is a practical numerical criterion rather than a formal proof of escape to $t \to \infty$, though the $30\ \mathrm{d}$ hysteresis and small tidal ratio $(d_{ab}/r)^3 < 4.3\%$ make reversal extremely rare.
  - **Chronicle Counters**: Separately maintains `number` (`observedCivilizationsCount`), `extinctCount`, `survivedCount`, `transitionCount`, `endedCount`, trailing 12 `records`, and `best` (`longestObservedRecord` with explicit `observedDays` and `outcome`).

---

## 3. Dual-Camera Rendering (`home.js`, `pass.js`, `paint.js`, `lens.cjs`)

Both wallpapers are rendered from the same sequence of simulation snapshots at `1920×1080` using pure CSS `@keyframes` (zero SMIL) and native `@media (prefers-reduced-motion: reduce)` fallbacks:

- **Home (`home.js`)**: Uniform orthographic projection inclined to the orbital plane, framing bodies in the upper `8%–37%` high-visibility region above Antigravity's native vertical fade mask. When a distant bound star swings beyond `12–22 AU` from the planet/host cluster, framing smoothly weights toward the active inner cluster while softly clamping the outlier near the observatory perimeter so orbital motion remains legible without altering the physics. Orbital trails use Catmull–Rom cubic Bézier splines split strictly per civilization and gated with `steps(1, end)` so rebirth boundaries never draw cross-civilization jump lines.
- **Chat (`pass.js`, `surface.js`, `compact-sky.cjs`)**:
  - Places a close-up blue planet in the left port window while tracking initial host star $\gamma$.
  - Companion stars $\alpha$ and $\beta$ are projected onto a local tangent plane around $\gamma$ from their real 3D relative directions (`companions()`), organically producing double or triple sunrises when geometry aligns. Field of view, apparent stellar radii, and limb glare are artistically scaled for legibility inside the narrow port window.
  - On **confirmed extinction** (`outcome === 'extinct'`), night-side city lights retain their pre-extinction brightness (`portLight`) and fade progressively across four latitude bands (`belt0`–`belt3`, ~4.6 s) reusing one embedded texture via `<use>`, while the expanding radio echo circle stays anchored at its first demise sky projection (`portEcho` / `originXY`).
  - On **surviving departure** (`escaped_alive`, `dissolved_binary`, `observation_ended`), the planet keeps its blue ocean glow and warm night-side city lights with zero blackout and no extinction radio echo while the scene calmly fades out toward the next triple-star system.
  - **Size Budget Guard (`lens.cjs`)**: Hard-capped at `512 KiB` (`524,288 B`). If a Chat SVG exceeds `508,000 B`, `lens.cjs` compacts the Milky Way raster layer (`smallSky(seed, 105000)`) before ever falling back to vector foreground stars.

---

## 4. Playback Sync, Pause & Persistence (`mcp_server.cjs`)

Because Antigravity's `<img src="data:image/svg+xml,...">` wallpaper rendering does not expose a live host animation clock back to MCP servers, Engine `v2.6` explicitly separates three states:

1. **Simulation State (`engine.sim`)**: The solver positioned at the end of the currently published `75–180 s` segment, ready to compute the next segment cleanly.
2. **Playback State (`engine.timeline`, `segPublishedAtMs`)**: Per-second metadata recorded while building the active segment. `no_fixed_sun_status` indexes into this timeline by elapsed wall-clock time since publication (`wall-clock-estimate-from-publish`), preventing future segment-end demises from being spoiled early.
3. **Persisted State (`$PLUGIN_DATA/no-fixed-sun-universe.json`, schema `v4`, backward-compatible with `v2` & `v3`)**: On clean shutdown or pause, the server deterministically replays from `segStartEpoch` to the current playback second and persists that exact state.

**Idempotent Pause & Resume**:
- `no_fixed_sun_pause` is strictly idempotent (no-op when already paused): reconstructs the exact current playback moment, publishes zero-`@keyframes` static Home and Chat SVG snapshots so both wallpapers visually freeze, and persists `paused: true`.
- `no_fixed_sun_resume` is strictly idempotent (no-op when already running): restarts live segments from the exact frozen physical state without skipping ahead, rolling back cleanly if rendering or file writes fail.

---

## 5. Single Source of Truth for the Standalone Preview

`bridge/no-fixed-sun/No-Fixed-Sun-Sightline.html` is built directly from `free.js`, `sky.js`, `epoch.js`, `paint.js`, `surface.js`, `home.js`, and `pass.js` via:

```bash
node bridge/no-fixed-sun/build-preview.cjs
node bridge/no-fixed-sun/build-preview.cjs --check
node --test tests/*.cjs
```

This ensures the local browser preview and the live Antigravity plugin share identical physics, climate, and projection logic, and verifies idempotent playback controls, escape classification, and orbital conservation in isolated temporary directories.

---

## 6. Known Limitations

- **Playback Clock Tolerance**: While running, `no_fixed_sun_status` estimates playback position from publish wall-clock time; Chromium decode latency or tab/window switches can introduce roughly `±1–2 s` of phase offset between Home, Chat, and status output.
- **Host SVG Swap Decode**: Antigravity swaps `wallpapers.home` / `wallpapers.chat` without cross-fading pre-decoded images. Segments are therefore kept long (`75–180 s`) and bookended by a brief display-only dark-sky fade (`scene = 0`) aligned with civilization-rebirth seams whenever possible, reducing visible flashes without guaranteeing zero flicker across all GPU drivers.
- **CPU Footprint**: Pure CSS `@keyframes` SVGs animate smoothly in headless Chromium testing (~`67.5%` of one core at unthrottled `1920×1080` on the reference test machine; ~`+10.9%` of one core over `v2.3` due to companion suns and 4-band city clips). Actual frame pacing depends on host hardware, display scaling, and OS animation settings (`prefers-reduced-motion: reduce` disables animation cleanly).
