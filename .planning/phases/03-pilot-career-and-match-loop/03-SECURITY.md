---
phase: "03"
slug: "pilot-career-and-match-loop"
status: verified
# threats_open = count of OPEN threats at or above workflow.security_block_on severity (the blocking gate)
threats_open: 0
asvs_level: 1
created: "2026-10-10"
---

# Phase 03 — Security

> Per-phase security contract: threat register, accepted risks, and audit trail.

---

## Trust Boundaries

| Boundary | Description | Data Crossing |
|----------|-------------|---------------|
| pasted import code → career store / confirmation UI | untrusted text from another device or person | export code (VP1., ≤ 64 KB) |
| localStorage → career view / cosmetics / tally | the stored record may be damaged, old or hand-edited | career record, cosmetics ids, nemesis tally |
| client → server (DOWN, BOT_DOWN, STATE mh/hp, HIT, UNIT_HIT) | untrusted reports that score and now pay career XP | kill reports, hp, xp |
| client HELLO (rules, nem, pilot) → server room state → every client | untrusted numbers and names that shape a room and a look everyone sees | rules, nemesis name, pilot cosmetics |
| server (MATCH, MSG.XP, WELCOME/JOIN, /rooms) → client DOM and plane builder | server-relayed data incl. other players' names and keys | results, xp, medals, ids |
| shared sim code (src/sim) → single-player and the server | one brain, two worlds | level cap, kill credit |
| career strings → Hangar DOM, canvas labels, comms panel | callsigns, rank and medal names rendered | strings |
| Hangar → GPU | a second WebGL context on phones | renderer lifetime |
| local playerKill hook → career lifetime stats | a client-side event becomes a stored, displayed stat | unit kills |

---

## Threat Register

