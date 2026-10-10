---
phase: "06"
slug: "controls-and-first-run-polish"
status: verified
# threats_open = count of OPEN threats at or above workflow.security_block_on severity (the blocking gate)
threats_open: 0
asvs_level: 1
created: "2026-10-10"
---

# Phase 06 — Security

> Per-phase security contract: threat register, accepted risks, and audit trail.

---

## Trust Boundaries

| Boundary | Description | Data Crossing |
|----------|-------------|---------------|
| pasted import code → career `controls` | untrusted JSON from another device or person carries a controls section | presets, tune numbers, key codes |
| localStorage → controls / settings stores | stored records may be damaged, old or hand-edited | controls record, settings JSON, hintsSeen, reducedMotion |
| page → device motion sensor | a privacy-sensitive sensor behind an OS permission | motion permission request |
| career controls → touch overlay | stored tune values drive DOM sizes and axis scaling | scale, opacity, sensitivity |
| page ↔ browser history / gestures | the page manipulates history and suppresses default touch gestures | history entries, edge touches |
| keyboard layout map / career bindings → DOM | labels come from the browser's layout map and stored key codes | key codes, printed labels |
| player bindings → the game's escape routes | a binding must not disable pause or confirm | reserved keys |
| Gamepad API → page | `Gamepad.id` is a device string; pads may report short or odd arrays | pad id, axes, buttons |
| gamepad / synthetic events → menus and dialogs | pad presses become clicks and Esc events reaching every dialog | click(), Escape keydown |
| device strings → prompt / hint text | controller family and prompt style decide the text shown | family, promptStyle |
| index.html preload list → what single-player fetches | a wrong list would make single-player fetch multiplayer / network code | modulepreload hrefs |
| bench script → local git and file system | the bench exports a git ref to a temp dir and serves it on loopback | git refs, temp folders, in-memory TLS cert |

---

## Threat Register

