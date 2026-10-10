/**
 * Bots in multiplayer (modes with enemies).
 *
 *   tdm       team bots flown by the server (server/sim/roomSim.mjs): it keeps each team at TEAM_SIZE pilots — players
 *             first, its bots fill the rest — and every browser only draws them. The roster (names, teams, tiers,
 *             levels) comes in WELCOME.bots and BOT_ROSTER, their poses in every SNAP (bots), stamped with the SNAP's
 *             server time and drawn like other players at serverNow() − 100 ms. Enemy bots are proxy air units, so every
 *             weapon, the lock-on and missile homing treat them like targets; a hit goes to the server as BOT_HIT with
 *             the bot's position at that moment (p), and the server checks it, downs the bot and scores the kill
 *             (BOT_DOWN pays the shooter its XP). Flying into a bot downs it too (BOT_HIT ram).
 *             Their guns are the server's: every SNAP lists the bullets fired since the last one (sh: origin, velocity,
 *             server time), and each is drawn as a tracer once serverNow() − 100 ms reaches its time — the same clock the
 *             bots are drawn on, so the tracers on screen are the bullets the server checks. Only BOT_FIRE does damage.
 *             Their missiles home on the server (SNAP.m, drawn on the same clock with a smoke trail; "missile inbound" when
 *             one is after this player); the server decides whether flares decoyed it, so BOT_FIRE missile damage is applied
 *             as it comes. With no enemy pilot close they farm the enemy bases: the server applies their hits and relays
 *             them as UNIT_HIT from 'b:<name>' with the unit's hp (coop.js), and their bomb and napalm drops come in
 *             SNAP.fx, drawn falling and bursting as the host's BOT.fx drops are.
 *   pvp/coop  Ace Hunt as in single player (RULES.ace on the host), but its aces hunt every player:
 *     host    shares every ace ten times a second (BOT) with their missiles and bomb / napalm drops; hits on remote
 *             players ride along (BOT.hits, the server hands each to its target as BOT_FIRE). Hits other players land on
 *             an ace arrive as BOT_HIT and are applied here without reward; when an ace goes down BOT_DOWN names who shot it.
 *     guests  draw each ace (airframe, name tag with HP, tracers, missiles, minimap blip) as a proxy air unit; hits go to
 *             the host. BOT_FIRE damages this player (flares stop missiles); BOT_DOWN pays the shooter its XP.
 *             If the host leaves, the next host starts its own aces (the old ones vanish with it).
 */
import { scene, camera } from '../core/scene.js';
import { createExplosion } from '../effects/effects.js';
import { airUnits } from '../entities/registry.js';
import { createRivalVisual, localRivalTarget, rewardAce, rivalList, rivalMissilesInFlight, setRivalTargets } from '../entities/rival.js';
import { destroyAirUnit } from '../entities/airUnits.js';
import { beginHits } from '../combat/hits.js';
import { damagePlayer } from '../combat/collision.js';
import { awardKill } from '../game/progression.js';
import { onHook } from '../game/hooks.js';
import { setRules } from '../game/rules.js';
import { FLARE_DURATION, enemyBulletLife, waterLevel } from '../config.js';
import { _up3 } from '../core/scratch.js';
import { missile as missileModel, tracer } from '../effects/projectileModels.js';
import { _missileTrailGeo, _missileTrailMat } from '../combat/resources.js';
import { state } from '../state.js';
import { plane } from '../player/plane.js';
import { showNotification } from '../ui/notifications.js';
import { BOT_FLAGS, BOT_STARS, MODES, MSG, PVP_KILL_XP, TEAMS } from '../net/protocol.js';
import { isHost, net, netSend, onNet, serverNow } from '../net/net.js';
import { buildLabel, drawLabel, remoteViews, sampleAt } from './remotePlanes.js';
import { onRemoteFire } from './remoteFx.js';
import { MISSILE_CLOSE, THREAT, reportThreat } from '../ui/threatTone.js';
import { nemesis } from '../career/career.js';

/** The kill feed's mark for a collision death (BOT-10): both planes went down, each credited with the other. */
export const COLLISION_MARK = '💥';

const SEND_MS = 100, INTERP_DELAY = 150, SERVER_DELAY = 100, STALE_MS = 3000, LABEL_RANGE = 600, FIRING_MS = 250;
const MAX_BOTS = 12;
/** The server's own bots drawn at most: a co-op room has a wing of allies and up to COOP.maxEnemies (12) of a wave in the air, plus records between lives. */
const MAX_SERVER_BOTS = 32;
const r2 = v => +v.toFixed(2), r4 = v => +v.toFixed(4);
const feed = (text, hl = false) => showNotification(text, hl, { local: true });
const flaresOn = at => performance.now() - (at ?? -1e9) < FLARE_DURATION / 60 * 1000;

