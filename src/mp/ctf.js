/**
 * Capture the flag: the two team flags, as every player sees them. The server owns the flags (server/sim/flags.mjs) and
 * says where they are — WELCOME.ctf for a joiner, FLAG at every event — and where the arena's flag sites lie (WELCOME.arena:
 * this module draws from that copy, never from a table of its own, so a different arena needs no change here).
 *
 *   home      the team's flag flies on its pole at its base: plinth, pole and finial like the TDM flag in the middle, the
 *             cloth in the team's colour with a white star. The pole is solid (a 'stalagmite' cone in combat/collision.js)
 *   carried   the pole stands bare and a small flag rides behind the carrier's plane — this player's, another player's
 *             (remotePlanes.js) or a server bot's (bots.js); while the carrier is not drawn it sits where the server last saw it.
 *             The carrier is easy to see (D-02): ribbons in the flag's colour stream from its wing tips, and the flag's
 *             minimap marker rides with it, under the carrier's name, for both teams
 *   falling   the small flag comes down under a canopy striped in its team's colour, straight down from where its carrier went.
 *             The server sends no positions while it falls: the height is the snapshot's own numbers — p0, t0, vy, floor —
 *             at the engine's clock (the snapshot's `now`, carried on by this page's clock since it arrived)
 *   ground    the small flag stands where it landed, under a tall pulsing beacon, until someone touches it or the server
 *             sends it home
 *
 * Every flag event is announced (pickup, catch, capture, return, drop, landed) and both flags have a minimap marker in
 * their team's colour: a square at the pole or on the carrier, a ring while the flag is down. Nothing is built while this
 * module loads: the poles are built on the first frame after the world exists and the arena has arrived (a three.js object
 * made earlier would shift the seeded map, and with it the room's map hash).
 */
import { scene } from '../core/scene.js';
import { obstacles } from '../entities/registry.js';
import { onHook } from '../game/hooks.js';
import { heightAt } from '../world/terrain.js';
import { plane } from '../player/plane.js';
import { CTF_XP, MSG, TEAMS } from '../net/protocol.js';
import { net, onNet } from '../net/net.js';
import { flagPole } from '../net/arena.js';
import { FLAG } from '../net/teamFlag.js';
import { showNotification } from '../ui/notifications.js';
import { remoteViews } from './remotePlanes.js';
import { botGroup, botName } from './bots.js';
import { curMode, teamName } from './modeState.js';

const STATES = Object.freeze(['home', 'carried', 'falling', 'ground']);
const EVENTS = Object.freeze(['pickup', 'capture', 'drop', 'return', 'landed', 'catch']);
const KEY = /^(p\d{1,9}|[\w:.-]{1,16})$/; // who carries: 'p<id>' a player, else a server bot's id
const SMALL = 1 / 3;                      // the carried flag's size against the one on the pole
const LIFT = 6;                           // a flag in the air or on the ground is drawn this far above the server's point (its floor is 1 over the terrain)
const CANOPY_R = 14, CANOPY_LIFT = 8;     // the parachute: its radius, and how far its rim hangs above the flag
const CANOPY_GORES = 10, CANOPY_OPACITY = 0.6;
const SWAY = 1.5;                         // the parachute swings this far to either side
const BEACON_H = 80;                      // the column of light over a flag on the ground
const RIBBON_LENGTH = 70, RIBBON_STEP_MS = 1000 / 30, RIBBON_HALF = 1; // the carrier's ribbons: samples, their spacing, half their width
const RIBBON_POINTS = 8;                  // per sample: two wing tips, each the four edges of a pair of crossed strips

let started = false, ready = false, built = false, arena = null, flagsState = null, time = 0;
let engineAt = 0, receivedAt = 0; // the flag engine's clock in the last snapshot (`now`), and this page's clock when it arrived
let poles = [], cloths = [], carried = [], canopies = [], beacons = [], behind = null, trailing = null, ribbonEdges = null, _edge = null;
const ribbons = [null, null], fallMs = [null, null]; // by the flag's team: its carrier's ribbon; how long it has been falling

