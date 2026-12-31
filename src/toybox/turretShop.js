/**
 * Turrets that are bought on the spot, for the Toybox places where something is defended: the brick restaurant (rooms/cafe.js) and
 * the farm sandbox (rooms/sandbox.js). The player drives a tank onto a price tag; what the turrets look like, what they throw and
 * what they are paid with is the place's own.
 *
 *   createShop({ scene, solids, fire, purse, pads, plate, reach, said, looks, sight })  → shop
 *       solids   movables.js · fire   thrower().fire · purse  { left }: read and written
 *       pads     [{ x, z, turn }]: where one can be built; its price tags stand round it at plate.out, turned by `turn`, of radius plate.r
 *       reach    { gun, freeze, bomb }: how far each sees · said   { gun: [title, sub], … }: the banner when one is up
 *       looks    turret(kind) → { root, head, barrel, muzzle, pose? }: pose(heat, tip) moves the barrel of one that does not simply tip and kick
 *                coin(ctx, m): paints the money on a price tag · icons { kind(ctx, m) }: instead of the usual picture there
 *                shot(): what a gun fires, from a pool of the place's · bomb(): what is lobbed · splash, smoke, cold: colours
 *       sight    true: guns and freezers do not work through walls
 *     shop.open            are the price tags out?
 *     every turret has a dashed circle in its colour round it: how far it reaches (rangeRing.js)
 *     shop.step(dt, s, foes)   the turrets work on `foes`. A foe has `cold` (frames it is slow), `aimUp`, `speedNow`; one with `tough`
 *                          takes that share of the damage, a boss a fifth: he is the player's business
 *     shop.kinds           how many are built · save(), load(saved): with what is in the purse · build(i, kind, level)
 *     shop.near(at, r)     the turret within r of a point
 *   thrower(scene)         → { fire(from, at, { mesh, time, height, onLand }), step(dt) }: what the player's side throws; a mesh with
 *                          userData.kept goes back to its pool
 */
import { _playToyGun, playRebirth } from '../audio.js';
import { beginHits } from '../combat/hits.js';
import { shapeHits } from '../combat/hitShapes.js';
import { groundLevel } from '../config.js';
import { createExplosion } from '../effects/effects.js';
import { GLOW, PUFF, emit, sparkle } from '../effects/particles.js';
import { vehicle } from '../player/vehicle.js';
import { tank } from '../player/vehicles/tank.js';
import { losFrom } from '../sim/planeContact.js';
import { state } from '../state.js';
import { canvasTexture } from '../world/roomKit.js';
import { solidWorld } from '../world/solidWorld.js';
import { banner } from './hud.js';
import { rangeRing } from './rangeRing.js';
import { V, burst, rnd } from './rooms/spaceKit.js';

export const PRICE = Object.freeze({ gun: 30, freeze: 25, bomb: 45, more: 35 });
const F = groundLevel, TAU = Math.PI * 2, KINDS = ['gun', 'freeze', 'bomb'], EVERY = { gun: 13, freeze: 58, bomb: 150 }, GOLD = [1, 0.85, 0.4];
const _v = new THREE.Vector3(), _w = new THREE.Vector3();
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const damage = (list, n) => { const hits = beginHits('missile', { remote: true }); for (const u of list) hits.damage(u, n * (u.isBoss ? 0.2 : u.tough ?? 1)); hits.finish(); };

export function thrower(scene) {
    const flying = [];
    return {
        fire(from, at, o) { const { mesh: m, time = 20, height = 0 } = o; m.position.copy(from); scene.add(m); flying.push({ ...o, m, from: from.clone(), at: at.clone(), t: 0, time, height }); },
        step(dt) {
            for (let i = flying.length - 1; i >= 0; i--) {
                const o = flying[i]; o.t += dt; const k = Math.min(1, o.t / o.time); o.m.position.lerpVectors(o.from, o.at, k).y += o.height * 4 * k * (1 - k); o.m.rotation.x += 0.2 * dt;
                if (k < 1) continue;
                flying.splice(i, 1); if (o.m.userData.kept) o.m.visible = false; else scene.remove(o.m); o.onLand?.(o.at);
            }
        },
    };
}

