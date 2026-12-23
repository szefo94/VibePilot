/**
 * Multiplayer entry point (multiplayer branch). Imported once by main.js; does nothing without ?mp.
 *
 * With ?mp and a room the player joins as soon as the page's world is built (the worldReady hook: no network message
 * is handled before every unit exists); opened from the server without a room, the room picker comes
 * first (rooms.js: the default room of every mode plus any open ones, with players and bots; "Rooms" in the menus
 * opens it again). The player flies under their remembered callsign — or a random one (callsigns.js); "Callsign"
 * in the start and pause menus changes it (lobby.js). The session belongs
 * to the server: respawn instead of game over, the server's WELCOME / SPAWN / CORRECT place the player, and other
 * players are drawn from its snapshots. Everything plugs in through game/hooks.js.
 *
 * Enemies (every mode but shared skies): the seeded enemy bases are shared — coop.js syncs damage and moving units. In
 * PvP aces fly on the host's game and hunt every player; the others see them as bots (bots.js). Interceptor waves and the
 * roaming fighters stay off (they spawn at random, so they can't be shared yet). The Freaky quest plot and the base-conquest
 * mission stay single-player (D-18): no multiplayer page ever starts a quest or shows the mission panel.
 * Notifications: every gameplay notification is also shown to the others with the player's name (EVENT).
 *
 * Team deathmatch (default mode, tdm): Red against Blue, five a side; the server's bots fill the empty places (bots.js),
 * each listed with a BOT badge and its tier stars.
 * No damage between teammates; the server keeps the score (kills of the other team), shown in the roster.
 * Every pilot, player or bot, has kills and deaths (K/D, kept by the server) in the roster; each team is sorted by kills.
 *
 * Capture the flag (ctf): TDM's teams and bots, but the score is captures — ctf.js draws the two team flags where the
 * server has them. Every module reads the room's mode through modeState.js curMode(), which is the page's own mode in a plain
 * room and the step in force in a rotation room.
 *
 * Rotation (rotation): one page follows the room through TDM, capture the flag and co-op without a reload. The page starts
 * every module once from the superset row (MODES.rotation) and re-wires on MODE (net.js stores the step, the teams, the arena
 * and the rules, modeState.js fans it out): the colours, the step's rules (applyStepRules, also on WELCOME), 'Next up: …', and
 * each module's own reset (ctf.js, waveHud.js, careerLink.js).
 *
 * Co-op (coop): the wave run — every player on one team, the Wing, with the server's allied bots, against waves of the
 * server's enemy bots (waveHud.js: the wave banner, the breather's countdown, the announcements, the run's results).
 *
 * The world follows the server's arena (D-15): while the step in force is capture the flag in an authored arena (the bedroom:
 * WELCOME.arena / MODE.arena say so) the page flies in that room — syncWorld parks the islands and enters it
 * (world/bedroom/index.js) — and leaves it when the next step is anything else, with no reload: the pilot keeps its slot,
 * its team and its cycle row. The room is this page's own copy of the arena, never the server's data: the descriptor must
 * name an authored row this build has, with this build's hash (roomFor), or the page stays on the islands and says it is
 * out of date. The baseline is taken here, when the module is evaluated, and the islands' snapshot in the last worldReady
 * hook — before the socket's first message.
 *
 * PvP: every weapon hits other players. The shooter reports each hit (HIT, damage from PVP_DAMAGE);
 * the victim applies it with damagePlayer() — its flares still stop gun and missile hits, spawn protection still
 * applies — and at 0 HP reports DOWN with the attacker, which credits the kill. The server respawns the victim
 * at a random point near its start.
 * Rams (tdm, BOT-10): flying into an enemy player's plane sends HIT { target, ram: true }; the server checks it and
 * downs both, each credited with the other's kill (DOWN col, shown with COLLISION_MARK). A DOWN naming this player
 * while it is still flying (it was rammed) puts it down here too: the server's word is final.
 */
