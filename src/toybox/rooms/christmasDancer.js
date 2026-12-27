/**
 * "Da Capo": the dancer from the music box, a boss of Christmas Eve and the last one of the story (toybox/story). She is porcelain and nobody's
 * enemy: what is shot are her mirrors, and she herself is only danced with. `gentle`: no explosion at the end (index.js).
 *
 *   spawnDancer(room, o)   o: { mirrors: 4, turns: seconds of wind until she is dizzy }: the story makes both depend on who comes to supper
 *       mirrors: they circle her, and throw a shot back; one that turns its painted back can be hit →
 *       she whirls over the rug: hover over her, the wind of the rotor slows her down →
 *       she hides in her box: hook the key and bring it to the keyhole →
 *       the lullaby plays to its end, and the lid comes down: hook the ring on the lid and hold it open until the last note →
 *       she steps out, and takes the empty chair
 */
import { _playCollectGreen, _playKeyClick, playGlass, playNote, playRebirth } from '../../audio.js';
import { damagePlayer } from '../../combat/collision.js';
import { groundLevel, TARGET_FPS } from '../../config.js';
import { tr } from '../../core/i18n.js';
import { GLOW, PUFF, emit, sparkle } from '../../effects/particles.js';
import { airUnits } from '../../entities/registry.js';
import { plane } from '../../player/plane.js';
import { heli, rope } from '../../player/vehicles/heli.js';
import { state } from '../../state.js';
import { banner } from '../hud.js';
import { alive, mount, nearest, phases, sumHp } from '../phases.js';
import { LULLABY, musicBox } from '../story/lullaby.js';
import { BOX, mirrorModel, noteModel, ringOf } from '../story/musicBox.js';
import { aimPoint, headingToPlayer, makeUnit, ownShot, sees, shoot, turnTo } from '../toys.js';
import { CHAIRS } from './christmasMap.js';
import { flat } from './christmasPlay.js';
import { TAU, V, burst, clamp01, ease, near } from './spaceKit.js';

const F = groundLevel, ROSE = [1, 0.7, 0.85], GOLD = [1, 0.84, 0.4], WIND = [0.95, 0.85, 0.95];
const MIRROR = 70, ORBIT = 78, HOLD_S = 6.5, SHUT_S = 15, FLOOR = { x: 40, z: 330, r: 92 }; // where she whirls: the free middle of the rug
const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _ring = new THREE.Vector3();
ownShot('note', { r: 5.6, make: noteModel });

