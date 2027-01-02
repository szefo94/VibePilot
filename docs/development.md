# Working on the code

- [Run it](#run-it)
- [Checks and tests](#checks-and-tests)
- [Where things are](#where-things-are)
- [Rules worth knowing](#rules-worth-knowing)
- [Remarks made in the game](#remarks-made-in-the-game)
- [Recordings of how somebody plays](#recordings-of-how-somebody-plays)
- [The offline copy](#the-offline-copy)
- [Measuring performance](#measuring-performance)

## Run it

The game is static files with native ES modules. There is no build step, but it needs an HTTP server; opening `index.html` as a file does not work.

```sh
npm run serve            # or: python3 -m http.server 8000
# then open http://localhost:8000/
```

Playing needs nothing installed. For the checks: Node 24 or newer, and `npm install` once.

- `npm run serve:phone` serves the game to a phone in the same Wi-Fi and prints the address.
- `npm run mp-server` starts the multiplayer server, which also serves the game: [MULTIPLAYER.md](../MULTIPLAYER.md).

GitHub Pages publishes the `master` branch as it is: a push to `master` changes the live game.

## Checks and tests

**Before every commit:**

| Command | What it does |
|---|---|
| `npm run check` | Syntax and imports of every module; the preload and offline lists are current; the start menu does not load three.js |
| `npm run lint` | ESLint |
| `npm run test:sim` | Rules without a browser: physics, vehicles, controls, the Toybox catalogue, the story, translations (Node only) |

**In a browser.** These need Chrome, Edge or Brave: set `BROWSER_PATH` to it, or run `npx playwright-core install chromium` once. Run the ones that touch your change.

| Command | What it covers |
|---|---|
| `npm run test:browser` | The game as a whole, in many small probes; `-- name name` runs only those |
| `npm run test:start` | The start and restart guard: a game that does not come up says so |
| `npm run test:screen` | Which panels are on screen |
| `npm run test:key-hints` | The key list and the hints |
| `npm run test:vehicle-controls` | The keys of the vehicles |
| `npm run test:touch` | The phone overlay with real fingers |
| `npm run test:arcade-flight` | The Arcade flight model |
| `npm run test:mount` | The wyvern and the gryphon |
| `npm run test:copilot` | Every Toybox place finished by the co-pilot; `-- --only=rug`, `-- --mode=arcade` |
| `npm run test:kids` | The "For kids" mode |
| `npm run test:offline` | The game without a network; `-- --quick` flies one place |
| `npm run test:feedback` | Remarks made in the game |
| `npm run test:playlog` | Recordings of flights: on the local server, in the browser, and their export |
| `npm run test:audio`, `test:audio-browser` | The sound, as numbers and in the page |
| `npm run test:toybox-browser` | The Toybox menu, scripted missions, results and stars |
| `npm run test:toybox-rooms` | The missions of many places; `-- --only=attic,kitchen` |
| `npm run test:toybox-story` | Every chapter of the story; `-- --only=room,finale` |
| `npm run test:toybox-pool` | The random draw: extra tasks and other bosses |
| `npm run test:garage` | The Hangar's Garage: every machine on the turntable, dressed and undressed, and worn in flight |
| `npm run test:hardmode` | Hardmode: the choice in the menu, the blows against pilots who dodge and who do not, every boss with a duel in his room (`--places=`, `--part=1/3`), the giants of the islands |
| `npm run test:toybox-wreck` | What is shot down does not blink on beside what becomes of it |
| `npm run test:toybox-skins` | The high fantasy look |
| `npm run test:toybox-<place>` | One place played by a script, and its rules: `barn` `belfry` `birthday` `blocks` `cafe` `camp` `clinic` `cue` `desert` `fair` `field` `fossil` `hillfort` `hockey` `pastry` `pond` `raid` `railway` `roztocze` `sandbox` `scrap` `snow` `stream` `wheat` `whitebell` `yard`; `tank` covers the road rug, `cue` pressed billiards and snooker (`-- --only=` `billiards`, `snooker`, `lost` or `help`) |
| `npm run test:toybox-hockey` | Hovercraft hockey in the browser; `-- --only=` `match`, `lost`, `keys`, `copilot` or `phone`. Its rules without a browser: `node tests/hockey.mjs` |
| `npm run test:toybox-hillfort` | The chestnut fort in the browser; `-- --only=` `mission`, `rules`, `boards`, `lost`, `boss` or `screen`. Its rules without a browser: `node tests/siege.mjs` |
| `npm run test:toybox-wheat` | The field at noon in the browser; `-- --only=` `mission`, `rules`, `lost`, `boss` or `screen`. Its rules without a browser: `node tests/wheat.mjs` |
| `npm run test:toybox-roztocze` | The harvest in Roztocze in the browser; `-- --only=` `mission`, `fork`, `mow`, `press`, `load` or `screen`. Its hills without a browser: `node tests/roztocze.mjs` |
| `npm run test:mp` | The multiplayer server and its simulation (Node only) |
| `npm run test:mp-browser` | Multiplayer with real pages; about 20 minutes |

**Balance reports:** `npm run balance` (bosses), `balance:ctf`, `balance:waves` (co-op).

### Bots that play like people

`npm run players` lets three kinds of players fly the Toybox missions: a child of 6 to 8, a teenager, and an adult who plays a lot. It is a report, not a test, and it changes nothing in the game. It prints how many got through, how long it took, how often they went down, and the stage and phase where they stopped.

- **How it works:** the scripted pilots of the tests decide what to do. A layer in `tests/helpers/player/` then limits them. The hands are late, inexact, and can only press so many keys. The eyes must notice a goal, an arrow or a target before the pilot may use it. The attention wanders. Only practice teaches the answer to each hardmode blow.
- **The numbers** are in `tests/helpers/player/profiles.js`. The reaction times of the child and the teenager come from studies named there. The rest are guesses, and are marked so.
- **Examples:** `npm run players -- --places=room,kitchen --modes=normal,hard --tries=12`; `--whole` for whole missions; `--set=apm:50` to change one number; `--who=machine` for the pilot with no limits; `--film=DIR` for films with the pressed keys on them (needs ffmpeg). All options are at the top of `tests/players.mjs`.
- **Compare the players with each other,** or one version of a boss with another. The absolute numbers are not those of real people. The bot knows the walls and reads every text.
- **Not usable yet:** the tank and the helicopter. Their pilots tap the keys too fast for a limited hand, so a failure there says nothing about the mission. The machine missions are not covered.

Good to know:

- The browser suites together take over an hour on four cores. Two at a time are fine; more make pages time out.
- Give suites that run at once different ports: `TEST_PORT=8101 npm run …`.
- A few suites follow a scripted driver, which does not always finish. If one fails, run it alone, and compare with `master` before looking for a bug in your change.

## Where things are

| Path | What is there |
|---|---|
| `index.html`, `style.css` | The page, menus and panels |
| `src/boot.js` | The entry: the start menu, without three.js |
| `src/main.js` | The game: loaded when something is to be flown, builds the world and runs the main loop |
| `src/config.js`, `src/state.js` | Constants, and the state of the running session |
| `src/core/` | Scene, settings, storage, translation, graphics levels, model building |
| `src/world/` | Islands, forests, sea, sky and light |
| `src/entities/` | Bases, planes, ground units, bosses; `registry.js` lists what is alive |
| `src/ai.js`, `src/combat/` | Enemy decisions; weapons, projectiles, collisions |
| `src/player/` | The plane and its flight models; `vehicles/` for everything else you drive, `copilot/` for the co-pilot |
| `src/controls/`, `src/input.js` | Key bindings, gamepad, touch and tilt |
| `src/game/` | The session, objectives, quests, levels, hooks |
| `src/sim/` | Rules as plain numbers, tested without a browser |
| `src/toybox/` | The Toybox: `rooms/`, `story/`, crafts, looks, hints. See [toybox.md](toybox.md#adding-a-place) |
| `src/ui/`, `src/effects/` | Panels, menus, radar; explosions, fire, shake |
| `src/audio.js`, `src/audio/` | Sound effects; music and engines, all synthesised, with no recordings |
| `src/career/`, `src/feedback/` | The pilot's record; remarks made in the game |
| `src/playlog/` | Recordings of flights, and the metrics read out of them |
| `src/lang/` | Polish texts |
| `src/mp/`, `src/net/` | The multiplayer client: fetched only with `?mp` |
| `deck/` | The Steam Deck app: a window around the published game, with its own dependencies and tests ([README](../deck/README.md)) |
| `server/` | The multiplayer server, its simulation and the files to deploy it |
| `sw.js`, `offline-files.json` | The offline copy |
| `tests/`, `scripts/` | Tests; the local server and the generated lists |

## Rules worth knowing

- **No build step and no runtime dependency.** Three.js r164 is vendored as `three.module.min.js`; `src/core/three.js` publishes it as the global `THREE` and keeps the colours and lighting of the older version the game began with.
- **After adding, removing or renaming a module**, or changing imports, run `npm run preload`. It writes the module lists in `index.html` and `offline-files.json`; do not edit them by hand.
- **Single-player never loads multiplayer code.** The preload script refuses a list that would.
- **Texts:** English in the code, through `tr()`. The English text is the key, and `npm run test:sim` fails when a Polish text is missing.
- **Random numbers:** `Math.random` is the seeded stream of the map, and creating a Three.js object uses it up. What is only for show belongs inside `offSeed()` (`src/core/offSeed.js`), or maps with the same seed change.
- **Saved data** is in `localStorage` only, always with a fallback for when it is blocked.
- **Generated or measured numbers** in this file go out of date; the code is right when they differ.

## Remarks made in the game

`U`, ✎ on a phone, or **Give feedback** in a menu stops the game and asks what should change. The place, stage, craft, position and a picture are added by themselves; `Ctrl`/`Cmd`+`Enter` sends, `Esc` goes back and keeps the draft.

- **On the local server** each remark is saved in `feedback/` as a Markdown file with a picture beside it. The folder is not in git. Move a remark to `feedback/done/` once it is dealt with.
- **Anywhere else** nothing can be saved: **Copy** puts the remark on the clipboard, **Picture** shares or downloads the picture.

## Recordings of how somebody plays

A single-player flight can be recorded: keys, sticks and mouse, position and aim, the goal, a boss's announced blows, damage, crashes and stage times. It is for tuning difficulty and for comparing the test bots with a real player. Nothing is ever sent to anyone.

- **On the local server** (`npm run serve`) every flight is recorded by itself, as one JSON-lines file in `playlog/`. The folder is not in git.
- **Anywhere else** (GitHub Pages, the Steam Deck app) nothing is recorded until Settings → Game → *Record how I play* is **On**. The flights stay in that browser, the newest 80 of them; **Save the recordings** gives them out as one file.
- **Who is playing:** `&who=<name>` in the address is written into the recording. A page driven by a test is recorded only with `?playlog`.

```sh
npm run playlog                    # a table by place: presses a minute, reaction to a flash, time to find the goal, hits, crashes
npm run playlog -- saved.jsonl     # the same for a saved file
npm run playlog -- --flights       # a line for every flight; --json gives all the numbers
```

The events are described in `src/playlog/format.js`, the numbers in `src/playlog/metrics.js`. Reaction to a flash exists only in hardmode, the only mode in which a boss announces his blows.

## The offline copy

`sw.js` (its rules are at the top of the file) and `src/ui/offline.js` keep one whole copy of the game in the browser.

- **The version** is the ETag of `index.html`, which GitHub Pages changes with every deploy. Each opening asks the network first; when there is no answer in 4 seconds, the copy opens.
- **The files** are listed in `offline-files.json`, written by `npm run preload`.
- **On `localhost` it is off**, so that a changed file always shows; `?offline` turns it on. The multiplayer server does not offer it.
- **To switch it off for good**, publish an `sw.js` that deletes the caches named `vibepilot-…` and calls `registration.unregister()`. Removing the file is not enough to rely on.

## Measuring performance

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
| `?toybox=<id>` | Open a Toybox place; `&story` flies its chapter of the story, `&from=<camp>` starts the raid at a later camp |
| `?draw=classic` | A Toybox place without the random draw |
| `?terrain=old` | The older islands, as in multiplayer |
| `?graphics=low\|medium\|high` | A graphics level for this page only |
| `?offline` | The offline copy, also on `localhost` |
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
| `--latency MS` | Every request waits `MS` longer, at 10 Mbit/s (Chrome's network emulation). `150` resembles a slow connection |
| `--runs N` | Measured loads per build (default 3). The builds take turns, after one unmeasured load each |
| `--json FILE` | Write the medians and every run |
| `--assert-faster` | With two builds: exit 1 unless the last one's median first frame and median playable are both lower |
| `--cpuprofile FILE` | Profile the load and print script time per module before the first frame |
| `--http1` | Serve over plain HTTP/1.1 without compression (the local `npm run serve` server) |
| `--gpu` | Render on the real GPU instead of the software renderer |

The bench's host answers the way GitHub Pages serves the game: HTTP/2 and gzip. Requests to other hosts (the web fonts) are blocked.

Chrome's network emulation can stall a load for over a minute when a page asks an HTTP/2 host for more than about 100 files at once. The bench's own host allows 1000; the stall may still show when the published page is tested with throttling in DevTools.
