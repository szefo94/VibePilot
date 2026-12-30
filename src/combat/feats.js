/**
 * What a boss in hardmode does with the place he is in: the second half of a duel (combat/duel.js), begun between two combos.
 * Which boss has which two, and with what furniture: toybox/duelPlaces.js and entities/bossDuels.js. How long and how hard: sim/duel.js FEATS.
 *
 *   createFeat(spec, on)   → { kind, stage, over, won, alone, say, count, spec, spots, step(dt), end() } or null: it cannot be done here and now
 *       spec: { kind, at: [Vector3 …], say, name, color, y, down, behind }: the points are resolved already
 *       on: { at(out), size, range, top(), velocity(out), shelter(a, b), free(p, r), flat(), box, hit(damage, from), heal(share), stagger(), shake(n) }
 *           shelter: is b spared by a blast at a?   free: is there room for a ball?   box: { min, max } of the room  hit(0): dodged
 *
 *   cover    alone  a blast through the whole room: only what is behind something solid is spared. Green rings show where that is
 *   sweep    alone  two beams turn about a thing of the room, at the player's height: over them, under them, or behind something
 *   pull     alone  everything is drawn to one point: fly away from it; whoever gets there is hurt
 *   floor           the place fills up to the height `y`, or from the ceiling down to it (`down`)
 *   wires           fences of light between things of the room
 *   jets            columns burst from things of the room, always from those nearest to the player
 *   feed            things of the room lend him strength: hardly anything hurts him until each has been shot or flown through; then he staggers
 *   helpers         little ones come out of the furniture and make for him; whoever gets there mends him
 *   lure            his next blows are single lances: stand so that a marked thing is in their line, and he brings it down on himself
 *
 * `alone`: he does nothing else meanwhile, and is out of breath after it. The others go on beside his combos.
 */
import { _playKeyClick, playBeamHum, playBossRoar, playGlass, playNova } from '../audio.js';
import { camera, scene } from '../core/scene.js';
import { GLOW, PUFF, SPARK, emit, sparkle } from '../effects/particles.js';
import { addShake } from '../effects/shake.js';
import { destroyAirUnit } from '../entities/airUnits.js';
import { plane } from '../player/plane.js';
import { FEATS, lanceHits, needs, wrap } from '../sim/duel.js';
import { makeUnit } from '../toybox/toys.js';
import { trigger } from '../toybox/triggers.js';
import { glowing, shapeOf } from './duelShapes.js';

const WHITE = 0xffffff, SAFE = 0x6dff9a, UP = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1), TAU = Math.PI * 2;
const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _d = new THREE.Vector3(), _mouth = new THREE.Vector3();
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), any = (a, b) => a + Math.random() * (b - a);
const rgb = hex => [(hex >> 16 & 255) / 255, (hex >> 8 & 255) / 255, (hex & 255) / 255];
const nearest = list => list.reduce((a, b) => (a && a.distanceToSquared(plane.position) <= b.distanceToSquared(plane.position) ? a : b), null);
/** A rod of radius r from a to b. */
function span(m, a, b, r) { m.position.copy(a); _v.subVectors(b, a); const len = _v.length(); m.scale.set(r, r, len); if (len) m.quaternion.setFromUnitVectors(Z, _v.divideScalar(len)); }
/** A hoop that faces the player's eye. */
function ring(m, at, r) { m.position.copy(at); m.quaternion.copy(camera.quaternion).multiply(LIE); m.scale.setScalar(r); }
const LIE = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2); // (shapeOf('hoop') lies on the ground)

export function createFeat(spec, on) {
    const color = spec.color ?? 0xffa040, meshes = [];
    const me = { kind: spec.kind, stage: 'warn', t: 0, over: false, won: false, alone: ['cover', 'sweep', 'pull'].includes(spec.kind), say: spec.say, count: '', spec, step: null, end() { for (const m of meshes) { scene.remove(m); m.material.dispose(); } made?.end?.(); } };
    const mesh = (kind, opacity, hex = color) => { const m = glowing(shapeOf(kind), hex, opacity); meshes.push(m); return m; };
    let cool = 0;
    /** Hurt, but not again and again by the same fire. */
    const burn = (damage, from, again = FEATS.again) => { if (cool <= 0) { cool = again; on.hit(damage, from); } };
    const made = MAKE[spec.kind]({ spec, on, me, mesh, burn, color, tint: rgb(color), N: FEATS[spec.kind] });
    if (!made) { me.end(); return null; }
    me.step = dt => { me.t += dt; cool -= dt; made.run(dt); };
    me.struck = made.struck;
    return me;
}

