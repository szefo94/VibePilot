/**
 * The additional tasks of the Toybox: kinds of stages any place can put into its pool (draw.js), beside those of stages.js.
 * Each wants another way of flying, and none leaves anything behind that the stages after it could trip over.
 *
 *   knock    shoot down stacked things: { what, stacks: [{ at, rows, ry }] }. What stood on a thing that is gone falls too, so
 *            the bottom row is worth the most
 *   wind     a toy whose spring slips limps along { path }: stay close to it until its key is wound up. Nothing wound is ever lost;
 *            mended, it runs its rounds for the rest of the mission
 *   bombs    drop a bomb into each of { what, at }. A ring shows where a bomb dropped now would land
 *   guard    keep { waves } of crawlers, who come from { from }, off the { prize } at { at }: each bite costs BITE_S seconds
 *   candles  blow out all of { what, at } by flying past: they light themselves again after { relight } seconds
 *   light    the other way round: light them all before the first goes out
 *   catch    fly into { need } of what falls from { at }, a { what }, before it lands
 *   seek     find { need } of what hides at { at }, one after the other: no pointer, only warmer and colder
 *   tidy     take { thing } to where it belongs, one at a time: stages.js deliver with things of its own
 *   water    fly over every pot at { at } with the watering can until it blooms
 *
 * Positions are world coordinates of the foot of a thing; what the things look like is in wares.js.
 */
import { _playCollectCyan, _playCollectGreen, _playKeyClick, _playSpring, playRebirth, playUi, playWaterJet } from '../audio.js';
import { bombAoERadius, gravity, groundLevel } from '../config.js';
import { tr } from '../core/i18n.js';
import { _bombDroop, _bombOffset } from '../core/scratch.js';
import { camera, scene } from '../core/scene.js';
import { GLOW, PUFF, emit, sparkle } from '../effects/particles.js';
import { destroyAirUnit } from '../entities/airUnits.js';
import { bombs as falling } from '../entities/registry.js';
import { plane } from '../player/plane.js';
import { state } from '../state.js';
import { solidWorld } from '../world/solidWorld.js';
import { washRing } from './hose.js';
import { banner } from './hud.js';
import { SIZES } from './pools.js';
import { rangeRing } from './rangeRing.js';
import { STAGES, heal } from './stages.js';
import { along, makeUnit, turnTo } from './toys.js';
import { chute, flower, ware, windKey } from './wares.js';

const GOLD = [1, 0.85, 0.4], CRUMB = [0.9, 0.75, 0.55], SMOKE = [0.75, 0.75, 0.78], WATER = [0.6, 0.82, 1];
const BITE_S = 3;
const _v = new THREE.Vector3(), _f = new THREE.Vector3(), FACE = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2); // FACE: a flat ring turned to the camera
const vec = at => new THREE.Vector3(...at), flying = () => !state._playerDown;
const near = (at, r) => flying() && at.distanceToSquared(plane.position) < r * r;
/** Of `list`, the one whose `at` is nearest to the plane, or null. */
const nearest = list => list.reduce((a, b) => (a && a.at.distanceToSquared(plane.position) <= b.at.distanceToSquared(plane.position) ? a : b), null);
const done1 = at => { sparkle(at, GOLD, 18); _playCollectGreen(); heal(5); };
const shut = u => { if (u.hp > 0) { u.hp = 0; destroyAirUnit(u, { reward: false }); } };