let enemies = false, serverBots = false, hosting = false, sendTimer = 0, nextBotId = 1, idleShare = 0;

// --- Host (pvp/coop Ace Hunt) -----------------------------------------------------------------------------------
const flareAt = new Map();   // peer id → when their flares went out (performance.now())
const hitsOwed = new Map();  // `${peer}|${weapon}|${bot}` → damage to send with the next BOT
const drops = [];            // bombs / napalm released since the last BOT: [weapon, x, y, z, vx, vy, vz]
const hostViews = new Map(); // ace → { group, firing, speed, shown } for tracers at remote pilots (local ones are real bullets)

const displayName = r => `ACE ${r.callsign}`;
const nameOf = id => (id === net.id ? net.name : net.peers.get(id)?.name ?? 'someone');
const aceNamed = name => rivalList().find(r => r.hp > 0 && !r.gone && displayName(r) === name) ?? null;

/** Who an ace may hunt: every player. */
function targetsFor() {
    const list = [localRivalTarget];
    for (const v of remoteViews()) {
        if (!v.shown) continue;
        list.push({ id: v.id, local: false, position: v.group.position, quaternion: v.group.quaternion, speed: v.speed ?? 0, alive: true, flares: flaresOn(flareAt.get(v.id)) });
    }
    return list;
}
/** Every other player's plane: aces keep clear of them (rival.js avoidTraffic). */
const traffic = () => [...remoteViews()].filter(v => v.shown).map(v => v.group.position);
/** An ace hit a remote player: sent with the next BOT. */
function onAceHit(targetId, damage, weapon, ace) {
    const key = `${targetId}|${weapon}|${ace ? displayName(ace) : 'ACE'}`;
    hitsOwed.set(key, (hitsOwed.get(key) ?? 0) + damage);
}
function setHosting(on) {
    hosting = on;
    setRules({ ace: on }); // Ace Hunt
    setRivalTargets(on ? targetsFor : null, on ? onAceHit : null, on ? traffic : null);
    clearGuestBots();
    if (on && net.peers.size) feed('☠ You host the aces now — they hunt every pilot in the room');
}
const botId = r => (r.netBot ??= `b${nextBotId++}`);

function shareBots() {
    const now = performance.now(), list = [];
    for (const r of rivalList()) {
        if (!(r.hp > 0) || r.gone) continue;
        list.push({ id: botId(r), name: displayName(r), lvl: r.level ?? Math.max(1, Math.round(r.xpValue / 400)), team: null, s: r4(r.fl.speed),
            p: r.group.position.toArray().map(r2), q: r.group.quaternion.toArray().map(r4), hp: Math.round(r.hp), mh: r.maxHp,
            f: now - (r.firingAt ?? -1e9) < FIRING_MS ? 1 : 0, tg: r.ai.targetId === 'local' ? net.id : r.ai.targetId });
    }
    const m = rivalMissilesInFlight().filter(x => !x.userData.decoyed).slice(0, MAX_BOTS)
        .map(x => [(x.userData.netId ??= nextBotId++), ...x.position.toArray().map(r2), x.userData.targetId === 'local' ? net.id : x.userData.targetId]);
    const hits = [...hitsOwed].slice(0, 20).map(([key, dmg]) => {
        const [target, w, bot] = key.split('|');
        return { target: Number(target), dmg: Math.round(dmg), w, bot, team: null };
    });
    hitsOwed.clear();
    netSend(MSG.BOT, { bots: list, m, hits, fx: drops.splice(0, 8) });
}
function updateHostViews() {
    const now = performance.now(), live = new Set(rivalList());
    for (const r of live) {
        let v = hostViews.get(r);
        if (!v) hostViews.set(r, v = { group: r.group, shown: true });
        v.speed = r.fl.speed;
        v.firing = r.hp > 0 && r.ai.targetId !== 'local' && now - (r.firingAt ?? -1e9) < FIRING_MS;
    }
    for (const r of hostViews.keys()) if (!live.has(r)) hostViews.delete(r);
}

// --- Views: the server's bots (tdm) or the host's aces (pvp/coop guests) ------------------------------------------
const bots = new Map();     // bot id → { id, name, lvl, team, tier, group, label, unit, samples, hp, mh, firing, speed, shown, seenAt }
const roster = new Map();   // tdm: the server's bots, up or down: id → { id, name, team, tier, lvl, mh }
const missiles = new Map(); // missile id → { mesh, p, v, at, target }
const outgoing = new Map(); // `${bot}|${weapon}` → { dmg, p } to send (BOT_HIT)
// Made on first use: a three.js geometry/material draws Math.random for its uuid, and doing that at module load would
// shift the seeded (?seed=) map stream away from master's single-player game (and its golden aceTrace)
let mslGeo = null, mslMat = null;
const mslMesh = () => new THREE.Mesh(mslGeo ??= new THREE.CylinderGeometry(0.3, 0.3, 3, 6).rotateX(Math.PI / 2), mslMat ??= new THREE.MeshBasicMaterial({ color: 0xff2233 }));
const warnEl = document.getElementById('rival-warning');
let lastBotHit = null, warned = '';
// tdm: a server bot's callsign → its tier's stars, from the roster; never cleared, so a bot between lives keeps them
const starsByName = new Map();
const tagFor = stars => (stars > 0 ? `BOT ${'★'.repeat(stars)}` : 'BOT');