import { fromEnglish, tr } from '../core/i18n.js';
import { setRules } from '../game/rules.js';
import { setQuestAuthority } from '../game/quests.js';
import { onHook } from '../game/hooks.js';
import { playerDown, respawnPlayer } from '../game/respawn.js';
import { state } from '../state.js';
import { aimingLaser, plane } from '../player/plane.js';
import { FLAGS, MODES, MSG, PVP_DAMAGE, PVP_KILL_XP, TEAMS } from '../net/protocol.js';
import { needsRoomPick, net, netSend, onNet, serverNow, startNet, updateNet } from '../net/net.js';
import { clearRemotePlanes, colorKey, cssColor, enablePvpTargets, peerPosition, remoteRadarBlips, updateRemotePlanes } from './remotePlanes.js';
import { clearRemoteFx, onRemoteFire, updateRemoteFx } from './remoteFx.js';
import { damagePlayer } from '../combat/collision.js';
import { awardKill } from '../game/progression.js';
import { showNotification } from '../ui/notifications.js';
import { askName } from './lobby.js';
import { defaultCallsign, saveCallsign } from './callsigns.js';
import { startCoop, updateCoop } from './coop.js';
import { startWorldManifest } from './worldManifest.js';
import { COLLISION_MARK, botKiller, botRef, botRoster, botTag, feedLine, startBots, updateBots } from './bots.js';
import { startFlag } from './flag.js';
import { startCtf, updateCtf } from './ctf.js';
import { startWaveHud } from './waveHud.js';
import { curMode, onModeChange, teamName } from './modeState.js';
import { ARENAS, arenaFor, arenaHash, keepOutSites } from '../net/arena.js';
import { captureBaseline, enterRoom, leaveRoom, roomActive, snapshotWorld } from '../world/bedroom/index.js';
import { roomHold } from '../world/solidWorld.js';
import { openRoomPicker } from './rooms.js';
import { startPlot, updatePlot } from './plot.js';
import { offBackGuard, setMainMenuAction } from '../game/session.js';
import { matchStatusText, startMatches } from './match.js';
import { startCareerLink } from './careerLink.js';
import { insigniaSrc, startScoreboard } from './scoreboard.js';
import { careerPilot } from '../career/career.js';
import { hideMapPicker } from '../ui/mapPicker.js';
import { lockStartFlow } from '../ui/startFlow.js';

