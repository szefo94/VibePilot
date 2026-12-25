/**
 * What happens on the frozen pond, apart from the order it happens in (pond.js) and what the pike does when it is about him (pondPike.js).
 *
 *   createSite()        → site
 *     powder            the snow on the ice (sim/ice.js); a mesh follows it
 *     lanterns          [{ x, z, thick, lit, k }]: thick: how much still lies on it; onLit(l) when the light is out again
 *     fish              the pike under the ice (makeFish): { m, x, z, y, heading, dive(on), goes(x, z, v, dt), at }; `calm`: he swims about by himself; `prowls`: he bumps from below now and then
 *     line              the cord behind him with the float at its end: { ends: 'swims' | 'lies', tip }
 *     puck              { x, z, vx, vz, on, drop() } · onGoal() · goals
 *     flock             the penguins (makePenguin); guards(n): so many before the goal · joins(): they are on his side now
 *     unstuck           where the puck was when it had to be dropped again, for the tests
 *     boulders          [{ x, z, whole, breaks() }] · hole: 0 … 1 how far the ice is open in the middle, wants: what it goes to · freshens(k)
 *     hits              how often something has hit the hovercraft
 *     say(key, …)       a banner, once
 *   puffs(x, y, z, n, v, color)      snow in the air · bump(x, z, r, up)    a blow from below: is he there, he flies → true
 */
import { _playPond } from '../../audio.js';
import { groundLevel } from '../../config.js';
import { scene } from '../../core/scene.js';
import { GLOW, PUFF, RING, emit, sparkle } from '../../effects/particles.js';
import { addShake } from '../../effects/shake.js';
import { rig } from '../../player/vehicles/hovercraft.js';
import { away, inJet, keepIn, slide } from '../../sim/ice.js';
import { canvasTexture, glows, speckle, stream } from '../../world/roomKit.js';
import { banner } from '../hud.js';
import { heapMesh } from './heapMesh.js';
import { clearLobs, stepLobs, warn } from './lobs.js';
import { ice, onlyAbove } from './pondLook.js';
import { BOULDERS, FACE_OFF, FLOAT, GOAL, HEAP, HOLE, JETTY, LANTERNS, POND, POST, STONE, inHole, newPowder, onIce } from './pondMap.js';
import * as M from './pondModels.js';
import { clamp01, ease, near, rnd } from './spaceKit.js';

const F = groundLevel, TAU = Math.PI * 2, GOLD = [1, 0.85, 0.4], SNOW = [0.95, 0.97, 1], WET = [0.7, 0.86, 1], _a = new THREE.Vector3();
/** The puck: how wide, what it keeps of its speed, how fast at most, how hard the jet blows it, how much faster than the bumper it flies off. */
export const PUCK = Object.freeze({ r: 13, keeps: 0.991, most: 8.5, blown: 0.12, off: 1.15, rim: 34 });
/** A penguin: how far he reaches, how fast he waddles, how hard he hits the puck and how long until the next time; how long he lies there once he is blown over; how long he can hold out against the jet, and from when on he has no hand free for the puck. */
export const PENGUIN = Object.freeze({ r: 15, pace: 1.5, kick: 4.8, every: 42, lies: 210, blown: 0.22, felt: 0.14, braces: 20, busy: 4 });
/** A blow from below: how wide, how long the warning, how high it throws him; how often in the first two stages. */
export const BUMP = Object.freeze({ r: 58, warn: 86, up: 3.6, every: 760 });
export const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), turn = (from, to, most) => from + Math.max(-most, Math.min(most, wrap(to - from))), far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const puffs = (x, y, z, n, v, color = SNOW, more = {}) => { for (let i = 0; i < n; i++) emit(PUFF, x + rnd(-8, 8), F + y + rnd(0, 6), z + rnd(-8, 8), { vx: rnd(-v, v), vy: rnd(8, v), vz: rnd(-v, v), life: rnd(0.5, 1.1), s0: 3, s1: 10, color, a: 0.8, drag: 1, g: 50, ...more }); };
export const splash = (x, z, n = 26, v = 120) => { _playPond('splash'); puffs(x, 2, z, n, v, WET, { g: 190 }); for (let i = 0; i < n; i++) emit(PUFF, x + rnd(-16, 16), F + 2, z + rnd(-16, 16), { vx: rnd(-v, v) * 0.5, vy: rnd(v * 0.6, v * 1.7), vz: rnd(-v, v) * 0.5, life: rnd(0.7, 1.2), s0: 3, s1: 8, color: WET, a: 0.8, g: 230 }); emit(RING, x, F + 2, z, { life: 0.9, s0: 10, s1: 90, color: WET, a: 0.7 }); };
const NET = [{ x: GOAL.x, z: -GOAL.half - 5, r: 5 }, { x: GOAL.x, z: GOAL.half + 5, r: 5 }];

