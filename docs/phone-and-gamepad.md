# Phone, gamepad, Steam Deck

What each button does depends on what you fly or drive: [Controls](controls.md) has a table for each. This page is about the devices.

- [Phone and tablet](#phone-and-tablet)
- [Gamepad](#gamepad)
- [Steam Deck](#steam-deck)
- [Switch controllers](#switch-controllers)

## Phone and tablet

On a touch screen the game shows on-screen controls. There are four presets:

| Preset | Steering | Throttle |
|---|---|---|
| **Arcade stick** (the default) | One left stick: pitch and roll, with a little yaw into the turn | Automatic; hold **BOOST** for full throttle, **BRAKE** to slow down |
| **Tilt** | Tilt the phone: pitch and roll; **LEVEL** makes the current hold level | Automatic; hold **BOOST** or **BRAKE** |
| **Pro dual-wheels** | Two wheels: pitch, yaw, throttle and roll (Settings can rearrange them) | On a wheel |
| **Hybrid** | Tilt for pitch and roll, a small right stick for yaw | On the small stick |

Every preset keeps the weapon buttons: GUN (hold), MSL, FLR, BOMB and NAP, each with its rounds and a ring that shows the reload, and NITRO (hold) with a ring that shows how much is left; the laser (⌖) is at the top. The left stick comes to wherever the thumb lands on the left side. A thumb that holds GUN may slide on to BOOST or BRAKE: the gun goes on firing.

**Vehicles** in the Toybox have layouts of their own, whichever preset is chosen: the left thumb drives, the right one aims, and the buttons carry the names of what they do. The tables in [Controls](controls.md#vehicles) list them for every vehicle. The tank has a choice: its turret and mortar **snap to the target** (the default), or a **second stick** moves them; **◎** at the top right changes between the two.

**Full screen on an iPhone:** Safari → Share → Add to Home Screen. Opened from there the game has no browser bars. (An iPhone may keep the saves of that app apart from Safari's: carry them over with the export code.)

**Without a network:** see [Playing offline](../README.md#playing-offline).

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

## Gamepad

Any controller the browser reports with the standard mapping works. The pad in use is the one that was pressed or moved most recently, so a second controller takes over by using it.

**Arcade layout** — the default for every controller:

| Action | Xbox | PlayStation | Switch | Steam Deck |
|---|---|---|---|---|
| Pitch and roll | Left stick | Left stick | Left stick | **Right** stick |
| Yaw (left / right) and throttle (up / down) | Right stick | Right stick | Right stick | **Left** stick |
| Shoot (hold) | RT | R2 | ZR | R2 |
| Nitro (hold, right button) | B | ○ | A | B |
| Missiles | LT | L2 | ZL | L2 |
| Flares | LB | L1 | L | L1 |
| Bombs | RB | R1 | R | R1 |
| Napalm (bottom button) | A | ✕ | B | A |
| Aiming laser (left button) | X | □ | Y | X |
| Day / night (top button, or View) | Y or View | △ or Create | X or − | Y or View |
| Camera distance | D-pad ↑ / ↓ | D-pad ↑ / ↓ | D-pad ↑ / ↓ | D-pad ↑ / ↓ |
| Radar range | D-pad ← / → | D-pad ← / → | D-pad ← / → | D-pad ← / → |
| Start · Pause / Resume · Restart on game over | Menu | Options | + | Menu |

Any button can be [given another action](#your-own-buttons). In the Toybox there are no flares, napalm or day and night; in a vehicle the four shoulder buttons do what its [table](controls.md#vehicles) says.

**Classic layout** — the mapping the game had before:

| Action | Input (Xbox names) |
|---|---|
| Yaw and throttle | Left stick |
| Roll and pitch | Right stick |
| Shoot (hold) | RT |
| Nitro (hold) | LT |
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

### Your own buttons

Settings → Controls → Gamepad buttons gives any button another action. It works with the controller alone:

1. Choose a field (two for each action) and confirm.
2. Press the button you want. No menu reacts to that press.

- Actions: guns, missiles, bombs, flares, napalm, laser, day / night, camera distance, radar range, flight model, co-pilot, mute, all panels, key list, call an ace, summon a boss.
- One button does one thing. If the button already had an action, that action gets the button this field had before, and the game says so.
- The same button again clears the field. Menu (Start) or `Esc` cancels. Menu itself is always pause.
- A D-pad direction can have an action too; the others go on changing the camera distance and the radar range.
- Your buttons count in every craft and in both layouts, for that controller type. The hints, the weapons' panel and the instructions show them.
- **Reset buttons to defaults** brings the layout's own buttons back. A single Joy-Con keeps its compact layout.

On a Steam Deck the back buttons, the trackpads and the gyro do not reach the game: map those in Steam Input.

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

## Steam Deck

There are two ways to play: [the app](../deck/README.md), one file that Steam starts like any other game (new, and not yet tried on a real Deck), or a browser, as below. The app also has a test screen for the controls.

The Deck's built-in controls work in the browser as a gamepad, with the Arcade layout and Deck button names.

**The sticks are the other way round from other controllers:** the left one does what W A S D do on a keyboard, the right one what the arrows do. In the jet that is yaw and throttle on the left, pitch and roll on the right. A tank or a boat drives with the left stick and aims with the right one, the submarine has its engine and turning on the left and its depth on the right, the helicopter flies ahead, back and turns with the left and banks, climbs and sinks with the right. Settings → Controls → Gamepad → **Swap sticks** exchanges them. The game has to recognise the Deck by its own 1280 × 800 screen, so on an external screen the sticks are those of an ordinary controller.

**Game Mode:**

1. Add Chrome to Steam as a non-Steam game.
2. In its controller settings choose the **Gamepad with Mouse Trackpad** template. The **Web Browser** template sends only keyboard and mouse, and the game then sees no controller.
3. Chrome installed as a Flatpak needs access to controllers once. In Desktop Mode run:

   ```sh
   flatpak --user override --filesystem=/run/udev:ro com.google.Chrome
   ```

**Desktop Mode** works too. There Steam also types keys for some buttons, so B sends `Esc`: in flight, B pauses.

**Button names:** the game shows Deck names (A, B, X, Y, L1, R1, L2, R2, View, Menu) when it recognises the Deck. If it shows other names, set Settings → Display → Button prompts → Steam Deck.

**Gyro:** the gamepad a page gets has no gyro, so the game has no gyro code yet. Use Steam Input instead:

- **Gyro → As Joystick**, on the right stick. On the Deck the right stick is pitch and roll, in both layouts. Or
- **Gyro → As Mouse**, with Mouse steering on in Settings → Controls: the plane then steers toward where the gyro moves the cursor.

In both cases pick an activation that suits you, for example "right trackpad touch", so the gyro steers only while you want it.

## Switch controllers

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