| Threat ID | Category | Component | Severity | Disposition | Mitigation | Status |
|-----------|----------|-----------|----------|-------------|------------|--------|
| T-06-01 | Tampering | schema.js cleanControls via save.js sanitize/decodeCode | high | mitigate | Whitelist (`own()` / `Object.hasOwn`), `cleanTune` clamps, `cleanCodes` + `CODE_RE`, fresh objects; `decodeCode` refuses prototype keys (`FORBIDDEN_KEYS`); tests controlsNoProto, controlsKeyCodes, controlsClamp (tests/career.mjs) | closed |
| T-06-02 | Denial of Service | oversized controls in an import | medium | mitigate | `CODE_MAX` 64 KB in decodeCode; `READ_CODES` 8 / `MAX_CODES` 2; iteration over fixed lists only; controlsKeyCodes 10,000-entry Proxy case | closed |
| T-06-03 | Information Disclosure | export code contents | low | mitigate | Schema holds presets, numbers, booleans, codes; pad tuning keyed by `PAD_FAMILIES`, no id field; `exportCode` serialises `sanitize(record)` only | closed |
| T-06-04 | Information Disclosure | motion.js askMotion | high | mitigate | `requestPermission` first in `askMotion`, nothing awaited before it; module load asks nothing; every caller is a user event (presetChooser card, session Start with `inGesture()`, pause switch, LEVEL, Settings preset, TILT); probes phoneChooser / phonePause / phoneMotion assert `userActivation` and call counts | closed |
| T-06-05 | Tampering | preset names / tune values in chooser and Settings | low | mitigate | `el()` / `make()` with `textContent`; only a static template `innerHTML`; `--tc-scale` / `--tc-opacity` from the cleaned cache | closed |
| T-06-06 | Denial of Service (navigation trap) | phoneGuard back guard | high | mitigate | `arm()` pushes once, only on trusted input while playing; the only `pushState` in src; popstate never pushes; second back leaves; restarts and MP navigation use `offBackGuard` + `location.replace` (WR-01 / WR-02 hold); probes backGuard, backLeaves | closed |
| T-06-07 | Denial of Service (input) | phoneGuard edge-touch guard | medium | mitigate | `preventDefault` only when cancelable, `body.touch`, playing, and within 24 px + inset of an edge; probe phoneHardening | closed |
| T-06-08 | Tampering | controlsSettings.js key labels and action names | medium | mitigate | `make()` + `textContent` throughout, no `innerHTML`; layout-map values via `codeLabel()` as text; stored codes pass `bindable` | closed |
| T-06-09 | Denial of Service (lockout) | key capture | high | mitigate | `RESERVED` (Escape, Enter, NumpadEnter, Tab) refused by `bindable()` / `codeMap()` and in capture; pause / start / restart / settings-close use `e.key`; Reset restores defaults; WR-04 `codeOf` fallback maps to the reserved codes; test keymapReserved, probe rebind | closed |
| T-06-10 | Tampering | controlsSettings.js showing Gamepad.id | medium | mitigate | `PAD_NAME_MAX` 60 + `slice` + `textContent`; families from `PAD_FAMILIES`; probe padTuning hostile id | closed |
| T-06-11 | Information Disclosure | pad tuning in the career / export code | medium | mitigate | `setControls({ pad: { [family] } })`; id kept in memory only (input.js `active`, `padKinds`); no path stores `gp.id` | closed |
| T-06-12 | Denial of Service | malformed pads | low | mitigate | padLayouts.js `num` / `axisAt` / `buttonValue` / `buttonDown` defaults; `pickActivePad` null-safe (WR-03 `movedSince` holds); `readPads()` try/catch + optional chaining; test padAxesEmpty | closed |
| T-06-13 | Elevation of Privilege | menuActivate / menuBack reaching dialogs | medium | mitigate | `menuActivate` only `.click()` on the focused control inside the active menu; `menuBack` only dispatches Escape; mp-browser padRoomPicker | closed |
| T-06-14 | Denial of Service | double activation (Deck Desktop Mode) | medium | mitigate | `DOUBLE_MS` 150; capture handler ignores `!e.isTrusted`; `padMenuAt` only in menus; probe padMenus padThenKey / keyThenPad | closed |
| T-06-15 | Tampering | prompt and hint rendering | low | mitigate | Fixed tables in prompts.js, `textContent` / `replaceChildren`; `promptStyle` in `ENUMS` via `Object.hasOwn`; controls.mjs prompts tests | closed |
| T-06-16 | Tampering | firstFlightHint.js rendering; hintsSeen | low | mitigate | `make('li', { textContent })`, no `innerHTML`; `hintList` validator on load and in `setSetting`; writes filtered by `HINT_KINDS` | closed |
| T-06-17 | Tampering | settings.js reducedMotion | low | mitigate | `ENUMS` members auto / on / off, `Object.hasOwn` on load and in `accepts`; value never reaches the DOM as text; probe reducedMotion | closed |
| T-06-18 | Tampering | settings.js load / setSetting | medium | mitigate | Known keys, same-type check, enum tables, `VALID` validators, volume clamp; `accepts()` guards both writers; probe settings (malformed storage) | closed |
| T-06-19 | Repudiation | session overrides | low | mitigate | `persist()` substitutes `savedUnder` values; `overrideForSession` never persists; probe settingsTouchFlag | closed |
| T-06-20 | Information Disclosure / policy breach | modulepreload list | high | mitigate | preload-list.mjs follows static imports only; `MULTIPLAYER` regex rejects src/mp and src/net in the graph and the list; `npm run check` (113 modules, 0 problems); probes preloadList, spNoMp | closed |
| T-06-21 | Tampering | tests/startup-bench.mjs exporting a ref and serving it | low | mitigate | `execFileSync('git', args)`; `rev-parse --verify --end-of-options`; servers bind 127.0.0.1 port 0; temp dirs removed in `finally`. Addendum (audit 2026-10-10): the HTTP/2 host's certificate is generated in memory by `selfsigned` (1-day, SAN 127.0.0.1) and never written; `ignoreHTTPSErrors` is set only on the bench's own browser context, with no process-wide TLS relaxation; the handler normalises the path and answers 403 outside the build root | closed |
| T-06-SC | Tampering | npm/pip/cargo installs | high | mitigate | No dependency or devDependency line changed across the phase (`git diff 4aa8d14^ HEAD -- package.json`: scripts only; package-lock.json identical); `selfsigned` and `ws` pre-existing; no CDN script added | closed |

*Status: open · closed · open — below high threshold (non-blocking)*
*Severity: critical > high > medium > low — only open threats at or above workflow.security_block_on count toward threats_open*
*Disposition: mitigate (implementation required) · accept (documented risk) · transfer (third-party)*

---

## Accepted Risks Log

| Risk ID | Threat Ref | Rationale | Accepted By | Date |
|---------|------------|-----------|-------------|------|

No accepted risks.

---

## Informational observations (no status change)

- T-06-04: `presetChooser.js` and the Settings preset change call `askMotion()` without the `inGesture()` check that pad Start uses; a gamepad confirm reaching the Tilt / Hybrid card through `menuActivate()` → `click()` gets a browser rejection (no user activation), settles to denied and a later LEVEL tap asks again. The sensor is never reachable without the browser's own grant.
- The three controls tests (controlsNoProto, controlsKeyCodes, controlsClamp) live in `tests/career.mjs`; both it and `tests/controls.mjs` run under `npm run test:sim`.
- The WORKTREE bench target serves the repo root on loopback to its own browser, the same exposure as `scripts/serve.mjs`.

---

## Security Audit Trail

| Audit Date | Threats Total | Closed | Open | Run By |
|------------|---------------|--------|------|--------|
| 2026-10-10 | 22 | 22 | 0 | gsd-security-auditor (sonnet) via /gsd-secure-phase; pure-Node checks run: `npm run check`, `node tests/controls.mjs`, `node tests/career.mjs` (all passing); browser probes verified by source reading, not re-executed |

---

## Sign-Off

- [x] All threats have a disposition (mitigate / accept / transfer)
- [x] Accepted risks documented in Accepted Risks Log
- [x] `threats_open: 0` confirmed
- [x] `status: verified` set in frontmatter

**Approval:** verified 2026-10-10