| Threat ID | Category | Component | Severity | Disposition | Mitigation | Status |
|-----------|----------|-----------|----------|-------------|------------|--------|
| T-03-01 | Tampering | save.js decodeCode (import) | high | mitigate | `CODE_MAX` 64 KB, 'VP1.' prefix, FNV-1a check, reviver drops `__proto__`/`constructor`/`prototype` and own toString/valueOf, migrate + sanitize into a fresh object; tests importRejects, noProtoPollution | closed |
| T-03-02 | Tampering | Hangar / Pilot tab rendering | medium | mitigate | careerStats.js `make()` / `textContent` for every career string; only static-template `innerHTML` (TRANSFER_HTML, hangar.js) | closed |
| T-03-03 | Denial of Service (data loss) | loadRecord / flushDelta | high | mitigate | `rotateBackup` before every primary write; damaged primary restored from `vibepilot_career_bak`; both bad → `vibepilot_career_corrupt` then fresh; sanitize clamps every number; tests backupRestore, corruptKept, newerSaveKept | closed |
| T-03-04 | Elevation of Privilege (cosmetic) | edited localStorage claiming rank 20 | low | accept | Rank unlocks cosmetics only; no combat, HP or XP number reads the career record (verified across src/ and server/); see Accepted Risks | closed |
| T-03-05 | Information Disclosure | export code contents | low | mitigate | `exportCode` serialises `sanitize(record)` only; test exportOnlyRecord (payload keys = emptyRecord keys) | closed |
| T-03-06 | Tampering | scoreDeath / host BOT_DOWN in warmup or results | medium | mitigate | `scoring(room)` gates scoreDeath, awardMedals, payXp and the host BOT_DOWN path; roomSim `creditKill` false while scoring is off; tests warmupNoScore, noScoreAfterEnd | closed |
| T-03-07 | Denial of Service | match timers | medium | mitigate | `advanceMatch` in the tick, dt capped at 1000 ms, paused while empty; no setTimeout/setInterval added | closed |
| T-03-08 | Denial of Service | draw result (winner null) | medium | mitigate | endMatch / matchXp handle null; match.js and careerLink.js never index TEAMS[null]; tests suddenDraw, tdmMatchScreen draw case | closed |
| T-03-09 | Tampering | results screen HTML | low | mitigate | `esc()`, `num()`, headline via `textContent`, rows via createElement/textContent | closed |
| T-03-10 | Tampering | edited cosmetics ids in localStorage | low | mitigate | `cleanCosmetics` in sanitize and in setCosmetics; paint.js falls back to the catalog default | closed |
| T-03-11 | Denial of Service | Hangar preview renderer | medium | mitigate | `stopPreview` → `renderer.dispose()` + `forceContextLoss()` on every leave; probe hangar asserts contextLost | closed |
| T-03-12 | Tampering (integrity of SP / seeded maps) | cosmetic three.js construction | medium | mitigate | Cosmetics applied one rAF after worldReady; nothing built at module load; Hangar disabled until worldReady; probes cosmeticsKeepMap, aceTrace | closed |
| T-03-13 | Elevation of Privilege | TDM level cap bypass (inflated mh/hp) | medium | mitigate | `acceptState` clamps mh/hp to maxHpAtLevel(levelCap) in cap modes; test hpClampedInTdm | closed |
| T-03-14 | Tampering | XP farming outside a match / host BOT_DOWN xp | medium | mitigate | payXp gated by scoring(room) (noXpOutsideLive); host xp clamped to `HOST_ACE_XP_MAX` 2000; objective XP only from the server's unit table reaching 0 after reach and budget checks | closed |
| T-03-15 | Repudiation / double pay | match end committed twice | low | mitigate | `commitMatchEnd` once per matchKey and only with a line for this pilot; WELCOME copy skipped | closed |
| T-03-16 | Tampering | career XP from a rogue server | low | accept | Career is cosmetic-only; a rogue server inflates only the player's own cosmetic rank; see Accepted Risks | closed |
| T-03-17 | Tampering | HELLO.rules from a joiner or on a lobby room | high | mitigate | Rules read only in the `!room` creation branch and only when name ≠ DEFAULT_ROOM; tests rulesIgnoredOnLobby, rulesIgnoredForJoiner | closed |
| T-03-18 | Denial of Service | absurd rules | medium | mitigate | protocol.js `cleanRules`: round + clamp (sl 1..200, tl 0..30, ts 1..caps.teamSize, mh ≤ min(caps.humans, 2×ts)), non-finite → default; test roomCapsClamp | closed |
| T-03-19 | Tampering | HELLO.nem naming a bot for everyone | high | mitigate | `cleanNemesis` accepts only the 400 pool names + 7 ACE_CALLSIGNS in canonical spelling; names a human flies under excluded; test nemesisRejectsFreeText | closed |
| T-03-20 | Tampering | /rooms rows rendered in the picker | low | mitigate | rooms.js sets every server field with `textContent`; innerHTML only for static templates with client constants | closed |
| T-03-21 | Tampering | hand-edited tally with long or odd callsigns | low | mitigate | `cleanCallsign` NFC, ≤ 24 chars, whitelist; `TALLY_MAX` 50; labels via canvas fillText; comms panel `textContent` | closed |
| T-03-22 | Tampering (integrity of SP) | attribution code in ace / bullet paths | medium | mitigate | No Math.random draw added (diff of rival.js, collision.js, enemyBullets.js, hits.js); pooled bullets reset shooter; golden ace-trace fixture untouched since before the phase | closed |
| T-03-23 | Tampering | HELLO.pilot free text shown to others | high | mitigate | Server `cleanPilot` (catalog ids only, rank 1..20, locked → defaults); client cleans again in net.js; tags use catalog title text; test pilotCleaned | closed |
| T-03-24 | Denial of Service | many remote trails / paint variants on a phone | medium | mitigate | Paint geometries cached per palette key; `TRAIL_LENGTH` 70 with copyWithin and scratch vectors; views built after worldReady, disposed on leave | closed |
| T-03-25 | Tampering (integrity) | paint construction before worldReady | medium | mitigate | viewFor/buildPlane reachable only after the worldReady guard in updateRemotePlanes; tdmPeerCosmetics asserts worldMismatches 0 | closed |
| T-03-26 | Elevation of Privilege (cosmetic) | a client claiming rank 20 | low | accept | Server clamps rank and unlocks (cleanPilot); rank is display-only; see Accepted Risks | closed |
| T-03-27 | Tampering | medal farming through forged kills or a claimed weapon | medium | mitigate | `awardMedals` only from deaths scoreDeath already scored; weapon from sim-validated BOT_HIT or the relayed HIT under PVP_DAMAGE; no client message names a medal | closed |
| T-03-28 | Repudiation / data loss | import without consent | medium | mitigate | `applyImport` only in the Replace handler (sole call site); `readImportCode` changes nothing; `replaceRecord` backs up the old primary and keeps it under PREIMPORT_KEY; probe careerExportUi (Cancel changes nothing) | closed |
| T-03-29 | Tampering (integrity of SP) | src/sim/ace.js cap change | medium | mitigate | `world.levelCap ?? Infinity`, set only by roomSim and MP rules, never by spWorld; no new random draw; golden fixture unchanged | closed |
| T-03-30 | Tampering | bots farming XP between matches | low | mitigate | roomSim `creditKill` false and XP markers dropped while scoring is off; tests scoringOffNoXp, farmOffNoXp (mp-sim) | closed |
| T-03-31 | Tampering (XSS) | match.js results rows and headline | medium | mitigate | `HUMAN_KEY` /^p\d{1,9}$/, `num()`, `medalsOf` from the catalog, createElement/textContent rows, headline via textContent; test resultsListEveryPilot (hostile key draws nothing) | closed |
| T-03-32 | Denial of Service | oversized xp/medals object in a MATCH end | low | mitigate | slice(0, LIMITS.maxPlayers), best list ≤ 5, chips catalog-filtered ≤ 9; test resultsFitTenPilots | closed |
| T-03-33 | Tampering (integrity) | careerLink.js unit-kill counting in match modes | low | mitigate | Only `kind === 'unit' && scoringNow()`, registered for match modes only; career.js counts only in sp / mp-free; test unitKillsInMatch. Residual: local, display-only stats (see Accepted Risks) | closed |
| T-03-34 | Tampering | rooms.js fallback caps above the server's real caps | low | mitigate | `FALLBACK_CAPS = ROOM_CAPS`; the server runs cleanRules against roomCaps whatever the dialog sends | closed |
| T-03-SC | Tampering | npm/pip/cargo installs | high | mitigate | `git diff 2742e16^ c38f943 -- package.json` changes one script line only; dependencies, devDependencies and package-lock.json untouched; no vendored package added | closed |

