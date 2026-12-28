/** Air unit visuals, factory, squadron spawners, interceptor waves and legacy fighters. */
import { AIR_UNIT_TYPES, ELITE, MAP_BOUNDARY, ceilingLevel, defaultEnemyHpOffsetY, enemyColors, enemyPartHP, enemyScale, enemySpeed, groundLevel, hostileUnitShootingCooldownTime } from '../config.js';
import { tr } from '../core/i18n.js';
import { state } from '../state.js';
import { scene } from '../core/scene.js';
import { randomRange } from '../core/utils.js';
import { _sv1 } from '../core/scratch.js';
import { plane } from '../player/plane.js';
import { airUnits, baseMarkers, basesById, enemies } from './registry.js';
import { hoverWingNames, strikeWingNames } from './names.js';
import { _dyingAirUnits, _dyingEnemies, createExplosion } from '../effects/effects.js';
import { createUnitLabel, destroyLabel, updateUnitLabel } from '../ui/labels.js';
import { runHooks } from '../game/hooks.js';
import { notifyBase } from './baseLoss.js';
import { awardKill } from '../game/progression.js';
import { finaliseBase } from './bases.js';
import { kitMaterial } from '../core/meshkit.js';
import { batch, batchLook } from '../core/batches.js';
import { lookMaterial } from '../core/skins.js';
import { ac130Geo, balloonGeo, fighterGeo, heliBodyGeo, heliRotorGeo, heliTailRotorGeo, tankerGeo } from './models.js';
import { balloonLook, fighterLook, heliLook, heliRotorLook, heliTailRotorLook, spectreLook, tankerLook, warbirdLooks } from './looks/aircraft.js';

// --- Airborne Unit Visuals ---
// Each mesh is the plain model it collides with (entities/models.js); what is drawn is its look (looks/aircraft.js)
const dressed = (geo, look, mat) => batchLook(new THREE.Mesh(geo, mat), look(), lookMaterial());
function createHelicopterVisual() {
    const outer = new THREE.Group(), g = new THREE.Group(), mat = kitMaterial();
    g.rotation.y = -Math.PI / 2;
    const rotor = dressed(heliRotorGeo, heliRotorLook, mat); rotor.position.y = 2.7; rotor.userData.spinY = 0.18;
    const tailPivot = new THREE.Group(); tailPivot.position.set(0.75, 1.9, -12.1); tailPivot.rotation.y = Math.PI / 2; // spin axis across the boom
    const tailRotor = dressed(heliTailRotorGeo, heliTailRotorLook, mat); tailRotor.userData.spinZ = 0.25; tailPivot.add(tailRotor);
    g.add(dressed(heliBodyGeo, heliLook, mat), rotor, tailPivot); outer.add(g); return outer;
}
function createBalloonVisual() { const g = new THREE.Group(); g.add(dressed(balloonGeo, balloonLook, kitMaterial({ roughness: 0.5 }))); return g; }
function createFighterVisual() { const g = new THREE.Group(); g.add(dressed(fighterGeo, fighterLook, kitMaterial({ metalness: 0.3 }))); return g; }
function createTankerVisual() { const g = new THREE.Group(); g.add(dressed(tankerGeo, tankerLook, kitMaterial({ metalness: 0.3 }))); return g; }
function createAC130Visual() {
    const outer = new THREE.Group(), g = new THREE.Group();
    g.rotation.y = -Math.PI / 2;
    g.add(dressed(ac130Geo, spectreLook, kitMaterial())); outer.add(g); return outer;
}

