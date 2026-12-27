/**
 * The Turnip, whom Grandpa sowed in the spring and nobody can pull up. No shot is fired: she is a day's work, in four phases
 * (phases.js), each with the machine it takes:
 *   weeds    the combine clears the weeds round her. She slaps at it with her leaves: a ring on the ground closes where one lands
 *   roots    the tractor crosses her five roots with the plough down
 *   pull     the rope: pull while she gives, ease off while she holds. She comes only so far for one; then the horn calls the
 *            next of those who were pulled out of the lane, and last of all a mole, who pushes from below
 *   chase    out she comes, on legs. The loader scoops her up, if the horn has made her stop first, and tips her into the cart
 *
 *   turnipFigure()              she as she waits before her stage (toybox/waiting.js)
 *   spawnTurnip(field, ride)    → what bosses.js asks of a boss: { unit, fight, tick(dt), hp(), … }
 */
import { _playFarm, _playKillConfirm, playBossRoar } from '../../audio.js';
import { groundLevel } from '../../config.js';
import { tr } from '../../core/i18n.js';
import { scene } from '../../core/scene.js';
import { sparkle } from '../../effects/particles.js';
import { addShake } from '../../effects/shake.js';
import { rig } from '../../player/vehicles/farm.js';
import { banner } from '../hud.js';
import { phases } from '../phases.js';
import { heal } from '../stages.js';
import { makeUnit } from '../toys.js';
import { CART, ROOTS, TURNIP } from './fieldMap.js';
import * as M from './fieldModels.js';
import { ROPE, clearWarnings, createTow, leash, puff, stepWarnings, turn, warn, wheelspin, wrap } from './fieldPlay.js';
import { clamp01, near, rnd } from './spaceKit.js';

const F = groundLevel, [X, Z] = TURNIP, EARTH = [0.34, 0.22, 0.13], GOLD = [1, 0.85, 0.4], LEAF = [0.42, 0.62, 0.25];
export const CLEARED = 0.8, ROOT = Object.freeze({ from: 62, to: 205, wide: 15 }), CAPS = Object.freeze([0.3, 0.55, 0.8, 0.92, 1]), SLAP = Object.freeze({ r: 46, warn: 70, every: 200 });
export const RUN = Object.freeze({ x: 320, z0: 320, z1: 810, pace: 1.35, size: 0.72, scoop: 46, tip: 95, bucket: 56 });
const DEEP = -8, HITCH = ROPE + 62, PULL = 1 / 850, _a = new THREE.Vector3(), _b = new THREE.Vector3();

/** Her model in the ground, looking south, with her roots spread round her. */
function planted() {
    const m = M.turnip(), long = ROOT.to - ROOT.from; m.root.rotation.y = Math.PI; m.body.position.y = DEEP; m.mouth(0);
    const roots = ROOTS.map(a => { const g = new THREE.Group(), mesh = M.root(long); g.rotation.y = a - Math.PI; mesh.position.set(0, 1, ROOT.from); g.add(mesh); m.root.add(g); return { a, g, mesh, cut: false, gone: 0 }; });
    return { m, roots };
}
/** She breathes, her leaves stir, her eyes follow whoever drives about. */
function alive(m, t, { yaw = Math.PI, x = X, z = Z, cross = 0.35 } = {}) {
    const k = Math.sin(t * 0.045); m.body.scale.set(1 + 0.008 * k, 1 - 0.012 * k, 1 + 0.008 * k); m.crown.rotation.set(0.05 * Math.sin(t * 0.03), 0, 0.05 * Math.sin(t * 0.041));
    const off = wrap(Math.atan2(rig.t.x - x, rig.t.z - z) - yaw), look = Math.max(-1, Math.min(1, off * 1.4)), blink = t % 210 < 7 ? 0.1 : 1;
    for (const { e, pupil } of m.looks) { pupil.position.x = look * 4; e.scale.y = blink; } m.brows.forEach((b, i) => { b.rotation.z = (i ? 1 : -1) * cross; });
}
export function turnipFigure() { const { m } = planted(); let t = 0; m.body.children[0].onBeforeRender = () => alive(m, t += 1); return m.root; }