/** Everything flat or solid that slides keeps to the pond. */
export function keepOn(o, r, stones = null, back = 0.5) {
    let hit = keepIn(o, POND, r, back); hit = Math.max(hit, away(o, POST.x, POST.z, POST.r + r, back)); for (const n of NET) hit = Math.max(hit, away(o, n.x, n.z, n.r + r, back));
    if (Math.abs(o.x - JETTY.x) < JETTY.w / 2 + r && o.z < JETTY.z + JETTY.d / 2 + r) { if (o.x - JETTY.x > JETTY.w / 2 - 6) { o.x = JETTY.x + JETTY.w / 2 + r; o.vx = Math.abs(o.vx) * back; } else if (JETTY.x - o.x > JETTY.w / 2 - 6) { o.x = JETTY.x - JETTY.w / 2 - r; o.vx = -Math.abs(o.vx) * back; } else { o.z = JETTY.z + JETTY.d / 2 + r; o.vz = Math.abs(o.vz) * back; } }
    if (stones) for (const b of stones) if (b.whole) hit = Math.max(hit, away(o, b.x, b.z, STONE.r - 4 + r, back)); return hit;
}

// --- Snow -------------------------------------------------------------------------------------------------------------------------------------------
function powderMesh(powder) {
    const map = canvasTexture(256, 256, (c, w, q) => { const r = stream(4); c.fillStyle = '#f7f9fd'; c.fillRect(0, 0, w, q); speckle(c, w, q, r, 1500, ['rgba(180,198,228,0.22)', 'rgba(255,255,255,0.9)', 'rgba(205,216,238,0.25)'], 0.6, 2.4); }, [1, 1]);
    const drawn = heapMesh(powder, { map, look: { roughness: 0.94, emissive: 0x10162a }, lift: y => y - 0.8, color(i, y, hollow, out) { const q = 0.86 - 0.2 * Math.max(0, hollow) + 0.1 * Math.max(0, -hollow); out[0] = q * 0.95; out[1] = q * 0.98; out[2] = q * 1.04; } });
    // Where there is no snow one looks through the ice: nothing of the mesh is drawn below it
    onlyAbove(drawn.mesh.material);
    drawn.mesh.castShadow = false; return drawn;
}

// --- Lanterns -----------------------------------------------------------------------------------------------------------------------------------------
function makeLantern(site, { x, z }, i) {
    const m = M.lantern(); m.root.position.set(x, F - 24, z); m.root.rotation.y = i; scene.add(m.root); let t = i * 40, look = i * 3; const glow = glows([{ at: [0, 1.4, 0], w: 440, h: 440, color: 0xffb050, k: 0.42, rx: -Math.PI / 2 }]); glow.position.set(x, 0, z); glow.material.opacity = 0; glow.renderOrder = 2; scene.add(glow); m.light(0);
    const me = { x, z, i, lit: false, k: 0, thick: 20, reach: 215,
        lights(quiet = false) { if (me.lit) return; me.lit = true; site.powder.melt(x, z, 96, 1); if (quiet) return; _playPond('lit'); sparkle(_a.set(x, F + 24, z), GOLD, 26); puffs(x, 6, z, 16, 80); site.onLit?.(me); },
        step(dt) {
            t += dt; if (!me.lit) { if ((look -= dt) <= 0) { look = 9; me.thick = site.powder.mean(x, z, HEAP.bare); if (me.thick < HEAP.thin) me.lights(); } if (me.thick < 12 && Math.random() < 0.03 * dt) emit(GLOW, x + rnd(-10, 10), F + 6, z + rnd(-10, 10), { vy: 14, life: 0.8, s0: 3, s1: 1, color: GOLD, a: 0.8 }); }
            me.k = near(me.k, me.lit ? 1 : 0, 0.014 * dt); const v = ice.lamps[i]; v.set(x, z, me.reach * ease(me.k)); m.light(me.k * (0.92 + 0.08 * Math.sin(t * 0.3)), t); glow.material.opacity = me.k * (0.9 + 0.1 * Math.sin(t * 0.17)); m.root.position.y = F - 24 + 8 * ease(me.k);
        } };
    return me;
}