// --- Air Unit Factory & Destruction ---
const AIR_VISUALS = { helicopter: createHelicopterVisual, balloon: createBalloonVisual, fighter: createFighterVisual, tanker: createTankerVisual, ac130: createAC130Visual };
export function createAirUnit(type, x, y, z) {
    const stats = AIR_UNIT_TYPES[type]; // config.js
    const visual = AIR_VISUALS[type]();
    const level = stats.level ? ~~randomRange(stats.level[0], stats.level[1]) : 1;
    const hp = stats.hp * level, xp = stats.xp * level;
    visual.position.set(x, y, z); visual.scale.set(3, 3, 3); scene.add(visual);
    const label = createUnitLabel(stats.name, level, hp, hp); scene.add(label.sprite);
    // HP lives only on `hp` (entities/contract.js); userData carries the base id set by finaliseBase
    const au = { id: THREE.MathUtils.generateUUID(), type, group: visual, hp, maxHp: hp, collisionRadius: stats.collisionRadius, xpValue: xp, isHostile: stats.hostile, baseId: null, label, shootCooldown: stats.hostile ? Math.random() * hostileUnitShootingCooldownTime : 0, userData: { baseId: null } };
    // Wing/rotor sub-sphere colliders: 'q' = group right vector (fighter/tanker use lookAt), 'z' = outer Z (orbit types)
    if (stats.wing) { au.wingHalfSpan = stats.wing.halfSpan; au.wingR = stats.wing.radius; au.wingType = stats.wing.axis; }
    return au;
}
export function destroyAirUnit(au, { reward = true } = {}) {
    const idx = airUnits.indexOf(au);
    if (idx < 0) return; // already removed
    createExplosion(au.group.position);
    // Don't dispose immediately — blink animation (idea 5)
    destroyLabel(au.label);
    airUnits.splice(idx, 1);
    if (reward) awardKill(au.xpValue);
    notifyBase(au.baseId);
    _dyingAirUnits.push({ group: au.group, timer: 50 });
}

/** The wreck of a unit shot down goes at once instead of blinking on: something else shows what becomes of it (a boat that sinks, a beaver who swims off). */
export function clearWreck(au) {
    const idx = _dyingAirUnits.findIndex(d => d.group === au.group);
    if (idx >= 0) _dyingAirUnits.splice(idx, 1);
    scene.remove(au.group);
}

/** Off the list of units without a bang; what it looked like stays in the scene, for whoever goes on with it (a skittle that falls over). */
export function retireAirUnit(au) {
    const idx = airUnits.indexOf(au);
    if (idx < 0) return;
    au.hp = 0; destroyLabel(au.label); airUnits.splice(idx, 1);
}

