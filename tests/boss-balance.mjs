// Boss balance bench: an "average player" fights every Freaky mode boss and records the time to kill and the HP lost.
//   node tests/boss-balance.mjs [--levels 1,5] [--runs 3] [--cap 180] [--seed 7] [--bosses kaiju,dragon]
// Each boss is fought --runs times per level (the attacks are random); the table shows the averages and the range.
// The player circles the boss at ORBIT.radius and cruise speed, flying along its path (so the boss can lead its
// shots) and turning to the boss only to shoot. It drops flares when a homing missile closes in (FLARE_AT) and rolls
// a latched minion off after SHAKE_AFTER frames, and swerves (ORBIT.swerve) while tentacles are telegraphed. Crashes
// (flying into the boss) are counted apart, not as HP lost. When a beam or fire breath is
// telegraphed (charging) or firing it reacts like a player who reads the warning line: full speed and a change of
// height (ORBIT.dodge). No other dodging. While the boss is guarded (entities/bossPhases.js) it aims at the nearest part
// that can be hurt, and flies round to its back (ORBIT.behind) when the parts are there. It fires gun
// bursts with AIM.jitter of aim error per round while it has the boss in its sights (AIM.on s of every AIM.on + AIM.off)
// and launches missiles then whenever they are loaded. It takes every real
// boss attack (nothing else shoots: aces, waves and ground fire are held); HP lost is summed (the plane is refilled so it never goes down) and shown as a share of its max HP.
// --hard fights them in hardmode (src/entities/bossDuels.js): this pilot does not dodge the duel's blows.
// --ordnance instead measures, per boss and level, what one bomb, one napalm drop and one missile salvo take off it
// (dropped from straight above / fired from 200 m, the boss holding its fire), as a share of its HP.
// Set BROWSER_PATH to a Chromium-based browser (see browser-probes.mjs). Difficulty: Normal (the default).
import { chromium } from 'playwright-core';
import { startServer } from '../scripts/serve.mjs';

const arg = (name, def) => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? process.argv[i + 1] : def; };
const LEVELS = arg('levels', '1,5').split(',').map(Number), CAP = Number(arg('cap', 180)), SEED = Number(arg('seed', 7));
const ONLY = arg('bosses', ''), RUNS = Number(arg('runs', 3));
const FLARE_AT = 350, SHAKE_AFTER = 120;
const ORBIT = { radius: 260, speed: 0.55, dodge: { speed: 0.8, climb: 25 }, swerve: 70, above: 30, behind: { radius: 170, speed: 0.9 } }, AIM = { jitter: 0.035, on: 4, off: 4 }, MISSILE_EVERY = 90; // on/off: seconds with the boss in the sights, then manoeuvring