// --- The pike under the ice ---------------------------------------------------------------------------------------------------------------------------
function makeFish(site) {
    const m = M.pike(), blob = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: canvasTexture(256, 128, (c, w, h) => { c.clearRect(0, 0, w, h); c.filter = 'blur(6px)'; c.fillStyle = '#04101e'; c.beginPath(); c.ellipse(w * 0.55, h / 2, w * 0.34, h * 0.2, 0, 0, TAU); c.fill(); c.beginPath(); c.moveTo(w * 0.26, h / 2); c.lineTo(w * 0.06, h * 0.22); c.lineTo(w * 0.12, h / 2); c.lineTo(w * 0.06, h * 0.78); c.fill(); }), transparent: true, opacity: 0.4, depthWrite: false }));
    blob.renderOrder = 2; blob.userData.noHit = true; scene.add(m.root, blob); let t = 0, way = 0, next = BUMP.every * 0.6, strike = null;
    const me = { m, x: 200, z: 180, y: -44, heading: 2, v: 0, calm: true, prowls: false, under: true, at: _a.clone(), pose: null, strikes: 0,
        /** Ahead to (gx, gz): he turns as he swims → how far it is still. */
        goes(gx, gz, v, dt, nimble = 0.03) { const dx = gx - me.x, dz = gz - me.z, d = Math.hypot(dx, dz); me.v = near(me.v, d > 20 ? v : 0, 0.05 * dt); me.heading = turn(me.heading, Math.atan2(dx, dz), nimble * dt * Math.min(1, d / 40)); me.x += Math.sin(me.heading) * me.v * dt; me.z += Math.cos(me.heading) * me.v * dt; return d; },
        step(dt) {
            t += dt; if (me.calm) {
                if (strike) { strike.t -= dt; me.goes(strike.x, strike.z, 4.2, dt, 0.08); if (strike.t < 14) me.y = near(me.y, -20, 2 * dt); if (strike.t <= 0) { const { x, z } = strike; strike = null; me.y = -34; site.bump(x, z, BUMP.r, BUMP.up); } }
                else { way += 0.0042 * dt; me.y = near(me.y, -44, 0.6 * dt); const q = 0.62 + 0.2 * Math.sin(way * 2.3); me.goes(Math.sin(way) * POND.a * q, Math.cos(way * 1.31) * POND.b * q, 2.5, dt); if (me.prowls && (next -= dt) <= 0 && rig.t.y < 1 && onIce(rig.t.x, rig.t.z) < 0.85) { next = BUMP.every * rnd(0.85, 1.3); const x = rig.t.x + rig.t.vx * 40, z = rig.t.z + rig.t.vz * 40; strike = { x, z, t: BUMP.warn }; warn(x, z, BUMP.r, BUMP.warn, 0x3a6ab0); _playPond('hum'); site.onStrike?.(); } }
            }
            m.root.visible = me.under || !!me.pose; if (me.under) { m.root.position.set(me.x, F + me.y, me.z); m.root.rotation.set(0, me.heading, 0.05 * Math.sin(t * 0.05)); m.pose(t, { swim: 0.5 + 0.2 * me.v, jaw: 0.12 + 0.1 * Math.sin(t * 0.04), cross: 0.9, ...me.pose }); }
            blob.visible = me.under; const s = 1.12 + (me.y + 44) * 0.006; blob.scale.set(PIKE_LONG * s, 1, 110 * s); blob.position.set(me.x, F + 0.7, me.z); blob.rotation.y = me.heading - Math.PI / 2; blob.material.opacity = near(blob.material.opacity, site.hole > 0.2 && inHole(me.x, me.z, 0.9) ? 0 : 0.46 + 0.16 * clamp01((me.y + 44) / 24), 0.02 * dt); me.at.set(me.x, F, me.z);
        } };
    return me;
}
const PIKE_LONG = M.PIKE.long;

