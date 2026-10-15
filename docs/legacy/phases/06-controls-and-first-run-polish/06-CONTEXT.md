# Phase 6: Controls and First-Run Polish - Context

**Gathered:** 2026-10-06
**Status:** Ready for planning

<domain>
## Phase Boundary

On a phone, a PC, a Steam Deck or with a Switch controller, the game feels right from the first minute: phone control presets picked in one tap and tuned with sliders, hardened phone behaviour (iOS motion permission, safe areas, back-swipe, rotate prompt, Low Power Mode), PC key rebinding, Steam Deck built-in controls and Switch Pro/Joy-Con support with matching button prompts, gamepad tuning, reduced motion, faster first frame with a one-time first-flight hint, and a settings audit. Requirements: MOB-01..03, PC-01, PAD-01..04, POL-01..03.

Not in this phase: the standalone desktop app (Phase 7), point-and-fly mouse mode and real-phone default selection (v2), drag-to-place touch editor (v2).

</domain>

<decisions>
## Implementation Decisions

### Carried forward
- Control choices and tuning live in the career save (Phase 3 `src/career/save.js`), so they follow export/import; settings that already live in `src/core/settings.js` stay there unless the planner moves them deliberately.
- Single trunk `master`; never push; golden aceTrace exact; single-player never loads `src/mp`/`src/net` (spNoMp).
- Tilt and the iOS motion permission are tested over the LAN with the server's self-signed `--tls` (Phase 2's public host is not required).