/** The arena as WELCOME carried it: usable when it names two flag sites, else null (nothing is drawn). */
function cleanArena(a) {
    const ok = a && typeof a === 'object' && Array.isArray(a.flags) && a.flags.length === 2 && a.flags.every(f => Number.isFinite(f?.x) && Number.isFinite(f?.z));
    return ok ? a : null;
}

/** A team's cloth: its colour, a white border and a white star. */
function clothTexture(team) {
    const c = document.createElement('canvas'); c.width = 256; c.height = 152;
    const g = c.getContext('2d');
    g.fillStyle = TEAMS[team].css; g.fillRect(0, 0, 256, 152);
    g.strokeStyle = '#fff'; g.lineWidth = 8; g.strokeRect(6, 6, 244, 140);
    g.fillStyle = '#fff'; g.beginPath();
    for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 22 : 52;
        g.lineTo(128 + Math.cos(a) * r, 78 + Math.sin(a) * r);
    }
    g.closePath(); g.fill();
    return new THREE.CanvasTexture(c);
}

/** A cloth of width w and height h hanging from its left edge, waved by wave(). */
function clothMesh(w, h, material) {
    const geo = new THREE.PlaneGeometry(w, h, 16, 6);
    geo.translate(w / 2, 0, 0);
    geo.userData.base = geo.attributes.position.array.slice();
    geo.userData.w = w;
    return new THREE.Mesh(geo, material);
}

/**
 * A team's parachute: a canopy of ten gores, every other one in the team's colour (the white ones keep it readable against
 * the sky and the sea), over four cords that meet at the flag (the group's origin is the flag's point).
 */
function canopyGroup(team) {
    const g = new THREE.Group();
    const shell = new THREE.SphereGeometry(CANOPY_R, CANOPY_GORES, 6, 0, Math.PI * 2, 0, Math.PI / 2).toNonIndexed(); // faces of their own: one colour a gore
    const at = shell.attributes.position, colors = new Float32Array(at.count * 3), own = new THREE.Color(TEAMS[team].color), white = new THREE.Color(0xffffff);
    for (let i = 0; i < at.count; i += 3) {
        const cx = at.getX(i) + at.getX(i + 1) + at.getX(i + 2), cz = at.getZ(i) + at.getZ(i + 1) + at.getZ(i + 2);
        const gore = Math.floor((Math.atan2(cz, cx) + Math.PI) / (Math.PI * 2) * CANOPY_GORES) % CANOPY_GORES;
        for (let k = 0; k < 3; k++) (gore % 2 ? white : own).toArray(colors, (i + k) * 3);
    }
    shell.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const dome = new THREE.Mesh(shell, new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: CANOPY_OPACITY, side: THREE.DoubleSide, roughness: 0.9, depthWrite: false }));
    dome.position.y = CANOPY_LIFT;
    const cords = [], top = FLAG.clothH * SMALL / 2;
    for (let i = 0; i < 4; i++) {
        const a = Math.PI / 4 + i * Math.PI / 2;
        cords.push(Math.cos(a) * CANOPY_R, CANOPY_LIFT, Math.sin(a) * CANOPY_R, 0, top, 0);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(cords, 3));
    g.add(dome, new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7 })));
    g.visible = false;
    return g;
}

