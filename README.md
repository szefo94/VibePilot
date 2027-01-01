# VibePilot

**▶ Play it in the browser: [szefo94.github.io/VibePilot](https://szefo94.github.io/VibePilot/)** – free, nothing to install, on a computer or a phone, in English or Polish.

![A jet over the Islands, with a fighter ahead and an enemy base in the lock](docs/img/islands.jpg)

A 3D game about flying, and lately about driving almost anything. One half is air combat over an archipelago. The other is a box of toys: forty-three short missions in places from childhood, seen from a toy's height.

## Game modes

**Alone**

| Mode | What you do |
|---|---|
| ✈️ **[Conquest](docs/modes.md#conquest)** | Fly a jet over a new chain of islands and destroy every enemy base |
| 🐙 **[Plot](docs/modes.md#plot)** | A story in ten chapters, each ending with a giant boss |
| 🧸 **[Toybox](docs/modes.md#a-toybox-place)** | 45 missions of about five minutes, each with its own craft and tasks, and nearly all with a boss, for up to three stars |
| 🎼 **[The Broken Lullaby](docs/modes.md#story-the-broken-lullaby)** | One story through all the Toybox's places, with hidden ways between them |

**Online**, with bots in the empty seats of the team modes. There is no public server: [start your own](docs/multiplayer/server-hosting-quick-start.md) and share its address.

| Mode | What you do |
|---|---|
| ⚔️ **[Team deathmatch](docs/modes.md#team-deathmatch)** | Red against Blue, first to 30 kills |
| 🚩 **[Capture the flag](docs/modes.md#capture-the-flag)** | Bring the enemy flag home three times |
| 🤝 **[Co-op](docs/modes.md#co-op)** | Hold out against 5 to 8 waves, then beat the boss |
| 🎯 **[PvP](docs/modes.md#pvp)** | Everyone for themselves |
| 🔁 **[Rotation](docs/modes.md#rotation)** · 🕊️ **[Shared skies](docs/modes.md#shared-skies)** | The team modes in turn · just flying together |

| | | |
|:-:|:-:|:-:|
| ![Tank in a sandstorm](docs/img/desert.jpg)<br>Tank, *Sandbox Storm* | ![Wrecking crane among houses of blocks](docs/img/blocks.jpg)<br>Wrecking crane, *The block corner* | ![Toy train in a cellar](docs/img/railway.jpg)<br>Train, *The cellar railway* |
| ![Helicopter by a Christmas tree](docs/img/christmas.jpg)<br>Helicopter, *Christmas Eve* | ![Hovercraft on ice](docs/img/pond.jpg)<br>Hovercraft, *The frozen pond* | ![Gryphon over a camp](docs/img/raid.jpg)<br>Gryphon, *The raid under the World Tree* |

## Controls

**They depend on what you play**, because you do not always fly a jet. **Press `L` in the game** for the keys of the craft and stage you are in.

| Playing | Steer | `Space` | `R` | `E` | `Q` |
|---|---|---|---|---|---|
| [Islands and online: jet](docs/controls.md#jet-over-the-islands) | Arrows, `A` `D`; speed `W` `S` | Guns | Missiles | Bomb | Flares (`X` napalm) |
| [Toybox: jet, shuttle, rocket](docs/controls.md#jet-and-other-aircraft-in-the-toybox) | The same; `W` boost, `S` brake | Guns | Missile | Bomb | – |
| [Wyvern, gryphon](docs/controls.md#wyvern-and-gryphon) | The same; `S` hover | Acid, crossbow | Spear, hammer | Boulder, fire | Cry |
| [Tank](docs/controls.md#tank) | `W` `A` `S` `D`; turret: arrows | Shell | Mortar | Mine | Leap |
| [Helicopter](docs/controls.md#helicopter) | `W` `A` `S` `D`; up, down, tilt: arrows | Gun | Rocket | Let go of the load | – |
| [Submarine](docs/controls.md#submarine) | `W` `S` engine; turn and dive: arrows | Cork gun | Torpedo | Sonar | – |
| [Train](docs/controls.md#train) | `W` `S` | Points | Whistle | – | – |
| [Tractor](docs/controls.md#tractor-combine-and-loader) | `W` `A` `S` `D` | Horn | Plough | – | Turbo |
| [Eleven more vehicles](docs/controls.md#vehicles) | `W` `A` `S` `D`; crane, cannon, bucket: arrows | Their tool | Their second tool | – | Mostly turbo / siren |

A phone has touch controls and tilt steering, and gamepads work: [Phone, gamepad, Steam Deck](docs/phone-and-gamepad.md). Keys and gamepad buttons can be changed in Settings.

**Too hard?** The co-pilot (`G`) steers for you, so holding one key is enough. **For kids**, in the start menu, is a mode with plain words and no hurry. [More about both](docs/settings.md#easy-ways-in).

**Where to begin:** Toybox → *Attic bedroom* by jet, or *The stream after the storm* by boat.

## Playing offline

Open the published game once with a network and wait for **Ready to play offline** in the start menu (also in Settings → Game). From then on the Islands, the Toybox and the story start without one. The online rooms do not.

- **On an iPhone**, add the page to the Home Screen for a full screen. The icon and Safari may keep separate copies, so open the game once from where you will play it. iOS may clear the copy after a longer time without playing.
- **Updates come by themselves** the next time the game is opened with a network.

## Good to know

- **Progress is stored in your browser only.** There are no accounts. An export code in the Hangar moves your pilot to another browser.
- **It needs WebGL** and a current browser. If it runs slowly, lower Settings → Display → Graphics.
- **Tested mostly in Chromium.** Phones, the Steam Deck, real gamepads and Safari have had much less testing.

## Documentation

**For players**

- [Game modes](docs/modes.md): all ten, with goals and how each is won
- [Controls](docs/controls.md): one table for each thing you fly or drive
- [The Toybox](docs/toybox.md): 45 places stage by stage, stars, the story
- [The Islands](docs/islands.md): weapons, enemies, scoring, bosses
- [Phone, gamepad, Steam Deck](docs/phone-and-gamepad.md) · [Settings and help](docs/settings.md)

**For those who host or build**

- [Host a server](docs/multiplayer/server-hosting-quick-start.md) · [on a Raspberry Pi](docs/multiplayer/server-setup-raspberry-pi.md) · [online modes in detail](docs/multiplayer/game-modes.md) · [how multiplayer works](MULTIPLAYER.md)
- [Working on the code](docs/development.md): tests, where things are, rules
- [Roadmap](ROADMAP.md) · [Backlog](docs/BACKLOG.md) · [Changelog](CHANGES.md)
- Background: [how the islands are made](docs/LANDSCAPE.md) · [what makes flight games good](docs/design/fighter-game-design.md)

## Run it yourself

```sh
git clone https://github.com/szefo94/VibePilot.git
cd VibePilot
npm run serve            # single-player: open http://localhost:8000/
```

With multiplayer (Node 24 or newer): `npm ci`, then `npm run mp-server`, and open `http://localhost:8787/`.

Plain JavaScript modules and [Three.js](https://threejs.org/) r164, with no build step. Models are built in code, and music and sounds are synthesised while you play.

The repository has no licence file yet. The fonts in `assets/` are under the SIL Open Font License.