// --- What lies on the floor ---------------------------------------------------------------------------------------------------------
const TINTS = { gun: '#e0a020', freeze: '#3f9ad8', bomb: '#c8392c', more: '#4c9a58' };
const ICONS = {
    gun(c, m) { for (const x of [-34, 0, 34]) { c.beginPath(); c.ellipse(m + x, 84, 11, 34, 0, Math.PI, 0); c.lineTo(m + x + 11, 118); c.lineTo(m + x - 11, 118); c.fill(); } },
    freeze(c, m) { c.lineWidth = 10; for (let i = 0; i < 6; i++) { c.save(); c.translate(m, 86); c.rotate(i * TAU / 6); c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -46); c.moveTo(-14, -40); c.lineTo(0, -26); c.lineTo(14, -40); c.stroke(); c.restore(); } },
    bomb(c, m) { c.beginPath(); c.arc(m - 4, 96, 35, 0, TAU); c.fill(); c.lineWidth = 9; c.beginPath(); c.moveTo(m + 18, 68); c.quadraticCurveTo(m + 26, 40, m + 46, 50); c.stroke(); c.fillStyle = '#ffb02a'; c.beginPath(); c.arc(m + 50, 50, 11, 0, TAU); c.fill(); },
    more(c, m) { c.beginPath(); c.moveTo(m, 40); c.lineTo(m + 46, 92); c.lineTo(m + 18, 92); c.lineTo(m + 18, 128); c.lineTo(m - 18, 128); c.lineTo(m - 18, 92); c.lineTo(m - 46, 92); c.fill(); },
};
/** A round price tag to lie on the floor, radius 1: what it buys, and for how much. */
export function plateMesh(map) {
    const m = new THREE.Mesh(new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map, roughness: 0.8, transparent: true, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.35, polygonOffset: true, polygonOffsetFactor: -4 })); m.userData.noHit = true; m.receiveShadow = true; return m;
}
export const plateMap = (kind, price, { coin, icons = {}, tint = TINTS[kind] }) => canvasTexture(256, 256, (c, w) => {
    const m = w / 2; c.fillStyle = '#fbf3df'; c.beginPath(); c.arc(m, m, m - 2, 0, TAU); c.fill(); c.lineWidth = 20; c.strokeStyle = tint; c.beginPath(); c.arc(m, m, m - 13, 0, TAU); c.stroke(); c.fillStyle = c.strokeStyle = tint; c.lineCap = 'round';
    (icons[kind] ?? ICONS[kind])(c, m);
    c.fillStyle = '#3a2412'; c.textAlign = 'center'; c.font = '800 68px Georgia, serif'; c.fillText(price, m + 18, 200); coin(c, m);
});
/** The ring where one can be built. */
function chalk(map) {
    const m = new THREE.Mesh(new THREE.CircleGeometry(24, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 })); m.userData.noHit = true; return m;
}
const chalkMap = () => canvasTexture(256, 256, (c, w) => { c.clearRect(0, 0, w, w); c.strokeStyle = 'rgba(255,250,235,0.9)'; for (let k = 0; k < 3; k++) { c.lineWidth = 3 + k; c.setLineDash([26, 9 + k * 5]); c.beginPath(); c.arc(w / 2 + k - 1, w / 2, 116 - k * 4, k, TAU + k); c.stroke(); } c.setLineDash([]); c.lineWidth = 6; for (const a of [0, 1]) { c.beginPath(); c.moveTo(w / 2 - 20 * (1 - a), w / 2 - 20 * a); c.lineTo(w / 2 + 20 * (1 - a), w / 2 + 20 * a); c.stroke(); } });