function knock({ what = 'can', stacks }) {
    const { w, h } = SIZES[what], things = [], loose = [], solids = () => solidWorld()?.solids;
    stacks.forEach(({ at, rows = 3, ry = 0 }, s) => {
        const byRow = [];
        for (let row = 0; row < rows; row++) byRow.push(Array.from({ length: rows - row }, (_, k) => {
            const off = (k - (rows - row - 1) / 2) * (w + 2), foot = new THREE.Vector3(at[0] + Math.cos(ry) * off, at[1] + row * h, at[2] - Math.sin(ry) * off);
            const group = new THREE.Group(), i = s + row + k, mesh = ware(what, i); mesh.position.y = -h / 2; group.add(mesh); group.position.copy(foot).y += h / 2; group.rotation.y = ry;
            const unit = makeUnit({ group, name: 'Target', hp: 10, color: '#ffd23a', radius: Math.max(w, h) * 0.55, think() {} });
            const thing = { unit, i, at: group.position, gone: false, on: row ? [byRow[row - 1][k], byRow[row - 1][k + 1]] : [] };
            things.push(thing); return thing;
        }));
    });
    /** It flies off its place, over and over, and lies where it comes down. */
    const topple = o => {
        o.gone = true; shut(o.unit);
        // It is the thing itself that falls, turning about its middle; taken out of the unit, or the unit's wreck would blink on beside it
        const mesh = new THREE.Group(), away = _v.subVectors(o.at, plane.position).setY(0).normalize(); mesh.position.copy(o.at); mesh.rotation.y = o.unit.group.rotation.y; scene.add(mesh); mesh.attach(o.unit.group.children[0]);
        loose.push({ mesh, v: new THREE.Vector3(away.x * (0.5 + Math.random() * 0.6), 0.5 + Math.random() * 0.9, away.z * (0.5 + Math.random() * 0.6)), spin: 0.06 + Math.random() * 0.12 }); _playKeyClick();
    };
    const fall = dt => {
        for (const l of loose) {
            if (l.lies) continue;
            l.v.y -= 0.045 * dt; const q = l.mesh.position; _f.copy(q); q.addScaledVector(l.v, dt); l.mesh.rotation.x += l.spin * dt; l.mesh.rotation.z += l.spin * 0.6 * dt;
            const hit = solids()?.hit(q.x, q.y, q.z, w * 0.4, 0);
            if (q.y > groundLevel + w / 2 && !hit) continue;
            q.copy(_f); if (l.v.y > -0.9 || Math.abs(l.v.y) < 0.25) { l.v.x *= -0.4; l.v.z *= -0.4; }
            if (l.v.length() < 0.7) { l.lies = true; q.y = Math.max(q.y, groundLevel + w / 2); l.mesh.rotation.set(0, l.mesh.rotation.y, Math.PI / 2); } else { l.v.y = Math.abs(l.v.y) * 0.4; l.v.x *= 0.7; l.v.z *= 0.7; l.spin *= 0.7; }
        }
    };
    const left = () => things.filter(o => !o.gone);
    return {
        step(dt) { for (const o of things) if (!o.gone && (o.unit.hp <= 0 || o.on.some(b => b.gone))) { topple(o); break; } fall(dt); },
        linger: fall, units: () => left().map(o => o.unit), fight: () => true, done: () => !left().length, goal: () => nearest(left())?.at ?? null,
        count: () => `${things.length - left().length}/${things.length}`, note: () => 'Shoot at the bottom row: when it falls, everything above it comes down as well.',
    };
}

