/**
 * Puts a player with limits (human.js) between a scripted pilot and the game. Runs in the page; tests/players.mjs serves three modules of the game
 * wrapped, so that what a pilot does (`simulate`, `aimAt`, the missile and the bomb) comes here first.
 *
 *   const report = await sit({ profile, seed, signs })     before the pilot starts; report() → { log, eyes, blows, corrections, lost }
 *
 *   hands   The pilot's keys and aim are a wish. It arrives late, the aim in corrections that miss a little, the keys as far as fingers and presses go.
 *   eyes    A goal, a target or a part of a boss exists for the pilot only once it has been noticed: by its pointer on the display, by the cone over it, or
 *           itself. Until then the pilot is sent about the room as somebody who is looking for it. `signs`: how large and how clear pointer and cone
 *           really are at each stage, from pictures (tests/players.mjs --signs).
 *   reflex  The pilots do not dodge. Here the player does: after the flash of a blow (hardmode) and before a shot that would hit, a reaction time later, and
 *           as often in the right way as practice has taught. In a jet only: at the wheel of anything else there are no reflexes yet.
 * It knows walls as the pilot does, and never misreads a text: a real child will do worse there.
 */
import { attention, chance, fingers, frames, known, late, noticeRate } from './human.js';

const DEGREES = 38; // the width of a screen, seen from a chair
const ORDER = ['fire', 'throttleDown', 'yawLeft', 'yawRight', 'pitchUp', 'pitchDown', 'rollLeft', 'rollRight', 'throttleUp'];

