---
phase: "1"
slug: "server-run-bots-in-tdm"
status: verified
# threats_open = count of OPEN threats at or above workflow.security_block_on severity (the blocking gate)
threats_open: 0
asvs_level: 1
created: "2026-10-03"
---

# Phase 1 — Security

> Per-phase security contract: threat register, accepted risks, and audit trail.
> Scope: plans 01-01 … 01-10 plus quick task 261003-adz (BOT-10 collision scoring). Audited on `multiplayer` @ 36e36d3 (shared code on `master` @ 3bf8612).

---

## Trust Boundaries

| Boundary | Description | Data Crossing |
|----------|-------------|---------------|
| Browser → WebSocket server | Every client message (STATE, FIRE, HIT, BOT_HIT, UNIT_HIT, DOWN, hash reports) is untrusted | Positions, damage claims, ram/collision claims, flare use, map hashes |
| Browser → `POST /world` | First client uploads the room's World Manifest (terrain, units, pickups) with a single-use token | ~110–215 KB JSON; defines the room's map for the server sim |
| Server → browsers | SNAP / BOT_DOWN / BOT_ROSTER / UNIT_HIT / WELCOME | Bot poses, tracers, scores, unit HP, callsigns rendered into the DOM |
| `master` ↔ `multiplayer` | Shared code (src/sim, rival.js, terrain, combat rules, golden trace) flows master → multiplayer only | Source code; push to master updates the live Pages game |
| npm supply chain | Dependencies / lockfile | Packages executed by the server and test suites |

---

## Threat Register

S = server/server.mjs · W = server/world.mjs · R = server/sim/roomSim.mjs · C = server/sim/combat.mjs · D = server/sim/botDirector.mjs · P = src/net/protocol.js · B = src/mp/bots.js · I = src/mp/index.js

| Threat ID | Category | Component | Severity | Disposition | Mitigation | Status |
|-----------|----------|-----------|----------|-------------|------------|--------|
| T-01-SC (×10, plans 01-01…01-10) | Tampering | npm deps | high | mitigate | dependencies/devDependencies unchanged on both branches; lockfile untouched | closed |
| T-01-01 | Tampering | package-lock.json | low | mitigate | lockfile unchanged since plan commit | closed |
| T-01-02 | Tampering | git push / live game | high | mitigate | no phase commit on any origin ref; master 18, multiplayer 113 ahead | closed |
| T-01-03 | DoS | src/sim lint boundary | medium | mitigate | eslint src/sim allow-list + restricted globals; lintBoundaryRejects, simLintClean | closed |
| T-01-04 | Tampering | golden ace trace | medium | mitigate | exact traceDiff vs fixture recorded once (d87110f) | closed |
| T-01-05 | Tampering | golden trace tiers | medium | mitigate | every tier compared; gate run on both branches | closed |
| T-01-06 | EoP | branch flow | medium | mitigate | no multiplayer → master merge; `git diff master multiplayer -- src/sim` empty | closed |
| T-01-07 | DoS | headless sim | medium | mitigate | lint boundary + dogfight/simNoDom tests | closed |
| T-01-08 | Tampering | POST /world manifest | high | mitigate | single-use UUID token bound to client+room (W:174-192, S:655-657); validateManifest bounds (W:68-87); server-recomputed hash (W:199-200) | closed (residual: WR-06, see log) |
| T-01-09 | DoS | POST /world | high | mitigate | 408 timer, streamed byte cap → 413, one upload per room, 403 without token (S:656-679) | closed (residual: IN-03, see log) |
| T-01-10 | Tampering | manifest prototype pollution | medium | mitigate | field-by-field build (W:68-87); worldNoProtoPollution | closed |
| T-01-11 | Spoofing | upload token | medium | mitigate | token nulled on use; holder must be in room; worldTokenRejected | closed |
| T-01-12 | Info Disclosure | server logs | low | accept | see Accepted Risks | closed |
| T-01-13 | DoS | hash reports | low | mitigate | per-client message budget, HASH_RE, one token per room | closed (residual: IN-02, see log) |
| T-01-14 | Tampering | BOT_HIT claims | high | mitigate | alive/team/reporting checks, caps, hit point vs 300 ms history + reach, missile claim, per-second budget (R:502-535) | closed |
| T-01-15 | EoP | ram on teammates | medium | mitigate | team check before ram branch (R:508) | closed |
| T-01-16 | DoS | sim catch-up | medium | mitigate | MAX_CATCHUP=6; no steps without humans/manifest | closed |
| T-01-17 | Tampering | bot callsigns | low | mitigate | fixed 20×20 pool, cleanName asserted | closed |
| T-01-18 | Spoofing | client-sent bot messages | high | mitigate | client BOT/BOT_DOWN dropped in serverBots rooms; server is sole source (S:457, :503) | closed |
| T-01-19 | Tampering | BOT_HIT routing | high | mitigate | every serverBots BOT_HIT goes to sim.playerHit (S:522-527) | closed |
| T-01-20 | Tampering | name rendering | low | mitigate | esc() in scoreboard/match; canvas fillText labels | closed |
| T-01-21 | DoS | empty rooms | medium | mitigate | TTL delete, maxRooms, paused sim | closed |
| T-01-22 | Tampering | flare spam | high | mitigate | flare budget per reload window (S:65-67, :229-236) | closed |
| T-01-23 | Repudiation | kill credit | medium | mitigate | server lastHitBy ≤ 10 s; client hints off in serverBots | closed |
| T-01-24 | Tampering | stale-pose shield | medium | accept | see Accepted Risks (WR-05 partial fix in place) | closed |
| T-01-25 | DoS | missile ghosts | medium | mitigate | ≤2 per FIRE, 4/player, 40/room | closed |
| T-01-26 | Info Disclosure | SNAP tracers | low | accept | see Accepted Risks | closed |
| T-01-27 | Tampering | UNIT_HIT on server HP | high | mitigate | 500 cap, alive + reach, budget, canDamageUnit (S:422-434) | closed |
| T-01-28 | Tampering | quest unit ids | low | mitigate | UNIT_ID regex, log bounded at 2000 | closed |
| T-01-29 | DoS | bot bombs/fx | low | accept | see Accepted Risks | closed |
| T-01-30 | Info Disclosure | docs | low | mitigate | phase docs add no IPs/tokens; owner IP removed in 46eca91 | closed |
| T-01-31 | Tampering (XSS) | kill-feed rendering | high | mitigate | text nodes / textContent only; no HTML-string APIs in bots.js or DOWN handler | closed |
| T-01-32 | Spoofing | BOT badge on humans | low | mitigate | botRef only on server bot fields, only in serverBots rooms | closed |
| T-01-33 | DoS | stars map | low | accept | see Accepted Risks | closed |
| T-adz-01 | Spoofing | client-claimed collision | high | mitigate | DOWN never passes a collision argument; m.col never read | closed |
| T-adz-02 | Tampering | player-player ram claim | medium | mitigate | ramPlayer: teams, enemy, both alive, grace, RAM_RANGE | closed |
| T-adz-03 | Tampering | ram on bot | medium | mitigate | team check, RAM_RANGE, human set dead | closed |
| T-adz-04 | EoP | no-credit death scoring | high | mitigate | hints off in serverBots; uncredited death scores 1 − victimTeam | closed |
| T-adz-05 | DoS | DOWN spam | low | accept | see Accepted Risks | closed |
| T-adz-06 | Tampering | banked kill XP | low | mitigate | banked only via midAir/collision, paid once, cleared on restart | closed |
| T-adz-07 | DoS | crafted JSON | low | mitigate | decode reviver, strict checks, try/catch around handle | closed |
| T-adz-SC | Tampering | npm deps (BOT-10) | high | accept | see Accepted Risks | closed |

