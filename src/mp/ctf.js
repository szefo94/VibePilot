/**
 * Capture the flag: the two team flags, as every player sees them. The server owns the flags (server/sim/flags.mjs) and
 * says where they are — WELCOME.ctf for a joiner, FLAG at every event — and where the arena's flag sites lie (WELCOME.arena:
 * this module draws from that copy, never from a table of its own, so a different arena needs no change here).
 *
 *   home      the team's flag flies on its pole at its base: plinth, pole and finial like the TDM flag in the middle, the
 *             cloth in the team's colour with a white star. The pole is solid (a 'stalagmite' cone in combat/collision.js)
 *   carried   the pole stands bare and a small flag rides behind the carrier's plane — this player's, another player's
 *             (remotePlanes.js) or a server bot's (bots.js); while the carrier is not drawn it sits where the server last saw it
 *   ground    the small flag stands where the carrier went down, until someone touches it or the server sends it home
 *
 * Every flag event is announced (pickup, capture, return, drop) and both flags have a minimap marker in their team's
 * colour. Nothing is built while this module loads: the poles are built on the first frame after the world exists and
 * the arena has arrived (a three.js object made earlier would shift the seeded map, and with it the room's map hash).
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

const STATES = Object.freeze(['home', 'carried', 'ground']);
const EVENTS = Object.freeze(['pickup', 'capture', 'drop', 'return']);
const KEY = /^(p\d{1,9}|[\w:.-]{1,16})$/; // who carries: 'p<id>' a player, else a server bot's id
const SMALL = 1 / 3;                      // the carried flag's size against the one on the pole
const GROUND_LIFT = 6;                    // a flag on the ground stands this far above the server's point

let started = false, ready = false, built = false, arena = null, flagsState = null, time = 0;
let poles = [], cloths = [], carried = [], behind = null, trailing = null;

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

/** Both flags at the arena's sites, on this page's own terrain (the same heights the server has from the World Manifest). */
function build() {
    built = true;
    const metal = new THREE.MeshStandardMaterial({ color: 0xd8dde2, metalness: 0.7, roughness: 0.35, flatShading: true });
    const stone = new THREE.MeshStandardMaterial({ color: 0x8a8778, roughness: 0.9, flatShading: true });
    const gold = new THREE.MeshStandardMaterial({ color: 0xffcc33, emissive: 0x664400, metalness: 0.8, roughness: 0.3 });
    behind = new THREE.Vector3(0, 3.2, -3.5);                                               // above the tail (a plane flies towards its +Z)
    trailing = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2); // the cloth streams out behind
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
        const small = clothMesh(FLAG.clothW * SMALL, FLAG.clothH * SMALL, material); // rides with the carrier, or stands on the ground
        small.visible = false;
        scene.add(small);
        poles[team] = pole; cloths[team] = cloth; carried[team] = small;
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
    for (const team of [0, 1]) {
        const f = flagsState?.[team] ?? null, state = f?.state ?? 'home', big = cloths[team], small = carried[team];
        big.visible = state === 'home';
        small.visible = state !== 'home';
        if (state === 'home') { wave(big); continue; }
        wave(small);
        const g = state === 'carried' ? carrierGroup(f.by) : null;
        if (g) {
            small.quaternion.copy(g.quaternion).multiply(trailing);
            small.position.copy(behind).applyQuaternion(g.quaternion).add(g.position);
        } else {
            small.quaternion.identity();
            small.position.set(f.p[0], f.p[1] + (state === 'ground' ? GROUND_LIFT : 0), f.p[2]);
        }
    }
}

/** Take the server's flags (FLAG, WELCOME.ctf) if they are well-formed: one entry per team, a known state, a finite point. */
function apply(m) {
    const list = m?.flags;
    if (!Array.isArray(list) || list.length !== 2) return;
    const next = [null, null];
    for (const f of list) {
        if (!f || typeof f !== 'object' || (f.team !== 0 && f.team !== 1) || next[f.team] || !STATES.includes(f.state)) return;
        if (!Array.isArray(f.p) || f.p.length !== 3 || !f.p.every(Number.isFinite)) return;
        const by = typeof f.by === 'string' && KEY.test(f.by) ? f.by : null;
        if (f.state === 'carried' && by === null) return;
        next[f.team] = { team: f.team, state: f.state, by: f.state === 'carried' ? by : null, p: [f.p[0], f.p[1], f.p[2]] };
    }
    flagsState = next;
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
    } else if (ev.type === 'capture') { // ev.team: the team that scored
        if (me) say(`★ CAPTURE +${CTF_XP.capture}`, true);
        else say(`★ ${teamName(ev.team)} captures! ${name}`, true);
    } else if (ev.type === 'return') say(`⚑ ${teamName(ev.team)} flag returned`);
    else say(`⚑ The ${teamName(ev.team)} flag is down`);
}

/** Minimap: each flag in its team's colour — at its pole, with its carrier, or where it lies. */
function radarBlips(blips) {
    if (!arena || curMode().objective !== 'ctf') return;
    for (const team of [0, 1]) {
        const f = flagsState?.[team] ?? null, home = !f || f.state === 'home';
        blips.push({ wx: home ? arena.flags[team].x : f.p[0], wz: home ? arena.flags[team].z : f.p[2], color: TEAMS[team].css, shape: 'square', label: `⚑ ${teamName(team)} flag` });
    }
}

/** Draw the flags once the world exists and the server has said where they stand; follow them from then on (updateCtf). */
export function startCtf() {
    started = true;
    onHook('worldReady', () => { ready = true; });
    onHook('radarBlips', radarBlips);
    onNet('online', m => { arena = cleanArena(m.arena); if (m.ctf) apply(m.ctf); });
    onNet(MSG.FLAG, m => { apply(m); announce(m.ev); });
}

/** For tests and debugging: what is drawn and what the server last said. */
export const _ctfDebug = () => ({ built, flags: flagsState, bigVisible: cloths.map(c => c.visible), carriedVisible: carried.map(c => c.visible),
    carriedAt: carried.map(c => c.position.toArray().map(v => +v.toFixed(2))), poles: poles.map(p => ({ ...p })) });