/** The cord that trails behind him: every point follows the one before it. */
function makeLine(site) {
    const N = 22, GAP = 13, cord = M.rope(N, 0.9), bob = M.float(), pts = Array.from({ length: N }, () => new THREE.Vector3(200, F - 20, 180)); scene.add(cord.mesh, bob); let t = 0;
    const me = { ends: 'swims', tip: pts[N - 1], pts, cord, bob, path: null,
        step(dt) {
            t += dt; if (me.path) { me.path(pts, dt); cord.set(pts); return; } site.fish.m.root.updateMatrixWorld(true); site.fish.m.mouth(pts[0]); const low = site.fish.under ? F - 16 : F + 3;
            for (let i = 1; i < N; i++) { const a = pts[i - 1], b = pts[i], dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || 1; if (d > GAP) { b.x = a.x + dx / d * GAP; b.z = a.z + dz / d * GAP; } b.y = near(b.y, low + (i === N - 1 ? 5 : 0), 1.2 * dt); }
            cord.set(pts); bob.position.copy(me.tip).y += site.fish.under ? -4 + Math.sin(t * 0.08) : 6; bob.rotation.set(0.2 * Math.sin(t * 0.06), 0, 0.2 * Math.cos(t * 0.05));
        } };
    return me;
}

// --- The puck -------------------------------------------------------------------------------------------------------------------------------------------
function makePuck(site) {
    const m = M.puck(); m.visible = false; scene.add(m); let drop = 0, knock = 0, still = 0;
    const me = { x: FACE_OFF.x, z: FACE_OFF.z, vx: 0, vz: 0, on: false, m,
        drop() { Object.assign(me, FACE_OFF, { vx: 0, vz: 0, on: true }); drop = 44; still = 0; m.visible = true; }, gone() { me.on = false; },
        hit(vx, vz) { me.vx = vx; me.vz = vz; if (knock <= 0) { knock = 8; _playPond('puck'); } },
        step(dt) {
            if (!m.visible) return; knock -= dt; if (drop > 0) { drop -= dt; m.position.set(me.x, F + Math.max(0, drop) * 3, me.z); if (drop <= 0) { _playPond('puck'); puffs(me.x, 4, me.z, 5, 30); } return; }
            if (rig.jet && me.on) { const s = inJet(rig.jet, me.x, me.z); if (s) { me.vx += rig.jet.dx * s * PUCK.blown * dt; me.vz += rig.jet.dz * s * PUCK.blown * dt; } }
            if (me.on && rig.t.y < 8) meets(); const v = Math.hypot(me.vx, me.vz); if (v > PUCK.most) { me.vx *= PUCK.most / v; me.vz *= PUCK.most / v; }
            const was = me.x; slide(me, PUCK.keeps, dt); if (keepOn(me, PUCK.r, site.boulders, 0.7) > 0.8 && knock <= 0) { knock = 8; _playPond('puck'); }
            // It never comes to lie by the shore, where nobody gets behind it
            const k = onIce(me.x, me.z); if (k > 0.86 && v < 1.4) { me.vx -= me.x / POND.a * 0.03 * dt; me.vz -= me.z / POND.b * 0.03 * dt; }
            if (Math.abs(me.z) < GOAL.half && me.x > GOAL.x - 2) { if (me.x > GOAL.x + GOAL.deep - PUCK.r) { me.x = GOAL.x + GOAL.deep - PUCK.r; me.vx *= -0.2; me.vz *= 0.5; } if (me.on && was < GOAL.x + GOAL.deep && me.x > GOAL.x + 6) { me.on = false; site.onGoal?.(); } }
            else if (me.x > GOAL.x - PUCK.r && me.x < GOAL.x + GOAL.deep + PUCK.r && Math.abs(me.z) < GOAL.half + 5 + PUCK.r) { if (me.x > GOAL.x + GOAL.deep / 2) { me.x = GOAL.x + GOAL.deep + PUCK.r; me.vx = Math.abs(me.vx) * 0.6; } } // (from behind there is a net)
            still = me.on && v < 0.05 && k > 0.93 ? still + dt : 0; if (still > 400) me.drop(); m.position.set(me.x, F, me.z); m.rotation.y += v * 0.04 * dt;
        } };
    /** The bumper: what he runs into flies off, a little faster than he comes and a little towards his middle. */
    function meets() {
        const { t } = rig, s = Math.sin(t.heading), c = Math.cos(t.heading), dx = me.x - t.x, dz = me.z - t.z, f = dx * s + dz * c, u = -dx * c + dz * s, X = 30 + PUCK.r, Z = 46 + PUCK.r; if (Math.abs(u) > X || Math.abs(f) > Z) return;
        const front = Z - Math.abs(f) < X - Math.abs(u) + 8, q = Math.sign(front ? f : u) || 1, nx = front ? s * q : -c * q, nz = front ? c * q : s * q, push = front ? Z - Math.abs(f) : X - Math.abs(u); me.x += nx * push; me.z += nz * push;
        const rel = (t.vx - me.vx) * nx + (t.vz - me.vz) * nz; if (rel <= 0) return; const v = rel * PUCK.off + 0.15; me.vx += nx * v; me.vz += nz * v; if (front) { const aside = -u * 0.012; me.vx += -c * aside; me.vz += s * aside; } if (rel > 0.7 && knock <= 0) { knock = 10; _playPond('puck'); puffs(me.x, 4, me.z, 4, 40); }
    }
    return me;
}