/** Where the blast from `from` does not reach: behind the things named for it, and else wherever there is a shadow near the player. */
function shadows(from, spec, on, n) {
    const found = [], p = plane.position, flat = on.flat();
    const look = at => { if (flat) at.y = p.y; if (on.free(at, flat ? 8 : 15) && !found.some(q => q.distanceTo(at) < 90) && on.shelter(from, at)) found.push(at.clone()); };
    for (const o of spec.behind ?? []) for (const more of [34, 60, 95]) for (const up of [0.35, 0.6, 0.85]) for (const turn of o.r ? [0, 0.6, -0.6, 1.1, -1.1] : [0]) { if (!o.r) { look(_w.copy(o)); continue; } _d.set(o.x - from.x, 0, o.z - from.z).normalize().applyAxisAngle(UP, turn); // (straight behind it may be the wall)
        look(_w.set(o.x + _d.x * (o.r + more), o.y0 + (o.y1 - o.y0) * up, o.z + _d.z * (o.r + more))); }
    const near = () => found.filter(q => q.distanceTo(p) < 520).length;
    for (let i = 0; i < 160 && near() < n; i++) { const w = i * 2.4, far = 60 + i * 3.2, x = p.x + Math.sin(w) * far, z = p.z + Math.cos(w) * far; look(_w.set(x, p.y + (i % 5 - 2) * 40, z)); }
    return found.sort((a, b) => a.distanceToSquared(p) - b.distanceToSquared(p)).slice(0, n);
}