export function spawnTurnip(field, ride) {
    const { m, roots } = planted(), g = m.root.position, tow = createTow(), { weeds, stuck, ropes, rope, cart } = field, me = { x: X, z: Z, r: 50 };
    let t = 0, slapIn = 130, slap = null, shout = 0, pulled = 0, hitched = false, loose = 0, crew = 0, mole = null, calling = 0, out = 0, mode = 'run', yaw = Math.PI, leap = 0, leapIn = 120, side = 1, startled = 0, deaf = 0, ended = 0, cry = 0;
    g.set(X, F, Z); scene.add(m.root); rig.blocks.push(me);
    const unit = makeUnit({ group: new THREE.Group(), name: 'Turnip', hp: 400, color: '#c86ab0', xp: 400, boss: true, radius: M.TURNIP_R, think() {}, resist: () => 0 }); unit.userData.decoy = true; unit.group.position.set(X, F + 50, Z);
    const uncut = () => roots.filter(r => !r.cut), gap = (ahead = 0) => { const p = rig.spot(ahead, _a); return Math.hypot(p.x - g.x, p.z - g.z); }, stalled = () => hitched && crew < 4 && pulled >= CAPS[crew] - 0.001;
    const ouch = k => { shout = k; playBossRoar(); };

    // --- Her leaves -----------------------------------------------------------------------------------------------------------------------
    /** One leaf grows long, rises over a ring on the ground, and comes down on it. */
    function slaps(dt, every) {
        if (!slap) {
            if ((slapIn -= dt) > 0 || gap() > 270) return; slapIn = every; const v = rig.t, x = v.x + v.vx * 34, z = v.z + v.vz * 34, d = Math.max(96, Math.hypot(x - X, z - Z)), a = Math.atan2(x - X, z - Z), at = { x: X + Math.sin(a) * d, z: Z + Math.cos(a) * d };
            warn(at, SLAP.r, SLAP.warn); slap = { at, a, d, t: 0, leaf: m.leaves[1], was: m.leaves[1].parent.rotation.y, hit: false }; return;
        }
        const s = slap, { leaf } = s; s.t += dt; leaf.parent.rotation.y = s.a + Math.PI - m.root.rotation.y - m.body.rotation.y;
        const long = Math.hypot(s.d, 80) / 104, low = -(Math.PI / 2 + Math.atan2(80, s.d)) + 0.2, up = clamp01(s.t / SLAP.warn), down = clamp01((s.t - SLAP.warn + 7) / 7), back = clamp01((s.t - SLAP.warn - 22) / 30);
        leaf.rotation.x = -0.5 + 0.75 * up * (1 - down) + (low + 0.5) * down * (1 - back); leaf.scale.set(0.9 + 0.5 * up * (1 - back), 0.9 + (long - 0.9) * up * (1 - back), 0.9);
        if (down >= 1 && !s.hit) { s.hit = true; addShake(0.3); _playFarm('snap'); puff(s.at.x, F + 2, s.at.z, 9, 46, EARTH); puff(s.at.x, F + 12, s.at.z, 4, 40, LEAF); const dx = rig.t.x - s.at.x, dz = rig.t.z - s.at.z, d = Math.hypot(dx, dz) || 1; if (d < SLAP.r + 8) { rig.shove(Math.sin(s.a) * 3 + dx / d * 1.4, Math.cos(s.a) * 3 + dz / d * 1.4, 110); shout = 0.7; } }
        if (back >= 1) { leaf.parent.rotation.y = s.was; leaf.scale.setScalar(0.9); leaf.rotation.x = -0.5; slap = null; }
    }
    const still = () => { if (slap) { slap.leaf.parent.rotation.y = slap.was; slap.leaf.scale.setScalar(0.9); slap.leaf.rotation.x = -0.5; slap = null; } clearWarnings(); };

    // --- The rope -------------------------------------------------------------------------------------------------------------------------
    /** The next one who helps: he leaves the edge of the patch and takes hold before the tractor. */
    function call() {
        if (crew >= 4) return; _playKillConfirm(); heal(8);
        if (crew < 3) { stuck[crew].slot = { i: crew }; stuck[crew].glad = 40; banner(...[['Grandpa takes hold', 'Pull while she gives, ease off while she holds'], ['The cow takes hold of Grandpa', 'Pull!'], ['The little car hooks on in front', 'Pull!']][crew]); }
        else { mole = M.mole(0); mole.root.position.set(X - 74, F - 40, Z - 20); mole.root.rotation.y = 1.7; scene.add(mole.root); _playFarm('squeak'); puff(X - 74, F, Z - 20, 8, 30, EARTH); banner('And a mole, from below', 'Now all together!'); }
        crew++;
    }
    function pull(dt) {
        loose -= dt; calling -= dt; const d = gap(-36);
        if (!hitched) { rope.hide(); if (loose <= 0 && gap() < 128) { hitched = true; _playFarm('tool'); if (!pulled) banner('The rope is on her', 'Drive away from her to pull. Press on while she gives, and ease off while she holds.'); } }
        else {
            const taut = leash(g.x, g.z, HITCH), pulling = taut && rig.t.v > 0.25, k = stalled() ? (pulling ? 0 : tow.step(dt, false)) : tow.step(dt, pulling);
            if (pulling) wheelspin(dt); if (stalled()) { tow.strain = 0; tow.holds = false; }
            if (k === 1) { pulled = Math.min(CAPS[crew], pulled + PULL * dt * (crew === 4 ? 2 : 1)); if (Math.random() < 0.35 * dt) puff(X + rnd(-56, 56), F + 2, Z + rnd(-56, 56), 1, 24, EARTH); shout = Math.max(shout, 0.35); }
            if (k === -1) { hitched = false; loose = 60; pulled = Math.max(crew ? CAPS[crew - 1] - 0.05 : 0, pulled - 0.1); rig.t.v *= 0.3; rig.shove(Math.sin(rig.t.heading) * 3, Math.cos(rig.t.heading) * 3, 0); shout = 0.8; banner('The rope has slipped off', 'Pull while the rope is green. When it turns red, take your foot off, or it will snap.'); }
            if (hitched) rope.between(_a.set(g.x, F + 90 + m.body.position.y, g.z).addScaledVector(_b.set(rig.t.x - g.x, 0, rig.t.z - g.z).normalize(), 14), rig.spot(-36, _b).setY(F + 15), tow.holds ? 0.35 + 0.65 * tow.strain : tow.strain);
        }
        m.body.position.y = DEEP + 34 * pulled + (hitched && d > 90 && !tow.holds ? Math.sin(t * 0.7) * 0.8 : 0);
        m.body.rotation.x = hitched ? near(m.body.rotation.x, tow.holds ? -0.03 : 0.05, 0.004 * dt) : near(m.body.rotation.x, 0, 0.004 * dt);
        helpers(dt); if (mole) { mole.root.position.y = near(mole.root.position.y, F - 4, 1.2 * dt); mole.root.position.x = near(mole.root.position.x, X - 58, 0.3 * dt); mole.paws.forEach((p, i) => { p.rotation.x = -1.2 - 0.4 * Math.sin(t * 0.4 + i); }); }
    }
    /** The row of them before the tractor, each holding on to the one behind. */
    function helpers(dt) {
        rig.spot(28, _b).setY(F + 22);
        for (const o of stuck) if (o.slot) {
            const { i } = o.slot, p = rig.spot(84 + i * 62, _a), there = Math.hypot(p.x - o.x, p.z - o.z); if (hitched) { field.walk(o, p.x, p.z, there > 30 ? 3.4 : 2.4, dt); if (there < 40) o.yaw = turn(o.yaw, rig.t.heading, 0.2 * dt); } else field.walk(o, o.x, o.z, 1, dt);
            if (hitched && there < 60) ropes[i].between(_b, _a.set(o.x, F + 24, o.z), 0); else ropes[i].hide(); _b.set(o.x, F + 24, o.z);
        }
    }

    // --- She runs -------------------------------------------------------------------------------------------------------------------------
    function chase(dt) {
        out = Math.min(1, out + dt / 46); leapIn -= dt; startled -= dt; deaf -= dt; cry -= dt; const s = 1 - (1 - RUN.size) * out; m.root.scale.setScalar(s); m.body.rotation.x = 0;
        const p = rig.spot(RUN.bucket, _a), bx = p.x, bz = p.z, near2 = Math.hypot(bx - g.x, bz - g.z), dx = g.x - rig.t.x, dz = g.z - rig.t.z, d = Math.hypot(dx, dz) || 1; let v = 0, up = 0;
        if (out < 1) up = Math.sin(out * Math.PI) * 70;
        else if (mode === 'run') {
            if (startled > 0) { m.body.rotation.z = Math.sin(t * 0.9) * 0.05; cry = 20; }
            else if (leap > 0) { leap -= dt; v = 4.2; up = Math.sin(clamp01(leap / 30) * Math.PI) * 34; if (leap <= 0) { puff(g.x, F, g.z, 7, 36, EARTH); addShake(0.12); } }
            else {
                m.body.rotation.z = 0; let a = d < 300 ? Math.atan2(dx, dz) : yaw + Math.sin(t * 0.02) * 0.3; const mx = g.x / RUN.x, mz = (g.z - (RUN.z0 + RUN.z1) / 2) / ((RUN.z1 - RUN.z0) / 2), edge = Math.max(Math.abs(mx), Math.abs(mz));
                if (edge > 0.7) { const home = Math.atan2(-g.x, (RUN.z0 + RUN.z1) / 2 - g.z), k = clamp01((edge - 0.7) / 0.3); a += wrap(home + (wrap(home - a) > 0 ? -1 : 1) * 0.8 - a) * k; }
                yaw = turn(yaw, a, 0.07 * dt); v = d < 300 ? RUN.pace : 0.6;
                if (near2 < 92 && leapIn <= 0) { side = wrap(rig.t.heading - Math.atan2(dx, dz)) > 0 ? -1 : 1; const b = rig.t.heading + side * 1.45; yaw = b; leap = 30; leapIn = 190; _playFarm('squeak'); shout = 0.5; if (!me.told) { me.told = true; banner('She leaps aside!', 'Drive up close behind her and honk with [fire]: she stops with fright.'); } }
            }
            g.x = Math.max(-RUN.x, Math.min(RUN.x, g.x + Math.sin(yaw) * v * dt)); g.z = Math.max(RUN.z0, Math.min(RUN.z1, g.z + Math.cos(yaw) * v * dt));
            if (rig.id === 'loader' && rig.tool && near2 < RUN.scoop && leap <= 0) { mode = 'held'; rig.tool = false; rig.load = 0.2; _playFarm('tool'); _playKillConfirm(); heal(10); shout = 1; banner('In the bucket!', 'Take her to the cart and tip her in with [missile].'); }
        } else if (mode === 'held') {
            g.x = near(g.x, bx + Math.sin(rig.t.heading) * 8, 6 * dt); g.z = near(g.z, bz + Math.cos(rig.t.heading) * 8, 6 * dt); up = 34; yaw = turn(yaw, rig.t.heading + Math.PI, 0.1 * dt); m.body.rotation.z = Math.sin(t * 0.4) * 0.1;
            if (rig.tool) { rig.load = 0; if (Math.hypot(bx - CART.x, bz - CART.z) < RUN.tip) { mode = 'cart'; ended = 0; me.from = [g.x, g.z]; } else { mode = 'run'; leap = 30; leapIn = 190; yaw = rig.t.heading; banner('Out she jumps again', 'You tipped the bucket too early. Do it only when you stand at the cart.'); } }
        } else { // into the cart
            ended = Math.min(1, ended + dt / 36); g.x = me.from[0] + (CART.x - me.from[0]) * ended; g.z = me.from[1] + (CART.z - me.from[1]) * ended; up = 34 + 4 * ended + Math.sin(ended * Math.PI) * 46; yaw = turn(yaw, -Math.PI / 2, 0.1 * dt); m.body.rotation.z = 0;
            if (ended >= 1 && unit.hp > 0) { unit.hp = 0; m.legs.forEach(l => { l.visible = false; }); _playFarm('pop'); addShake(0.3); sparkle(_a.set(g.x, F + 130, g.z), GOLD, 40); for (const o of stuck) o.glad = 200; }
        }
        m.body.position.y = 22 * out + (DEEP + 34) * (1 - out); g.y = F + up; m.root.rotation.y = yaw; m.legs.forEach((l, i) => { l.visible = mode !== 'cart'; l.rotation.x = v ? Math.sin(t * 0.42 + i * Math.PI) * 0.9 : mode === 'held' ? Math.sin(t * 0.6 + i * 2) * 0.7 : 0; });
        me.x = g.x; me.z = g.z; me.r = mode === 'run' && !rig.tool && leap <= 0 && out >= 1 ? 30 : 0;
        cart.grain(0);
        for (const o of stuck) if (o.slot) field.walk(o, ...o.to, 2, dt);
    }

    const nearRoot = () => uncut().reduce((a, r) => { const d = Math.hypot(X + Math.sin(r.a) * 140 - rig.t.x, Z + Math.cos(r.a) * 140 - rig.t.z); return a && a.d <= d ? a : { r, d }; }, null)?.r;
    const fight = phases(() => unit.hp, [
        { note: () => tr`Mow the weeds round the turnip: ${Math.min(100, Math.round(weeds.grid.share / CLEARED * 100))}%. Drive out of the red rings, she throws things there.`, aim: () => { const i = weeds.grid.nearest(rig.t.x, rig.t.z, 40); return i < 0 ? _a.set(X, F + 60, Z) : _a.set(weeds.grid.x(i), F + 40, weeds.grid.z(i)); },
            step(dt) { if (rig.id === 'combine') weeds.mow(rig.t); slaps(dt, SLAP.every); }, done: () => weeds.grid.share >= CLEARED },
        { title: 'There are her roots', sub: 'Her roots still hold her. Drive across each of them with the plough down.', enter() { still(); slapIn = 160; ouch(1); ride('tractor'); rig.load = 0; },
            note: () => (rig.tool ? tr`Lower the plough with [missile] and drive across her roots. Roots that still hold: ${uncut().length}.` : 'The plough is up and does not turn the earth. Press [missile] to lower it.'), aim: () => { const r = nearRoot(); return r ? _a.set(X + Math.sin(r.a) * 145, F + 24, Z + Math.cos(r.a) * 145) : _a.set(X, F + 60, Z); },
            step(dt) {
                slaps(dt, SLAP.every * 1.4); if (!rig.tool) return; const p = rig.spot(-44, _a), px = p.x - X, pz = p.z - Z; if (Math.abs(rig.t.v) > 0.2) field.soil.furrow(p.x, p.z, rig.t.heading);
                for (const r of uncut()) { const s = Math.sin(r.a), c = Math.cos(r.a), along = px * s + pz * c, off = Math.abs(px * c - pz * s); if (off < ROOT.wide && along > ROOT.from && along < ROOT.to + 6) { r.cut = true; _playFarm('snap'); _playKillConfirm(); heal(6); shout = 1; puff(p.x, F + 2, p.z, 10, 44, EARTH); sparkle(_b.set(p.x, F + 20, p.z), GOLD, 12); if (uncut().length) banner(tr`Root ${roots.length - uncut().length}/${roots.length}`, ''); } }
            }, done: () => !uncut().length },
        { title: 'Now pull!', sub: 'The roots are cut. Drive up to her with the tractor: the rope ties itself on. Then drive away and pull.', enter() { still(); rig.tool = false; rig.lock = true; },
            note: () => (!hitched ? 'Drive up close to the turnip. The rope ties itself on.' : stalled() ? 'You are too weak on your own, she will not budge. Honk with [fire] to call the neighbours.' : tow.holds ? 'She holds fast. Ease off now, or the rope will snap!' : 'She gives way. Drive on and pull!'), aim: () => (stalled() && crew < 3 ? _a.set(stuck[crew].x, F + 60, stuck[crew].z) : _a.set(g.x, F + 110, g.z)),
            step: pull, done: () => pulled >= 1 },
        { title: 'Pop! And off she runs', sub: 'The turnip is out, and she runs! Go after her with the loader and scoop her up in the bucket.', enter() {
            rope.hide(); ropes.forEach(r => r.hide()); rig.lock = false; m.legs.forEach(l => { l.visible = true; }); for (const r of roots) m.root.remove(r.g); _playFarm('pop'); ouch(1); addShake(0.6); puff(X, F + 4, Z, 26, 90, EARTH); sparkle(_a.set(X, F + 60, Z), GOLD, 40); for (const o of stuck) { o.glad = 90; o.slot = { i: 9 }; }
            hole.visible = true; if (mole) scene.remove(mole.root); me.r = 0; ride('loader'); rig.load = 0; },
            note: () => (mode === 'held' ? 'You have her. Take her to the cart and tip her in with [missile].' : startled > 0 ? 'She has stopped with fright. Drive into her with the bucket down and scoop her up!' : !rig.tool ? 'The bucket is up. Press [missile] to lower it.' : 'Drive up close behind her and honk with [fire]. She stops, and then you can scoop her up.'), aim: () => (mode === 'held' ? _a.set(CART.x, F + 90, CART.z) : _a.set(g.x, g.y + 100, g.z)),
            step: chase, done: () => false },
    ]);
    const hole = new THREE.Mesh(new THREE.CircleGeometry(50, 36).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x24150c, roughness: 1, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })); hole.position.set(X, F + 0.8, Z); hole.visible = false; scene.add(hole);
    const progress = () => [Math.min(1, weeds.grid.share / CLEARED), 1 - uncut().length / roots.length, pulled, mode === 'held' ? 0.6 : mode === 'cart' ? 1 : 0].reduce((sum, k, i) => sum + (i < fight.index ? 1 : i === fight.index ? k : 0), 0);
    return {
        unit, fight, gentle: true, maxHp: 400, hp: () => (unit.hp > 0 ? Math.max(1, 400 - 100 * progress()) : 0), angry: () => fight.index >= 2,
        /** The horn: it calls the next one to the rope, and it frightens her when she is loose. */
        horn() {
            if (fight.index === 2 && stalled() && calling <= 0) { calling = 50; call(); }
            if (fight.index === 3 && mode === 'run' && gap() < 240 && deaf <= 0 && leap <= 0) { startled = 100; deaf = 230; leapIn = Math.max(leapIn, 100); shout = 1; _playFarm('squeak'); }
        },
        now: { get slap() { return slap; }, get hitched() { return hitched; }, get pulled() { return pulled; }, get crew() { return crew; }, get mode() { return mode; }, get startled() { return startled > 0; }, get deaf() { return deaf > 0; }, get stalled() { return stalled(); }, tow, roots, at: g },
        tick(dt) {
            t += dt; stepWarnings(dt); if (unit.hp > 0) fight.step(dt); unit.group.position.set(g.x, F + 50, g.z);
            shout = Math.max(0, shout - 0.02 * dt); m.mouth(Math.max(shout, slap ? 0.6 : 0, cry > 0 ? 0.9 : 0)); const held = fight.index < 3; alive(m, t, { yaw: held ? Math.PI + m.body.rotation.y : yaw, x: g.x, z: g.z, cross: startled > 0 || mode === 'held' ? -0.4 : unit.hp > 0 ? 0.35 : -0.15 });
            if (held) m.body.rotation.y = turn(m.body.rotation.y, wrap(Math.atan2(rig.t.x - X, rig.t.z - Z) - Math.PI), 0.012 * dt); else m.body.rotation.y = 0;
            for (const r of roots) if (r.cut && r.gone < 1) { r.gone = Math.min(1, r.gone + dt / 50); r.mesh.scale.set(1 - 0.4 * r.gone, 1 - 0.7 * r.gone, 1 - 0.62 * r.gone); }
        },
        end() { still(); rope.hide(); ropes.forEach(r => r.hide()); if (mole) scene.remove(mole.root); for (const o of stuck) o.slot = null; rig.clear(); },
        /** After the end she sits in the cart and makes the best of it. */
        rest(dt) { t += dt; m.mouth(0.3); alive(m, t, { yaw, x: g.x, z: g.z, cross: -0.3 }); },
    };
}