// What a toy does while its spring slips: how fast it goes then (against its usual pace), and how it moves, for k 0…1 of the fit and as strongly as it is broken
const FITS = {
    mouse: { pace: 0, move(toy, k, hard) { toy.rotation.y = k * Math.PI * 4 * hard; toy.rotation.z = Math.sin(k * 25) * 0.2 * hard; } }, // round and round on the spot
    car: { pace: -0.7, move(toy, k, hard) { toy.rotation.x = -Math.abs(Math.sin(k * 16)) * 0.3 * hard; toy.position.y = Math.abs(Math.sin(k * 22)) * 5 * hard; } }, // it bucks, and rolls back
    beetle: { pace: 0, move(toy, k, hard) { toy.rotation.z = Math.sin(k * 19) * 0.55 * hard; toy.position.y = Math.abs(Math.sin(k * 19)) * 6 * hard; } }, // it rocks from side to side
    pup: { pace: 0, move(toy, k, hard) { const hop = Math.abs(Math.sin(k * Math.PI * 3)); toy.position.y = hop * 20 * hard; toy.rotation.x = -hop * 0.35 * hard; } }, // three hiccups
};
const WIND = Object.freeze({ r: 120, high: 150, full: 55, slow: 0.45, s: 7 }); // the circle to stay in and how high it reaches · nearer than `full` the key turns at its fastest, at the edge at `slow` of that · seconds at the fastest
function wind({ what = 'mouse', path, speed = 0.4 }) {
    const body = new THREE.Group(), toy = new THREE.Group(), look = ware(what), key = windKey(), { h } = SIZES[what], fit = FITS[what], dial = washRing(24), circle = rangeRing(0xffc83a).reach(WIND.r), top = new THREE.Vector3();
    toy.add(look, key); look.userData.wear = 1; body.add(toy); key.position.set(0, h + 14, -4); key.rotation.x = -Math.PI / 2; scene.add(body, circle);
    let s = 0, wound = 0, t = 0, pace = speed, run = 50, slip = 0, long = 1, close = false, click = 0;
    const loud = () => Math.max(0.15, 1 - plane.position.distanceTo(body.position) / 700);
    /** How fast the key is turning: 0 out of reach, else `slow` … 1. */
    const pull = () => {
        const p = plane.position, q = body.position, away = Math.hypot(p.x - q.x, p.z - q.z); if (!flying() || away > WIND.r || Math.abs(p.y - q.y) > WIND.high) return 0;
        return 1 - (1 - WIND.slow) * Math.min(1, Math.max(0, (away - WIND.full) / (WIND.r - WIND.full)));
    };
    const puff = n => { for (let i = 0; i < n; i++) emit(PUFF, body.position.x, body.position.y + h * 0.7, body.position.z, { vx: (Math.random() - 0.5) * 30, vy: 18 + Math.random() * 16, vz: (Math.random() - 0.5) * 30, life: 0.9, s0: 4, s1: 15, color: SMOKE, a: 0.45 }); };
    const go = (v, dt) => { pace += (v - pace) * Math.min(1, 0.12 * dt); s += pace * dt; turnTo(body, along(path, s, body.position), 0.12 * dt); };
    /** The spring slips: the key flies back, the toy chokes, and what it does then is its own. */
    const choke = () => { slip = long = 60 + Math.random() * 30; run = 70 + Math.random() * 60 + wound * 90; puff(5); _playSpring('slip', loud()); };
    turnTo(body, along(path, 0, body.position), 99);
    return {
        step(dt) {
            t += dt; const turn = pull(), hard = 1 - wound * 0.75; close = turn > 0; look.userData.wear = 1 - wound; // (wares.js: a worn toy lets its parts hang)
            if (slip > 0) { slip = Math.max(0, slip - dt); const k = 1 - slip / long; fit.move(toy, k, slip ? hard : 0); if (!slip) toy.rotation.set(0, 0, 0); if (Math.random() < 0.12 * dt) puff(1); } else { if ((run -= dt) <= 0) choke(); toy.position.y = Math.abs(Math.sin(t * 0.25)) * 2; toy.rotation.z = Math.sin(t * 0.13) * 0.16 * hard; } // (it limps)
            go(speed * (slip > 0 ? fit.pace : close ? 0.6 : 1), dt); // it holds still a little for whoever helps
            key.rotation.z += (close ? 0.1 + 0.2 * turn : slip > long * 0.6 ? -0.7 : -0.03) * dt;
            if (close) {
                const was = wound; wound = Math.min(1, wound + turn * dt / 60 / WIND.s);
                if ((click -= turn * dt) <= 0) { click = 9; _playSpring('wind', wound); }
                if (Math.floor(was * 4) !== Math.floor(wound * 4)) { heal(5); sparkle(top, GOLD, 12); if (wound === 1) { _playSpring('ready'); toy.rotation.set(0, 0, 0); toy.position.y = 0; slip = 0; } }
            }
            top.copy(body.position).y += h + 22; dial.show(top, wound); dial.mesh.quaternion.copy(camera.quaternion).multiply(FACE);
            circle.position.copy(body.position).y += 3; circle.material.color.setHex(close ? 0x5dff7a : 0xffc83a); circle.strong(close);
        },
        linger(dt) { t += dt; go(speed * 1.5, dt); key.rotation.z -= 0.08 * dt; toy.position.y = Math.abs(Math.sin(t * 0.3)) * 3; }, // as good as new: it runs its rounds for the rest of the mission
        done: () => wound >= 1, goal: () => top, count: () => `${Math.floor(wound * 100)}%`,
        note: () => (close ? 'The key is turning! Stay inside the circle: the nearer you are to the toy, the faster it winds up.' : 'The spring of the toy keeps slipping. Fly slowly into the circle round it and stay there: the key then turns by itself, and nothing you have wound is lost.'),
        end() { dial.dispose(); scene.remove(circle); for (const m of [circle, ...circle.children]) { m.geometry.dispose(); m.material.dispose(); } },
    };
}

