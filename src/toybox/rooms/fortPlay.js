/**
 * What happens in the living room, apart from the order it happens in (fort.js): the rocket on its pad, the television, the cat,
 * the Martians, and Titan.
 *
 *   createFort(scene)      → fort
 *     fort.step(s)         `s` seconds of the mission
 *     fort.items           the rocket's three pieces as cargo (triggers.js): tube, can, hat; items[1] hangs on the balloon until pop()
 *     fort.put(i)          piece i drops from where it is onto the stack; placed: how many are there; top: the stack's height
 *     fort.show(mode, n)   what the television shows: 'off', 'count' with a number, 'snow', 'face'
 *     fort.pull            how many Martians tug at the rocket now
 *     fort.launch()        it goes up, drops its tube, knocks the box down and ends in the paper lantern: `flight` 0 … 1, `fallen` the box is down
 *     fort.fuse            the fuse as a curve, from the rocket (0) to where it is lit (1)
 *     fort.dive(at)        it breaks loose from the lantern and strikes `at()`; struck: it has
 *     fort.settle()        all that comes before the boss is over (the tests skip there)
 *     fort.blocks(p, r)    is p in the standing rocket, in the box, or under the cat's paw?
 *   spawnMartians(fort, list)   out of the screen, one after the other: hops to the rocket, tugs, and shoots suction darts
 *   spawnTitan(fort)       the boss: { unit, fight, tick(dt), … } as bosses.js asks of one (fight: phases.js)
 *        doors     he opens his chest to shoot: only then, and from in front, can he be hurt
 *        aerial    the television steers him: his fists fly. Shoot the aerial off his head
 *        rocket    blind he marches to and fro: when he stops under the lantern, bring the rocket down on him
 *        works     torn open, he spins and throws cogs
 * Every height is measured from the floor.
 */
import { playBeamHum, playBossRoar, playGlass, playScreech, _playKeyClick, _playMissileLaunch } from '../../audio.js';
import { damagePlayer } from '../../combat/collision.js';
import { shapeOf } from '../../combat/hitShapes.js';
import { groundLevel, TARGET_FPS } from '../../config.js';
import { createExplosion } from '../../effects/effects.js';
import { FIRE, PUFF, RING, SPARK, emit, sparkle } from '../../effects/particles.js';
import { plane } from '../../player/plane.js';
import { between } from '../../sim/bossPace.js';
import { state } from '../../state.js';
import { canvasTexture } from '../../world/roomKit.js';
import { mount, phases } from '../phases.js';
import { aimPoint, headingToPlayer, makeUnit, ownShot, pitchTo, sees, shoot, turnTo } from '../toys.js';
import { cargo, trigger } from '../triggers.js';
import { FORT, FUSE, ROCKET } from './fortMap.js';
import * as M from './fortModels.js';
import { fortThings } from './fortThings.js';
import { TAU, V, burst, clamp01, ease, near, pick, rnd } from './spaceKit.js';

const F = groundLevel, SMOKE = [0.93, 0.9, 0.86], FLAME = [1, 0.62, 0.2], GOLD = [1, 0.85, 0.4], SLIME = [0.5, 0.9, 0.25];
const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _from = new THREE.Vector3(), _q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);

