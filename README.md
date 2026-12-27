# VibePilot

**▶ Play it in the browser: [szefo94.github.io/VibePilot](https://szefo94.github.io/VibePilot/)** – nothing to install, on a computer or a phone, in English or Polish.

![A jet over the Islands, with a fighter ahead and an enemy base in the lock](docs/img/islands.jpg)

VibePilot is a 3D flight game made of plain JavaScript and Three.js. It began as a dogfight over islands and has grown a second half: thirty-eight short missions in places from childhood, flown and driven at the height of a toy.

## What you can play

**[The Islands](docs/islands.md)** – air combat over a random archipelago with bases, fleets, interceptors and named aces.

- *Solo Conquest:* eliminate every base on the map.
- *Plot:* a story in ten chapters, each ending with a giant boss.

**[The Toybox](docs/toybox.md)** – missions of about five minutes with up to three stars each: a jet under the bunk bed, a tank on the road rug, a submarine in an aquarium, a snow plough, an excavator, a train, a gryphon. A story, *The Broken Lullaby*, leads through all of them.

**[Online rooms](MULTIPLAYER.md)** – team deathmatch, capture the flag, co-op waves, free for all. Bots fill the empty places. This needs a multiplayer server: there is no public one, but you can [run your own](docs/multiplayer/server-hosting-quick-start.md) and share its address.

| | | |
|:-:|:-:|:-:|
| ![](docs/img/desert.jpg)<br>Sandbox Storm | ![](docs/img/blocks.jpg)<br>The block corner | ![](docs/img/railway.jpg)<br>The cellar railway |
| ![](docs/img/christmas.jpg)<br>Christmas Eve | ![](docs/img/pond.jpg)<br>The frozen pond | ![](docs/img/raid.jpg)<br>The raid under the World Tree |

## First flight

1. Open the game, choose **Islands** or **Toybox**, pick a mission and press **Start**. The attic bedroom is a good first place.
2. Steer with the arrows, `W` and `S` change the speed, `Space` shoots.
3. Press **`L`** at any time for the keys of what you are flying or driving.

| Key | Action | Key | Action |
|---|---|---|---|
| `↑` `↓` `←` `→` | Pitch and roll | `R` | Missiles |
| `A` `D` | Yaw | `E` | Bomb |
| `W` `S` | Speed | `Q` · `X` | Flares · napalm (Islands) |
| `Space` | Guns | `Esc` | Pause and settings |

**Too hard?** The **co-pilot** (`G`) steers for you, so holding one key is enough. **For kids**, in the start menu, is a mode with plain words and no hurry.

A phone has touch controls and tilt steering; gamepads work too. Every key and button, all vehicles and the settings: **[Controls and settings](docs/controls.md)**.

## Playing offline

Open the published game once with a network and wait for **Ready to play offline** in the start menu (also in Settings → Game). From then on the Islands, the Toybox and the story start without one. The online rooms do not.

- **On an iPhone**, add the page to the Home Screen for a full screen. The icon and Safari may keep separate copies, so open the game once from where you will play it. iOS may clear the copy after a longer time without playing.
- **Updates come by themselves** the next time the game is opened with a network.

How it works: [The offline copy](docs/development.md#the-offline-copy).

## Good to know

- **Progress is stored in your browser only.** There are no accounts. An export code in the Hangar moves your pilot to another browser.
- **It needs WebGL** and a current browser. If it runs slowly, lower Settings → Display → Graphics.
- **Tested mostly in Chromium.** Phones, the Steam Deck, real gamepads and Safari have had much less testing. Remarks are welcome: `U` in the game writes one down.

## Run it yourself

```sh
git clone https://github.com/szefo94/VibePilot.git
cd VibePilot
npm run serve            # then open http://localhost:8000/
```

There is no build step. With multiplayer (Node 24 or newer):

```sh
npm ci
npm run mp-server        # then open http://localhost:8787/
```

## Documentation

| Document | What is in it |
|---|---|
| [Controls and settings](docs/controls.md) | Keyboard, vehicles, phone, gamepad, Steam Deck, settings |
| [The Islands](docs/islands.md) | Modes, weapons, enemies, scoring, bosses |
| [The Toybox](docs/toybox.md) | All the places, stars, the story, how to add a place |
| [Working on the code](docs/development.md) | Tests, where things are, rules, measuring performance |
| [Multiplayer](MULTIPLAYER.md) | Design, protocol and server reference |
| [Game modes online](docs/multiplayer/game-modes.md) · [Host a server](docs/multiplayer/server-hosting-quick-start.md) · [On a Raspberry Pi](docs/multiplayer/server-setup-raspberry-pi.md) | Guides |
| [How the islands are made](docs/LANDSCAPE.md) · [What makes flight games good](docs/design/fighter-game-design.md) | Background |
| [Roadmap](ROADMAP.md) · [Backlog](docs/BACKLOG.md) · [Changelog](CHANGES.md) | What may come, what is left to polish, what has changed |

## Made with

- [Three.js](https://threejs.org/) r164, vendored in the repository; otherwise no runtime dependency in the browser.
- Models are built in code, and music and sound effects are synthesised while you play: there are no model files and no recordings.
- The server uses [ws](https://github.com/websockets/ws).

The repository has no licence file yet. The fonts in `assets/` are under the SIL Open Font License.