/** Both flags at the arena's sites, on this page's own terrain (the same heights the server has from the World Manifest). */
function build() {
    built = true;
    const metal = new THREE.MeshStandardMaterial({ color: 0xd8dde2, metalness: 0.7, roughness: 0.35, flatShading: true });
    const stone = new THREE.MeshStandardMaterial({ color: 0x8a8778, roughness: 0.9, flatShading: true });
    const gold = new THREE.MeshStandardMaterial({ color: 0xffcc33, emissive: 0x664400, metalness: 0.8, roughness: 0.3 });
    behind = new THREE.Vector3(0, 3.2, -3.5);                                               // above the tail (a plane flies towards its +Z)
    trailing = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2); // the cloth streams out behind
    // The ribbons' cross-section at each wing tip (±6, where the cosmetic wing trails start — clear of the chase camera
    // behind the tail): a strip in the wings' plane and one upright, so a ribbon shows from every side
    ribbonEdges = [-6, 6].flatMap(x => [[x - RIBBON_HALF, 0, -1], [x + RIBBON_HALF, 0, -1], [x, RIBBON_HALF, -1], [x, -RIBBON_HALF, -1]]).map(e => new THREE.Vector3(...e));
    _edge = new THREE.Vector3();
    for (const team of [0, 1]) {
        const site = arena.flags[team], pole = flagPole(arena, team, heightAt(site.x, site.z));
        const g = new THREE.Group();
        g.position.set(pole.x, pole.base, pole.z);
        const plinth = new THREE.Mesh(new THREE.CylinderGeometry(9, 11, 5, 8), stone); plinth.position.y = 1.5;
        const finial = new THREE.Mesh(new THREE.OctahedronGeometry(2.2), gold); finial.position.y = FLAG.pole + 6;
        const material = new THREE.MeshStandardMaterial({ map: clothTexture(team), side: THREE.DoubleSide, roughness: 0.8 });
        const cloth = clothMesh(FLAG.clothW, FLAG.clothH, material);
        cloth.position.set(1.2, FLAG.pole + 4 - FLAG.clothH / 2 - 1, 0);
        g.add(plinth, finial, cloth);
        // The mast is the solid part (the cone test the sea stacks use), placed in world coordinates like every obstacle
        const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.5, FLAG.pole, 10), metal);
        mast.position.set(pole.x, pole.base + FLAG.pole / 2 + 4, pole.z);
        mast.userData = { type: 'stalagmite', coneApex: new THREE.Vector3(pole.x, pole.top, pole.z), coneBase: new THREE.Vector3(pole.x, pole.base, pole.z), coneBaseRadius: 2.5 };
        scene.add(g, mast);
        mast.updateMatrixWorld(true);
        mast.userData.boundingBox = new THREE.Box3().setFromObject(mast);
        obstacles.push(mast);
        const small = clothMesh(FLAG.clothW * SMALL, FLAG.clothH * SMALL, material); // rides with the carrier, hangs under the parachute, or stands on the ground
        small.visible = false;
        const canopy = canopyGroup(team);
        const beacon = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 1.8, BEACON_H, 8, 1, true),
            new THREE.MeshBasicMaterial({ color: TEAMS[team].color, transparent: true, opacity: 0.25, side: THREE.DoubleSide, depthWrite: false }));
        beacon.visible = false;
        scene.add(small, canopy, beacon);
        poles[team] = pole; cloths[team] = cloth; carried[team] = small; canopies[team] = canopy; beacons[team] = beacon;
    }
}

/** Wave a cloth: a travelling wave that grows towards the free edge (flag.js's, scaled to the cloth's width). */
function wave(cloth) {
    const pos = cloth.geometry.attributes.position, { base, w } = cloth.geometry.userData, s = w / FLAG.clothW;
    for (let i = 0; i < pos.count; i++) {
        const x = base[i * 3] / s, k = x / FLAG.clothW;
        pos.array[i * 3 + 2] = (Math.sin(x * 0.22 - time * 3.2) * 3.2 * k + Math.sin(base[i * 3 + 1] / s * 0.3 + time * 1.7) * 0.6 * k) * s;
    }
    pos.needsUpdate = true;
    cloth.geometry.computeVertexNormals();
}

/** The drawn plane of the pilot with flag key `by`, or null while it is not on screen. */
function carrierGroup(by) {
    if (by === `p${net.id}`) return plane;
    if (/^p\d+$/.test(by)) {
        const id = Number(by.slice(1));
        for (const v of remoteViews()) if (v.id === id) return v.shown ? v.group : null;
        return null;
    }
    const g = botGroup(by);
    return g?.visible ? g : null;
}