/** The television's picture: drawn again only when it changes. */
function television() {
    let ctx = null; const map = canvasTexture(384, 288, c => { ctx = c; c.scale(2, 2); }), mesh = new THREE.Mesh(new THREE.PlaneGeometry(132, 100), new THREE.MeshBasicMaterial({ map })); map.anisotropy = 1; map.colorSpace = THREE.NoColorSpace;
    /** The tube's round corners and its lines. */
    const tube = (w, h) => { const g = ctx.createRadialGradient(w / 2, h / 2, 40, w / 2, h / 2, 122); g.addColorStop(0, 'rgba(255,255,255,0.07)'); g.addColorStop(0.65, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,4,12,0.62)'); ctx.fillStyle = 'rgba(0,8,20,0.16)'; for (let y = 0; y < h; y += 3) ctx.fillRect(0, y, w, 1); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h); };
    const draw = {
        off(w, h) { const g = ctx.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#4a565e'); g.addColorStop(0.45, '#262e34'); g.addColorStop(1, '#161b20'); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h); ctx.fillStyle = 'rgba(200,220,240,0.16)'; ctx.beginPath(); ctx.moveTo(22, 12); ctx.lineTo(84, 12); ctx.lineTo(44, h - 22); ctx.lineTo(14, h - 22); ctx.fill(); ctx.fillStyle = 'rgba(255,214,140,0.5)'; ctx.beginPath(); ctx.arc(142, 34, 9, 0, TAU); ctx.fill(); },
        count(w, h, n) { // mission control: the pad's plan, a sweeping line, the seconds
            const g = ctx.createRadialGradient(w / 2, h / 2, 8, w / 2, h / 2, 120); g.addColorStop(0, '#2c7ca8'); g.addColorStop(1, '#0e3452'); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h); ctx.strokeStyle = 'rgba(160,226,255,0.28)'; ctx.lineWidth = 1; for (let x = 12; x < w; x += 24) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); } for (let y = 12; y < h; y += 24) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
            ctx.fillStyle = 'rgba(160,226,255,0.24)'; ctx.beginPath(); ctx.moveTo(w / 2, h / 2); ctx.arc(w / 2, h / 2, 62, -Math.PI / 2, -Math.PI / 2 + n / 10 * TAU); ctx.fill(); ctx.strokeStyle = '#a8e4ff'; ctx.lineWidth = 3; for (const r of [62, 50]) { ctx.beginPath(); ctx.arc(w / 2, h / 2, r, 0, TAU); ctx.stroke(); } for (let i = 0; i < 20; i++) { const a = i / 20 * TAU; ctx.beginPath(); ctx.moveTo(w / 2 + Math.cos(a) * 62, h / 2 + Math.sin(a) * 62); ctx.lineTo(w / 2 + Math.cos(a) * (i % 5 ? 57 : 53), h / 2 + Math.sin(a) * (i % 5 ? 57 : 53)); ctx.stroke(); }
            ctx.font = '900 84px Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = 'rgba(4,24,44,0.6)'; ctx.fillText(String(n), w / 2 + 3, h / 2 + 8); ctx.fillStyle = n > 3 ? '#fff6d0' : '#ffb06a'; ctx.fillText(String(n), w / 2, h / 2 + 5);
        },
        snow(w, h) { for (let y = 0; y < h; y += 3) for (let x = 0; x < w; x += 5) { const k = Math.random() * 200 + 30; ctx.fillStyle = `rgb(${k},${k},${k + 12})`; ctx.fillRect(x, y, 5, 3); } ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fillRect(0, Math.random() * h, w, 12); },
        face(w, h) {
            const g = ctx.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, 120); g.addColorStop(0, '#a83a34'); g.addColorStop(1, '#3a0c12'); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h); ctx.fillStyle = 'rgba(255,160,90,0.16)'; for (let i = 0; i < 12; i++) { ctx.beginPath(); ctx.moveTo(w / 2, h / 2); ctx.arc(w / 2, h / 2, 130, i / 12 * TAU, (i + 0.5) / 12 * TAU); ctx.fill(); }
            const box = (x, y, a, b, r, c) => { ctx.fillStyle = c; ctx.beginPath(); ctx.roundRect(x, y, a, b, r); ctx.fill(); }; box(34, 52, 14, 34, 4, '#d8413a'); box(144, 52, 14, 34, 4, '#d8413a'); box(46, 26, 100, 94, 12, '#5f93b8'); box(46, 26, 100, 12, 6, '#8fbcd8'); box(54, 42, 84, 30, 9, '#20262c'); ctx.fillStyle = '#ffd84a'; for (const x of [76, 116]) { ctx.beginPath(); ctx.arc(x, 57, 11, 0, TAU); ctx.fill(); } ctx.fillStyle = '#c0342a'; for (const x of [76, 116]) { ctx.beginPath(); ctx.arc(x, 58, 4.4, 0, TAU); ctx.fill(); } ctx.fillStyle = '#20262c'; for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(96 + s * 5, 50); ctx.lineTo(96 + s * 36, 40); ctx.lineTo(96 + s * 34, 48); ctx.lineTo(96 + s * 7, 57); ctx.fill(); }
            box(62, 86, 68, 20, 5, '#f0ead6'); ctx.fillStyle = '#20262c'; for (let i = 0; i < 7; i++) ctx.fillRect(69 + i * 9, 86, 2.4, 20); ctx.fillRect(62, 95, 68, 2); for (const [x, y] of [[53, 34], [139, 34], [53, 112], [139, 112]]) { ctx.beginPath(); ctx.arc(x, y, 2.4, 0, TAU); ctx.fill(); } ctx.fillStyle = '#c9d2d8'; ctx.fillRect(94, 8, 4, 18); ctx.fillStyle = '#ff5a4a'; ctx.beginPath(); ctx.arc(96, 9, 6, 0, TAU); ctx.fill();
        },
    };
    let now = '', wait = 0;
    return { mesh, mode: 'off', show(mode, n = 0) { this.mode = mode; const key = `${mode}${n}`; if (key === now) return; now = key; draw[mode](192, 144, n); tube(192, 144); map.needsUpdate = true; }, step(s) { if (this.mode === 'snow' && (wait -= s) <= 0) { wait = 0.09; draw.snow(192, 144); tube(192, 144); map.needsUpdate = true; } } };
}

/** Where the box lies in the end: its middle. */
const LIES = Object.freeze({ x: 296, z: -60 });
/** The way of the rocket from the pad past the box into the lantern. */
const WAY = [[0, 215, 20], [0, 340, 24], [110, 430, -90], [330, 470, -170], [462, 476, -70], [380, 500, 130], [170, 470, 220], [30, 420, 130], [0, 452, 20]], HIT = 0.5;

