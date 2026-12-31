# Driftplow

**Snow & Drift Co.** — A cozy 3D isometric snow-plowing game built with React, TypeScript, Tailwind CSS, and Three.js. Clear snow-covered town blocks against the clock, chain clean-drift combo multipliers, unlock plow upgrades between rounds, and listen to procedural Web Audio synth sound effects.

---

## Features

- **Real-Time 3D Snow Clearing** — Dynamic vertex-displaced snow blanket over cobblestone streets, plazas, and sidewalks with feathered plow edges, side berms, contact shadows, drifting snow particles, and a rotating beacon snowplow.
- **50-Level Campaign with Procedural Layouts** — Every level and restart generates a fresh randomized town block featuring cottages, bakeries, clocktowers, fountains, market stalls, snowmen, pine trees, streetlamps, and hot cocoa/bell pickups, plus a randomized plowing area size (`34×34m` up to `76×76m`).
- **Sequential Level Unlocking** — Only Level 1 is unlocked at the start. Clearing each block unlocks the next level automatically, browsable in compact pages of 5 (`1–5/50` through `46–50/50`) with progress saved in `localStorage`.
- **Escalating Difficulty Tiers** — Blocks progress smoothly from **Cozy** to **Blizzard** with larger street grids, slightly narrower avenues, deeper snow drag, higher target clear percentages (`66%`–`92%`), and tighter clocks.
- **Clean-Drift Combo System** — Slide cleanly around corners to build combo multipliers up to **×8** for bonus score and coins; bumping into buildings or fences resets the active chain.
- **Between-Round Garage Upgrades** — Spend earned coins after clearing a block to upgrade your plow's blade width, engine speed/traction, drift handling/combo window, and salt hopper bonus clock.
- **Procedural Web Audio Synth** — Dynamic engine purr, snow-scraping noise, drift fizz, pentatonic combo chimes, pickup bells, bump thuds, countdown ticks, and victory/game-over fanfares with no external audio files required.
- **Desktop & Android / Touch Controls** — Responsive HUD with dedicated multi-touch steering (`◀`, `▶`) and throttle controls (**REV**, **DRIFT**, **GO**) supporting simultaneous steering while reversing or drifting, visible on phones (portrait & landscape) and tablets.
- **Editorial Archival UI** — Warm cream/ivory styling using **Newsreader**, **Geist Mono**, and **Inter** with charcoal ink, safety orange, and petrol teal accents, featuring a live rotating 3D diorama viewport on the title screen.

---

## Controls

### Keyboard (Desktop)
| Key | Action |
| --- | --- |
| `W` / `↑` | Drive forward |
| `S` / `↓` | Reverse |
| `A` / `D` or `←` / `→` | Steer left / right |
| `Space` / `Shift` | Hold to drift |
| `P` / `Esc` | Pause / resume |
| `R` | Restart block with a new random layout |
| `M` | Mute / unmute audio |
| `Enter` / `Space` (Title) | Start selected shift |

### Touch (Android / Mobile / Tablet)
| Button | Action |
| --- | --- |
| `◀` / `▶` | Steer left / right (works independently while reversing) |
| `▼ REV` | Reverse (overrides auto-throttle) |
| `DRIFT` | Hold to drift |
| `▲ GO` | Drive forward |

---

## Level Progression & Difficulty Tiers

| Levels | Tier | Area Range | Notes |
| --- | --- | --- | --- |
| `1–8` | **Cozy** | `34–48m` | Compact courtyards & gentle snow drifts (`66%`–`70%` target) |
| `9–18` | **Brisk** | `42–56m` | Connected multi-block lanes & deeper snow |
| `19–30` | **Frosty** | `46–62m` | Wider town grids with plazas & tighter timers |
| `31–42` | **Heavy** | `54–72m` | Dense buildings, narrower streets, heavy drag |
| `43–50+` | **Blizzard** | `58–76m` | Full-scale winter storms (up to `92%` clear target) |

---

## Garage Upgrades

Each upgrade can be leveled up to **Level 5** between rounds using coins earned from clearing snow, pickups, and early-clear bonuses:

| Upgrade | Effect |
| --- | --- |
| **Wide Blade** | `+0.45m` plow swath per level (with visible blade scaling) |
| **Turbo Traction** | `+12%` drive speed, stronger acceleration, reduced snow drag |
| **Drift Skis** | Sharper drift turn rate, faster combo charge, longer decay window |
| **Warm Salt Hopper** | `+8s` bonus clock time and slight extra edge melt |

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite 8, Tailwind CSS v4
- **3D Engine:** Three.js (`RoomEnvironment` reflections, procedural `CanvasTexture`s, vertex-displaced snow mesh, pooled `InstancedMesh` particles)
- **Audio:** Native Web Audio API (procedural synthesis)
- **Tests:** Node built-in test runner (`node:test`) via `tsx`

---

## Getting Started

### Prerequisites
- Node.js `20+`
- npm

### Installation & Local Development

```bash
# Install dependencies
npm install

# Start the development server (port 3000)
npm run dev
```

Open https://driftplow-3776.ai.studio/ in your browser.





---

## Project Structure

```text
├── index.html                  # Fonts, title, and page metadata
├── package.json                # Dependencies and npm scripts
└── src/
    ├── App.tsx                 # Root app wiring the Three.js mount and UI phases
    ├── index.css               # Tailwind import and design tokens
    ├── main.tsx                # React entry point
    ├── components/
    │   ├── TitleScreen.tsx     # Editorial title layout, live 3D frame, 1–50 level pager
    │   ├── GameHud.tsx         # Clock, progress, score/coins, combo meter, touch controls
    │   ├── WorkshopModal.tsx   # Between-round summary & garage upgrades
    │   ├── PauseModal.tsx      # Pause dialog with random layout restart
    │   └── GameOverModal.tsx   # End-of-shift summary & retry dialog
    └── game/
        ├── types.ts            # Shared game, layout, HUD, and save data types
        ├── levels.ts           # Procedural 50-level block generator & difficulty scaling
        ├── simulation.ts       # Pure snow clearing, combo, collision, and round-end logic
        ├── simulation.test.ts  # Unit tests covering simulation & all 50 levels
        ├── upgrades.ts         # Upgrade definitions, stat math, and localStorage persistence
        ├── engine.ts           # Three.js scene, physics loop, camera, particles, input hub
        ├── models.ts           # Procedural 3D truck, cottages, clocktower, props & pickups
        ├── textures.ts         # Procedural CanvasTextures (cobblestone, snow, clockface)
        └── audio.ts            # Procedural Web Audio synth sound effects
```

---

## Save Data

High score, highest unlocked level (`bestRound`), and mute preference are persisted locally in the browser under the `localStorage` key `driftplow_save_v1`. No backend or account is required.

---
