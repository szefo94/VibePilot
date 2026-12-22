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
 *
 * The arena itself (D-05), from the same WELCOME.arena copy — its bounds and its caution band, never numbers of this module:
 *   the wall     a red hologram on the arena's hard bounds, from the water to the ceiling: a glowing lattice that pulses
 *                (steady under reduced motion)
 *   the warning  one line at the top (#ctf-caution): in the caution band 'TURN BACK — n s', the seconds to the wall on the
 *                present heading at the present speed; past the wall 'OUT OF BOUNDS' — the plane is destroyed here at once,
 *                and the server downs it on its own word whatever this page does (DOWN wall)
 * While the plane is held after a world swap (roomHold, src/world/solidWorld.js) the line is hidden and no wall verdict is
 * read off its pose; the wall is still drawn.
 * A solid arena (arena.solid: the bedroom) has neither (D-04): the room's shell is its edge, and the page crashes on it as on
 * any furniture. No wall is built and the line never says TURN BACK or OUT OF BOUNDS; the line itself exists in every
 * bounded arena, for the artillery's warning below. The poles stand on the surface the arena names (flags[team].y: the
 * bedding, the desk top), else on this page's terrain.
 * The stalemate (D-04): while both flags are carried the server's artillery shells both carriers (FLAG flak: a burst is drawn
 * around each shelled plane; the damage itself comes as BOT_FIRE, bots.js). A carrier is warned on the same line — from ten
 * seconds before the first burst, then until the stalemate ends — with the seconds to the next burst, counted on the flag
 * engine's clock like a falling flag's height.
 * The wingmen (D-17): the server's bots say what they do with the flags — RADIO { id, by, team }, an id of the protocol's
 * RADIO_IDS. The words are this module's own table (RADIO_LINES), spoken on the radio channel (ui/questHud.js radioSay,
 * plain text) by the bot named — when the roster has a bot of that name on that team, else just 'WINGMAN' — for this
 * pilot's own team only. That the other side took our flag is said once, by COMMAND or by a wingman, whichever message
 * comes first; an unknown id is ignored, and no id is spoken twice within RADIO_GAP_MS.
 *
 * In a rotation room (modeState.js) the module starts once and follows the steps: it draws, listens and keeps the masts solid only
 * while the step in force is capture the flag. Leaving that step (onModeChange) puts everything away — flags home and hidden,
 * the wall, the warning line, the ribbons, and the two masts out of the list of solid obstacles — and entering it again builds
 * what has not been built yet or shows it again. FLAG and RADIO messages of any other step are ignored; the arena is always
 * net.arena, which WELCOME and MODE keep current.
 *
 * Whose flags these are. An arena's flags stand only in that arena's world (fits): an authored room's in that room, every
 * other arena's on the islands. What is built is taken apart — off the scene, its geometries, materials and textures
 * disposed — when the page no longer shows its world or the step in force names another arena (takeArena: on every mode
 * change, and on WELCOME, since a reconnect can land in another step than the one the page left and no MODE comes with
 * it). So the islands' poles stay through a TDM or co-op step on the islands, hidden as above, while a room's plinths,
 * finials and masts never stand over the islands and the islands' never in a room; and a page that refused a room (it
 * stays on the islands: src/mp/index.js) draws no flag of it. Both callers rely on index.js having entered or left the
 * room earlier in the same dispatch (its listeners are registered ahead of startCtf).
 * The two masts are this module's own entries of `obstacles`, added and taken out by identity, and a room's park moves that
 * array wholesale: before it does, this module takes its masts out itself (the park hook in startCtf) — else the park would
 * hold two live masts, they would be disposed while parked, and come back later as colliders nobody draws.
 */