/** A team bot's tag after its callsign: BOT and its tier's stars (★ weak … ★★★ ace) when known — the roster chip and the kill feed (D-01, D-02). */
export function botTag(name) { return tagFor(starsByName.get(name) ?? 0); }

/**
 * A kill-feed token for a name taken from a message's bot field (BOT_DOWN name / byBot, DOWN bot) — never a player's name.
 * Only the server's team bots (tdm) are badged; the pvp/coop aces keep their plain text.
 * @returns {{ name: string, bot: boolean, stars: number }}
 */
export function botRef(name) {
    const n = String(name);
    return { name: n, bot: serverBots, stars: starsByName.get(n) ?? 0 };
}

/**
 * A kill-feed line from parts — strings and botRef tokens: a bot's callsign is followed by a small grey BOT badge and its
 * gold tier stars. The line goes out as plain text (showNotification), then its children are rebuilt from text nodes and
 * spans, so a callsign is never parsed as markup and the line's textContent stays the plain text.
 */
export function feedLine(parts, hl = false) {
    const text = parts.map(p => (p && typeof p === 'object' ? (p.bot ? `${p.name} ${tagFor(p.stars)}` : p.name) : String(p ?? ''))).join('');
    feed(text, hl);
    const el = document.body.lastElementChild; // showNotification appends synchronously (nothing when it returned early)
    if (!el?.classList.contains('kill-notif') || el.textContent !== text) return;
    const nodes = [];
    for (const p of parts) {
        if (!(p && typeof p === 'object')) { nodes.push(String(p ?? '')); continue; }
        nodes.push(p.name);
        if (!p.bot) continue;
        const badge = document.createElement('span');
        badge.className = 'feed-bot'; badge.textContent = 'BOT';
        nodes.push(' ', badge);
        if (p.stars > 0) {
            const stars = document.createElement('span');
            stars.className = 'feed-stars'; stars.textContent = '★'.repeat(p.stars);
            nodes.push(' ', stars);
        }
    }
    el.replaceChildren(...nodes);
}

/** The pilot's nemesis (career) is this bot: same name, flying for the other side (D-13; never a player — bots only). */
function isNemesis(b) {
    const nem = nemesis()?.callsign;
    return !!nem && b.name.toLowerCase() === nem.toLowerCase() && (b.team === null || b.team !== net.team);
}
/** Re-evaluate every bot's nemesis skull (roster change, a new tally); a changed tag is redrawn on its next frame. */
export function refreshNemesisTags() {
    for (const b of bots.values()) {
        const on = isNemesis(b);
        if (b.label.nemesis !== on) { b.label.nemesis = on; b.label.hp = -1; }
    }
}

