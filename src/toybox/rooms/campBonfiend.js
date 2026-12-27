/**
 * The Bonfiend: a campfire that nobody put out, so he got up and went looking for wood. Three phases (phases.js), and no shot is fired:
 *   hunger    he runs from woodpile to woodpile and grows with every one. Wet the wood he is looking at: on wet wood he chokes, and shrinks
 *   tower     he climbs the watchtower and throws burning branches; rings show where they land. From above, off the ladder, the water gets him
 *   ember     what is left is small and frightened, and is NOT to be put out: it runs from the water. So herd it into the stone circle, where it
 *             may stay and be a campfire, as it always wanted
 *
 *   spawnFiend(site)     → what bosses.js asks of a boss; `now` is what the co-pilot reads
 *   idleFiend(site)      → { step(dt), shake(x, z) }: he dances in the glade before the fight; shake: a spark flies off him to there
 */
import { _playCamp, _playKillConfirm, playBossRoar } from '../../audio.js';
import { groundLevel } from '../../config.js';
import { tr } from '../../core/i18n.js';
import { scene } from '../../core/scene.js';
import { GLOW, SPARK, emit, sparkle } from '../../effects/particles.js';
import { addShake } from '../../effects/shake.js';
import { JET, rig } from '../../player/vehicles/firetruck.js';
import { banner } from '../hud.js';
import { phases } from '../phases.js';
import { heal } from '../stages.js';
import { makeUnit } from '../toys.js';
import { HOME, LAND, RING, SHORE, TOWER } from './campMap.js';
import { brand, glow, glowLook } from './campModels.js';
import { clearOf, smoke, steam, turn } from './campPlay.js';
import { clearLobs, lob, warn } from './lobs.js';
import { clamp01, near, rnd } from './spaceKit.js';

const F = groundLevel, GOLD = [1, 0.8, 0.35], GOOD = 0x6dff9a, BAD = 0xff5a4a, _a = new THREE.Vector3(), _b = new THREE.Vector3();
/** Hungry: how big he begins and may become, how long he looks at the wood, how fast he runs there (and under water), how long he eats. */
export const HUNGER = Object.freeze({ size: 4, most: 5, looks: 140, pace: 1.4, wet: 0.4, eats: 80, near: 58, hot: 46 });
/** Up there: how much water it takes, every how many frames he throws (and under water), how long a ring closes, how wide, what a hit costs. */
export const PERCH = Object.freeze({ drinks: 330, every: 230, wet: 480, warn: 100, hit: 42, costs: 0.15 });
/** Small: from how far the water frightens him, how fast he runs, how near is too near, how long he is cold then, how much he helps, how near is home. */
export const EMBER = Object.freeze({ fears: 98, pace: 1.35, cold: 20, rests: 150, helps: 0.32, home: 52, mark: 52, ring: 34 });
const scaleOf = size => 0.4 + 0.19 * size;

/** All his joints: walk (null: standing), look at, cross −1 … 1, how wide his mouth, arms 0 down … 1 up, how wild his flames. */
function pose(m, t, { walk = null, look = 0, cross = 0, jaw = 0.3, arms = 0, wild = 1, asleep = 0, squat = 0, shiver = 0 }) {
    m.dance(t, wild); const s = walk === null ? 0 : Math.sin(walk); m.legs.forEach((g, i) => { g.rotation.x = (i ? -1 : 1) * 0.75 * s; g.visible = squat < 0.9; }); m.body.position.y = 16 + (walk === null ? Math.sin(t * 0.06) : Math.abs(Math.cos(walk)) * 5) - 14 * squat; m.body.rotation.set(walk === null ? 0 : 0.1, 0, walk === null ? 0.02 * Math.sin(t * 0.05) : 0.07 * s); m.body.position.x = shiver * Math.sin(t * 1.7) * 1.6;
    m.face.rotation.y = look * 0.5; m.face.position.x = look * 7; m.eyes.forEach(e => { e.scale.y = asleep ? 0.12 : t % 190 < 7 ? 0.1 : 1; }); m.brows.forEach((b, i) => { b.rotation.z = (i ? 1 : -1) * cross * 0.55; b.position.y = 9 + (cross < 0 ? 2 : 0); }); m.mouth.scale.set(1 + 0.2 * jaw, 0.25 + jaw, 1); m.arms.forEach((g, i) => { g.rotation.x = -arms * 2.1 + (walk === null ? 0.12 * Math.sin(t * 0.07 + i) : (i ? 1 : -1) * 0.6 * s); });
}
export function idleFiend(site) {
    const m = site.fiend; let t = 0, shake = 0; m.root.position.set(HOME.x, F, HOME.z); m.root.scale.setScalar(scaleOf(HUNGER.size));
    return {
        shake(x, z) { shake = 40; site.spark(x, z, { x: HOME.x, z: HOME.z, y: 70 }); _playCamp('fling'); },
        step(dt) { t += dt; shake = Math.max(0, shake - dt); const dx = rig.t.x - HOME.x, dz = rig.t.z - HOME.z; m.root.rotation.y = turn(m.root.rotation.y, Math.atan2(dx, dz), 0.03 * dt); pose(m, t, { cross: 0.4, jaw: shake ? 1 : 0.35 + 0.2 * Math.sin(t * 0.04), arms: shake ? 1 : 0.15, wild: shake ? 2.2 : 1 }); if (Math.random() < 0.1 * dt) smoke(HOME.x, F + 110, HOME.z); if (Math.hypot(dx, dz) < 66) site.scorch(HOME.x, HOME.z, 0.08); },
    };
}