// --- Penguins ---------------------------------------------------------------------------------------------------------------------------------------------
function makePenguin(site, i, home) {
    const m = M.penguin(i); m.root.position.set(home.x, F, home.z); scene.add(m.root); let t = i * 37, hop = i, yaw = -Math.PI / 2, lie = 0, down = 0, kick = 0, rest = 0, cheer = 0, spin = 0, wind = 0;
    const me = { i, m, x: home.x, z: home.z, vx: 0, vz: 0, home, post: null, face: null, plays: false, friend: false, get stands() { return down <= 0; }, get there() { const p = me.post ?? home; return down <= 0 && Math.hypot(p.x - me.x, p.z - me.z) < 12; },
        cheers(frames) { cheer = frames; }, falls(vx, vz) { if (down <= 0) { _playPond(i % 2 ? 'giggle' : 'oh'); site.onFall?.(me); } down = PENGUIN.lies; me.vx += vx; me.vz += vz; spin = rnd(-0.16, 0.16); },
        step(dt) {
            t += dt; kick = near(kick, 0, 0.06 * dt); rest -= dt; cheer = Math.max(0, cheer - dt); const { puck } = site;
            const s = !me.friend && rig.jet ? inJet(rig.jet, me.x, me.z) : 0; wind = Math.max(0, wind + (s > PENGUIN.felt ? s * 1.6 : -0.5) * dt); if (s > PENGUIN.felt) { const { dx, dz } = rig.jet; if (down <= 0 && wind > PENGUIN.braces) { wind = 0; me.falls(dx * 1.5, dz * 1.5); } if (down <= 0) { me.x += dx * s * 0.8 * dt; me.z += dz * s * 0.8 * dt; } else { down = Math.max(down, PENGUIN.lies * 0.6); me.vx += dx * s * PENGUIN.blown * dt; me.vz += dz * s * PENGUIN.blown * dt; } }
            if (down > 0) { down -= dt; slide(me, 0.975, dt); yaw += spin * Math.min(1, Math.hypot(me.vx, me.vz) * 0.4) * dt; if (Math.random() < 0.1 * Math.hypot(me.vx, me.vz) * dt) puffs(me.x, 2, me.z, 1, 14); if (down <= 0) { me.vx = me.vz = 0; hop += 1; } }
            else {
                let to = me.post ?? home, pace = PENGUIN.pace * (me.friend ? 1.5 : 1);
                if (me.plays && puck.on) { // all of them side by side between the puck and the goal
                    const mates = site.flock.filter(o => o.plays && o.stands), k = mates.indexOf(me) - (mates.length - 1) / 2, near_ = clamp01((puck.x - 120) / 380), mid = puck.z * (0.4 + 0.45 * near_), wide = 26; to = { x: GOAL.x - 34 - 26 * near_ - 5 * Math.abs(k), z: Math.max(-GOAL.half - 26, Math.min(GOAL.half + 26, mid)) + k * wide };
                    const d = far(me, puck); if (d < 74 && rest <= 0) { to = puck; pace *= 1.25; } if (d < PENGUIN.r + PUCK.r + 5 && rest <= 0 && wind < PENGUIN.busy) { rest = PENGUIN.every; kick = 1; const a = -Math.PI / 2 + rnd(-0.75, 0.75), v = PENGUIN.kick * rnd(0.75, 1.1), hard = Math.hypot(puck.vx, puck.vz); if (hard > 6.4) me.falls(puck.vx * 0.4, puck.vz * 0.4); puck.hit(Math.sin(a) * v, Math.cos(a) * v); }
                }
                const dx = to.x - me.x, dz = to.z - me.z, d = Math.hypot(dx, dz), look = me.plays ? puck : me.face ?? rig.t; if (d > 5) { const v = Math.min(d, pace * dt); me.x += dx / d * v; me.z += dz / d * v; hop += 0.19 * pace * dt; } yaw = turn(yaw, d > 60 ? Math.atan2(dx, dz) : Math.atan2(look.x - me.x, look.z - me.z), 0.12 * dt);
            }
            // Out of the way of the hovercraft; whoever does not manage is bowled over
            const d = far(rig.t, me), v = Math.hypot(rig.t.vx, rig.t.vz); if (d < 52 && rig.t.y < 10) { const nx = (me.x - rig.t.x) / (d || 1), nz = (me.z - rig.t.z) / (d || 1); if (v > 1.3 && !me.friend) me.falls(nx * v * 0.7, nz * v * 0.7); me.x += nx * (52 - d) * 0.4; me.z += nz * (52 - d) * 0.4; }
            const o = { x: me.x, z: me.z, vx: me.vx, vz: me.vz }; if (onIce(home.x, home.z) < 1) keepOn(o, PENGUIN.r, site.boulders); if (site.hole > 0.5 && inHole(o.x, o.z, 1.06)) { const k = 1.06 / (Math.hypot((o.x - HOLE.x) / HOLE.a, (o.z - HOLE.z) / HOLE.b) || 1); o.x = HOLE.x + (o.x - HOLE.x) * k; o.z = HOLE.z + (o.z - HOLE.z) * k; } Object.assign(me, o);
            lie = near(lie, down > 0 ? 1 : 0, 0.09 * dt); m.root.position.set(me.x, F + (cheer > 0 ? Math.abs(Math.sin(t * 0.2)) * 15 : 0), me.z); m.root.rotation.y = yaw; m.pose(t, { hop, lie, kick, lean: Math.min(1, wind / PENGUIN.braces) * (1 - lie), wave: cheer > 0 ? 1 : 0 });
        } };
    return me;
}

