/**
 * Shared enemies (co-op, also inside PvP). Every player builds the same enemy bases from the room's map seed, so
 * the units line up by creation order: 'g<i>' ground units and 'a<i>' air units get the same net id everywhere.
 *
 *   damage   a hit you land is sent as UNIT_HIT; the others apply it with beginHits(…, { remote: true }) — no
 *            rewards, no notifications (the shooter's notification arrives as an EVENT instead). HP and deaths
 *            therefore match everywhere; the kill reward goes to the player who landed the killing hit.
 *   authority once the room's World Manifest is in, the server owns the HP of the units it lists (BOT-08): it checks
 *            each hit, and its relay (to everyone, the shooter too, and for the server's bots' hits) carries the
 *            unit's hp after it. That value is taken here: lower → the difference goes through the damage pipeline
 *            (remote), so labels, fire and the death look as usual; higher → only when no hit of ours on it can still
 *            be on its way (OWN_ECHO_MS), since the server hasn't counted those yet. Every copy ends on the server's hp.
 *   joining  the server keeps each unit's damage totals and sends them in WELCOME; a late joiner (or someone who
 *            reconnects) applies whatever it hasn't applied yet. Units of the manifest come as WELCOME.unitHp instead.
 *   movement ground units never move. Air units follow the same rules everywhere, but frame timing drifts them
 *            apart slowly, so the room's host sends their positions twice a second (WORLD) and the others snap to them.
 *   fire     each player's copy of an enemy shoots at that player, so everyone gets shot at by the same units.
 *   parked   while the page flies in a solid room (the bedroom: world/bedroom/index.js) its island units are out of the
 *            registries and the scene. Damage that arrives for them then — WELCOME's catch-up for a page that joins a
 *            rotation room in its bedroom step, a relay of someone's hit — waits, as it waits before the world exists, and
 *            is applied on the first frame back on the islands. Applied to a parked unit a kill would explode and
 *            smoulder inside the room, move an airport's turrets into the room's scene, and leave the dead unit to
 *            return to the registry with the islands.
 */
import { airUnits, groundUnits } from '../entities/registry.js';
import { beginHits } from '../combat/hits.js';
import { entityHp, entityKind } from '../entities/contract.js';
import { killGroundUnit } from '../entities/groundUnits.js';
import { destroyAirUnit } from '../entities/airUnits.js';
import { onHook } from '../game/hooks.js';
import { updateUnitLabel } from '../ui/labels.js';
import { quietly } from '../ui/notifications.js';
import { MSG } from '../net/protocol.js';
import { isHost, net, netSend, onNet } from '../net/net.js';
import { solidWorld } from '../world/solidWorld.js';

const units = new Map();   // net id → unit
const applied = new Map(); // `${id}|${weapon}` → damage already applied here (ours and others')
const pending = [];        // damage that arrived before the world existed, or while the islands were parked (thunks)
const PENDING_MAX = 4096;  // … bounded: several times a map's whole unit table; past it the oldest is dropped
const orphans = new Map(); // net id → [[weapon, damage]] for units not spawned here yet
const ownHitAt = new Map(); // net id → performance.now() of our last hit on it
/** How long after our own hit a server hp above ours is not taken: that hit may not have reached the server yet. */
const OWN_ECHO_MS = 1000;
let ready = false, worldTimer = 0;

const idOf = u => u.userData?.netId ?? u.netId;
/** Can damage be applied to an island unit right now? Not before the world exists, and not while the islands are parked. */
const waiting = () => !ready || solidWorld() !== null;
const later = fn => { if (pending.length >= PENDING_MAX) pending.shift(); pending.push(fn); };
const r = (v, d) => +v.toFixed(d);

/** The server's hp for unit `id` after a hit by `weapon` (a relay or WELCOME.unitHp): this copy takes it. */
function setHp(id, weapon, hp) {
    if (waiting()) { later(() => setHp(id, weapon, hp)); return; }
    const unit = units.get(id);
    if (!unit || entityKind(unit) === 'fighter') return;
    const cur = entityHp(unit);
    if (!(cur > 0) || Math.abs(cur - hp) < 0.01) return; // gone here already, or already there (our own hit's echo)
    if (hp < cur) { // damage this copy hasn't had (another player's hit, a server bot's): the usual pipeline, no rewards
        const hits = beginHits(weapon, { remote: true });
        if (hits.damage(unit, cur - hp)) { hits.finish(); return; }
    } else if (performance.now() - (ownHitAt.get(id) ?? -Infinity) < OWN_ECHO_MS) return; // our later hits aren't in it yet
    // The server's value wins as it is: a hit it clamped or dropped, or a local rule that disagreed
    const ground = entityKind(unit) === 'ground', left = Math.max(0, hp);
    if (ground) { unit.userData.hp = left; updateUnitLabel(unit.userData.label, left); } else { unit.hp = left; updateUnitLabel(unit.label, left); }
    if (left <= 0) quietly(() => (ground ? killGroundUnit(unit, { reward: false }) : destroyAirUnit(unit, { reward: false })));
}