import { ceilingLevel, waterLevel } from '../config.js';
import { tr } from '../core/i18n.js';
import { state } from '../state.js';
import { scene } from '../core/scene.js';
import { reducedMotion } from '../core/settings.js';
import { damagePlayer } from '../combat/collision.js';
import { createExplosion } from '../effects/effects.js';
import { obstacles } from '../entities/registry.js';
import { onHook } from '../game/hooks.js';
import { heightAt } from '../world/terrain.js';
import { roomHold, solidWorld } from '../world/solidWorld.js';
import { onPark } from '../world/bedroom/index.js';
import { plane } from '../player/plane.js';
import { CTF_XP, MSG, RADIO_IDS, TEAMS } from '../net/protocol.js';
import { net, onNet } from '../net/net.js';
import { flagPole, zoneOf } from '../net/arena.js';
import { FLAG } from '../net/teamFlag.js';
import { showNotification } from '../ui/notifications.js';
import { radioSay } from '../ui/questHud.js';
import { remoteViews } from './remotePlanes.js';
import { botGroup, botName, botRoster } from './bots.js';
import { curMode, onModeChange, teamName } from './modeState.js';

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
const WALL_LINES = 0xff7a7a, WALL_GRID = 100, WALL_CELL = 25; // the hologram wall: its far grid's colour and spacing, and its lattice's cell
const WALL_FILL = 0.3;                    // the lattice texture's own alpha between its lines (the lines are opaque)
const WALL_PULSE = { mid: 0.21, swing: 0.09, rate: 2.2, still: 0.2 }; // the glow between the lines breathes from 0.12 to 0.3; held under reduced motion
const ARENA_MAX = 20000;                  // an arena wider than this is not drawn (the map itself is 4000 across)
const TURN_BACK_MAX = 9;                  // the countdown to the wall never shows more seconds than this
const ARTILLERY_WARN_MS = 10000;          // a carrier is warned this long before the stalemate's first burst
const FLAK_MAX = 2;                       // bursts one FLAG may draw: there are two flags, so two carriers
const FLAK_SIZE = 0.3, PUFF_SIZE = 0.14, PUFF_AT = 12, FLAK_UP = 9; // a burst (createExplosion sizes) and its three puffs around it
/** What a wingman says for each radio id the server may send (D-17, protocol RADIO_IDS): the server sends the id, the words are this page's. */
const RADIO_LINES = Object.freeze({ took: 'I have their flag — cover me!', lost: 'They have our flag! Get it back!', covering: 'Covering you, keep going', returned: 'Flag returned', dropped: 'Flag is down — grab it!' });
const ENEMY_TOOK = 'Enemy has our flag!';                          // the other side's 'took', in COMMAND's voice
const COMMAND = { name: 'COMMAND', role: 'Air control', color: '#ff4d4d' }; // the speaker careerLink.js and single-player's nemesis use
const RADIO_GAP_MS = 4000;                // the same line is not said twice within this (a busy match must not flood the channel)

let started = false, ready = false, built = false, shown = false, arena = null, flagsState = null, time = 0; // shown: what is built is on screen and its masts are solid
let engineAt = 0, receivedAt = 0; // the flag engine's clock in the last snapshot (`now`), and this page's clock when it arrived
let poles = [], cloths = [], carried = [], canopies = [], beacons = [], behind = null, trailing = null, ribbonEdges = null, _edge = null;
const ribbons = [null, null], fallMs = [null, null]; // by the flag's team: its carrier's ribbon; how long it has been falling
const masts = [];                                    // the two solid poles (by team), in `obstacles` while a capture-the-flag step is on
const owned = [];                                    // every object build() put in the scene: per team the pole group, the mast, the small cloth, the canopy and the beacon — and the wall
let builtId = null, builtAuthored = false;           // whose flags are built: the arena's id, and whether it is an authored room
let wall = null, wallFill = null, cautionEl = null, cautionText = '', cautionOut = false; // the hologram wall and the warning line
let pastWall = false, wallDown = false, wallHits = 0; // this plane is past the wall; it went down there; how often the page destroyed it there
let stalemate = null, shelled = false, bursts = 0;    // the snapshot's stalemate { since, next }; the artillery has fired at this pilot in it; bursts drawn
const saidAt = new Map();                             // radio: what was said (by its line's id) → when, on this page's clock
let radioSaid = 0, radioLast = null;                  // radio lines spoken; the last one { name, role, text }