function botFor(m) {
    let b = bots.get(m.id);
    if (!b) {
        const team = m.team === 0 || m.team === 1 ? m.team : null;
        b = { id: m.id, name: String(m.name ?? 'Ace').slice(0, 24), lvl: m.lvl | 0, team, tier: m.tier ?? null, samples: [], hp: 1, mh: 1, shown: false, firing: false, speed: 0, unit: null,
            group: createRivalVisual(team === null ? undefined : TEAMS[team].bot) };
        b.label = buildLabel(b.name, team === null ? 'ace' : `t${team}`, { ...(team === null ? {} : { bot: true, stars: BOT_STARS[b.tier] ?? 0 }), nemesis: isNemesis(b) }); // team bots: BOT badge + tier stars; the nemesis: a red skull
        b.label.sprite.scale.multiplyScalar(1.6);
        b.group.visible = b.label.sprite.visible = false;
        scene.add(b.group, b.label.sprite);
        if (team === null || team !== net.team) {
            // A proxy air unit (like other players in PvP): hits.js hands its hits to us, ai.js leaves it alone
            b.unit = {
                id: `bot-${m.id}`, type: 'fighter', group: b.group, hp: 0, maxHp: 1, xpValue: 0,
                collisionRadius: 10, wingHalfSpan: 14, wingR: 5, wingType: 'q', isHostile: true, baseId: null, label: null,
                userData: { baseId: null }, shootCooldown: 0,
                proxy: {
                    damage: (amount, weapon) => { // p: where the bot is drawn at the moment of the hit (the server checks it against its poses)
                        const k = `${m.id}|${weapon}`, o = outgoing.get(k);
                        outgoing.set(k, { dmg: (o?.dmg ?? 0) + amount, p: b.group.position.toArray().map(r2) });
                    },
                    ram: () => netSend(MSG.BOT_HIT, { bot: m.id, dmg: 0, w: 'missile', ram: true }), // we flew into it: it goes down too
                },
            };
            airUnits.push(b.unit);
        }
        bots.set(m.id, b);
        if (team === null) feed(`☠ ${b.name.toUpperCase()} (LV ${b.lvl}) is hunting the room`, true);
    }
    return b;
}
function removeBot(id, explode = false) {
    const b = bots.get(id);
    if (!b) return;
    if (explode && b.shown) createExplosion(b.group.position, 2);
    scene.remove(b.group, b.label.sprite);
    b.label.texture.dispose(); b.label.sprite.material.dispose();
    const i = airUnits.indexOf(b.unit); if (i >= 0) airUnits.splice(i, 1);
    bots.delete(id);
}
function clearGuestBots() {
    for (const id of [...bots.keys()]) removeBot(id);
    for (const x of missiles.values()) scene.remove(x.mesh);
    missiles.clear(); outgoing.clear();
    for (const f of puffs) { scene.remove(f.mesh); f.mesh.material.dispose(); }
    puffs.length = 0;
    clearTracers();
    setWarning('');
}
function setWarning(text) {
    if (!warnEl || text === warned) return;
    warned = text; warnEl.textContent = text; warnEl.hidden = !text;
}

/** tdm: the server's roster (WELCOME.bots, BOT_ROSTER); a bot no longer in it is gone. */
function setRoster(list) {
    if (!Array.isArray(list)) return;
    roster.clear();
    for (const e of list.slice(0, MAX_SERVER_BOTS)) {
        if (typeof e?.id !== 'string' || (e.team !== 0 && e.team !== 1)) continue;
        const r = { id: e.id, name: String(e.name ?? 'Bot').slice(0, 24), team: e.team, tier: typeof e.tier === 'string' ? e.tier : null, lvl: e.lvl | 0, mh: +e.mh || 1 };
        roster.set(e.id, r);
        if (BOT_STARS[r.tier]) starsByName.set(r.name, BOT_STARS[r.tier]);
    }
    for (const [id, b] of bots) {
        const r = roster.get(id);
        if (!r || r.name !== b.name) removeBot(id); // gone, or renamed at a fresh match (a nemesis, D-13): redrawn with its new tag on the next SNAP
        else Object.assign(b, { lvl: r.lvl, mh: r.mh });
    }
    refreshNemesisTags();
}
/** tdm: one SNAP's bots — [id, x, y, z, qx, qy, qz, qw, s, hp, f] — as samples on the server clock (the SNAP's time). */
function onSnapBots(m) {
    if (!Array.isArray(m.bots)) return;
    const now = performance.now(), seen = new Set();
    for (const e of m.bots.slice(0, MAX_SERVER_BOTS)) {
        if (!Array.isArray(e) || e.length < 11) continue;
        const [id, x, y, z, qx, qy, qz, qw, s, hp, f] = e, r = roster.get(id);
        if (!r || ![x, y, z, qx, qy, qz, qw].every(Number.isFinite)) continue; // not in the roster yet: BOT_ROSTER is on its way
        seen.add(id);
        const b = botFor(r), last = b.samples[b.samples.length - 1];
        if (!last || last.t < m.time) {
            b.samples.push({ t: m.time, p: [x, y, z], q: [qx, qy, qz, qw], alive: true });
            if (b.samples.length > 10) b.samples.shift();
        }
        // No cosmetic tracers from the firing flag (remoteFx gunfire): the real bullets come in SNAP.sh
        Object.assign(b, { hp: +hp || 0, mh: r.mh, lvl: r.lvl, speed: +s || 0, firing: false, gunOn: ((f | 0) & BOT_FLAGS.firing) !== 0, seenAt: now });
    }
    for (const id of [...bots.keys()]) if (!seen.has(id)) removeBot(id); // between lives (its BOT_DOWN came first)
    queueShots(m.sh);
    onSnapMissiles(m.m, m.time);
    drawDrops(m.fx); // bombs and napalm the server's bots dropped on an enemy base (their damage comes as UNIT_HIT)
}