// --- The carrier's ribbons (D-02): the ring-buffer trail of remotePlanes.js, as a pair of crossed strips in the flag's
// colour from each wing tip. One mesh per carried flag, built when a pilot takes it and thrown away when that pilot no
// longer has it; the fade along its length is filled in once and nothing is allocated per frame.
function buildRibbon(team, by) {
    const N = RIBBON_POINTS, positions = new Float32Array(RIBBON_LENGTH * N * 3), colors = new Float32Array(RIBBON_LENGTH * N * 4), index = [];
    const c = new THREE.Color(TEAMS[team].color);
    for (let i = 0; i < RIBBON_LENGTH; i++) {
        const alpha = 0.85 * Math.pow(1 - i / RIBBON_LENGTH, 1.4); // by age
        for (let k = 0; k < N; k++) colors.set([c.r, c.g, c.b, alpha], (i * N + k) * 4);
        if (i === RIBBON_LENGTH - 1) break;
        const v = i * N; // a sample's points come in pairs — the two edges of one strip — each joined to the same pair of the next sample
        for (let e = 0; e < N; e += 2) index.push(v + e, v + e + 1, v + N + e, v + e + 1, v + N + e + 1, v + N + e);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 4));
    geo.setIndex(index);
    geo.setDrawRange(0, 0);
    const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, side: THREE.DoubleSide, depthWrite: false }));
    mesh.frustumCulled = false; mesh.visible = false; // its points are world positions
    scene.add(mesh);
    return { by, mesh, positions, count: 0, at: 0 };
}
function disposeRibbon(r) { scene.remove(r.mesh); r.mesh.geometry.dispose(); r.mesh.material.dispose(); }
/** Extend the ribbons from plane `g`: a new sample every RIBBON_STEP_MS, and the newest one stays on the wing tips every frame. */
function feedRibbon(r, g, now) {
    const pos = r.positions, span = RIBBON_POINTS * 3;
    if (!r.count || now - r.at >= RIBBON_STEP_MS) {
        pos.copyWithin(span, 0, (RIBBON_LENGTH - 1) * span);
        r.count = Math.min(r.count + 1, RIBBON_LENGTH);
        r.at = now;
    }
    for (let k = 0; k < RIBBON_POINTS; k++) {
        _edge.copy(ribbonEdges[k]).applyQuaternion(g.quaternion).add(g.position);
        pos[k * 3] = _edge.x; pos[k * 3 + 1] = _edge.y; pos[k * 3 + 2] = _edge.z;
    }
    r.mesh.geometry.attributes.position.needsUpdate = true;
    r.mesh.geometry.setDrawRange(0, (r.count - 1) * RIBBON_POINTS * 3); // six indices a strip, four strips a sample
    r.mesh.visible = r.count > 1;
}
/** Flag `team`'s ribbon follows pilot `by` (null: nobody carries it) on its drawn plane `g` (null: not on screen — no streak across a respawn). */
function syncRibbon(team, by, g, now) {
    let r = ribbons[team];
    if (r && r.by !== by) { disposeRibbon(r); r = ribbons[team] = null; }
    if (by === null) return;
    r ??= ribbons[team] = buildRibbon(team, by);
    if (g) feedRibbon(r, g, now);
    else if (r.count) { r.count = 0; r.mesh.visible = false; r.mesh.geometry.setDrawRange(0, 0); }
}

/** How long a falling flag has been falling, in ms of the flag engine's clock: the snapshot's `now`, plus this page's time since it arrived. */
const fallingFor = f => Math.max(0, engineAt + (performance.now() - receivedAt) - f.t0);

/**
 * Per rendered frame: build once, wave the cloths, and put each flag where the server has it. src/mp/index.js calls it
 * after the other players' planes and the bots have moved this frame, so a carried flag never trails its carrier by a frame.
 */
