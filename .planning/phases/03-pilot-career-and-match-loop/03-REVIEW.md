---
phase: 03-pilot-career-and-match-loop
reviewed: 2026-10-04T18:32:30Z
depth: standard
files_reviewed: 47
files_reviewed_list:
  - eslint.config.js
  - index.html
  - package.json
  - server/server.mjs
  - server/sim/botDirector.mjs
  - server/sim/roomSim.mjs
  - src/career/career.js
  - src/career/catalog.js
  - src/career/medals.js
  - src/career/nemesis.js
  - src/career/save.js
  - src/combat/collision.js
  - src/combat/enemyBullets.js
  - src/combat/hits.js
  - src/entities/models.js
  - src/entities/rival.js
  - src/game/gameOver.js
  - src/game/hooks.js
  - src/game/progression.js
  - src/game/rules.js
  - src/game/session.js
  - src/main.js
  - src/mp/bots.js
  - src/mp/careerLink.js
  - src/mp/index.js
  - src/mp/match.js
  - src/mp/mp.css
  - src/mp/remotePlanes.js
  - src/mp/rooms.js
  - src/mp/scoreboard.js
  - src/net/callsigns.js
  - src/net/net.js
  - src/net/protocol.js
  - src/player/paint.js
  - src/player/wingTrails.js
  - src/sim/ace.js
  - src/ui/careerStats.js
  - src/ui/hangar.js
  - src/ui/insignia.js
  - src/ui/labels.js
  - src/ui/questHud.js
  - style.css
  - tests/browser-probes.mjs
  - tests/career.mjs
  - tests/mp-browser.mjs
  - tests/mp-server.mjs
  - tests/mp-sim.mjs
findings:
  critical: 2
  warning: 5
  info: 9
  total: 16
status: issues_found
---

# Phase 3: Code Review Report

**Reviewed:** 2026-10-04T18:32:30Z
**Depth:** standard
**Files Reviewed:** 47
**Status:** issues_found

## Summary

I reviewed the diff `af6fc39..HEAD` for every listed file. The focus was save integrity, server trust boundaries, DOM injection, the match state machine, XP accounting, per-frame allocation and single-player regressions.

Several areas checked out:

- **DOM injection.** Names, titles, medal names and nemesis callsigns all go through `textContent`, an `esc()` helper or canvas `fillText`. `HELLO.pilot` is reduced to catalog ids (`cleanPilot`), and `HELLO.nem` is whitelisted (`cleanNemesis`).
- **XP accounting in match modes.** Personal XP comes only from `MSG.XP`, and the end-of-match message adds only `line.win`. In `mp-match` the in-game `onXp` listener is ignored, and kills are counted from DOWN / BOT_DOWN only. I found no XP counted twice.
- **Per-frame code.** Remote trails, labels and the insignia caches allocate nothing per frame. Paint geometries are cached per palette.
- **Single-player.** Wing trails were already hidden by default at the base commit, so `trail: 'off'` changes nothing. Restart reloads the page, so the nemesis attribution state cannot leak between runs.

**Two defects must be fixed before shipping:**

1. **Newer-format save is destroyed.** The save loader treats a save from a newer format as corruption. At page load it then overwrites it, either with the old backup or with a fresh pilot. Today's v1 clients will stay in browser caches and open tabs, so this bug has to be fixed in the v1 code now, before any v2 exists.
2. **PvP results can be forged.** The PvP match result and server-paid XP now depend on BOT_DOWN messages from the host client. The server does not check these messages.

The warnings are:

- The import "backup" lasts only until the next save.
- Match ids collide after a server restart or a rebuilt room.
- The nemesis bonus can be farmed during warmup and results.
- A PvP client can fill the room's stats table with junk keys.
- Some tests depend on fixed timings and can be flaky.

## Narrative Findings (AI reviewer)

## Critical Issues

### CR-01: A newer-format save is treated as corruption and overwritten at page load (career data loss)

**File:** `src/career/save.js:112-121`, `src/career/save.js:171-192`, `src/career/save.js:218-226`, `src/career/career.js:40`, `src/career/career.js:204-208`
**Issue:** `migrate()` returns `null` for any `v` other than 0/undefined/1. `loadRecord()` handles that `null` exactly like a damaged primary:
- **Backup is v1.** When a v2 client has written the primary, the backup holds the previous v1 primary. `loadRecord` returns `source: 'backup'`. Then `career.js:40` immediately calls `writePrimary(undefined, lastLoaded)`, which overwrites the v2 primary with the stale v1 backup. No copy of the v2 record is kept: only the `'fresh'` branch writes `CORRUPT_KEY`. All progress made under v2 is lost silently, and the player is told the save was "damaged".
- **Backup is v2 too.** `loadRecord` returns `'fresh'`. The v2 string goes to `CORRUPT_KEY`, but the primary is overwritten with an empty pilot. The next `flushDelta` then rotates that empty pilot into `BACKUP_KEY`. Nothing in the UI can restore `CORRUPT_KEY`, and the next corruption event overwrites it.
- **Old tab still open.** The same happens later. An old tab's `storage` listener (`career.js:204-208`) reloads to backup/fresh. Its next `flushDelta` (source `'backup'` or `'fresh'`) writes `old record + delta` over the newer primary.