function apply(id, weapon, dmg, counted = false) {
    // Counted when it arrives, not when it is applied: a WELCOME that comes while it waits must not ask for it again
    if (!counted) { const key = `${id}|${weapon}`; applied.set(key, (applied.get(key) ?? 0) + dmg); }
    if (waiting()) { later(() => apply(id, weapon, dmg, true)); return; }
    const unit = units.get(id);
    if (!unit) { (orphans.get(id) ?? orphans.set(id, []).get(id)).push([weapon, dmg]); return; } // a unit spawned later (plot.js): kept for it
    const hits = beginHits(weapon, { remote: true });
    hits.damage(unit, dmg);
    hits.finish();
}

export function startCoop() {
    onHook('worldReady', () => {
        groundUnits.forEach((u, i) => { u.userData.netId = `g${i}`; units.set(`g${i}`, u); });
        airUnits.filter(a => !a.proxy).forEach((a, i) => { a.netId = `a${i}`; units.set(`a${i}`, a); });
        ready = true;
        for (const p of pending.splice(0)) p();
    });
    // Our hits → everyone else
    onHook('unitHit', (unit, amount, weapon) => {
        const id = idOf(unit);
        if (!id) return;
        const key = `${id}|${weapon}`;
        applied.set(key, (applied.get(key) ?? 0) + amount);
        ownHitAt.set(id, performance.now());
        netSend(MSG.UNIT_HIT, { n: id, dmg: r(amount, 2), w: weapon });
    });
    // With hp: the server's table decided (ours echo back too); without: the old relay of someone else's hit
    onNet(MSG.UNIT_HIT, m => (Number.isFinite(m.hp) ? setHp(m.n, m.w, m.hp) : apply(m.n, m.w, m.dmg)));
    // Joining: catch up on everything the room has done (only the part not applied here yet)
    onNet('online', m => {
        for (const [id, byWeapon] of Object.entries(m.units ?? {})) {
            for (const [weapon, total] of Object.entries(byWeapon)) {
                const missing = total - (applied.get(`${id}|${weapon}`) ?? 0);
                if (missing > 0.01) apply(id, weapon, missing);
            }
        }
        // Units of the room's manifest: the server's hp for each damaged one ('bomb' passes the bombOnly rule)
        for (const [id, hp] of Object.entries(m.unitHp ?? {})) if (Number.isFinite(hp)) setHp(id, 'bomb', hp);
    });
    // Moving air units: the host's positions win
    onNet(MSG.WORLD, m => {
        if (!ready || !Array.isArray(m.u)) return;
        for (const e of m.u) {
            const a = units.get(e[0]);
            if (!a || !(a.hp > 0)) continue;
            if (e.length === 2 && a.orbitCenter) a.orbitAngle = e[1];
            else if (e.length === 7 && a.velocity) { a.group.position.set(e[1], e[2], e[3]); a.velocity.set(e[4], e[5], e[6]); }
        }
    });
}

/** Per rendered frame: the host shares its air-unit positions twice a second. */
export function updateCoop(rawDelta) {
    if (pending.length && !waiting()) for (const p of pending.splice(0)) p(); // back on the islands: what waited while they were parked
    if (!ready || !isHost() || net.peers.size === 0 || (worldTimer -= rawDelta) > 0) return;
    worldTimer = 0.5;
    const u = [];
    for (const [id, a] of units) {
        if (id[0] !== 'a' || !(a.hp > 0)) continue;
        if (a.velocity) u.push([id, ...a.group.position.toArray().map(v => r(v, 1)), ...a.velocity.toArray().map(v => r(v, 4))]);
        else if (a.orbitCenter) u.push([id, r(a.orbitAngle, 4)]);
    }
    if (u.length) netSend(MSG.WORLD, { u });
}

/** For tests and debugging: what this client has synced. */
export const coopStats = () => ({ ready, units: units.size, pending: pending.length, applied: Object.fromEntries(applied) });

/** A unit added after the world was built (a Freaky mode quest spawn, src/mp/plot.js): shared under net id `id`. */
export function registerSharedUnit(id, unit) {
    if (unit.group) unit.netId = id; else unit.userData.netId = id;
    units.set(id, unit);
    for (const [weapon, dmg] of orphans.get(id) ?? []) { // damage that arrived before it existed here
        const hits = beginHits(weapon, { remote: true });
        hits.damage(unit, dmg); hits.finish();
    }
    orphans.delete(id);
}
export const coopReady = () => ready;
