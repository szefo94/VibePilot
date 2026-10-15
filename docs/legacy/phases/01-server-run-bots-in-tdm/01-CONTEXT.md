# Phase 1: Server-Run Bots in TDM - Context

**Gathered:** 2026-10-02
**Status:** Ready for planning

<domain>
## Phase Boundary

In a TDM room, the server (not the host's browser) flies and fights the bots that fill each team, using the same ace brain as single-player Ace Hunt, extracted into a DOM-free `src/sim/`. The match keeps going when the host leaves. The server decides hits between players and bots and owns enemy-base unit HP, knows each room's terrain via a World Manifest, and runs on Node 24 locally. Requirements: HOST-05, SIM-01..03, BOT-01..09.

Not in this phase: Pi deployment and capacity numbers (Phase 2), match lifecycle / results / level cap (Phase 3), CTF and co-op (Phase 4).

</domain>

<decisions>
## Implementation Decisions

### How bots look
- **D-01:** Bots carry a small grey **BOT** badge after the name, on the name tag and the Tab scoreboard row (e.g. "Viper BOT").
- **D-02:** Every bot shows its skill tier as stars: ace ★★★, average ★★, weak ★ (on name tag and scoreboard).
- **D-03:** Bot callsigns are drawn at random from a larger pool each match (extend/reuse `src/mp/callsigns.js`), not the fixed Viper/Hawk… vs Ghost/Talon… lists in `src/mp/bots.js`.
- **D-04:** On the Tab scoreboard, bots and humans are mixed in one list per team, sorted by score; the badge tells them apart.

### Bot gunfire and hit authority
- **D-05:** Bot gunfire at players is **simulated by the server**: the server flies each bot bullet against the player's reported positions. This replaces the current skill dice roll for remote players (`rival.js` ~line 496). — **Reversibility:** costly — protocol v12 messages, server bullet sim and client tracer rendering all depend on it.
- **D-06:** Lag fairness **favours the target**: the server keeps a short history (~100 ms) of each player's reported positions and counts a bot bullet/missile hit only if it hits consistently across that window, so a near-miss on the player's screen doesn't become a hit.
- **D-07:** Bot missiles at players are also **server-simulated** (homing on the server); the player's flares are reported to the server and decoy missiles there. Players still see the missile on screen.
- **D-08:** Bot-vs-bot fights use **full bullet simulation on the server** (not a skill roll). Pi CPU cost is accepted; Phase 2's benchmark measures it and sets caps accordingly.
- Players' own hits on bots stay shooter-reported but server-checked (BOT-02: damage caps, no friendly fire, position history).

### Bot strength and growth
- **D-09:** Skill tiers map to the existing tables: ace = `RIVAL_SKILL.hard`, average = `RIVAL_SKILL.medium`, weak = `RIVAL_SKILL.easy` (`src/config.js`, mapping in `src/core/settings.js` `ACE_TIER`). On the server the tier is per bot, not read from browser settings.
- **D-10:** Bot difficulty is fixed for every room (the 1 ace / 2 average / 2 weak spread per team); no room difficulty option.
- **D-11:** Bots keep levelling up from kills during a match (existing `rewardAce` growth: HP, skill, ammo); the in-match level cap arrives in Phase 3 (MATCH-06) and applies to bots the same way as players.
- **D-12:** Bot respawn delay equals the players' (3 s, `LIMITS.respawnMs`) instead of today's 8 s `BOT_RESPAWN_MS`.

### Follow-up decisions (after phase research, 2026-10-02)
- **D-13:** Only TDM bots move to the server in Phase 1. PvP and Co-op Ace Hunt aces stay host-run until Phase 4; only the TDM host bot path is deleted.
- **D-14:** Server bots keep single-player missile awareness: players report missiles they fire at a bot, the server keeps a coarse copy, and bots pop flares / break against it as aces do in single-player.
- **D-15:** Players see the real server bullets: the server sends each bot burst so the tracers on screen are the bullets the server checks.
- **D-16:** A bot that is shot down keeps its level when it respawns (grows over the whole match; the Phase 3 cap limits it). This changes today's reset-to-level-1.

### Claude's Discretion
- Empty-room handling beyond BOT-07 (pause when no humans; whether/when to reset the match later).
- The maximum number of bots chasing one human (BOT-06) — pick a sensible value (e.g. 2) and make it a constant.
- Which bot gives up its slot when a human joins a team (suggested: weakest first, keep the team's ace).
- Protocol v12 message shapes, server tick structure (60 Hz fixed sub-steps inside the 20 Hz broadcast), World Manifest transport.
- How the server simulation stays DOM-free while single-player keeps identical behaviour.

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Project and phase scope
- `.planning/PROJECT.md` — constraints (no build step, commit locally never push, branch flow)
- `.planning/REQUIREMENTS.md` — HOST-05, SIM-01..03, BOT-01..09
- `.planning/ROADMAP.md` § Phase 1 — success criteria, branch rule

### Research
- `.planning/research/SUMMARY.md` — recommended approach and phase implications
- `.planning/research/ARCHITECTURE.md` — `src/sim/` brain/adapter split, World Manifest, hit/kill flow, authority boundary
- `.planning/research/PITFALLS.md` — wrong-branch refactor, tick-rate drift, lag compensation, host-leave gaps
- `.planning/research/STACK.md` — Node 24, headless Three.js, lint boundary

### Codebase maps
- `.planning/codebase/ARCHITECTURE.md`, `.planning/codebase/STRUCTURE.md`, `.planning/codebase/CONCERNS.md`, `.planning/codebase/TESTING.md`, `.planning/codebase/CONVENTIONS.md`

### Multiplayer docs
- `MULTIPLAYER.md` — current multiplayer design and protocol notes
- `docs/multiplayer/game-modes.md` — mode definitions
- `docs/multiplayer/test-1-two-tabs.md` — manual two-tab test

### Process
- `docs/BACKLOG.md` § Rules for every run — verification suites, branch flow (master worktree `C:\Programowanie\VibePilot-master`, merge master → multiplayer)

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `src/entities/rival.js` (732 lines): the ace AI (`steer`, `setThrottle`, `acquire`, `checkThreats`, `applySafety`, weapon timing, `rewardAce`, `skillOf`). Source of the `src/sim/` brain; imports scene, DOM labels, settings, state and registries at module level, which must be cut for Node.
- `src/mp/bots.js` (366 lines): current host-side bot manager (team fill, names, respawn, BOT/BOT_HIT/BOT_DOWN messages, hit batching). Becomes display/proxy only.
- `src/mp/flag.js`: TDM flag waypoint/patrol used by bots (rally to the flag, then patrol); draws on a canvas, so only its geometry can be shared.
- `src/mp/coop.js`: shared enemy unit sync (host-authoritative today); relevant for BOT-08.
- `src/mp/callsigns.js`: callsign source for D-03.
- `src/world/terrain.js` (`heightAt`): imports `scene`; needs a pure height-field counterpart for the server.
- `src/net/protocol.js`: shared by client and server (MODES, LIMITS, MSG, TEAM_SIZE, teamRespawn); JSON encoding; currently protocol 11.
- `server/server.mjs` (499 lines): rooms, validation, SNAP broadcast at 20 Hz, TDM scoring and match end.
- Vendored Three.js r164 runs in Node as-is (tested by research).

### Established Patterns
- Hook system (`src/game/hooks.js`) and global `THREE` from `src/core/three.js`; shared modules for Node should import THREE classes directly.
- Tests: `tests/mp-server.mjs` (server unit tests), `tests/mp-browser.mjs` and `tests/browser-probes.mjs` (Playwright), ESLint flat config.
- Frame-based timers in `rival.js` (values × 60) — parity at 60 Hz sub-steps matters.

### Integration Points
- Shared-code extraction lands on `master` (worktree), then merged into `multiplayer`; server bots and protocol v12 on `multiplayer` only.
- Client: `bots.js` reads server bots from SNAP; name tags (`src/ui/labels.js`) and `src/mp/scoreboard.js` need the BOT badge and stars.

</code_context>

<specifics>
## Specific Ideas

- The BOT badge should be clear but not shout (small, grey).
- Players should be able to dodge bot fire by flying well; the server simulates bullets but leans in the target's favour on lag.

</specifics>

<deferred>
## Deferred Ideas

- Room-level bot difficulty option (Easy/Normal/Hard shifting all bots) — declined for now; revisit after playtests.

</deferred>

---

*Phase: 01-server-run-bots-in-tdm*