/** Where a bomb dropped now comes down to the height y → `out`, and the frames it takes; 0 when the plane is lower than that. */
function fallsTo(y, out) {
    _v.set(0, 0, 1).applyQuaternion(plane.quaternion).multiplyScalar(state.speed).add(_bombDroop); out.copy(plane.position).add(_bombOffset);
    const drop = out.y - y; if (drop <= 0) return 0;
    const T = (_v.y + Math.sqrt(_v.y * _v.y + 2 * gravity * drop)) / gravity;
    out.addScaledVector(_v, T).setY(y); return T;
}
function bombs({ what = 'bucket', at, r = 46 }) {
    const { h } = SIZES[what], cups = at.map((q, i) => { const mesh = ware(what, i); mesh.position.set(...q); scene.add(mesh); return { mesh, at: vec(q).setY(q[1] + h), hit: false, t: 0 }; });
    const mark = new THREE.Mesh(new THREE.RingGeometry(0.72, 1, 36).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffd23a, transparent: true, opacity: 0.8, depthTest: false, depthWrite: false })); scene.add(mark);
    const land = new THREE.Vector3(), left = () => cups.filter(c => !c.hit);
    let on = false;
    return {
        step(dt) {
            const next = nearest(left()), T = next && flying() ? fallsTo(next.at.y, land) : 0; mark.visible = T > 0; on = T > 0 && left().some(c => Math.hypot(c.at.x - land.x, c.at.z - land.z) < r * 0.75);
            if (T) { mark.position.copy(land); mark.scale.setScalar(r * 0.55); mark.material.color.setHex(on ? 0x5dff7a : 0xffd23a); }
            for (const b of falling) for (const c of left()) if (b.position.y < c.at.y + 10 && b.position.y > c.at.y - bombAoERadius && Math.hypot(b.position.x - c.at.x, b.position.z - c.at.z) < r) { c.hit = true; done1(c.at); _playCollectCyan(); b.position.set(c.at.x, c.at.y - h + 3, c.at.z); b.velocity.set(0, -0.5, 0); }
            for (const c of cups) if (c.hit && c.t < 1) { c.t = Math.min(1, c.t + dt / 40); c.mesh.rotation.z = Math.sin(c.t * 18) * 0.18 * (1 - c.t); }
        },
        done: () => !left().length, goal: () => { const c = nearest(left()); return c ? _f.copy(c.at).setY(c.at.y + 95) : null; }, count: () => `${cups.length - left().length}/${cups.length}`, aimed: () => on,
        note: () => (state.bombAmmo ? on ? 'NOW press [bomb] to drop it!' : 'Drop bombs, bullets do nothing here. The yellow ring shows where a bomb would land: press [bomb] when the ring turns green.' : 'You have no bombs left, but new ones are on the way. Turn round and fly over the target again.'),
        end() { for (const c of cups) scene.remove(c.mesh); scene.remove(mark); mark.geometry.dispose(); mark.material.dispose(); },
    };
}

