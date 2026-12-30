# Elsewhere — Architecture & Host Integration

This document covers how **Elsewhere** integrates with [Antigravity](https://antigravity.google) using only standard plugin directories, theme schemas, and built-in runtimes.

---

## 1. Plugin Layout

```text
elsewhere/
├── plugin.json                      # Plugin manifest (v1.9.0)
├── mcp_config.json                  # Declares mcpServers.no_fixed_sun (built-in agy-node)
├── CHANGELOG.md
├── LICENSE
├── README.md
├── tests/                           # Built-in node:test regression suites (zero npm deps)
├── docs/
│   ├── architecture.md              # This file
│   ├── no-fixed-sun.md              # Physics, climate, dual-camera & sync reference
│   └── previews/                    # Lightweight GitHub README previews (not loaded by host)
├── assets/
│   ├── logo.svg
│   ├── silent-orbit/                # 3840×2160 WebP (Home & Chat, Light & Dark)
│   ├── the-shape-of-wind/           # 3840×2160 WebP (Home & Chat, Light & Dark)
│   ├── the-sea-above-us/            # 3840×2160 WebP + feathered chat-column SVGs
│   ├── no-fixed-sun/                # Cold-boot fallback SVGs + chat-column-dark.svg
│   ├── a-crossing-in-ink/           # 1280×720 36s single-play Animated WebP Home + 3840×2160 static Chat
│   └── nevermore/                   # 1920×1080 11s single-play Animated WebP Home + static Chat + chat-column SVG
├── bridge/
│   └── no-fixed-sun/                # Single physics core, renderer, MCP server & HTML builder
└── themes/
    ├── silent-orbit-light.json
    ├── silent-orbit-dark.json
    ├── the-shape-of-wind-light.json
    ├── the-shape-of-wind-dark.json
    ├── the-sea-above-us-light.json
    ├── the-sea-above-us-dark.json
    ├── no-fixed-sun-dark.json
    ├── a-crossing-in-ink-light.json
    └── nevermore-dark.json
```

---

## 2. Theme Registration & Host Constraints

Antigravity discovers enabled global plugins under `~/.gemini/config/plugins/<dir>/` (or `%USERPROFILE%\.gemini\config\plugins\<dir>\` on Windows) and loads up to 32 `themes/<id>.json` files per plugin:

- **Paired Light/Dark Presets**: Two theme JSON files sharing the same `label` with `"mode": "light"` and `"mode": "dark"` register as one paired preset that tracks the app's appearance setting automatically. `No Fixed Sun` and `Nevermore` ship `"mode": "dark"` only; `A Crossing in Ink` ships `"mode": "light"` only.
- **Asset Formats & Limits**:
  - `.webp`, `.png`, `.jpg`, `.jpeg` up to **4 MiB** per file. All 12 static wallpapers for Themes 01–03 are `3840×2160` WebP files ranging from `0.45 MiB` to `1.74 MiB`; `A Crossing in Ink` pairs a `1280×720` 36-second single-play Animated WebP (`3.99 MiB`, `loop = 1`) for Home with a `3840×2160` static WebP (`0.47 MiB`) for Chat; `Nevermore` pairs a `1920×1080` 11-second single-play Animated WebP (`3.15 MiB`, `loop = 1`) for Home with a `1920×1080` static WebP (`0.13 MiB`) for Chat.
  - `.svg` up to **512 KiB** (`524,288 B`) per file, rendered solely through `<img src="data:image/svg+xml,...">` in browser secure image mode (scripts and external subresources are blocked; inline CSS `@keyframes`, inline base64 textures, and `@media (prefers-reduced-motion: reduce)` run natively).
- **Home Vertical Fade Mask**: Antigravity fades `wallpapers.home` into `seeds.background` (`100%` opacity at `0–12%`, `60%` at `35%`, `25%` at `55%`, `7%` at `72%`, `0%` at `85–100%`). All six themes account for this fade. In `A Crossing in Ink`, the pine and final ripple sit in the upper half; in `Nevermore`, both the exterior street flight and the perched raven in the rose window stay cleanly above the greeting pill.
- **Reading Column Layer (`wallpapers.chatColumn`)**: Layered above `wallpapers.chat` and anchored to the conversation prose column (`3rem` wider than text on each side). `The Sea Above Us`, `No Fixed Sun`, and `Nevermore` use lightweight feathered SVG column backings (`0.6–1.6 KiB`) to preserve comfortable reading contrast across window widths without applying a uniform veil over peripheral subjects.

---

## 3. Live Wallpaper Streaming & Git Working Tree Trade-Off

Antigravity reloads an active plugin theme's wallpapers automatically when the theme JSON changes on disk, without requiring the user to re-click **Apply**.

To keep `No Fixed Sun` streaming smoothly without visual corruption:

1. **Off-Tree Staging & Atomic Swaps**: `bridge/no-fixed-sun/mcp_server.cjs` renders each `75–180 s` segment to a temporary file inside `$PLUGIN_DATA/.staging/` (outside the watched plugin tree), moves it into alternating untracked slots (`assets/no-fixed-sun/live-{home,chat}-{a,b}.svg`), and atomically updates `themes/no-fixed-sun-dark.json` so only the `wallpapers.home.src` and `wallpapers.chat.src` keys flip.
2. **Why `themes/no-fixed-sun-dark.json` Is Updated at Runtime**:
   - Creating a second gitignored theme file (e.g. `themes/no-fixed-sun-live.json`) registers an additional entry in the plugin's theme list, risking duplicate **No Fixed Sun** cards in the UI.
   - Overwriting the tracked `assets/no-fixed-sun/home-dark.svg` in place would both dirty Git and overwrite the static cold-boot fallback while failing to guarantee cache invalidation in Chromium's `<img src="data:...">` pipeline.
   - Keeping a single `themes/no-fixed-sun-dark.json` preserves custom `seeds` and `syntax` edits (the server reads the existing JSON and rewrites only `wallpapers`), keeps the static `home-dark.svg` / `chat-dark.svg` untouched as cold-boot fallback, and guarantees a single theme card.
   - Users who install via `git clone` should follow the safe update steps in the [README](../README.md#updating) so local palette tweaks are never discarded.

---

## 4. MCP Server Configuration

`mcp_config.json` declares one server entry under key `mcpServers.no_fixed_sun`:

```json
{
  "mcpServers": {
    "no_fixed_sun": {
      "command": "agy-node",
      "args": [
        "bridge/no-fixed-sun/mcp_server.cjs",
        "--dual-camera-v26"
      ]
    }
  }
}
```

- Antigravity exposes plugin MCP servers under the namespaced identifier `elsewhere_no_fixed_sun` when the plugin is enabled.
- `agy-node` is Antigravity's bundled Node.js runtime, so `No Fixed Sun` requires no separate Node.js, Python, or system package installation.
- All persistent simulation state is written exclusively to `$PLUGIN_DATA/no-fixed-sun-universe.json`; no conversation transcripts, prompts, or credentials are read or transmitted.

---

## 5. Contrast & Visual Testing Scope

Body-text contrast checks (`#EEEAE2` and `#C7DCEF` over `No Fixed Sun` Chat, and corresponding dark/light pairings on Themes 01–03) were measured programmatically in Python/NumPy on `1920×1080` Chromium headless captures of the wallpaper + `chatColumn` composite. Full host desktop verification (side panels, OS 125%/150% DPI scaling, scrolling smoothness, and multi-window layout) depends on the user's Antigravity desktop environment and hardware.