export function updateCtf(rawDelta) {
    if (!started) return;
    if (!built) {
        if (!ready || !arena || curMode().objective !== 'ctf') return;
        build();
    }
    time += rawDelta;
    const now = performance.now();
    for (const team of [0, 1]) {
        const f = flagsState?.[team] ?? null, state = f?.state ?? 'home', big = cloths[team], small = carried[team], canopy = canopies[team], beacon = beacons[team];
        const g = state === 'carried' ? carrierGroup(f.by) : null;
        syncRibbon(team, state === 'carried' ? f.by : null, g, now);
        big.visible = state === 'home';
        small.visible = state !== 'home';
        canopy.visible = beacon.visible = false;
        fallMs[team] = state === 'falling' ? fallingFor(f) : null;
        if (state === 'home') { wave(big); continue; }
        wave(small);
        if (g) { // behind its carrier's plane
            small.quaternion.copy(g.quaternion).multiply(trailing);
            small.position.copy(behind).applyQuaternion(g.quaternion).add(g.position);
            continue;
        }
        small.quaternion.identity();
        if (state === 'carried') { small.position.set(f.p[0], f.p[1], f.p[2]); continue; } // its carrier is not drawn: where the server last saw it
        const y = state === 'falling' ? Math.max(f.floor, f.p0[1] + f.vy * fallMs[team] / 1000) : f.p[1];
        if (state === 'falling' && y > f.floor) { // under its parachute, swinging a little; the flag hangs where the cords meet
            const swing = Math.sin(time * 1.3);
            canopy.visible = true;
            canopy.position.set(f.p0[0] + swing * SWAY, y + LIFT, f.p0[2]);
            canopy.rotation.z = -swing * 0.08;
            small.position.set(canopy.position.x - FLAG.clothW * SMALL / 2, y + LIFT, f.p0[2]);
        } else { // down: on the ground — or at the end of its fall, a moment before the server says so
            const pulse = 1 + 0.35 * Math.sin(time * 4);
            small.position.set(f.p[0], y + LIFT, f.p[2]);
            beacon.visible = true;
            beacon.position.set(f.p[0], y + BEACON_H / 2, f.p[2]);
            beacon.scale.set(pulse, 1, pulse);
        }
    }
}

/**
 * Take the server's flags (FLAG, WELCOME.ctf) if they are well-formed: one entry per team, a known state, a finite point.
 * A falling flag's numbers become positions every frame (T-04-06): the drop point a finite triple, the clocks, the speed
 * and the floor finite, the speed downwards, the floor not above the drop. Anything else and the whole message is ignored.
 */
function apply(m) {
    const list = m?.flags;
    if (!Array.isArray(list) || list.length !== 2) return;
    const next = [null, null];
    for (const f of list) {
        if (!f || typeof f !== 'object' || (f.team !== 0 && f.team !== 1) || next[f.team] || !STATES.includes(f.state)) return;
        if (!Array.isArray(f.p) || f.p.length !== 3 || !f.p.every(Number.isFinite)) return;
        const by = typeof f.by === 'string' && KEY.test(f.by) ? f.by : null;
        if (f.state === 'carried' && by === null) return;
        const flag = { team: f.team, state: f.state, by: f.state === 'carried' ? by : null, p: [f.p[0], f.p[1], f.p[2]] };
        if (f.state === 'falling') {
            if (!Array.isArray(f.p0) || f.p0.length !== 3 || !f.p0.every(Number.isFinite) || ![f.t0, f.vy, f.floor, m.now].every(Number.isFinite) || !(f.vy < 0) || f.floor > f.p0[1]) return;
            Object.assign(flag, { p0: [f.p0[0], f.p0[1], f.p0[2]], t0: f.t0, vy: f.vy, floor: f.floor });
        }
        next[f.team] = flag;
    }
    flagsState = next;
    if (Number.isFinite(m.now)) { engineAt = m.now; receivedAt = performance.now(); }
}

/** A pilot's name from a flag key: this player, another player, a server bot — else 'a pilot'. */
function pilotName(by) {
    if (typeof by !== 'string' || !KEY.test(by)) return 'a pilot';
    if (/^p\d+$/.test(by)) {
        const id = Number(by.slice(1));
        return id === net.id ? net.name : net.peers.get(id)?.name ?? 'a pilot';
    }
    return botName(by) ?? 'a pilot';
}

