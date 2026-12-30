// The plush clinic without a browser (src/sim/clinic.js, src/toybox/rooms/clinicMap.js): tower defence rules, Baron Fever's
// non-combat sequences, and map clearances.
//   node tests/clinic.mjs       (part of npm run test:sim)
import { DEFAULT_PROTOCOL, GERM_KINDS, STATION_ACTION, TOWER_KINDS, createProtocol, createWard } from '../src/sim/clinic.js';
import { createSolids } from '../src/sim/solids.js';
import { BED, CENTER, CLINIC, CLINIC_MAP, LANES, PADS, PATIENTS, PHARMACY, STATION_LIST } from '../src/toybox/rooms/clinicMap.js';

let failures = 0;
const check = (name, pass, detail) => { if (!pass) failures++; console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${pass || detail === undefined ? '' : ` ${JSON.stringify(detail)}`}`); };

// --- Tower Defence (createWard) ---
{
    const ward = createWard({ lanes: LANES, pads: PADS, clinic: CLINIC, startSupplies: 90 });
    const b0 = ward.buildOrUpgrade(0), b1 = ward.buildOrUpgrade(1);
    check('ward: building two aid stations spends supplies and raises level to 1', b0.ok && b1.ok && ward.towers[0].level === 1 && ward.towers[1].level === 1 && ward.supplies === 40, { b0, b1, sup: ward.supplies });
    const u0 = ward.buildOrUpgrade(0);
    check('ward: upgrading to level 2 spends upCost', u0.ok && ward.towers[0].level === 2 && ward.supplies === 5, { u0, sup: ward.supplies });
    const noFunds = ward.buildOrUpgrade(2);
    check('ward: cannot build without enough supplies', !noFunds.ok && noFunds.reason === 'funds', noFunds);

    // Step until germs spawn, then test siren pushback & stun + direct care
    for (let i = 0; i < 160; i++) ward.step(1);
    const g0 = ward.germs[0], wasProg = g0.progress;
    const pushed = ward.sirenAt(g0.x, g0.z, 120);
    check('ward: siren stuns and pushes nearby germs back', pushed >= 1 && g0.stun > 50 && g0.progress <= wasProg, { pushed, stun: g0.stun, wasProg, now: g0.progress });

    // Recharge drains & boosts towers
    ward.towers[0].charge = 30;
    const boosted = ward.rechargeNear(ward.towers[0].x, ward.towers[0].z, 100);
    check('ward: pulse recharges and boosts nearby built stations', boosted >= 1 && ward.towers[0].charge === 100 && ward.towers[0].boost > 100, { boosted, t0: ward.towers[0] });

    // Built towers + ambulance care calm a full small wave without leaking
    const mini = createWard({ lanes: LANES, pads: PADS, clinic: CLINIC, waves: [[10, 0, 'sneezer'], [30, 1, 'sniffle'], [50, 2, 'sneezer']], startSupplies: 120 });
    mini.buildOrUpgrade(0); mini.buildOrUpgrade(1); mini.buildOrUpgrade(4);
    for (let i = 0; i < 900 && !mini.done; i++) mini.step(1);
    check('ward: built stations calm germs and finish waves cleanly', mini.done && mini.calmed === 3 && mini.health === 100, { done: mini.done, calmed: mini.calmed, health: mini.health });

    // Unprotected clinic loses and reloads cleanly
    const bare = createWard({ lanes: LANES, pads: PADS, clinic: CLINIC, waves: Array.from({ length: 8 }, (_, k) => [10 + k * 20, 1, 'fever']), startSupplies: 80 });
    const snap = bare.save();
    for (let i = 0; i < 2000 && !bare.lost; i++) bare.step(1);
    check('ward: unguarded clinic loses when fever blobs arrive', bare.lost && bare.health === 0 && bare.leaked >= 4, { lost: bare.lost, health: bare.health, leaked: bare.leaked });
    bare.load(snap);
    check('ward: reload restores full clinic health and clears germs', !bare.lost && bare.health === 100 && bare.germs.length === 0 && bare.spawned === 0);
}

// --- Sequence Boss Protocol (createProtocol) ---
{
    const p = createProtocol(DEFAULT_PROTOCOL);
    check('protocol: starts at 41.0°C in guided Phase 0', p.phase === 0 && p.mode === 'play' && p.temp === 41.0 && p.expected === 'ice', { phase: p.phase, mode: p.mode, temp: p.temp, expected: p.expected });

    // Wrong station in Phase 0 warns without resetting progress
    const ok1 = p.trigger('ice', STATION_ACTION.ice);
    const bad0 = p.trigger('tea', STATION_ACTION.tea);
    check('protocol: Phase 0 accepts right step and warns gently on wrong step without resetting', ok1.ok && !bad0.ok && !bad0.reset && p.stepIndex === 1 && p.mistakes === 1, { ok1, bad0, step: p.stepIndex });

    // Finish Phase 0 -> enters clear -> Phase 1 demo
    p.trigger('ecg', STATION_ACTION.ecg);
    const fin0 = p.trigger('tea', STATION_ACTION.tea);
    check('protocol: finishing Phase 0 drops temperature and enters clear pause', fin0.ok && fin0.phaseDone && p.mode === 'clear' && p.temp < 40.5, { fin0, mode: p.mode, temp: p.temp });

    const cues = [];
    for (let i = 0; i < 400 && p.mode !== 'play'; i++) for (const ev of p.step(1)) if (ev.type === 'cue') cues.push(ev.station);
    check('protocol: Phase 1 plays all 4 demo cues then enters play mode', p.phase === 1 && p.mode === 'play' && cues.join() === DEFAULT_PROTOCOL[1].steps.join(), { phase: p.phase, mode: p.mode, cues });

    // Wrong action in Phase 1 resets the phase sequence
    p.trigger('quilt', STATION_ACTION.quilt);
    const bad1 = p.trigger('ice', 'missile'); // wrong tool on right pad!
    check('protocol: wrong tool in Phase 1 resets sequence to step 0', !bad1.ok && bad1.reset && p.stepIndex === 0, { bad1, step: p.stepIndex });

    // Complete Phase 1 and Phase 2 cleanly
    for (const id of DEFAULT_PROTOCOL[1].steps) check(`protocol: phase 1 step ${id}`, p.trigger(id, STATION_ACTION[id]).ok);
    for (let i = 0; i < 500 && p.mode !== 'play'; i++) p.step(1);
    check('protocol: Phase 2 ready after demo', p.phase === 2 && p.mode === 'play', { phase: p.phase, mode: p.mode });
    let last = null;
    for (const id of DEFAULT_PROTOCOL[2].steps) last = p.trigger(id, STATION_ACTION[id]);
    check('protocol: completing Phase 2 cures Baron Fever to 36.6°C', last.ok && last.allDone && p.done && p.temp === 36.6, { last, done: p.done, temp: p.temp });
}

// --- Map Clearances ---
{
    const S = createSolids(CLINIC_MAP.arena), F = CLINIC_MAP.arena.floor;
    const free = (x, z, r = 20) => S.hit(x, F + r + 4, z, r, 0) === 0;
    check('map: all 4 patients, 6 TD pads, 5 boss stations, clinic mat, pharmacy and center stand free',
        PATIENTS.every(o => free(o.x, o.z, 22))
        && PADS.every(o => free(o.x, o.z, 26))
        && STATION_LIST.every(o => free(o.x, o.z, 26))
        && free(CLINIC.x, CLINIC.z, 28)
        && free(PHARMACY.x, PHARMACY.z, 28)
        && free(CENTER.x, CENTER.z, 34)
        && free(BED.x, BED.z, 34)
    );
    const blockedLane = [];
    for (const [li, lane] of LANES.entries()) for (let i = 1; i < lane.length; i++) {
        const [a, b] = [lane[i - 1], lane[i]];
        if (S.segment(a[0], F + 24, a[1], b[0], F + 24, b[1], 16, 0) !== 0) blockedLane.push([li, i]);
    }
    check('map: all three germ lanes are unobstructed', !blockedLane.length, blockedLane);
    check('constants: every tower kind and germ kind is valid', Object.keys(TOWER_KINDS).length === 3 && Object.keys(GERM_KINDS).length === 3);
}

console.log(failures ? `\n${failures} failed` : '\nall passed');
process.exit(failures ? 1 : 0);