/** Bombs and napalm aces dropped (BOT.fx, SNAP.fx: [weapon, x, y, z, vx, vy, vz]): drawn falling and bursting like another player's (remoteFx.js). */
function drawDrops(list) {
    for (const e of Array.isArray(list) ? list.slice(0, 8) : []) {
        if (!Array.isArray(e)) continue;
        const [w, x, y, z, vx, vy, vz] = e;
        if ((w === 'bomb' || w === 'napalm') && [x, y, z, vx, vy, vz].every(Number.isFinite)) { onRemoteFire({ w, p: [x, y, z], v: [vx, vy, vz] }); dropsDrawn++; }
    }
}

// --- tdm: the server's missiles (SNAP.m), drawn on the server clock -------------------------------------------------
const MAX_MISSILES = 40;
const puffs = []; // smoke trail: { mesh, life }
/** SNAP.m: [[id, x, y, z, targetId]] stamped with the SNAP's server time; one that is no longer listed ends at its last sample. */
function onSnapMissiles(list, time) {
    if (!Array.isArray(list)) return;
    const seen = new Set();
    for (const e of list.slice(0, MAX_MISSILES)) {
        if (!Array.isArray(e) || e.length < 5) continue;
        const [id, x, y, z, target] = e;
        if (![x, y, z].every(Number.isFinite)) continue;
        seen.add(id);
        let s = missiles.get(id);
        if (!s) {
            s = { mesh: missileModel(0xff2233, 'y'), samples: [], trail: 0, endAt: null, server: true }; // the single-player ace missile
            s.mesh.position.set(x, y, z);
            s.mesh.visible = false; // until the server clock reaches its first sample
            scene.add(s.mesh); missiles.set(id, s);
        }
        const last = s.samples[s.samples.length - 1];
        if (!last || last.t < time) { s.samples.push({ t: time, p: [x, y, z] }); if (s.samples.length > 6) s.samples.shift(); }
        s.target = target ?? null;
    }
    for (const [id, s] of missiles) if (s.server && !seen.has(id) && s.endAt === null) s.endAt = s.samples[s.samples.length - 1]?.t ?? 0;
}
const _mp = new THREE.Vector3(), _mv = new THREE.Vector3();
/** Where a server missile is at server time t (between its samples; carried on along the last leg for up to 150 ms past them). */
function missileAt(s, t, out) {
    const sm = s.samples, n = sm.length;
    if (!n) return null;
    if (t <= sm[0].t) return out.fromArray(sm[0].p);
    for (let i = n - 1; i > 0; i--) {
        const a = sm[i - 1], b = sm[i];
        if (t >= a.t && t <= b.t) { const k = (t - a.t) / Math.max(1, b.t - a.t); return out.set(a.p[0] + (b.p[0] - a.p[0]) * k, a.p[1] + (b.p[1] - a.p[1]) * k, a.p[2] + (b.p[2] - a.p[2]) * k); }
    }
    const b = sm[n - 1], a = sm[n - 2] ?? b, k = Math.min(t - b.t, 150) / Math.max(1, b.t - a.t);
    return out.set(b.p[0] + (b.p[0] - a.p[0]) * k, b.p[1] + (b.p[1] - a.p[1]) * k, b.p[2] + (b.p[2] - a.p[2]) * k);
}
/** Per frame (tdm): move every server missile to the server clock, trail smoke; one past its end bursts. → nearest inbound at this player. */
function updateServerMissiles(dt, t) {
    let nearest = Infinity;
    for (const [id, s] of missiles) {
        if (!s.server) continue;
        if (s.endAt !== null && t >= s.endAt) { if (s.mesh.visible) createExplosion(s.mesh.position, 0.6); scene.remove(s.mesh); missiles.delete(id); continue; }
        if (!missileAt(s, t, _mp)) continue;
        s.mesh.visible = t >= s.samples[0].t;
        if (_mv.subVectors(_mp, s.mesh.position).lengthSq() > 1e-6) s.mesh.quaternion.setFromUnitVectors(_up3, _mv.normalize());
        s.mesh.position.copy(_mp);
        s.mesh.userData.animate?.(t * 0.003);
        if (s.mesh.visible && (s.trail -= dt) <= 0) {
            s.trail = 2.5;
            const puff = new THREE.Mesh(_missileTrailGeo, _missileTrailMat.clone());
            puff.position.copy(_mp); scene.add(puff); puffs.push({ mesh: puff, life: 20 });
        }
        if (s.mesh.visible && s.target === net.id) nearest = Math.min(nearest, _mp.distanceTo(plane.position));
    }
    for (let i = puffs.length - 1; i >= 0; i--) {
        const f = puffs[i];
        f.life -= dt;
        f.mesh.material.opacity = Math.max(0, f.life / 20);
        if (f.life <= 0) { scene.remove(f.mesh); f.mesh.material.dispose(); puffs.splice(i, 1); }
    }
    return nearest;
}