/** The arena as WELCOME carried it: usable when it names two flag sites, else null (nothing is drawn). */
function cleanArena(a) {
    const ok = a && typeof a === 'object' && Array.isArray(a.flags) && a.flags.length === 2 && a.flags.every(f => Number.isFinite(f?.x) && Number.isFinite(f?.z));
    return ok ? a : null;
}
/** Does the arena say where it ends — half-widths and a caution band this page can draw and count with? Without them: no wall, no warning. */
const bounded = a => !!a && [a.bounds?.x, a.bounds?.z].every(v => Number.isFinite(v) && v > 0 && v <= ARENA_MAX) && Number.isFinite(a.caution) && a.caution >= 0;
/** Does the arena get the hologram wall? Not a solid one (D-04): its shell is the edge, and the page crashes on it. */
const walled = a => bounded(a) && !a.solid;
/** The solid room this page shows (its arena's id), or null: the islands. */
const inRoom = () => solidWorld()?.arena.id ?? null;
/** May the flags of arena `id` stand in the world that is on screen? An authored room's only in that room, any other arena's only on the islands. */
const fits = (id, authored) => (authored ? inRoom() === id : inRoom() === null);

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

/** The wall's lattice: one cell — a red glow (alpha WALL_FILL) inside a bright rim — repeated over every pane. */
function latticeTexture() {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d');
    g.fillStyle = `rgba(255, 42, 42, ${WALL_FILL})`; g.fillRect(0, 0, 128, 128);
    g.strokeStyle = '#ff8c8c'; g.lineWidth = 8; g.strokeRect(0, 0, 128, 128); // half of it falls outside: a 4 px rim, 8 px where two cells meet
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
}

/**
 * The hologram wall (D-05): four panes on the arena's hard bounds, from the water to the ceiling — a red glow under a
 * lattice of bright lines (cells of WALL_CELL, readable from close by) and a wider grid of uprights and rails (every
 * WALL_GRID, a line a pixel wide that still shows from across the arena). Every size is the arena object's (bounds.x × 2
 * wide, bounds.z × 2 deep).
 */
function buildWall() {
    const { x: bx, z: bz } = arena.bounds, h = ceilingLevel - waterLevel, y = waterLevel + h / 2;
    wall = new THREE.Group();
    wallFill = new THREE.MeshBasicMaterial({ map: latticeTexture(), transparent: true, opacity: WALL_PULSE.still / WALL_FILL, side: THREE.DoubleSide, depthWrite: false });
    const lines = new THREE.LineBasicMaterial({ color: WALL_LINES, transparent: true, opacity: 0.5, depthWrite: false });
    for (const [x, z, w, turn] of [[0, bz, bx * 2, 0], [0, -bz, bx * 2, 0], [bx, 0, bz * 2, Math.PI / 2], [-bx, 0, bz * 2, Math.PI / 2]]) {
        const pane = new THREE.Mesh(new THREE.PlaneGeometry(w, h), wallFill);
        const uv = pane.geometry.attributes.uv;
        for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / WALL_CELL, uv.getY(i) * h / WALL_CELL); // one cell every WALL_CELL units, whatever the pane's size
        const at = [];
        for (let u = -w / 2; u <= w / 2 + 0.01; u += WALL_GRID) at.push(u, -h / 2, 0, u, h / 2, 0);       // uprights
        for (let v = -h / 2; v <= h / 2 + 0.01; v += WALL_GRID / 2) at.push(-w / 2, v, 0, w / 2, v, 0);  // rails
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
        const grid = new THREE.LineSegments(geo, lines);
        for (const o of [pane, grid]) { o.position.set(x, y, z); o.rotation.y = turn; }
        wall.add(pane, grid);
    }
    scene.add(wall);
}

/** The warning line's element (#ctf-caution): made once and kept, whatever is built or taken apart later. */
function buildCaution() {
    if (cautionEl) return;
    cautionEl = document.createElement('div');
    cautionEl.id = 'ctf-caution'; cautionEl.hidden = true;
    cautionEl.setAttribute('aria-live', 'assertive');
    document.body.appendChild(cautionEl);
}