if (net.enabled) {
    captureBaseline(); // what the scene holds before the world is populated (main.js builds it after this module): the rest is the islands'
    const enemies = MODES[net.mode].enemies;
    setRules({ enemies, roamingFighters: false, interceptors: false, ace: false, bosses: false, mission: false, respawn: true, // bosses: on for the host (plot.js); mission: the base-conquest panel is single-player's
        levelCap: curMode().levelCap ?? null, // tdm: the in-match level boost stops at level 3 (D-09)
        // The world an arena mode plays in (R1, OQ 8) — from the compiled MODES / arena tables only, never from the link, a
        // setting or a message: no base is generated near a flag site (part of the map, so of the room's map hash: every
        // client of a CTF room builds the same one), and the armed bases hold their fire while the objective is CTF
        // — for a rotation room from the rotation row's own arena, once for the session: its TDM and co-op steps fly on that map too.
        // Until WELCOME these are the row's; applyStepRules() sets the step's from the first frame after it, and again at every MODE
        keepOut: keepOutSites(arenaFor(curMode())), hostileFire: curMode().objective !== 'ctf' });
    // D-18: the Freaky quest plot stays single-player. A quest begins only on a page that is the quest authority (game/quests.js:
    // with Freaky mode on and RULES.bosses, which the host's page has for its bosses), so no multiplayer page ever is one —
    // in any mode, whatever the pilot's own Freaky mode setting
    setQuestAuthority(false);

    // --- The world follows the server's arena (D-15). Registered here, ahead of every other 'online' and mode-change listener
    // of this block (startWorldManifest, startCtf, the handler that places the plane): the room's solids are in force when
    // place(m.spawn) → respawnPlayer → safeHeading reads them, and when ctf.js decides what it may build ---
    /** The fan's clock (D-07): the server's, estimated from its snapshots — and this device's until the first one has come (the offset starts at Infinity). */
    const now = () => { const t = serverNow(); return Number.isFinite(t) ? t : Date.now(); };
    /**
     * This page's own row for an arena descriptor, or null. The id is a wire value: it must be an own key of the table
     * (never '__proto__' or 'constructor'), the row an authored one, and its hash the descriptor's — the page and the server
     * were built from the same room data.
     */
    const roomFor = a => (typeof a?.id === 'string' && Object.hasOwn(ARENAS, a.id) && ARENAS[a.id].authored === true && arenaHash(ARENAS[a.id]) === a.hash ? ARENAS[a.id] : null);
    let outdated = false; // the server named a room this page cannot draw: the chip's head line says so from then on (renderChip)
    /** Said once a page, the way worldManifest.js says WORLD_BAD; the chip keeps saying it (a notification is gone after 8.5 s). Fixed strings only. */
    function outOfDate() {
        if (outdated) return;
        outdated = true;
        showNotification('⚠ Your game is out of date — reload the page', true, { local: true });
    }
    /**
     * Enter or leave the room for the step in force (WELCOME and MODE: net.js has stored the step and its arena). A room the
     * page refuses is never entered, and a page that stands in the room when a refused descriptor comes (the server came
     * back on another build) leaves it.
     */
    function syncWorld() {
        const a = net.arena, want = curMode().objective === 'ctf' && a?.authored === true, row = want ? roomFor(a) : null;
        if (want && !row) outOfDate();
        if (row && !roomActive()) enterRoom(row, { now });
        else if (!row && roomActive()) leaveRoom();
    }
    onNet('online', syncWorld);
    onModeChange(syncWorld);

    // Before startCoop(): worldReady listeners run in the order they were added (game/hooks.js), and coop.js's can remove
    // units from the lists the manifest numbers. The manifest is of the world as built
    startWorldManifest(); // every mode: the room's terrain for the server (BOT-09), and a warning if our map differs
    if (enemies) startCoop();
    startBots(net.mode); // tdm: the server's team bots, drawn here; pvp/coop: Ace Hunt on the host (RULES.ace)
    if (MODES[net.mode].teams) startFlag(); // tdm: the flag in the middle (the bots' first waypoint); ctf keeps it as a landmark
    // Started for the rotation row by name: it has no objective of its own, but its steps have (ctf.js and waveHud.js check curMode() themselves)
    if (curMode().objective === 'ctf' || MODES[net.mode].rotation) startCtf(); // capture the flag: the two team flags, where the server has them
    if (curMode().objective === 'waves' || MODES[net.mode].rotation) startWaveHud(); // co-op: the wave run — its banner, announcements and results
    if (MODES[net.mode].match) startMatches(); // tdm, ctf, pvp, co-op: the server's match lifecycle (warmup, live, results, next)
    startCareerLink(); // the career: match XP from the server (match modes) or the in-game XP × the MP bonus (skies)
    if (enemies) startPlot(); // the host-run boss and its minions for the whole room (the quest plot stays single-player)
    hideMapPicker(); // the room decides the map
    lockStartFlow(tr`${MODES[net.mode].label} · room ${net.room}`); // … and the mode: the start menu is its last step only (the Plot is never a room mode)
    startScoreboard(); // Tab (⊞ on a phone): everyone's kills and deaths
    setMainMenuAction(() => openRoomPicker({ canClose: net.status !== 'picking' }), 'Rooms'); // "Main menu" (pause, debrief): the room picker
    if (!new URLSearchParams(location.search).get('name')) net.name = defaultCallsign();

    const css = document.createElement('link');
    css.rel = 'stylesheet'; css.href = new URL('./mp.css', import.meta.url).href;
    document.head.appendChild(css);
    const chip = document.createElement('div');
    chip.id = 'net-status'; chip.setAttribute('aria-live', 'polite');
    chip.addEventListener('click', () => chip.classList.toggle('folded')); // phones: fold / unfold the roster
    document.body.appendChild(chip);

    const _p = new THREE.Vector3(), _q = new THREE.Quaternion();
    const place = ({ p, q }) => respawnPlayer(_p.fromArray(p), _q.fromArray(q));
    let myKey = 0, mySlot = 0; // colour key: slot, or team in a teams mode; the slot (WELCOME's, which never changes)
    /**
     * The current step's rules on the page (R1 / OQ 8): the level cap, and the armed bases that hold their fire only while the
     * objective is capture the flag. Runs when WELCOME arrives — net.js has stored the step before 'online' is emitted, so a
     * page that joins a rotation room in its capture-the-flag step has silenced bases from its first frame — and at every MODE.
     * The keep-out map is not touched: the world was generated once, from the rotation row's arena.
     */
    function applyStepRules() { setRules({ levelCap: curMode().levelCap ?? null, hostileFire: curMode().objective !== 'ctf' }); }
    onNet('online', m => { mySlot = m.slot; myKey = colorKey(m); applyStepRules(); place(m.spawn); });
    onNet(MSG.SPAWN, place);
    onNet(MSG.CORRECT, ({ p, q }) => { plane.position.fromArray(p); plane.quaternion.fromArray(q); }); // server rejected our reports
    onNet('offline', () => { clearRemotePlanes(); clearRemoteFx(); });

    // --- Shots, both ways: ours go out (gun as STATE.f, the rest as FIRE), theirs are drawn by remoteFx.js ---
    let lastGunAt = -1e9;
    const vec = v => v.toArray().map(x => +x.toFixed(2));
    onHook('playerFired', (weapon, d) => {
        if (weapon === 'gun') { lastGunAt = performance.now(); return; }
        if (weapon === 'missile') {
            const tg = typeof d.target?.id === 'string' && d.target.id.startsWith('peer-') ? Number(d.target.id.slice(5)) : undefined;
            // Locked on a server bot (tdm): tb tells the server, so the bot sees the missiles coming and can flare / break
            const tb = curMode().serverBots && typeof d.target?.id === 'string' && d.target.id.startsWith('bot-') ? d.target.id.slice(4) : undefined;
            netSend(MSG.FIRE, { w: weapon, p: vec(d.origins[0]), p2: vec(d.origins[1]), d: vec(d.d), tg, tb });
        } else if (weapon === 'flare') netSend(MSG.FIRE, { w: weapon, p: vec(d.p) });
        else if (weapon === 'bomb') netSend(MSG.FIRE, { w: weapon, p: vec(d.p), v: vec(d.v) });
        else if (weapon === 'napalm') netSend(MSG.FIRE, { w: weapon, p: vec(d.p), v: vec(d.d.clone().setY(0).normalize().multiplyScalar(d.speed)) });
    });
    onNet(MSG.FIRE, onRemoteFire);
    // --- PvP ---
    const pvp = MODES[net.mode].pvp;
    let lastHit = null; // { by, at } — who to credit if we go down soon after
    const nameOf = id => id === net.id ? net.name : net.peers.get(id)?.name ?? tr('someone');
    if (pvp) {
        enablePvpTargets((peerId, amount, weapon) => { if (PVP_DAMAGE[weapon]) netSend(MSG.HIT, { target: peerId, dmg: PVP_DAMAGE[weapon], w: weapon }); },
            peerId => (curMode().teams ? netSend(MSG.HIT, { target: peerId, ram: true }) : null)); // a ram claim, checked by the server (BOT-10); read at the moment: a rotation's co-op step has teams too
        onNet(MSG.HIT, m => {
            if (state._playerDown) return;
            if (state.flareTimer > 0 && (m.w === 'bullet' || m.w === 'missile')) return; // flares: like enemy fire
            lastHit = { by: m.from, at: performance.now() };
            damagePlayer(m.dmg, peerPosition(m.from) ?? plane.position); // at 0 HP → game over → respawn rules → playerDown
        });
    }
    onHook('playerDown', () => {
        const by = lastHit && performance.now() - lastHit.at < 10000 ? lastHit.by : null;
        lastHit = null;
        netSend(MSG.DOWN, { by, ...(by === null ? botKiller() ?? {} : {}) }); // a bot's kill scores for its team
    });
    onNet(MSG.DOWN, ({ id, by, bot, col }) => {
        if (id === net.id && !state._playerDown) playerDown(); // the server downed this plane (a ram): not triggerGameOver, so ?invulnerable can't stay up
        if (col) { // a collision (BOT-10): both went down, each credited with the other (by / bot: the other plane, when an enemy)
            const partner = by !== null && by !== undefined ? nameOf(by) : bot ? botRef(bot) : tr('another plane'); // a bot: badged (never a player's name)
            if (by === net.id) { awardKill(PVP_KILL_XP); showNotification(tr`${COLLISION_MARK} ${nameOf(id)} went down in a collision with you  +${PVP_KILL_XP}`, true, { local: true }); }
            else if (id === net.id) feedLine([tr`${COLLISION_MARK} Collided with `, partner, tr(' — respawning')], false);
            else feedLine([`${COLLISION_MARK} `, nameOf(id), tr(' collided with '), partner], false);
            return;
        }
        if (by === null && bot) { // a bot got them
            if (id === net.id) feedLine([tr('Shot down by '), botRef(bot), tr(' — respawning')], false);
            else feedLine([botRef(bot), tr(' shot down '), nameOf(id)], false);
            return;
        }
        const feed = (text, hl = false) => showNotification(text, hl, { local: true }); // everyone sees DOWN already
        if (by === net.id) { awardKill(PVP_KILL_XP); feed(tr`★ You shot down ${nameOf(id)}  +${PVP_KILL_XP}`, true); }
        else if (id === net.id) feed(by !== null ? tr`Shot down by ${nameOf(by)} — respawning` : 'You went down — respawning');
        else feed(by === null ? tr`${nameOf(id)} went down` : tr`${nameOf(by)} shot down ${nameOf(id)}`);
    });

    // --- A rotation room switches its mode (MODE; net.js stored the step, the teams, the arena and the rules, and modeState.js
    // has already told ctf.js, waveHud.js and careerLink.js): the colours follow the new teams — this pilot's keeps its slot, the
    // others' planes are rebuilt from their samples with the new key — the step's rules apply, and the pilot is told what is next.
    // The bots are not touched here: the server's BOT_DOWN gone and the new BOT_ROSTER came just before MODE, and clearing them
    // now would lose that roster. SPAWN, MATCH warmup and the step's own state (FLAG, WAVE) follow ---
    onNet(MSG.MODE, () => {
        myKey = colorKey({ team: net.team, slot: mySlot });
        lastHit = null;
        clearRemotePlanes(); clearRemoteFx();
        applyStepRules();
        showNotification(tr`Next up: ${curMode().label}`, true, { local: true });
        renderChip(); // the chip names the new mode and step at once, not at its next quarter-second
    });

    // --- Notifications: ours go to everyone, theirs are shown with their name ---
    onHook('notification', (text, hl) => netSend(MSG.EVENT, { text, hl: !!hl }));
    onNet(MSG.EVENT, m => showNotification(`${nameOf(m.from)}: ${fromEnglish(m.text)}`, m.hl, { local: true }));
    onHook('radarBlips', remoteRadarBlips);

    // No report while the room is held (between entering or leaving it and the next placement): the plane still stands at the
    // old world's coordinates, and the server would take that pose for a jump, or for a death past the new arena's bounds
    const report = () => state._playerDown || roomHold() ? null : {
        p: plane.position.toArray().map(v => +v.toFixed(2)),
        q: plane.quaternion.toArray().map(v => +v.toFixed(4)),
        s: +state.speed.toFixed(3), hp: Math.max(0, state.planeHP), mh: state.maxHP,
        f: (performance.now() - lastGunAt < 150 ? FLAGS.gun : 0) | (aimingLaser.visible ? FLAGS.laser : 0), // others draw tracers and the laser
    };
    let chipTimer = 0;
    onHook('frame', rawDelta => {
        updateNet(rawDelta, report);
        updateRemotePlanes();
        updateRemoteFx(Math.min(rawDelta * 60, 6));
        updateCoop(rawDelta);
        updateBots(rawDelta);
        updateCtf(rawDelta); // after the planes above have moved: the carried flag sits on its carrier this very frame
        updatePlot(rawDelta);
        if ((chipTimer -= rawDelta) <= 0) { chipTimer = 0.25; renderChip(); }
    });

    /** Status line plus the roster: you first, then everyone else in their colour. */
    function renderChip() {
        chip.dataset.status = net.status;
        const head = document.createElement('div');
        const mode = `${tr(curMode().label)}${net.steps ? tr` · step ${net.step}/${net.steps}` : ''}`;
        // The head line is what a folded phone chip still shows, and it is repainted every quarter second: a refused room's notice stays here
        head.textContent = (net.status === 'picking' ? tr('○ Multiplayer · choose a room')
            : net.status === 'online' ? tr`● ${mode} · room ${net.room} · ${net.rtt} ms`
            : net.status === 'error' ? tr`✕ Multiplayer: ${net.error}` : tr`○ ${mode} · connecting${net.error ? ` — ${net.error}` : '…'}`)
            + (outdated ? tr(' · ⚠ out of date — reload the page') : '');
        const rows = [head];
        if (net.status === 'online') {
            const row = (name, key, note, rank = 0) => { // rank: a player's insignia before the name (D-04); bots have none
                const el = document.createElement('div'); el.className = 'net-pilot';
                const dot = document.createElement('span'); dot.className = 'net-dot'; dot.style.background = cssColor(key);
                el.append(dot);
                const src = insigniaSrc(rank);
                if (src) { const img = document.createElement('img'); img.className = 'mp-ins'; img.src = src; img.alt = tr`Rank ${rank}`; el.append(img); }
                el.append(`${name}${note}`);
                return el;
            };
            // Kills / deaths from the server (net.stats): 'p<id>' players, 'b:<name>' bots
            const kd = key => { const s = net.stats?.[key]; return { k: s?.k ?? 0, d: s?.d ?? 0 }; };
            const kdText = ({ k, d }) => ` · ${k}K/${d}D`;
            const pilots = [];
            const add = (team, key, name, colour, note, rank = 0) => { const s = kd(key); pilots.push({ team, k: s.k, d: s.d, el: row(name, colour, `${note}${kdText(s)}`, rank) }); };
            add(net.team, `p${net.id}`, net.name, myKey, state._playerDown ? tr(' (you · down)') : tr` (you) · ${Math.max(0, state.planeHP)} HP`, careerPilot().rank);
            for (const peer of net.peers.values()) {
                const last = peer.samples[peer.samples.length - 1];
                add(peer.team, `p${peer.id}`, peer.name, colorKey(peer), last && !last.alive ? tr(' (down)') : last ? ` · ${last.hp} HP` : '', peer.pilot?.rank ?? 0);
            }
            const listed = new Set();
            for (const b of botRoster()) { // the server's team bots (tdm, tagged BOT and their tier's stars by botTag) or the host's aces
                const key = b.team === null ? 'ace' : `t${b.team}`, target = b.target != null && b.team === null ? ` → ${nameOf(b.target)}` : '';
                listed.add(b.name);
                add(b.team, `b:${b.name}`, b.team === null ? `☠ ${b.name}` : `${b.name} ${botTag(b.name)}`, key, b.down ? tr(' (down)') : tr` · LV ${b.lvl} · ${b.hp} HP${target}`);
            }
            if (curMode().teams) { // team bots between lives: the server still has their record
                for (const [key, s] of Object.entries(net.stats ?? {})) {
                    if (key.startsWith('b:') && !listed.has(key.slice(2)) && (s.team === 0 || s.team === 1)) add(s.team, key, `${key.slice(2)} ${botTag(key.slice(2))}`, `t${s.team}`, tr(' (down)'));
                }
            }
            pilots.sort((a, b) => b.k - a.k || a.d - b.d); // best first
            if (curMode().teams) { // scoreboard, then each team
                const board = document.createElement('div'); board.className = 'net-score';
                const scored = curMode().match !== 'waves'; // a co-op wave run has no team score: the two sides by name, then the wave
                board.innerHTML = TEAMS.map((t, i) => `<span style="color:${t.css}">${teamName(i).toUpperCase()}${scored ? ` ${net.score?.[i] ?? 0}` : ''}</span>`).join(scored ? ' : ' : ' vs ') + (matchStatusText(true) ? `<span class="net-limit"> · ${matchStatusText(true)}</span>` : '');
                rows.push(board);
                for (const team of [0, 1]) {
                    const h = document.createElement('div'); h.className = 'net-team'; h.style.color = TEAMS[team].css;
                    h.textContent = tr`${teamName(team)} team${team === net.team ? ' (yours)' : ''}`;
                    rows.push(h, ...pilots.filter(p => p.team === team).map(p => p.el));
                }
            } else rows.push(...pilots.map(p => p.el));
        }
        chip.replaceChildren(...rows);
        if (document.body.classList.contains('touch')) { // phones: start folded, and sit under the Ace Hunt panel when it shows
            if (!chip.dataset.folded) { chip.dataset.folded = '1'; chip.classList.add('folded'); }
            const ace = document.getElementById('rival-panel'), r = ace && getComputedStyle(ace).display !== 'none' ? ace.getBoundingClientRect() : null;
            chip.style.top = `${r && r.height ? Math.round(r.bottom + 6) : 58}px`;
        }
    }
    renderChip();

    /** Rejoin the room (a reload, with autostart when already flying): how a new callsign or look reaches the others. */
    const rejoin = (name = net.name) => {
        const u = new URL(location.href); u.searchParams.set('name', name);
        if (!state.awaitingStart) u.searchParams.set('autostart', '');
        offBackGuard(() => location.replace(u.href)); // replace the page's own entry: a rename or a new paint leaves no old sortie to swipe back into
    };
    // A new look saved in the Hangar (paint, decal, title, trail) reaches the room by rejoining it (HELLO.pilot, RESEARCH A9);
    // not online yet: the next HELLO carries it anyway
    onHook('cosmeticsChanged', () => { if (net.status === 'online') rejoin(); });

    // "Callsign" button in the start and pause menus: pick a new one, then rejoin under it
    for (const box of ['#start-menu', '#paused'].map(sel => document.querySelector(sel === '#start-menu' ? '#start-menu .start-go' : `${sel} .menu-buttons`)).filter(Boolean)) {
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'mp-callsign'; b.textContent = tr`Callsign: ${net.name}`;
        b.addEventListener('click', async () => {
            const name = await askName({ room: net.room, mode: net.mode, current: net.name });
            if (!name || name === net.name) return;
            saveCallsign(name);
            rejoin(name);
        });
        box.appendChild(b);
        // "Rooms": the room picker — the pause menu's Main menu button already is one (setMainMenuAction); the start menu gets its own
        if (box.closest('#start-menu')) {
            const rooms = document.createElement('button');
            rooms.type = 'button'; rooms.dataset.action = 'menu'; rooms.textContent = 'Rooms';
            box.appendChild(rooms);
        }
    }
    // Opened without a room: pick one first (src/mp/rooms.js). Otherwise join — once the world exists. A socket opened
    // here, while the module is evaluated, could deliver WELCOME, the bot roster and SNAPs before main.js builds the
    // world two frames later (late frames: a phone, a busy machine): bot and effect models then drew Math.random ahead
    // of createAllUnits and queued co-op damage removed units, so this page built another map than the room's
    // (WORLD_BAD). Opened inside the worldReady hook, its first message comes in a later task: after every worldReady
    // listener, whatever their order. The chip shows "connecting…" (net.status's first value) until then
    if (needsRoomPick()) { net.status = 'picking'; renderChip(); openRoomPicker(); }
    else if (!net.url) startNet(); // no server for this page (net.js): nothing to wait for, say so at once
    else onHook('worldReady', startNet);
    // The LAST worldReady hook of this block (hooks run in the order they were added): everything the world built is in the
    // scene, the TDM centre flag of flag.js included, and nothing the room's messages will add is — the socket startNet opens
    // just above delivers its first message in a later task. What is in this snapshot is what a room parks
    onHook('worldReady', snapshotWorld);
}
