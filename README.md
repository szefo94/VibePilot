# VibePilot

**▶ Play it live: [szefo94.github.io/VibePilot](https://szefo94.github.io/VibePilot/)**

> Browser-based 3D flight combat game built with Three.js r128.

---

## Table of Contents

- [Running Locally](#running-locally)
- [Performance Tooling](#performance-tooling)
- [Project Structure](#project-structure)
- [Controls](#controls)
  - [Keyboard and mouse](#keyboard-and-mouse)
  - [Playing offline](#playing-offline)
  - [Phone controls](#phone-controls)
  - [Gamepad](#gamepad)
  - [Steam Deck](#steam-deck)
  - [Switch controllers](#switch-controllers)
  - [Menus & Settings](#menus--settings)
- [Splash Screen](#splash-screen)
- [Sound](#sound)
- [HUD](#hud)
- [World](#world)
- [Player](#player)
- [Flight Model](#flight-model)
- [Weapons](#weapons)
- [Enemy Units](#enemy-units)
- [Ground Units & Bases](#ground-units--bases)
- [Airborne Squadrons](#airborne-squadrons)
- [Scoring & Progression](#scoring--progression)
- [Obstacles & Collectibles](#obstacles--collectibles)
- [Minimap](#minimap)
- [Configuration Reference](#configuration-reference)
- [Functions Reference](#functions-reference)

---

## Running Locally

The game is plain static files using native ES modules, so it must be served over HTTP (opening `index.html` via `file://` will not load modules):

```sh
npm run serve            # or: python3 -m http.server 8000
# then open http://localhost:8000/
```

The `master` branch is deployed to GitHub Pages as-is; there is no build step. Three.js is vendored as `three.module.min.js` (r164, ES module build) and is not an npm dependency; `src/core/three.js` publishes it as the global `THREE` and keeps the r128 colours and lighting.

Development checks (Node 24 LTS, run `npm install` once for ESLint and the browser test driver; the browser suites need `BROWSER_PATH` pointing to Chrome/Edge, or `npx playwright-core install chromium` once):

| Command | What it does |
|---|---|
| `npm run check` | Syntax-checks every module, verifies that relative imports resolve, and checks that the preload list in `index.html` matches the import graph |
| `npm run preload` | Rewrites the preload list in `index.html` (run it after adding, removing or renaming a module — see [Performance Tooling](#performance-tooling)) |
| `npm run lint` | ESLint over `src/`, `scripts/`, `tests/` |
| `npm run bench` | Performance benchmark in a real browser (see [Performance Tooling](#performance-tooling)) |
| `npm run bench:startup` | Startup bench: time to the first frame and to playable (see [Performance Tooling](#performance-tooling)) |
| `npm run serve:phone` | The game for a phone in the same Wi-Fi: prints the address to open on it |
| `npm run test:offline` | The game without a network: the copy, every Toybox place with the server gone, updates (`tests/offline-browser.mjs`; `--quick` flies one place; `BROWSER_PATH` as below) |
| `npm run test:touch` | The phone overlay with real fingers: every craft is driven with it, and nothing may cover anything (`tests/touch-overlay-browser.mjs`; `BROWSER_PATH` as below) |
| `npm run test:copilot` | The co-pilot: every Toybox place flown with SPACE alone, the tank's snapping mortar, the stops and the keys on the screen (`tests/copilot-browser.mjs`; `BROWSER_PATH` as below). `-- --only=rug`, `-- --mode=arcade`, `-- --variants` |
| `npm run test:toybox-browser` | The Toybox missions: menu, a scripted pilot flying all four, results and stars, phone layout (`tests/toybox-browser.mjs`; `BROWSER_PATH` as below). |
| `npm run test:toybox-story` | The Toybox's story: every chapter opens with its own stages, goes on searching after its boss and lets the player out by each hidden way; the first evening, the menu and the finale (`tests/toybox-story-browser.mjs`; `-- --only=room,finale`) |
| `npm run test:toybox-desert` | Sandbox Storm, the desert in a sandstorm: a scripted driver takes the tank and its three friends through the whole mission, and the rules of the place by hand (`tests/toybox-desert-browser.mjs`; `-- --only=mission\|rules\|story`). |
| `npm run test:toybox-barn` | The barn at harvest: a scripted driver takes the tank through both additional tasks to the Bison's end, and the rules of the place by hand (`tests/toybox-barn-browser.mjs`). |
| `npm run test:toybox-belfry` | The church tower: shutters, pigeons, gears and pendulums, the cuckoo's clock, and a scripted mission to its end (`tests/toybox-belfry-browser.mjs`). |
| `npm run test:toybox-fair` | The church fair by helicopter: a scripted pilot through both draws, and the rules of the Devil's Wheel (`tests/toybox-fair-browser.mjs`). |
| `npm run test:toybox-railway` | The cellar railway: the rails and points as numbers (`tests/rails.mjs`), then a scripted driver through the whole mission, with and without the sand, and the rules by hand (`tests/toybox-railway-browser.mjs`; `BROWSER_PATH` as above). |
| `npm run test:toybox-snow` | The snowed-in estate: the movable snow as numbers (`tests/snow.mjs`), then a scripted driver through the whole mission, and the rules by hand (`tests/toybox-snow-browser.mjs`; `BROWSER_PATH` as above). |
| `npm run test:toybox-camp` | The scout camp: fire and water in the grass as numbers (`tests/camp.mjs`), then a scripted driver through the whole mission, the stage that can be lost, and the rules by hand (`tests/toybox-camp-browser.mjs`; `BROWSER_PATH` as above). |
| `npm run test:toybox-birthday` | The birthday table: the squad as numbers (`tests/squad.mjs`), then a scripted driver through the whole mission, and the rules by hand (`tests/toybox-birthday-browser.mjs`; `BROWSER_PATH` as above). |
| `npm run test:toybox-scrap` | The scrapyard: the swinging load as numbers (`tests/crane.mjs`), then a scripted driver through the whole mission, and the rules by hand (`tests/toybox-scrap-browser.mjs`; `BROWSER_PATH` as above). |
| `npm run test:toybox-pastry` | Grandma's pastry board: the rising dough as numbers (`tests/dough.mjs`), then a scripted driver through the whole mission, and the rules by hand (`tests/toybox-pastry-browser.mjs`; `-- --only=mission\|rules\|cutters\|boss\|screen`) |
| `npm run test:toybox-pond` | The frozen pond: gliding, the jet, powder snow and the fishing line as numbers (`tests/ice.mjs`), then a scripted driver through the whole mission, and the rules by hand (`tests/toybox-pond-browser.mjs`; `-- --only=mission\|rules\|game\|boss\|screen`) |
| `npm run test:toybox-yard` | The tenement yard: the cubes of the garbage truck as numbers (`tests/cubes.mjs`), then a scripted driver through the whole mission, and the rules by hand (`tests/toybox-yard-browser.mjs`; `BROWSER_PATH` as above). |
| `npm run test:toybox-blocks` | The block corner: houses that break, sag and topple as numbers (`tests/blocks.mjs`), then a scripted driver through the whole mission, and the rules by hand (`tests/toybox-blocks-browser.mjs`; `BROWSER_PATH` as above). |
| `npm run test:toybox-fossil` | The dig behind the shed: earth and water as numbers (`tests/fossil.mjs`), then a scripted driver through the whole mission, and the rules by hand (`tests/toybox-fossil-browser.mjs`; `BROWSER_PATH` as above). |
| `npm run test:toybox-skins` | The high fantasy look of a Toybox place: framed menus, weapon tiles, phone layout, and that no other place gets it (`tests/toybox-skins-browser.mjs`). |
| `npm run test:toybox-rooms` | The newer Toybox rooms (Bathroom, Stormy attic, Grandpa's workshop, Grandma's kitchen, the tree house, the classroom, the blanket fort, the garden under the stars, the planetarium, the toy shop at night, the lake jetty, the deep, the living-room aquarium, Christmas Eve by helicopter): each link of the chain of events, then a scripted mission to its end (`tests/toybox-rooms-browser.mjs`; `--shots=DIR` saves pictures, `--only=attic,kitchen` picks rooms). |
| `npm run test:toybox-stream` | The stream after the storm: the current can always be sailed against and never turns the boat, frogs, gate, ducklings and whirlpools, each link of the Master Beaver, and a scripted skipper from start to finish |
| `npm run test:browser` | Headless regression probes for the review fixes (`tests/browser-probes.mjs`). Set `BROWSER_PATH` to a Chrome/Brave/Edge executable, or run `npx playwright-core install chromium` once. Pass probe names to run a subset. |

## Performance Tooling

**In-game profiler** — press `P`, or open the game with `?perf` (`?perf=quiet` collects without the overlay). Over the last 600 frames it shows:

- frame-time percentiles
- CPU time per system (physics, AI, collisions, HUD, projectiles, effects, render, …)
- GPU render time, where the browser exposes WebGL timer queries
- draw calls, triangles and shader programs
- scene size, lights in shaders and light-budget use (searchlights lit / real lights on)
- game state, and the share of the window's frames that ran gameplay (so a paused capture is obvious)
- GPU resources and JS heap

Scripts can read it all via `window.__vpPerf.snapshot()`.

**Debug URL parameters** (combine with `&`):

| Parameter | Effect |
|---|---|
| `?seed=N` | Load a specific map. Every run is seeded (`window.__vpSeed`, shown in the debrief); **Replay this map** reuses the seed |
| `?autostart` | Skip the start menu (used by Restart, tests and the benchmark) |
| `?invulnerable` | The run never ends (no game over, enemy bullets deflected) |
| `?disable=searchlights,fences,labels` | Switch features off to measure their cost (`searchlights` hides the pooled real lights) |

**Benchmark** — `npm run bench` flies a scripted scenario in a real browser (GPU, uncapped frame rate by default). It reports frame timing, long tasks, draw calls, triangles and live GL resources for any build. For builds that include the profiler it also reports per-system CPU time, GPU time and scene statistics.

```sh
npm run bench                                                    # working tree, hover scenario
npm run bench -- --compare edc4f4b,WORKTREE                      # any git refs side by side
npm run bench -- --compare "WORKTREE,WORKTREE?disable=searchlights"   # cost of one feature
npm run bench -- --scenario combat --cpuprofile run.cpuprofile   # + V8 CPU profile and top functions
```

Scenarios: `hover` (no input; most comparable), `circle` (steady turn), `combat` (turn + every weapon). Other options: `--seed`, `--warmup`, `--duration`, `--json FILE`, `--headed`, `--swiftshader`, `--vsync`. Save a `.cpuprofile` and load it in Chrome DevTools → Performance.

**Startup bench** — `npm run bench:startup` loads the start menu cold (a fresh browser profile each time, nothing cached) and reports two times:

- **first frame:** the first animation frame the page asked for runs;
- **playable:** the world is populated — Start flies a full world and the Hangar button is enabled. The page records the same moment as `startup.playableAt` (beside `startup.firstFrameAt`) in `window.__vpPerf.snapshot().timings`.

```sh
npm run bench:startup                                              # working tree, localhost
npm run bench:startup -- --compare 86b88f6,WORKTREE                # a git ref beside the working tree
npm run bench:startup -- --compare 86b88f6,WORKTREE --latency 150 --assert-faster
npm run bench:startup -- --cpuprofile load.cpuprofile              # + script time per module before the first frame
```

Options:

| Option | Effect |
|---|---|
| `--compare "<ref>,WORKTREE"` | The builds to load, in that order. A ref is exported to a temporary folder and removed afterwards |
| `--latency MS` | Every request waits `MS` longer, at 10 Mbit/s (Chrome's network emulation). `150` is the profile used for the numbers below |
| `--runs N` | Measured loads per build (default 3). The builds take turns, after one unmeasured load each |
| `--json FILE` | Write the medians and every run |
| `--assert-faster` | With two builds: exit 1 unless the last one's median first frame and median playable are both lower |
| `--cpuprofile FILE` | Profile the load and print script time per module before the first frame |
| `--http1` | Serve over plain HTTP/1.1 without compression (the local `npm run serve` server) |
| `--gpu` | Render on the real GPU instead of the software renderer |

The bench's host answers the way GitHub Pages serves the game: HTTP/2 and gzip. Requests to other hosts (the web fonts) are blocked.

**Startup before and after the controls phase** — medians of 3 cold loads, headless Chrome with the software renderer, 150 ms latency at 10 Mbit/s over HTTP/2 with gzip. The numbers are in `docs/legacy/phases/06-controls-and-first-run-polish/startup-before.json` and `startup-after.json`; each file is one run with the base commit `86b88f6` in it.

| Run | Build | Requests | First frame | Playable |
|---|---|---|---|---|
| before | `86b88f6` (before the phase) | 102 | 1729 ms | 2188 ms |
| before | the phase without the preload list | 116 | 1790 ms | 2239 ms |
| after | `86b88f6` (before the phase) | 102 | 1731 ms | 2213 ms |
| after | the finished phase | 116 | 1197 ms | 1696 ms |

What the numbers do and do not show:

- **On localhost the three builds are equal** (about 530 ms to the first frame and 1000 ms to playable on the development PC). There the time goes to the first render and to building the world, not to the network.
- **Over HTTP/1.1 without compression the finished phase is not faster than before the phase.** At 150 ms latency: 4149 / 4601 ms before the phase, 4504 / 4939 ms without the preload list, 4219 / 4667 ms finished. Over HTTP/1.1 a browser fetches only six files at a time from one host, so the phase's 14 extra files cost more than the list wins back. `--http1` repeats this measurement.
- **A real phone on mobile data was not measured.** The latency profile is an emulation.
- **Chrome's network emulation can stall a load for about 79 seconds** when a page asks an HTTP/2 host for more files at once than the host's stream limit (the browser assumes 100 unless the host says otherwise). The finished page asks for 116. The stall happened in 5 of 56 emulated loads, and in none of 100 loads where the server itself delayed each answer by 150 ms. The bench's host therefore allows 1000 streams. The same stall may show up when the published page is tested with DevTools throttling switched on.

**Preload list** — `index.html` names every single-player module in a `<link rel="modulepreload">` line, between the `modulepreload:begin` and `modulepreload:end` comments. The browser then fetches all modules at once, instead of one import level per round trip. Rules:

- The list is written by `scripts/preload-list.mjs` from the static import graph of `src/main.js`. Do not edit it by hand.
- After adding, removing or renaming a module, or changing which module imports which, run `npm run preload`.
- `npm run check` and the `preloadList` browser probe fail while the list is stale.
- The list never names a file under `src/mp/` or `src/net/`: single-player must not fetch multiplayer code. The script refuses to write such a list.

## Project Structure

```text
index.html            HUD markup, loads src/main.js
style.css             HUD / overlay styling
three.module.min.js   vendored Three.js r164 (ES module; src/core/three.js makes it the global THREE)
scripts/              serve.mjs (static server), check.mjs (syntax / import check), preload-list.mjs (the preload list in index.html)
tests/                browser-probes.mjs (headless regression probes), perf-bench.mjs (benchmark), startup-bench.mjs (startup bench)
src/
  main.js             entry: world init + per-frame loop (animate)
  config.js           tuning constants (world, flight, weapons, enemies)
  state.js            mutable session state shared between systems
  input.js            keyboard, mouse, gamepad
  ai.js               ground/air unit AI
  audio.js            procedural Web Audio sound effects
  controls/           control choices and how input is shaped:
                        schema.js      the saved controls (phone preset and tuning, gamepad tuning, key bindings) and their limits
                        controls.js    the live copy of those choices, stored with the pilot
                        assist.js      dead zones, stick shaping, automatic throttle, coordinated yaw
                        keymap.js      key bindings: reserved keys, conflicts, key labels
                        padFamily.js   controller type from the gamepad's id (Xbox, PlayStation, Switch, Steam Input)
                        padLayouts.js  gamepad layouts (Arcade, Classic, single Joy-Con) and the pad in use
                        prompts.js     button names per controller, confirm / back, hint texts
                        inputMode.js   the input in use: keyboard and mouse, touch or gamepad
  core/               scene/camera/renderer, scratch vectors, utils; and for drawing cheaply:
                        batches.js     one draw call per repeated shape (instances) and per block of fixed parts (merged)
                        quality.js     graphics levels, adaptive resolution, frame limit
                        offSeed.js     visual-only objects and random numbers that leave the seeded map alone
                        i18n.js        tr() and the language switch; the English text is the key
  lang/               the Polish dictionary (pl.js joins its parts) and Polish plurals
  world/              environment, islets, initial population, water shader (water.js), forests (forests.js)
  player/             plane mesh, flight physics, camera, wing trails, engine flame and damage smoke (exhaust.js)
  entities/           entity contract, registry, ground units, bases, fences (placed by compoundPlan.js), air units, collectibles, tubes, obstacles
  combat/             weapons, projectiles, collision, spatial grid, enemy bullets, shared resources
  effects/            explosions & effects, GPU particles (particles.js), camera shake (shake.js), colour-lines mode, debug boxes
  game/               progression (score/XP/streaks), game over
  ui/                 HUD, notifications, labels, minimap, reticle, debrief, splash; and for controls:
                        touch.js             the phone overlay: the plane's four presets, and a layout for each vehicle (places: controls/touchLayouts.js)
                        presetChooser.js     the first-launch phone chooser
                        motion.js            the motion (tilt) permission
                        phoneGuard.js        back = pause, edge touches, rotate prompt, low-frame-rate notice
                        controlsSettings.js  Settings → Controls: key bindings and gamepad tuning
                        promptHints.js       menu hints and controls lines for the input in use
                        firstFlightHint.js   the one-time controls hint
  debug/              profiler (perf.js), debug URL parameters, seeded Math.random
```

Modules import what they use explicitly; values that several systems reassign live on the `state` object in `src/state.js`.

---

## Controls

The game is flown with keyboard and mouse, a phone's touch screen, or a gamepad. Menu hints, the start menu's controls list and the first-flight hint follow whichever of them was used last.

### Flight aids

- **High-G turn:** brake while turning at speed and the turn tightens, at the cost of speed. It works with every kind of input.
- **Map edge:** at the edge of the map the autopilot turns the plane back towards the islands, then gives the controls back.

### Keyboard and mouse

**Default keys** — every key in the first table can be changed.

| Default key | Action |
|---|---|
| `↑` / `↓` | Pitch |
| `←` / `→` | Roll |
| `A` / `D` | Yaw |
| `W` / `S` | Increase / Decrease speed |
| `Space` | Shoot (machinegun) |
| `E` | Drop bomb |
| `R` | Fire homing missiles (pair) |
| `Q` | Deploy flares |
| `X` | Drop napalm bomb |
| `F` | Toggle aiming laser |
| `T` | Day / night |
| `V` | Mute / unmute sound (remembered between sessions) |
| `Z` | Camera distance: close → normal → far |
| `O` | Radar range: near → normal → far |
| `H` | Spawn an ace · `Shift`+`H` switches Ace Hunt on or off |
| `K` | Summon a boss (Freaky mode) |

**Rebinding** — Settings → Controls → Keyboard:

- Click a key slot, then press the new key. Each action has two slots.
- `Esc` cancels, `Backspace` or `Delete` clears the slot.
- `Esc`, `Enter` and `Tab` are reserved and cannot be bound.
- A key bound to two actions drives both. Both rows are marked, and a count of conflicts is shown.
- A key bound on a debug shortcut (`B`, `M`, `N`, `C`, `I`, `P`) silences that shortcut while the binding exists.
- **Reset keys to defaults** restores every default.
- A key is a physical key: a binding stays on the same place of the keyboard whatever the layout. In Chrome and Edge the labels show the letters printed on your keyboard. A keyboard that sends no physical-key codes (some on-screen, remote-desktop and TV-box keyboards) binds by the printed letter instead, so the default keys still fly.
- Bindings are stored with the pilot and travel in the pilot's export code (Hangar → Pilot).

**Fixed keys and the mouse:**

| Key | Action |
|---|---|
| `Esc` | Pause menu · close Settings · back |
| `Enter` | Start (start menu) · Restart (after game over) |
| `R` | Respawn (after being shot down) |
| `G` | Toggle mission debrief (after game over) |
| Mouse move | Steer toward the cursor (Settings → Controls → Mouse steering) |
| Left / right mouse button | Shoot / fire missiles |
| `B` | Toggle collision box debug view |
| `N` | Toggle wing trails |
| `M` | Toggle memory debug panel |
| `C` | Toggle colour-lines mode (everything as a normal-coloured wireframe on black) |
| `I` | Spawn interceptor wave immediately (debug) |
| `P` | Profiler overlay |

**Invert pitch** (Settings → Controls) flips the keyboard and mouse steering only. Each phone preset and each gamepad type has its own Invert pitch.

### Feedback from inside the game

`U` (or ✎ on a phone, or **Give feedback** in the pause menu and after a mission) stops the game and asks what should change. The place, stage, craft, position and a picture are added by themselves; `Ctrl`/`Cmd` + `Enter` sends, `Esc` goes back and keeps the draft.

- **On the local server** (`npm run serve`) each remark is saved in `feedback/` as a Markdown file with a JPEG of the same name. The folder is not in git. Move a remark to `feedback/done/` once it has been dealt with.
- **Anywhere else** (GitHub Pages, the multiplayer server) nothing can be saved: **Copy** puts the remark on the clipboard for a chat, **Picture** shares or downloads the picture.

### Playing offline

Open the published game once with a network and wait for **Ready to play offline** in the start menu (also in Settings → Game). From then on the Islands, the Toybox and the story start without one. The online rooms do not.

- **On an iPhone** the icon on the Home Screen and Safari may keep separate copies: open the game once from where you will play it. iOS may clear the copy after a longer time without playing; opening the game with a network makes it again.
- **Updates come by themselves.** Each opening with a network asks for the newest version and shows it; the copy is renewed behind it. When the network does not answer in 4 seconds, the copy opens.
- **How it works:** `sw.js` (its rules are at the top of the file) and `src/ui/offline.js`. The version is the ETag of `index.html`, which GitHub Pages changes for every deploy. `offline-files.json` names the files: after adding, removing or renaming one run `npm run preload`.
- **On `localhost` it is off**, so that a changed file always shows; `?offline` turns it on there. The multiplayer server does not offer it.
- **If it ever has to be switched off:** publish an `sw.js` that deletes the caches named `vibepilot-…` and calls `registration.unregister()`. Removing the file is not enough to rely on.

### Phone controls

On a touch screen the game shows on-screen controls. There are four presets:

| Preset | Steering | Throttle |
|---|---|---|
| **Arcade stick** (the default) | One left stick: pitch and roll, with a little yaw into the turn | Automatic; hold **BOOST** for full throttle, **BRAKE** to slow down |
| **Tilt** | Tilt the phone: pitch and roll; **LEVEL** makes the current hold level | Automatic; hold **BOOST** or **BRAKE** |
| **Pro dual-wheels** | Two wheels: pitch, yaw, throttle and roll (Settings can rearrange them) | On a wheel |
| **Hybrid** | Tilt for pitch and roll, a small right stick for yaw | On the small stick |

Every preset keeps the weapon buttons: GUN (hold), MSL, FLR, BOMB and NAP, each with its rounds and a ring that shows the reload; the laser (⌖) is at the top. The left stick comes to wherever the thumb lands on the left side. A thumb that holds GUN may slide on to BOOST or BRAKE: the gun goes on firing.

**Vehicles** (Toybox) have layouts of their own, whichever preset is chosen:

| Vehicle | Left thumb | Right thumb |
|---|---|---|
| **Tank** | Drive and turn | **Snap to the target** (the default): turret and mortar ring find the target, else the goal of the stage; a drag on the right takes over for a moment. **Second stick**: left and right turn the turret, up and down move the ring. **◎** at the top right changes between the two, and so does Settings → Touch controls |
| **Boat** | Drive and turn | A drag anywhere on the right, or on the held gun, aims; let alone, the gun aims itself |
| **Helicopter** | Ahead, back and turn | A second stick: climb, sink and bank |
| **Submarine** | Turn, rise and dive | A lever for the engine, which stays where it is put |

**Full screen on an iPhone:** Safari → Share → Add to Home Screen. Opened from there the game has no browser bars. (An iPhone may keep the saves of that app apart from Safari's: carry them over with the export code.)

**Without a network:** see [Playing offline](#playing-offline).

**On a phone before it is published:** `npm run serve:phone` on a computer in the same Wi-Fi prints the address to open.

**Choosing a preset:**

- **First launch on a phone:** a chooser with four cards, "How do you want to fly?". One tap picks a preset. Closing it keeps the Arcade stick.
- **Pause menu:** a one-tap switch — Stick, Tilt, Wheels, Hybrid.
- **Settings → Controls → Touch controls:** the preset, and for each preset its own sensitivity, dead zone, invert pitch, button size and opacity. Changes apply at once.

The preset and its tuning are stored with the pilot and travel in the export code.

**Tilt and the motion permission:**

- Tilt needs the phone's motion sensor. On an iPhone the browser asks for permission, and only from a tap that needs tilt: the Tilt or Hybrid card, **Start**, the pause-menu switch, **LEVEL**, the Pro wheels' **TILT** button, or the preset list in Settings.
- If permission is refused, or the page is not `https://`, or no sensor data arrives, the game flies the Arcade stick and says why. The saved preset stays as chosen.
- To be asked again, tap **LEVEL**. If the iPhone no longer asks, the game's message names the setting to check: Settings → Safari → Motion & Orientation Access.

**Other phone behaviour:**

- **Safe areas:** the HUD, the controls and the menus keep clear of the notch and the home indicator.
- **Going back pauses:** a back swipe or the back button during a flight opens the pause menu. Going back at the pause menu (however it was opened) or at game over leaves the game on the first press.
- **Rotate prompt:** the game is played sideways. Held upright, the phone shows "Turn your phone sideways".
- **Low Power Mode:** an iPhone in Low Power Mode draws 30 frames a second. The game keeps its normal speed and shows one notice: "Low frame rate — Low Power Mode may be on. Game speed is normal."
- **Mouse steering** is off while the touch controls are active. The saved choice is kept for the next visit with a mouse.

**Testing tilt on a phone over the local network** — tilt and the motion permission need a secure (`https://`) page:

```sh
npm run mp-server -- --tls --host 0.0.0.0
# on the phone, on the same network: https://<PC address>:8787/?sp
```

The certificate is self-signed, so the browser warns once; choose to continue. `?sp` opens single-player; without it the address opens multiplayer.

### Gamepad

Any controller the browser reports with the standard mapping works. The pad in use is the one that was pressed or moved most recently, so a second controller takes over by using it.

**Arcade layout** — the default for every controller:

| Action | Xbox | PlayStation | Switch | Steam Deck |
|---|---|---|---|---|
| Pitch and roll | Left stick | Left stick | Left stick | Left stick |
| Yaw (left / right) and throttle (up / down) | Right stick | Right stick | Right stick | Right stick |
| Shoot (hold) | RT | R2 | ZR | R2 |
| Missiles | LT | L2 | ZL | L2 |
| Flares | LB | L1 | L | L1 |
| Bombs | RB | R1 | R | R1 |
| Napalm (bottom button) | A | ✕ | B | A |
| Aiming laser (left button) | X | □ | Y | X |
| Day / night (top button, or View) | Y or View | △ or Create | X or − | Y or View |
| Camera distance | D-pad ↑ / ↓ | D-pad ↑ / ↓ | D-pad ↑ / ↓ | D-pad ↑ / ↓ |
| Radar range | D-pad ← / → | D-pad ← / → | D-pad ← / → | D-pad ← / → |
| Start · Pause / Resume · Restart on game over | Menu | Options | + | Menu |

The right face button does nothing in flight.

**Classic layout** — the mapping the game had before:

| Action | Input (Xbox names) |
|---|---|
| Yaw and throttle | Left stick |
| Roll and pitch | Right stick |
| Shoot (hold) | RT |
| Bomb | A or B |
| Missiles | X |
| Flares | Y |
| Napalm | LB |
| Aiming laser | RB |
| Camera distance · radar range | D-pad ↑ / ↓ · ← / → |
| Start · Pause | Menu |

**Tuning** — Settings → Controls → Gamepad shows the controller in use and tunes its type:

- layout (Arcade or Classic), swap sticks, invert pitch, invert yaw, sensitivity, dead zone;
- each controller type keeps its own tuning: Xbox-style, PlayStation, Nintendo Switch, Steam Input / Steam Deck, Other;
- with no controller in use, a **Controller type** picker chooses whose tuning is shown;
- the tuning is stored with the pilot and travels in the export code. The controller's name is shown and never stored.

There is no per-button editor. On a Steam Deck, Steam Input can remap single buttons.

**Menus by gamepad:**

- D-pad or left stick ↑ / ↓ moves between controls. ← / → changes a slider, a list or a Hangar tab.
- The bottom button confirms and the right button goes back (A and B on Xbox, ✕ and ○ on PlayStation).
- **Switch controllers:** A (the right button) confirms and B (the bottom button) goes back, as on the console.
- Back does what `Esc` does: it closes Settings and the Hangar, and resumes from pause.
- Every menu can be driven this way, including the multiplayer room picker and its create-room form. A text field needs the device's on-screen keyboard.

**Button prompts** — the game names buttons the way the controller in use prints them. Settings → Display → **Button prompts** overrides the guess: Auto, Xbox, PlayStation, Nintendo or Steam Deck. The choice also sets which button confirms and which goes back. Use it when the names are wrong:

- **Windows:** Chrome and Edge see most controllers as an Xbox pad. A DualSense or a Switch Pro Controller connected through Steam or a driver tool shows Xbox names.
- **Steam Input:** every controller is presented as an Xbox pad.
- **Safari with a Nintendo controller:** the confirm button may be the wrong one.

Stick deflection is analog: a partly moved stick steers gently. Keyboard and controller work at the same time.

### Steam Deck

The Deck's built-in controls work in the browser as a gamepad, with the Arcade layout and Deck button names.

**Game Mode:**

1. Add Chrome to Steam as a non-Steam game.
2. In its controller settings choose the **Gamepad with Mouse Trackpad** template. The **Web Browser** template sends only keyboard and mouse, and the game then sees no controller.
3. Chrome installed as a Flatpak needs access to controllers once. In Desktop Mode run:

   ```sh
   flatpak --user override --filesystem=/run/udev:ro com.google.Chrome
   ```

**Desktop Mode** works too. There Steam also types keys for some buttons, so B sends `Esc`: in flight, B pauses.

**Button names:** the game shows Deck names (A, B, X, Y, L1, R1, L2, R2, View, Menu) when it recognises the Deck. If it shows other names, set Settings → Display → Button prompts → Steam Deck.

**Gyro:** browsers do not give a page the controller's gyro, so the game has no gyro code. Use Steam Input instead:

- **Gyro → As Joystick**, on the right stick. In the Arcade layout the right stick is yaw and throttle; in the Classic layout it is roll and pitch. Or
- **Gyro → As Mouse**, with Mouse steering on in Settings → Controls: the plane then steers toward where the gyro moves the cursor.

In both cases pick an activation that suits you, for example "right trackpad touch", so the gyro steers only while you want it.

### Switch controllers

- A **Pro Controller** and a **pair of Joy-Cons** fly the same layouts as other gamepads, button for button by position. The names shown are Nintendo's (see the Switch column above).
- **One Joy-Con held sideways** flies a compact layout of its own:

  | Action | Input |
  |---|---|
  | Pitch and roll (yaw follows the roll) | Stick |
  | Throttle | Automatic; hold the bottom button to boost |
  | Shoot (hold) | SR |
  | Missiles | SL |
  | Bombs | Right button |
  | Flares | Left button |
  | Napalm | Top button |
  | Pause | + or − |

  Its buttons are named by position, because the printed letters point the wrong way when it is held sideways. In menus its stick moves the focus and its right button confirms.
- In menus, A confirms and B goes back (see [Gamepad](#gamepad)).

### Menus & Settings

- **Start menu:** the world is generated behind it, but nothing moves or fires until **Start**. Three steps (`ui/startFlow.js`):
  1. **Map** — the Islands (any seed: ◀ ▶, 🎲, or type one), or the **Toybox**: small places from childhood with a mission of a few minutes in each, one to three stars for time against target.
  2. **Mode** — what that map has. Solo: **Conquest** and **Plot** (Freaky mode's monster story) on the islands, a **Mission** in each Toybox place. Online rooms: TDM, capture the flag, co-op, PvP, shared skies, rotation — choosing one opens the server's room picker with that mode and map preselected. The Plot is never a room mode.
  3. **Fly** — the difficulty and Start. A gamepad's Start flies the choices shown from any step; `Enter` activates the focused button (Next → the mode in use → Start: three presses to fly).

  A multiplayer room page opens on the last step only: the room has already chosen the map and the mode. The menu also lists the controls and your best score.
- **Pause menu** (`Esc` / Start): Resume · Restart · Settings. On a phone it also has the one-tap preset switch.
- **Game over and debrief:** Restart (a new map) · **Replay this map** (same seed). The debrief summary shows the map seed.

**Settings** are saved in the browser and apply at once. At the top is the **Language**: Polski or English (until you choose, your browser's language decides). Below it are four folding groups:

| Group | Settings |
|---|---|
| **Sound** | Volume · Mute |
| **Game** | Difficulty (Easy / Normal / Hard — enemy damage, fire rate and interceptor timing) · Ace Hunt · Freaky mode · Time of day |
| **Display** | Graphics · Frame limit · Reduced motion · Camera distance · Radar range · Button prompts · Show controls & debug panels |
| **Controls** | Mouse steering · Invert pitch (keyboard and mouse) · Keyboard (key bindings) · Gamepad (tuning) · on a phone: Touch controls |

Sound and Game start open; Display and Controls start folded. On a phone, Controls starts open with Touch controls first.

- **Graphics** — Auto, Low, Medium or High. Auto picks High on a desktop, Medium on a touch device and Low without a graphics card, and lowers the drawing resolution while the frame rate stays low. The levels change shadows, forests, resolution, smoothing and particle counts, never the map or the flight. `?graphics=low|medium|high` overrides the setting for one page.
- **Frame limit** — Off, 60 or 30 frames a second, to save battery and heat. The flight does not change with it. In menus and in pause the scene is drawn 30 times a second at most, whatever the choice.
- **Show controls & debug panels** — off by default.
- **Reduced motion** — Auto, On or Off. Auto follows the system's "reduce motion" setting; On and Off override it. With reduced motion:
  - tubes stop drifting, rising and swaying, and the hearts in them stop sliding;
  - free hearts stop swirling (they still spin, bob and glow);
  - the camera's speed zoom stops at 80° instead of 88°, and explosions do not shake it;
  - the boss tint is steady, alerts and banners appear without zooming in, and warnings show steadily instead of blinking.
- **Camera distance** — Close, Normal or Far. Also the `Z` key and D-pad ↑ / ↓.
- **Radar range** — Near, Normal or Far. Also the `O` key and D-pad ← / →.
- **Button prompts** — which controller's button names to show (see [Gamepad](#gamepad)).
- **Mouse steering** — on a touch device it is off while the touch controls are active; the saved choice is kept.

**First-flight hint** — on the first flight a small Controls panel shows the controls for the input in use: your own key bindings, the phone preset on screen, or the gamepad layout with that controller's button names. It appears once for each kind of input (keyboard and mouse, touch, gamepad). It goes away on a click or tap, on **Got it**, on `Enter`, or by itself after 12 seconds of flight. Settings → **Show controls hint again** brings every hint back.

All menus work with mouse, keyboard (Tab, Enter/Space, Esc), touch and gamepad.

### Maps and menus

- **Start menu map chooser:** a north-up preview of the current map, with its name, seed, island count, base count and highest summit. Use ◀ / ▶ for the neighbouring seeds, 🎲 for a random new map, or type a seed. Choosing a map reloads onto it and comes back to the start menu.
- **Main menu button:** the pause menu, game-over screen and debrief all have one. It returns to the start menu on the current map. In multiplayer, the button opens the room picker instead.

### Freaky mode: quest story and bosses

Freaky mode (the **Plot** mode in the start menu) is one story in ten chapters, flown in order. Each chapter is four quests and ends with a giant boss. K summons a boss at once.

A low note is heard under the islands every 47 seconds, and it wakes things that should sleep. Commander Cole and Dr. Voss want to know who is ringing the Bell; Casimir Rook of Meridian, a private army, seems to be; a man who will not show his face knows more than he says.

- **Talking heads:** whoever speaks is shown on a small screen above the minimap, drawn in code (`src/ui/portraits.js`): moods, blinking, a mouth that follows the text. They brief a quest, react when it is done and comment on the boss fight as its stages fall. Aces and wingmen have a face too, behind a visor.
- **Progress is saved** in the browser when a chapter is finished. The last step of the start menu shows the chapter to fly, with ◀ ▶ for any chapter already reached. A flight that starts later in the story opens with a one-line recap.
- **Story log:** the pause menu lists what has been said in this flight.
- After chapter 10 the story starts again, with tougher bosses.

The script is data: `src/game/questData.js`.

| Boss | Where it appears | Attacks |
|---|---|---|
| GORGAZON, kaiju | rises from the sea | atomic breath beam, energy volleys |
| KRAKOTH, kraken | surfaces from the deep | tentacles under you, volleys, squidlings that latch on |
| MAGMAROK, magma golem | erupts from the highest peak | lava bombs, volleys |
| TITAN-9, mech | awakens in a village | homing missiles, eye laser |
| SPECIMEN 47, alien | breaks out of a base | acid spray, volleys, facehuggers |
| STAHLMOND ZOMBOT | descends from the Moon (flies) | plasma bursts, beam |
| VYRMATHRAX, dragon | wakes in its mountain lair (flies) | fire breath, fireballs, wyrmlings |
| LEVIATHAN, sea serpent | coils up from the abyss | water jet, coils bursting from the sea, volleys |
| PYRRHAX, phoenix | blazes down from the sun (flies) | fire nova, fireballs, fire breath; **reborn once** at half HP |
| THE HYDRA | rises from a marsh by a village | acid, venom bursts and volleys from each of its three heads |

**How bosses fight:**
- **Facing:** a boss turns toward its target and attacks only along where its mouth faces. Beams and fire breath sweep slowly, so flying across them escapes.
- **Phases:** bosses start guarded. Shoot off the parts marked with a ring (back plates, arms, wings, rockets…); the line under the boss's HP bar says which. Only then can the body be hurt.
- **Bombs and napalm:** they work on bosses as well as guns and missiles. A bomb bursts on a boss's body, and its blast reaches the boss's feet or back. Napalm splashed on a boss, or a boss standing in burning napalm, sets it on fire; more napalm burns hotter.
- **Enraged:** below half HP, a boss becomes enraged.
- **Escape:** after 5 minutes, a boss escapes; in a quest it returns later.

### Mission & Feedback

- **Objective panel** (above the ammo bars): the one place for what to do next. With a Freaky mode quest running it shows the quest (chapter, step, title, objective with a progress bar, distance and bearing to its beacon); otherwise the nearest base not yet eliminated, with units left, distance and a bearing arrow. Bases conquered sit underneath either way. Eliminate every base for **Mission complete** (+1000 score).
- **Threats:** a red arc at the screen edge points to where a hit came from. PULL UP, CEILING, BOUNDARY and LOW HP warnings blink before they end the run.
- **Lock-on reticle:** green or orange for hostiles, blue ("NON-HOSTILE") for tankers and balloons. Missiles home on exactly what the reticle shows.
- **Feedback:** an engine hum and wind follow airspeed. Kills flash the hit marker gold with a confirm sound. Explosion size depends on the weapon.

---

## Splash Screen

Disabled by default — set `SPLASH_ENABLED = true` in `src/config.js`. When enabled, a full-screen intro sequence plays and the simulation holds until it is dismissed. A blinking `— press any key —` prompt appears first; the first keydown or click starts the animation.

| Phase | Detail |
|---|---|
| Prompt | Blinking `— press any key —` in terminal font; waits indefinitely for first input |
| Title type-out | `Vibe Pilot` spelled letter-by-letter in **Orbitron** (bold aeronautic font, glowing green) at 110 ms / char |
| Cursor | Blinking block cursor follows the growing text |
| Title fade | 900 ms pause → title opacity transitions to 0 over 600 ms |
| Subtitle type-out | `Objective: Crush enemies` spelled in **Share Tech Mono** (terminal style, dimmer green) at 55 ms / char |
| Dismiss | 1.8 s pause → cursor stops, entire overlay fades over 1 s → element removed from DOM |
| Input guard | All keydown events are suppressed while the splash element exists |
| Speed on dismiss | Speed set to `maxSpeed × 0.5` as the splash fades — plane appears already in motion |

---

## Sound

All sounds are synthesized via the **Web Audio API** — no external files or libraries are required. One shared audio context is created on the first key press, click or touch (browser autoplay policy); sounds route through a master gain (`V` mutes), noise buffers are generated once and reused, and at most 24 voices play at once.

| Event | Sound | Synthesis |
|---|---|---|
| Splash character typed | Mechanical key-click | Short white-noise burst, steep exponential decay (40 ms) |
| Enemy hit / hit marker | Key-click | Same noise burst as splash click |
| Player takes damage | Heavy thud | Sine sweep 130 → 35 Hz + noise transient, 220 ms |
| Bomb dropped | Falling whistle | Sine sweep 600 → 180 Hz, 380 ms |
| Missiles launched | Rocket sizzle | Band-passed noise 2 200 → 800 Hz (exhaust hiss, 1.6 s) + short 140 → 40 Hz sine ignition thud |
| Napalm dropped | Low rumble | Sawtooth sweep 90 → 30 Hz, 320 ms |
| Bomb / missile / napalm hits enemy | Key-click | Fires once per detonation when ≥ 1 unit is in AoE range |
| Enemy shoots (nearby) | Short sawtooth pew | Sawtooth sweep 400 → 80 Hz, 90 ms; only audible within 300 units |
| Gun trigger on 0 ammo | Dry metallic tick | 25 ms high-passed white noise (> 3 kHz), sharp transient — fires once per cooldown so held trigger doesn't spam |

---

## HUD

### Panels

- **Player Stats** — HP · Score · Level · XP / XP to next level · bullet damage multiplier
- **Controls** — key bindings · current bullet damage value
- **Target Info** — distance to nearest airborne enemy · nearest hostile ground unit · nearest marker
- **Debug Info** — collision box legend (toggled with `B`) · wing trail toggle reminder (`N`)
- **Coords / Nav** — current player X / Y / Z world position · heading / pitch / bank angles
  - **Angular rate bars** — dual progress bars flanking axis label (`[neg▓] P [▓pos]`): orange fills left for negative rate, green fills right for positive; numeric value shown to the right
  - **Speed bar** — blue bar spanning min → max speed range
- **Ammo HUD** — five rows (GUN / BOMB / MSLE / FLRE / NALM), each with a fill bar, `XX/MAX` count, and live reload countdown
- **Conquered Panel** — four scrolling ticker rows: `BASE` (cyan) · `★ CNS` constellations (gold) · `◆ RNG` corridors (orange) · `⚡ TUB` tubes (cyan); panel and rows are hidden until first entry

### Transient Elements

- Kill notifications (right edge, slide-out)
- Congratulations banner (centre screen, on base / squadron / constellation / corridor / tube completion)
- Tube ribbon banner (on tube completion)
- Hit-confirm crosshair (CoD-style, flashes on every damage dealt)
- Paused overlay
- Game Over overlay

### Mission Debrief (`G` key)

Shown automatically on death (4 s delay, giving the debris animation time to play); toggled with `G` thereafter. Displays four strip charts sampled once per second throughout the session:

| Strip | Colour | Scale |
|---|---|---|
| HP | Red | Fixed 0 – 100 |
| Score | Blue | Auto (peak) |
| XP | Green | Auto (peak) |
| Level | Gold | Auto (peak) — separate axis so single-digit level values aren't crushed by large XP totals |

---

## World

### Boundaries

| Constant | Value |
|---|---|
| `MAP_BOUNDARY` | 2 000 |
| `groundLevel` | -50 |
| `waterLevel` | `groundLevel + 0.5` |
| `ceilingLevel` | 150 |

### Terrain

- Ground plane
- Water plane
- Ceiling plane
- Islets — raised fractal-shaped platforms scattered across the map
  - Count: configurable (`numIslets`)
  - Radius range: 200 – 500 units (bounding circle)
  - Positioned within `MAP_BOUNDARY * 0.8`

### Islet Generation

Islet shapes are generated procedurally at world init via a fractal polygon algorithm. The mode is set by the `ISLET_MODE` constant at the top of `src/world/world.js`.

| Constant | Default | Description |
|---|---|---|
| `ISLET_MODE` | `'A'` | `'A'` = midpoint displacement (organic) · `'B'` = Koch snowflake (geometric) |
| `ISLET_ITERATIONS` | `4` | Subdivision iterations — higher = more detail and more polygon points |
| `ISLET_ROUGHNESS` | `0.35` | Mode A only — radial displacement amplitude (0.2 subtle → 0.5 jagged) |

**Mode A — Midpoint displacement**: Starts with 8 equally-spaced points on a circle. Each iteration bisects every edge and displaces the midpoint radially by a random amount (amplitude halves each iteration). 4 iterations (default) → 128 points per islet.

**Mode B — Koch snowflake**: Starts with an equilateral triangle inscribed in the bounding circle. Each iteration replaces every edge with a 4-segment bump. 3 iterations → 192 points per islet.

Collision functions (`isOnAnyIslet`, `clampToIslet`) use the real polygon via ray-casting point-in-polygon and nearest-edge clamping. The minimap draws the actual polygon outline.

---

## Player

### Mesh Components

| Part | Geometry |
|---|---|
| Body (fuselage) | `CylinderGeometry(0.45, 0.6, 4)` |
| Nose | `ConeGeometry(0.45, 1.2)` |
| Left / right wing | `BoxGeometry(6, 0.2, 1.5)` |
| Tail fin | `BoxGeometry(0.2, 1.5, 1)` |
| Horizontal stabiliser | `BoxGeometry(2.5, 0.15, 0.8)` |
| Wing barrel launchers | Dark-grey cylinders at each wingtip (±5.9, −0.12, 0.55) |
| Bomb pod | Horizontal cylinder under centre fuselage (0, −0.78, 0.2) |
| Napalm containers | Two small angled cylinders under rear body (±0.36, −0.68, −1.4) |

### Collision

| Type | Radius / Method |
|---|---|
| Markers | `Box3` union of all parts expanded by `markerRadius = 5` — full wingspan |
| Collectibles & tube orbs | `Box3` union of all parts expanded by `collectibleRadius = 1.5` |
| Enemy bullets | Sphere — `planeSphereRadius = 2.5` |
| Structural (world, units) | 6× `Box3` (one per component), updated per frame |

### Wing Trails

Two particle trails rendered as `THREE.Points` with `vertexColors`, one per wingtip.

| Property | Value |
|---|---|
| `TRAIL_LENGTH` | 70 points |
| Point size | 0.55 units |
| Colour at tip | Bright blue-white |
| Colour at tail | Near-black (fades to background) |
| Fade curve | `pow(1 - i/TRAIL_LENGTH, 1.8)` |
| Toggled with | `N` key |

- `frustumCulled = false` prevents the trail from disappearing based on heading.
- Each frame the ring-buffer shifts forward one slot via `TypedArray.copyWithin`, inserting the current wing-tip world position at index 0.
- Trails start hidden on spawn.

### Targeting Aids

- Aiming laser — `THREE.Line` attached to plane, toggled with `F`
- Goal cone — bright, see-through, bobbing over the current goal (Toybox stages, the Islands' objective): `src/effects/targetCone.js`
- Marker arrow — yellow cone indicator (wing-mounted)
- Ground target arrow — green cone indicator
- Enemy arrow — white cone indicator
- **Lock-on reticle (G20)** — full-screen canvas overlay drawn after each frame. Finds the nearest hostile target (ground, air, enemy fighters) and projects it to screen coordinates. Four corner brackets in **orange** when tracking; turn **green** and show `LOCK` when the target is within ~45° of the plane's forward vector. Reticle is hidden when missile ammo is 0 or on game over. Target refreshes every 3 frames.

---

## Flight Model

### Speed

| Constant | Value |
|---|---|
| `maxSpeed` | 0.8 |
| `minSpeed` | 0.02 |
| `acceleration` | 0.003 |
| `deceleration` | 0.002 |
| `naturalDeceleration` | 0.0005 |

### Rotation

| Constant | Value |
|---|---|
| `maxPitchRate` | 0.025 rad/frame |
| `maxRollRate` | 0.035 rad/frame |
| `maxYawRate` | 0.030 rad/frame |
| `rotAccel` | 0.00085 rad/frame² |
| `rotDamping` | 0.85 |

---

## Weapons

### Machinegun (`Space`)

| Property | Value |
|---|---|
| Base damage | `round(1 × playerDamageMultiplier)` |
| Speed | 1.8 |
| Life | 150 frames |
| Cooldown | 4 frames |
| Geometry | `SphereGeometry(0.3)` |
| Colour | `0xffa500` |
| Starting ammo | 60 — increases **+5 per level** |
| Reload time | ~3 s |

### Bombs (`E`)

| Property | Value |
|---|---|
| Damage | `round(40 × playerDamageMultiplier)` |
| AoE radius | 50 |
| Cooldown | 45 frames |
| Gravity | 0.008 /frame |
| Visual | Dark cylinder body + cone nose + 4 cross-fins (pre-baked geometry group) |
| Starting ammo | 4 — increases **+1 every 5 levels** |
| Reload time | ~5 s |

### Homing Missiles (`R`)

| Property | Value |
|---|---|
| Damage | `round(80 × playerDamageMultiplier)` + AoE splash (radius 25) |
| Launch speed | 0.5× bullet speed |
| Top speed | 2× bullet speed (ramps up after drop phase) |
| Drop phase | 22 frames — nose dips before homing engages |
| Launch | Paired — two missiles from wingtip launchers |
| Visual | Silver body cylinder + dark nose cone + 4 delta fins + orange engine glow sphere |
| Trail | Orange particles every 2.5 frames, 20-frame life |
| Starting ammo | 3 — increases **+1 every 10 levels** |
| Reload time | 10 s |

### Flares (`Q`)

| Property | Value |
|---|---|
| Effect | Deflects all enemy bullets for 3 s |
| Visual | 20 gold particles in symmetric angel-wing arcs |
| Particle life | `FLARE_DURATION` (180 frames) |
| Spread speed | 0.05 – 0.10 units/frame |
| Starting ammo | 2 — increases **+1 every 10 levels** |
| Reload time | 15 s |

### Napalm Bomb (`X`)

| Property | Value |
|---|---|
| Damage | `max(1, round(15 × playerDamageMultiplier))` per tick · cluster patches: `max(1, round(15 × 0.05 × mult))` = 1 minimum |
| AoE radius | 55 (full patch) · 15 per cluster patch |
| Visual | 50 scatter orbs launched in a forward carpet; each orb creates a small fire patch on landing |
| Scatter pattern | Strong forward bias (0.75 – 1.25× forward vector), side spread `±0.09` — elongated along flight direction |
| Starting ammo | 2 — increases **+1 every 10 levels** |
| Reload time | 8 s |

### Explosions

| Property | Value |
|---|---|
| `explosionDuration` | 400 ms |
| `explosionMaxSize` | 50 |
| Geometry | `SphereGeometry(1)` |
| Colour | `0xffa500` |
| Triggers | Bomb impact · missile impact · unit destruction · enemy bullet hitting player |

---

## Enemy Units

> Spawned and respawned by `spawnSingleEnemy()`. Count: `numEnemies = 10`.

### Type: Fighter (Plane)

| Property | Value |
|---|---|
| Parts | fuselage · 2× wing · tail fin |
| Level range | 1 – 3 |
| HP | `enemyPartHP × 4 × level` |
| Speed | `enemySpeed = 0.05` |
| Scale | `enemyScale = 2` |
| XP reward | 25 |
| Colour | random from `enemyColors[]` |

### Behaviour

- Constant linear velocity across XZ plane
- Respawns immediately on destruction

### Enemy Bullets

| Property | Value |
|---|---|
| Damage | 15 |
| Speed | 1.2 |
| Life | 200 frames |
| Collision radius | 2.8 |
| Geometry | `CylinderGeometry(0.75, 0.75, 5.5)` body + `ConeGeometry(0.75, 2)` tip |
| Impact | Triggers explosion at hit point |

---

## Base Fences

Each land base (airbase and forward base) is enclosed by a perimeter fence that hugs the islet coastline. Fences are built once at world init by `buildBaseFences()`.

### Features

| Feature | Detail |
|---|---|
| **Polygon-hugging path (F1)** | Per-angle ray cast against the islet polygon; fence posts sit at `min(fenceRadius, coastlineDistance × 0.84)` from base centre, so the fence follows the island shape |
| **Gate (F2)** | One hex edge facing the map centre has no fence posts; instead it has a full watchtower at each corner and a horizontal crossbar between them. All gate parts are **linked** — destroying any one (tower, flag, or crossbar) removes the entire gate instantly |
| **Watchtowers (F3/F9)** | Full towers at every hex corner: `BoxGeometry` body (height 10), flat `CylinderGeometry` observation deck, thin flagpole, and an animated red `PlaneGeometry` flag at the tip. Gate corners use the same tower style. Each tower mounts a `SpotLight` searchlight that sweeps a 90-unit radius arc; the airport control tower gets a wider 140-unit arc light |
| **Barbed wire (F4)** | A `THREE.Line` traces a zigzag above the top rail per edge (alternating ±0.6 unit lateral offset per post). Tracked in the fence registry and removed by explosions |
| **Destructible posts (F5)** | Every fence element is individually tracked in `_fenceRegistry`: posts, towers, rails, barbed wire, sandbags, gate parts, and flags. Bombs use full `bombAoERadius` (50) for fence damage; missiles use `missileAoERadius × 0.5` |
| **Sandbag berms (F8)** | Every 3rd fence segment has two stacked `BoxGeometry` sandbag blocks on the inner side, slightly rotated for a natural look. Each sandbag is individually tracked and destructible |
| **Animated flags (F9)** | Each watchtower mounts a `PlaneGeometry` flag on a `THREE.Group` pivot at the pole tip. Every frame the pivot rotates to face the wind direction (derived from player heading) with a sine-wave sway. Flags stop animating once their tower is destroyed |
| **Damage state (F10)** | `notifyBase()` calls `_updateFenceDamageState()`; surviving posts are recoloured from grey (`0x6a6a5a`) toward burnt orange (`0x8B4513`) and tilted randomly as the base loses units |

### Key Functions

| Function | Signature | Description |
|---|---|---|
| `buildBaseFences` | `() → void` | Builds all fences at world init; populates `_fenceRegistry` and `_flagMeshes` |
| `_rayPolyIntersect` | `(ox, oz, dx, dz, poly) → number` | Returns distance along ray to the nearest polygon edge; used by F1 coastline hugging |
| `_damageFenceNear` | `(pos, radius) → void` | Removes all posts within `radius` of `pos`; called from bomb and missile detonation (F5). When a removed post is a `SpotLight`, sets `intensity = 0` (not `scene.remove` — removing a light triggers full shader recompilation) and splices from `_searchlights[]`. Non-light meshes are `scene.remove`d only — no `disposeGroup`, since tower geometries are shared across all towers |
| `_updateFenceDamageState` | `(bmId) → void` | Tints and randomly tilts fence posts proportional to base HP loss (F10) |

---

## Ground Units & Bases

### Unit Types

| Type | HP | Scale | Hostile | Shoots | Notes |
|---|---|---|---|---|---|
| `tank` | 20 – 60 | 3 | yes | yes | Turret yaws + barrel elevates [−15°, +45°] |
| `turret` | 30 – 75 | 3 | yes | yes | Fixed base; pivot yaws + barrel elevates |
| `truck` | 5 | 2.5 | no | no | — |
| `airport` | 150 | 1 | yes | no | Contains child turrets; must be destroyed first to expose turrets |
| `destroyer` | 120 – 300 | 5 | yes | yes | At water level; turret yaws + barrel elevates |
| `carrier` | 200 | 8 | no | no | At water level |
| `hangar (arch)` | 200 | 1 | no | no | Bomb damage only |
| `hangar (box)` | 200 | 1 | no | no | Bomb damage only |

### Base Groups

| Spawner | Units included | `bonusXp` | Count |
|---|---|---|---|
| `spawnAirbase` | airport · hangars · tanks · turrets | 500 | `numAirbases = 5` |
| `spawnForwardBase` | tanks · trucks · hangars | 250 | `numForwardBases = 8` |
| `spawnCarrierStrikeGroup` | carrier · destroyers · hangars | 150 | `numCarrierGroups = 2` |
| `spawnDestroyerSquadron` | destroyers | 150 | `numDestroyerSquadrons = 3` |

### Name Pools

| Base type | Name pool |
|---|---|
| Airbases | NATO phonetic alphabet (Alpha, Bravo, …) |
| Forward bases | Greek commanders (Achilles, Ajax, …) |
| Carrier fleets | Sea deities (Poseidon, Neptune, …) |
| Destroyer squadrons | War deities (Ares, Mars, …) |

---

## Airborne Squadrons

### Interceptor Waves (dynamic event)

After 1 minute of gameplay a random timer fires every 90 – 150 s, spawning a wave of interceptor fighters that actively hunt the player.

| Property | Value |
|---|---|
| Arm delay | 1 minute from game start |
| Repeat interval | 90 – 150 s |
| Wave count | Wave 1 = 3 fighters, +1 per wave, cap 6 |
| Spawn position | Random map-edge point at 80 – 200 m altitude |
| Speed | 0.16 – 0.22 (vs patrol fighters 0.10 – 0.14) |
| Steering | Velocity lerps toward player position each frame (factor 0.025 × dt); tracks player altitude clamped to `[groundLevel + 30, ceilingLevel − 20]` |
| HUD warning | Red `⚠ INTERCEPTORS INBOUND — WAVE N (X fighters)` banner for 4 s |
| Debug spawn | `I` key instantly triggers `spawnInterceptors()` |

### Hover Wing

- Name pool: `hoverWingNames` — Icarus · Pegasus · Hermes · Valkyrie · Zephyr · Aura
- Count: `numHoverWings = 3`
- `bonusXp`: 350

| Unit | HP | Collision R | Wing sub-spheres | XP | Hostile | Movement |
|---|---|---|---|---|---|---|
| Helicopter | 60 | 15 | ±25 (r 10), rotor disc | 80 | yes | Orbit |
| Balloon | 15 | 21 | — | 40 | no | Stationary |

### Strike Wing

- Name pool: `strikeWingNames` — Apollo · Talon · Falcon · Hawk · Raptor · Griffin
- Count: `numStrikeWings = 2`
- `bonusXp`: 500

| Unit | HP | Collision R | Wing sub-spheres | XP | Hostile | Movement |
|---|---|---|---|---|---|---|
| Fighter | 40 × level | 14 | ±28 (r 10) | 100 × level | yes | Linear |
| Tanker | 200 | 15 | ±65 (r 13) | 200 | no | Linear |
| AC-130 | 150 | 20 | ±70 (r 14) | 250 | yes | Orbit |

### Altitude Ranges (world Y)

| Unit | Min | Max |
|---|---|---|
| Helicopter | 40 | 70 |
| Balloon | 70 | 100 |
| Fighter | 50 | 110 |
| Tanker | 90 | 130 |
| AC-130 | 60 | 100 |

### Orbit Parameters

| Unit | Radius | Speed |
|---|---|---|
| Helicopter | 50 – 150 | ±0.003 – 0.006 rad/frame |
| AC-130 | 250 | ±0.001 – 0.003 rad/frame |

---

## Scoring & Progression

### Score Sources

| Source | Points |
|---|---|
| Hoop / marker | 10 |
| Collectible | 5 |
| Enemy fighter destruction | 25 |
| Air unit destruction | XP value (80 – 300) |
| Ground unit destruction | XP value (10 – 300) |
| Base elimination bonus | 150 – 500 |
| Constellation completed | +50 XP |
| Corridor completed | +75 XP |
| Challenge tube completed | 20 – 200 XP (proportional to orbs collected) |
| Free tube completed | +200 XP |

### XP & Levelling

| Constant / Rule | Value |
|---|---|
| Starting `xpToNextLevel` | 100 |
| Threshold growth per level | × 1.5 |
| `playerDamageMultiplier` gain (levels 1–20) | +0.25 per level |
| `playerDamageMultiplier` gain (levels 21+) | decreases by −0.01/level (level 21 = +0.24 … caps at 0) |

### Ammo Capacity Scaling (on level-up)

| Weapon | Increase |
|---|---|
| GUN | +5 per level |
| BOMB | +1 every 5 levels |
| MISSILE / FLARE / NAPALM | +1 every 10 levels |

> New capacity applies on next reload — current ammo is not auto-reloaded.

---

## Obstacles & Collectibles

### Obstacles

| Type | Geometry | Count |
|---|---|---|
| Pillar | `CylinderGeometry` | part of `numObstacles = 80` |
| Stalactite / stalagmite | `ConeGeometry` | part of `numObstacles` |
| Torus ring | `TorusGeometry` | `numHoopChains = 8` |

### Collectibles — Constellation System

- Count: `numCollectibleChains = 20` chains, each named after a star constellation (Orion, Cassiopeia, Perseus … Vela)
- `collectibleRadius = 1.5`, colour: `0x00ff44`
- Shape: extruded heart (`THREE.ExtrudeGeometry` + bezier `THREE.Shape`)
- **Bob animation**: each heart floats up/down `±2.5` units with a random phase (~0.022 rad/frame)
- **Heartbeat glow**: all hearts pulse with a slow double-thump emissive glow (`emissiveIntensity` 0.25 – 1.65, `~1 beat per 3.5 s`)
- Pickup: `+5 HP` (capped at 100), plays a rising healing arpeggio (523 → 659 → 784 Hz)
- Per-pickup notification: `★ Name N/total`; completing a chain awards +50 XP and adds an entry to conquered panel row 2

### Markers — Corridor System

- Each hoop chain is named `Corridor Alpha / Beta / … / Theta`
- Per-ring notification: `◆ Name N/total`; completing all rings awards +75 XP and adds an entry to conquered panel row 3

### Tubes

Two types of mathematical hollow tunnels are placed across the map — 3 challenge (cyan) + 3 free (orange). They look different on purpose:

- **Challenge = solid:** a wire cage over a glassy, pulsing wall, with a glowing gate ring and inward chevrons at each end. Close to the wall, a warning says `SOLID WALL — ENTER AT A GLOWING GATE`. On the minimap: a solid cyan ring.
- **Free = fly-through:** only a loose cloud of orange dots, with no wall. On the minimap: a dashed orange ring.

- Path types: helix · sine S-curve · corkscrew dive (random per tube)
- Named: `Tube Alpha / Beta / Gamma / Delta / Epsilon / …`
- Tube radius: at least 12 units (full player wingspan); capped to avoid self-intersection
- **Tubes move:** each tube drifts on a slow loop up to about 42 m from where it was placed, rises and sinks about 9 m, and sways up to 0.22 rad about its vertical axis (`TUBE_MOTION`). Its orbs slide back and forth along it. Walls and gates are tested in the tube's own frame.
- **Hearts move:** every constellation slowly revolves about its centre, in alternating directions, and each heart swirls on a small circle; hearts never sink into a hill (`HEART_MOTION`).
- Neither motion uses the seeded random generator, so every map stays the same.
- 11 heart-shaped orbs placed at even intervals along each tube's curve; orbs bob and pulse with the same heartbeat glow as free collectibles

#### Challenge Tubes (cyan)

| Mechanic | Detail |
|---|---|
| Entry | Fly in through either **open end** of the tube (t < 0.12 or t > 0.88) |
| Solid walls | Entering or exiting through the side wall is **fatal** (game over) |
| One-pass | Enter once through one end, exit once through the **other** end |
| Live HUD | Persistent centre-screen label shows `Tube Name  X / 11` while inside |
| Orb collection | Only counted when actively in a run (entered state) |
| Exit scoring | XP = `max(20, round(200 × collected / total))`; notification shows orb count, percentage, and XP |
| Abort | Exiting back through the **entry end** cancels the run cleanly with no penalty |
| Completion | Tube cage, wall, gates and remaining orbs removed; ribbon banner shown |

#### Free Tubes (orange)

- Open entry: fly in or out anywhere, as many times as desired
- Collect all 11 orbs in any order: awards `TUBE_XP = 200` XP, fires a ribbon banner
- One-time completion: tube removed when all orbs are picked up

---

## Minimap

| Property | Value |
|---|---|
| Canvas size | 400 × 400 px |
| `MINIMAP_VIEW_RANGE` | 750 units |
| Shape | Circle (clipped) |
| Orientation | Rotates to player heading |
| Sweep period | 3 s |

### Radar Sweep

The minimap operates as a real radar:

- Three concentric range rings at 33 / 66 / 100 % of the view radius.
- A rotating sweep line completes one full revolution every 3 s; a pie-slice gradient trail fades behind it.
- On each sweep completion all entity positions are captured into a frozen `_radarBlips[]` snapshot. Blips do not move between sweeps — they update atomically once every 3 seconds.
- The terrain layer and landmarks move with that same snapshot, so the whole radar picture refreshes once per sweep.

### Terrain layer (`ui/terrainMap.js`)

Baked once per map from the real heightfield, under the radar:

- **Relief:** hypsometric tints (beach, lowland green, upland olive, rock, summit), with hill shading lit from the north-west.
- **Contours (isohypses):** every 10 m above the sea, with a bolder index line every 50 m.
- **Coast and sea:** a bright coastline; the sea is dark blue.
- **Landmarks:**
  - each island's summit (▲ with its height)
  - villages (house icon and label)
  - ruins (✕)
  - lighthouses (blinking beacons)
  - sea stacks (hazard dots)

### Legend

| Symbol | Colour | Meaning |
|---|---|---|
| Dot | Red | Airborne enemy fighter |
| Dot | Orange | Hostile ground unit |
| Dot | White | Non-hostile ground unit |
| Dot | Yellow | Marker |
| Dot | Green | Collectible |
| Triangle ▲ | Red | Hostile air unit |
| Triangle ▲ | Light blue | Non-hostile air unit |
| Square ■ | Cyan | Active base |
| Label `name N/T` | — | Base name with alive/total count |
| Ring ○ | Cyan (solid) | Challenge tube: solid walls, enter at the gates |
| Ring ○ | Orange (dashed) | Free tube: fly through anywhere |
| Triangle ▲ | White (centre) | Player |

---

## Configuration Reference

### World

| Constant | Default | Description |
|---|---|---|
| `MAP_BOUNDARY` | 2 000 | Half-extent of the playable square in world units. |
| `groundLevel` | -50 | Y position of the ground and water planes. |
| `ceilingLevel` | 150 | Y position of the ceiling plane. |
| `waterLevel` | `groundLevel + 0.5` | Y position of the water surface mesh. |

### Flight

| Constant | Default | Description |
|---|---|---|
| `maxSpeed` | 0.8 | Maximum forward speed (units/frame). |
| `minSpeed` | 0.02 | Minimum forward speed; plane never fully stops. |
| `acceleration` | 0.003 | Speed gained per frame when `W` is held. |
| `deceleration` | 0.002 | Speed lost per frame when `S` is held. |
| `naturalDeceleration` | 0.0005 | Passive speed bleed each frame with no throttle input. |
| `maxPitchRate` | 0.025 | Maximum pitch angular velocity (rad/frame). |
| `maxRollRate` | 0.035 | Maximum roll angular velocity (rad/frame). |
| `maxYawRate` | 0.030 | Maximum yaw angular velocity (rad/frame). |
| `rotAccel` | 0.00085 | Angular acceleration per frame while a rotation key is held. |
| `rotDamping` | 0.85 | Multiplier applied to rotation rate each frame with no key held. |

### Weapons

| Constant | Default | Description |
|---|---|---|
| `bulletDamage` | 1 | Base bullet damage before `playerDamageMultiplier`. |
| `bulletSpeed` | 1.8 | Bullet travel speed (units/frame). |
| `bulletLife` | 150 | Frames before a bullet is removed. |
| `shootCooldownTime` | 4 | Minimum frames between two player shots. |
| `bombDamage` | 40 | Direct hit damage per bomb before multiplier. |
| `bombAoERadius` | 50 | Radius of bomb AoE damage zone. |
| `bombCooldownTime` | 45 | Minimum frames between two bomb drops. |
| `gravity` | 0.008 | Downward velocity added to a bomb per frame. |
| `missileDamage` | 80 | Missile direct hit damage before multiplier. |
| `missileAoERadius` | 25 | Radius of missile AoE splash. |
| `FLARE_DURATION` | 180 frames | How long flares deflect enemy bullets (~3 s). |
| `napalmDamage` | 8 | Napalm damage per tick before multiplier. |
| `napalmRadius` | 55 | Radius of napalm patch. |

### Enemies

| Constant | Default | Description |
|---|---|---|
| `numEnemies` | 10 | Total airborne enemy fighters alive at any time. |
| `enemySpeed` | 0.05 | Constant movement speed of enemy fighters (units/frame). |
| `enemyScale` | 2 | Uniform scale applied to all enemy fighter meshes. |
| `enemyPartHP` | 1 | HP per mesh part; total HP = `enemyPartHP × 4 × level`. |
| `enemyBulletDamage` | 15 | Damage dealt to the player per hostile bullet hit. |
| `enemyBulletSpeed` | 1.2 | Travel speed of all hostile bullets (units/frame). |
| `enemyBulletLife` | 200 | Frames before a hostile bullet is removed. |
| `hostileUnitShootingRange` | 600 | Distance within which a hostile unit will open fire. |
| `hostileUnitShootingCooldownTime` | 120 | Frames between successive shots from a single unit. |

### Spawn Counts

| Constant | Default | Description |
|---|---|---|
| `numAirbases` | 5 | Number of airbase complexes generated at world init. |
| `numForwardBases` | 8 | Number of forward operating bases generated at world init. |
| `numCarrierGroups` | 2 | Number of carrier strike groups generated at world init. |
| `numDestroyerSquadrons` | 3 | Number of destroyer-only naval squadrons generated at world init. |
| `numHoverWings` | 3 | Number of Hover Wing airborne squadrons. |
| `numStrikeWings` | 2 | Number of Strike Wing airborne squadrons. |
| `numObstacles` | 80 | Total obstacle objects distributed across the map. |
| `numCollectibleChains` | 20 | Number of collectible constellation chains. |
| `numHoopChains` | 8 | Number of torus hoop corridor chains. |
| `numChallengeTubes` | 3 | Number of cyan challenge tubes (one-pass, orb-ratio scoring). |
| `numFreeTubes` | 3 | Number of orange free tubes (open entry, full XP on all orbs). |

---

## Functions Reference

Functions live in the ES modules under `src/` (see [Project Structure](#project-structure)); search the tree for a name to find its module.

### Utility

| Function | Signature | Description |
|---|---|---|
| `randomRange` | `(min, max) → number` | Uniformly distributed random float in `[min, max)`. |
| `addXP` | `(amount) → void` | Adds XP, triggers level-up loop if threshold crossed, scales ammo caps, updates HUD. |
| `updateDamageUI` | `() → void` | Refreshes the bullet damage readout in the Controls panel. |

### Wing Trails

| Function | Signature | Description |
|---|---|---|
| `createWingTrail` | `() → TrailData` | Allocates a ring buffer for positions and colours, builds a `THREE.Points` object, returns `TrailData`. |
| `updateWingTrail` | `(trail, tipLocal) → void` | Converts tip to world space, shifts ring buffer, recomputes fade colours, marks attributes dirty. |

### UI / Notifications

| Function | Signature | Description |
|---|---|---|
| `showNotification` | `(text, isEliminated?) → void` | Spawns a kill notification that slides off-screen after ~8.5 s. |
| `showCongratsBanner` | `(bmName) → void` | Centred congratulations overlay; auto-fades after 2.5 s. |
| `addToConqueredRow` | `(rowEl, name) → void` | Appends an entry to a conquered ticker row; shows the row and panel on first entry. |
| `notifyBase` | `(unit) → void` | Decrements base alive count; on full elimination awards bonus XP and fires congrats/ticker UI. |

### Labels

| Function | Signature | Description |
|---|---|---|
| `createUnitLabel` | `(name, level, initialHp, maxHp) → LabelData` | Canvas-texture sprite with name, level badge, and HP bar. |
| `updateUnitLabel` | `(labelData, currentHp) → void` | Redraws HP bar on existing label canvas. |

### Ground Visuals

| Function | Signature | Description |
|---|---|---|
| `createGroundUnit` | `(type) → THREE.Group` | Builds mesh group for a named ground unit type with full `userData`. |
| `createHangar` | `(variant?) → THREE.Group` | Returns a hangar mesh in `'arch'` or `'box'` form. |

### Air Visuals

| Function | Signature | Description |
|---|---|---|
| `createHelicopterVisual` | `() → THREE.Group` | Fuselage, twin rotors, tail boom, tail rotor. |
| `createBalloonVisual` | `() → THREE.Group` | Sphere envelope, gondola, and connecting cable. |
| `createFighterVisual` | `() → THREE.Group` | Fuselage, swept wings, vertical tail, cockpit half-sphere. |
| `createTankerVisual` | `() → THREE.Group` | Wide fuselage, broad wingspan, four under-wing engines, T-tail. |
| `createAC130Visual` | `() → THREE.Group` | Boxy fuselage, wide wings, four engines, rear tail assembly. |

### Air Unit Lifecycle

| Function | Signature | Description |
|---|---|---|
| `createAirUnit` | `(type, x, y, z) → AirUnit` | Calls visual builder, sets position, creates label, initialises stats, adds to scene. |
| `destroyAirUnit` | `(au, idx) → void` | Explosion, remove group and label, splice from `airUnits`, award XP, call `notifyBase`. |

### Spawners

| Function | Signature | Description |
|---|---|---|
| `createIslets` | `(count) → void` | Generates fractal-polygon islets (mesh, polygon and bounding radius) and scatters hills on them. |
| `createObstacles` | `() → void` | Populates world with pillars, stalactites, and hoop chains. |
| `createAllUnits` | `() → void` | Master init: calls every spawner in order. |
| `spawnSingleEnemy` | `() → void` | Spawns one enemy fighter; called again immediately on kill. |
| `spawnCarrierStrikeGroup` | `(cx, cz) → void` | Carrier + escorts at water level. |
| `spawnDestroyerSquadron` | `(cx, cz) → void` | 2–3 destroyers in loose formation at water level. |
| `spawnAirbase` | `(cx, cz, islet) → void` | Airport, tanks, turrets, and hangars on an islet. |
| `spawnForwardBase` | `(cx, cz, islet) → void` | Tanks, trucks, and hangars on an islet. |
| `spawnHoverWing` | `(cx, cz) → void` | 2–3 helicopters (orbiting) + 1–2 balloons (stationary). |
| `spawnStrikeWing` | `(cx, cz) → void` | 2–3 fighters + optional tanker + optional AC-130 (orbiting). |
| `spawnCollectibleChains` | `(count) → void` | Constellation-named chains of green collectibles. |
| `spawnHoopChains` | `(count) → void` | Corridor-named torus hoop chains with score markers. |
| `spawnTube` | `(cx, cy, cz, type?) → void` | Mathematical tube (helix / S-curve / corkscrew). `type` is `'challenge'` (cyan, one-pass) or `'free'` (orange, open). |
| `computeSafeTubeRadius` | `(curve, maxRadius) → number` | Samples 40 points on the curve, finds minimum non-adjacent pairwise distance; returns the largest safe tube radius that prevents self-intersection. |
| `_nearestTubeT` | `(curve, pos) → {t, d}` | Finds the nearest t ∈ [0,1] on a CatmullRomCurve3 and the distance from `pos` to that point; used each frame for challenge tube wall/entry/exit detection. |
| `addCollectibleAt` | `(x, y, z) → void` | Single collectible at given world position. |

### Islet Helpers

| Function | Signature | Description |
|---|---|---|
| `clampToIslet` | `(px, pz, islet) → {x, z}` | `(px, pz)` if inside the islet polygon, otherwise the nearest point on its coastline. |
| `isOnAnyIslet` | `(px, pz) → boolean` | Whether XZ position lies inside any islet polygon. |
| `getNearestIslet` | `(x, z) → Islet` | Islet whose centre is closest to `(x, z)`. |

### Collision Math

| Function | Signature | Description |
|---|---|---|
| `pillarHitsBox` | `(px, pz, pr, box) → boolean` | Vertical cylinder vs AABB in XZ plane. |
| `coneHitsSphere` | `(apex, base, baseR, center, sphereR) → boolean` | Finite cone vs sphere using parametric projection. |

### Actions

| Function | Signature | Description |
|---|---|---|
| `fireBullet` | `() → void` | Spawns a bullet at the plane's nose with damage multiplied by `playerDamageMultiplier`. |
| `dropBomb` | `() → void` | Spawns a bomb with forward velocity; AoE + explosion on ground impact. |
| `fireMissile` | `() → void` | Fires two missiles from wingtip launchers with two-phase flight (drop then home). |
| `deployFlareEffect` | `() → void` | Spawns angel-wing particle burst; deflects enemy bullets for `FLARE_DURATION`. |
| `dropNapalm` | `() → void` | Scatters 50 napalm orbs; each landing orb leaves a small burn patch with fire particles. |
| `tryDropBomb` / `tryFireMissile` / `tryDeployFlares` / `tryDropNapalm` | `() → void` | Single-press actions shared by keyboard, mouse and gamepad: check ammo/cooldown, fire, start reload. |
| `fireHostileBullet` | `(unit) → void` | Enemy bullet from unit position directed toward player. |
| `createExplosion` | `(position) → void` | Spawns a growing/fading explosion sphere tracked by `updateExplosions(dt)`. |

### Game Lifecycle

| Function | Signature | Description |
|---|---|---|
| `destroyLogicalEnemy` | `(id, { reward = true }?) → void` | Removes a legacy fighter and respawns one; awards score/XP/streak unless `reward: false` (out-of-bounds recycling). Mutates `enemies` — call after iterating. |
| `triggerGameOver` | `() → void` | Sets `isGameOver`, stops plane, hides player mesh, spawns debris pieces, shows Game Over overlay. |
| `spawnPlaneDebris` | `() → void` | Spawns 6 box debris pieces with random velocities and angular velocities, falling under gravity. |
| `updateEffects` | `(dt) → void` | Central effects tick: burst particles, dying blink animations, debris physics, player damage blink, hit marker, memory debug update. |
| `showTubeRibbon` | `(name, xp?) → void` | Creates a cyan ribbon banner on tube completion showing earned XP; auto-fades like the congrats banner. |
| `updateRadarSnapshot` | `() → void` | Captures all entity positions + player pos/heading into `_radarBlips[]` and `_radarPlayerPos`. Called once per 3 s sweep cycle. |
| `animate` | `() → void` | Main `requestAnimationFrame` loop — physics, AI, collisions, HUD, camera, minimap. |
| `updateMinimap` | `() → void` | Draws radar rings, sweep trail, sweep line, then all frozen blips from `_radarBlips[]`. |