export function createFort(scene) {
    const things = fortThings(scene), tv = television(); tv.mesh.position.copy(V(FORT.screen)); scene.add(tv.mesh); tv.show('off');
    // The rocket's pieces where they are found; the stack grows on the pad
    const items = [M.tube, M.can, M.hat].map((make, i) => cargo(make(), V(FORT.parts[i]))), stack = new THREE.Group(), drops = []; scene.add(stack); stack.position.copy(V(FORT.pad));
    for (const o of items) o.mesh.userData.noHit = true;
    const balloon = M.balloon(), hangs = V(FORT.balloon); scene.add(balloon); let popped = -1;
    const seatOf = i => ROCKET.half.slice(0, i).reduce((n, h) => n + 2 * h, 22) + ROCKET.half[i] - i * 3;
    let ajar = 0; const box = new THREE.Group(), carton = M.titanBox(), lid = M.titanLid(), inside = M.titan(), tip = { k: -1, v: 0 }; box.add(carton, lid, inside.group); inside.group.rotation.y = -Math.PI / 2; inside.group.scale.setScalar(0.92); inside.group.position.y = 6; box.position.copy(V(FORT.box)); scene.add(box); box.traverse(o => { o.userData.noHit = true; });
    const cat = M.cat(); cat.group.position.copy(V(FORT.cat)); cat.group.rotation.y = Math.PI / 2 - 0.15; scene.add(cat.group); let awake = 0, swat = -1, rest = 2, blink = 3;
    const curve = new THREE.CatmullRomCurve3(WAY.map(V), false, 'catmullrom', 0.5); let flight = -1, tubeAt = null, dive = -1, target = null, t = 0;
    const fire = (at, down, n) => { for (let i = 0; i < n; i++) { emit(FIRE, at.x + rnd(-8, 8), at.y, at.z + rnd(-8, 8), { vx: down.x * 160 + rnd(-20, 20), vy: down.y * 160, vz: down.z * 160 + rnd(-20, 20), life: 0.45, s0: 15, s1: 4, a: 0.95 }); emit(PUFF, at.x, at.y, at.z, { vx: down.x * 60 + rnd(-40, 40), vy: down.y * 60 + rnd(-10, 14), vz: down.z * 60 + rnd(-40, 40), drag: 1.4, life: 2.2, s0: 12, s1: 46, color: SMOKE, a: 0.5 }); } };
    /** The two upper stages with their tail at `at`, pointing along `dir`. */
    const aim = (at, dir) => { stack.position.copy(at); stack.quaternion.setFromUnitVectors(UP, dir); };
    const fort = {
        items, tv, pull: 0, cat, get placed() { return drops.filter(d => d.k >= 1).length; }, get top() { return drops.length ? seatOf(drops.length - 1) + ROCKET.half[drops.length - 1] + 14 : 14; },
        get balloon() { return balloon.position; }, get popped() { return popped >= 1; }, get flight() { return flight; }, get fallen() { return tip.k >= 1; }, struck: false, at: stack.position, fuse: new THREE.CatmullRomCurve3(FUSE.map(V)),
        show: (mode, n) => tv.show(mode, n),
        pop() { if (popped >= 0) return; popped = 0; balloon.visible = false; playGlass(0.4); burst(balloon.position, 26, { color: [1, 0.5, 0.7], v: 130, s0: 5, s1: 3, g: 120 }); },
        put(i) { const m = items[i].mesh, from = m.position.clone(); items[i].place(from); stack.attach(m); m.rotation.set(0, 0, 0); drops.push({ m, from: m.position.clone(), to: seatOf(i), k: 0 }); },
        wake() { if (awake) return; awake = 0.01; playScreech('gull'); },
        launch() { if (flight >= 0) return; flight = 0; _playMissileLaunch(); playBossRoar(); },
        dive(at) { if (dive < 0) { dive = 0; target = { from: stack.position.clone(), at }; _playMissileLaunch(); } },
        settle() { fort.pop(); popped = 1; for (let i = drops.length; i < 3; i++) fort.put(i); for (const d of drops) d.k = Math.max(d.k, 0.999); fort.wake(); },
        /** The box empties when he climbs out. */
        out() { inside.group.visible = false; ajar = 0.001; },
        /** For the scripted pilot: what stands in the way without being one of the solids. */
        hazards: () => (flight < 0 ? [{ x: 0, z: 20, r: 40, top: fort.top }] : tip.k > 0.9 ? [{ x: LIES.x, z: LIES.z, r: 125, top: 126 }] : []),
        blocks(p, r) {
            if (flight < 0 && p.y - r < F + fort.top && Math.hypot(p.x, p.z - 20) < ROCKET.r + 4 + r) return true;
            if (tip.k >= 1 && p.y - r < F + 122 && Math.abs(p.x - LIES.x) < 124 + r && Math.abs(p.z - LIES.z) < 75 + r) return true;
            const [x, y, z] = FORT.box; return tip.k < 0 && p.y > F + y && Math.abs(p.x - x) < 60 + r && Math.abs(p.z - z) < 74 + r;
        },
        step(s) {
            t += s; tv.step(s); things.step(s, tv.mode);
            if (popped < 0) { balloon.position.set(hangs.x + Math.sin(t * 0.7) * 12, hangs.y + Math.sin(t * 1.3) * 5, hangs.z); balloon.rotation.z = Math.sin(t * 0.7 + 1) * 0.08; items[1].mesh.position.set(balloon.position.x + Math.sin(t * 0.7 - 0.6) * 5, balloon.position.y - 132, hangs.z); items[1].mesh.rotation.y = t * 0.5; }
            else if (popped < 1) { const m = items[1].mesh, home = F + FORT.parts[1][1]; if (!fort.v) fort.v = 0; fort.v -= 420 * s; m.position.y += fort.v * s; m.position.x += (V(FORT.parts[1]).x - m.position.x) * Math.min(1, 6 * s); if (m.position.y <= home) { m.position.y = home; fort.v = Math.abs(fort.v) > 120 ? -fort.v * 0.45 : 0; _playKeyClick(); if (!fort.v) popped = 1; } }
            for (const d of drops) if (d.k < 1) { d.k = Math.min(1, d.k + s * 2.2); const e = d.k * d.k; d.m.position.set(d.from.x * (1 - d.k), d.from.y + (d.to - d.from.y) * e, d.from.z * (1 - d.k)); if (d.k >= 1) { d.m.position.set(0, d.to, 0); _playKeyClick(); for (let i = 0; i < 14; i++) emit(PUFF, stack.position.x + rnd(-34, 34), stack.position.y + d.to - 30, stack.position.z + rnd(-34, 34), { vx: rnd(-40, 40), vy: rnd(4, 24), vz: rnd(-40, 40), life: 0.9, s0: 4, s1: 15, color: SMOKE, a: 0.5 }); } }
            if (flight < 0) stack.rotation.z = fort.pull ? Math.sin(t * 19) * 0.014 * fort.pull : 0;
            fly(s); fall(s); purr(s);
        },
    };
    function fly(s) {
        if (flight >= 0 && flight < 1) {
            flight = Math.min(1, flight + s * (0.1 + 0.17 * Math.min(1, flight * 5))); const u = ease(flight) * 0.25 + flight * 0.75; curve.getPointAt(u, _v); curve.getTangentAt(Math.min(0.999, u), _w); if (flight > 0.9) _w.lerp(UP, (flight - 0.9) * 10).normalize();
            if (flight < 0.2) aim(_v.addScaledVector(_w, -175), _w); else { if (!tubeAt) { tubeAt = { m: drops[0].m, v: 40 }; scene.attach(tubeAt.m); createExplosion(tubeAt.m.position, 0.5); } aim(_v.addScaledVector(_w, -175), _w); }
            _from.copy(stack.position).addScaledVector(_w, tubeAt ? 130 : 8); fire(_from, _w.clone().negate(), 3); if (flight < 0.12) for (let i = 0; i < 5; i++) { const a = rnd(0, TAU); emit(PUFF, Math.sin(a) * 40, F + 20, 20 + Math.cos(a) * 40, { vx: Math.sin(a) * 150, vy: rnd(5, 30), vz: Math.cos(a) * 150, drag: 1.5, life: 2.4, s0: 16, s1: 60, color: SMOKE, a: 0.55 }); }
            if (flight >= HIT && tip.k < 0) { tip.k = 0; playGlass(0.7); burst(_v, 24, { color: [0.8, 0.65, 0.4], v: 120 }); }
            if (flight >= 1) { playGlass(0.5); burst(V(FORT.lamp), 20, { color: [1, 0.95, 0.8] }); }
        } else if (flight >= 1 && dive < 0) stack.rotation.z = Math.sin(t * 1.3) * 0.05;
        if (tubeAt && tubeAt.m.position.y > F + ROCKET.r) { const m = tubeAt.m; tubeAt.v -= 260 * s; m.position.y = Math.max(F + ROCKET.r, m.position.y + tubeAt.v * s); m.position.x += (-250 - m.position.x) * s * 1.4; m.position.z += (-190 - m.position.z) * s * 1.4; m.rotation.set(m.position.y > F + ROCKET.r + 2 ? m.rotation.x + s * 5 : Math.PI / 2, 0, 0.5); }
        if (dive >= 0 && !fort.struck) { dive = Math.min(1, dive + s * 1.7); const to = target.at(), dir = _w.set(0, 1, 0).applyAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI * ease(Math.min(1, dive * 2))); aim(_v.lerpVectors(target.from, to, dive * dive).addScaledVector(dir, -100 * dive), dir); _from.copy(stack.position).addScaledVector(dir, 120); fire(_from, dir.clone().negate(), 3); if (dive >= 1) { fort.struck = true; stack.visible = false; createExplosion(to, 1.6); playGlass(0.9); burst(to, 40, { color: FLAME, kind: SPARK, v: 220, g: 160, glow: 1, s0: 5, s1: 2 }); burst(to, 30, { color: SMOKE, v: 120, s1: 50 }); } }
    }
    function fall(s) { // the box over the edge of the bookcase, end over end, and onto its back
        if (ajar && ajar < 1) { ajar = Math.min(1, ajar + s * 1.6); lid.rotation.z = -2.2 * ease(ajar); }
        if (tip.k < 0 || tip.k >= 1) return; const was = tip.k; tip.k = Math.min(1, tip.k + s / 1.15); const k = tip.k, a = clamp01(k / 0.4), b = clamp01((k - 0.35) / 0.65), [x, y, z] = FORT.box;
        box.rotation.z = ease(a) * 0.7 + b * (Math.PI / 2 - 0.7); box.position.set(x - 90 * a - 40 * b, F + y + 10 * a - (y + 10 - 62) * b * b, z); if (k >= 1 && was < 1) { playBossRoar(); createExplosion(_v.set(x - 250, F + 40, z), 0.6); burst(_v, 40, { color: SMOKE, v: 160, s1: 40 }); }
    }
    function purr(s) { // breathing; once awake she follows the plane with her eyes, and bats at it when it comes near
        const g = cat.group, { head, tail, paw, eyes } = cat; awake = awake ? Math.min(1, awake + s) : 0; g.scale.y = 1 + 0.025 * Math.sin(t * (awake ? 2.6 : 1.5));
        tail.forEach((l, i) => { l.rotation.y = 0.42 - (i ? 0 : 0.8) + Math.sin(t * (awake ? 2.8 : 0.8) - i * 0.7) * (awake ? 0.3 : 0.07); });
        if (!awake) { head.rotation.set(0.35 + 0.02 * Math.sin(t * 1.5), 0.2, 0.12); return; }
        head.getWorldPosition(_from); const d = _from.distanceTo(plane.position), seen = !state._playerDown && d < 700, yaw = seen ? Math.atan2(plane.position.x - _from.x, plane.position.z - _from.z) - g.rotation.y : 0, yy = Math.max(-1.2, Math.min(1.2, Math.atan2(Math.sin(yaw), Math.cos(yaw)))), k = Math.min(1, 6 * s);
        head.rotation.y += (yy - head.rotation.y) * k; head.rotation.x += ((seen ? Math.max(-0.8, Math.min(0.5, pitchTo(_from, plane.position))) : 0.1) - head.rotation.x) * k; head.rotation.z += (0 - head.rotation.z) * k; head.position.y = 46 + 14 * ease(awake);
        if ((blink -= s) < -0.14) blink = rnd(2, 5); eyes.open.visible = blink > 0; eyes.shut.visible = blink <= 0;
        rest -= s; if (swat < 0 && awake >= 1 && rest <= 0 && seen && d < 125) { swat = 0; paw.visible = true; }
        if (swat >= 0) { // up in a third of a second: time enough to turn away
            const was = swat; swat += s / 0.7; const out = Math.sin(Math.min(1, swat) * Math.PI); paw.getWorldPosition(_from); _v.copy(plane.position); g.worldToLocal(_v); if (was < 0.5) paw.lookAt(plane.position); paw.scale.set(1, 1, 0.3 + 1.15 * out);
            if (was < 0.5 && swat >= 0.5 && !state._playerDown && state._graceTimer <= 0 && _from.distanceTo(plane.position) < 96) { damagePlayer(18, _from); sparkle(plane.position, GOLD, 10); }
            if (swat >= 1) { swat = -1; rest = 1.6; paw.visible = false; }
        }
    }
    return fort;
}

