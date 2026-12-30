<div align="center">

<br />

<img src="assets/logo.svg" alt="Elsewhere Logo" width="72" />

# Elsewhere

**Stay here. Be elsewhere.**
*身在此处，心在别处。*

<p>
A collection of atmospheric themes for <a href="https://antigravity.google">Antigravity</a>, inspired by vast landscapes, distant worlds, and the quiet beauty of being small.
</p>

<p>
<code>v1.9.0</code> &nbsp;·&nbsp; <a href="LICENSE">MIT License</a> &nbsp;·&nbsp; <a href="#installation">Installation</a> &nbsp;·&nbsp; <a href="#no-fixed-sun">Live Three-Body Simulation</a> &nbsp;·&nbsp; <a href="#a-crossing-in-ink">A Crossing in Ink 墨渡</a> &nbsp;·&nbsp; <a href="#nevermore">Nevermore 永不复焉</a> &nbsp;·&nbsp; <a href="CHANGELOG.md">Changelog</a>
</p>

<br />

</div>

---

## Theme Collection

Every theme pairs dedicated **Home** and **Chat** compositions designed around Antigravity's native vertical fade mask, sidebar tone, and central reading column.

### 01 · Silent Orbit
*静默轨道*

> *Even in the silence of distant worlds, someone is still looking up.*

Glacial rock, ringed horizon, and a lone figure in the snow—balanced between crisp polar-night blues in Dark mode and airy dawn mist in Light mode.

| Home · Dark | Chat · Dark |
| :---: | :---: |
| <img src="docs/previews/silent-orbit-home-dark.webp" alt="Silent Orbit Dark Home wallpaper preview" width="440" /> | <img src="docs/previews/silent-orbit-chat-dark.webp" alt="Silent Orbit Dark Chat wallpaper preview" width="440" /> |

<details>
<summary>Light mode previews (Home &amp; Chat)</summary>
<br />

| Home · Light | Chat · Light |
| :---: | :---: |
| <img src="docs/previews/silent-orbit-home-light.webp" alt="Silent Orbit Light Home wallpaper preview" width="440" /> | <img src="docs/previews/silent-orbit-chat-light.webp" alt="Silent Orbit Light Chat wallpaper preview" width="440" /> |

</details>

---

### 02 · The Shape of Wind
*风的形状*

> *You cannot see the wind, only what it touches.*

Wide misty hills, moving grass, and a single white horse standing still on the ridge—translating into cool morning mist in Light mode and deep nocturnal slate in Dark mode.

| Home · Light | Chat · Light |
| :---: | :---: |
| <img src="docs/previews/the-shape-of-wind-home-light.webp" alt="The Shape of Wind Light Home wallpaper preview" width="440" /> | <img src="docs/previews/the-shape-of-wind-chat-light.webp" alt="The Shape of Wind Light Chat wallpaper preview" width="440" /> |

<details>
<summary>Dark mode previews (Home &amp; Chat)</summary>
<br />

| Home · Dark | Chat · Dark |
| :---: | :---: |
| <img src="docs/previews/the-shape-of-wind-home-dark.webp" alt="The Shape of Wind Dark Home wallpaper preview" width="440" /> | <img src="docs/previews/the-shape-of-wind-chat-dark.webp" alt="The Shape of Wind Dark Chat wallpaper preview" width="440" /> |

</details>

---

### 03 · The Sea Above Us
*悬海*

> *Somewhere, the ocean learned to become the sky.*

An inverted sea overhead, a shallow wading salt flat beneath, a distant whale, and a small lantern resting on the shore—paired with a soft feathered reading-column backing in Chat.

| Home · Dark | Chat · Dark |
| :---: | :---: |
| <img src="docs/previews/the-sea-above-us-home-dark.webp" alt="The Sea Above Us Dark Home wallpaper preview" width="440" /> | <img src="docs/previews/the-sea-above-us-chat-dark.webp" alt="The Sea Above Us Dark Chat wallpaper preview" width="440" /> |

<details>
<summary>Light mode previews (Home &amp; Chat)</summary>
<br />

| Home · Light | Chat · Light |
| :---: | :---: |
| <img src="docs/previews/the-sea-above-us-home-light.webp" alt="The Sea Above Us Light Home wallpaper preview" width="440" /> | <img src="docs/previews/the-sea-above-us-chat-light.webp" alt="The Sea Above Us Light Chat wallpaper preview" width="440" /> |

