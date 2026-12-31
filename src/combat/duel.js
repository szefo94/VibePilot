/**
 * A boss in hardmode: he announces every blow, and answers to timing, a change of weapon and a cool head. The rules are in sim/duel.js.
 *
 *   createDuel(host)   → { step(dt), blow(amount, weapon, o), tempo, busy, state, status(), stop() }
 *       step     once per simulation step, whether he may strike now or not
 *       blow     goes on every unit of his as `unit.blow` (combat/hits.js): counts the hit and gives back what it does
 *       tempo    how fast he goes on with everything else; busy: a combo is on, or he is open
 *       status   { state, poise, cracks, call, tone, task, count, tough } for ui/bossHud.js; task: what he is doing with the place
 *       feat     what he is doing with the place now (feats.js), or null
 *       tally    { hit, dodged }: his blows so far that struck home, and those that went by (playlog/record.js)
 *   host: { at(out)  where his blows come from      phase()  the phase of the fight, 0 …      script  a text of combos for each phase (sim/duel.js); the last goes on
 *           velocity(out)  the player's, per frame  flat()   does the player drive on the ground?     range, size   how far he strikes, how large (1: a room)
 *           tough    how many times his HP he has: every hit is divided by it, and the HUD shows it multiplied
 *           feats    the two things he does with the place, and what they need: shelter, free, box, heal (feats.js)   fights()  can he be hurt in this phase?   harm  how hard they hit (1)
 *           clear(from, to)  nothing solid between  alive()  is there somebody to strike at?  ready()  may he begin?    hurt(damage, from) }
 *
 * What the blows look like is the same for all of them, so that what was learnt from one helps with the next:
 *   lance   orange  a line at the player; it flashes white and stands still: move aside. A fan has two more beside it: aside, but not far
 *   marks   violet  three balls on the player's way, one after the other: do not fly straight on
 *   wave    blue    a ring runs out of him at the player's height: over it or under it; on the ground through its gap
 *   nova    gold    a ball swells round him: away, or behind something
 * Furniture stops all of them but the marks.
 */
import { _playKeyClick, playBeamHum, playBossRoar, playGlass, playNova } from '../audio.js';
import { scene } from '../core/scene.js';
import { GLOW, SPARK, emit, sparkle } from '../effects/particles.js';
import { addShake } from '../effects/shake.js';
import { plane } from '../player/plane.js';
import { state } from '../state.js';
import { glowing, shapeOf } from './duelShapes.js';
import { createFeat } from './feats.js';
import { DUEL, ballHits, bandHits, createPoise, factor, FEATS, featAt, lanceHits, lockFor, needs, reach, script } from '../sim/duel.js';

const TONE = { lance: 0xff7a2a, fan: 0xff7a2a, marks: 0xc06aff, wave: 0x4ab4ff, nova: 0xffc93a }, WHITE = 0xffffff;
const HURT = { lance: 30, fan: 28, marks: 26, wave: 26, nova: 36 };
/** What the HUD calls out: while a blow follows, once it is locked. */
const CALLS = {
    lance: ['Taking aim. Wait for the flash', 'NOW: MOVE ASIDE'], fan: ['Taking aim three times over. Wait for the flash', 'NOW: JUST A LITTLE ASIDE'],
    marks: ['The next blows fall where you are heading', 'CHANGE COURSE'], wave: ['A wave is coming', 'OVER IT OR UNDER IT'], nova: ['About to burst', 'GET AWAY'],
};
const GROUND_WAVE = 'THROUGH THE GAP';
const UP = new THREE.Vector3(0, 1, 0), _v = new THREE.Vector3(), _w = new THREE.Vector3(), _from = new THREE.Vector3();

const AIMED = Object.freeze([{ kind: 'lance', late: false }]); // what he strikes with while he can be lured

