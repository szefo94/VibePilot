// Headless tests of the shared simulation code (src/sim). Plain Node, no browser and no DOM shims:
// whatever the multiplayer server imports from src/sim must load and run here as-is.
//   npm run test:sim
import { fileURLToPath } from 'node:url';
import { readFile } from 'node:fs/promises';
import { webcrypto } from 'node:crypto';
import path from 'node:path';
import vm from 'node:vm';
import { ESLint } from 'eslint';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

let failures = 0;
const check = (name, ok, info = '') => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${info !== '' ? ' ' + JSON.stringify(info) : ''}`); if (!ok) failures++; };

// --- SIM-02: src/sim loads with no DOM shims ---
const domBefore = { document: typeof document, window: typeof window };
const { TERRAIN_SAMPLING, heightAt, sampleField } = await import('../src/sim/heightField.js');
const { groundLevel } = await import('../src/config.js');
check('noDomShims', domBefore.document === 'undefined' && domBefore.window === 'undefined' && typeof document === 'undefined' && typeof window === 'undefined', domBefore);

// --- Height field: grid points, cell midpoints, outside, overlap ---
{
    const cell = TERRAIN_SAMPLING.cell, surface = TERRAIN_SAMPLING.surface;
    // 4 × 3 synthetic field: integer heights, so every bilinear midpoint is exact in floating point
    const a = { x0: 100, z0: 200, nx: 4, nz: 3, h: new Float32Array([
        10, 20, 30, 40,
        14, 24, 34, 44,
        18, 28, 38, 60,
    ]) };
    const errs = [];
    const expect = (label, got, want) => { if (got !== want) errs.push({ label, got, want }); };
    for (let j = 0; j < a.nz; j++) for (let i = 0; i < a.nx; i++) {
        expect(`grid ${i},${j}`, heightAt([a], a.x0 + i * cell, a.z0 + j * cell), surface + a.h[j * a.nx + i]);
    }
    // midpoint of cell (0,0): lerp(lerp(10, 20, .5), lerp(14, 24, .5), .5) = lerp(15, 19, .5) = 17
    expect('mid 0,0', heightAt([a], a.x0 + cell / 2, a.z0 + cell / 2), surface + 17);
    // midpoint of cell (2,1): lerp(lerp(34, 44, .5), lerp(38, 60, .5), .5) = lerp(39, 49, .5) = 44
    expect('mid 2,1', heightAt([a], a.x0 + 2.5 * cell, a.z0 + 1.5 * cell), surface + 44);
    // a quarter into cell (1,0) along x on the first row: lerp(20, 30, .25) = 22.5
    expect('quarter 1,0', heightAt([a], a.x0 + 1.25 * cell, a.z0), surface + 22.5);
    expect('sampleField mid', sampleField(a, a.x0 + cell / 2, a.z0 + cell / 2), 17);
    expect('sampleField outside', sampleField(a, a.x0 - 0.01, a.z0), null);
    expect('outside every field', heightAt([a], 0, 0), groundLevel);
    expect('no fields', heightAt([], 5, 5), groundLevel);
    expect('beyond last column', heightAt([a], a.x0 + 3 * cell + 0.01, a.z0), groundLevel);
    // overlapping second field, lower in one place and higher in another: the higher one wins
    const b = { x0: 100, z0: 200, nx: 2, nz: 2, h: new Int16Array([5, 50, 5, 50]) };
    expect('overlap: a higher', heightAt([a, b], a.x0, a.z0), surface + 10);
    expect('overlap: b higher', heightAt([a, b], a.x0 + cell, a.z0), surface + 50);
    expect('overlap order', heightAt([b, a], a.x0 + cell, a.z0), surface + 50);
    // below the sea floor clamps to groundLevel
    const deep = { x0: 0, z0: 0, nx: 2, nz: 2, h: new Float32Array([-1000, -1000, -1000, -1000]) };
    expect('clamped to groundLevel', heightAt([deep], 6, 6), groundLevel);
    check('heightFieldSamples', errs.length === 0, errs.length ? errs : { cell, surface });
}

// --- SIM-01: the ESLint boundary on src/sim ---
{
    const eslint = new ESLint({ cwd: ROOT });
    const probePath = path.join(ROOT, 'src/sim/boundary-probe.js');
    const lint = async (code) => (await eslint.lintText(code, { filePath: probePath }))[0].messages;
    const badImport = await lint("import { scene } from '../core/scene.js';\nexport const s = scene;\n");
    const badGlobal = await lint('export const t = document.title;\n');
    const importIds = badImport.filter(m => m.severity === 2).map(m => m.ruleId);
    const globalIds = badGlobal.filter(m => m.severity === 2).map(m => m.ruleId);
    check('lintBoundaryRejects', importIds.includes('no-restricted-imports') && globalIds.includes('no-restricted-globals'), { importIds, globalIds });

    const good = await lint([
        "import { groundLevel } from '../config.js';",
        "import { Vector3 } from '../../three.module.min.js';",
        "import { mulberry32 } from './rng.js';",
        'export const ok = [groundLevel, Vector3, mulberry32];',
        '',
    ].join('\n'));
    const goodErrors = good.filter(m => m.severity === 2);
    check('lintBoundaryAllows', goodErrors.length === 0, goodErrors.map(m => `${m.ruleId}: ${m.message}`));

    const results = await eslint.lintFiles(['src/sim/**/*.js']);
    const errors = results.flatMap(r => r.messages.filter(m => m.severity === 2).map(m => `${path.relative(ROOT, r.filePath)}:${m.line} ${m.ruleId}`));
    check('simLintClean', results.length > 0 && errors.length === 0, errors.length ? errors : { files: results.length });
}

// --- Per-room RNG: same sequence as the seeded Math.random of src/debug/seed-random.js ---
const tryImport = async (spec) => { try { return await import(spec); } catch (e) { return { _error: String(e && e.message || e) }; } };
const rngMod = await tryImport('../src/sim/rng.js');
{
    if (rngMod._error) check('rngParity', false, rngMod._error);
    else {
        const source = await readFile(path.join(ROOT, 'src/debug/seed-random.js'), 'utf8');
        const DRAWS = 1000, mismatches = [];
        for (const seed of [1, 42, 4242, 4294967295, 0]) {
            // the classic script as the page runs it: its own global, location.search = ?seed=<seed>
            const ctx = vm.createContext({ location: { search: `?seed=${seed}` }, URLSearchParams, crypto: webcrypto, window: {}, console: { info() {} } });
            vm.runInContext(source, ctx);
            const ours = rngMod.mulberry32(seed);
            for (let i = 0; i < DRAWS; i++) {
                const want = vm.runInContext('Math.random()', ctx), got = ours();
                if (got !== want) { mismatches.push({ seed, draw: i, want, got }); break; }
            }
        }
        check('rngParity', mismatches.length === 0, mismatches.length ? mismatches : { seeds: 5, draws: DRAWS });
    }
}

// --- Combat rules: unit damage eligibility and the enemy bullet aim ---
const rulesMod = await tryImport('../src/sim/combatRules.js');
{
    if (rulesMod._error) check('canDamageUnitRules', false, rulesMod._error);
    else {
        const { canDamageUnit } = rulesMod, WEAPONS = ['bullet', 'missile', 'bomb', 'napalm'], errs = [];
        const expect = (label, unit, weapon, want) => { const got = canDamageUnit(unit, weapon); if (got !== want) errs.push({ label, weapon, got, want }); };
        for (const w of WEAPONS) {
            expect('dead', { hp: 0, bombOnly: false, protector: null }, w, false);
            expect('protected', { hp: 10, bombOnly: false, protector: { hp: 5 } }, w, false);
            expect('protector down', { hp: 10, bombOnly: false, protector: { hp: 0 } }, w, true);
            expect('plain', { hp: 10, bombOnly: false, protector: null }, w, true);
            expect('bombOnly', { hp: 10, bombOnly: true, protector: null }, w, w === 'bomb' || w === 'napalm');
        }
        check('canDamageUnitRules', errs.length === 0, errs);
    }
}
{
    if (rulesMod._error || rngMod._error) check('aimDrawsThree', false, rulesMod._error || rngMod._error);
    else {
        const { Vector3, Quaternion } = await import('../three.module.min.js');
        const { ENEMY_AIM_ACCURACY, enemyBulletSpeed } = await import('../src/config.js');
        const from = new Vector3(12.5, 40, -300), target = new Vector3(220, 95.25, 410);
        const quat = new Quaternion().setFromAxisAngle(new Vector3(0.3, 1, -0.2).normalize(), 1.1), speed = 1.7;
        const aim = (seed) => {
            const r = rngMod.mulberry32(seed); let draws = 0;
            const out = rulesMod.aimEnemyBullet(from, target, quat, speed, () => { draws++; return r(); }, new Vector3());
            return { out, draws };
        };
        const a = aim(99), b = aim(99);
        // the pre-extraction formula of spawnEnemyBullet, inlined with the same stream: must be bit-identical
        const r = rngMod.mulberry32(99), legacy = new Vector3();
        const dist = Math.sqrt(from.distanceToSquared(target)), travelTime = dist / enemyBulletSpeed;
        legacy.set(0, 0, 1).applyQuaternion(quat).multiplyScalar(speed * travelTime * ENEMY_AIM_ACCURACY).add(target);
        const spread = dist * (1 - ENEMY_AIM_ACCURACY) * 0.4;
        legacy.x += (r() * 2 - 1) * spread;
        legacy.y += (r() * 2 - 1) * spread * 0.5;
        legacy.z += (r() * 2 - 1) * spread;
        legacy.subVectors(legacy, from).normalize();
        const info = { draws: a.draws, length: a.out.length(), dir: a.out.toArray() };
        check('aimDrawsThree',
            a.draws === 3 && Math.abs(a.out.length() - 1) < 1e-12 && a.out.equals(b.out) && a.out.equals(legacy)
            && from.equals(new Vector3(12.5, 40, -300)) && target.equals(new Vector3(220, 95.25, 410)),
            { ...info, legacy: legacy.toArray() });
    }
}

// --- The ace missile: homes on a moving target; flares in its terminal phase decoy it ---
const missileMod = await tryImport('../src/sim/aceMissile.js');
{
    if (missileMod._error) check('missileHomes', false, missileMod._error);
    else {
        const { Object3D, Vector3 } = await import('../three.module.min.js');
        const { RIVAL } = await import('../src/config.js');
        const fly = (flares) => {
            const owner = { group: new Object3D() };
            owner.group.position.set(0, 50, 0);
            owner.group.updateMatrixWorld(true);
            const target = { id: 'tgt', local: false, position: new Vector3(60, 60, 500), alive: true, flares };
            const world = { targetById: (id) => (id === target.id ? target : null), gameOver: false, enemyDamage: () => 1 };
            const m = missileMod.createAceMissile(owner, 1, target.id, new Vector3());
            const out = { result: null, step: -1, decoyed: false, minDist: Infinity };
            for (let i = 0; i < 300; i++) {
                target.position.x += 0.6; // a straight line across the missile's path
                const r = missileMod.stepAceMissile(m, 1, world);
                out.minDist = Math.min(out.minDist, m.position.distanceTo(target.position));
                if (r) { out.result = r; out.step = i; break; }
            }
            out.decoyed = m.decoyed;
            out.finite = [m.position.x, m.position.y, m.position.z, m.dir.x, m.dir.y, m.dir.z].every(Number.isFinite);
            return out;
        };
        const homing = fly(false), spoofed = fly(true);
        check('missileHomes',
            homing.result === 'hit' && !homing.decoyed && homing.finite
            && spoofed.decoyed && spoofed.result !== 'hit' && spoofed.finite
            && missileMod.missileDamage({ enemyDamage: () => 1 }) === RIVAL.mslDamage,
            { homing, spoofed });
    }
}

// --- The ace brain (src/sim/ace.js) in plain Node: a dogfight, a lonely patrol, still no DOM ---
const aceMod = await tryImport('../src/sim/ace.js');
{
    const NAMES = ['dogfight', 'lonelyAce', 'simNoDom'];
    if (aceMod._error) for (const n of NAMES) check(n, false, aceMod._error);
    else {
        const { Object3D } = await import('../three.module.min.js');
        const { RIVAL, RIVAL_SKILL, maxSpeed } = await import('../src/config.js');
        const { mulberry32 } = await import('../src/sim/rng.js');
        // a flat synthetic height field over the whole map (heights 0 → TERRAIN_SAMPLING.surface)
        const cell = TERRAIN_SAMPLING.cell, n = Math.ceil(4200 / cell) + 1;
        const fields = [{ x0: -2100, z0: -2100, nx: n, nz: n, h: new Float32Array(n * n) }];
        const finite = ace => [...ace.group.position.toArray(), ...ace.group.quaternion.toArray()].every(Number.isFinite);
        const makeWorld = (targetsOf) => {
            const calls = { fireGun: 0, launchMissile: 0, crash: 0, midAir: 0, flares: 0, contact: 0 };
            let step = 0;
            const world = {
                calls, tick() { step++; },
                rng: mulberry32(7), tier: () => RIVAL_SKILL.medium, enemyDamage: () => 1, enemyFireInterval: () => 1,
                heightAt: (x, z) => heightAt(fields, x, z), now: () => step, gameOver: false,
                targets: ace => targetsOf(ace), targetById: (id, ace) => targetsOf(ace).find(t => t.id === id) || null,
                traffic: ace => targetsOf(ace).map(t => t.position), incoming: () => [],
                pickups: () => ({ collectibles: [], markers: [] }), farmUnits: () => [],
                decoy() {}, onContact() { calls.contact++; }, onFlares() { calls.flares++; },
                fireGun() { calls.fireGun++; }, launchMissile() { calls.launchMissile++; }, dropBomb() {}, unitHit() {},
                crash() { calls.crash++; }, collide: () => null, midAir() { calls.midAir++; }, onChanged() {}, onLevelUp() {},
            };
            return world;
        };
        const spawn = (id, x, z, heading, opts = {}) => {
            const group = new Object3D();
            group.position.set(x, 50, z); group.rotation.set(0, heading, 0); group.updateMatrixWorld(true);
            return aceMod.createAce({ id, callsign: id, group, hp: 100, xp: RIVAL.xpPerAce, level: 1, tier: RIVAL_SKILL.medium, ...opts });
        };
        const asTarget = ace => ({ id: ace.id, local: false, position: ace.group.position, quaternion: ace.group.quaternion,
            get speed() { return ace.fl.speed; }, get alive() { return ace.hp > 0 && !ace.crashed; }, get flares() { return ace.wpn.flareTimer > 0; } });

        // dogfight: two aces hunting each other for 1800 steps
        {
            const a = spawn('red', -250, 0, Math.PI / 2), b = spawn('blue', 250, 0, -Math.PI / 2);
            const ta = asTarget(a), tb = asTarget(b);
            const world = makeWorld(ace => (ace === a ? [tb] : [ta]));
            const travelled = [0, 0], prev = [a.group.position.clone(), b.group.position.clone()], modes = new Set();
            let threw = null, allFinite = true;
            try {
                for (let i = 0; i < 1800; i++) {
                    world.tick();
                    [a, b].forEach((ace, k) => {
                        if (ace.crashed) return;
                        aceMod.stepAce(ace, 1, world);
                        travelled[k] += ace.group.position.distanceTo(prev[k]); prev[k].copy(ace.group.position);
                        allFinite &&= finite(ace) && Number.isFinite(ace.fl.speed);
                        modes.add(ace.ai.mode);
                    });
                }
            } catch (e) { threw = String(e && e.stack || e); }
            const c = world.calls;
            check('dogfight', !threw && allFinite && travelled.every(d => d > 500) && c.fireGun > 0 && c.crash === 0,
                { threw, allFinite, travelled: travelled.map(Math.round), calls: c, modes: [...modes], maxSpeed });
        }
        // lonelyAce: nothing to hunt at all — it patrols
        {
            const ace = spawn('solo', 0, 0, 0.3, { quiet: true });
            const world = makeWorld(() => []);
            const start = ace.group.position.clone();
            let threw = null, allFinite = true, travelled = 0;
            const prev = start.clone();
            try {
                for (let i = 0; i < 600; i++) {
                    world.tick();
                    aceMod.stepAce(ace, 1, world);
                    travelled += ace.group.position.distanceTo(prev); prev.copy(ace.group.position);
                    allFinite &&= finite(ace);
                }
            } catch (e) { threw = String(e && e.stack || e); }
            check('lonelyAce', !threw && allFinite && travelled > 200 && !ace.crashed && world.calls.fireGun === 0,
                { threw, allFinite, travelled: Math.round(travelled), mode: ace.ai.mode, crashed: ace.crashed });
        }
        check('simNoDom', typeof document === 'undefined' && typeof window === 'undefined' && typeof aceMod.stepAce === 'function',
            { document: typeof document, window: typeof window });
    }
}

process.exit(failures ? 1 : 0);