function guard({ what = 'ant', name = 'Ant', prize = 'cake', at, from, waves = [2, 3, 3] }, { run }) {
    const home = vec(at), mesh = ware(prize), crew = []; mesh.position.copy(home); scene.add(mesh);
    let wave = 0, wait = 0.5, bites = 0, t = 0;
    const alive = () => crew.filter(u => u.hp > 0);
    const come = n => {
        for (let i = 0; i < n; i++) {
            const start = vec(from[(i + wave) % from.length]), group = new THREE.Group(), a = i * 2.4; group.add(ware(what)); group.scale.setScalar(1.25); group.position.copy(start).add(_v.set(Math.cos(a) * 26, 0, Math.sin(a) * 26)); let late = i * 26, chew = 0;
            const y = group.position.y;
            crew.push(makeUnit({ group, name, hp: 20, color: '#ff8a3a', labelY: 34, radius: 26, think(au, dt) {
                if ((late -= dt) > 0) return;
                _v.subVectors(home, group.position).setY(0); const d = _v.length(); turnTo(group, Math.atan2(_v.x, _v.z), 0.1 * dt);
                if (d > 52) { group.position.addScaledVector(_v, Math.min(d, 0.3 * dt) / d); const k = Math.min(1, 80 / d); group.position.y = y + (home.y - y) * k * (y === home.y ? 0 : 1) + Math.abs(Math.sin((t + i) * 14)) * 2; return; }
                if ((chew += dt) < 150) return; // it has a bite
                chew = 0; bites++; run.times[run.task] += BITE_S; mesh.scale.setScalar(Math.max(0.45, 1 - bites * 0.07)); sparkle(_v.copy(home).setY(home.y + 26), CRUMB, 14); playUi('click'); banner('A bite is gone!', tr`${BITE_S} seconds lost`);
            } }));
        }
    };
    return {
        step(dt, s) { t += s; if (wave < waves.length && !alive().length && (wait -= s) <= 0) { come(waves[wave++]); wait = 1.2; if (wave > 1) banner(tr`Wave ${wave} of ${waves.length}`, 'More of them have smelled it'); } },
        units: alive, up: 12, fight: () => true, done: () => wave === waves.length && !alive().length, count: () => `${wave}/${waves.length}`,
        goal: () => { let best = null; for (const u of alive()) if (!best || u.group.position.distanceToSquared(home) < best.distanceToSquared(home)) best = u.group.position; return best ? _f.copy(best).setY(best.y + 12) : _f.copy(home).setY(home.y + 60); },
        note: () => tr`Shoot at the thieves before they get to the cake, the nearest first (${alive().length} left).`, end() { crew.forEach(shut); scene.remove(mesh); },
    };
}