// --- tdm: the server's bullets (SNAP.sh), drawn on the server clock -------------------------------------------------
const FRAME_MS = 1000 / 60, MAX_SHOTS = 200;
const shotQueue = [];  // { t, p, v } waiting for serverNow() − SERVER_DELAY to reach t (server ms)
const tracers = [];    // { mesh, v, life } in flight
const tracerPool = [];
let shotsDrawn = 0, dropsDrawn = 0; // for botStats: tracers launched, bomb / napalm drops drawn
const _dir = new THREE.Vector3();
/** SNAP.sh: [[bot, t, x, y, z, vx, vy, vz]] — each bullet once, in the SNAP after it was fired. */
function queueShots(sh) {
    if (!Array.isArray(sh)) return;
    for (const e of sh.slice(0, MAX_SHOTS)) {
        if (!Array.isArray(e) || e.length < 8) continue;
        const [, t, x, y, z, vx, vy, vz] = e;
        if ([t, x, y, z, vx, vy, vz].every(Number.isFinite)) shotQueue.push({ t, p: [x, y, z], v: [vx, vy, vz] });
    }
    if (shotQueue.length > MAX_SHOTS) shotQueue.splice(0, shotQueue.length - MAX_SHOTS);
}
/** Launch the bullets whose time has come (from their origin, advanced for the frames since), fly the rest straight. dt: frames. */
function updateTracers(dt, tNow) {
    for (let i = shotQueue.length - 1; i >= 0; i--) {
        const s = shotQueue[i];
        if (tNow < s.t) continue;
        shotQueue.splice(i, 1);
        const age = (tNow - s.t) / FRAME_MS;
        if (age >= enemyBulletLife) continue;
        const mesh = tracerPool.pop() ?? tracer(0xff4a12), v = new THREE.Vector3().fromArray(s.v); // the single-player enemy bullet's look
        mesh.position.fromArray(s.p).addScaledVector(v, age);
        if (v.lengthSq() > 0) mesh.quaternion.setFromUnitVectors(_up3, _dir.copy(v).normalize());
        scene.add(mesh);
        tracers.push({ mesh, v, life: enemyBulletLife - age });
        shotsDrawn++;
    }
    for (let i = tracers.length - 1; i >= 0; i--) {
        const f = tracers[i];
        f.mesh.position.addScaledVector(f.v, dt);
        f.life -= dt;
        if (f.life <= 0 || f.mesh.position.y < waterLevel) { scene.remove(f.mesh); tracerPool.push(f.mesh); tracers.splice(i, 1); }
    }
}
function clearTracers() {
    for (const f of tracers) { scene.remove(f.mesh); tracerPool.push(f.mesh); }
    tracers.length = 0; shotQueue.length = 0;
}
/** pvp/coop guests: the host's aces (BOT), on local receive time. */
function onBots(m) {
    if (hosting || serverBots || !Array.isArray(m.bots)) return;
    const now = performance.now();
    for (const e of m.bots.slice(0, MAX_BOTS)) {
        if (typeof e?.id !== 'string' || !Array.isArray(e.p) || !Array.isArray(e.q)) continue;
        const b = botFor(e);
        b.samples.push({ t: now, p: e.p, q: e.q, alive: true });
        if (b.samples.length > 10) b.samples.shift();
        Object.assign(b, { hp: +e.hp || 0, mh: +e.mh || 1, lvl: e.lvl | 0, speed: +e.s || 0, firing: !!e.f, target: e.tg ?? null, seenAt: now });
    }
    drawDrops(m.fx);
    const seen = new Set();
    for (const [id, x, y, z, target] of Array.isArray(m.m) ? m.m.slice(0, MAX_BOTS) : []) {
        seen.add(id);
        let s = missiles.get(id);
        if (!s) { s = { mesh: mslMesh(), p: new THREE.Vector3(x, y, z), v: new THREE.Vector3(), at: now }; scene.add(s.mesh); s.mesh.position.copy(s.p); missiles.set(id, s); }
        else { s.v.set(x, y, z).sub(s.p).divideScalar(Math.max(1, now - s.at)); s.p.set(x, y, z); s.at = now; }
        s.target = target;
    }
    for (const [id, s] of missiles) if (!seen.has(id)) { scene.remove(s.mesh); missiles.delete(id); }
}
function updateGuestBots(dt) {
    const now = performance.now(), t = serverBots ? serverNow() - SERVER_DELAY : now - INTERP_DELAY; // tdm: the players' clock
    if (serverBots) updateTracers(dt, t);
    for (const [id, b] of bots) {
        if (now - b.seenAt > STALE_MS) { removeBot(id); continue; }
        sampleAt(b.samples, t, b.group);
        b.shown = b.hp > 0;
        b.group.visible = b.shown;
        if (b.unit) { b.unit.hp = b.shown ? b.hp : 0; b.unit.maxHp = b.mh; }
        const d = camera.position.distanceTo(b.group.position);
        b.label.sprite.visible = b.shown && d < LABEL_RANGE;
        if (b.label.sprite.visible) { b.label.sprite.position.copy(b.group.position).y += 10; drawLabel(b.label, b.hp, b.mh); }
    }
    let nearest = serverBots ? updateServerMissiles(dt, t) : Infinity, threat = nearest < Infinity;
    for (const s of missiles.values()) { // pvp/coop guests: between updates, carry on along the last velocity
        if (s.server) continue;
        s.mesh.position.copy(s.p).addScaledVector(s.v, Math.min(now - s.at, 200));
        if (s.v.lengthSq() > 0) s.mesh.lookAt(s.mesh.position.clone().add(s.v));
        if (s.target === net.id) { threat = true; nearest = Math.min(nearest, s.mesh.position.distanceTo(plane.position)); }
    }
    setWarning(threat && !state._playerDown ? '⚠ MISSILE — FLARES (Q) / BREAK TURN' : '');
    reportThreat('bots', threat ? (nearest < MISSILE_CLOSE ? THREAT.missile : THREAT.locked) : THREAT.none); // the warning tone (ui/threatTone.js)
    for (const [key, { dmg, p }] of outgoing) {
        const [bot, w] = key.split('|');
        netSend(MSG.BOT_HIT, serverBots ? { bot, dmg: r2(dmg), w, p } : { bot, dmg: r2(dmg), w });
    }
    outgoing.clear();
}