export function createDuel(host) {
    const poise = createPoise(), combos = host.script.map(script), size = host.size ?? 1, target = new THREE.Vector3(), speed = new THREE.Vector3();
    let mode = 'rest', clock = DUEL.first, turn = 0, seen = 0, combo = null, nth = 0, now = null, top = 0.45, since = 0, begun = 0, feat = null;
    const tough = host.tough ?? 1, feats = host.feats ?? [];
    const me = {
        get state() { return mode; }, get busy() { return mode !== 'rest'; }, get blowNow() { return now; },
        get tempo() { return DUEL.tempo[mode]; }, poise, tough, tally: { hit: 0, dodged: 0 }, get feat() { return feat; },
        /** `echo`: the armour passes a hit on to a part, which was counted before. `shooter`: somebody else's */
        blow(amount, weapon, { echo = false, shooter = null } = {}) {
            if (echo) return amount;
            if (!shooter && mode !== 'stagger') {
                const down = weapon === 'bullet' || weapon === 'napalm' ? poise.quick() : poise.heavy(now?.stage === 'lock');
                if (down) stagger();
            }
            return amount * factor(mode) * (feat?.fed && mode !== 'stagger' ? FEATS.feed.leaves : 1) / tough;
        },
        status: () => ({ tough, task: feat?.say ?? '', count: feat?.count ?? '', state: mode, poise: poise.left, cracks: poise.cracks, call: call(), tone: mode === 'stagger' || mode === 'winded' ? 'open' : now ? now.stage === 'lock' ? 'now' : now.kind : '' }),
        /** The player has gone down: he collects himself. */
        rest() { drop(); leave(); poise.whole(); to('rest', DUEL.first); },
        stop() { drop(); leave(); mode = 'rest'; },
        step(dt) {
            poise.step(dt);
            top = Math.max(0.35, Math.min(1.5, Math.max(top * (1 - 0.0004 * dt), host.velocity(_v).length())));
            const p = host.phase(); if (p !== seen) { seen = p; turn = since = begun = 0; drop(); leave(); if (mode !== 'stagger') to('rest', 130); } // (a new phase, a new script)
            if (!host.alive()) { if (now || feat) { drop(); leave(); to('rest', DUEL.first); } return; }
            if (feat && mode !== 'stagger') { const f = feat; f.step(dt); if (feat !== f) return; if (f.over) { leave(); if (f.alone) { to('winded', f.won ? FEATS.winded : DUEL.winded); return; } } if (f.alone) return; }
            if (mode === 'blow') { step(dt); return; }
            if ((clock -= dt) > 0) return;
            if (mode !== 'rest') { if (mode === 'stagger') { poise.whole(); playBossRoar(); } to('rest', restOf()); return; }
            if (!host.ready() || host.at(_from).distanceTo(plane.position) > host.range) { clock = 20; return; }
            if (!feat && begin()) return;
            const list = combos[Math.min(seen, combos.length - 1)]; combo = feat?.lances ? AIMED : list[turn++ % list.length]; since++; nth = 0; mode = 'blow'; next();
        },
    };
    const restOf = () => DUEL.rest[Math.min(seen, DUEL.rest.length - 1)], to = (m, frames) => { mode = m; clock = frames; };
    const call = () => (mode === 'stagger' ? 'STAGGERED — FIRE!' : mode === 'winded' ? 'OUT OF BREATH — FIRE!' : now ? now.stage === 'lock' && now.kind === 'wave' && now.gap !== null ? GROUND_WAVE : CALLS[now.kind][now.stage === 'lock' ? 1 : 0]
        : poise.cracks > 0.85 ? 'The guard is cracked: now a heavy hit with [missile] or [bomb]' : '');
    function drop() { now?.end(); now = null; }
    function leave() { feat?.end(); feat = null; }
    /** One of his two feats; where that cannot be done, the other. → does it take all of him? */
    function begin(which = since < FEATS.after ? null : featAt(seen, begun)) {
        if (which === null || !feats.length || !(host.fights?.() ?? true)) return false;
        since = 0; begun++;
        for (const i of [which, 1 - which]) if (feats[i] && (feat = createFeat(host.resolve?.(feats[i]) ?? feats[i], on))) break;
        if (feat?.alone) mode = 'feat'; return !!feat?.alone;
    }
    const on = { at: host.at, size, range: host.range, top: () => top, velocity: host.velocity, flat: host.flat, shelter: host.shelter ?? ((a, b) => !host.clear(a, b)), free: host.free ?? (() => true), box: host.box, heal: n => { host.heal?.(n); poise.whole(); },
        stagger: () => stagger(), shake: n => { if (poise.lose(n)) stagger(); },
        hit(damage, from) { if (!damage) { hit(null, from, 1); return; } if (damage > 20) { poise.struck(); addShake(0.3); } host.hurt(Math.ceil(damage * (host.harm ?? 1)), from.clone()); } };
    /** (for tests) */
    me.begin = which => { drop(); leave(); to('rest', 30); begin(which); return feat; };
    function stagger() {
        drop(); leave(); poise.left = 0; to('stagger', DUEL.stagger); playGlass(1); addShake(0.5); host.at(_from);
        for (let i = 0; i < 40; i++) { _v.randomDirection().multiplyScalar(90 * size); emit(SPARK, _from.x, _from.y, _from.z, { vx: _v.x, vy: _v.y, vz: _v.z, g: 60, life: 1.1, s0: 4 * size, s1: 1, color: [1, 0.9, 0.55], glow: 1 }); }
    }
    function next() { const { kind, late } = combo[nth++]; now = MAKE[kind](late); }
    /** The player where the shot will find him `frames` from now, flying straight on. Flares blind him: he aims at where they were let go. */
    const ahead = frames => { if (!(state.flareTimer > 0 && target.lengthSq())) target.copy(plane.position).addScaledVector(host.velocity(speed), frames); return target; };
    /** `kind`: the blow that has struck home; null: it went by, and `share` of a dodge is the player's. */
    function hit(kind, from, share = 1) {
        if (kind === null) { if (share) { me.tally.dodged++; if (poise.dodged(share)) stagger(); else sparkle(plane.position, [0.6, 1, 0.8], 5); } return; }
        me.tally.hit++; poise.struck(); addShake(0.4); host.hurt(HURT[kind], from.clone());
    }
    function step(dt) {
        const it = now; it.t += dt; it.run(dt);
        if (now !== it || !it.over) return; // (a dodge can stagger him)
        drop();
        if (nth < combo.length) { now = { kind: combo[nth].kind, stage: 'warn', t: 0, over: false, run() { if (now.t > DUEL.gap) next(); }, end() {} }; return; }
        to('winded', DUEL.winded);
    }
    const lock = it => { if (it.stage === 'lock') return; it.stage = 'lock'; _playKeyClick(); playGlass(0.35); for (const m of it.meshes) m.material.color.setHex(WHITE); };
    const blow = (kind, meshes, run) => ({ kind, stage: 'warn', t: 0, over: false, meshes, gap: null, run, end() { for (const m of meshes) { scene.remove(m); m.material.dispose(); if (m.userData.own) m.geometry.dispose(); } } });

    // --- The blows --------------------------------------------------------------------------------------------------------------
    function lance(late, n = 1) {
        const r = (n > 1 ? 5 : 6.5) * size, follow = late ? 88 : 46, hold = Math.round(lockFor(top / size)), at = new THREE.Vector3(), dirs = Array.from({ length: n }, () => new THREE.Vector3()), kind = n > 1 ? 'fan' : 'lance';
        const rods = dirs.map(() => glowing(shapeOf('rod'), TONE[kind], 0.5)), ball = glowing(shapeOf('ball'), TONE[kind], 0.16);
        let len = 0, struck = 0, open = true;
        const it = blow(kind, [...rods, ball], () => {
            if (it.stage !== 'lock') {
                host.at(at); _w.subVectors(ahead(hold), at); len = _w.length() + 260 * size; _w.normalize();
                const apart = Math.max(0.3, Math.min(0.9, 5 * needs(r) / Math.max(1, at.distanceTo(target)))); // (room for the player between them, near him too)
                dirs.forEach((d, i) => d.copy(_w).applyAxisAngle(UP, (i - (n - 1) / 2) * apart));
                ball.position.copy(target);
                if (it.t > follow) { lock(it); it.from = it.t; }
            }
            const k = it.stage === 'lock' ? Math.min(1, (it.t - it.from) / hold) : 0;
            const w = struck ? r * Math.max(0, 1 - (it.t - struck) / 16) : 0.5 * size + r * 0.55 * k * k;
            rods.forEach((m, i) => { m.position.copy(at); m.scale.set(w, w, len); m.quaternion.setFromUnitVectors(_v.set(0, 0, 1), dirs[i]); m.material.opacity = struck ? 0.95 : 0.35 + 0.4 * k; });
            ball.visible = !struck; ball.scale.setScalar(needs(r) * (1 + 1.6 * (1 - k)));
            if (it.stage !== 'lock') return;
            if (!struck && k >= 1) {
                struck = it.t; open = host.clear(at, plane.position); playBeamHum(0.3, 1); addShake(0.12);
                for (const m of rods) m.material.color.setHex(TONE[kind]);
                feat?.struck?.(at, dirs[0], len); if (now !== it) return;
                hit(open && dirs.some(d => lanceHits(at, d, len, r, plane.position)) ? kind : null, at, open ? 1 : 0);
            }
            if (struck && it.t - struck > 16) it.over = true;
        });
        return it;
    }
    function marks(late) {
        const r = 12 * size * Math.max(0.7, Math.min(1.5, top / size / 0.6)), warn = 82, every = 30, flat = host.flat(), balls = [];
        const it = blow('marks', [], dt => {
            const n = balls.length;
            if (n < 3 && it.t >= n * every + (n === 2 && late ? 34 : 0)) {
                const at = ahead(warn * 0.92).clone(), shell = glowing(shapeOf(flat ? 'hoop' : 'ball'), TONE.marks, flat ? 0.8 : 0.12), core = glowing(shapeOf(flat ? 'disc' : 'ball'), TONE.marks, 0.3);
                if (flat) at.y = plane.position.y; for (const m of [shell, core]) { m.position.copy(at); if (flat) m.position.y -= 6; m.scale.setScalar(needs(r)); it.meshes.push(m); }
                balls.push({ at, shell, core, t: 0, gone: false }); _playKeyClick();
            }
            if (n === 1) it.stage = 'lock';
            for (const b of balls) {
                if (b.gone) continue;
                const k = (b.t += dt) / warn; b.core.scale.setScalar(needs(r) * Math.max(0.02, Math.min(1, k))); // full: it strikes
                if (k > 0.75) b.shell.material.color.setHex(WHITE);
                if (k < 1) continue;
                b.gone = true; b.shell.visible = b.core.visible = false; playNova(0.35);
                for (let i = 0; i < 18; i++) { _v.randomDirection().multiplyScalar(r * 3); emit(GLOW, b.at.x, b.at.y, b.at.z, { vx: _v.x, vy: flat ? Math.abs(_v.y) : _v.y, vz: _v.z, life: 0.45, s0: 9 * size, s1: 2, color: [0.8, 0.45, 1], glow: 1 }); }
                hit(ballHits(b.at, r, plane.position) ? 'marks' : null, b.at, 0.34);
                if (now !== it) return;
            }
            if (balls.length === 3 && balls.every(b => b.gone)) it.over = true;
        });
        return it;
    }
    function wave(late) {
        if (host.at(_from).distanceTo(plane.position) > 380 * size) return lance(late); // (it would take too long to get there)
        const flat = host.flat(), runs = 2.2 * size, warn = late ? 92 : 58, at = new THREE.Vector3(), half = 0.34;
        const h = flat ? 26 * size : Math.max(7, Math.min(20, reach(top / size, 80) * 0.35)) * size, geometry = new THREE.CylinderGeometry(1, 1, 1, 72, 1, true, flat ? half : 0, Math.PI * 2 - (flat ? 2 * half : 0)), band = glowing(geometry, TONE.wave, 0.4); band.userData.own = true;
        let R = 34 * size, passed = false;
        const it = blow('wave', [band], dt => {
            host.at(at);
            if (it.stage !== 'lock') {
                it.y = plane.position.y; if (flat && it.gap === null) it.gap = 0;
                if (it.t > warn) {
                    if (flat) { // as far aside as the player gets until it is there
                        const d = Math.max(60, Math.hypot(plane.position.x - at.x, plane.position.z - at.z)), side = host.velocity(speed).x * (plane.position.z - at.z) - speed.z * (plane.position.x - at.x) >= 0 ? -1 : 1; // against the player's way: whoever just drives on meets the wave
                        it.gap = Math.atan2(plane.position.x - at.x, plane.position.z - at.z) + side * (half + Math.min(0.4, 0.3 * reach(top, d / runs + 20) / d));
                    }
                    it.c = at.clone().setY(it.y); lock(it); band.material.color.setHex(TONE.wave); playBossRoar();
                } else { band.position.copy(at).setY(it.y); band.scale.set(R * (1 + 0.12 * Math.sin(it.t * 0.4)), h * 2, R); band.material.opacity = 0.15 + 0.25 * it.t / warn; if (flat) band.visible = false; return; }
            }
            const before = R; R += runs * dt; band.visible = true; band.position.copy(it.c); if (flat) band.rotation.y = it.gap;
            band.scale.set(R, h * 2, R); band.material.opacity = 0.5 * Math.max(0.15, 1 - R / host.range);
            const d = Math.hypot(plane.position.x - it.c.x, plane.position.z - it.c.z);
            if (!passed && d < R) { passed = true; const open = host.clear(at, plane.position); hit(open && bandHits(it.c, before, R, h, it.gap, half - 0.03, plane.position) ? 'wave' : null, it.c, open ? 1 : 0); if (now !== it) return; }
            if (R > host.range || (passed && R > d + 160 * size)) it.over = true;
        });
        return it;
    }
    function nova(late) {
        const at = new THREE.Vector3(), warn = late ? 120 : 88, d0 = host.at(at).distanceTo(plane.position), r = Math.min(260 * size, Math.max(90 * size, d0 + 0.15 * top * warn));
        if (d0 > 230 * size) return lance(late); // (nobody stands near enough for it)
        const shell = glowing(shapeOf('ball'), TONE.nova, 0.1), core = glowing(shapeOf('ball'), TONE.nova, 0.12); let struck = 0;
        const it = blow('nova', [shell, core], () => {
            if (!struck) host.at(at);
            const k = Math.min(1, it.t / warn); if (k > 0.35 && it.stage !== 'lock') { lock(it); for (const m of it.meshes) m.material.color.setHex(TONE.nova); }
            for (const m of [shell, core]) m.position.copy(at); shell.scale.setScalar(r); core.scale.setScalar(r * Math.max(0.05, k * k));
            if (struck) { const f = 1 - (it.t - struck) / 20; shell.material.opacity = 0.5 * Math.max(0, f); core.visible = false; if (f <= 0) it.over = true; return; }
            if (k < 1) return;
            struck = it.t; shell.material.color.setHex(WHITE); playNova(1); addShake(0.4);
            const open = host.clear(at, plane.position); hit(open && ballHits(at, r - DUEL.body, plane.position) ? 'nova' : null, at);
        });
        return it;
    }
    const MAKE = { lance, fan: late => lance(late, 3), marks, wave, nova };
    return me;
}