/** `lit`: how they begin, and what they fall back to. */
function flames({ what, at, relight = 24, r = 44 }, lit) {
    const { h } = SIZES[what], all = at.map((q, i) => {
        const mesh = ware(what, i), glow = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 10), new THREE.MeshBasicMaterial({ color: 0xffc85a })); glow.userData.noHit = true; mesh.position.set(...q); glow.position.y = what === 'lantern' ? 34 : h; glow.scale.set(4, 8, 4); mesh.add(glow); scene.add(mesh);
        return { mesh, glow, at: vec(q).setY(q[1] + h + 10), on: lit, left: 0, armed: true };
    });
    let more = 0, t = 0;
    const show = c => { c.glow.visible = c.on; c.mesh.material.emissive.setHex(c.on ? 0x4a2c08 : 0); };
    const open = () => all.filter(c => c.on === lit), first = () => all.filter(c => c.on !== lit).reduce((m, c) => Math.min(m, c.left), Infinity);
    all.forEach(show);
    return {
        step(dt, s) {
            t += s; if (!open().length) return;
            for (const c of all) {
                if (c.on) { const k = 1 + 0.14 * Math.sin(t * 17 + c.at.x); c.glow.scale.set(4, 8 * k, 4); if (Math.random() < 0.05 * dt) emit(GLOW, c.at.x, c.at.y - 6, c.at.z, { life: 0.5, s0: 9, s1: 20, color: [1, 0.7, 0.3], a: 0.25, glow: 0.6 }); }
                if (c.on === lit) { if (near(c.at, r)) { c.on = !lit; c.left = relight + more; show(c); done1(c.at); if (lit) for (let i = 0; i < 6; i++) emit(PUFF, c.at.x, c.at.y, c.at.z, { vx: (Math.random() - 0.5) * 12, vy: 14 + Math.random() * 14, vz: (Math.random() - 0.5) * 12, life: 1.3, s0: 2, s1: 12, color: SMOKE, a: 0.4 }); } continue; }
                if ((c.left -= s) <= 0) { c.on = lit; show(c); more += 5; playUi('click'); banner(lit ? 'It lights itself again!' : 'One has gone out!', 'All of them at the same time'); } // (and next time there are five seconds more)
            }
        },
        done: () => !open().length, goal: () => nearest(open())?.at ?? null, count: () => `${all.length - open().length}/${all.length}`,
        note: () => { const s = first(); return s === Infinity ? lit ? 'Fly close past the flames to blow them out. The mission goes on when all of them are out at the same time.' : 'Fly close past the lanterns to light them. The mission goes on when all of them burn at the same time.' : tr`Hurry with the rest: the first one is back in ${Math.max(0, Math.ceil(s))} s.`; },
    };
}

function catching({ what = 'star', at, need = 5, fall = 0.33, low = groundLevel }) {
    const { hang } = SIZES[what], things = []; let next = 0, got = 0, t = 0, wait = 0;
    const drop = () => { const q = at[next % at.length], mesh = ware(what, next); if (what === 'jumper') mesh.add(chute(next)); mesh.position.set(...q); scene.add(mesh); things.push({ mesh, at: mesh.position, x: q[0], z: q[2], n: next++ }); };
    const gone = o => { scene.remove(o.mesh); things.splice(things.indexOf(o), 1); };
    return {
        step(dt, s) {
            t += s; if (things.length < 2 && (wait -= s) <= 0) { drop(); wait = 1.6; }
            for (const o of [...things]) {
                o.at.y -= fall * dt; o.at.x = o.x + Math.sin(t * 1.3 + o.n) * 16; o.at.z = o.z + Math.cos(t * 1.1 + o.n) * 16; o.mesh.rotation.y += 0.02 * dt; o.mesh.rotation.z = Math.sin(t * 1.6 + o.n) * 0.16;
                if (near(o.at, 40)) { got++; done1(o.at); gone(o); continue; }
                if (o.at.y < low + (hang ? 40 : 10)) { emit(PUFF, o.at.x, o.at.y - 10, o.at.z, { life: 0.8, s0: 8, s1: 30, a: 0.4 }); gone(o); } // (another one comes)
            }
        },
        done: () => got >= need, goal: () => { const o = things.reduce((a, b) => (a && a.at.distanceTo(plane.position) - a.at.y < b.at.distanceTo(plane.position) - b.at.y ? a : b), null); return o ? _f.copy(o.at).setY(o.at.y - Math.min(60, fall * o.at.distanceTo(plane.position) / 0.7)) : _f.set(...at[next % at.length]).setY(at[0][1] - 90); },
        count: () => `${got}/${need}`, note: () => 'Fly into the falling things and catch them before they touch the ground.', end() { [...things].forEach(gone); },
    };
}