// --- Boulders, the hole, all of it ----------------------------------------------------------------------------------------------------------------------
function makeBoulder(site, { x, z }, i) {
    const m = M.boulder(i), bits = M.rubble(); m.position.set(x, F, z); m.rotation.y = i * 2; bits.position.set(x, F, z); bits.visible = false; bits.receiveShadow = m.receiveShadow = true; scene.add(m, bits); let t = 0;
    const me = { x, z, i, whole: true, breaks() { me.whole = false; m.visible = false; bits.visible = true; t = 60; }, step(dt) { if (t <= 0) return; t -= dt; bits.position.y = F + Math.max(0, Math.sin(t / 60 * Math.PI)) * 30; bits.scale.setScalar(1 + 0.25 * (1 - t / 60)); } }; return me;
}
function makeHole(site) {
    const wave = canvasTexture(512, 512, (c, w, h) => { const r = stream(12); c.fillStyle = '#1b5472'; c.fillRect(0, 0, w, h); for (let i = 0; i < 260; i++) { c.strokeStyle = `rgba(${i % 2 ? '130,200,226' : '8,40,64'},${r(0.12, 0.4)})`; c.lineWidth = r(2, 7); const x = r(0, w), y = r(0, h), q = r(20, 90); c.beginPath(); c.moveTo(x - q, y); c.quadraticCurveTo(x, y + r(-16, 16), x + q, y); c.stroke(); } }, [3, 2.4]);
    const top = new THREE.Mesh(new THREE.PlaneGeometry(HOLE.a * 2.12, HOLE.b * 2.12, 20, 16).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: wave, roughness: 0.12, metalness: 0.1, transparent: true, opacity: 0.86, emissive: 0x0a2a3c })); top.position.set(HOLE.x, F - 7, HOLE.z); top.visible = false; top.userData.noHit = true; scene.add(top);
    const floes = Array.from({ length: 15 }, (_, i) => { const a = i / 15 * TAU + 0.2, q = i % 3 ? 0.88 : 0.7, m = M.floe(i); m.visible = false; scene.add(m); return { m, x: HOLE.x + Math.sin(a) * HOLE.a * q, z: HOLE.z + Math.cos(a) * HOLE.b * q, a }; }); let t = 0;
    return { step(dt) {
        t += dt; site.hole = near(site.hole, site.wants, (site.wants ? 0.045 : 0.02) * dt); ice.hole.value = site.hole; const on = site.hole > 0.02; top.visible = on; wave.offset.set(0.02 * Math.sin(t * 0.01), t * 0.0004); top.position.y = F - 7 + Math.sin(t * 0.05);
        for (const f of floes) { f.m.visible = on && site.fresh < 0.5; const d = far(rig.t, f); if (d < 70) { f.x += (f.x - rig.t.x) / (d || 1) * 0.5 * dt; f.z += (f.z - rig.t.z) / (d || 1) * 0.5 * dt; const k = Math.hypot((f.x - HOLE.x) / HOLE.a, (f.z - HOLE.z) / HOLE.b); if (k > 0.9) { f.x = HOLE.x + (f.x - HOLE.x) * 0.9 / k; f.z = HOLE.z + (f.z - HOLE.z) * 0.9 / k; } } f.m.position.set(f.x, F - 5 + Math.sin(t * 0.05 + f.a * 3) * 1.4, f.z); f.m.rotation.set(0.07 * Math.sin(t * 0.04 + f.a), f.a + 0.1 * Math.sin(t * 0.01), 0.07 * Math.cos(t * 0.05 + f.a)); }
        site.fresh = near(site.fresh, site.freezes ? 1 : 0, 0.007 * dt); ice.fresh.value = site.fresh;
    } };
}