*Status: open · closed · open — below high threshold (non-blocking)*
*Severity: critical > high > medium > low — only open threats at or above workflow.security_block_on count toward threats_open*
*Disposition: mitigate (implementation required) · accept (documented risk) · transfer (third-party)*

---

## Accepted Risks Log

| Risk ID | Threat Ref | Rationale | Accepted By | Date |
|---------|------------|-----------|-------------|------|
| AR-01 | T-01-12 | Server log lines contain only `name#id`, hashes and the room key — operator-only console, no secrets | Phase plan threat model (premise verified by auditor) | 2026-10-03 |
| AR-02 | T-01-24 | A cheater sending STATE just before each hit is hittable only ~150 ms around each attack; full fix needs server-side player flight (out of scope) | Phase plan threat model + code review WR-05 disposition | 2026-10-03 |
| AR-03 | T-01-26 | SNAP.sh carries only bullet tracers that every player already sees | Phase plan threat model (premise verified) | 2026-10-03 |
| AR-04 | T-01-29 | Bot bombs/fx bounded by MAX_BOMBS 40 and FX_PER_SNAP 8 with ≤10 bots | Phase plan threat model (premise verified) | 2026-10-03 |
| AR-05 | T-01-33 | Stars map filled only from the server roster (≤ MAX_BOTS) over a bounded name pool | Phase plan threat model (premise verified) | 2026-10-03 |
| AR-06 | T-adz-05 | One DOWN per life with 3 s respawn limits DOWN-driven scoring spam | Quick-task threat model (premise verified) | 2026-10-03 |
| AR-07 | T-adz-SC | BOT-10 and 01-10 commits touch neither package.json nor package-lock.json | Quick-task threat model (premise verified) | 2026-10-03 |

### Residuals carried forward (closed threats, known gaps — revisit before/at Phase 2 go-live)

- **WR-06 / T-01-08:** a modified first client still defines the map in a 1:1 room; a multi-tab cheater can win the majority hash vote; unit hp/xp/r only capped at 1e6.
- **IN-03 / T-01-09:** an untokened `/world` request is read (not buffered) up to 4 MB and can stay open 15 s; no global cap on concurrent `/world` requests. Fix: reply 403 and destroy before attaching `data`, add a global cap. **Recommended before exposing the Pi publicly (Phase 2, HOST-03).**
- **IN-02 / T-01-13:** a hash-flipping client can log up to 60 lines/s and its reports count toward the WR-06 vote.
- **WR-05 / T-01-24:** see AR-02.
- **Observation:** in TDM a DOWN with a client-supplied `by` (a player) and no server record is not checked against `lastPvpHit` (S:321-322) — a client can gift the credit for its own death to any enemy player; team score unaffected.

*Accepted risks do not resurface in future audit runs.*

---

## Security Audit Trail

| Audit Date | Threats Total | Closed | Open | Run By |
|------------|---------------|--------|------|--------|
| 2026-10-03 | 51 | 51 (44 mitigated, 7 accepted) | 0 | gsd-security-auditor (ASVS L1, block on high); test:mp 155 PASS, lint clean, sim-headless PASS |

---

## Sign-Off

- [x] All threats have a disposition (mitigate / accept / transfer)
- [x] Accepted risks documented in Accepted Risks Log
- [x] `threats_open: 0` confirmed
- [x] `status: verified` set in frontmatter

**Approval:** verified 2026-10-03
