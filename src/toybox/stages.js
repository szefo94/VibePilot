/**
 * What a Toybox mission is made of: its stages, one kind of thing to do each. A map lists as many as it likes (places.js
 * `stages`), of any kind, and index.js runs them in order.
 *
 *   STAGES[kind](stage, { map, run, extra })   begins a stage → what index.js asks of it:
 *     step(dt, s)   one simulation step: dt in 60 fps frames, s in seconds
 *     done()        is it finished?                         goal()   the point to go for, or null
 *     fight()       is that point to be shot at (true) or to be flown through?        count(), note()   for the HUD
 *     units()       the hostile units it put out            boss     the boss, in a boss fight
 *     quiet()       true: the HUD's pointer keeps its secret for now
 *     linger(dt, s) goes on after the stage is over (what it left lying about), and end() clears up: all but step, done and goal optional
 *
 *   collect   fly along a trail: { at, coins, spare }: so many may be missed, no turning back for a single one
 *   rings     fly through hoops in order: { at, r }
 *   pop       shoot or ram the balloons, `need` of those at { at }: each drops its jar of jam
 *   deliver   take the things lying at { items } one by one to { to: { at, r, slots } }; the last one lights { screen }
 *   fight     shoot them all: { targets } (toys.js spawnTargets)
 *   boss      { boss } (bosses.js)
 * More kinds, for the tasks that are drawn (draw.js), are in tasks.js; a room in a file of its own can bring its own, and bosses: rooms.js.
 */
import { _playCollectGreen, _playKeyClick, playRebirth } from '../audio.js';
import { groundLevel } from '../config.js';
import { tr } from '../core/i18n.js';
import { hpElement } from '../ui/dom.js';
import { scene } from '../core/scene.js';
import { sparkle } from '../effects/particles.js';
import { destroyAirUnit } from '../entities/airUnits.js';
import { plane } from '../player/plane.js';
import { roomy } from '../game/kids.js';
import { state } from '../state.js';
import { solidWorld } from '../world/solidWorld.js';
import { spawnBoss } from './bosses.js';
import { banner } from './hud.js';
import { CARTRIDGE_COLORS, balloonModel, cartridgeModel, hoopModel, jamModel } from './models.js';
import { coin, makeUnit, spawnTargets } from './toys.js';
import { cargo, trigger } from './triggers.js';

const PICK_R = 17, GLINT = [1, 0.85, 0.4], JAM = [0.8, 0.1, 0.2], COLORS = [0xff5a4a, 0x4aa8ff, 0xffd23a, 0x5fe07a];
const _m = new THREE.Matrix4(), _color = new THREE.Color(), _v = new THREE.Vector3();
const vectors = list => list.map(at => new THREE.Vector3(...at));

/** The plane is patched up by `n`. */
export function heal(n) { state.planeHP = Math.min(state.maxHP, state.planeHP + n); hpElement.textContent = Math.max(0, state.planeHP); }

function collect({ at, coins = false, spare = 0 }) {
    const marbles = vectors(at).map(v => ({ at: v, taken: false })), need = marbles.length - spare;
    const mesh = new THREE.InstancedMesh(coins ? coin() : new THREE.SphereGeometry(7.5, 20, 14), new THREE.MeshStandardMaterial({ roughness: 0.12, metalness: 0.1, emissive: coins ? 0xffa020 : 0xffffff, emissiveIntensity: coins ? 0.22 : 0.18 }), marbles.length);
    marbles.forEach((m, i) => { mesh.setMatrixAt(i, _m.makeTranslation(m.at)); mesh.setColorAt(i, _color.set(coins ? 0xf5b81e : COLORS[i % 4])); });
    mesh.frustumCulled = false; mesh.castShadow = true;
    scene.add(mesh);
    let got = 0, last = -1, t = 0;
    const step = (dt, s) => {
        t += s;
        for (let i = 0; i < marbles.length; i++) {
            const m = marbles[i];
            if (m.taken) continue;
            if (state._playerDown || m.at.distanceToSquared(plane.position) > (PICK_R * roomy()) ** 2) { if (coins) { mesh.setMatrixAt(i, _m.makeRotationY(t * 2.4 + i * 0.4).setPosition(m.at)); mesh.instanceMatrix.needsUpdate = true; } continue; }
            m.taken = true; got++; last = i;
            mesh.setMatrixAt(i, _m.makeScale(0, 0, 0)); mesh.instanceMatrix.needsUpdate = true;
            sparkle(m.at, GLINT); _playCollectGreen(); heal(5);
        }
    };
    return { step, linger: step, marbles, note: () => 'Fly into the shining things one after the other to collect them.', done: () => got >= need, count: () => `${Math.min(got, need)}/${need}`, // (later on, a marble left behind is a repair)
        goal: () => (marbles.find((m, i) => !m.taken && i > last) ?? marbles.find(m => !m.taken))?.at ?? null };
}

