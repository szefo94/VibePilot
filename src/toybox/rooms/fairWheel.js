/**
 * The boss of the church fair: the Devil's Wheel, a Ferris wheel that has had too much power. Nobody shoots it: shots ring off.
 *
 *   spawnWheel(fair)   1  it turns by jerks: hook a golden gondola by the red ring on its roof, pull it off, let it go. Four of them.
 *                         Roosters that got away earlier sit in those very gondolas, and shoot
 *                      2  lighter by four gondolas it races, and flings bagels off its rim: the wind of the rotor on the side that comes UP
 *                         brakes it; on the side that goes down it helps it along
 *                      3  it stands, but glows: pull the plug by its ring. A red lamp warns of the shock: let go in time
 *                      → a boss as toybox/bosses.js wants it. `gentle`: the wheel stays where it is when it is over (index.js)
 * Every height is measured from the grass.
 */
import { _playCollectGreen, _playKeyClick, playBossRoar, playGlass, playNova } from '../../audio.js';
import { damagePlayer } from '../../combat/collision.js';
import { groundLevel, TARGET_FPS } from '../../config.js';
import { tr } from '../../core/i18n.js';
import { GLOW, PUFF, emit, sparkle } from '../../effects/particles.js';
import { airUnits } from '../../entities/registry.js';
import { plane } from '../../player/plane.js';
import { heli, rope } from '../../player/vehicles/heli.js';
import { state } from '../../state.js';
import { flight } from '../../game/hardmode.js';
import { banner } from '../hud.js';
import { phases } from '../phases.js';
import { aimPoint, headingToPlayer, makeUnit, sees, shoot } from '../toys.js';
import { load } from './christmasPlay.js';
import { WHEEL } from './fairMap.js';
import { EYE, bagel } from './fairModels.js';
import { SHINE, tether } from './fairPlay.js';
import { TAU, V, burst, clamp01, ease, near, rnd } from './spaceKit.js';

/** Seconds: pulling a gondola off, braking the wheel, pulling the plug. Nobody shoots at him, so in hardmode it is these that take longer. */
const LONGER = flight.hard ? 2 : 1, TUG = 1.1 * LONGER, BRAKE = 6 * LONGER, PLUG = 4.6 * LONGER;
const F = groundLevel, PART = 100, REST = 5.2, JERK = 1.5, CALM = 3, WARN = 1.1, STEEL = [0.8, 0.88, 1], SPARK = [0.6, 0.85, 1], DUST = [0.6, 0.52, 0.4];
const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _from = new THREE.Vector3();