</details>

---

<a id="no-fixed-sun"></a>

### 04 · No Fixed Sun
*无定之日* &nbsp;·&nbsp; *Dark mode only*

> *Three suns. A fragile world. No promise of tomorrow.*

A universe that keeps evolving while you work.
Three stars move under their mutual gravity. A small blue planet drifts through uncertain seasons. Civilizations emerge, endure, and disappear.
Every new universe begins with a different future.

| Chat · Low-Orbit Portside (Live Capture) | Home · Cosmic Observatory (Live Capture) |
| :---: | :---: |
| <img src="docs/previews/no-fixed-sun-chat-live.webp" alt="No Fixed Sun Chat animated capture showing the blue planet, multiple suns near the limb, and synchronized star chart" width="440" /> | <img src="docs/previews/no-fixed-sun-home-live.webp" alt="No Fixed Sun Home animated capture showing three gravitating stars, trails, and the planet above the fade mask" width="440" /> |

<sub>*Real-engine 6.7× accelerated looping capture rendered from `v1.7.1` (Seed 19, 30 s simulated window). Static stills: [Chat](docs/previews/no-fixed-sun-chat.webp) · [Home](docs/previews/no-fixed-sun-home.webp). To explore interactively at 60 fps, clone the repository and open `bridge/no-fixed-sun/No-Fixed-Sun-Sightline.html` locally in your browser.*</sub>

- **Unscripted three-body dynamics** — 4th-order symplectic Yoshida integration with compact-support W₂ cubic-spline close-range softening; seeds specify initial conditions only.
- **A living planetary climate** — Multi-star inverse-square irradiance driving a simplified Stefan–Boltzmann temperature estimate (`℃`), ice-albedo shifts, and thermal inertia.
- **Rising and falling civilizations** — Organic eras (`恒纪元` / `乱纪元` / `凌空` / `飞星`), dehydration/rehydration cycles, regional night-side blackouts on demise, and an anchored final radio echo.
- **Two perspectives of the same universe** — **Home** watches the entire system from above Antigravity's fade mask; **Chat** steps up to a low-orbit port window beside the planet while projecting companion suns from their real 3D directions.
- **Persistent simulation across sessions** — Runs automatically through Antigravity's bundled `agy-node` runtime with zero external dependencies, saving exact 3D state and civilization history between restarts.

---

<a id="a-crossing-in-ink"></a>

### 05 · A Crossing in Ink
*墨渡* &nbsp;·&nbsp; *Light mode only*

> *A drop becomes a river. A boat crosses the silence. The ink settles.*

A Chinese ink-wash landscape in the warm tones of Xuan paper and pine-soot ink. On **Home**, rain breaks the reflection of a pine. The view rises to follow a lone boat into the mist, then rests on the last ripple. In **Chat**, the boat stays on the left, leaving an open stretch of river for the conversation.

| Home · Light (final frame) | Chat · Light |
| :---: | :---: |
| <img src="docs/previews/a-crossing-in-ink-home-light.webp" alt="A last ripple beneath a pine on a misty river" width="440" /> | <img src="docs/previews/a-crossing-in-ink-chat-light.webp" alt="A lone boat leaves a white wake across the ink-dark reflection of a cliff" width="440" /> |

[Watch the Home animation](assets/a-crossing-in-ink/home-light.webp) · 36 seconds, plays once · [View the 4K Chat wallpaper](assets/a-crossing-in-ink/chat-light.webp)

---

<a id="nevermore"></a>

### 06 · Nevermore
*永不复焉* &nbsp;·&nbsp; *Dark mode only*

> *The raven settles before its shadow does.*

A winter twilight in a quiet Victorian Gothic study, inspired by Edgar Allan Poe's *The Raven*. On **Home**, a lone raven crosses a mist-hung street toward an amber study window, enters through the garnet rose tracery, and comes to rest on the stone lip—while its near-wing shadow lingers on the fluted columns for `280 ms` before fading beneath passing cloud. In **Chat**, the perched raven stays calmly inside the left rose window beside a feathered reading-column backing and aged-lead UI tones.