function rings({ at, r = 40, gone = null }) {
    const points = vectors(at), hoops = points.map((v, i) => {
        const mesh = hoopModel(), a = points[Math.max(0, i - 1)], b = points[Math.min(points.length - 1, i + 1)];
        mesh.position.copy(v); mesh.scale.setScalar(r); mesh.lookAt(_v.copy(v).add(b).sub(a)); // it faces along the race
        scene.add(mesh); return mesh;
    });
    let n = 0, t = 0;
    return {
        step(dt) {
            t += dt;
            hoops.forEach((h, i) => { h.material.emissive.setHex(i === n ? 0xffb020 : 0x000000); h.scale.setScalar(i < n ? h.scale.x * 0.9 : r * (i === n ? 1.06 + 0.06 * Math.sin(t * 0.12) : 0.85)); h.visible = h.scale.x > 1; });
            if (n >= hoops.length || state._playerDown || plane.position.distanceToSquared(points[n]) > (r * 0.95 * roomy()) ** 2) return;
            for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; sparkle(_v.set(Math.cos(a), Math.sin(a), 0).applyQuaternion(hoops[n].quaternion).multiplyScalar(r).add(points[n]), GLINT, 2); }
            n++; _playCollectGreen(); heal(5);
        },
        done: () => n >= hoops.length, goal: () => points[n] ?? null, count: () => `${n}/${hoops.length}`, note: () => gone ?? 'Fly through the hoops in order. The next one always glows.',
        end() { for (const h of hoops) { scene.remove(h); h.material.dispose(); } },
    };
}

function pop({ at, need = at.length, reach = 32 }) {
    const jars = [], balloons = vectors(at).map((home, i) => {
        const group = new THREE.Group(), jam = jamModel();
        group.add(balloonModel(COLORS[i % 4]), jam); jam.position.y = -66;
        group.position.copy(home).setY(groundLevel + 80);
        let t = i * 40;
        const unit = makeUnit({ group, name: 'Jam balloon', hp: 10, color: '#ff6a8a', labelY: 0, radius: 20, think(au, dt) {
            t += dt;
            group.position.y += (home.y + Math.sin(t * 0.03) * 7 - group.position.y) * 0.025 * dt; // they go up from the grass
            group.position.x = home.x + Math.sin(t * 0.017) * 9; group.position.z = home.z + Math.cos(t * 0.013) * 9;
        } });
        return { unit, jam, dropped: false };
    });
    const popped = () => balloons.filter(b => b.unit.hp <= 0).length;
    const fall = dt => {
        const solids = solidWorld()?.solids;
        for (const j of jars) {
            if (j.lies) continue;
            j.v += 0.05 * dt; j.mesh.position.y -= j.v * dt; j.mesh.rotation.x += 0.05 * dt;
            const p = j.mesh.position;
            if (p.y > groundLevel + 4 && !solids?.hit(p.x, p.y, p.z, 6, 0)) continue;
            j.lies = true; scene.remove(j.mesh); sparkle(p, JAM, 26); _playKeyClick();
            const splat = new THREE.Mesh(new THREE.CircleGeometry(24, 11).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x9a1630, roughness: 0.15 }));
            splat.position.set(p.x, Math.max(groundLevel + 0.9, p.y - 5), p.z); splat.scale.set(1, 1, 0.8); scene.add(splat);
        }
    };
    return {
        step(dt) {
            for (const b of balloons) {
                const u = b.unit, g = u.group.position;
                if (u.hp > 0 && !state._playerDown) { // flying into one pops it: the plane is measured against the balloon and its string
                    const p = plane.position, y = Math.max(g.y - 72, Math.min(g.y + 12, p.y));
                    if ((p.x - g.x) ** 2 + (p.y - y) ** 2 + (p.z - g.z) ** 2 < reach ** 2) { u.hp = 0; destroyAirUnit(u, { reward: false }); }
                }
                if (u.hp > 0 || b.dropped) continue;
                b.dropped = true; heal(3);
                const mesh = b.jam; scene.attach(mesh); u.group.clear(); jars.push({ mesh, v: 0, lies: false });
            }
            fall(dt);
        },
        done: () => popped() >= need, units: () => balloons.map(b => b.unit), fight: () => true, count: () => `${Math.min(need, popped())}/${need}`, note: () => 'Pop the balloons: shoot at them or fly into them.',
        goal: () => nearestUnit(balloons.map(b => b.unit)),
        linger(dt) { // what is left of them flies away
            fall(dt);
            for (const { unit: u } of balloons) if (u.hp > 0) { u.think = (au, d) => { u.group.position.y += 1.6 * d; if (u.group.position.y > groundLevel + 900) { u.hp = 0; destroyAirUnit(u, { reward: false }); } }; }
        },
    };
}