export function spawnDancer(room, { mirrors = 4, turns = 8 } = {}) {
    const { box, dancer, key } = room.stage, group = dancer.group, p = group.position, home = box.group.position.clone().add(_v.set(0, BOX.seat, 0)), chair = V([CHAIRS[2][0], 131, CHAIRS[2][1]]), hole = box.group.position.clone().add(new THREE.Vector3(...BOX.keyhole)).add(_v.set(14, 40, 0));
    room.stage.idle = false;
    let t = 0, spin = 0.03, arms = 0.3, throwIn = 130, wind = 0, hurt = 0, cross = 0, lid = 1, wound = 0, held = 0, way = 0, music = null, mode = 'box', hop = null, bob = 0, asked = 0, done = false, holding = false, slipped = 0;
    const list = Array.from({ length: mirrors }, (_, i) => {
        const pivot = new THREE.Group(); group.add(pivot);
        const m = mount({ parent: pivot, mesh: mirrorModel(), at: [0, 0, 0], name: 'Mirror', hp: MIRROR, color: '#ffb8d8', radius: 24, labelY: 28, open: () => m.back > 0.6 });
        return Object.assign(m, { pivot, i, back: 0, flash: 0 });
    });
    /** A shot at the glass comes back, a little off the mark. */
    for (const m of list) { const take = m.unit.resist; m.unit.resist = (n, w) => { const through = take(n, w); if (!(through > 0) && m.flash <= 0) { m.flash = 34; playGlass(0.3); sparkle(m.at, [0.8, 0.92, 1], 6); if (!state._playerDown) shoot(m.at, _w.copy(plane.position), { speed: 0.9, damage: 5, spread: 0.07 }); } return through; }; }
    const jump = (to, high, then) => { hop = { from: p.clone(), to: to.clone(), k: 0, high, then, s: Math.max(0.7, p.distanceTo(to) / 260) }; };
    const sing = (every, n) => { if ((throwIn -= 1) > 0) return; throwIn = every; _v.copy(p).setY(p.y + 70); if (!sees(_v, 520)) { throwIn = 20; return; } const at = aimPoint(_v, 0.62, 0.7).clone(); for (let i = 0; i < n; i++) shoot(_v, at, { speed: 0.62, damage: 6, spread: 0.02, turn: (i - (n - 1) / 2) * 0.2, toy: 'note', tint: i % 3 }); playNote(79 + Math.floor(Math.random() * 3) * 2, 0.5); };
    const lidRing = () => ringOf(lid, _ring).add(box.group.position);
    const letGo = () => { if (!holding) return false; holding = false; heli.carrying = null; rope.heavy = 0; slipped = 40; return true; };
    const fight = phases(() => unit.hp, [
        { note: () => (list.some(m => m.alive && m.back > 0.6) ? 'A mirror shows its painted back: NOW!' : 'The mirrors throw your shots back. Wait until one of them turns its painted back to you, then shoot at it.'), aim: () => (nearest(list.filter(m => m.back > 0.6)) ?? nearest(list))?.at ?? _v.copy(p),
            step(dt) { spin = near(spin, 0.05, 0.001 * dt); sing(190, 1); heli.marks = list.filter(m => m.alive && m.back > 0.5).map(m => m.at); }, done: () => !alive(list) }, // the gun turns to what can be hit
        { title: 'Pirouette!', sub: 'The dancer whirls over the rug. Hover right above her, and the wind of your rotor will slow her down.', enter() { mode = 'whirl'; heli.marks = null; way = Math.PI; jump(V([FLOOR.x, 3, FLOOR.z - FLOOR.r]), 60); },
            note: () => (wash > 0.3 ? tr`She is getting dizzy (${Math.round(100 * clamp01(wind / turns))}%). Stay right above her.` : 'Hover right above the dancer, about one and a half rotor widths up.'), aim: () => _v.copy(p).setY(p.y + 135),
            step(dt) { if (hop) return; spin = near(spin, 0.42 * (1 - 0.7 * wind / turns), 0.006 * dt); arms = near(arms, 1, 0.03 * dt); gale(dt); sing(170, 3); }, done: () => wind >= turns },
        { title: 'Dizzy, and offended', sub: 'The dancer has shut herself in the music box. Pick up its key from the floor with the hook and take it to the keyhole.', enter() { mode = 'hides'; room.gear('hook', 40); key.idle = false; jump(home, 90, () => { mode = 'shut'; _playKeyClick(); }); },
            note: () => (wound > 0 ? 'Crick, crack, crick…' : key.held ? 'You have the key. Take it to the keyhole on the side of the music box.' : 'The key glitters on the floor. Lower the hook onto it to pick it up.'), aim: () => (key.held ? _v.copy(hole).setY(hole.y + 34) : _v.copy(key.at).setY(key.at.y + 36)), trigger: () => (key.held || key.placed ? null : key),
            step(dt) {
                spin = near(spin, 0.02, 0.004 * dt); if (mode === 'shut') lid = near(lid, 0, 0.04 * dt); if (key.step(dt)) banner('You have the key', 'Take it to the keyhole on the side of the box.');
                if (key.held && mode === 'shut' && flat(key.at, hole) < 24 && Math.abs(key.at.y - hole.y) < 30) { key.put(hole.clone().setY(F - 200)); key.mesh.visible = false; box.crank.add(room.stage.winder); room.stage.winder.visible = true; _playCollectGreen(); wound = 0.01; }
                if (wound > 0) { const was = Math.floor(wound * 6); wound += dt / TARGET_FPS / 2.2; box.crank.rotation.x = wound * 14; if (Math.floor(wound * 6) !== was) _playKeyClick(); }
                if (mode === 'shut' && wound <= 0) sing(210, 2);
            }, done: () => wound >= 1 },
        { title: 'The lullaby. To the end, this time', sub: 'The lid of the music box is closing. Hook the ring on its edge and hold the lid up.', enter() { mode = 'lid'; asked = 1; music = musicBox(playNote, { beat: 0.5, vol: () => 0.9 }); heli.release = letGo; playRebirth(); },
            floor: 0, open: () => false, done: () => false, note: () => (mode !== 'lid' ? 'There is a place laid for her' : holding ? tr`Hold the lid open for ${Math.ceil(Math.max(0, HOLD_S - held))} more seconds.` : 'Lower the hook onto the ring on the lid, then climb to pull the lid open.'),
            aim: () => (mode !== 'lid' ? _v.copy(p).setY(p.y + 60) : holding ? _v.copy(box.group.position).add(_w.set(0, 205, 0)) : _v.copy(lidRing()).setY(_ring.y + 40)), trigger: () => (mode === 'lid' && !holding ? { at: lidRing() } : null),
            step(dt) { spin = near(spin, 0.05, 0.002 * dt); arms = near(arms, 0.75, 0.01 * dt); if (mode === 'lid') play(dt); } },
    ]);
    let wash = 0;
    /** She whirls round the rug in loops; the wind she makes pushes away whoever is beside her, and helps nobody above. */
    function gale(dt) {
        way += 0.0046 * dt * (1 - 0.5 * wind / turns); const r = FLOOR.r * (0.88 + 0.12 * Math.cos(way * 2)); p.x = near(p.x, FLOOR.x + Math.sin(way) * r, 1.1 * dt); p.z = near(p.z, FLOOR.z + Math.cos(way) * r, 1.1 * dt); p.y = F + 3;
        const s = dt / TARGET_FPS; { const under = plane.position.y - p.y - 98, off = flat(plane.position, p); wash = state._playerDown || under < 4 ? 0 : clamp01(1.25 - under / 130) * clamp01(1.6 - off / 34); } /* more forgiving than heli.wash: she moves */ if (wash > 0.3) wind += s * Math.min(1.25, 0.5 + wash); else wind = Math.max(0, wind - s * 0.12);
        const d = flat(plane.position, p), beside = plane.position.y < p.y + 100 && d < 120;
        if (beside && !state._playerDown) { _w.subVectors(plane.position, p).setY(0).normalize(); heli.vel.addScaledVector(_w, 0.05 * dt * (1 - d / 150)); if (d < 40 && (hurt -= dt) <= 0) { hurt = 50; damagePlayer(8, p); heli.vel.addScaledVector(_w, 1); } }
        if (Math.random() < 0.7 * dt) { const a = Math.random() * TAU, q = 34 + Math.random() * 30; emit(PUFF, p.x + Math.sin(a) * q, p.y + Math.random() * 80, p.z + Math.cos(a) * q, { vx: Math.cos(a) * 90, vz: -Math.sin(a) * 90, vy: 18, life: 0.5, s0: 3, s1: 8, color: WIND, a: 0.35 }); }
    }
    /** The last phase: the tune runs, the lid sinks, and somebody has to hold it. */
    function play(dt) {
        const s = dt / TARGET_FPS, struck = music.step(s); if (struck) emit(GLOW, home.x + (Math.random() - 0.5) * 60, home.y + 30, home.z, { vy: 26, life: 1.4, s0: 5, s1: 1, color: ROSE, glow: 1 }); if (music.done) music.rewind(LULLABY.length - 9);
        lidRing(); slipped -= dt;
        if (holding) {
            if (state._playerDown || flat(rope.end, _ring) > 74) { letGo(); banner('It has slipped off', 'Hook the ring once more'); }
            else { lid = near(lid, Math.asin(Math.max(0, Math.min(1, (rope.end.y - box.group.position.y - BOX.h) / BOX.lid))) / BOX.open, 0.02 * dt); if (lid > 0.5) held += s; }
        } else {
            lid = near(lid, 0, s / SHUT_S);
            if (slipped <= 0 && !state._playerDown && !heli.carrying && rope.tool && rope.len > 12 && rope.end.distanceTo(_ring) < 19) { holding = true; heli.carrying = { drop: letGo }; rope.heavy = 0.5; _playCollectGreen(); sparkle(_ring, GOLD, 18); banner('You have the lid', 'Climb to pull the lid up, and hold it until the last note.'); }
            else if (lid <= 0.02) { lid = 0.02; if (held > 0) held = Math.max(0, held - s * 0.5); } // shut: she can wait, the ring is still there
        }
        if (held >= HOLD_S) { letGo(); mode = 'steps'; lid = 1; music = musicBox(playNote, { beat: 0.42, vol: () => 0.7, from: LULLABY.length - 9 }); room.gear(null); banner('Come out. There is a place for you', 'It is always laid for one more'); jump(V([-60, 3, -120]), 50, () => jump(chair, 150, () => { mode = 'sits'; asked = 0; playRebirth(); burst(_v.copy(p).setY(p.y + 60), 46, { kind: GLOW, v: 90, color: ROSE, glow: 1, s0: 6, s1: 1 }); })); }
    }
    const unit = makeUnit({ group, name: 'The dancer', hp: 100, color: '#ffb8d8', xp: 400, boss: true, radius: 46,
        resist: () => { if (t > cross) { cross = t + 420; banner('She is porcelain!', 'Shoot the mirrors, not the dancer'); playGlass(0.4); } return 0; },
        think(au, dt) {
            t += dt; fight.step(dt); const s = dt / TARGET_FPS;
            if (mode === 'steps' || mode === 'sits') { const n = music.step(s); if (n) emit(GLOW, p.x, p.y + 90, p.z, { vy: 20, life: 1.2, s0: 4, s1: 1, color: GOLD, glow: 1 }); if (mode === 'sits' && (asked += s) > 2.4 && !done) { done = true; airUnits.splice(airUnits.indexOf(unit), 1); unit.hp = 0; room.stage.seated = true; } }
            if (hop) { const h = hop; h.k = Math.min(1, h.k + s / h.s); p.lerpVectors(h.from, h.to, ease(h.k)); p.y += Math.sin(h.k * Math.PI) * h.high; if (h.k === 1) { hop = null; h.then?.(); } }
            const sits = mode === 'sits'; dancer.turn.rotation.y = sits ? near(dancer.turn.rotation.y % TAU, 0, 0.1 * dt) : dancer.turn.rotation.y + spin * dt; if (mode === 'box' && !hop) turnTo(group, headingToPlayer(group), 0.02 * dt); else if (mode === 'steps' || sits) turnTo(group, 0, 0.05 * dt);
            bob += dt * 0.06; dancer.pose(sits ? 0.15 : arms + 0.08 * Math.sin(bob)); dancer.head.rotation.z = 0.12 * Math.sin(bob * 0.7) + (mode === 'whirl' ? 0.3 * wind / turns * Math.sin(t * 0.09) : 0); dancer.turn.rotation.x = mode === 'whirl' && !hop ? 0.16 * wind / turns * Math.sin(t * 0.07) : 0;
            box.lid(lid); box.drum.rotation.x += (music && mode === 'lid' ? 0.04 : 0) * dt; const inside = mode === 'shut' || (mode === 'lid' && lid < 0.45); dancer.turn.scale.setScalar(near(dancer.turn.scale.x, inside ? 0.3 + 0.7 * clamp01(lid / 0.45) : 1, 0.05 * dt)); // she folds up small under the lid
            const share = Math.min(0.8, 0.42 + 0.9 / Math.max(1, alive(list))); // the fewer are left, the longer each shows its back
            for (const m of list) {
                if (!m.alive) continue; const a = t * 0.011 + m.i / list.length * TAU, turnAt = (t * 0.003 + m.i / list.length) % 1; m.flash -= dt; m.back = near(m.back, turnAt < share ? 1 : 0, 0.05 * dt); m.pivot.position.set(Math.sin(a) * ORBIT, 44 + 12 * Math.sin(t * 0.02 + m.i * 2), Math.cos(a) * ORBIT);
                m.seat(); m.unit.group.rotation.set(0, Math.atan2(plane.position.x - m.at.x, plane.position.z - m.at.z) + Math.PI * ease(m.back), 0); if (m.back > 0.6 && Math.random() < 0.12 * dt) emit(GLOW, m.at.x, m.at.y + 20, m.at.z, { vy: 14, life: 0.5, s0: 4, s1: 1, color: GOLD, glow: 1 });
            }
        } });
    unit.aimUp = 60;
    return { unit, fight, gentle: true, mirrors: list, hole, tick() {}, now: { get lid() { return lid; }, get holding() { return holding; }, get mode() { return mode; }, get wind() { return wind; }, get ring() { return lidRing(); } }, maxHp: 100,
        hp: () => (done ? 0 : [70 + 30 * sumHp(list) / (MIRROR * mirrors), 45 + 25 * (1 - clamp01(wind / turns)), 30 + 15 * (1 - clamp01(wound)), mode === 'lid' ? 2 + 28 * (1 - held / HOLD_S) : 1][fight.index]), angry: () => fight.index === 1,
        end() { letGo(); heli.marks = null; room.gear(null); } };
}