/** Where they wait before the match: on the bench side of the goal; in the match: before it. */
const HOMES = [[610, 190], [640, 150], [596, 236], [654, 108], [566, 270]].map(([x, z]) => ({ x, z }));
export function createSite() {
    const powder = newPowder(), told = {}; let odd = 0; const site = { powder, hits: 0, goals: 0, hole: 0, wants: 0, fresh: 0, freezes: false,
        say(key, ...line) { if (!told[key]) { told[key] = true; banner(...line); } },
        /** He has hit the ice from below: cracks, splinters, and whoever is over it flies. */
        bump(x, z, r, up) { cracks(x, z, r); _playPond('boom'); addShake(0.35); puffs(x, 4, z, 20, 120); emit(RING, x, F + 3, z, { life: 0.7, s0: 10, s1: r * 1.5, color: SNOW, a: 0.8 }); const d = Math.hypot(rig.t.x - x, rig.t.z - z); if (d > r || rig.t.y > 8) return false; site.hits++; const k = d > 1 ? 1 / d : 0; rig.toss(up, (rig.t.x - x) * k * 1.5, (rig.t.z - z) * k * 1.5, rnd(-1, 1) > 0 ? 0.06 : -0.06); _playPond('boing'); return true; },
        /** So many of them are in the match; the others watch. */
        guards(n) { site.flock.forEach((o, i) => { o.plays = i < n; }); }, joins() { for (const o of site.flock) { o.plays = false; o.friend = true; } },
    };
    const marks = []; function cracks(x, z, r) { const m = marks.length < 7 ? M.crack() : marks.shift().m; m.position.set(x, F + 0.9, z); m.scale.setScalar(r * 1.15); m.rotation.y = rnd(0, TAU); scene.add(m); marks.push({ m, t: 0 }); }
    const drawn = powderMesh(powder); powder.clean(); rig.pond = POND; rig.under = (x, z) => { let y = powder.height(x, z) * 0.35; for (const b of site.boulders) if (b.whole) { const d = Math.hypot(x - b.x, z - b.z); if (d < STONE.r + 26) y = Math.max(y, STONE.h * Math.min(1, (STONE.r + 26 - d) / 26)); } return y; };
    site.boulders = BOULDERS.map((b, i) => makeBoulder(site, b, i)); site.lanterns = LANTERNS.map((l, i) => makeLantern(site, l, i)); site.fish = makeFish(site); site.line = makeLine(site); site.puck = makePuck(site); site.flock = HOMES.map((h, i) => makePenguin(site, i, h)); const hole = makeHole(site); site.float = FLOAT;
    site.step = dt => {
        if (rig.jet) { const n = powder.blow(rig.jet, dt); if (n > 5) for (let i = 0; i < 4; i++) if (Math.random() < Math.min(0.9, n / 60) * dt) { const q = rnd(30, rig.jet.reach * 0.8), a = rnd(-0.4, 0.4) * q * 0.7, { dx, dz, x, z } = rig.jet; emit(PUFF, x + dx * q + dz * a, F + rnd(3, 14), z + dz * q - dx * a, { vx: dx * 190 + rnd(-30, 30), vy: rnd(18, 60), vz: dz * 190 + rnd(-30, 30), life: rnd(0.6, 1.1), s0: 4, s1: 18, color: SNOW, a: 0.8, drag: 1.1, g: 40 }); } }
        stepLobs(dt); for (const l of site.lanterns) l.step(dt); for (const b of site.boulders) b.step(dt); hole.step(dt); site.fish.step(dt); site.line.step(dt); site.puck.step(dt); for (const o of site.flock) o.step(dt);
        for (const c of marks) { c.t += dt; c.m.material.opacity = Math.max(0, 0.95 - c.t / 900); c.m.visible = c.t < 850 && !(site.hole > 0.5 && inHole(c.m.position.x, c.m.position.z, 1.1)); }
        if (site.hole > 0.1 && site.hole < 1) powder.melt(0, 0, (x, z) => inHole(x, z, site.hole * 1.06), 1);
        if (Math.random() < 0.35 * dt) emit(PUFF, rig.t.x + rnd(-420, 420), F + rnd(60, 260), rig.t.z + rnd(-200, 520), { vx: rnd(-14, 6), vy: -26, vz: rnd(-8, 8), life: 4, s0: 1.5, s1: 1.7, color: [1, 1, 1], a: 0.85 });
        if ((odd = !odd)) { const d = powder.dirty; if (d) { drawn.draw(d.b0, d.b1); powder.clean(); } }
    };
    site.end = () => clearLobs(); return site;
}