// --- The shop ---------------------------------------------------------------------------------------------------------------------------
export function createShop({ scene, solids, fire, purse, pads, plate, reach: REACH, said, looks, sight = false }) {
    const ring = chalkMap(), maps = Object.fromEntries([...KINDS, 'more'].map(k => [k, plateMap(k, PRICE[k], looks)]));
    const spots = pads.map(({ x, z, turn }) => {
        const mark = chalk(ring), circle = rangeRing(TINTS.gun); mark.position.copy(V([x, 1.4, z])); circle.position.copy(V([x, 2.4, z])); scene.add(mark, circle); const at = V([x, 0, z]);
        const tag = (kind, a) => { const m = plateMesh(maps[kind]); m.position.set(x + Math.sin(a) * plate.out, F + 1.8, z + Math.cos(a) * plate.out); m.scale.setScalar(plate.r); m.visible = false; scene.add(m); return { kind, mesh: m, dwell: 0 }; };
        return { at, mark, turn, tags: KINDS.map((k, i) => tag(k, turn + (i - 1) * 1.15)), more: tag('more', turn), ring: circle, turret: null, kind: null, level: 0, wait: 0, heat: 0, solid: { k: 'cyl', id: `turret.${x}.${z}`, cx: x, cz: z, r: 19, y0: F, y1: F + 44, m: 2 } };
    });
    function build(o, kind, level = 1) { if (o.turret) scene.remove(o.turret.root); o.kind = kind; o.level = level; o.turret = kind ? looks.turret(kind) : null; if (!kind) { solids.remove(o.solid); return; } o.turret.root.position.copy(o.at); o.turret.root.scale.setScalar(level > 1 ? 1.3 : 1.08); scene.add(o.turret.root); solids.add(o.solid); }
    /** Is there nothing solid between a turret's barrel and its target? Its own foot does not count. */
    const sees = (o, g, up) => { const y = o.at.y + 48, d = flat(g, o.at) || 1, dx = (g.x - o.at.x) / d, dz = (g.z - o.at.z) / d; return losFrom(solidWorld().solids, o.at.x + dx * 24, y, o.at.z + dz * 24, dx, 0, dz, g.x, Math.max(y, g.y + up), g.z, 0); };
    /** The dashed circle: how far it sees, or while the tank stands on a price tag, how far what it buys would. */
    const reachOf = (kind, level) => REACH[kind] * (level > 1 ? 1.15 : 1);
    function circle(o) { const on = o.tags.concat(o.more).find(t => t.dwell > 0), kind = on && on !== o.more ? on.kind : o.kind; if (!kind) { o.ring.reach(0); return; } o.ring.material.color.set(TINTS[kind]); o.ring.reach(reachOf(kind, on === o.more ? 2 : o.level)).strong(!!on); }
    const best = (o, foes, reach) => { let u = null, d = reach; for (const f of foes) if (f.hp > 0 && (f.isBoss || !f.userData.decoy)) { const g = f.group.position, q = flat(g, o.at) - (f.isBoss ? 60 : 0) + (o.kind === 'freeze' && f.cold > 0 ? 120 : 0); if (q < d && !(sight && o.kind !== 'bomb' && !sees(o, g, f.aimUp ?? 12))) { d = q; u = f; } } return u; };
    function work(o, dt, foes) {
        const { head, barrel, muzzle, pose } = o.turret, strong = o.level > 1 ? 1.7 : 1, u = best(o, foes, reachOf(o.kind, o.level)); o.wait -= dt; o.heat = Math.max(0, o.heat - 0.08 * dt); if (pose) pose(o.heat); else barrel.position.z = -4 * o.heat;
        if (!u) { head.rotation.y += Math.sin(o.at.x + performance.now() / 1500) * 0.006 * dt; return; }
        const g = u.group.position, y = g.y + (u.aimUp ?? 12), d = flat(g, o.at), off = wrap(Math.atan2(g.x - o.at.x, g.z - o.at.z) - head.rotation.y); head.rotation.y += Math.max(-0.09 * dt, Math.min(0.09 * dt, off)); if (!pose) barrel.rotation.x = o.kind === 'bomb' ? 0.55 : -Math.atan2(y - o.at.y - head.position.y, d);
        if (o.wait > 0 || Math.abs(off) > 0.2) return;
        o.wait = EVERY[o.kind] * (o.kind === 'gun' ? 1 : rnd(0.9, 1.1)); o.heat = 1; pose?.(1); barrel.updateWorldMatrix(true, false); _v.set(...muzzle).applyMatrix4(barrel.matrixWorld);
        const part = u.part?.() ?? u, share = part !== u && u.isBoss ? 0.2 : 1; // (a boss is the player's business)
        if (o.kind === 'gun') { emit(GLOW, _v.x, _v.y, _v.z, { life: 0.08, s0: 5, s1: 9, color: GOLD, glow: 1 }); fire(_v, _w.set(g.x + rnd(-6, 6), y, g.z + rnd(-6, 6)), { mesh: looks.shot(), time: 4 + d / 24, onLand: () => { if (part.hp > 0) damage([part], 8 * strong * share); } }); if (Math.random() < 0.4) _playToyGun('cork'); }
        if (o.kind === 'freeze') { for (let i = 0; i < 16; i++) { const a = head.rotation.y + rnd(-0.4, 0.4), v = rnd(120, 300); emit(PUFF, _v.x, _v.y, _v.z, { vx: Math.sin(a) * v, vy: rnd(-20, 24), vz: Math.cos(a) * v, drag: 1.7, life: 0.9, s0: 3, s1: 20, color: looks.cold, a: 0.5 }); } const cold = foes.filter(f => f.hp > 0 && flat(f.group.position, o.at) < REACH.freeze * 1.1 && Math.abs(wrap(Math.atan2(f.group.position.x - o.at.x, f.group.position.z - o.at.z) - head.rotation.y)) < 0.55); for (const f of cold) f.cold = 170 * strong; damage(cold.filter(f => !f.isBoss), 6 * strong); }
        if (o.kind === 'bomb') { const m = looks.bomb(); m.scale.setScalar(7 * (o.level > 1 ? 1.25 : 1)); const time = 46 + d * 0.06, lead = u.speedNow ?? 0; _w.set(g.x + Math.sin(u.group.rotation.y) * lead * time, F + 4, g.z + Math.cos(u.group.rotation.y) * lead * time); emit(PUFF, _v.x, _v.y, _v.z, { vy: 20, life: 0.8, s0: 5, s1: 16, color: looks.smoke, a: 0.5 }); fire(_v, _w, { mesh: m, time, height: 60 + d * 0.2, onLand: at => { createExplosion(at, 1.1); burst(at, 14, { v: 90, up: 40, s0: 4, s1: 12, color: looks.splash, a: 0.8 }); damage(foes.filter(f => f.hp > 0 && !f.isBoss && shapeHits(f.group, at, 58)), 75 * strong); if (u.isBoss && part.hp > 0 && flat(u.group.position, at) < 90) damage([part], 75 * strong * share); } }); }
    }
    const shop = {
        spots, open: false, get kinds() { return spots.filter(o => o.kind).length; }, bought: null,
        step(dt, s, foes) {
            for (const o of spots) {
                o.mark.visible = !o.kind; if (o.turret) work(o, dt, foes);
                for (const tag of [...o.tags, o.more]) {
                    const forNow = tag === o.more ? !!o.kind && o.level < 2 : !o.kind, m = tag.mesh, price = PRICE[tag.kind], can = purse.left >= price; m.visible = forNow && shop.open; if (!m.visible) { tag.dwell = 0; continue; }
                    m.material.opacity = can ? 1 : 0.38; const on = can && vehicle() === tank && !state._playerDown && Math.hypot(tank.drive.x - m.position.x, tank.drive.z - m.position.z) < plate.r + 5;
                    tag.dwell = on ? tag.dwell + s : 0; m.scale.setScalar(plate.r * (on ? 1.18 - 0.25 * tag.dwell : 1)); m.material.emissiveIntensity = on ? 0.9 : 0.35; if (tag.dwell < 0.55) continue;
                    purse.left -= price; tag.dwell = 0; const kind = tag === o.more ? o.kind : tag.kind; build(o, kind, tag === o.more ? 2 : 1); o.wait = 20; sparkle(_v.copy(o.at).setY(F + 30), GOLD, 30); playRebirth(); banner(...(tag === o.more ? ['A stronger one', 'It reaches farther, too'] : said[kind])); shop.bought?.(kind); break;
                }
                circle(o);
            }
        },
        save: () => ({ purse: purse.left, spots: spots.map(o => [o.kind, o.level]) }), load(k) { purse.left = k.purse; spots.forEach((o, i) => build(o, ...k.spots[i])); },
        build(i, kind, level) { build(spots[i], kind, level); }, near: (g, r) => spots.find(o => o.kind && flat(g, o.at) < r),
    };
    return shop;
}