// --- Both -----------------------------------------------------------------------------------------------------
export function startBots(mode) {
    enemies = !!MODES[mode].enemies; serverBots = !!MODES[mode].serverBots;
    if (!enemies) return;
    onNet(MSG.FIRE, m => { if (m.w === 'flare') flareAt.set(m.from, performance.now()); });
    if (serverBots) { // tdm: the server's bots, drawn only
        onNet('online', m => setRoster(m.bots));
        onNet(MSG.BOT_ROSTER, m => setRoster(m.bots));
        onNet(MSG.SNAP, onSnapBots);
    } else {
        onNet(MSG.BOT, onBots);
        onHook('aceDropped', (ace, w, p, v) => { if (hosting && net.peers.size) drops.push([w, ...p.toArray().map(r2), ...v.toArray().map(r4)]); });
        onNet(MSG.BOT_HIT, m => {
            if (!hosting) return;
            const ace = rivalList().find(r => r.netBot === m.bot && r.hp > 0 && !r.gone);
            if (ace && m.ram) { ace.crashed = true; ace.hp = 0; destroyAirUnit(ace, { reward: false }); return; } // a player flew into it
            if (!ace || !(m.dmg > 0)) return;
            ace.lastHitBy = { player: m.from };
            const hits = beginHits(m.w, { remote: true });
            hits.damage(ace, m.dmg);
            hits.finish();
        });
        onHook('unitHit', (unit, amount, weapon, shooter) => { if (hosting && unit.isRival && !shooter) unit.lastHitBy = { player: net.id }; });
        onHook('rivalDown', r => {
            if (!hosting || r.gone) return;
            const name = displayName(r), hit = r.crashed || !(r.hp <= 0) ? null : (r.lastHitBy ?? { player: net.id });
            const by = hit?.player ?? null;
            netSend(MSG.BOT_DOWN, { bot: r.netBot ?? '', name, team: null, by, byBot: null, byTeam: null, xp: r.xpValue });
            if (by !== null && by !== net.id) feedLine(downText(name, by, null), false);
        });
        // An ace shot a player down (DOWN comes to everyone, the host included): the ace gets the XP
        onNet(MSG.DOWN, m => { if (hosting && m.by === null && m.bot) rewardAce(aceNamed(m.bot), PVP_KILL_XP); });
    }
    onNet(MSG.BOT_FIRE, m => {
        if (hosting || state._playerDown || state.isGameOver) return;
        if (!serverBots && state.flareTimer > 0 && m.w === 'missile') return; // flares decoy it, like any enemy missile (tdm: the server decided)
        // The stalemate's artillery (ctf, w 'flak'): the server's own fire — no bot's, so no bot is named in the DOWN that may follow
        lastBotHit = m.w === 'flak' ? null : { bot: m.bot, byTeam: m.team ?? null, at: performance.now() };
        const src = m.w === 'flak' ? null : [...bots.values()].find(b => b.name === m.bot)?.group.position;
        damagePlayer(m.dmg, src ?? camera.position);
    });
    onNet(MSG.BOT_DOWN, m => {
        if (hosting) return;
        removeBot(m.bot, !m.gone);
        if (m.gone) return;
        if (m.by === net.id) { // our kill: shot down, or rammed (a collision, BOT-10: we went down too)
            awardKill(+m.xp || 0);
            feedLine(m.col ? [`${COLLISION_MARK} You rammed `, botRef(m.name), `  +${+m.xp || 0} XP`] : ['★ You shot down ', botRef(m.name), `  +${m.xp} XP`], true);
        } else feedLine(downText(m.name, m.by, m.byBot, m.col), false);
    });
    onHook('radarBlips', blips => {
        for (const b of bots.values()) if (b.shown) blips.push({ wx: b.group.position.x, wz: b.group.position.z, color: b.team === null ? '#ff33cc' : TEAMS[b.team].css, shape: 'ace', label: b.name });
    });
    onNet('offline', () => { if (hosting) setHosting(false); clearGuestBots(); roster.clear(); });
}
/** A bot's down line as feedLine parts: the bot (victim) and a bot pilot as botRef tokens, a player as plain text. */
const downText = (name, by, byBot, col = false) => {
    const pilot = by !== null && by !== undefined ? nameOf(by) : byBot ? botRef(byBot) : null;
    const victim = botRef(name);
    if (col) return [`${COLLISION_MARK} `, victim, ' collided with ', pilot ?? 'a teammate']; // no enemy credited: a teammate (BOT-10)
    return pilot ? [pilot, ' shot down ', victim] : ['✈ ', victim, ' crashed'];
};