This can only be fixed in the code that ships now. Any v1 client still in a browser cache, an open tab, or a Pages rollback will clobber the first v2 save it meets.
**Fix:** Separate "newer format" from "damaged", and make a newer save read-only for this client:
```js
// save.js
export function migrate(raw, legacy = { bestScore: 0 }) {
    if (!isObj(raw)) return null;
    const v = own(raw, 'v');
    if (typeof v === 'number' && v > FORMAT) return { newer: true };   // never "damaged"
    ...
}
// loadRecord: if the primary (or the backup) is newer, return
//   { record: <best-effort sanitize of it>, source: 'newer', notice: 'This pilot was saved by a newer VibePilot — reload to update' }
// and never write CAREER_KEY / BACKUP_KEY while source === 'newer':
//   career.js:40 skips writePrimary, flushDelta() returns without writing, replaceRecord() refuses.
// Also keep the unparseable primary under CORRUPT_KEY in the 'backup' branch, not only in 'fresh'.
```

### CR-02: In PvP the host client can forge the match result and pay itself or anyone XP and medals

**File:** `server/server.mjs:647-666` (BOT_DOWN relay), `server/server.mjs:661`, `server/server.mjs:788-795` (`topPilot`), `server/server.mjs:812` (`checkLimits` ffa)
**Issue:** PvP is `hostAuthority` without `serverBots`, so the server accepts BOT_DOWN from the host and only checks `room.hostId === c.id`. For every such message it:
- credits `room.stats['p'+m.by].k++` for any player id `m.by`, including the host itself, and for any bot `name`, real or invented;
- pays `payXp(..., Math.min(2000, +m.xp), 'kill')`, which the client multiplies by `MP_BONUS` = 3000 career XP per message;
- runs `awardMedals` (spree, rampage, bot_hunter, double/triple kill);
- runs `checkLimits`.

There is no rate limit, no roster check, and no check that the bot exists or is alive. Before this phase those counts were cosmetic. Now they decide the match: `topPilot()` and the ffa score-limit check read `room.stats[key].k`. One modified client can therefore end every PvP match as the winner within a second and push arbitrary XP and medals to itself or to friends. This breaks the server-authority constraint in CLAUDE.md ("Server owns ... scoring").
**Fix:** Do not let host-reported bot kills decide or pay a match without bounds:
```js
// server.mjs, case MSG.BOT_DOWN (non-serverBots modes)
const lc = lifecycle(room);
// 1. a bot may die at most once per respawn window: remember room.botDeaths[name] = now; ignore repeats < LIMITS.respawnMs
// 2. pay a server-side constant, not the host's number:
if (credited) payXp(room, killer, lc ? Math.min(BOT_XP, +m.xp || 0) : 0, 'kill');
// 3. in 'ffa' matches decide the winner on server-checked PvP kills only (kills via downPlayer with a relayed HIT),
//    e.g. keep room.pvpKills[key] and use it in topPilot()/checkLimits instead of room.stats[key].k
// 4. per-host budget: at most N credited BOT_DOWNs per second per room
```

## Warnings

### WR-01: The "previous pilot stays as the backup" after an import lasts only until the next save, and nothing can restore it

**File:** `src/career/save.js:205-210`, `src/career/save.js:218-226`, `src/ui/careerStats.js:130-137`, `src/career/career.js:152-158`
**Issue:** `replaceRecord` copies the old primary into `BACKUP_KEY`. But the next `flushDelta` with real content copies the current primary into `BACKUP_KEY` again (`save.js:223`), and the current primary is by then the imported pilot. That next flush comes within 60 s of flying, at the next sortie, or at pagehide. The UI comment ("the old pilot stays as the backup") and the confirmation imply the import can be undone. In fact the old career is lost a minute later, and no UI path restores `BACKUP_KEY` even within that minute. Pasting someone else's code, or an old code, wipes the career permanently.
**Fix:** Keep the pre-import record under its own key, e.g. `vibepilot_career_preimport`, which `flushDelta` never rotates. Offer "Undo import / restore previous pilot" on the Pilot tab. Alternatively, put an auto-export code of the old pilot in the confirmation so the player can save it before replacing.