*Status: open · closed · open — below high threshold (non-blocking)*
*Severity: critical > high > medium > low — only open threats at or above workflow.security_block_on count toward threats_open*
*Disposition: mitigate (implementation required) · accept (documented risk) · transfer (third-party)*

---

## Accepted Risks Log

| Risk ID | Threat Ref | Rationale | Accepted By | Date |
|---------|------------|-----------|-------------|------|
| R-03-01 | T-03-04 | A hand-edited localStorage record claiming rank 20 unlocks cosmetics only. Verified: in server/ rank is read only by cleanPilot for the relay; in src/ outside career and UI, rank is read only for display (insignia, scoreboard, match results, remote planes). No combat, HP or XP number reads the career record. | owner (plan 03-01 disposition), confirmed by audit | 2026-10-10 |
| R-03-02 | T-03-16 | Career XP from a rogue server inflates only that player's own cosmetic rank; the career never feeds gameplay. | owner (plan 03-05 disposition), confirmed by audit | 2026-10-10 |
| R-03-03 | T-03-26 | A client claiming rank 20 in HELLO.pilot is clamped by cleanPilot to ids unlocked at the claimed rank; rank is display-only. | owner (plan 03-10 disposition), confirmed by audit | 2026-10-10 |
| R-03-04 | T-03-33 (residual) | Career lifetime stats are local and display-only; a client can inflate its own unit-kill count but nothing else reads it. | owner (plan 03-11 disposition), confirmed by audit | 2026-10-10 |

*Accepted risks do not resurface in future audit runs.*

---

## Informational observations (no status change)

- Five SUMMARY files (03-02, 03-03, 03-08, 03-09, 03-10) have no `## Threat Flags` section; the audit found nothing unmapped in those plans' surface.
- `vibepilot_career_preimport` (PREIMPORT_KEY, from review fix WR-01) holds a sanitized local copy of the pilot an import replaced, is never rotated by saves and is guarded against newer-format records; it maps to T-03-03 and T-03-28.
- The single-player nemesis bonus (src/career/nemesis.js, +250 in-game XP for downing the first ace, once per run) is derived from the local tally, self-only by design (D-14); falls under T-03-04 and T-03-21.
- The `controls` section Phase 6 added to the career record travels in the export code; T-03-05 holds because exportOnlyRecord compares against the live key list.

---

## Security Audit Trail

| Audit Date | Threats Total | Closed | Open | Run By |
|------------|---------------|--------|------|--------|
| 2026-10-10 | 35 | 35 (32 mitigated, 3 accepted) | 0 | gsd-security-auditor (sonnet) via /gsd-secure-phase; Node checks run: `node tests/career.mjs` (all passing), `node tests/mp-server.mjs` (174 PASS); browser and mp-sim cases verified by source reading, not re-executed |

---

## Sign-Off

- [x] All threats have a disposition (mitigate / accept / transfer)
- [x] Accepted risks documented in Accepted Risks Log
- [x] `threats_open: 0` confirmed
- [x] `status: verified` set in frontmatter

**Approval:** verified 2026-10-10