/** Tell the player what happened to a flag (plain text only: names never reach the page as markup). */
function announce(ev) {
    if (!ev || typeof ev !== 'object' || !EVENTS.includes(ev.type) || (ev.team !== 0 && ev.team !== 1)) return;
    const me = ev.by === `p${net.id}`, name = pilotName(ev.by), say = (text, hl = false) => showNotification(text, hl, { local: true });
    if (ev.type === 'pickup') {
        if (me) say('⚑ You have the flag — bring it home', true);
        else if (ev.team === net.team) say(`⚠ ${name} took our flag!`, true);
        else say(`⚑ ${name} has the ${teamName(ev.team)} flag`);
    } else if (ev.type === 'catch') {
        if (me) say('⚑ You caught the flag — bring it home', true);
        else say(`⚑ ${name} caught the ${teamName(ev.team)} flag`, ev.team === net.team);
    } else if (ev.type === 'capture') { // ev.team: the team that scored
        if (me) say(`★ CAPTURE +${CTF_XP.capture}`, true);
        else say(`★ ${teamName(ev.team)} captures! ${name}`, true);
    } else if (ev.type === 'return') say(ev.reason === 'outside' ? '⚑ Flag returned — dropped out of bounds' : `⚑ ${teamName(ev.team)} flag returned`);
    else if (ev.type === 'landed') say(`⚑ The ${teamName(ev.team)} flag is on the ground`);
    else if (ev.team === net.team) say('⚑ Our flag is falling — fly through it to return it', true); // drop: it comes down on its parachute
    else say(`⚑ The ${teamName(ev.team)} flag is falling — catch it`);
}

/**
 * Minimap: each flag in its team's colour, for both teams alike — a square at its pole; a square that rides with its
 * carrier, under the carrier's name (D-02); a ring where it is coming down or lies.
 */
function radarBlips(blips) {
    if (!arena || curMode().objective !== 'ctf') return;
    for (const team of [0, 1]) {
        const f = flagsState?.[team] ?? null, state = f?.state ?? 'home', color = TEAMS[team].css;
        if (state === 'home') blips.push({ wx: arena.flags[team].x, wz: arena.flags[team].z, color, shape: 'square', label: `⚑ ${teamName(team)} flag` });
        else if (state === 'carried') {
            const at = carrierGroup(f.by)?.position ?? null;
            blips.push({ wx: at ? at.x : f.p[0], wz: at ? at.z : f.p[2], color, shape: 'square', label: `⚑ ${pilotName(f.by)}` });
        } else blips.push({ wx: f.p[0], wz: f.p[2], color, shape: 'ring', label: 'Flag down' });
    }
}

/** FLAG from the server: where both flags are now, and what just happened to one of them. */
function onFlag(m) { apply(m); announce(m?.ev); }

/** Draw the flags once the world exists and the server has said where they stand; follow them from then on (updateCtf). */
export function startCtf() {
    started = true;
    onHook('worldReady', () => { ready = true; });
    onHook('radarBlips', radarBlips);
    onNet('online', m => { arena = cleanArena(m.arena); if (m.ctf) apply(m.ctf); });
    onNet(MSG.FLAG, onFlag);
}

/** For tests: a FLAG message handled exactly as one from the server. */
export function _ctfApply(m) { onFlag(m); }

/** For tests and debugging: what is drawn and what the server last said (canopyY: the parachute's height on screen, LIFT over the flag's point). */
export const _ctfDebug = () => ({ built, flags: flagsState, bigVisible: cloths.map(c => c.visible), carriedVisible: carried.map(c => c.visible),
    carriedAt: carried.map(c => c.position.toArray().map(v => +v.toFixed(2))), poles: poles.map(p => ({ ...p })),
    canopyVisible: canopies.map(c => c.visible), canopyY: canopies.map(c => +c.position.y.toFixed(2)), fallMs: [...fallMs],
    beaconVisible: beacons.map(b => b.visible), trailFor: ribbons.map(r => r?.by ?? null), trailPoints: ribbons.map(r => r?.count ?? 0) });