### WR-02: Match-end dedupe uses a per-room counter, so after a server restart or room rebuild the win bonus and W/L/D are dropped and stale results are shown

**File:** `src/mp/careerLink.js:25`, `src/mp/careerLink.js:49-50`, `src/mp/match.js:28`, `src/mp/match.js:154-156`, `server/server.mjs:270`, `server/server.mjs:727`
**Issue:** `room.matchNo` starts at 0 for every new room object. The page-level `committed` Set (careerLink) and `committed` object (match.js) remember ids for the whole page. `net.js` reconnects in-page, which happens after a Pi update or restart, or after the room closed because it stayed empty past `emptyRoomTtlMs`. After such a reconnect the room restarts at match 1:
- `commitMatchEnd` returns `null` for every id already seen, so the win/draw bonus and `recordMatch` are skipped;
- `showMatchEnd` then gets `committed.res` from the old match with the same id and shows the previous match's XP lines and rank.
**Fix:** Make the id unique per server and room instance. For example, the server sends `id: \`${room.epoch}:${room.matchNo}\``, where `room.epoch = Date.now()` is set at room creation (or a server boot nonce). The client dedupes on that string. Also clear `committed` in match.js whenever `res` is `null` for a live end.

### WR-03: The multiplayer nemesis bonus and lifetime kill/death stats are not limited to the live match (warmup and results farming)

**File:** `src/mp/careerLink.js:86-93` (`handleNemesisDown`), `src/mp/careerLink.js:100-103`, `src/mp/careerLink.js:118`, `server/server.mjs:442`
**Issue:** The server broadcasts BOT_DOWN and DOWN in every phase, while `scoreDeath` is the only thing gated by `scoring(room)`. The client then:
- pays `NEMESIS_BONUS_XP × MP_BONUS` (375 career XP) each time the nemesis bot is downed during the 15 s warmup and the 20 s results;
- counts warmup and results kills and deaths in the lifetime stats.

That contradicts "warmup: nothing scores" and the claim that in `mp-match` the server pays all match XP. The nemesis bot respawns after `LIMITS.respawnMs`, so in a live match it can also be farmed without limit: each downing is worth several normal bot kills. In PvP the payout also rests on the host's BOT_DOWN, the same trust gap as CR-02.
**Fix:** Have the server pay the nemesis bonus through `payXp(room, key, NEMESIS_BONUS_XP, 'nemesis')`, gated by `scoring(room)` and limited to once per match per pilot (it knows `c.nem`). Drop the client-side award in `mp-match`. As a minimum, gate the client side on the last `matchPhase` being `'live'` or `'sudden'`, and count it once per match id.

### WR-04: A PvP client can fill `room.stats` with invented bot keys and lock real pilots out of the match result