// --- Martians ----------------------------------------------------------------------------------------------------------------
/** `list`: for each the way he takes, [x, z] of where he lands; his last place is at the rocket. */
export function spawnMartians(fort, list) {
    ownShot('dart', { r: 5, make: M.dart, straight: true });
    return list.map((way, i) => {
        const group = new THREE.Group(), { body, eye, gun, legs } = M.martian(i), spots = way.map(([x, z, y = 0]) => new THREE.Vector3(x, F + y, z)), start = V([FORT.screen[0], 180, FORT.screen[2] + 14]);
        group.add(body, eye, gun, ...legs); group.position.copy(start); group.scale.setScalar(1.2); shapeOf(group); group.scale.setScalar(0.15); // (what can be hit is measured at full size)
        let hop = -i * 0.55, at = -1, wait = 90 + i * 40, rest = 0, t = i * 2, from = start.clone();
        const rope = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 1, 5), new THREE.MeshStandardMaterial({ color: 0xf0e2b8, roughness: 1 })); rope.userData.noHit = true; rope.visible = false; group.add(rope); // (he throws it round the rocket)
        const unit = makeUnit({ group, name: 'Martian', hp: 50, color: '#8fe04a', labelY: 98, radius: 30, think(au, dt) {
            const s = dt / TARGET_FPS; t += s; group.visible = hop > -0.02; au.tugs = false;
            const next = spots[Math.min(spots.length - 1, at + 1)], last = at === spots.length - 1;
            if (!last && (rest -= s) <= 0) { // off to the next place in an arc
                const was = hop; hop += s / 0.75; if (was < 0 && hop >= 0) burst(start, 8, { color: SLIME, v: 50 }); if (hop < 0) return; const k = Math.min(1, hop); group.position.lerpVectors(from, next, k); group.position.y += Math.sin(k * Math.PI) * (at < 0 ? 70 : 95); if (at < 0) group.scale.setScalar(0.15 + 1.05 * k); turnTo(group, Math.atan2(next.x - from.x, next.z - from.z), 0.12 * dt); for (const l of legs) l.rotation.x = -0.8 * Math.sin(k * Math.PI);
                body.scale.set(1 - 0.12 * Math.sin(k * Math.PI), 1 + 0.18 * Math.sin(k * Math.PI), 1); if (k >= 1) { at++; hop = 0; rest = 0.9; from.copy(next); for (let j = 0; j < 7; j++) emit(PUFF, next.x + rnd(-14, 14), next.y + 5, next.z + rnd(-14, 14), { vx: rnd(-26, 26), vy: rnd(4, 16), vz: rnd(-26, 26), life: 0.7, s0: 4, s1: 13, color: SMOKE, a: 0.45 }); }
                return;
            }
            const squash = Math.max(0, rest - 0.6) * 1.2; body.scale.set(1 + squash * 0.4, 1 - squash * 0.6 + 0.02 * Math.sin(t * 5), 1 + squash * 0.4);
            _from.set(0, 26, 0).add(group.position); const seen = sees(_from, 430), up = pitchTo(_from, plane.position);
            if (last && fort.flight < 0) { au.tugs = true; const pull = Math.sin(t * 7 + i); body.rotation.x = -0.2 - 0.12 * pull; rope.visible = true; group.updateWorldMatrix(true, false); _v.set(0, F + 150, 20); group.worldToLocal(_v); _w.set(-26, 34, 10); rope.position.addVectors(_v, _w).multiplyScalar(0.5); rope.scale.set(1, _v.distanceTo(_w), 1); rope.quaternion.setFromUnitVectors(UP, _v.sub(_w).normalize()); } else rope.visible = false;
            turnTo(group, seen ? headingToPlayer(group) : Math.atan2(-group.position.x, 20 - group.position.z), 0.09 * dt);
            eye.rotation.x = Math.max(-0.7, Math.min(0.4, up)); gun.rotation.x = Math.max(-1.3, Math.min(0.5, up)); gun.position.z = near(gun.position.z, M.MARTIAN.gun[2], 0.4 * dt);
            if ((wait -= dt) > 0) return; if (!seen) { wait = 15; return; }
            group.updateWorldMatrix(true, true); _from.set(...M.MARTIAN.muzzle).applyMatrix4(gun.matrixWorld); shoot(_from, aimPoint(_from, 0.85), { speed: 0.85, damage: 7, spread: 0.05, toy: 'dart' }); _playKeyClick(); emit(PUFF, _from.x, _from.y, _from.z, { vy: 6, life: 0.5, s0: 3, s1: 9, a: 0.5 }); gun.position.z -= 7; wait = 170 + Math.random() * 70;
        } });
        return unit;
    });
}