/**
 * Both flags at the arena's sites: on the surface the arena names (flags[team].y — a room's bedding, its desk top), else on
 * this page's own terrain (the same heights the server has from the World Manifest). Everything it puts in the scene is
 * kept in `owned` and marked with the arena's id (userData.ctf), for dispose() and for a test to read off the scene.
 */
function build() {
    built = true; shown = true;
    builtId = arena.id; builtAuthored = arena.authored === true;
    if (bounded(arena)) buildCaution();
    if (walled(arena)) buildWall();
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
        const site = arena.flags[team], pole = flagPole(arena, team, Number.isFinite(site.y) ? site.y : heightAt(site.x, site.z));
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
        masts[team] = mast;
        const small = clothMesh(FLAG.clothW * SMALL, FLAG.clothH * SMALL, material); // rides with the carrier, hangs under the parachute, or stands on the ground
        small.visible = false;
        const canopy = canopyGroup(team);
        const beacon = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 1.8, BEACON_H, 8, 1, true),
            new THREE.MeshBasicMaterial({ color: TEAMS[team].color, transparent: true, opacity: 0.25, side: THREE.DoubleSide, depthWrite: false }));
        beacon.visible = false;
        scene.add(small, canopy, beacon);
        owned.push(g, mast, small, canopy, beacon);
        poles[team] = pole; cloths[team] = cloth; carried[team] = small; canopies[team] = canopy; beacons[team] = beacon;
    }
    if (wall) owned.push(wall);
    for (const o of owned) o.userData.ctf = arena.id; // a value, never a key: the id came over the wire
}

/**
 * Take apart what build() made: the masts out of `obstacles` and the ribbons gone (hide), every owned object off the scene
 * with its geometries, materials and textures disposed — each once: the metal, stone and gold are shared by both poles, a
 * team's cloth texture by its two cloths. The warning line's element stays. After it nothing is built, and the next frame
 * of a capture-the-flag step builds the arena then in force, if it fits the world on screen.
 */