const HELP_S = 16;
function seek({ what = 'mouse', at, need = 3 }) {
    const holes = [...at], hidden = Array.from({ length: Math.min(need, at.length) }, (_, i) => { const mesh = ware(what, i); mesh.position.set(...holes.splice(Math.floor(Math.random() * holes.length), 1)[0]); return { mesh, at: mesh.position }; });
    let n = 0, t = 0, was = 0, trend = 0, look = 0, beep = 0; scene.add(hidden[0].mesh);
    const dist = () => hidden[n].at.distanceTo(plane.position);
    return {
        step(dt, s) {
            if (n >= hidden.length) return;
            t += s; hidden[n].mesh.rotation.y += 0.03 * dt; const d = dist();
            if ((look -= s) <= 0) { look = 0.35; trend = Math.abs(d - was) < 4 ? trend : Math.sign(was - d); was = d; }
            if ((beep -= s) <= 0 && d < 260) { beep = 0.15 + d / 260; playUi('hover'); }
            if (!near(hidden[n].at, 44)) return;
            done1(hidden[n].at); playRebirth(); scene.remove(hidden[n].mesh); n++; t = 0; if (n < hidden.length) { scene.add(hidden[n].mesh); was = dist(); banner(tr`Found: ${n} of ${hidden.length}`, 'And the next one hides already'); }
        },
        quiet: () => t < HELP_S, done: () => n >= hidden.length, goal: () => hidden[Math.min(n, hidden.length - 1)].at, count: () => `${n}/${hidden.length}`,
        note() { if (n >= hidden.length) return ''; const d = dist(); return d < 110 ? 'Hot! It is right here, look round carefully.' : t >= HELP_S ? 'The toy is near. Swim where the arrow points.' : d < 230 ? trend > 0 ? 'Warm, and getting warmer: you are flying the right way.' : 'Warm, but getting colder: you have just passed it, so turn back.' : trend > 0 ? 'Cold, but getting warmer: go on this way.' : 'Cold, and getting colder: turn round and look somewhere else.'; },
        end() { for (const o of hidden) scene.remove(o.mesh); },
    };
}

const tidy = ({ thing, ...stage }, tools) => STAGES.deliver({ ...stage, make: i => ware(thing, i) }, tools);

function water({ at, secs = 2.2, r = 88, high = 210 }) {
    const pots = at.map((q, i) => { const { pot, plant } = flower(i); pot.position.set(...q); scene.add(pot); return { plant, at: vec(q).setY(q[1] + 40), k: 0 }; }); let hiss = 0, wet = false, up = false;
    const left = () => pots.filter(o => o.k < 1), over = o => plane.position.y > o.at.y && plane.position.y < o.at.y + high && Math.hypot(plane.position.x - o.at.x, plane.position.z - o.at.z) < r;
    return {
        step(dt, s) {
            hiss -= s; wet = false; if (!flying()) return;
            const o = left().find(over), p = plane.position, n = nearest(left()); up = !!n && p.y > n.at.y + high && Math.hypot(p.x - n.at.x, p.z - n.at.z) < r * 1.5;
            for (let i = 0; i < 2; i++) emit(PUFF, p.x + (Math.random() - 0.5) * 10, p.y - 6, p.z + (Math.random() - 0.5) * 10, { vy: -46, g: 130, life: 0.9, s0: 1.4, s1: 3, color: WATER, a: 0.7 });
            if (!o) return;
            wet = true; o.k = Math.min(1, o.k + s / secs); const k = o.k * o.k * (3 - 2 * o.k); o.plant.scale.setScalar(0.12 + 0.88 * k); o.plant.rotation.y = k * 2; if (hiss <= 0) { hiss = 1; playWaterJet(0.8, 0.4); }
            if (o.k === 1) done1(_v.copy(o.at).setY(o.at.y + 70));
        },
        done: () => !left().length, goal: () => { const o = nearest(left()); return o ? _f.copy(o.at).setY(o.at.y + 115) : null; }, count: () => `${pots.length - left().length}/${pots.length}`,
        note: () => (wet ? 'The flower is growing. Stay over the pot until it is in full bloom.' : up ? 'You are too high, and the water does not reach the pot. Fly lower.' : 'You carry a watering can. Fly low and slowly over each pot to water the flower.'),
    };
}

export const TASKS = { knock, wind, bombs, guard, candles: (stage, tools) => flames({ what: 'candle', ...stage }, true, tools), light: (stage, tools) => flames({ what: 'lantern', ...stage }, false, tools), catch: catching, seek, tidy, water };
