# VibePilot — Roadmap

> Active feature ideas and design direction.
> Completed items are removed — see git log and CHANGES.md for history.
> Last pruned 2026-12-27: removed explosion particles, screen shake, the combo display, the close-range bonus, explosion rumble, the
> level-up and base fanfares, the flare sound, the missile warning, instanced scenery, pooled particles and unit tests, which all exist now.
> Small checkable tasks: docs/BACKLOG.md. Multiplayer: MULTIPLAYER.md.
> Design research on what makes fighter-plane games good, with a recommended order for VibePilot: docs/design/fighter-game-design.md.

---

## Design pillars (from flying game research)

The best arcade flying games (Ace Combat, Luftrausers, Sky Force, StarFox) converge on the same truths:

- **Speed is felt, not just shown** — FOV widen, speed lines, engine pitch. Without audio+visual feedback, fast feels like slow.
- **Threat hierarchy matters** — cannon fodder → elites → named boss. The player needs to immediately read danger levels.
- **Altitude is a mechanic** — diving low for strafing runs = risk. High altitude = safe but weak. Low altitude should feel tense.
- **Clear "what next"** — the biggest problem in empty-world games. The objective panel, conquest ticker, radar blips, base count down all help but a narrative hook seals it.
- **Risk/reward score loops** — Luftrausers proved that getting close to enemies should *pay*. Safe standoff farming = boring.
- **Weapon feel over weapon count** — 3 well-differentiated weapons (guns, bombs, missiles, napalm ✓) beats 10 samey ones.
- **Instant restart** — any death-to-flying time over 3 seconds kills momentum. Current flow is already good here.
- **Audio does 50 % of the work** — music and effects are in; keep giving every new thing its sound.

---

## Where the game is now

The Islands, the Toybox with 38 places and its story, and six online modes are all playable. Open, larger than a table row:

- **Real devices:** a pass on phones, Safari, gamepads and the Steam Deck, and on frame rates with a real graphics card. Tests so far ran in Chromium with a software renderer.
- **Playtests:** difficulty and star times in the Toybox come from scripted pilots and need people.
- **A public multiplayer server:** none is set, so the published game has no online rooms.
- **Old islands online:** multiplayer still flies the earlier terrain.
- **Boss tuning:** P1.2b in docs/BACKLOG.md.

---

## High impact

| # | Idea | Why it matters |
|---|---|---|
| G2  | **Difficulty that grows with time** | Interceptor waves grow and bring elites; the bases and ground units stay as strong as at the start |
| G7  | **Carrier launches aircraft** | Dynamic threat; bases feel alive rather than static turret farms |
| G8  | **Ammo drop system** | Encourages aggressive play; solves ammo starvation loop |

---

## Gameplay

| # | Idea | Impact | Effort |
|---|---|---|---|
| G2  | **Difficulty that grows with time** — interceptor waves already do; scale the HP and mix of the other units too | High | Medium |
| G3  | **Player invincibility frames** — ~30 frame window after hit prevents chained deaths | Medium | Low |
| G7  | **Carrier launches aircraft** — periodically spawns 1–2 fighters while alive | High | Medium |
| G8  | **Ammo drop system** — ~10 % chance enemies drop a floating ammo sphere on death | High | Medium |
| G9  | **Base conquest buff** — short-duration +damage or regen after clearing a base | Medium | Medium |
| G10 | **Base-type unique mechanics** — airbase re-spawns jets; carrier has escort fighters | High | High |
| G11 | **Progressive radar upgrades** — unlock velocity vectors (lvl 5), wider range (lvl 10), hostile projectiles (lvl 15), full labels (lvl 20) | Medium | Medium |
| G14 | **Wingman AI** — a friendly escort plane follows and assists in combat | High | High |
| G15 | **Afterburner boost** — temporary 2× speed burst, limited uses | Medium | Low |
| G16 | **Stealth mechanic** — low altitude + active flares = reduced detection range | Medium | Medium |
| G17 | **Terrain collision damage** — hills (once added) damage on impact rather than instant kill | Medium | Low |

---

## Visual & UX

| # | Idea | Impact | Effort |
|---|---|---|---|
| V3  | **Damage-state tinting** — lerp unit material toward red as HP drops | Medium | Low |
| V7  | **Speed lines** — radial particles at camera near-plane, fade with throttle | Low | Medium |
| V10 | **Smoke trails from damage** — units below 30 % HP emit rising dark particles | Medium | Medium |
| V11 | **Water splash** — ring of white particles when projectile hits water level | Low | Low |
| V12 | **Dynamic fog / weather** — periodically increase fog density; forces radar reliance | Medium | Medium |
| V15 | **Minimap unit trail** — moving blips leave a fading ghost over 2–3 radar cycles | Low | Medium |

---

## Fences

| # | Idea | Impact | Effort |
|---|---|---|---|
| F7 | **Fence colour by faction** — hostile: rust-red rails; friendly: olive-green | Medium | Low |

---

## Architecture & Technical

| # | Idea | Impact | Effort |
|---|---|---|---|
| T2 | **Unit-type constants** — `UNIT.AIRPORT` etc. instead of bare strings | Low | Low |
| T3 | **Build step (Vite/esbuild)** — optional now that the game runs as native ES modules; would add tree-shaking and an npm-managed Three.js | Medium | High |
| T4 | **Prettier** — consistent formatting (ESLint already runs via `npm run lint`) | Low | Low |
| P2 | **Cheaper materials for distant scenery** — MeshLambert/MeshBasic for fences, hills, small props; fewer per-fragment light evaluations | Medium | Low |

---

## Quick wins — low effort, noticeable payoff

| # | Idea | Why now |
|---|---|---|
| G3  | **Invincibility frames** | 30-frame guard on `takeDamage`; stops frustrating chain deaths |
| F7  | **Fence colour by faction** | Material colour swap at spawn time; ~1 line per base type |