const MAKE = {
    cover({ spec, on, me, mesh, color, tint, N }) {
        const from = on.at(new THREE.Vector3()), spots = shadows(from, spec, on, N.spots); if (!spots.length) return null;
        me.spots = spots; const warn = clamp(spots[0].distanceTo(plane.position) / (0.6 * on.top()) + N.slack, ...N.warn), rings = spots.map(() => mesh('hoop', 0.9, SAFE)), shell = mesh('ball', 0.12), core = mesh('ball', 0.2), far = on.range * 1.15;
        let struck = 0; for (const m of [shell, core]) m.position.copy(from); playBossRoar();
        return { run() {
            const k = Math.min(1, me.t / warn); rings.forEach((m, i) => ring(m, spots[i], 26 + 5 * Math.sin(me.t * 0.15)));
            if (!struck) {
                me.count = `${Math.ceil((warn - me.t) / 60)}`; core.scale.setScalar(30 * on.size * (0.4 + k)); core.material.opacity = 0.2 + 0.5 * k; shell.scale.setScalar(Math.max(1, far * (1 - k))); shell.material.opacity = 0.03 + 0.09 * k; // (it draws breath)
                if (k > 0.7 && me.stage !== 'lock') { me.stage = 'lock'; _playKeyClick(); }
                if (Math.random() < 0.6) { _v.randomDirection().multiplyScalar(70 * on.size); emit(GLOW, from.x + _v.x, from.y + _v.y, from.z + _v.z, { vx: -_v.x * 1.5, vy: -_v.y * 1.5, vz: -_v.z * 1.5, life: 0.6, s0: 5, s1: 1, color: tint, glow: 1 }); }
                if (k < 1) return;
                struck = me.t; me.count = ''; playNova(1.2); addShake(0.7); shell.material.color.setHex(WHITE);
                const spared = on.shelter(from, plane.position) || from.distanceTo(plane.position) > far; me.won = spared; on.hit(spared ? 0 : N.damage, from); return;
            }
            const f = (me.t - struck) / 26; shell.scale.setScalar(far * Math.min(1, 0.2 + f)); shell.material.opacity = 0.4 * Math.max(0, 1 - f); core.visible = false; shell.material.color.setHex(f > 0.4 ? color : WHITE); if (f >= 1) me.over = true;
        } };
    },

    sweep({ spec, on, me, mesh, burn, N }) {
        if (on.flat()) return null; // (on the ground there is no over or under)
        const at = spec.at.length ? nearest(spec.at) : null, rods = [mesh('rod', 0.2), mesh('rod', 0.2)], hub = mesh('ball', 0.5), from = new THREE.Vector3(), r = N.r * Math.sqrt(on.size), way = Math.random() < 0.5 ? 1 : -1, was = [null, null];
        let turn = null, y = plane.position.y; playBeamHum(1.2, 0.5);
        return { run(dt) {
            if (at) from.copy(at); else on.at(from);
            const p = plane.position, d = Math.max(30, Math.hypot(p.x - from.x, p.z - from.z)), to = Math.atan2(p.x - from.x, p.z - from.z), live = me.t > N.warn; turn ??= to + way * Math.PI / 2;
            y += clamp(p.y - y, -1, 1) * Math.min(Math.abs(p.y - y), N.follow * on.top() * dt); // it follows the player's height, but not as fast as he climbs
            if (live && me.stage !== 'lock') { me.stage = 'lock'; playBeamHum(2, 0.8); } if (live) turn += way * dt / N.turn * TAU;
            hub.position.copy(from); hub.scale.setScalar(16 * on.size);
            rods.forEach((m, i) => {
                const a = turn + i * Math.PI, far = on.range; _w.set(from.x + Math.sin(a) * far, from.y + (y - from.y) * far / d, from.z + Math.cos(a) * far); span(m, from, _w, live ? r : 1.5); m.material.opacity = live ? 0.75 : 0.35;
                const off = wrap(to - a), before = was[i]; was[i] = off; if (!live || before === null || Math.abs(off) > 1 || Math.sign(before) === Math.sign(off) && Math.abs(off) * d > r) return;
                if (on.shelter(from, p)) return;
                if (Math.abs(p.y - y) < needs(r)) burn(N.damage, from); else if (Math.sign(before) !== Math.sign(off)) on.hit(0, from);
            });
            if (me.t > N.warn + N.turn * N.turns) { me.over = true; me.won = true; }
        } };
    },

    pull({ spec, on, me, mesh, tint, N }) {
        if (on.flat()) return null; // (a tank stands on its tracks)
        const fixed = spec.at.length ? nearest(spec.at) : null, at = new THREE.Vector3(), ball = mesh('ball', 0.25), hoops = [0, 1, 2].map(() => mesh('hoop', 0.6)), r = N.r * on.size;
        return { run(dt) {
            if (fixed) at.copy(fixed); else on.at(at);
            const p = plane.position, d = p.distanceTo(at), k = Math.min(1, me.t / N.warn); ball.position.copy(at); ball.scale.setScalar(r * k); hoops.forEach((m, i) => { const q = 1 - (me.t / 70 + i / 3) % 1; ring(m, at, r + 230 * on.size * q); m.material.opacity = 0.6 * k * (1 - q); });
            for (let i = 0; i < 2; i++) { _v.randomDirection(); const far = any(90, 260) * on.size; emit(PUFF, at.x + _v.x * far, at.y + _v.y * far, at.z + _v.z * far, { vx: -_v.x * far * 1.3, vy: -_v.y * far * 1.3, vz: -_v.z * far * 1.3, life: 0.7, s0: 4, s1: 1, color: tint, a: 0.5 }); }
            if (k < 1) return;
            if (me.stage !== 'lock') { me.stage = 'lock'; playBeamHum(3, 0.35); }
            _w.subVectors(at, p).normalize().multiplyScalar(N.force * on.top() * clamp(1.2 - d / (N.reach * on.size), 0, 1) * dt).add(p); if (on.free(_w, 13)) p.copy(_w); // (never into a wall)
            if (d < needs(r)) { me.over = true; on.hit(N.damage, at); playNova(0.6); return; }
            if (me.t > N.warn + N.long) { me.over = me.won = true; on.hit(0, at); }
        } };
    },

    floor({ spec, on, me, mesh, burn, tint, N }) {
        if (on.flat() || spec.y === undefined) return null;
        const p = plane.position, box = on.box(), y = spec.y, from = spec.down ? box.max[1] : box.min[1], inside = () => (spec.down ? p.y > level : p.y < level), sheet = mesh('disc', 0.3), far = Math.hypot(box.max[0] - box.min[0], box.max[2] - box.min[2]) / 2;
        const warn = N.warn + Math.max(0, (spec.down ? p.y - y : y - p.y)) / (0.35 * on.top()); let level = from; playBossRoar();
        return { run(dt) {
            const k = Math.min(1, me.t / warn), out = Math.max(0, (me.t - warn - N.long) / 60); level = from + (y - from) * k * k * (3 - 2 * k) * Math.max(0, 1 - out);
            sheet.position.set((box.min[0] + box.max[0]) / 2, level, (box.min[2] + box.max[2]) / 2); sheet.scale.setScalar(far); sheet.material.opacity = 0.12 + 0.2 * k;
            if (Math.random() < 0.8 * dt) emit(PUFF, clamp(p.x + any(-260, 260), box.min[0], box.max[0]), level, clamp(p.z + any(-260, 260), box.min[2], box.max[2]), { vy: any(4, 16), life: 1.6, s0: 12, s1: 34, color: tint, a: 0.3 });
            if (k >= 1) me.stage = 'lock'; me.count = k < 1 ? `${Math.ceil((warn - me.t) / 60)}` : '';
            if (k >= 1 && out < 0.5 && inside()) burn(N.damage, _w.set(p.x, level, p.z), N.every);
            if (out >= 1) me.over = me.won = true;
        } };
    },

    wires({ spec, on, me, mesh, burn, N }) {
        const at = spec.at; if (at.length < 2 || on.flat()) return null;
        const pairs = at.map((a, i) => [a, at[(i + 1) % at.length]]).slice(0, at.length > 2 ? at.length : 1), rods = pairs.flatMap(([a, b]) => [-1, 0, 1].map(k => ({ m: mesh('rod', 0.25), a: a.clone().setY(a.y + k * N.apart), b: b.clone().setY(b.y + k * N.apart) }))), r = N.r * on.size;
        for (const o of rods) { o.d = o.b.clone().sub(o.a); o.len = o.d.length(); o.d.normalize(); } const posts = at.map(q => { const m = mesh('ball', 0.6); m.position.copy(q); m.scale.setScalar(9 * on.size); return m; });
        return { run() {
            const live = me.t > N.warn; if (live && me.stage !== 'lock') { me.stage = 'lock'; playGlass(0.6); }
            for (const o of rods) { span(o.m, o.a, o.b, live ? r * (0.8 + 0.2 * Math.sin(me.t * 0.6)) : 0.8); o.m.material.opacity = live ? 0.8 : 0.3 + 0.2 * Math.sin(me.t * 0.3); if (live && lanceHits(o.a, o.d, o.len, r, plane.position)) burn(N.damage, _w.copy(plane.position)); }
            for (const m of posts) m.material.opacity = 0.5 + 0.3 * Math.sin(me.t * 0.2);
            if (me.t > N.warn + N.long) me.over = me.won = true;
        } };
    },

    jets({ spec, on, me, mesh, burn, tint, N }) {
        const at = spec.at; if (!at.length) return null;
        const box = on.box(), flat = on.flat(), r = N.r * on.size, pipes = at.map(q => ({ at: q, m: mesh('rod', 0.3), foot: mesh('hoop', 0.8), t: -1, hot: false })); for (const o of pipes) { o.m.visible = o.foot.visible = false; } let volley = 0;
        const top = spec.high ?? box.max[1] - 6;
        return { run(dt) {
            if (volley < N.volleys && me.t >= volley * N.every) { // the nearer half of them, seen from where the player will be
                on.velocity(_v).multiplyScalar(N.warn * 0.7).add(plane.position); const by = pipes.filter(o => o.t < 0).sort((a, b) => Math.hypot(a.at.x - _v.x, a.at.z - _v.z) - Math.hypot(b.at.x - _v.x, b.at.z - _v.z));
                for (const o of by.slice(0, Math.max(1, Math.ceil(at.length / 2)))) o.t = 0; volley++; _playKeyClick();
            }
            for (const o of pipes) {
                if (o.t < 0) continue; o.t += dt; const hot = o.t > N.warn, y0 = o.at.y; o.m.visible = o.foot.visible = true; o.foot.position.copy(o.at); o.foot.scale.setScalar(needs(r)); o.foot.material.color.setHex(o.t > N.warn - 24 ? WHITE : spec.color ?? 0xffa040);
                if (hot && !o.hot) { o.hot = true; playNova(0.3); } span(o.m, o.at, _w.set(o.at.x, flat ? y0 + 90 : top, o.at.z), hot ? r : 2); o.m.material.opacity = hot ? 0.55 : 0.3;
                if (hot && Math.random() < 0.7) emit(PUFF, o.at.x + any(-r, r) * 0.6, y0, o.at.z + any(-r, r) * 0.6, { vy: any(120, 260), life: 0.8, s0: 8, s1: 20, color: tint, a: 0.5 });
                const p = plane.position; if (hot && p.y > y0 - 12 && Math.hypot(p.x - o.at.x, p.z - o.at.z) < needs(r)) burn(N.damage, o.at);
                if (o.t > N.warn + N.long) { o.t = -1; o.hot = false; o.m.visible = o.foot.visible = false; }
            }
            if (volley >= N.volleys && pipes.every(o => o.t < 0)) me.over = me.won = true;
        } };
    },

    feed({ spec, on, me, mesh, N }) {
        if (!spec.at.length) return null; let way = 0; spec.at.reduce((a, b) => { way += a.distanceTo(b); return b; }, plane.position);
        const long = clamp(N.slack + 1.5 * way / on.top(), ...N.long), taps = spec.at.map(at => ({ rod: mesh('rod', 0.5), on: trigger({ at, r: N.r, by: 'both', label: spec.name, onSet() { playGlass(0.8); addShake(0.2); } }) })); for (const o of taps) o.on.arm(); playBossRoar();
        const left = () => taps.filter(o => o.on.armed); me.fed = true; me.stage = 'lock'; me.goal = () => nearest(left().map(o => o.on.at));
        return { run(dt) {
            on.at(_mouth); for (const o of taps) { o.on.step(dt); o.rod.visible = o.on.armed; if (o.on.armed) { span(o.rod, o.on.at, _mouth, (1.6 + Math.sin(me.t * 0.25)) * on.size); if (Math.random() < 0.15) { _w.subVectors(_mouth, o.on.at); emit(GLOW, o.on.at.x, o.on.at.y, o.on.at.z, { vx: _w.x, vy: _w.y, vz: _w.z, life: 1, s0: 5, s1: 2, color: [1, 1, 1], glow: 1 }); } } }
            me.count = `${taps.length - left().length}/${taps.length} · ${Math.max(0, Math.ceil((long - me.t) / 60))} s`;
            if (!left().length) { me.over = me.won = true; on.stagger(); } else if (me.t > long) { me.over = true; on.heal(N.heals); playBossRoar(); }
        }, end() { for (const o of taps) o.on.dispose(); } };
    },

    helpers({ spec, on, me, color, tint, N }) {
        if (!spec.at.length) return null; const crew = [], s = on.size; let home = 0, sent = 0;
        const send = () => {
            const from = spec.at[sent % spec.at.length], group = new THREE.Group(), skin = new THREE.MeshLambertMaterial({ color, emissive: color, emissiveIntensity: 0.35 }), dark = new THREE.MeshBasicMaterial({ color: 0x101418 }), side = sent++ % 2 ? 1 : -1, geo = shapeOf('ball');
            const body = new THREE.Mesh(geo, skin); body.scale.set(11, 10, 13); group.add(body); for (const k of [-1, 1]) { const eye = new THREE.Mesh(geo, dark), wing = new THREE.Mesh(geo, skin); eye.scale.setScalar(2.4); eye.position.set(k * 5, 3, 10.5); wing.scale.set(10, 1.6, 6); wing.position.set(k * 13, 4, -2); wing.name = k < 0 ? 'l' : 'r'; group.add(eye, wing); }
            group.position.copy(from); group.scale.setScalar(s); let t = 0; for (let i = 0; i < 12; i++) { _v.randomDirection().multiplyScalar(50); emit(PUFF, from.x, from.y, from.z, { vx: _v.x, vy: Math.abs(_v.y), vz: _v.z, life: 0.7, s0: 5, s1: 14, color: tint, a: 0.6 }); }
            const unit = makeUnit({ group, name: spec.name, hp: N.hp, color: `#${color.toString(16).padStart(6, '0')}`, xp: 0, radius: 24 * s, labelY: 26, think(au, dt) {
                t += dt; on.at(_mouth); _d.subVectors(_mouth, group.position); const d = _d.length(), fast = N.speed * (1 + Math.max(0, t - 600) / 200); // (some bosses fly faster than they do)
                _d.divideScalar(d || 1); _v.crossVectors(UP, _d).multiplyScalar(Math.sin(t * 0.05) * 0.8 * side); group.position.addScaledVector(_d, fast * s * dt).addScaledVector(_v, N.speed * dt); group.position.y += Math.sin(t * 0.1) * 0.25 * dt;
                group.rotation.y = Math.atan2(_d.x, _d.z); for (const w of group.children) if (w.name) w.rotation.z = Math.sin(t * 0.7) * 0.6 * (w.name === 'l' ? 1 : -1);
                if (d < 34 * s && au.hp > 0) { au.hp = 0; destroyAirUnit(au, { reward: false }); home++; sparkle(_mouth, [0.5, 1, 0.6], 20); on.heal(N.heals); }
            } }); unit.helper = true; crew.push(unit);
        };
        me.stage = 'lock'; me.goal = () => nearest(crew.filter(u => u.hp > 0).map(u => u.group.position));
        return { run() {
            if (sent < N.n && me.t >= sent * N.every) send(); const left = N.n - sent + crew.filter(u => u.hp > 0).length; me.count = `${left}`;
            if (left) return; me.over = true; me.won = !home; if (!home) on.shake(N.shakes);
        }, end() { for (const u of crew) if (u.hp > 0) { u.hp = 0; destroyAirUnit(u, { reward: false }); } } };
    },

    lure({ spec, on, me, mesh, color, N }) {
        if (!spec.at.length) return null; const r = N.r * on.size, marks = spec.at.map(at => ({ at, m: mesh('hoop', 0.9), line: mesh('rod', 0.2) })); let tries = 0; me.lances = true; me.stage = 'lock';
        /** Is the thing in the line of a lance from `from` along d? */
        const inLine = (from, d, len, q) => { const far = len + 500 * on.size; if (!on.flat()) return lanceHits(from, d, far, r, q.at); const w = Math.hypot(d.x, d.z) || 1; return lanceHits({ x: from.x, y: 0, z: from.z }, { x: d.x / w, y: 0, z: d.z / w }, far, r, { x: q.at.x, y: 0, z: q.at.z }); }; // (a tank cannot choose its height)
        return { run() {
            on.at(_mouth); _d.subVectors(plane.position, _mouth); const len = _d.length(); _d.divideScalar(len || 1);
            for (const q of marks) { const yes = inLine(_mouth, _d, len, q); ring(q.m, q.at, r * (1 + 0.08 * Math.sin(me.t * 0.15))); q.m.material.color.setHex(yes ? SAFE : color); span(q.line, _mouth, q.at, 1); q.line.material.color.setHex(yes ? SAFE : color); }
            me.count = `${Math.max(0, N.tries - tries)}`; if (tries >= N.tries || me.t > N.long) me.over = true;
        }, struck(from, d, len) { // his lance has gone off
            tries++; const q = marks.find(o => inLine(from, d, len, o)); if (!q) return;
            me.over = me.won = true; playNova(0.8); addShake(0.6); for (let i = 0; i < 40; i++) { _v.randomDirection().multiplyScalar(120); emit(SPARK, q.at.x, q.at.y, q.at.z, { vx: _v.x, vy: _v.y, vz: _v.z, g: 80, life: 1.1, s0: 5, s1: 1, color: [1, 0.85, 0.5], glow: 1 }); } on.stagger();
        } };
    },
};