**File:** `server/server.mjs:477`, `server/server.mjs:865-870`
**Issue:** In modes without `serverBots`, `downPlayer` takes the victim's own `m.bot` hint as free text (`String(m.bot).slice(0, 24)`) and credits `b:<that text>` with a kill. `tally` stops adding new keys once `room.stats` holds 64 entries. A griefer who dies repeatedly with a new `m.bot` each time fills the table. After that, no pilot who joins later gets a stats row, so their kills are never recorded. `topPilot` and the ffa score limit read `room.stats`, so those pilots cannot win the PvP match even though `payXp` still pays them.
**Fix:** Accept `m.bot` only when it names a bot the host has reported (keep `room.hostBots`, a Set filled from the host's BOT messages). Otherwise use `null`. Keep human `p<id>` keys exempt from the 64-key cap, e.g. cap only `b:` keys.

### WR-05: The new lifecycle tests rely on fixed sleeps around a 500 ms match clock (likely flaky on the Pi or a loaded runner)

**File:** `tests/mp-server.mjs:280-315` (and similar `wait(40)` / `wait(60)` helpers at 361, 403, 444, 470)
**Issue:** The `kill()` helper sends HIT on one socket and DOWN on another 40 ms later. Ordering across two sockets is not guaranteed, so if the HIT relay hasn't been processed the DOWN gets no kill credit. `timeLimitEnds` needs that kill to land inside a 500 ms match clock. `lifecyclePausesEmpty` assumes a ±250 ms window. `npm run test:mp` is a commit gate (CLAUDE.md), so these will fail randomly under load. That repeats the "flaky TDM score-limit race" this phase meant to fix.
**Fix:** Replace the sleeps with `until(() => got(victim, MSG.HIT).length > n)` before sending DOWN. Use `timeLimitMs` ≥ 2000 in `timeLimitEnds`, or drive the clock directly: `tsrv.debugRoom(key).match.ms = …` plus one tick.

## Info

### IN-01: Nemesis order breaks for integer-like or `toString` callsigns

**File:** `src/career/save.js:80-81`, `src/career/career.js:106-109`, `src/career/save.js:268-270`
**Issue:** `nemesis()` takes `Object.entries(tally)[0]` and assumes sanitize's sort order. JS lists integer-like keys first no matter the order they were inserted, so a callsign such as `"7"` (allowed by `cleanCallsign`) would always be the nemesis. A tally key named `toString` or `valueOf`, which `cleanCallsign` allows, makes `decodeCode`'s reviver reject the player's own export as `'unsafe code'`. Pool and single-player names cannot hit this, but a hostile PvP host can choose ace names.
**Fix:** Store the tally as an array of `[name, {n, at}]` (or sort explicitly in `nemesis()`). Have `cleanCallsign` reject names that are all digits and the names `toString` / `valueOf`.

### IN-02: The PvP HIT weapon is looked up through the prototype

**File:** `server/server.mjs:556-561`
**Issue:** `cap = PVP_DAMAGE[m.w]` is truthy for `'constructor'`, `'toString'` and similar names, so such a `w` passes the check. It is now stored in `lastPvpHit.w`, broadcast in DOWN `w`, and fed to the medals. The effects are harmless today because `WEAPON_KEYS` filters on the client, but the check is wrong.
**Fix:** `const cap = Object.hasOwn(PVP_DAMAGE, m.w) ? PVP_DAMAGE[m.w] : 0;`

### IN-03: Another tab's pending deltas land on a freshly imported pilot

**File:** `src/career/career.js:204-208`
**Issue:** After tab A imports a pilot, tab B's `storage` listener swaps `lastLoaded`. B's pending XP and stats, earned on the old pilot, are then added to the imported one at B's next flush.
**Fix:** Store an `importId` in the record. When the stored `importId` changes, the `storage` listener drops `pending` (or asks the player).

### IN-04: A remote trail can draw its previous life's ribbon for one frame

**File:** `src/mp/remotePlanes.js:91-101`
**Issue:** On hide, the code resets `count` but not `setDrawRange`. On re-show, the ribbon becomes visible before the first feed (which waits for `TRAIL_STEP_MS`), so the old 70-point streak can flash at the wreck position.
**Fix:** In the hide branch, also call `tr.l.pts.geometry.setDrawRange(0, 0); tr.r.pts.geometry.setDrawRange(0, 0);`.

### IN-05: The single-player nemesis can share a name with a later ace in the same run

**File:** `src/entities/rival.js:203-205`
**Issue:** The first ace takes the nemesis callsign, for example `Licho`. Ace 3 still uses `CALLSIGNS[2]`, which is also `Licho`. Two aces with the same name confuse the tally and the radio.
**Fix:** When a nemesis replaced the first ace's name, skip that callsign in the rotation.

### IN-06: Lifetime kill stats miss unit kills in match modes

**File:** `src/career/career.js:191-193`, `src/mp/careerLink.js:100-103`
**Issue:** In `mp-match`, the `playerKill` hook is ignored and only DOWN / BOT_DOWN count kills. Ground and air units destroyed in TDM or PvP (paid as `objective` XP) never reach `stats.kills.unit` or the weapon counts, so "Favourite weapon" and K/D are skewed.
**Fix:** Count `kind === 'unit'` from `playerKill` in every mode, and leave pilots and bots to the server messages.

### IN-07: `career.js` has module-level side effects that the project conventions forbid

**File:** `src/career/career.js:31-41`, `src/career/career.js:176-208`
**Issue:** At import it reads storage, may write `CAREER_KEY` and `CORRUPT_KEY`, shows a notification, and registers window and document listeners. CLAUDE.md says "No module-level side effects beyond imports and constant definitions". This also makes `career.js` impossible to import in Node tests.
**Fix:** Move the work into `initCareer()`, called from `main.js` and the `?mp` entry.

### IN-08: The rank and cosmetics in `HELLO.pilot` are self-asserted

**File:** `server/server.mjs:301`, `src/career/catalog.js:113-117`
**Issue:** `cleanPilot` limits the values to catalog ids, but any client can claim rank 20 and the "Living Legend" title. Without accounts this is unavoidable, and an import code with an FNV checksum is not a signature. It should be written down so nobody later relies on rank for anything but cosmetics.
**Fix:** Add a note to MULTIPLAYER.md and PROJECT.md that rank is display-only and not trusted.

### IN-09: The insignia cache and `esc` helper are duplicated

**File:** `src/mp/match.js:37-50`, `src/mp/scoreboard.js:21-31`
**Issue:** Each file keeps its own rank → data-URL map and its own `esc` helper.
**Fix:** Have `match.js` import `insigniaSrc` from `scoreboard.js` (or move both helpers to `ui/insignia.js`).

---

_Reviewed: 2026-10-04T18:32:30Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