### Phone presets
- **D-01:** Four presets: **Arcade stick**, **Tilt**, **Pro dual-wheels** (today's two remappable wheels) and **Hybrid** (tilt for pitch/roll + a small stick for yaw/throttle).
- **D-02:** **Arcade stick is the default** for a first-time phone player: one left stick steers pitch + roll, automatic throttle with a boost button, fire on the right.
- **D-03:** **Keep today's weapon buttons** (GUN, MSL, FLR, BOMB, NAP, LASER) on every preset, with **size and opacity sliders** per preset (plus sensitivity, dead zone and invert per MOB-02).
- **D-04:** Preset choice: a **first-launch chooser on phones** (big cards, one tap) and a **one-tap switch in the pause menu**; sliders in Settings.

### Controller layouts
- **D-05:** Default gamepad flight layout for every brand is **Arcade**: left stick = pitch + roll, right stick = yaw + throttle, RT = guns, LT = missiles, bumpers = flares / bombs (planner finishes the face-button and D-pad assignments: napalm, laser, night/day, pause, menus). Today's mapping (left stick yaw + throttle, right stick roll + pitch) remains available as a second named layout ("Classic") so existing players aren't stranded.
- **D-06:** Pad customisation = **choose a layout, swap sticks, invert axes, sensitivity and dead zone** (PAD-04), saved per controller type. **No per-button pad editor** (Steam Input covers that on Steam Deck).
- **D-07:** **Switch controllers use Nintendo-style confirm**: A (right button) = confirm, B (bottom) = back, prompts show Nintendo letters. Xbox/PlayStation/Steam Deck keep their native confirm/back. Requires detecting the controller family from the Gamepad API id (and handling Joy-Con pairs/single Joy-Con sensibly).
- **D-08:** **Gyro only via Steam Input**: browsers don't expose controller gyro, so no in-game gyro code; document a recommended Steam Input layout for Steam Deck (gyro → right stick or mouse) in the docs.
- Steam Deck built-in controls (PAD-01) appear as an Xbox-style pad through Steam Input; prompts must show Steam Deck names (A/B/X/Y, L1/R1/L2/R2, View/Menu) when on a Deck.
- Prompts and the first-flight hint follow the controller in use: keyboard/mouse, touch, Xbox, PlayStation, Switch, Steam Deck (PAD-03).

### Follow-up decisions after research (2026-10-06)
- **D-09:** Arcade gamepad face buttons / D-pad: **bottom = napalm, left = laser, top or View = night/day, right left free, Start = pause; D-pad cycles camera / map**. In menus the bottom button confirms (right button / Nintendo A on Switch, per D-07).
- **D-10:** **Gamepad navigation extends to the multiplayer room picker, create-room dialog and lobby** (generic menu navigation), so Steam Deck players can join rooms without the touchscreen.
- **D-11:** Button prompts: **auto-detect plus a manual "Button prompts" setting** (Auto / Xbox / PlayStation / Nintendo / Steam Deck), because detection is impossible in some setups (Windows XInput, Steam Input virtual pads).
- **D-12:** Control choices are stored in the career save **within save format 1** (older clients simply drop the unknown section; no format bump).
- **D-13:** D-pad in flight (confirmed by the owner 2026-10-06): **up/down = camera distance (close / normal / far), left/right = radar range** — two small new features saved as settings, also reachable from keyboard bindings and the settings dialog.
- Keep `settings.invertPitch` for keyboard and mouse only; touch and pad invert come from their own preset/layout settings (avoid double inversion).

### Claude's Discretion (not discussed — sensible defaults)
- **Keyboard rebinding (PC-01):** every flight and weapon action rebindable, conflicts flagged, reset to defaults; place it in Settings (a Controls section) unless the planner finds the Hangar a better fit; mouse buttons optional.
- **First run & loading (POL-02):** measure time to first frame and to playable before/after; defer what the start menu doesn't need; the one-time dismissible hint shows the controls for the input in use (and the chosen phone preset).
- **Reduced motion (POL-01):** tubes stop drifting, hearts stop swirling (still bob), check speed FOV, vignettes, boss alerts.
- **Settings audit (POL-03):** every setting applies immediately, persists, has a default; the dialog fits a phone; extend the existing settings probe to every setting.
- Supporting more than the first connected gamepad (pick the most recently used pad instead of `getGamepads()[0]`).

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

- `.planning/ROADMAP.md` § Phase 6 — goal, success criteria 1–6, dependency note (LAN `--tls` for tilt)
- `.planning/REQUIREMENTS.md` — MOB-01..03, PC-01, PAD-01..04, POL-01..03
- `.planning/PROJECT.md` — constraints, Out of Scope (Switch console excluded)
- `.planning/research/FEATURES.md` (mobile/PC controls), `.planning/research/PITFALLS.md` (iOS motion permission, safe areas, back-swipe, Low Power Mode)
- `.planning/phases/03-pilot-career-and-match-loop/03-01-SUMMARY.md`, `03-04-SUMMARY.md` — career save and Hangar (where control choices are stored / shown)
- `docs/BACKLOG.md` — P2.4 (reduced motion), P2.5 (loading, first run), P2.7 (settings audit) original wording
- `README.md` § Controls / Gamepad — current control documentation to update

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `src/input.js` — keyboard/mouse/gamepad polling; gamepad read from `getGamepads()[0]` with fixed axes (0,1 / 2,3) and buttons (7 = fire); dead-zone helper `dz`; touch axes merged into `_gpAxes`.
- `src/ui/touch.js` — phone overlay: two wheels (remappable via `settings.touchWheels`), weapon buttons, tilt (devicemotion gravity vector, LEVEL recentre, orientation fallback), `touchAxes`.
- `src/core/settings.js` — settings store (`setSetting`, `onSettingChange`), `difficulty`, the existing settings probe.
- `src/ui/hangar.js` / Pilot tab (Phase 3) — possible home for control screens; `src/game/session.js` — menus, pause, gamepad menu navigation.
- `src/ui/motionIndicator.js` — shared HUD indicator.

### Established Patterns
- No build step, vanilla ES modules; ESLint + suites green before commits; browser probes in `tests/browser-probes.mjs` (Playwright can emulate gamepads only via injected `navigator.getGamepads` stubs).

### Integration Points
- Flight reads one analog set (`_gpAxes`) — presets and layouts plug in upstream of `flight.js`.
- Menu navigation by gamepad already exists (Phase 3 Hangar added D-pad handling) — confirm/back must follow D-07.

</code_context>

<specifics>
## Specific Ideas

- The owner plays on PC, phone, Steam Deck and with Switch controllers; Steam Deck should feel native (Deck button names, Game Mode in Phase 7).

</specifics>

<deferred>
## Deferred Ideas

- Standalone desktop app → Phase 7.
- Per-button gamepad editor — declined (Steam Input covers it on Deck).
- In-game controller gyro — not possible in browsers; Steam Input only.

</deferred>

---

*Phase: 06-controls-and-first-run-polish*