export async function sit({ profile: p, seed = 1, signs = {} }) {
    const load = m => import(`/src/${m}`);
    const [{ _toyboxDebug: T }, { state }, { plane }, { keys }, { camera }, { solidWorld }, { vehicle, sight }, { updateCamera }, { duelNow }, { airUnits, enemyBullets }, arcadeReal, { arcade }, { contactAt, losFrom }, { tank }, { flight }, { segmentHits }] = await Promise.all(
        ['toybox/index.js', 'state.js', 'player/plane.js', 'input.js', 'core/scene.js', 'world/solidWorld.js', 'player/vehicle.js', 'player/camera.js', 'toybox/hardmode.js', 'entities/registry.js', 'player/arcade.js?real', 'player/flightMode.js', 'sim/planeContact.js', 'player/vehicles/tank.js', 'game/hardmode.js', 'combat/hitShapes.js'].map(load));
    const V = THREE.Vector3, UP = new V(0, 1, 0), luck = chance(seed), hands = fingers(p, ORDER), mind = attention(p, luck), S = () => solidWorld().solids, W = innerWidth, H = innerHeight;
    const log = []; let n = 0, corrections = 0; const now = () => +(n / 60).toFixed(3), put = (e, more) => log.push({ t: now(), e, ...more });
    const nose = new V(0, 0, 1), forward = () => nose.set(0, 0, 1).applyQuaternion(plane.quaternion), lag = frames(p.lag);

    // --- Eyes -----------------------------------------------------------------------------------------------------------------
    const real = { goal: T.goal, boss: T.boss, units: T.units }, gaze = { x: 0, y: 0 }, _p = new V(), _u = new V();
    /** On the screen: { x, y } from -1 to 1, `in`: within it, and how many pixels a thing of that radius has across. */
    function screen(pos, radius) { const far = camera.position.distanceTo(pos); _p.copy(pos).project(camera); const ahead = _p.z < 1; return { x: ahead ? _p.x : -_p.x, y: ahead ? _p.y : -_p.y, in: ahead && Math.abs(_p.x) < 1 && Math.abs(_p.y) < 1, size: H * radius / (far * Math.tan(camera.fov * Math.PI / 360)) }; }
    const off = (x, y) => Math.hypot((x - gaze.x) * DEGREES / 2, (y - gaze.y) * DEGREES / 2 * H / W);
    const open = pos => { const c = camera.position; _p.subVectors(pos, c).normalize(); return losFrom(S(), c.x, c.y, c.z, _p.x, _p.y, _p.z, pos.x, pos.y, pos.z, 0); };
    const sign = kind => signs[T.run.task]?.[kind] ?? signs.all?.[kind] ?? { size: kind === 'pointer' ? 24 : 0.7, contrast: 0.5 };
    const others = () => real.units.call(T).filter(u => u.hp > 0).length + enemyBullets.length * 0.5 + (real.boss.call(T) ? 1 : 0);
    const seen = { goal: null, at: null, where: new V(), id: 0, by: null, since: 0 }, units = new Map(), eyes = [], hubs = T.map.starts.map(([x, y, z]) => new V(x, y + 40, z)); let hub = 0;
    /** The three ways to find a thing that is pointed at → which one it was, or null. */
    function find(pos, dt, radius = 20) {
        const at = screen(pos, radius), crowd = others(), out = !at.in || Math.abs(at.x) > 0.86 || at.y > 0.62 || at.y < -0.72, ways = [];
        const a = Math.atan2(at.y * H, at.x * W), px = out ? Math.cos(a) * 0.62 : at.x, py = out ? Math.sin(a) * 0.5 : at.y, ptr = sign('pointer'), cone = sign('cone');
        ways.push(['pointer', noticeRate(p, { size: ptr.size, contrast: ptr.contrast, off: off(px, py), moving: out, others: crowd })]);
        if (at.in) {
            const clear = open(pos), tall = Math.min(150, Math.max(18, camera.position.distanceTo(pos) * 0.11));
            ways.push(['cone', noticeRate(p, { size: screen(pos, tall / 2).size * cone.size, contrast: cone.contrast * (clear ? 1 : 0.32), off: off(at.x, at.y), moving: true, others: crowd })]);
            if (clear) ways.push(['itself', noticeRate(p, { size: at.size, contrast: 0.35, off: off(at.x, at.y), others: crowd })]);
        }
        const all = ways.reduce((s, w) => s + w[1], 0); if (!luck.happens(all, dt)) return null;
        let k = luck.rnd() * all; for (const [by, r] of ways) if ((k -= r) <= 0) return by;
        return 'pointer';
    }
    /** One thing that is pointed at: it is new when it jumps, and has to be noticed again. */
    function follow(o, pos, id, dt, radius) {
        if (!pos) { o.at = null; o.by = null; return; }
        if (!o.at || o.id !== id || o.at.distanceTo(pos) > 90) { o.old = o.by ? o.at?.clone() ?? null : null; o.by = null; o.since = n; o.id = id; o.start = screen(pos, radius).in; o.named = true; if (o === seen) put('goal', { id, seen: o.start }); }
        (o.at ??= new V()).copy(pos);
        if (o.by === null && !mind.away) { o.by = find(o.at, dt, radius); if (o.by) eyes.push({ task: T.run.task, what: o === seen ? 'goal' : 'part', by: o.by, ms: Math.round((n - o.since) / 0.06), inView: o.start }); }
    }
    function look(dt) {
        const boss = real.boss.call(T), g = real.goal.call(T), phase = `${T.run.task}.${boss?.fight?.index ?? 0}`;
        follow(seen, g ?? null, phase, dt, boss ? 45 : 16);
        const duty = duelNow()?.feat?.goal?.(); if (boss) follow(part, duty ?? boss.aim(), `${phase}${duty ? '!' : ''}`, dt, 30); else part.at = null;
        for (const u of real.units.call(T)) {
            if (u.hp <= 0) { units.delete(u); continue; }
            const s = screen(u.group.position, 22), visible = s.in && s.size > 2 && open(_u.copy(u.group.position).setY(u.group.position.y + (T.stage().up ?? 0) + 4));
            if (visible && (units.has(u) || (!mind.away && luck.happens(noticeRate(p, { size: s.size, contrast: 0.35, off: off(s.x, s.y), moving: true, others: others() }), dt)))) units.set(u, n);
            else if (units.has(u) && n - units.get(u) > p.memory * 60) units.delete(u);
        }
        const at = part.by ? part.at : seen.by ? seen.at : null, s = at && screen(at, 1); // the eyes rest on what they have found, else they wander about the middle
        if (s?.in) { gaze.x = s.x; gaze.y = s.y; } else { gaze.x = luck.bell() * 0.3; gaze.y = luck.bell() * 0.25; }
        if (!seen.by && n % 240 < dt) hub = Math.floor(luck.rnd() * hubs.length);
    }
    const part = { at: null, id: '', by: null, since: 0 };
    const guess = old => old ?? hubs[hub];
    T.goal = () => { const g = real.goal.call(T); return !g || seen.by || !seen.at ? g : guess(seen.old); };
    T.units = () => { // those that have been noticed; and whoever the pointer stands on, once that has been
        const all = real.units.call(T), known = all.filter(u => units.has(u)); if (known.length || !seen.by || !seen.at) return known;
        const near = all.filter(u => u.hp > 0).sort((a, b) => a.group.position.distanceTo(seen.at) - b.group.position.distanceTo(seen.at))[0]; return near && near.group.position.distanceTo(seen.at) < 500 ? [near] : [];
    };
    const masks = new WeakMap();
    T.boss = () => {
        const b = real.boss.call(T); if (!b) return null;
        if (!masks.has(b)) masks.set(b, Object.create(b, { aim: { value: () => (part.at ? part.by ? part.at : guess(part.old) : b.aim()) }, trigger: { value: () => (duelNow()?.feat?.goal ? null : b.trigger?.()) } }));
        return masks.get(b);
    };

    // --- Hands ----------------------------------------------------------------------------------------------------------------
    const wishKeys = late(lag * 0.6), wishAim = late(lag), wishStick = late(lag), hand = new V(0, 0, 1), target = new V(0, 0, 1), stick = { x: 0, y: 0, tx: 0, ty: 0 }, soon = [];
    let desire = null, nextLook = 0, held = [], turretMiss = 0;
    const blur = (dir, far) => { const e = p.miss[0] + p.miss[1] * far, side = _p.crossVectors(UP, dir).normalize(), x = luck.bell() * e, y = luck.bell() * e * 0.7; return dir.clone().addScaledVector(side, x).addScaledVector(new V().crossVectors(dir, side), y).normalize(); };
    function aim(dt) {
        const wanted = reflex.dir ?? wishAim(n, desire?.clone() ?? null); if (!wanted) return;
        const due = n >= nextLook || (reflex.dir && !reflex.begun);
        if (due && !mind.away) { const way = clearOf(wanted); target.copy(blur(way, hand.angleTo(way))); nextLook = n + frames(luck.time([p.correct, p.correct * 0.25])); corrections++; if (reflex.dir) reflex.begun = true; }
        const d = hand.angleTo(target); if (d > 1e-4) hand.lerp(target, Math.min(1, p.hand * dt * (0.4 + Math.min(1, d)) / d)).normalize();
        arcadeReal.aimAt(hand);
    }
    /** Classic flight: the cursor instead of an aim that stands in the world. */
    function cursor(dt, x, y) {
        const w = wishStick(n, [x, y]) ?? [0, 0]; let [wx, wy] = w;
        if (reflex.dir) { const l = reflex.dir.clone().applyQuaternion(plane.quaternion.clone().invert()); wx = Math.max(-0.7, Math.min(0.7, -Math.atan2(l.x, l.z) * 1.6)); wy = Math.max(-0.7, Math.min(0.7, Math.atan2(l.y, Math.hypot(l.x, l.z)) * 1.6)); }
        if (n >= nextLook && !mind.away) { const e = p.miss[0] + p.miss[1] * Math.hypot(wx - stick.x, wy - stick.y); stick.tx = wx + luck.bell() * e; stick.ty = wy + luck.bell() * e; nextLook = n + frames(luck.time([p.correct, p.correct * 0.25])); corrections++; }
        const k = Math.min(1, p.hand * 2.5 * dt); stick.x += (stick.tx - stick.x) * k; stick.y += (stick.ty - stick.y) * k; state._mouseNDC.x = stick.x; state._mouseNDC.y = stick.y;
    }
    const turn = tank.aimAt; // the turret goes where the mouse points: late, and a little beside it
    const turret = late(lag); tank.aimAt = function (yaw, far) { const w = turret(n, [yaw, far]) ?? [yaw, far]; if (n >= nextLook) { turretMiss = luck.bell() * p.miss[0] * 1.5; nextLook = n + frames(p.correct); corrections++; } if (!mind.away) turn.call(tank, w[0] + turretMiss, w[1]); };

    // --- Reflexes -------------------------------------------------------------------------------------------------------------
    const reflex = { dir: null, until: 0, begun: false }, practice = {}, blows = {}; let blow = null, stage = '', marks = 0, dodgeAt = null, calm = 0, wasFeat = null;
    const _to = new V(), ROOM = 20;
    /** How much of the way ahead is free of whoever flies or stands there: his real shape, with room for the wings. */
    const bodies = (dir, far) => { let k = 1; for (const u of airUnits) { if (u.hp <= 0 || u.group.userData.through || u.group.position.distanceTo(plane.position) > far + 260) continue; for (const part of [0.35, 0.7, 1]) if (part <= k && segmentHits(u.group, plane.position, _to.copy(plane.position).addScaledVector(dir, far * part), ROOM)) { k = part - 0.35; break; } } return k; };
    /** The way that is wanted, or the nearest one that does not end in somebody. */
    function clearOf(dir) {
        const far = 60 + 60 * state.speed; if (bodies(dir, far) === 1) return dir;
        const side = new V().crossVectors(UP, dir).normalize(), up = new V().crossVectors(dir, side); let top = -9, pick = dir;
        for (const a of [0.4, 0.8, 1.2, 1.7]) for (let k = 0; k < 8; k++) { const b = k * Math.PI / 4, d = dir.clone().multiplyScalar(Math.cos(a)).addScaledVector(side, Math.sin(a) * Math.cos(b)).addScaledVector(up, Math.sin(a) * Math.sin(b)), s = 2 * bodies(d, far) + 1.4 * freeWay(d, 110) - 0.45 * a + 0.2 * d.dot(forward()); if (s > top) { top = s; pick = d; } }
        return pick;
    }
    const freeWay = (dir, far = 130) => { const q = plane.position, hit = {}; return S().segment(q.x, q.y, q.z, q.x + dir.x * far, q.y + dir.y * far, q.z + dir.z * far, 11, 0, hit) === 0 ? 1 : hit.t; };
    const room = d => Math.min(freeWay(d), bodies(d, 110));
    /** The first of these ways that is free, or the freest. */
    const best = ways => ways.map(w => w.normalize()).reduce((a, b) => (room(a) >= Math.min(1, room(b) + 0.15) ? a : b));
    const go = (dir, long) => { reflex.dir = dir; reflex.blow = reflex.kind = null; reflex.until = n + long; reflex.begun = false; };
    /** Out of the way of a blow from `from`. */
    function dodge(kind, from) {
        const f = forward().clone(), away = _p.subVectors(plane.position, from).normalize().clone(), side = new V().crossVectors(UP, away).normalize(); if (side.dot(f) < 0) side.negate();
        const lift = (d, y) => d.clone().addScaledVector(UP, y);
        if (kind === 'nova') return best([away.clone(), lift(away, 0.5), lift(side, 0.4).addScaledVector(away, 0.6)]);
        if (kind === 'wave') { const flat = f.clone().setY(0).normalize(), dy = plane.position.y - (blow.y ?? plane.position.y); return Math.abs(dy) > 36 ? best([flat, flat.clone().applyAxisAngle(UP, 0.8), flat.clone().applyAxisAngle(UP, -0.8)]) : best((dy < -8 ? [-2, 2] : [2, -2]).map(y => lift(flat, y))); }
        if (kind === 'marks') return best([1, -1].map(k => f.clone().applyAxisAngle(UP, k)).concat(lift(f, 0.9)));
        // He aims at where the player will be, flying on: so neither along his line nor along one's own way, but across both
        const across = new V().crossVectors(away, f); if (across.length() > 0.4) return best([across.clone(), across.clone().negate()].map(d => d.normalize().addScaledVector(f, 0.15)).sort((a, b) => b.y - a.y));
        return best([lift(side, 0.6), lift(side.clone().negate(), 0.6), lift(side, -0.6)]);
    }
    function react() {
        if (reflex.dir) reflex.last = n; if (reflex.dir && n > reflex.until) reflex.dir = null;
        const duel = duelNow(), b = duel?.blowNow ?? null;
        if (b !== blow || (b && b.stage !== stage)) {
            if (blow && b !== blow && blow.meshes) { put('tell', { k: blow.kind, st: 'gone' }); practice[blow.kind] = (practice[blow.kind] ?? 0) + 1; }
            if (b?.meshes && (b !== blow || b.stage !== stage)) { put('tell', { k: b.kind, st: b.stage }); if (b.stage === 'warn') marks = 0; }
            if (b?.meshes && b.stage === 'lock' && b.kind !== 'marks') answer(b);
            blow = b; stage = b?.stage ?? '';
        }
        if (b?.kind === 'marks' && b.meshes.length / 2 > marks) { marks = b.meshes.length / 2; answer(b); }
        if (dodgeAt && n >= dodgeAt.t) { const { kind, b: which } = dodgeAt; dodgeAt = null; if (duelNow()?.blowNow === which && !vehicle()) { go(dodge(kind, real.boss.call(T).unit.group.position), kind === 'marks' ? 34 : 170); reflex.blow = kind === 'marks' ? null : which; reflex.kind = kind; } }
        if (reflex.dir && reflex.blow) { if (blow !== reflex.blow) { reflex.dir = reflex.blow = null; } else if (n % 15 === 0 && !mind.away && reflex.kind !== 'lance' && reflex.kind !== 'fan') reflex.dir = dodge(reflex.kind, real.boss.call(T).unit.group.position); } // (until it is over)
        const feat = duel?.feat ?? null;
        if (feat !== wasFeat) { if (feat) put('tell', { k: `feat:${feat.kind}`, st: 'warn' }); else put('tell', { k: `feat:${wasFeat.kind}`, st: 'gone' }); wasFeat = feat; if (feat) feat.answer = luck.rnd() < known(p, practice[`feat:${feat.kind}`] = (practice[`feat:${feat.kind}`] ?? 0) + 1) ? n + frames(luck.time(p.choose)) + 60 : Infinity; } // (a line of text has to be read, too)
        if (feat && n > feat.answer && !mind.away && !vehicle() && !dodgeAt && !reflex.dir && n % 12 === 0) { const d = place(feat); if (d) { go(d, 14); reflex.kind = feat.kind; } }
        if (vehicle() || reflex.dir || dodgeAt || mind.away || n < calm || n % 3) return;
        const v = forward().clone().multiplyScalar(state.speed);
        for (const s of enemyBullets) { // would it hit, and is there time?
            const r = _p.subVectors(plane.position, s.position), w = v.clone().sub(s.velocity), t = -r.dot(w) / w.lengthSq(); if (t < 6 || t > 80 || r.addScaledVector(w, t).length() > 13) continue;
            calm = n + 45; if (luck.rnd() > p.bullets) return;
            const when = frames(luck.time(p.choose)); if (when > t) return;
            const line = s.velocity.clone().normalize(), side = new V().crossVectors(line, UP).normalize(), f = forward(); shotAt = { t: n + when, dir: best([side.clone().multiplyScalar(0.8).add(f), side.clone().multiplyScalar(-0.8).add(f), f.clone().addScaledVector(UP, 0.7)]) }; return;
        }
    }
    let shotAt = null, recent = null;
    function answer(b) { const n0 = practice[b.kind] ?? 0, r = blows[b.kind] ??= { shown: 0, answered: 0, hitAnswered: 0, hitNot: 0 }; r.shown++; recent = { r, yes: false, far: Math.round(plane.position.distanceTo(real.boss.call(T).unit.group.position)) }; if (mind.away || luck.rnd() > known(p, n0)) return; r.answered++; recent.yes = true; dodgeAt = { t: n + frames(luck.time(p.react)), kind: b.kind, b }; }
    /** Where to in what he does with the room (combat/feats.js); null: carry on. */
    function place(feat) {
        const q = plane.position, f = forward().clone().setY(0).normalize(), to = at => { const d = at.clone().sub(q), far = d.length(); if (far < 45) return d.normalize().applyAxisAngle(UP, 1.2); const side = [0, 0.5, -0.5, 1, -1, 1.5, -1.5].map(a => d.clone().normalize().applyAxisAngle(UP, a)); return side.reduce((a, c, i) => { const s = freeWay(c, Math.min(130, far)) - i * 0.12; return s > a[1] ? [c, s] : a; }, [d, -9])[0]; };
        if (feat.kind === 'cover' && feat.spots?.length) return to(feat.spots.reduce((a, c) => (a.distanceTo(q) < c.distanceTo(q) ? a : c)));
        if (feat.kind === 'floor') { const y = feat.spec.y + (feat.spec.down ? -40 : 40); return (feat.spec.down ? q.y > y : q.y < y) ? best([1, -1, 0.5].map(k => f.clone().applyAxisAngle(UP, k - 0.5).setY(feat.spec.down ? -0.8 : 0.8))) : null; }
        if (feat.kind === 'pull') { const from = feat.spec.at[0] ?? real.boss.call(T).unit.group.position; return q.distanceTo(from) < 420 ? best([0, 0.7, -0.7].map(a => q.clone().sub(from).setY(0).normalize().applyAxisAngle(UP, a))) : null; }
        if (feat.kind === 'sweep') return best([f.clone().setY(Math.floor(n / 50) % 2 ? 0.7 : -0.7)]);
        return null;
    }

    const contact = () => { const c = {}, a = plane.position, b = plane.quaternion; contactAt(S(), a.x, a.y, a.z, b.x, b.y, b.z, b.w, 0, c); return c.id ?? null; };
    // --- The seat -------------------------------------------------------------------------------------------------------------
    let hp = state.planeHP, down = false, began = '', dense = 0, keep = null;
    const report = () => ({ log, eyes, blows, corrections, lost: Math.round(mind.lost / 60) });
    const tapped = [];
    globalThis.__player = {
        /** For the overlay of a film (overlay.js). */
        view() { const l = hand.clone().applyQuaternion(plane.quaternion.clone().invert()), lim = v => Math.max(-1, Math.min(1, v)); return { t: n, held, taps: tapped.splice(0), mouse: arcade() || vehicle() ? [lim(-Math.atan2(l.x, l.z) * 1.3), lim(Math.asin(lim(l.y)) * 1.3)] : [stick.x / 0.7, stick.y / 0.7], gaze, away: mind.away, dodging: !!reflex.dir, startled: !!(dodgeAt || shotAt), found: !!(part.at ? part.by : !seen.at || seen.by), down }; },
        aim(dir) { desire = dir.clone(); }, // (arcade flight: a direction in the world)
        tap(name, act) { if (!mind.away && soon.length < 2 && !soon.some(o => o.name === name)) soon.push({ t: n + lag, name, act }); },
        before(dt) {
            const wanted = new Set(ORDER.filter(k => keys[k])); if (reflex.dir && ['nova', 'pull', 'wave'].includes(reflex.kind)) { wanted.add('throttleUp'); wanted.delete('throttleDown'); }
            const wish = wishKeys(n, wanted) ?? new Set(); keep = { keys: { ...keys }, x: state._mouseNDC.x, y: state._mouseNDC.y };
            mind.step(dt, !!real.boss.call(T));
            const before = held; if (!mind.away) held = [...hands.step(wish, dt)]; else hands.step(new Set(before), dt);
            for (const k of ORDER) keys[k] = held.includes(k);
            for (const k of held) if (!before.includes(k)) put('key', { a: k, d: 1, by: k === 'fire' ? 'm' : 'k' }); for (const k of before) if (!held.includes(k)) put('key', { a: k, d: 0 });
            for (let i = soon.length - 1; i >= 0; i--) if (n >= soon[i].t) { const [o] = soon.splice(i, 1); if (hands.spend()) { o.act(); tapped.push(o.name); put('key', { a: o.name, d: 1, by: 'k' }); put('key', { a: o.name, d: 0 }); } }
            if (vehicle() || state._playerDown) { hand.copy(forward()); desire = null; } else if (arcade()) aim(dt); else cursor(dt, keep.x, keep.y);
            const cracks = duelNow()?.poise.cracks ?? 0; if (cracks > 0.85 && keys.fire && luck.happens(p.tactics, dt)) this.missile?.();
        },
        after(dt) {
            for (const k of ORDER) keys[k] = keep.keys[k]; if (!arcade()) { state._mouseNDC.x = keep.x; state._mouseNDC.y = keep.y; }
            n += dt; updateCamera(dt); camera.updateMatrixWorld();
            const phase = real.boss.call(T)?.fight?.index ?? 0, at = `${T.run.task}.${phase}`; if (at !== began) { began = at; put('stage', { i: T.run.task, step: T.list[T.run.task].step, phase }); }
            if (state.planeHP < hp) { put('hurt', { n: hp - state.planeHP }); if (recent && blow?.meshes && hp - state.planeHP >= 26) { recent.r[recent.yes ? 'hitAnswered' : 'hitNot']++; put('tell', { k: blow.kind, st: 'hit', yes: recent.yes, far: recent.far }); } } hp = state.planeHP;
            if (state._playerDown !== down) { down = state._playerDown; if (down) { put('down', { why: hp > 0 ? reflex.dir ? 'crash while dodging' : 'crash' : 'shot', p: plane.position.toArray().map(Math.round), after: n - (reflex.last ?? -999), id: contact(), far: real.boss.call(T) ? plane.position.clone().sub(real.boss.call(T).unit.group.position).toArray().map(Math.round) : null, y: plane.position.y | 0, v: +state.speed.toFixed(1), near: Math.round(Math.min(...airUnits.filter(u => u.hp > 0 && !u.isBoss).map(u => u.group.position.distanceTo(plane.position)), 999)) }); reflex.dir = dodgeAt = shotAt = null; } }
            if (down) return;
            if (shotAt && n >= shotAt.t) { go(shotAt.dir, 26); shotAt = null; }
            if (Math.floor(n) % 6 === 0) look(6); react();
            if (log.at(-1)?.st === 'lock') dense = n + 90;
            if (Math.floor(n) % 6 === 0 || n < dense) { sight(_p, nose); const g = seen.at, r = v => v.toArray().map(x => +x.toFixed(1)); put('s', { p: r(plane.position), f: nose.toArray().map(x => +x.toFixed(4)), v: +state.speed.toFixed(2), hp: Math.round(state.planeHP), g: g && r(g) }); }
        },
    };
    hand.copy(forward()); put('start', { v: 1, place: T.place.id, hard: !!flight.hard, craft: vehicle()?.id ?? 'plane', input: 'kbm', who: `bot: ${p.name}`, seed });
    const W2 = await load('combat/weapons.js?real'); globalThis.__player.missile = () => globalThis.__player.tap('missile', W2.tryFireMissile);
    return () => { const r = T.result(); put('end', { done: T.run.done, stars: r.stars, points: r.points, times: T.run.times.map(x => +x.toFixed(1)), crashes: T.run.crashes, losses: T.run.losses }); return report(); };
}