/** Per rendered frame. */
export function updateBots(rawDelta) {
    if (!enemies) return;
    if (!serverBots && isHost() !== hosting) setHosting(isHost()); // tdm: nobody hosts bots
    if (hosting) {
        updateHostViews();
        if ((sendTimer -= rawDelta * 1000) <= 0) { sendTimer = SEND_MS; if (net.peers.size) shareBots(); else { hitsOwed.clear(); drops.length = 0; if ((idleShare = (idleShare + 1) % 20) === 0) shareBots(); } } // alone: every 2 s, so the room picker can count the aces
    } else if (net.status === 'online') updateGuestBots(rawDelta * 60);
}

/** Bots whose gunfire remoteFx.js draws: the host's aces (at remote pilots) or the bots this browser draws. */
export const botViews = () => (hosting ? hostViews.values() : bots.values());

/** The drawn plane of the bot with id `id`, or null (src/mp/ctf.js: the carried flag rides behind it). */
export const botGroup = id => bots.get(id)?.group ?? null;
/** A bot's callsign by its id — from the roster, so a bot between lives keeps its name — or null. */
export const botName = id => roster.get(id)?.name ?? bots.get(id)?.name ?? null;

/** Roster rows: every bot in the room { name, lvl, hp, team, tier, stars, target, down } (stars: BOT_STARS of its tier, 0 for aces). */
export function botRoster() {
    if (serverBots) return [...roster.values()].map(r => { const b = bots.get(r.id); return { name: r.name, lvl: r.lvl, hp: b?.shown ? b.hp : 0, team: r.team, tier: r.tier, stars: BOT_STARS[r.tier] ?? 0, down: !b?.shown }; });
    if (!hosting) return [...bots.values()].filter(b => b.shown).map(b => ({ name: b.name, lvl: b.lvl, hp: b.hp, team: b.team, target: b.target }));
    return rivalList().filter(r => r.hp > 0).map(r => ({ name: displayName(r), lvl: r.level ?? Math.max(1, Math.round(r.xpValue / 400)), hp: Math.round(r.hp), team: null, target: r.ai.targetId === 'local' ? net.id : r.ai.targetId }));
}

/** Who shot this player down, if a bot did in the last 10 s: { bot, byTeam } for DOWN, or null (tdm: the server knows). */
export function botKiller() {
    if (serverBots) return null;
    if (hosting) { // the ace hunting this player
        const r = rivalList().find(a => a.hp > 0 && a.ai.targetId === 'local');
        return r ? { bot: displayName(r), byTeam: null } : null;
    }
    return lastBotHit && performance.now() - lastBotHit.at < 10000 ? { bot: lastBotHit.bot, byTeam: lastBotHit.byTeam } : null;
}

/** For tests and debugging. */
export const botStats = () => ({ hosting, serverBots, roster: [...roster.values()], aces: rivalList().filter(r => !r.gone).length, missiles: missiles.size, tracers: tracers.length, shotsDrawn, dropsDrawn,
    bots: [...bots.values()].map(b => ({ id: b.id, name: b.name, team: b.team, tier: b.tier, hp: b.hp, shown: b.shown, proxy: !!b.unit, firing: b.firing, p: b.group.position.toArray().map(r2),
        label: { name: b.label.name, bot: b.label.bot, stars: b.label.stars, nemesis: b.label.nemesis } })) });