const web = await startServer(0);
const browser = await chromium.launch({ executablePath: process.env.BROWSER_PATH || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 800, height: 500 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
await page.goto(`http://127.0.0.1:${web.address().port}/index.html?autostart&seed=${SEED}`);
await page.waitForFunction(async () => (await import('./src/entities/registry.js')).groundUnits.length > 20, null, { timeout: 120000 });
await page.waitForTimeout(1000);

if (process.argv.includes('--hard')) await page.evaluate(async () => { const { setSetting } = await import('./src/core/settings.js'); setSetting('freakyMode', true); setSetting('bossMode', 'hard'); });
const ORDNANCE = process.argv.includes('--ordnance');
const kinds = ONLY ? ONLY.split(',') : await page.evaluate(async () => Object.keys((await import('./src/entities/bosses.js')).BOSS_TYPES));
await page.evaluate(async () => { // the level-1 baseline every level starts from; only the boss fights (no aces, waves or ground fire)
    const { state } = await import('./src/state.js');
    (await import('./src/game/rules.js')).setRules({ ace: false, interceptors: false, roamingFighters: false });
    const keys = ['level', 'xp', 'xpToNextLevel', 'playerDamageMultiplier', 'maxHP', 'gunMaxAmmo', 'missileMaxAmmo', 'bombMaxAmmo', 'flareMaxAmmo', 'napalmMaxAmmo'];
    window.__base = Object.fromEntries(keys.map(k => [k, state[k]]));
});
const rows = [];
if (ORDNANCE) {
    console.log('boss      level  boss HP   bomb   napalm drop   missile salvo   (share of the boss HP)');
    for (const level of LEVELS) {
        await page.evaluate(async level => {
            const { addXP } = await import('./src/game/progression.js'), { state } = await import('./src/state.js');
            Object.assign(state, window.__base);
            while (state.level < level) addXP(state.xpToNextLevel - state.xp);
            window.__progress = { level: state.level, playerDamageMultiplier: state.playerDamageMultiplier };
        }, level);
        for (const kind of kinds) {
            const r = await page.evaluate(async kind => {
                const B = await import('./src/entities/bosses.js'), W = await import('./src/combat/weapons.js');
                const { simulate } = await import('./src/game/simulation.js'), { plane } = await import('./src/player/plane.js');
                const { state } = await import('./src/state.js'), { airUnits } = await import('./src/entities/registry.js');
                const { ceilingLevel } = await import('./src/config.js');
                Object.assign(state, window.__progress); state.isGameOver = false; state._playerDown = false;
                plane.position.set(0, 100, 0);
                const au = B.spawnBoss(kind);
                if (!au) return { kind, note: 'no spot on this map' };
                for (let f = 0; f < 260; f++) { plane.position.set(au.group.position.x + 900, 140, au.group.position.z); simulate(1); }
                au.boss.phases._debugFinish(); au.boss.attackIn = 1e9; au.boss.def = { ...au.boss.def, speed: 0 }; // holds still and holds its fire
                const g = au.group.position;
                const above = () => { plane.position.set(g.x, Math.min(ceilingLevel - 6, g.y + 45), g.z); plane.quaternion.identity(); state.speed = 0.05; plane.updateMatrixWorld(true); };
                const measure = (fire, frames) => { const hp = au.hp; fire(); for (let f = 0; f < frames; f++) { above(); simulate(1); state.isGameOver = false; } return hp - au.hp; };
                above();
                const bomb = measure(() => W.dropBomb(), 150);
                const napalm = measure(() => W.dropNapalm(), 480);
                const salvo = measure(() => { plane.position.set(g.x + 200, g.y + 50, g.z); /* high enough that the missiles' first drop clears the sea */ plane.lookAt(g); plane.updateMatrixWorld(true); W.fireMissile(); }, 200);
                const maxHp = au.maxHp;
                const { beginHits } = await import('./src/combat/hits.js');
                for (let k = 0; k < 2 && airUnits.includes(au); k++) { const h = beginHits('missile'); au.boss.phases._debugFinish(); h.damage(au, 4 * au.hp + 4); h.finish(); state.isGameOver = false; simulate(1); }
                for (let f = 0; f < 60; f++) { state.isGameOver = false; simulate(1); } // a crash must not stop the boss being cleared
                return { kind, level: window.__progress.level, maxHp, bomb, napalm, salvo };
            }, kind);
            const pct = v => `${v} (${(v / r.maxHp * 100).toFixed(1)}%)`;
            console.log(r.note ? `${kind.padEnd(9)} ${String(level).padStart(5)}  ${r.note}` : `${kind.padEnd(9)} ${String(r.level).padStart(5)}  ${String(r.maxHp).padStart(7)}   ${pct(r.bomb).padEnd(13)}  ${pct(r.napalm).padEnd(14)}  ${pct(r.salvo)}`);
        }
    }
    await browser.close(); web.close(); process.exit(0);
}
for (const level of LEVELS) {
    await page.evaluate(async level => { // level up the real way
        const { addXP } = await import('./src/game/progression.js'); const { state } = await import('./src/state.js');
        Object.assign(state, window.__base);
        while (state.level < level) addXP(state.xpToNextLevel - state.xp);
        const keys = ['level', 'xp', 'xpToNextLevel', 'playerDamageMultiplier', 'maxHP', 'gunMaxAmmo', 'missileMaxAmmo', 'bombMaxAmmo', 'flareMaxAmmo', 'napalmMaxAmmo'];
        window.__progress = Object.fromEntries(keys.map(k => [k, state[k]])); // every fight starts here (kills level the player up)
    }, level);
    for (const kind of kinds) for (let run = 0; run < RUNS; run++) {
        rows.push(await page.evaluate(async ({ kind, CAP, ORBIT, AIM, MISSILE_EVERY, FLARE_AT, SHAKE_AFTER }) => {
            const M = await import('./src/entities/minions.js');
            const B = await import('./src/entities/bosses.js'), W = await import('./src/combat/weapons.js');
            const { simulate } = await import('./src/game/simulation.js'), { plane } = await import('./src/player/plane.js');
            const { state } = await import('./src/state.js'), { airUnits } = await import('./src/entities/registry.js');
            const { GUN_RELOAD_TIME, ceilingLevel } = await import('./src/config.js'), { heightAt } = await import('./src/world/terrain.js');
            Object.assign(state, window.__progress);
            state.isGameOver = false; state._playerDown = false; // a crash in the last fight must not block this one
            plane.position.set(0, 100, 0);
            const au = B.spawnBoss(kind);
            if (!au) return { kind, level: state.level, ttk: null, note: 'no spot on this map' };
            for (let f = 0; f < 260; f++) { plane.position.set(au.group.position.x + 900, 140, au.group.position.z); simulate(1); } // emerges
            const { groundUnits, enemyBullets } = await import('./src/entities/registry.js');
            for (const u of groundUnits) u.userData.shootCooldown = 1e9; // the boss alone: bases and other aircraft hold their fire
            for (const x of airUnits) if (x !== au) x.shootCooldown = 1e9;
            enemyBullets.length = 0;
            state.planeHP = state.maxHP; state._graceTimer = 0;
            for (const k of ['gun', 'missile', 'flare']) { state[`${k}Ammo`] = state[`${k}MaxAmmo`]; state[`${k}ReloadTimer`] = 0; }
            let a = Math.random() * Math.PI * 2, lost = 0, frames = 0, shots = 0, cd = 0, mcd = 30;
            let dodgeY = 0, dodgeSide = 0, latched = 0, swerve = 0, crashes = 0, radius = ORBIT.radius, way = 1;
            const stages = []; // seconds at which each stage of its fight was over
            const by = {}; // HP lost by what the boss was doing (shots in flight count for the attack under way)
            const g = au.group.position;
            for (; frames < CAP * 60 && airUnits.includes(au); frames++) {
                const ray = !!au.boss.beam, ph = au.boss.phases, rear = ph.turn < 1;
                const speed = rear ? ORBIT.behind.speed : ray ? ORBIT.dodge.speed : ORBIT.speed; // a beam / breath charging or firing: dodge
                dodgeY += ((ray ? ORBIT.dodge.climb * (dodgeSide = dodgeSide || (Math.random() < 0.5 ? -1 : 1)) : 0) - dodgeY) * 0.05;
                if (!ray) dodgeSide = 0;
                swerve += ((au.boss.attack === 'tentacles' ? ORBIT.swerve : 0) - swerve) * 0.04; // off the predicted line
                const R = (radius += ((rear ? ORBIT.behind.radius : ORBIT.radius) - radius) * 0.02) + swerve;
                // its back is at angle `back` of this circle: to it and to and fro there; otherwise round and round
                const back = Math.atan2(-Math.cos(au.group.rotation.y), -Math.sin(au.group.rotation.y)), off = Math.atan2(Math.sin(back - a), Math.cos(back - a));
                if (rear && Math.abs(off) > 0.5) way = Math.sign(off); else if (!rear) way = 1;
                a += way * speed / R;
                const x = g.x + Math.cos(a) * R, z = g.z + Math.sin(a) * R;
                const y = Math.min(ceilingLevel - 8, Math.max(g.y + ORBIT.above + dodgeY, heightAt(x, z) + 40));
                plane.position.set(x, y, z); state.speed = speed;
                plane.lookAt(x - way * Math.sin(a) * 50, y, z + way * Math.cos(a) * 50); // nose along its path (the way it is flying)
                plane.updateMatrixWorld(true);
                const path = plane.quaternion.clone();
                const open = ph.parts.filter(u => !u.noLock).sort((p, q) => p.group.position.distanceToSquared(plane.position) - q.group.position.distanceToSquared(plane.position))[0];
                const faceBoss = () => { plane.lookAt(open ? open.group.position : g); plane.updateMatrixWorld(true); };
                const facePath = () => { plane.quaternion.copy(path); plane.updateMatrixWorld(true); };
                const sights = (frames / 60) % (AIM.on + AIM.off) < AIM.on;
                if (sights && --cd <= 0 && state.gunAmmo > 0) { // a gun round with aim error
                    cd = 4;
                    faceBoss();
                    plane.rotateY((Math.random() - 0.5) * 2 * AIM.jitter); plane.rotateX((Math.random() - 0.5) * 2 * AIM.jitter); plane.updateMatrixWorld(true);
                    W.fireBullet(); shots++;
                    facePath();
                    if (--state.gunAmmo <= 0) state.gunReloadTimer = GUN_RELOAD_TIME;
                }
                if (sights && --mcd <= 0 && state.missileAmmo > 0) { faceBoss(); W.tryFireMissile(); facePath(); mcd = MISSILE_EVERY; }
                // Habits: flares against a homing missile closing in; roll off a latched minion after a moment
                if (state.flareAmmo > 0 && state.flareTimer <= 0 && B.bossShots().some(s => s.homing && !s.decoyed && s.target?.local && s.mesh.position.distanceTo(plane.position) < FLARE_AT)) W.tryDeployFlares();
                latched = M.minionList().some(m => m.phase === 'latched' && m.target?.local) ? latched + 1 : 0;
                if (latched > SHAKE_AFTER) { M.shakeOff('local'); latched = 0; }
                const hp = state.planeHP;
                simulate(1);
                while (stages.length < ph.stage) stages.push(Math.round(frames / 60));
                if (state.isGameOver) { crashes++; state.isGameOver = false; state.planeHP = state.maxHP; continue; } // flew into it: not HP lost
                if (state.planeHP < hp) { const d = hp - state.planeHP, k = au.boss.attack ?? 'shots/minions'; lost += d; by[k] = (by[k] ?? 0) + d; }
                state.planeHP = state.maxHP; // never goes down: we only count
                if (state.isGameOver) { state.isGameOver = false; }
            }
            const killed = !airUnits.includes(au);
            if (!killed) { const { beginHits } = await import('./src/combat/hits.js'); for (let k = 0; k < 2 && airUnits.includes(au); k++) { au.boss.phases._debugFinish(); const h = beginHits('missile'); h.damage(au, 4 * au.hp + 4); h.finish(); simulate(1); } }
            for (let f = 0; f < 60; f++) simulate(1);
            const level = window.__progress.level, maxHP = window.__progress.maxHP;
            return { kind, level, ttk: killed ? +(frames / 60).toFixed(1) : null, hpLostPct: Math.round(lost / maxHP * 100), maxHp: au.maxHp, shots, crashes, stages,
                by: Object.fromEntries(Object.entries(by).map(([k, v]) => [k, Math.round(v / maxHP * 100)])) };
        }, { kind, CAP, ORBIT, AIM, MISSILE_EVERY, FLARE_AT, SHAKE_AFTER }));
        console.log(JSON.stringify(rows.at(-1)));
    }
}
const avg = a => a.reduce((x, y) => x + y, 0) / a.length;
console.log('\nboss      level  runs  ttk avg (min–max) s   HP lost avg (min–max)  boss HP');
for (const level of LEVELS) for (const kind of kinds) {
    const r = rows.filter(x => x.kind === kind && x.level === level && x.hpLostPct != null), t = r.filter(x => x.ttk != null).map(x => x.ttk), h = r.map(x => x.hpLostPct);
    if (!r.length) { console.log(`${kind.padEnd(9)} ${String(level).padStart(5)}  no spot on this map`); continue; }
    const ttk = t.length ? `${avg(t).toFixed(0).padStart(4)} (${Math.min(...t).toFixed(0)}–${Math.max(...t).toFixed(0)})${t.length < r.length ? ` +${r.length - t.length} >${CAP}` : ''}` : `>${CAP}`;
    console.log(`${kind.padEnd(9)} ${String(level).padStart(5)}  ${String(r.length).padStart(4)}  ${ttk.padEnd(21)}  ${`${avg(h).toFixed(0)}% (${Math.min(...h)}–${Math.max(...h)})`.padEnd(21)}  ${r[0].maxHp}`);
}
if (errors.length) console.log(`\npage errors: ${[...new Set(errors)].join(' | ')}`);
await browser.close();
web.close();
