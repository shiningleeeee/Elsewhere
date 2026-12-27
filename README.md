<div align="center">

<img src="assets/logo.svg" alt="Elsewhere Logo" width="76" />

# Elsewhere

**Stay here. Be elsewhere.**
*身在此处，心在别处。*

A standalone [Antigravity](https://github.com/shiningleeeee/elsewhere) UI theme plugin pairing monumental natural photography and a live Newtonian three-body simulation with quiet, WCAG AA–verified workspaces.

*Vast nature, small life, quiet workspace.*

</div>

---

## Showcase

Each theme pairs dedicated **Home** and **Chat** compositions tailored to Antigravity's native vertical fade mask, sidebar hierarchy, and central reading column (`>= 4.5:1` WCAG AA contrast for body text and code).

### 01 · Silent Orbit（静默轨道）
*Cosmos, glaciers, solitude, and exploration.*

| Dark (Home) | Light (Home) |
| :---: | :---: |
| <img src="assets/silent-orbit/home-dark.webp" alt="Silent Orbit Dark" width="420" /> | <img src="assets/silent-orbit/home-light.webp" alt="Silent Orbit Light" width="420" /> |

- **Light**: Dawn glacial mist (`#E5EBF2`), deep Nordic rock-blue ink (`#172C42`), glacier sapphire primary (`#214F74`), reserving warm vermilion solely for the lone mountaineer.
- **Dark**: Polar-night marine blue (`#07121E`), observatory slate sidebar (`#0D1928`), moonlit ice-silver text (`#DFEAF7`), pale ice-blue primary (`#9AC8EF`).
- **Modes**: Light & Dark (`assets/silent-orbit/{home,chat}-{light,dark}.webp`).

---

### 02 · The Shape of Wind（风的形状）
*You cannot see the wind, only what it touches. — Meadow, moonlight, mist, and freedom.*

| Dark (Home) | Light (Home) |
| :---: | :---: |
| <img src="assets/the-shape-of-wind/home-dark.webp" alt="The Shape of Wind Dark" width="420" /> | <img src="assets/the-shape-of-wind/home-light.webp" alt="The Shape of Wind Light" width="420" /> |

- **Light**: Cool morning mist (`#E9F3F5`), misty teal-slate sidebar (`#DCEBEA`), crisp mist-white cards (`#F1F8FC`), deep slate-teal ink (`#203940`), fjord-teal primary (`#286573`).
- **Dark**: Nocturnal mist-slate (`#0A171C`), lifted dark teal sidebar (`#102126`), sculpted dark mist cards (`#162D37`), silver-mist text (`#E1EDF1`), luminous mist-aqua primary (`#91CBD6`).
- **Modes**: Light & Dark (`assets/the-shape-of-wind/{home,chat}-{light,dark}.webp`).

---

### 03 · The Sea Above Us（悬海）
*Inverted ocean sky, wading salt flat, distant whale, silver fish, and a quiet lantern on the rocks.*

| Dark (Home) | Light (Home) |
| :---: | :---: |
| <img src="assets/where-light-ends/home-dark.webp" alt="The Sea Above Us Dark" width="420" /> | <img src="assets/where-light-ends/home-light.webp" alt="The Sea Above Us Light" width="420" /> |

- **Light**: Salt-flat horizon blue (`#E2EFF7`), airy mist sidebar (`#D7E7F2`), porcelain-mist cards (`#F7FBFE`), deep abyssal ink (`#0C2034`), ocean-teal primary (`#075A72`).
- **Dark**: Deep inverted-sea navy (`#091B32`), ocean-slate sidebar (`#0C2038`), sculpted deep marine cards (`#152E49`), crisp mist-white text (`#EDF6FF`), shallow-water cyan primary (`#8DDEEF`).
- **Modes**: Light & Dark (`assets/where-light-ends/{home,chat}-{light,dark}.webp` + feathered `chat-column-{light,dark}.svg`).

---

### 04 · No Fixed Sun（无定之日）
*No fixed sun, no certain tomorrow. — Three chaotic suns, a drifting blue world, and civilizations rising and fading in real time (Dark-only).*

| Chat · Low-Orbit Portside (Multi-Sun Sightline) | Home · Cosmic Observatory |
| :---: | :---: |
| <img src="docs/previews/no-fixed-sun-chat.webp" alt="No Fixed Sun Chat" width="420" /> | <img src="docs/previews/no-fixed-sun-home.webp" alt="No Fixed Sun Home" width="420" /> |

- **Palette**: Deep obsidian space (`#08090C`), quiet slate sidebar (`#111319`), sculpted dark cards (`#1B1D24F5`), warm starlight ivory ink (`#EEEAE2`), champagne star-gold primary (`#EFD0A5`), pale sapphire code foreground (`#C7DCEF`).
- **Automatic Unscripted Simulation (Zero External Dependencies)**:
  - Runs automatically inside Antigravity via its built-in `agy-node` runtime (`mcp_config.json` → `elsewhere_no_fixed_sun`) — no terminal, no Node.js install, and no Python required.
  - **Physics & Climate**: 4th-order symplectic integrator (`Yoshida 1990`) + Aarseth softening + Roche tidal disruption (`free.js`); real Stefan-Boltzmann surface temperature (`℃`) with Snowball-Earth ice-albedo feedback, authentic Three-Body Eras (`恒纪元` / `乱纪元` / `巨日·双日·三日凌空` / `飞星·双飞星·三飞星`), and `浸泡 / 脱水` survival dynamics (`epoch.js`).
  - **One Universe, Two Scales**:
    - **Home (`home.js`)**: Upper cosmic observatory (`8%–37%` height) framing all three suns, isolated per-civilization Catmull-Rom Bézier trails, and the living blue world above Antigravity's fade mask.
    - **Chat (`pass.js` + `surface.js` + `compact-sky.cjs` + `chat-column-dark.svg`)**: Portside close-up of the blue planet with procedural clouds, cyan limb glow, climate heat/frost tinting, and **true 3D tangent-plane multi-sun projection** (tracking host star `γ` while projecting companion stars `α` and `β` from their real 3D directions so organic double/triple sunrises emerge unscripted). When a civilization falls, night-side city lights preserve their pre-extinction brightness and extinguish progressively across four latitude bands (`~4.6 s`) while the final radio echo `r = c(t - t₀)` expands from its anchored demise origin. Center reading column (`27%–73%`) stays pure deep space (`p01 >= 13.3:1`, `median 16.7:1`).
  - **Anti-Flicker Streaming & Persistence**: Pure CSS `@keyframes` SVGs at `1920×1080` (`<= 512 KiB`, zero SMIL, native `prefers-reduced-motion: reduce`), evolving at `18` simulated days/sec in `75–180 s` continuous segments aligned to dark civilization-rebirth seams, persisting exact 3D state and civilization longevity records across restarts.
  - **Built-in Chat MCP Controls**: Ask Antigravity to inspect or control the live universe anytime via `no_fixed_sun_status`, `no_fixed_sun_new_universe`, `no_fixed_sun_pause`, and `no_fixed_sun_resume`.
- **Standalone 60fps Browser Preview**: Open [`bridge/no-fixed-sun/No-Fixed-Sun-Sightline.html`](bridge/no-fixed-sun/No-Fixed-Sun-Sightline.html) directly in any modern browser to explore multi-sun sunrises and regional blackouts interactively.

---

## Installation

Clone this repository directly into your Antigravity global plugins directory as `elsewhere`:

### macOS / Linux

```bash
git clone https://github.com/shiningleeeee/elsewhere.git ~/.gemini/config/plugins/elsewhere
```

### Windows (PowerShell)

```powershell
git clone https://github.com/shiningleeeee/elsewhere.git "$env:USERPROFILE\.gemini\config\plugins\elsewhere"
```

### Apply a Theme

1. Open Antigravity → **Customizations / Plugins** → **Elsewhere** (restart or refresh once if the newly cloned folder hasn't been indexed yet).
2. Ensure the plugin is **Enabled** (this also starts `No Fixed Sun`'s zero-dependency `agy-node` engine automatically).
3. Under **Themes**, click **Apply** on **Silent Orbit**, **The Shape of Wind**, **The Sea Above Us**, or **No Fixed Sun**.
4. Switch presets or revert to `Default` anytime under **Settings → Appearance → Preset**. Paired Light/Dark themes follow your app appearance mode automatically (**No Fixed Sun** is Dark-only).

### Updating

Because `No Fixed Sun`'s live engine updates `themes/no-fixed-sun-dark.json` at runtime to swap active SVG slots, reset that single file before pulling updates:

```bash
cd ~/.gemini/config/plugins/elsewhere
git checkout -- themes/no-fixed-sun-dark.json
git pull
```

---

## Repository Layout

```text
elsewhere/
├── plugin.json                      # Antigravity plugin manifest (v1.7.0)
├── mcp_config.json                  # Launches No Fixed Sun via built-in agy-node
├── LICENSE                          # MIT License
├── README.md
├── docs/
│   └── previews/                    # README previews for No Fixed Sun
├── assets/
│   ├── logo.svg
│   ├── silent-orbit/                # 4K WebP Home & Chat (Light + Dark)
│   ├── the-shape-of-wind/           # 4K WebP Home & Chat (Light + Dark)
│   ├── where-light-ends/            # 4K WebP Home & Chat + feathered chat-column SVGs
│   └── no-fixed-sun/                # Cold-boot v2.4 SVGs + chat-column-dark.svg
├── bridge/
│   └── no-fixed-sun/                # Yoshida-4 physics core, dual-camera renderer, MCP server & HTML companions
└── themes/
    ├── silent-orbit-light.json
    ├── silent-orbit-dark.json
    ├── the-shape-of-wind-light.json
    ├── the-shape-of-wind-dark.json
    ├── where-light-ends-light.json
    ├── where-light-ends-dark.json
    └── no-fixed-sun-dark.json
```

---

## License

[MIT](LICENSE) © 2026 [Xiang Li](https://github.com/shiningleeeee)