// --- Airborne Squadron Spawners ---
export function spawnHoverWing(cx, cz) {
    const startIdx = airUnits.length;
    const name = `Hover Wing ${hoverWingNames[state.hoverWingIdx++ % hoverWingNames.length]}`;
    const bm = { id: THREE.MathUtils.generateUUID(), position: new THREE.Vector3(cx, groundLevel + 80, cz), name, isHostile: true, units: [], alive: 0, total: 0, bonusXp: 350, eliminated: false };
    baseMarkers.push(bm); basesById[bm.id] = bm;
    const numHeli = 2 + ~~(Math.random() * 2), numBall = 1 + ~~(Math.random() * 2);
    for (let i = 0; i < numHeli; i++) {
        const ox = randomRange(-150, 150), oz = randomRange(-150, 150), y = randomRange(groundLevel + 90, groundLevel + 120);
        const au = createAirUnit('helicopter', cx + ox, y, cz + oz);
        au.orbitCenter = new THREE.Vector3(cx + ox, y, cz + oz);
        au.orbitAngle = Math.random() * Math.PI * 2;
        au.orbitRadius = randomRange(50, 120);
        au.orbitSpeed = randomRange(0.003, 0.006) * (Math.random() > 0.5 ? 1 : -1);
        au.orbitAltitude = y; airUnits.push(au);
    }
    for (let i = 0; i < numBall; i++) {
        const ox = randomRange(-200, 200), oz = randomRange(-200, 200), y = randomRange(groundLevel + 120, groundLevel + 150);
        airUnits.push(createAirUnit('balloon', cx + ox, y, cz + oz));
    }
    finaliseBase(bm, startIdx, airUnits, 350);
}
export function spawnStrikeWing(cx, cz) {
    const startIdx = airUnits.length;
    const name = `Strike Wing ${strikeWingNames[state.strikeWingIdx++ % strikeWingNames.length]}`;
    const bm = { id: THREE.MathUtils.generateUUID(), position: new THREE.Vector3(cx, groundLevel + 80, cz), name, isHostile: true, units: [], alive: 0, total: 0, bonusXp: 500, eliminated: false };
    baseMarkers.push(bm); basesById[bm.id] = bm;
    const numFighters = 2 + ~~(Math.random() * 2);
    for (let i = 0; i < numFighters; i++) {
        const ox = randomRange(-200, 200), oz = randomRange(-200, 200), y = randomRange(groundLevel + 100, groundLevel + 160);
        const au = createAirUnit('fighter', cx + ox, y, cz + oz);
        const speed = randomRange(0.10, 0.14), angle = Math.random() * Math.PI * 2;
        au.velocity = new THREE.Vector3(Math.sin(angle) * speed, 0, Math.cos(angle) * speed);
        airUnits.push(au);
    }
    if (Math.random() > 0.4) {
        const ox = randomRange(-250, 250), oz = randomRange(-250, 250), y = randomRange(groundLevel + 140, groundLevel + 180);
        const au = createAirUnit('tanker', cx + ox, y, cz + oz);
        const speed = randomRange(0.03, 0.05), angle = Math.random() * Math.PI * 2;
        au.velocity = new THREE.Vector3(Math.sin(angle) * speed, 0, Math.cos(angle) * speed);
        airUnits.push(au);
    }
    if (Math.random() > 0.5) {
        const ox = randomRange(-300, 300), oz = randomRange(-300, 300), y = randomRange(groundLevel + 110, groundLevel + 150);
        const au = createAirUnit('ac130', cx + ox, y, cz + oz);
        au.orbitCenter = new THREE.Vector3(cx + ox, y, cz + oz);
        au.orbitAngle = Math.random() * Math.PI * 2;
        au.orbitRadius = randomRange(200, 300);
        au.orbitSpeed = randomRange(0.001, 0.003) * (Math.random() > 0.5 ? 1 : -1);
        au.orbitAltitude = y; airUnits.push(au);
    }
    finaliseBase(bm, startIdx, airUnits, 500);
}
/** How many of a wave's fighters are elites: none in the first, one in waves 2 and 3, two in 4 and 5, three from then on. */
export const elitesInWave = wave => (wave < ELITE.fromWave ? 0 : Math.min(ELITE.most, Math.floor(wave / 2)));
/** An elite: gold, tougher, much faster, fires more often and weaves while it comes in (ai.js); worth more XP. */
function makeElite(au) {
    au.elite = true; au.fireInterval = ELITE.fireInterval;
    au.hp = au.maxHp = Math.round(au.maxHp * ELITE.hp); au.xpValue *= ELITE.xp;
    au.interceptSpeed *= ELITE.speed; au.velocity.multiplyScalar(ELITE.speed);
    au.group.traverse(o => { if (o.isMesh) o.material.color.setHex(ELITE.color); });
    Object.assign(au.label, { name: 'Elite', maxHp: au.maxHp }); updateUnitLabel(au.label, au.hp);
}
export function spawnInterceptors() {
    state._interceptorWave++;
    const count = Math.min(2 + state._interceptorWave, 6); // 3, 4, 5, 6 … cap at 6
    const elites = elitesInWave(state._interceptorWave);
    const warnEl = document.createElement('div');
    warnEl.style.cssText = 'position:fixed;top:22%;left:50%;transform:translateX(-50%);color:#ff4455;font:bold 18px monospace;letter-spacing:3px;z-index:500;pointer-events:none;text-shadow:0 0 12px #ff0000;';
    warnEl.textContent = tr`⚠ INTERCEPTORS INBOUND — WAVE ${state._interceptorWave} (${count} fighters${elites ? tr`, ${elites} ELITE` : ''})`;
    document.body.appendChild(warnEl);
    setTimeout(() => warnEl.remove(), 4000);
    for (let _ii = 0; _ii < count; _ii++) {
        // Spawn from a random map-edge position, well above ground
        const _iedge = Math.random() * Math.PI * 2;
        const _iex = Math.cos(_iedge) * MAP_BOUNDARY * 0.88;
        const _iez = Math.sin(_iedge) * MAP_BOUNDARY * 0.88;
        const _iey = randomRange(groundLevel + 80, groundLevel + 200);
        const au = createAirUnit('fighter', _iex, _iey, _iez);
        // Velocity initially toward player with slight spread
        const _ispd = randomRange(0.16, 0.22 + state._interceptorWave * 0.01);
        _sv1.copy(plane.position).sub(au.group.position);
        _sv1.y = 0; _sv1.normalize().multiplyScalar(_ispd);
        _sv1.x += (Math.random() - 0.5) * 0.05;
        _sv1.z += (Math.random() - 0.5) * 0.05;
        au.velocity = _sv1.clone();
        au.isInterceptor = true;
        au.interceptSpeed = _ispd;
        if (_ii < elites) makeElite(au);
        airUnits.push(au);
    }
    runHooks('interceptors', state._interceptorWave, count, elites);
}
export function spawnSingleEnemy() {
    const l = { id: THREE.MathUtils.generateUUID(), parts: [], velocity: new THREE.Vector3(), label: null, hpOffsetY: defaultEnemyHpOffsetY, type: "unknown", boundingBox: new THREE.Box3(), partLocalBoxes: null };
    const c = enemyColors[~~(Math.random() * enemyColors.length)], mat = new THREE.MeshStandardMaterial({ color: c }), lvl = ~~randomRange(1, 4);
    l.parts = [
        new THREE.Mesh(new THREE.CylinderGeometry(.4, .5, 3, 10).rotateX(Math.PI / 2), mat),
        new THREE.Mesh(new THREE.BoxGeometry(5, .2, 1), mat),
        new THREE.Mesh(new THREE.BoxGeometry(5, .2, 1), mat),
        new THREE.Mesh(new THREE.BoxGeometry(.2, 1.5, 1), mat),
    ];
    l.parts[1].position.x = -2.5; l.parts[2].position.x = 2.5; l.parts[3].position.set(0, .5, -1.3);
    const totalHp = Math.min(enemyPartHP * 4 * lvl, 5 * lvl);
    let sX, sZ, sY = randomRange(groundLevel + 20 + l.hpOffsetY, ceilingLevel - l.hpOffsetY);
    sX = randomRange(-MAP_BOUNDARY * .9, MAP_BOUNDARY * .9); sZ = randomRange(-MAP_BOUNDARY * .9, MAP_BOUNDARY * .9);
    const cP = new THREE.Vector3(sX, sY, sZ);
    // Split the displayed total over the parts (remainder on the fuselage) so label HP equals actual HP
    const perPartHp = Math.floor(totalHp / l.parts.length), extraHp = totalHp - perPartHp * l.parts.length;
    l.parts.forEach((p, pi) => {
        const h = perPartHp + (pi === 0 ? extraHp : 0);
        p.position.add(cP); p.scale.set(enemyScale, enemyScale, enemyScale);
        p.userData = { type: "enemy_part", hp: h, logicalEnemyId: l.id, collisionRadius: enemyScale };
        scene.add(batch(p, { geometry: warbirdLooks[pi](), look: lookMaterial() })); // its geometry is its own: no plain version to share
    });
    l.velocity.set(Math.random() > .5 ? enemySpeed : -enemySpeed, 0, Math.random() > .5 ? enemySpeed : -enemySpeed);
    l.label = createUnitLabel("Fighter", lvl, totalHp, totalHp); scene.add(l.label.sprite);
    enemies.push(l);
}
/**
 * Remove a legacy fighter and spawn its replacement. Mutates `enemies` (splice + push),
 * so callers iterating `enemies` must collect ids first and call this after the loop.
 * `reward: false` is used for non-combat removal (e.g. leaving the map): no score, XP or streak.
 */
export function destroyLogicalEnemy(id, { reward = true } = {}) {
    const i = enemies.findIndex(e => e.id === id);
    if (i > -1) {
        const e = enemies[i];
        destroyLabel(e.label);
        enemies.splice(i, 1);
        if (reward) awardKill(25);
        // Defer geometry disposal — blink animation (idea 5)
        _dyingEnemies.push({ parts: e.parts, mat: e.parts.length > 0 ? e.parts[0].material : null, timer: 50 });
        spawnSingleEnemy();
    }
}