| Home · Dark (final frame) | Chat · Dark |
| :---: | :---: |
| <img src="docs/previews/nevermore-home-dark.webp" alt="A raven resting on the carved stone sill of a garnet rose window in a dark Victorian study" width="440" /> | <img src="docs/previews/nevermore-chat-dark.webp" alt="Static Chat view keeping the perched raven inside the left rose window with a clear dark reading center" width="440" /> |

[Watch the Home animation](assets/nevermore/home-dark.webp) · 11 seconds, plays once · [View the Chat wallpaper](assets/nevermore/chat-dark.webp)

---

## Installation

Clone the repository into Antigravity's global plugins folder under the directory name `elsewhere`:

**Windows (PowerShell)**
```powershell
git clone https://github.com/shiningleeeee/Elsewhere.git "$env:USERPROFILE\.gemini\config\plugins\elsewhere"
```

**macOS / Linux**
```bash
git clone https://github.com/shiningleeeee/Elsewhere.git ~/.gemini/config/plugins/elsewhere
```

If you use the [Antigravity CLI](https://antigravity.google/docs/plugins), you can also install directly from GitHub:
```bash
agy plugin install https://github.com/shiningleeeee/Elsewhere
```

### Enable & Apply

1. Open Antigravity and go to **Customizations / Plugins → Elsewhere** (if the newly cloned folder does not appear yet, refresh or restart Antigravity once).
2. Make sure **Elsewhere** is **Enabled** (this also starts `No Fixed Sun`'s built-in `agy-node` engine automatically).
3. Under **Themes**, click **Apply** on **Silent Orbit**, **The Shape of Wind**, **The Sea Above Us**, **No Fixed Sun**, **A Crossing in Ink**, or **Nevermore**.
4. Switch themes or return to `Default` anytime in **Settings → Appearance → Preset**.
   - **Silent Orbit**, **The Shape of Wind**, and **The Sea Above Us** follow Antigravity's Light / Dark mode automatically.
   - **No Fixed Sun** and **Nevermore** support **Dark mode only**.
   - **A Crossing in Ink** supports **Light mode only**.

<a id="updating"></a>

### Updating & Release Notifications

If the ink-wash preset resets after the rename, select **A Crossing in Ink** again in **Settings → Appearance → Preset**.

Elsewhere makes **zero outbound network requests** and stays fully offline—it does not poll GitHub or interrupt your chats with update banners. To receive notifications when new releases ship, click **Watch → Custom → Releases** at the top of this repository.

While **No Fixed Sun** is active, its background engine updates `wallpapers.home.src` and `wallpapers.chat.src` inside `themes/no-fixed-sun-dark.json` to swap live SVG slots. To pull updates safely without losing any custom palette edits you may have made:

<details>
<summary>Safe update steps (Windows &amp; macOS / Linux)</summary>
<br />

1. Pause **No Fixed Sun** (ask Antigravity to run `no_fixed_sun_pause`) or quit Antigravity so the engine is not writing files during the update.
2. Inspect local changes in the plugin folder and check whether only `wallpapers.{home,chat}.src` in `themes/no-fixed-sun-dark.json` changed:

   **Windows (PowerShell)**
   ```powershell
   Set-Location "$env:USERPROFILE\.gemini\config\plugins\elsewhere"
   git status -sb
   git diff themes/no-fixed-sun-dark.json
   ```

   **macOS / Linux**
   ```bash
   cd ~/.gemini/config/plugins/elsewhere
   git status -sb
   git diff themes/no-fixed-sun-dark.json
   ```

3. If you also customized `seeds` or `syntax`, back up your changes first (`git stash push -m "custom-palette"`). If only the runtime `live-*.svg` wallpaper paths changed, restore that file cleanly (`git checkout -- themes/no-fixed-sun-dark.json`).
4. Fast-forward update:
   ```bash
   git pull --ff-only
   ```
5. Reapply any stashed custom palette (`git stash pop`), then reopen Antigravity or resume **No Fixed Sun** (`no_fixed_sun_resume`).

</details>

---

## Live Simulation Controls

`mcp_config.json` registers `mcpServers.no_fixed_sun` (exposed inside Antigravity as `elsewhere_no_fixed_sun`), giving you four chat-accessible tools:

| Tool | Behavior & Notes |
| :--- | :--- |
| `no_fixed_sun_status` | Reports the current civilization number, outcome (`active`, `extinct`, `escaped_alive`, `dissolved_binary`, `observation_ended`), separate counts for confirmed extinctions / survivors / transitions, era, hydration state, temperature (`℃`), irradiance (`F / F⊕`), and longest observed record. While running, values are wall-clock synchronized to the active segment (~±1–2 s host decode tolerance); exact when paused. |
| `no_fixed_sun_new_universe` | Starts a fresh three-star universe from Civilization `01` with a new random seed (or an optional 32-bit unsigned `seed`). |
| `no_fixed_sun_pause` | Idempotent pause: freezes both **Home** and **Chat** wallpapers to zero-animation static SVG snapshots at the current playback moment and persists that exact state across restarts (no-op if already paused). |
| `no_fixed_sun_resume` | Idempotent resume: resumes live streaming from the exact paused moment (no-op if already running, preventing accidental time jumps). |

You can invoke these naturally in Antigravity chat, for example:
- *"Check the current status of No Fixed Sun."*
- *"Pause No Fixed Sun right here."*
- *"Start a new No Fixed Sun universe."*

---

## Technical Notes

<details>
<summary>Architecture, physics, and known limitations</summary>
<br />

- **Zero external dependencies**: The photographic themes use `3840×2160` WebP assets up to `1.74 MiB`. A Crossing in Ink pairs a `1280×720` animated WebP (`3.99 MiB`) for Home with a `3840×2160` still (`483 KiB`) for Chat. Nevermore pairs a `1920×1080` single-play animated WebP (`3.15 MiB`, `11 s`) for Home with a `1920×1080` still (`134 KiB`) and a `583 B` feathered SVG reading-column backing for Chat. Both add no scripts or background processes. No Fixed Sun streams `1920×1080` CSS-animated SVGs (up to `512 KiB`, with native `prefers-reduced-motion: reduce`) using Antigravity's built-in `agy-node` runtime.
- **Physics & numerical checks**: `bridge/no-fixed-sun/free.js` integrates three gravitating stars and a massless test planet using Yoshida (1990) 4th-order composition with compact-support Hernquist–Katz / Springel W₂ softening (`h_s = 0.040 AU` star–star, `0.030 AU` planet–star). Across 24 random seeds (3,240 simulated days each), median relative 3-star energy drift is `2.6 × 10⁻⁷` (max `1.9 × 10⁻⁶`).
- **Climate model scope**: Surface temperature (`℃`) uses a simplified gray-body Stefan–Boltzmann equilibrium with an Earth-like `+33 K` greenhouse offset, a linear ice-albedo ramp below `0 ℃`, and a 14-day thermal lag—intended for atmospheric storytelling rather than a 3D climate simulation.
- **Playback & host trade-offs**: Antigravity renders SVG wallpapers in secure `<img>` mode without exposing a live frame clock or cross-fading swaps. Segments run `75–180 s` with brief dark-sky endpoint transitions aligned to civilization-rebirth seams when available; actual frame pacing and scroll smoothness depend on host hardware and OS scaling.

For full implementation details, formulas, and architecture trade-offs, see:
- [`docs/architecture.md`](docs/architecture.md) — Plugin layout, Antigravity host constraints, and runtime Git-tree trade-offs.
- [`docs/no-fixed-sun.md`](docs/no-fixed-sun.md) — Softening kernel math, climate approximation, dual-camera projection, and playback sync.
- [`CHANGELOG.md`](CHANGELOG.md) — Version history and upgrade notes.

</details>

---

## License & Credits

- **License**: Released under the [MIT License](LICENSE) © 2026 [Xiang Li](https://github.com/shiningleeeee).
- **Visual Assets**: **Silent Orbit**, **The Shape of Wind**, and **The Sea Above Us** feature 4K digital landscapes composed for Elsewhere. The repository's SVG/JS engine renders **No Fixed Sun** and its starfields. **A Crossing in Ink** and **Nevermore** each pair a rendered single-play animated WebP arrival with a dedicated static Chat composition.
- **Scientific & Literary Inspiration**: Symplectic 4th-order integration follows Yoshida (1990); compact-support cubic-spline gravitational softening follows Hernquist & Katz (1989) and Springel (2005); the era taxonomy (`恒纪元` / `乱纪元` / `脱水` / `浸泡` / `三日凌空` / `三飞星`) pays homage to Liu Cixin's *The Three-Body Problem*; **Nevermore** draws literary inspiration from Edgar Allan Poe's *The Raven* (1845).