export function spawnFiend(site) {
    const { fiend: m, grass, piles, scouts } = site, unit = makeUnit({ group: new THREE.Group(), name: 'The Bonfiend', hp: 100, color: '#ff9a3a', xp: 400, boss: true, radius: 50, think() {}, resist: () => 0 }); unit.userData.decoy = true;
    const now = { mode: 'look', x: HOME.x, z: HOME.z, size: HUNGER.size, pile: 0, soak: 0, wet: 0, mark: { x: 0, z: 0 } }, told = {}, spare = []; let t = 0, clock = 0, y = 0, yaw = m.root.rotation.y, walk = null, scale = scaleOf(now.size), jaw = 0.4, hop = null, throws = 60, trail = 0, cold = 0, step = 0, look = 0, calm = 0, ended = false, shine = null;
    const say = (key, ...line) => { if (!told[key]) { told[key] = true; banner(...line); } }, mine = (x = now.x, z = now.z) => Math.hypot(rig.t.x - x, rig.t.z - z);
    const flat = (shape, color, o) => { const g = new THREE.Mesh(shape.rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: o, depthWrite: false, depthTest: false, side: THREE.DoubleSide })); g.renderOrder = 5; g.visible = false; g.userData.noHit = true; scene.add(g); return g; };
    const arrow = new THREE.Shape(); [[-9, 0], [-9, 40], [-20, 40], [0, 66], [20, 40], [9, 40], [9, 0]].forEach(([x, z], i) => (i ? arrow.lineTo(x, z) : arrow.moveTo(x, z)));
    const marks = { wood: flat(new THREE.RingGeometry(0.9, 1, 44), BAD, 0.95), here: flat(new THREE.RingGeometry(EMBER.ring - 4, EMBER.ring, 40), GOOD, 0.95), fill: flat(new THREE.CircleGeometry(EMBER.ring - 4, 32), GOOD, 0.22), not: flat(new THREE.RingGeometry(EMBER.cold - 3, EMBER.cold, 36), BAD, 0.95), way: flat(new THREE.ShapeGeometry(arrow), GOOD, 0.8), home: flat(new THREE.RingGeometry(44, 49, 44), 0xffd86a, 0.95) };
    const leap = (x, z, to, up, time, then) => { hop = { x0: now.x, z0: now.z, y0: y, x, z, y: to, up, time, t: 0, then }; };
    const goes = (x, z, v, dt, skip = null) => { const a = Math.atan2(x - now.x, z - now.z), d = Math.hypot(x - now.x, z - now.z); yaw = turn(yaw, a, 0.14 * dt); now.x += Math.sin(a) * Math.min(d, v * dt); now.z += Math.cos(a) * Math.min(d, v * dt); clearOf(now, 22, skip); walk = (walk ?? 0) + 0.24 * dt; if ((step -= dt) <= 0) { step = 13; _playCamp('step'); } if ((trail -= dt) <= 0) { trail = 14; grass.light(now.x, now.z); } return d; };

    // --- 1: he is hungry ----------------------------------------------------------------------------------------------------------------------
    /** Another pile, the one he sees first when he looks up from this one. */
    function chooses() { const other = piles.filter(o => o.i !== now.pile || !told.first); told.first = true; now.pile = other[Math.floor(Math.random() * other.length)].i; now.mode = 'look'; clock = 0; walk = null; _playCamp('hungry'); }
    function hunger(dt) {
        clock += dt; const o = piles[now.pile]; marks.wood.visible = now.mode === 'look' || now.mode === 'run'; marks.wood.position.set(o.x, F + 3, o.z); marks.wood.scale.setScalar(58 + 4 * Math.sin(t * 0.13)); marks.wood.material.color.setHex(o.soaked ? 0x6ac8ff : BAD);
        if (now.mode === 'look') { yaw = turn(yaw, Math.atan2(o.x - now.x, o.z - now.z), 0.09 * dt); jaw = 0.8; if (clock > HUNGER.looks) { now.mode = 'run'; clock = 0; } }
        else if (now.mode === 'run') { const d = goes(o.x, o.z, HUNGER.pace * (now.wet > 0 ? HUNGER.wet : 1), dt, o); if (d < HUNGER.near) { now.mode = 'eat'; clock = 0; walk = null; _playCamp('munch'); } }
        else if (now.mode === 'eat') {
            yaw = turn(yaw, Math.atan2(o.x - now.x, o.z - now.z), 0.1 * dt); jaw = 0.5 + 0.5 * Math.sin(clock * 0.4); if (clock < HUNGER.eats) return;
            if (o.soaked) { now.size--; o.wet = 0.12; now.chokes = (now.chokes ?? 0) + 1; steam(now.x, F + 60, now.z, 26, 60); _playCamp('choke'); addShake(0.3); heal(4); if (now.size > 1) banner(['', 'Wet through! He chokes, and shrinks', 'He coughs. Smaller again', 'Smaller again'][Math.min(3, now.chokes)], 'Once he has eaten, the wood is dry again'); }
            else { now.size = Math.min(HUNGER.most, now.size + 1); _playCamp('grow'); addShake(0.3); sparkle(_a.set(now.x, F + 90, now.z), GOLD, 20); say('grew', 'He has eaten, and grows', 'Wet the wood he looks at before he gets there'); } o.eaten(); chooses();
        }
        if (t > 270 && site.saved) say('buckets', site.saved === 5 ? 'All five scouts have woken up' : tr`Scouts with buckets: ${site.saved}`, 'They carry water from the jetty to you');
        if (mine() < HUNGER.hot + 6 * now.size) { if (site.scorch(now.x, now.z, 0.12)) say('hot', 'Too close, that is hot!', 'It costs you water'); }
    }

    // --- 2: up there -----------------------------------------------------------------------------------------------------------------------------
    const foot = { x: TOWER.x, z: TOWER.z + TOWER.r + 24 };
    function tower(dt) {
        clock += dt; if (hop) return;
        if (now.mode === 'flee') { if (goes(foot.x, foot.z, 2.6, dt) < 12) { now.mode = 'climb'; clock = 0; now.x = foot.x; now.z = foot.z; _playCamp('climb'); } return; }
        if (now.mode === 'climb') { yaw = turn(yaw, Math.PI, 0.2 * dt); y = clamp01(clock / 80) * TOWER.top; walk = (walk ?? 0) + 0.3 * dt; if (clock > 80) { leap(TOWER.x, TOWER.z, TOWER.top, 16, 18, () => { now.mode = 'top'; walk = null; throws = 70; _playCamp('grow'); }); } return; }
        yaw = turn(yaw, Math.atan2(rig.t.x - now.x, rig.t.z - now.z), 0.08 * dt); throws -= dt * (now.wet > 0 ? PERCH.every / PERCH.wet : 1); if (now.wet <= 0 && now.soak > 0) now.soak = Math.max(0, now.soak - dt / 4000);
        if (throws <= 0 && mine() < 560) { // where Florian will be, if he goes on like that
            throws = PERCH.every * rnd(0.9, 1.15); const x = rig.t.x + rig.t.vx * 40, z = rig.t.z + rig.t.vz * 40, b = spare.pop() ?? brand(); warn(x, z, PERCH.hit, PERCH.warn); now.throw = { x, z, t: PERCH.warn }; jaw = 1; _playCamp('fling');
            lob(b, _a.set(now.x, F + y + 70, now.z), _b.set(x, F + 6, z), { time: PERCH.warn, up: 46, gone: q => spare.push(q), land(ax, az) { _playCamp('thump'); addShake(0.2); for (let k = 0; k < 10; k++) emit(SPARK, ax, F + 6, az, { vx: rnd(-60, 60), vy: rnd(20, 80), vz: rnd(-60, 60), g: 90, life: 0.8, s0: 3, s1: 1, color: [1, 0.6, 0.2], a: 1 }); grass.light(ax, az); grass.light(ax + 16, az); grass.light(ax - 10, az + 14); if (mine(ax, az) < PERCH.hit + 12) { site.shoved = 0; site.scorch(ax, az, PERCH.costs); say('brand', 'Out of the ring!', 'The ladder folds by itself as soon as you drive'); } } });
        }
        if (now.throw && (now.throw.t -= dt) <= 0) now.throw = null; if (now.soak >= 1) { now.mode = 'fall'; }
    }

    // --- 3: what is left of him ----------------------------------------------------------------------------------------------------------------------
    function ember(dt) {
        clock += dt; const ax = now.x - RING.x, az = now.z - RING.z, d = Math.hypot(ax, az) || 1; if (hop) return;
        if (now.mode === 'home') { calm = clamp01(clock / 60); if (clock > 40 && !told.home) { told.home = true; banner('He is at home', 'A campfire in its circle. Somebody has potatoes'); _playCamp('cheer'); for (const o of scouts) o.sit(); } if (unit.hp > 0 && clock > 330 && (clock > 560 || scouts.every(o => o.seated))) unit.hp = 0; return; }
        cold = Math.max(0, cold - dt); now.cold = cold > 0; now.mark.x = now.x + ax / d * EMBER.mark; now.mark.z = now.z + az / d * EMBER.mark; const { land } = rig, dx = now.x - land.x, dz = now.z - land.z, e = Math.hypot(dx, dz) || 1; walk = null;
        if (rig.wets && land.y < 20 && !now.cold) {
            if (e < EMBER.cold) { cold = EMBER.rests; now.colds = (now.colds ?? 0) + 1; steam(now.x, F + 20, now.z, 12, 30); _playCamp('whimper'); banner('Not on him! He would go out', 'Pour the water down behind him, into the green ring, and he runs the other way.'); return; }
            if (e < EMBER.fears) { // away from the water, and rather towards the stones than anywhere else
                let ux = dx / e, uz = dz / e; const toward = -(ux * ax + uz * az) / d; if (toward > 0.1) { ux = ux * (1 - EMBER.helps) - ax / d * EMBER.helps; uz = uz * (1 - EMBER.helps) - az / d * EMBER.helps; } const n = Math.hypot(ux, uz) || 1, v = EMBER.pace * (1.15 - 0.5 * e / EMBER.fears) * dt; now.x += ux / n * v; now.z += uz / n * v; clearOf(now, 16, RING); now.x = Math.max(-LAND.x + 60, Math.min(SHORE - 40, now.x)); now.z = Math.max(-LAND.z + 60, Math.min(LAND.z - 60, now.z)); yaw = turn(yaw, Math.atan2(ux, uz), 0.25 * dt); walk = t * 0.5; if ((step -= dt) <= 0) { step = 8; _playCamp('patter'); }
            }
        } else if (!now.cold) yaw = turn(yaw, Math.atan2(rig.t.x - now.x, rig.t.z - now.z), 0.08 * dt);
        if (d < EMBER.home + 8) { now.mode = 'home'; hide(); leap(RING.x, RING.z, 2, 30, 34, () => { clock = 0; walk = null; sparkle(_a.set(RING.x, F + 30, RING.z), GOLD, 40); _playKillConfirm(); _playCamp('home'); heal(10); rig.tint = null; }); return; }
        if (mine() < 40) { const q = Math.atan2(now.x - rig.t.x, now.z - rig.t.z); now.x += Math.sin(q) * 2.4 * dt; now.z += Math.cos(q) * 2.4 * dt; clearOf(now, 16, RING); }
        const near_ = Math.hypot(rig.at.x - now.x, rig.at.z - now.z); rig.tint = near_ < EMBER.cold + 4 ? BAD : Math.hypot(rig.at.x - now.mark.x, rig.at.z - now.mark.z) < EMBER.ring ? GOOD : null;
        const { here, fill, not, way, home } = marks; here.visible = fill.visible = not.visible = way.visible = home.visible = true; here.position.set(now.mark.x, F + 3, now.mark.z); fill.position.copy(here.position); here.scale.setScalar(1 + 0.06 * Math.sin(t * 0.15)); not.position.set(now.x, F + 3, now.z); way.position.set(now.x - ax / d * 30, F + 3, now.z - az / d * 30); way.rotation.y = Math.atan2(-ax, -az) + Math.PI; way.material.opacity = 0.5 + 0.35 * Math.sin(t * 0.12); home.position.set(RING.x, F + 5, RING.z);
    }
    const hide = () => { for (const g of Object.values(marks)) g.visible = false; };
    /** Water comes down: on him? */
    site.wetter = (x, z, dt, at) => {
        const p = fight.index, d = Math.hypot(x - now.x, z - now.z);
        if (p === 0 && d < JET.r + 16) now.wet = 12; if (p === 1 && now.mode === 'top' && at > 100) { now.wet = 12; now.soak += dt / PERCH.drinks; if (Math.random() < 0.4 * dt) steam(now.x, F + y + 40, now.z, 1, 30); if ((step -= dt) <= 0) { step = 26; _playCamp('hiss'); } }
        if (p === 1 && at > 20 && at < 100) say('below', 'From down here the water does not reach him', 'Raise the ladder, and spray from above');
    };
    const pct = k => Math.round(k * 100), note1 = () => { const o = piles[now.pile]; return now.mode === 'eat' ? (o.soaked ? 'It is wet. This will not agree with him' : 'He eats, and grows') : o.soaked ? 'That wood is wet. Let him come' : rig.water < 0.12 ? 'The tank is empty: to the pump, quickly' : 'He looks at the pile in the red ring: wet it before he gets there'; };
    const fight = phases(() => unit.hp, [
        { note: note1, aim: () => piles[now.pile].at, enter() { playBossRoar(); }, step: hunger, done: () => now.size <= 1 },
        { title: 'He wants to get away from the water', sub: 'The Bonfiend has climbed the watchtower. Drive up to it and put your ladder up to reach him with the water.', enter() { hide(); clearLobs(); now.mode = 'flee'; clock = 0; site.block.x = 1e6; heal(8); now.size = 2; steam(now.x, F + 50, now.z, 20, 60); _playCamp('whoa'); rig.over = (x, z) => (Math.hypot(x - TOWER.x, z - TOWER.z) > TOWER.r + 12 ? 0 : rig.ladder > 0.9 ? TOWER.top + 24 : 52); },
            note: () => (now.mode !== 'top' ? 'The Bonfiend is running to the watchtower. Follow him there.' : rig.water < 0.08 ? 'The tank is empty. Drive to the pump and fill it.' : mine(TOWER.x, TOWER.z) > JET.ladder - 8 ? 'Drive close up to the watchtower, so that your ladder can reach it.' : !rig.up ? 'You are close enough. Now put the ladder up with [missile].' : tr`Hold [fire] and keep the jet of water on the Bonfiend: ${pct(clamp01(now.soak))}% done.`), aim: () => _a.set(TOWER.x, F + TOWER.top + 90, TOWER.z), step: tower, done: () => now.mode === 'fall' },
        { title: 'Do NOT put him out!', sub: 'Now he is small and afraid, and you must not put him out. Pour water behind him to herd him into the stone circle.', enter() { clearLobs(); rig.over = null; rig.up = false; now.throw = null; heal(8); _playCamp('whimper'); now.size = 0; leap(TOWER.x + 120, TOWER.z + 30, 0, 40, 60, () => { now.mode = 'ember'; clock = 0; _playCamp('patter'); steam(now.x, F + 8, now.z, 8); }); now.mode = 'ember'; },
            note: () => (now.mode === 'home' ? 'Shhh. He is warm, and so is everybody else' : now.cold ? 'You have splashed him, and he is cold. Stop the water and wait until he glows again.' : rig.water < 0.05 ? 'The tank is empty. Drive to the pump and fill it.' : 'Pour water into the green ring behind him. He runs away from it, towards the stone circle.'), aim: () => (now.mode === 'home' ? _a.set(RING.x, F + 80, RING.z) : _a.set(now.x, F + 60, now.z)), step: ember, done: () => false },
    ]);
    const progress = () => [clamp01((HUNGER.size - now.size) / 3), clamp01(now.soak), now.mode === 'home' ? 0.95 : clamp01(1 - Math.hypot(now.x - RING.x, now.z - RING.z) / 480)][fight.index];
    function moves(dt) {
        if (hop) { hop.t += dt; const k = Math.min(1, hop.t / hop.time); now.x = hop.x0 + (hop.x - hop.x0) * k; now.z = hop.z0 + (hop.z - hop.z0) * k; y = hop.y0 + (hop.y - hop.y0) * k + hop.up * 4 * k * (1 - k); if (k >= 1) { const { then, y: to } = hop; hop = null; y = to; then?.(); } }
        now.wet = Math.max(0, now.wet - dt); jaw = Math.max(0.15, jaw - 0.02 * dt); const p = fight.index, small = p === 2; scale = near(scale, small ? (now.mode === 'home' ? 0.62 : now.cold ? 0.36 : 0.46) : scaleOf(now.size) * (p === 1 ? 1 - 0.3 * clamp01(now.soak) : 1), 0.012 * dt);
        if (p === 0) { site.block.x = now.x; site.block.z = now.z; site.block.r = 16 + 7 * now.size; } m.root.position.set(now.x, F + y, now.z); m.root.rotation.y = yaw; m.root.scale.setScalar(scale); look = near(look, now.mode === 'top' ? 0.3 * Math.sin(t * 0.03) : 0, 0.05 * dt);
        pose(m, t, small ? { walk, cross: -0.9, jaw: now.mode === 'home' ? 0.35 : now.cold ? 0.1 : 0.5, arms: walk === null ? 0.2 * (1 - calm) : 0.9, wild: now.cold ? 0.5 : 1, squat: calm, shiver: now.cold ? 1 : 0, asleep: ended && t % 400 > 220 ? 1 : 0 } : { walk, look, cross: p === 0 && now.mode === 'eat' ? 0.2 : 0.7, jaw, arms: now.wet > 0 && p === 1 ? 0.8 : now.mode === 'top' && throws < 30 ? 1 : 0.2, wild: 1.2 });
        if (Math.random() < (small ? 0.03 : 0.14) * dt) smoke(now.x, F + y + 100 * scale, now.z, small ? 0.5 : 1.1); if (now.mode === 'home' && Math.random() < 0.08 * dt) emit(GLOW, now.x + rnd(-8, 8), F + 50, now.z + rnd(-8, 8), { vx: rnd(-6, 6), vy: 26, life: 1.8, s0: 2.6, s1: 0.8, color: [1, 0.7, 0.3], a: 0.9 });
        if (now.mode === 'home') { if (!shine) { shine = new THREE.Mesh(glow(), glowLook()); shine.userData.noHit = true; shine.scale.setScalar(210); shine.position.set(RING.x, F + 1.6, RING.z); scene.add(shine); } shine.material.opacity = calm * (0.4 + 0.05 * Math.sin(t * 0.11)); }
    }
    grass.tame = true; for (const o of site.tents) { o.safe = true; if (!o.gone) o.burn = 0; } for (const o of scouts) o.carry();
    return {
        unit, fight, gentle: true, maxHp: 100, hp: () => (unit.hp > 0 ? Math.max(1, 100 * (1 - (fight.index + progress()) / 3)) : 0), angry: () => fight.index === 1, now,
        tick(dt) { t += dt; if (unit.hp > 0) fight.step(dt); moves(dt); unit.group.position.set(now.x, F + y + 60, now.z); },
        end() { ended = true; clearLobs(); hide(); site.wetter = null; rig.clear(); }, rest(dt) { t += dt; clock += dt; moves(dt); },
        begins() { chooses(); },
    };
}