// --- Titan -------------------------------------------------------------------------------------------------------------------
const HP = 960, WORKS = 560, AERIAL_HP = 200, FIST_HP = 70, SIZE = 1.12, FACE = Math.cos(1.2), COLD = -150;
export function spawnTitan(fort) {
    ownShot('cog', { r: 8, make: M.cog, straight: false }); fort.out();
    const { group, torso, head, eyes, legs, doors, arms, key, guts, guns } = M.titan(), rug = V([0, 0, 20]); group.scale.setScalar(SIZE); group.rotation.y = -Math.PI / 2;
    const from = V([310, 34, -60]); group.position.copy(from); shapeOf(group);
    let t = 0, rise = 0, open = 0, cycle = 0, wait = 60, stride = 0, a = 0, stop = 0, torn = false, volley = 0, whirl = 0;
    const facing = () => { _v.set(0, 0, 1).applyQuaternion(group.quaternion); _w.subVectors(plane.position, group.position).setY(0).normalize(); return _v.dot(_w) > FACE; };
    const wide = () => open > 0.6 && facing();
    const under = () => Math.hypot(group.position.x - rug.x, group.position.z - rug.z);
    const unit = makeUnit({ group, name: 'Titan', hp: HP, color: '#6fb0e0', xp: 400, boss: true, radius: 90, resist: amount => { const n = fight.take(amount); if (!n) for (let i = 0; i < 2; i++) emit(SPARK, group.position.x + rnd(-40, 40), group.position.y + rnd(90, 200), group.position.z + rnd(-40, 40), { vx: rnd(-60, 60), vy: rnd(0, 60), vz: rnd(-60, 60), g: 150, life: 0.4, s0: 2.4, s1: 1, color: GOLD, glow: 1 }); return n; }, think });
    const mast = mount({ parent: head, mesh: M.aerial(), at: [0, 47, 0], scale: SIZE, name: 'Aerial', hp: AERIAL_HP, color: '#ff6a5a', radius: 34, labelY: 58, open: () => fight.index === 1 });
    const fists = arms.map((arm, i) => { const o = mount({ parent: arm, mesh: M.fist(), at: [0, -58, 0], scale: SIZE, name: 'Fist', hp: FIST_HP, color: '#ffb05a', radius: 30, labelY: 34, open: () => fight.index === 1 }); return Object.assign(o, { fly: -1, v: new THREE.Vector3(), rest: 1.2 + i * 1.6 }); });
    const drop = trigger({ at: V([0, 462, 20]), r: 54, by: 'shot', label: 'rocket', onSet() { fort.dive(() => _from.set(0, 215, 0).add(group.position)); } });
    const walk = (to, speed, dt) => { _v.subVectors(to, group.position).setY(0); const d = _v.length(); if (d < 3) return true; const step = Math.min(d, speed * dt); group.position.addScaledVector(_v.normalize(), step); turnTo(group, Math.atan2(_v.x, _v.z), 0.05 * dt); stride += step * 0.035; return false; };
    const march = () => { legs.forEach((l, i) => { l.rotation.x = Math.sin(stride + i * Math.PI) * 0.55; }); arms.forEach((m, i) => { if (fists[i].fly < 0) m.rotation.x = -Math.sin(stride + i * Math.PI) * 0.4; }); group.position.y = F + Math.abs(Math.sin(stride)) * 5; };
    /** A volley out of both barrels in his chest. */
    const salvo = () => { group.updateWorldMatrix(true, true); M.TITAN.guns.forEach((g, i) => { _from.set(g[0], g[1], g[2] + 6).applyMatrix4(torso.matrixWorld); shoot(_from, aimPoint(_from, 0.9), { speed: 0.9, damage: 7, spread: 0.04, turn: (i ? 1 : -1) * 0.03 }); emit(FIRE, _from.x, _from.y, _from.z, { life: 0.2, s0: 12, s1: 4, a: 1 }); }); guns.position.z = -7; _playKeyClick(); };
    function think(au, dt) {
        const s = dt / TARGET_FPS, i = fight.index; t += s; key.rotation.z += s * [3, 5, 2, 9][i]; guns.position.z = near(guns.position.z, 0, 0.5 * dt); eyes.visible = i !== 2 || Math.sin(t * 9) > 0; guts.rotation.z = 0;
        if (rise < 1) { rise = Math.min(1, rise + s * 0.5); const k = ease(rise); group.position.lerpVectors(from, V([170, 0, -20]), k); group.rotation.x = -1.2 * (1 - k); arms.forEach(m => { m.rotation.x = -2.2 * (1 - k); }); if (rise >= 1) playBossRoar(); seat(dt); return; }
        group.rotation.x = 0;
        if (i === 0) { // round the rug; stands, opens, fires, shuts
            cycle += s; const c = cycle % 8.5, stands = c > 3.4; open = near(open, stands && c < 7.7 ? 1 : 0, s * 2.6);
            if (!stands) { a += s * 0.55; walk(_w.set(rug.x + Math.sin(a) * 125, 0, rug.z + Math.cos(a) * 105).clone(), 0.95, dt); } else { turnTo(group, headingToPlayer(group), 0.03 * dt); stride = near(stride, Math.round(stride / Math.PI) * Math.PI, 0.1 * dt); if (open > 0.9 && (wait -= dt) <= 0 && !state._playerDown) { salvo(); wait = ++volley % 4 ? 16 : between(70); } }
            march();
        } else if (i === 1) { open = near(open, 0, s * 3); a += s * 0.4; walk(_w.set(rug.x + Math.sin(a) * 90, 0, rug.z + Math.cos(a) * 90).clone(), 0.5, dt); march(); turnTo(group, headingToPlayer(group), 0.03 * dt); if (Math.random() < s * 5) emit(RING, mast.at.x, mast.at.y + 38, mast.at.z, { life: 0.7, s0: 6, s1: 44, color: [1, 0.4, 0.3], glow: 1, a: 0.7 }); }
        else if (i === 2) { // to and fro across the rug; stops in the middle to listen for his television
            const near0 = under() < 14; if (near0 && stop > COLD / 60 && stop <= 0 && !drop.sets) stop = 6; if (stop > 0) { stop -= s; head.rotation.y = Math.sin(t * 3) * 0.7; group.position.y = F; if (stop <= 0) stop = COLD; } else { if (stop < 0) stop = Math.min(0, stop + dt); a += s * 0.32; const w = Math.sin(a * 1.6) * 150; if (walk(_w.set(rug.x + Math.sin(0.7) * w, 0, rug.z + Math.cos(0.7) * w * 0.7).clone(), 0.75, dt)) stride += 0.02 * dt; march(); if (Math.abs(w) < 20 && stop === 0) walk(rug, 0.9, dt); }
            const ready = stop > 0 && !drop.sets; if (ready && !drop.armed) drop.arm(); if (!ready && drop.armed) drop.rest();
            arms.forEach((m, k) => { m.rotation.x = -1.4 + Math.sin(t * 2 + k * 2) * 0.2; }); if (Math.random() < s * 8) emit(SPARK, mast.at.x, mast.at.y, mast.at.z, { vx: rnd(-60, 60), vy: rnd(10, 70), vz: rnd(-60, 60), g: 160, life: 0.6, s0: 3, s1: 1, color: GOLD, glow: 1 });
            if ((wait -= dt) <= 0) { stomp(7); wait = 170; }
        } else { // torn open: round and round
            whirl = near(whirl, 1, s * 0.6); torso.rotation.y += (0.03 + 0.05 * whirl) * dt; head.rotation.z = 0.35; a += s * 0.5; walk(_w.set(rug.x + Math.sin(a) * 105, 0, rug.z + Math.cos(a) * 90).clone(), 0.7, dt); march(); arms.forEach((m, k) => { m.rotation.z = (k ? 1 : -1) * 1.2 * whirl; m.rotation.x = 0; });
            if (Math.random() < s * 16) { _from.set(rnd(-20, 20), 70, 20).applyMatrix4(torso.matrixWorld); emit(FIRE, _from.x, _from.y, _from.z, { vy: 40, life: 0.5, s0: 8, s1: 3, a: 0.9 }); }
            if ((wait -= dt) <= 0 && !state._playerDown) { _from.set(0, 70, 0).applyMatrix4(torso.matrixWorld); const at = aimPoint(_from, 0.75, 0.5), spray = ++volley % 4 === 0; for (let k = 0; k < (spray ? 9 : 3); k++) shoot(_from, at, { speed: 0.75, damage: 7, spread: 0.04, turn: spray ? k / 9 * TAU : (k - 1) * 0.2, toy: 'cog' }); _playKeyClick(); wait = between(spray ? 90 : 62); }
        }
        seat(dt);
    }
    /** He stamps: a ring of dust, and buttons fly off the rug. */
    const stomp = n => { _from.copy(group.position).setY(F + 60); if (state._playerDown) return; const at = aimPoint(_from, 0.7, 0.3); for (let k = 0; k < n; k++) shoot(_from, at, { speed: 0.7, damage: 6, spread: 0.02, turn: (k + 0.5) / n * TAU, toy: 'cog' }); emit(RING, _from.x, F + 6, _from.z, { life: 0.6, s0: 20, s1: 150, color: SMOKE, a: 0.6 }); };
    function seat(dt) {
        doors.forEach((d, k) => { d.rotation.y = (k ? 1 : -1) * 2.1 * ease(open); }); group.updateMatrixWorld(true); mast.seat();
        for (const o of fists) { if (o.fly < 0) o.seat(); else rocketFist(o, dt); }
    }
    /** Off the arm, after the plane, and home again when it has missed. */
    function rocketFist(o, dt) {
        const g = o.unit.group; o.fly += dt / TARGET_FPS; const home = o.fly > 4.5 || state._playerDown || fight.index !== 1; if (!o.alive) { o.fly = -1; return; }
        if (home) { arms[fists.indexOf(o)].localToWorld(_w.set(0, -58, 0)); _v.subVectors(_w, o.at); if (_v.length() < 22) { o.fly = -1; o.rest = 2.4; return; } } else _v.subVectors(plane.position, o.at);
        const speed = home ? 2.2 : 1.05, far = _v.length(); _v.multiplyScalar(speed / Math.max(1, far)); o.v.lerp(_v, Math.min(1, (home ? 0.12 : 0.024) * dt)); g.position.addScaledVector(o.v, dt); g.position.y = Math.max(F + 40, Math.min(F + 560, g.position.y)); _q.setFromUnitVectors(_w.set(0, 0, 1), _from.copy(o.v).normalize()); g.quaternion.copy(_q);
        _from.copy(o.v).normalize(); for (let k = 0; k < 2; k++) emit(FIRE, o.at.x - _from.x * 28, o.at.y - _from.y * 28, o.at.z - _from.z * 28, { vx: -_from.x * 60 + rnd(-10, 10), vy: -_from.y * 60 + rnd(-10, 10), vz: -_from.z * 60 + rnd(-10, 10), life: 0.35, s0: 9, s1: 3, a: 0.9 });
    }
    const fight = phases(() => unit.hp, [
        { note: () => (open > 0.6 ? (facing() ? 'HIS CHEST IS OPEN: FIRE!' : 'His chest is open. Fly round in front of him and shoot into it.') : 'He is tin all round, and shots bounce off. Wait until he opens his chest to shoot.'), floor: WORKS, open: wide, aim: () => _w.set(0, 62 * SIZE + 84, 0).add(group.position) },
        { title: 'Remote control', sub: 'The television steers him now, through the aerial on his head, and his fists fly at you. Shoot the aerial off.', enter() { fort.show('face'); playBeamHum(1, 1.2); playBossRoar(); wait = 60; }, step(dt) { for (const o of fists) if (o.alive && o.fly < 0 && rise >= 1 && (o.rest -= dt / TARGET_FPS) <= 0 && !state._playerDown) { o.fly = 0; o.v.set(0, 1.4, 0); _playMissileLaunch(); } }, note: () => 'SHOOT THE AERIAL on his head. You can shoot down his flying fists, too.', done: () => !mast.alive, aim: () => _w.copy(mast.at).setY(mast.at.y + 24 * SIZE) },
        { title: 'No signal', sub: 'Without the aerial he gropes about on the rug. The rocket still hangs in the lamp: when he stands under it, shoot it down.', enter() { fort.show('snow'); createExplosion(mast.at, 0.7); playScreech('gull'); a = 0; stop = 0; wait = 150; }, done: () => fort.struck, trigger: () => (drop.armed ? drop : null), step: dt => drop.step(dt), note: () => (drop.armed ? 'NOW! He stands under the rocket. Shoot it, and it will fall on him.' : drop.sets ? 'There it goes!' : 'The rocket hangs in the lamp. Wait until he stops under it, and only then shoot.'), aim: () => (drop.armed ? drop.at : _w.set(0, 462, 20).setY(F + 462)) },
        { title: 'Torn open', sub: 'All his works are bare now, and every shot counts. Fire, before he shakes himself to pieces.', floor: 0, enter() { torn = true; open = 1; for (const d of doors) d.visible = false; for (const o of fists) if (o.alive) o.fly = Math.max(o.fly, -1); fort.show('off'); playBossRoar(); wait = 70; whirl = 0; }, note: () => 'His works are bare: FIRE!', aim: () => _w.set(0, 62 * SIZE + 84, 0).add(group.position) },
    ]);
    seat(0); fort.show('snow');
    return { unit, fight, body: unit, mast, fists, drop, wide, under, get torn() { return torn; }, get stopped() { return stop > 0; }, tick(dt) { if (unit.hp > 0) fight.step(dt); },
        end() { drop.dispose(); burst(_v.copy(group.position).setY(group.position.y + 120), 50, { kind: SPARK, color: GOLD, v: 210, g: 150, glow: 1, s0: 6, s1: 3 }); burst(_v, 30, { color: SMOKE, v: 130, s1: 50 }); fort.show('off'); },
        maxHp: HP + AERIAL_HP, hp: () => Math.max(0, unit.hp) + Math.max(0, mast.unit.hp), angry: () => fight.index > 0 };
}
/** Where wave `n` of the Martians goes: over the rug to their own place at the rocket. */
export const martianWays = (n, count) => Array.from({ length: count }, (_, i) => {
    const a = Math.PI + (count > 1 ? i / (count - 1) - 0.5 : 0) * [2.5, 2.1, 1.5][n], r = 182, side = (i - (count - 1) / 2) * 110 + (pick(i + n * 7) - 0.5) * 50;
    return [[side * 0.5, -300], [side * 1.4, -200], [Math.sin(a) * r, 20 + Math.cos(a) * r]];
});
