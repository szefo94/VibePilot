---
phase: 02-live-on-the-pi
plan: 03
subsystem: client-net
tags: [multiplayer, github-pages, cors, room-picker, dynamic-import, single-player-safety]

requires:
  - phase: 02-live-on-the-pi
    provides: "02-02: /rooms and POST /world with Access-Control-Allow-Origin *, --origins allow-list, --client-url redirect to Pages with mp=wss://<host>/"
provides:
  - "src/net/servers.js: PUBLIC_SERVER ('' placeholder) and pure resolveServer({ mpParam, protocol, host, hostname }, publicServer) -> { url, source } (off | explicit | public | none | same)"
  - "net.js: net.source, exported httpOrigin(), needsRoomPick() for any server without &room, 'No multiplayer server for this page' error in startNet()"
  - "rooms.js: GET <server>/rooms cross-origin, path-preserving room links that keep an explicit mp=wss://... plus mode=, same-path Single-player"
  - "main.js: gated top-level await import('./mp/index.js') only with ?mp"
  - "tests: six serverPick* checks, four pages* checks (static host under /VibePilot/ on another origin), spNoMp probe"
affects: [02-06 go-live fast-forward to master, 02-08 PUBLIC_SERVER opt-in]

actuals:
  tokens: 7140
  tasks: 2
  commits: 2
plan_head_before: c43ad169716d28f0419bb8d2a63a17629c1b71c1
plan_head_after: d47e1572685c13a1dcd371d7f19edf63f508598d

tech-stack:
  added: []
  patterns:
    - "One resolver for the WebSocket URL (resolveServer) and one derived HTTP origin (httpOrigin) for every MP HTTP call"
    - "Multiplayer code behind a top-level-await dynamic import gated on ?mp"

key-files:
  created:
    - src/net/servers.js
  modified:
    - src/net/net.js
    - src/mp/rooms.js
    - src/mp/worldManifest.js
    - src/main.js
    - tests/mp-browser.mjs
    - tests/browser-probes.mjs
    - MULTIPLAYER.md

key-decisions:
  - "net.enabled is now 'the URL has ?mp' (not 'a server resolved'): a Pages page with ?mp and no PUBLIC_SERVER loads the MP client and its chip shows the no-server error instead of silently playing single-player"
  - "Room links rebuild from location.pathname with no old query: explicit servers keep mp=<url> + mode=<mode>; same/public servers use mp=<mode> as before"
  - "The Pages test host is a tiny node:http server inside tests/mp-browser.mjs (prefix /VibePilot/, '..' rejected) plus a second startMpServer on port 0 that admits only that origin"

patterns-established:
  - "MP HTTP calls never use page-relative URLs; they go to httpOrigin() (pagesRoomPickerCrossOrigin / pagesManifestCrossOrigin go red otherwise)"

requirements-completed: [HOST-04]

coverage:
  - id: D1
    description: "Pure server resolution: explicit wins, Pages uses PUBLIC_SERVER (none when empty), otherwise same host (ws/wss), empty ?mp= like bare"
    requirement: HOST-04
    verification:
      - kind: unit
        ref: "tests/mp-browser.mjs#serverPickExplicitWins, serverPickPagesPublic, serverPickPagesNone, serverPickSameHost, serverPickSameHostTls, serverPickEmptyParam"
        status: pass
    human_judgment: false
  - id: D2
    description: "A page on another origin under /VibePilot/ with ?mp=ws://<server>/ lists that server's rooms, keeps path and server in room links, goes online and uploads its World Manifest cross-origin"
    requirement: HOST-04
    verification:
      - kind: integration
        ref: "tests/mp-browser.mjs#pagesRoomPickerCrossOrigin, pagesRoomLinkKeepsPath, pagesJoinsCrossOrigin, pagesManifestCrossOrigin"
        status: pass
    human_judgment: false
  - id: D3
    description: "Single-player requests no file under /src/mp/ or /src/net/ (gated import); ?mp opens the gate; aceTrace golden and every SP probe unchanged"
    requirement: HOST-04
    verification:
      - kind: integration
        ref: "tests/browser-probes.mjs#spNoMp"
        status: pass
      - kind: integration
        ref: "tests/browser-probes.mjs#aceTrace"
        status: pass
      - kind: other
        ref: "npm run test:browser (39 PASS), npm run test:sim, npm run test:mp-browser (41 PASS)"
        status: pass
    human_judgment: false
  - id: D4
    description: "The real Pages site (https, wss through the tunnel) reaches the Pi"
    requirement: HOST-04
    verification: []
    human_judgment: true
    rationale: "Needs the owner's tunnel and the fast-forward to master; proven at go-live (02-06)"

duration: 198min
completed: 2026-10-03
status: complete
---

# Phase 2 Plan 03: The Pages client — multiplayer from GitHub Pages behind ?mp Summary

**The MP client now picks its server through one pure resolver (explicit `?mp=wss://…` > Pages `PUBLIC_SERVER` > same host). It reads `/rooms` and posts `/world` to that server's own origin, its room links stay on the page's path, and single-player never fetches a single `src/mp/` or `src/net/` file.**

## Performance

- **Duration:** ~198 min wall clock (mostly three full browser-suite runs; one was a flake re-run)
- **Started:** 2026-10-03T15:42:00Z
- **Completed:** 2026-10-03T19:00:04Z
- **Tasks:** 2
- **Files modified:** 8 (1 created)

## Accomplishments