function dispose() {
    if (shown) hide();
    const freed = new Set();
    const free = r => { if (r && !freed.has(r)) { freed.add(r); r.dispose(); } };
    for (const o of owned) {
        scene.remove(o);
        o.traverse(n => {
            free(n.geometry);
            for (const m of Array.isArray(n.material) ? n.material : n.material ? [n.material] : []) { free(m.map); free(m); }
        });
    }
    wall = wallFill = null;
    poles = []; cloths = []; carried = []; canopies = []; beacons = [];
    masts.length = 0; owned.length = 0;
    built = false; builtId = null; builtAuthored = false;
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

/** The flag engine's clock now: the last snapshot's `now`, carried on by this page's own clock since it arrived. */
const engineNow = () => engineAt + (performance.now() - receivedAt);
/** How long a falling flag has been falling, in ms of the flag engine's clock. */
const fallingFor = f => Math.max(0, engineNow() - f.t0);

// --- The arena's edge and the stalemate's artillery: the wall's pulse and the one warning line ---
/** The warning line's text ('' hides it); `out`: the white-on-red form for a plane past the wall. */
function setCaution(text, out = false) {
    if (text === cautionText && out === cautionOut) return;
    cautionText = text; cautionOut = out;
    cautionEl.textContent = tr(text);
    cautionEl.hidden = !text;
    cautionEl.classList.toggle('ctf-caution-out', out);
}
/** Whole seconds until this plane reaches the wall on its present heading at its present speed: 1 … TURN_BACK_MAX (flying along it or away: the most). */
function secondsToWall() {
    _edge.set(0, 0, 1).applyQuaternion(plane.quaternion).multiplyScalar(state.speed * 60); // units a second
    const p = plane.position, { x: bx, z: bz } = arena.bounds;
    const to = (v, at, half) => (v > 1e-6 ? (half - at) / v : v < -1e-6 ? (-half - at) / v : Infinity);
    return Math.max(1, Math.min(TURN_BACK_MAX, Math.ceil(Math.min(to(_edge.x, p.x, bx), to(_edge.z, p.z, bz)))));
}
/** The carrier's artillery warning, or '' — only for a pilot who carries a flag in a stalemate, from ARTILLERY_WARN_MS before the first burst. */
function artilleryLine() {
    if (!stalemate || !flagsState?.some(f => f.state === 'carried' && f.by === `p${net.id}`)) return '';
    const ms = stalemate.next - engineNow();
    if (!shelled && ms > ARTILLERY_WARN_MS) return '';
    return tr`ARTILLERY — bring the flag home · next burst in ${Math.max(1, Math.ceil(ms / 1000))} s`;
}
/**
 * Per frame: the wall breathes, and the warning line says where this plane is — past the wall, in the caution band, or shelled.
 * Without a wall (a solid arena, D-04: the room's shell is the edge) the line has the artillery's warning only.
 */
function updateArena() {
    const playing = curMode().objective === 'ctf';
    if (wall) {
        wall.visible = playing;
        // The glow between the lattice's lines breathes (0.12 … 0.3); the lines, opaque in the texture, breathe with it (0.4 … 1)
        wallFill.opacity = (reducedMotion() ? WALL_PULSE.still : WALL_PULSE.mid + WALL_PULSE.swing * Math.sin(time * WALL_PULSE.rate)) / WALL_FILL;
    }
    if (!wall || arena?.solid) { setCaution(playing ? artilleryLine() : ''); return; }
    if (!playing) { setCaution(''); return; }
    // Held after a world swap (D-15; src/world/solidWorld.js): the plane still stands at the other world's coordinates until
    // the SPAWN places it, so no wall verdict and no warning is read off that pose
    if (roomHold()) { setCaution(''); return; }
    if (state._playerDown || state.isGameOver) { // down: the wall's verdict stays up until the respawn
        pastWall = false;
        setCaution(wallDown ? 'OUT OF BOUNDS' : '', wallDown);
        return;
    }
    const zone = zoneOf(arena, plane.position.x, plane.position.z);
    if (zone === 'out') {
        if (!pastWall) { // once per crossing: instant death here; the server's DOWN is the authority either way (T-04-08)
            pastWall = wallDown = true; wallHits++;
            damagePlayer(state.planeHP + 1, plane.position);
        }
        setCaution('OUT OF BOUNDS', true);
        return;
    }
    pastWall = wallDown = false;
    setCaution(zone === 'caution' ? tr`TURN BACK — ${secondsToWall()} s` : artilleryLine());
}

/**
 * The artillery just fired (FLAG flak: [{ key, p, n }], at most FLAK_MAX entries count): a burst a little above each shelled
 * carrier — where its plane is drawn on this screen, else where the server had it — and three puffs around it. Entries
 * that are not a pilot key and a finite point are skipped (they become positions: T-04-06).
 */
function drawFlak(list) {
    if (!built || !Array.isArray(list)) return;
    for (const e of list.slice(0, FLAK_MAX)) {
        if (!e || typeof e !== 'object' || typeof e.key !== 'string' || !KEY.test(e.key) || !Array.isArray(e.p) || e.p.length !== 3 || !e.p.every(Number.isFinite)) continue;
        const g = carrierGroup(e.key), turn = (Number.isFinite(e.n) ? e.n : bursts) * 2.4; // each burst a little further round than the last
        if (g) _edge.copy(g.position); else _edge.set(e.p[0], e.p[1], e.p[2]);
        const { x, y, z } = _edge;
        createExplosion(_edge.set(x, y + FLAK_UP, z), FLAK_SIZE);
        for (let k = 0; k < 3; k++) {
            const a = turn + k * Math.PI * 2 / 3;
            createExplosion(_edge.set(x + Math.cos(a) * PUFF_AT, y + (k - 1) * PUFF_AT / 2, z + Math.sin(a) * PUFF_AT), PUFF_SIZE);
        }
        bursts++;
        if (e.key === `p${net.id}`) shelled = true;
    }
}

/**
 * Per rendered frame: build once, wave the cloths, and put each flag where the server has it. src/mp/index.js calls it
 * after the other players' planes and the bots have moved this frame, so a carried flag never trails its carrier by a frame.
 */
export function updateCtf(rawDelta) {
    if (!started) return;
    if (curMode().objective !== 'ctf') { if (shown) hide(); return; } // another step of a rotation room: nothing of ours on screen
    if (!built) {
        if (!ready || !arena || !fits(arena.id, arena.authored === true)) return; // only in its own world: a page that refused a room is on the islands and draws no flag of it
        build();
    } else if (!shown) show();
    time += rawDelta;
    if (wall || cautionEl) updateArena();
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

/** Put everything away: no flag, no wall, no warning line, no ribbon, and the masts no longer solid (a step that is not capture the flag). */
function hide() {
    shown = false;
    for (const team of [0, 1]) {
        if (!cloths[team]) continue;
        cloths[team].visible = carried[team].visible = canopies[team].visible = beacons[team].visible = false;
        syncRibbon(team, null, null, 0); // the ribbon of a carrier is thrown away
        fallMs[team] = null;
    }
    if (wall) wall.visible = false;
    if (cautionEl) setCaution('');
    for (const mast of masts) { const i = obstacles.indexOf(mast); if (i >= 0) obstacles.splice(i, 1); }
}
/** The built poles are back on screen (a capture-the-flag step again): the masts are solid, the rest follows in this frame's update. */
function show() {
    shown = true;
    for (const mast of masts) if (mast && !obstacles.includes(mast)) obstacles.push(mast);
}
/**
 * Take the arena of the step in force (net.arena: WELCOME and MODE keep it current), and take apart what is built when it
 * no longer belongs: the page no longer shows its world, or the step names another arena. A step without an arena (TDM,
 * co-op) on the same world takes nothing apart: the islands' poles stay through it, hidden.
 */
function takeArena() {
    arena = cleanArena(net.arena);
    if (built && (!fits(builtId, builtAuthored) || (arena !== null && arena.id !== builtId))) dispose();
}
/** A switch of mode: forget what the last step knew (flags, stalemate, wall verdict, what was said), take the arena of the new one, put everything away. */
function reset() {
    takeArena();
    flagsState = null; stalemate = null; shelled = false; pastWall = wallDown = false;
    saidAt.clear();
    if (shown) hide();
}

/**
 * Take the server's flags (FLAG, WELCOME.ctf) if they are well-formed: one entry per team, a known state, a finite point.
 * A falling flag's numbers become positions every frame (T-04-06): the drop point a finite triple, the clocks, the speed
 * and the floor finite, the speed downwards, the floor not above the drop. Anything else and the whole message is ignored.
 * The snapshot's stalemate ({ since, next } on the engine's clock, or null) is taken with it. → whether it was taken.
 */
function apply(m) {
    const list = m?.flags;
    if (!Array.isArray(list) || list.length !== 2) return false;
    const next = [null, null];
    for (const f of list) {
        if (!f || typeof f !== 'object' || (f.team !== 0 && f.team !== 1) || next[f.team] || !STATES.includes(f.state)) return false;
        if (!Array.isArray(f.p) || f.p.length !== 3 || !f.p.every(Number.isFinite)) return false;
        const by = typeof f.by === 'string' && KEY.test(f.by) ? f.by : null;
        if (f.state === 'carried' && by === null) return false;
        const flag = { team: f.team, state: f.state, by: f.state === 'carried' ? by : null, p: [f.p[0], f.p[1], f.p[2]] };
        if (f.state === 'falling') {
            if (!Array.isArray(f.p0) || f.p0.length !== 3 || !f.p0.every(Number.isFinite) || ![f.t0, f.vy, f.floor, m.now].every(Number.isFinite) || !(f.vy < 0) || f.floor > f.p0[1]) return false;
            Object.assign(flag, { p0: [f.p0[0], f.p0[1], f.p0[2]], t0: f.t0, vy: f.vy, floor: f.floor });
        }
        next[f.team] = flag;
    }
    flagsState = next;
    if (Number.isFinite(m.now)) { engineAt = m.now; receivedAt = performance.now(); }
    const st = m.stalemate;
    stalemate = st && typeof st === 'object' && Number.isFinite(st.since) && Number.isFinite(st.next) ? { since: st.since, next: st.next } : null;
    if (!stalemate) shelled = false; // over: the next stalemate warns afresh
    return true;
}

/** A pilot's name from a flag key: this player, another player, a server bot — else 'a pilot'. */
function pilotName(by) {
    if (typeof by !== 'string' || !KEY.test(by)) return 'a pilot';
    if (/^p\d+$/.test(by)) {
        const id = Number(by.slice(1));
        return id === net.id ? net.name : net.peers.get(id)?.name ?? tr('a pilot');
    }
    return botName(by) ?? tr('a pilot');
}

/** Tell the player what happened to a flag (plain text only: names never reach the page as markup). */
function announce(ev) {
    if (!ev || typeof ev !== 'object' || !EVENTS.includes(ev.type) || (ev.team !== 0 && ev.team !== 1)) return;
    const me = ev.by === `p${net.id}`, name = pilotName(ev.by), say = (text, hl = false) => showNotification(text, hl, { local: true });
    if (ev.type === 'pickup') {
        if (me) say('⚑ You have the flag — bring it home', true);
        else if (ev.team === net.team) say(tr`⚠ ${name} took our flag!`, true);
        else say(tr`⚑ ${name} has the ${teamName(ev.team)} flag`);
    } else if (ev.type === 'catch') {
        if (me) say('⚑ You caught the flag — bring it home', true);
        else say(tr`⚑ ${name} caught the ${teamName(ev.team)} flag`, ev.team === net.team);
    } else if (ev.type === 'capture') { // ev.team: the team that scored
        if (me) say(tr`★ CAPTURE +${CTF_XP.capture}`, true);
        else say(tr`★ ${teamName(ev.team)} captures! ${name}`, true);
    } else if (ev.type === 'return') say(ev.reason === 'outside' ? '⚑ Flag returned — dropped out of bounds' : tr`⚑ ${teamName(ev.team)} flag returned`);
    else if (ev.type === 'landed') say(tr`⚑ The ${teamName(ev.team)} flag is on the ground`);
    else if (ev.team === net.team) say('⚑ Our flag is falling — fly through it to return it', true); // drop: it comes down on its parachute
    else say(tr`⚑ The ${teamName(ev.team)} flag is falling — catch it`);
}

/**
 * Minimap: each flag in its team's colour, for both teams alike — a square at its pole; a square that rides with its
 * carrier, under the carrier's name (D-02); a ring where it is coming down or lies.
 */
function radarBlips(blips) {
    if (!arena || !built || curMode().objective !== 'ctf') return; // not built: flags this page does not draw (an arena of another world) get no marker either
    for (const team of [0, 1]) {
        const f = flagsState?.[team] ?? null, state = f?.state ?? 'home', color = TEAMS[team].css;
        if (state === 'home') blips.push({ wx: arena.flags[team].x, wz: arena.flags[team].z, color, shape: 'square', label: tr`⚑ ${teamName(team)} flag` });
        else if (state === 'carried') {
            const at = carrierGroup(f.by)?.position ?? null;
            blips.push({ wx: at ? at.x : f.p[0], wz: at ? at.z : f.p[2], color, shape: 'square', label: `⚑ ${pilotName(f.by)}` });
        } else blips.push({ wx: f.p[0], wz: f.p[2], color, shape: 'ring', label: tr('Flag down') });
    }
}

/** The name a radio line is spoken under: a bot of that team on the roster, as the server named it — anything else is just 'WINGMAN'. */
const wingman = (by, team) => (typeof by === 'string' && botRoster().some(b => b.name === by && b.team === team) ? by : 'WINGMAN');

/**
 * RADIO from the server: a bot's line about the flags, as an id. Spoken from RADIO_LINES for this pilot's own team; of the
 * other team's lines only 'took' is news here — our flag is gone — and COMMAND says it. That and our own wingmen's 'lost'
 * are one piece of news: whichever arrives first is said. Unknown ids, teams that are none and pilots without a team: nothing.
 */
function onRadio(m) {
    if (!m || typeof m !== 'object' || typeof m.id !== 'string' || !RADIO_IDS.includes(m.id) || !Object.hasOwn(RADIO_LINES, m.id)) return;
    if ((m.team !== 0 && m.team !== 1) || (net.team !== 0 && net.team !== 1) || curMode().objective !== 'ctf') return;
    const ours = m.team === net.team;
    if (!ours && m.id !== 'took') return;
    const news = ours ? m.id : 'lost', now = performance.now();
    if (now - (saidAt.get(news) ?? -Infinity) < RADIO_GAP_MS) return;
    saidAt.set(news, now);
    const speaker = ours ? { name: wingman(m.by, m.team), role: 'Wingman', color: TEAMS[m.team].css } : COMMAND;
    radioLast = { name: speaker.name, role: speaker.role, text: ours ? RADIO_LINES[m.id] : ENEMY_TOOK };
    radioSaid++;
    radioSay(speaker, radioLast.text);
}

/** FLAG from the server: where both flags are now, what just happened to one of them, and the artillery's bursts if it fired. */
function onFlag(m) {
    if (curMode().objective !== 'ctf') return; // the FLAG reset that comes just before a switch to capture the flag belongs to the old step; the one after MODE is taken
    if (apply(m)) drawFlak(m.flak);
    announce(m?.ev);
}

/** Draw the flags once the world exists and the server has said where they stand; follow them from then on (updateCtf). */
export function startCtf() {
    started = true;
    onHook('worldReady', () => { ready = true; });
    onHook('radarBlips', radarBlips);
    // WELCOME — also the one after a reconnect, which can name another step than the one the page left (no MODE comes with it)
    onNet('online', m => { takeArena(); if (m.ctf && curMode().objective === 'ctf') apply(m.ctf); });
    onModeChange(reset);
    onPark(() => { if (shown) hide(); }); // the masts leave `obstacles` by this module's hand before a room's park moves that array
    onNet(MSG.FLAG, onFlag);
    onNet(MSG.RADIO, onRadio);
    onNet(MSG.DOWN, m => { if (m?.id === net.id && m.wall === true) wallDown = true; }); // the server's word: the warning line says why
}

/** For tests: a FLAG message handled exactly as one from the server. */
export function _ctfApply(m) { onFlag(m); }
/** For tests: a RADIO message handled exactly as one from the server. */
export function _ctfRadio(m) { onRadio(m); }

/** For tests and debugging: what is drawn, whose it is and what the server last said (canopyY: the parachute's height on screen, LIFT over the flag's point). */
export const _ctfDebug = () => ({ built, arenaId: builtId, solid: !!arena?.solid, flags: flagsState, bigVisible: cloths.map(c => c.visible), carriedVisible: carried.map(c => c.visible),
    carriedAt: carried.map(c => c.position.toArray().map(v => +v.toFixed(2))), poles: poles.map(p => ({ ...p })),
    canopyVisible: canopies.map(c => c.visible), canopyY: canopies.map(c => +c.position.y.toFixed(2)), fallMs: [...fallMs],
    beaconVisible: beacons.map(b => b.visible), trailFor: ribbons.map(r => r?.by ?? null), trailPoints: ribbons.map(r => r?.count ?? 0),
    wallBuilt: !!wall, wall: wall ? { visible: wall.visible, opacity: +(wallFill.opacity * WALL_FILL).toFixed(3), panes: wall.children.filter(o => o.isMesh).map(o => [o.position.x, o.position.z, o.geometry.parameters.width]) } : null,
    caution: cautionText, cautionOut, wallHits, bursts, stalemate, shelled, radio: { said: radioSaid, last: radioLast },
    // The masts: where they stand, and how many of them are in `obstacles` right now (by identity)
    masts: masts.map(m => (m ? [m.position.x, +m.position.y.toFixed(2), m.position.z] : null)), mastsSolid: masts.filter(m => m && obstacles.includes(m)).length,
    // What of this module is in the scene — read from the scene, not from the module's own lists: one arena id per object
    drawn: scene.children.filter(o => o.userData.ctf).map(o => o.userData.ctf) });