function deliver({ items, to, screen, what = 'cartridge', where = 'console', make = cartridgeModel }) {
    const things = vectors(items).map((v, i) => { const mesh = make(i); mesh.scale.setScalar(1.1); mesh.material.emissive.set(0x33333a); return cargo(mesh, v); });
    let n = 0, t = 0;
    for (const lamp of to.lamps ?? []) lamp.material.emissive.set(0x000000);
    const held = () => things.find(c => c.held), slot = trigger({ at: new THREE.Vector3(...to.at), r: to.r ?? 42, label: where, onSet() {
        const c = held(); c.place(_v.set(...to.slots[n]), to.ry ?? 0); to.lamps?.[n]?.material.emissive.set(CARTRIDGE_COLORS[things.indexOf(c) % 3]); n++; playRebirth(); heal(20);
        if (n === things.length && screen) {
            const glow = new THREE.Mesh(new THREE.PlaneGeometry(screen.w, screen.h), new THREE.MeshBasicMaterial({ color: 0x35f0a8, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false }));
            glow.position.set(...screen.at); glow.rotation.y = Math.PI; scene.add(glow); sparkle(glow.position, [0.4, 1, 0.8], 40);
        }
    } });
    return {
        step(dt, s) {
            t += s;
            if (!held()) { if (slot.armed) slot.rest(); for (const c of things) if (c.step(t)) { banner(tr`Got the ${what}`, tr`Take it to the ${where}`); break; } } // one at a time
            else { for (const c of things) c.step(t); if (held() && !slot.armed) slot.arm(); }
            if (held()) slot.step(dt);
        },
        done: () => n === things.length, count: () => `${n}/${things.length}`, note: () => (held() ? tr`You are carrying a ${what}. Fly with it to the place that is marked: the ${where}.` : tr`Fly to a ${what} and pick it up. You can carry only one at a time.`),
        goal() {
            if (held()) return slot.at;
            let best = null; for (const c of things) if (!c.placed && (!best || c.at.distanceToSquared(plane.position) < best.distanceToSquared(plane.position))) best = c.at;
            return best;
        },
        end() { slot.dispose(); },
    };
}

/** The living unit nearest to the plane: where to aim at it. */
function nearestUnit(units, up = 0) {
    let best = null, bestSq = Infinity;
    for (const u of units) { const d = u.group.position.distanceToSquared(plane.position); if (u.hp > 0 && d < bestSq) { bestSq = d; best = u; } }
    return best ? _v.copy(best.group.position).setY(best.group.position.y + up) : null;
}
const STANDING = ['soldier', 'truck']; // their origin is on the ground
function fight({ targets, tip = 'Shoot them all down. The pointer shows the nearest one.' }) {
    const units = spawnTargets(targets), up = STANDING.includes(targets.kind) ? 30 : 0, down = () => units.filter(u => u.hp <= 0).length;
    return { step() {}, units: () => units, up, done: () => down() === units.length, fight: () => true, goal: () => nearestUnit(units, up), count: () => `${down()}/${units.length}`, note: () => tip };
}

function bossFight({ boss: data }, { map, extra }) {
    const boss = spawnBoss(data, map, extra.bosses);
    return { step() {}, boss, done: () => boss.unit.hp <= 0, fight: () => { const t = boss.trigger(); return !t || (t.by ?? 'fly') === 'shot'; }, goal: () => boss.aim(), note: () => boss.note(), end: () => boss.end() };
}

export const STAGES = { collect, rings, pop, deliver, fight, boss: bossFight };