- `src/net/servers.js`: `PUBLIC_SERVER = ''` with a placeholder-only comment, and `resolveServer()`, which reads no browser globals at load, so Node imports it.
- `net.js`: `net.url`/`net.source` come from the resolver. The room picker shows for any server when `&room` is missing. `httpOrigin()` moved here from worldManifest.js. A Pages page with `?mp` and no server shows "✕ Multiplayer: No multiplayer server for this page — open your server's link" and connects nowhere. The header comment was rewritten (it had said "a bare ?mp means pvp"; it is tdm).
- `rooms.js`: fetches `${httpOrigin()}/rooms`. Room links are built from `location.pathname`; for an explicit server they keep `mp=<url>&mode=<mode>`. **Single-player** goes to `<same path>?sp`.
- `main.js`: `if (new URLSearchParams(location.search).has('mp')) await import('./mp/index.js');` in the old import's place. No menu or index.html change (D-08).
- Tests: in mp-browser, 6 serverPick* checks plus a Pages-like static host under `/VibePilot/` on its own origin, run against a second MP server that admits only that origin (4 pages* checks). In browser-probes, `spNoMp` (91 `/src/` requests, 0 MP ones; `/src/mp/index.js` is requested with `?mp`).
- MULTIPLAYER.md: §3 "Or the client from GitHub Pages" (resolution order, link forms with `mp.<your-domain>` placeholders, picker/manifest origin, `--origins`, gated import), the §7 URL rows and the files table. §2 Branches was left for 02-06.

## Task Commits

1. **Task 1: Cross-origin, sub-path client end to end** - `40ee03f` (feat). This is the tracer task; the gate re-ran `npm run lint && npm run test:mp-browser` (41 PASS, all passed) before expanding.
2. **Task 2: Gated dynamic import, spNoMp, full suites, client docs** - `d47e157` (feat)

**Plan metadata:** (this docs commit)

## Files Created/Modified

- `src/net/servers.js` - PUBLIC_SERVER placeholder, resolveServer()
- `src/net/net.js` - resolver wiring, net.source, httpOrigin(), needsRoomPick for any server, no-server error, header comment
- `src/mp/rooms.js` - cross-origin /rooms, path- and server-preserving roomUrl, same-path Single-player, header comment
- `src/mp/worldManifest.js` - imports httpOrigin from net.js
- `src/main.js` - gated dynamic import of ./mp/index.js
- `tests/mp-browser.mjs` - serverPick* and pages* checks, pagesHost() static server, second MP server, closes the room-picker context
- `tests/browser-probes.mjs` - spNoMp probe
- `MULTIPLAYER.md` - Pages client section, URL table, files table

## Decisions Made

- `net.enabled` now means "the URL has ?mp". A Pages page with nothing to connect to still loads the MP client so it can show the error. Single-player is unaffected: without `?mp` the module never loads.
- The resolver's explicit-URL regex is the old one (`/^wss?:\/\//`, case-sensitive). The `.github.io` test is case-insensitive.

## Deviations from Plan

None. The plan was executed as written. One minor addition: the room-picker check's browser context is now closed before the Pages case, so its reconnecting page doesn't keep running in the background.

**Total deviations:** 0.

## Issues Encountered

- In the first `test:mp-browser` run, `tdmGuestSeesBots` failed (6 of 9 bots visible: 3 had just been shot down; the check wants ≥ 8) and `plotMinionsBiteGuest` failed (known flaky). Neither touches the changed code: that guest joins with `&room`, same host. The re-run passed all 41 checks, and so did the final run after Task 2.
- A coordinator message said the run had been cut off by a rate limit. In fact the executor was still working. It re-ran the root-pin guard, checked the diff and carried on; nothing was lost or redone.

## User Setup Required

None in this plan. Whether to commit the tunnel hostname into `PUBLIC_SERVER` is the owner's call at go-live (02-06); it would be set in 02-08.

## Next Phase Readiness

- 02-06 can fast-forward master. Pages then serves the MP client behind `?mp`. The working link is `https://szefo94.github.io/VibePilot/?mp=wss://mp.<your-domain>/`, which is also where the Pi's `--client-url` redirect sends players. The server needs `--origins https://szefo94.github.io`.
- Until `PUBLIC_SERVER` is set, a bare `?mp` on Pages shows the no-server error.

## Self-Check: PASSED

- Files: src/net/servers.js, src/net/net.js, src/mp/rooms.js, src/mp/worldManifest.js, src/main.js, tests/mp-browser.mjs, tests/browser-probes.mjs, MULTIPLAYER.md, all present
- Commits: 40ee03f, d47e157, both in `git log`; 2 commits measured from plan_head_before
- Acceptance: resolveServer export 1, `PUBLIC_SERVER = '';` 1, httpOrigin export in net.js 1, httpOrigin function in worldManifest.js 0, `fetch('/rooms'` 0, `httpOrigin()` in rooms.js 1, `new URL('/'` 0, `await import('./mp/index.js')` 1, static `import './mp/index.js'` 0, spNoMp 1, `git log c43ad16..HEAD -- index.html src/ui` empty
- Verification: `npm run lint` clean; `npm run test:sim` exit 0; `npm run test:browser` 39 PASS (spNoMp, aceTrace, startup included), exit 0; `npm run test:mp-browser` 41 PASS, all passed
- Privacy: no IPs other than 127.0.0.1 in the added lines; no domain, hostname or tunnel ID; PUBLIC_SERVER is ''

---
*Phase: 02-live-on-the-pi*
*Completed: 2026-10-03*