export function spawnWheel(fair) {
    const { wheel, plug } = fair, { group, head, jaw, cars } = wheel, golden = cars.filter(c => c.gold && !c.off), hook = tether(24), falling = [], home = plug.position.clone(), hub = V([WHEEL.x, WHEEL.y, WHEEL.z]);
    let t = 0, rest = 3, jerk = -1, from = 0, tug = 0, target = null, speed = 1, pull = 0, shock = CALM, bite = 0, gape = -1, wait = 170, fling = null, flung = 120, dark = 0, over = false, rang = 0, told = 0;
    const eye = (c, out) => fair.seat(c.i, out).setY(out.y + EYE), left = () => golden.filter(c => !c.off), high = c => Math.sin(c.i / WHEEL.cars * TAU + wheel.turn);
    /** The golden gondola to go for: one that hangs on the upper half, where the rope can get at it, the nearest first. */
    const next = () => target ?? left().filter(c => high(c) > -0.2).reduce((a, b) => (a && eye(a, _v).distanceTo(plane.position) <= eye(b, _w).distanceTo(plane.position) ? a : b), null) ?? left()[0];
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(8, 16, 12), new THREE.MeshBasicMaterial({ color: 0x401010 })); lamp.position.copy(V([WHEEL.box[0] + 24, 102, WHEEL.box[2]])); lamp.userData.noHit = true; plane.parent.add(lamp);
    // What it flings sits on the rim where the golden gondolas were: it swells before it goes
    const rings = golden.map(c => { const m = bagel(); m.userData.noHit = true; m.visible = false; plane.parent.add(m); return { c, m, size: 0 }; });
    const mouth = out => head.localToWorld(out.set(0, -24, 76)), free = () => { hook.free(); target = null; tug = 0; };
    const release = () => { const o = heli.carrying; if (o) return o.drop(); if (!hook.held) return false; free(); bite = 0.8; return true; };
    /** He opens his mouth wide, and out come three bagels. */
    const spit = (dt, every) => {
        if (gape >= 0) { gape += dt; jaw.position.y = -26 - 15 * ease(clamp01(gape / 40)); if (gape < 48) return; gape = -1; mouth(_from); const at = aimPoint(_from, 0.85, 0.6); for (let i = -1; i <= 1; i++) shoot(_from, at, { speed: 0.85, damage: 8, spread: 0.02, turn: i * 0.13, toy: 'bagel' }); burst(_from, 6, { v: 30, up: 10, s0: 4, s1: 12, a: 0.5 }); _playKeyClick(); wait = every; return; }
        jaw.position.y = near(jaw.position.y, -26, 0.6 * dt); if ((wait -= dt) > 0) return; if (Math.abs(Math.atan2(plane.position.x - hub.x, plane.position.z - hub.z)) < 1.5 && sees(mouth(_from), 560)) gape = 0; else wait = 40;
    };
    const off = c => { // it comes away, and hangs on the rope: heavy
        const holder = new THREE.Group(); eye(c, holder.position); c.off = true; fair.loosen(c); c.group.position.set(0, -EYE - 1, 0); c.group.rotation.set(0, 0, 0); holder.add(c.group); plane.parent.add(holder);
        const o = load(holder, holder.position, { tall: 56 + EYE, heavy: 0.55 }); o.held = true; heli.carrying = o; rope.heavy = 0.55; falling.push(o); const u = fair.riders.get(c.i); if (u) { u.ride = null; fair.riders.delete(c.i); }
        free(); playGlass(0.5); sparkle(o.at, SHINE, 26); playBossRoar(); banner(left().length ? 'Off it comes!' : 'That was the last one', left().length ? 'Press [bomb] to let the gondola go. Any place will do. Then fetch the next one.' : '');
    };
    /** How hard the rotor blows on the wheel: > 0 on the side that comes up, < 0 on the other. */
    const wind = () => { let up = 0, down = 0; if (state._playerDown) return 0; for (let a = -0.7; a < 1.45; a += 0.18) { const c = Math.cos(a), y = hub.y + Math.sin(a) * WHEEL.r; up = Math.max(up, c * heli.wash(_v.set(hub.x + c * WHEEL.r, y, hub.z))); down = Math.max(down, c * heli.wash(_v.set(hub.x - c * WHEEL.r, y, hub.z))); } return up - down; };
    let blow = 0;
    const fight = phases(() => unit.hp, [
        {
            enter() { fair.gear(true); heli.release = release; }, done: () => !left().length, aim: () => (heli.carrying ? _v.copy(plane.position).setY(F) : eye(next(), _v)), trigger: () => (heli.carrying || hook.held || !left().length ? null : { at: eye(next(), new THREE.Vector3()) }),
            note: () => (heli.carrying ? 'The gondola hangs on your rope and pulls you down. Press [bomb] to let it go, anywhere you like.' : hook.held ? 'HOOKED! Now climb and fly away from the wheel, until the gondola comes off.' : tr`Hang the end of the rope on the red ring on the roof of a golden gondola. Gondolas left: ${left().length}.`),
            step(dt) {
                const s = dt / TARGET_FPS; bite -= s; spit(dt, 260);
                if (jerk >= 0) { jerk = Math.min(1, jerk + s / JERK); wheel.turn = from + TAU / WHEEL.cars * ease(jerk); if (jerk === 1) { jerk = -1; rest = REST; _playKeyClick(); } } else if (!hook.held && (rest -= s) <= 0) { jerk = 0; from = wheel.turn; }
                if (!hook.held && bite <= 0 && !heli.carrying) for (const c of left()) if (jerk < 0 && hook.take(eye(c, _v))) { target = c; banner('Hooked!', 'Now climb and fly away from the wheel, until the gondola comes off.'); break; }
                if (!hook.held) { target = null; return; } hook.step(eye(target, _w)); if (!hook.held) { free(); return; }
                target.lean = hook.pull ? 0.12 * Math.sin(t * 0.9) : 0.03 * Math.sin(t * 0.4); tug = Math.max(0, tug + (hook.pull ? s : -0.3 * s)); if (hook.pull && Math.random() < 0.3 * dt) sparkle(_w, STEEL, 2); if (tug > TUG) off(target);
            },
        },
        {
            title: 'It has gone wild!', sub: 'The wind of your rotor can brake the wheel. Hover close over the side that comes UP, until it stops.', enter() { free(); heli.carrying?.drop(); fair.gear(false); playBossRoar(); speed = 1; for (const r of rings) r.m.visible = true; },
            aim: () => V([WHEEL.x + 138, WHEEL.y + 192, WHEEL.z]), done: () => speed <= 0.02,
            note: () => (blow < -0.15 ? 'WRONG SIDE! Your wind drives the wheel on. Fly over to the side that comes up.' : blow > 0.15 ? tr`The wheel is slowing down: ${Math.round((1 - speed) * 100)}%. Stay right there until it stops.` : 'Hover low over the rim of the wheel, on the side that comes up. The wind of your rotor will brake it.'),
            step(dt) {
                const s = dt / TARGET_FPS; blow = near(blow, wind(), 0.06 * dt); speed = clamp01(speed - blow * s / BRAKE + (blow < 0.15 && speed < 1 ? 0.03 * s : 0)); wheel.turn += (0.004 + 0.03 * speed) * dt;
                if (blow > 0.15 && Math.random() < 0.5 * dt) emit(PUFF, plane.position.x + rnd(-24, 24), plane.position.y - 12, plane.position.z + rnd(-24, 24), { vy: -110, life: 0.6, s0: 4, s1: 14, a: 0.3 });
                for (const r of rings) { r.size = near(r.size, r === fling ? 15 : 8.5, 0.16 * dt); fair.seat(r.c.i, r.m.position); r.m.position.z += 34; r.m.scale.setScalar(r.size); }
                spit(dt, 330); if (!fling) { if ((flung -= dt) <= 0) { const p = plane.position; fling = rings.reduce((a, b) => (a.m.position.distanceTo(p) < b.m.position.distanceTo(p) ? a : b)); told = 0; } return; }
                if ((told += dt) < 45) return; _from.copy(fling.m.position); if (sees(_from, 520)) { shoot(_from, aimPoint(_from, 0.95, 0.5), { speed: 0.95, damage: 9, spread: 0.03, toy: 'bagel' }); _playKeyClick(); fling.size = 1; } fling = null; flung = 62 + 60 * (1 - speed);
            },
        },
        {
            title: 'It stands. But it still glows', sub: 'The wheel still has current. Hook the plug by the big brass ring on the box, and pull it out.', floor: 0, open: () => false, done: () => false, enter() { fair.gear(true); heli.release = release; for (const r of rings) r.m.visible = false; bite = 0; shock = CALM; },
            aim: () => plug.position, trigger: () => (hook.held ? null : { at: plug.position }), note: () => (over ? 'Quiet at last' : shock < WARN ? (hook.held ? 'RED LAMP! Let go: press [bomb], or you will get a shock.' : 'The plug is sparking. Wait beside it until the red lamp goes out, then hook it again.') : hook.held ? tr`Climb and pull the plug out: ${Math.round(pull * 100)}%. When the lamp turns red, let go.` : 'Hook the plug by its ring and pull. When the lamp turns red, press [bomb] to let go.'),
            step(dt) {
                const s = dt / TARGET_FPS; if (over) return; bite -= s; spit(dt, 240); wheel.turn += 0.0016 * Math.sin(t * 0.5) * dt;
                shock -= s; const warn = shock < WARN; lamp.material.color.set(warn && Math.floor(t / 5) % 2 ? 0xff2a1a : 0x401010);
                if (warn && Math.random() < 0.4 * dt) emit(GLOW, home.x + rnd(-24, 24), home.y - 30 + rnd(-8, 8), home.z + rnd(-20, 20), { vx: rnd(-50, 50), vy: rnd(20, 70), vz: rnd(-50, 50), life: 0.25, s0: 4, s1: 1, color: SPARK, glow: 1 });
                if (shock <= 0) { shock = CALM + WARN; burst(home, 18, { kind: GLOW, v: 120, color: SPARK, glow: 1, s0: 6, s1: 1, life: 0.35 }); playGlass(0.4); if (hook.held) { damagePlayer(10, plug.position); heli.vel.y += 0.7; free(); bite = 0.7; banner('Shocked!', 'When the red lamp lights up, press [bomb] to let go in time.'); } }
                if (!hook.held && bite <= 0 && shock > WARN && hook.take(plug.position)) banner('Got the plug', 'Climb and pull it out. When the lamp turns red, press [bomb] to let go.');
                hook.step(plug.position); if (hook.pull) { pull = Math.min(1, pull + s / PLUG); if (Math.random() < 0.2 * dt) sparkle(plug.position, SHINE, 2); } plug.position.y = home.y + 16 * pull; plug.rotation.z = hook.pull ? 0.08 * Math.sin(t * 0.8) : 0;
                if (pull < 1) return; over = true; free(); lamp.material.color.set(0x401010); playNova(); burst(home, 40, { kind: GLOW, v: 150, color: SPARK, glow: 1, s0: 8, s1: 1 }); sparkle(plug.position, SHINE, 40); fair.unplugged = { v: new THREE.Vector3(1.1, 1.6, 0.9) };
            },
        },
    ]);
    group.userData.spare = true; // (the helicopter's gun does not turn to it by itself)
    const unit = makeUnit({ group, name: 'The Devil\'s Wheel', hp: PART * 3, color: '#ff5a4a', xp: 400, boss: true, radius: 190, resist: () => { if (t > rang) { rang = t + 420; banner('It only rings', 'Steel. This one is not to be shot at'); } sparkle(_v.copy(hub).lerp(plane.position, 0.2), STEEL, 4); return 0; },
        think(au, dt) {
            t += dt; fight.step(dt); const s = dt / TARGET_FPS;
            head.rotation.y = near(head.rotation.y, over ? 0 : Math.max(-1.2, Math.min(1.2, headingToPlayer({ position: hub }))), 0.03 * dt); head.rotation.x = near(head.rotation.x, over ? 0.35 : 0, 0.01 * dt);
            wheel.light(over ? Math.max(0, 1 - dark * 1.2) * (Math.random() < 0.3 ? 0.3 : 1) : fight.index === 2 && shock < WARN ? 0.4 + 0.6 * Math.random() : 0.85 + 0.15 * Math.sin(t * (fight.index === 1 ? 0.5 : 0.12)));
            for (const o of falling) if (!o.idle) { const was = o.at.y; o.step(dt); if (!o.held && o.at.y === was) { o.idle = true; burst(_v.copy(o.at).setY(o.at.y - 76), 16, { v: 70, up: 20, color: DUST, s0: 6, s1: 20, a: 0.5 }); _playCollectGreen(); } }
            if (over && (dark += s) > 1.4) { const i = airUnits.indexOf(unit); if (i >= 0) airUnits.splice(i, 1); unit.hp = 0; }
        } });
    const hp = () => (over ? (unit.hp > 0 ? 1 : 0) : fight.index === 0 ? PART * 2 + PART * left().length / 4 : fight.index === 1 ? PART * (1 + speed) : 1 + PART * (1 - pull));
    return { unit, fight, gentle: true, tick() {}, maxHp: PART * 3, hp, angry: () => fight.index === 1, now: { get held() { return hook.held; }, get warn() { return shock < WARN; }, get speed() { return speed; }, get blow() { return blow; }, get pull() { return pull; } },
        end() { free(); fair.gear(false); heli.release = null; plane.parent.remove(lamp); for (const r of rings) plane.parent.remove(r.m); } };
}
