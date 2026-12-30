/**
 * Pure rules of the plush clinic (toybox/rooms/clinic.js): no three.js, no DOM, tested directly in Node (tests/clinic.mjs).
 *
 *   TOWER_KINDS   three non-violent medical aid stations: tea (soothes area), mint (slows germs), bell (long-range calm pulse)
 *   GERM_KINDS    three cold bugs marching down the nursery lanes: sneezer, sniffle (fast), fever (tough)
 *   createWard    tower-defense state and step: build/upgrade stations, pulse-boost them, direct ambulance care & siren pushback
 *   createProtocol   three-phase non-combat sequence state machine for Baron Fever (41.0°C → 36.6°C)
 */

export const TOWER_KINDS = Object.freeze({
    tea: Object.freeze({ cost: 25, upCost: 35, range: 185, rate: 30, power: 19, slow: 0, splash: 36, maxCharge: 100, drain: 4.5 }),
    mint: Object.freeze({ cost: 25, upCost: 35, range: 195, rate: 38, power: 9, slow: 150, splash: 58, maxCharge: 100, drain: 4 }),
    bell: Object.freeze({ cost: 35, upCost: 45, range: 275, rate: 52, power: 36, slow: 45, splash: 46, maxCharge: 100, drain: 6 }),
});

export const GERM_KINDS = Object.freeze({
    sneezer: Object.freeze({ hp: 46, speed: 0.88, hurt: 15, reward: 12, r: 16 }),
    sniffle: Object.freeze({ hp: 28, speed: 1.42, hurt: 12, reward: 10, r: 13 }),
    fever: Object.freeze({ hp: 112, speed: 0.58, hurt: 26, reward: 22, r: 24 }),
});

/** Default waves for Stage 2: [delayFrames, laneIndex, germKind]. */
export const DEFAULT_WAVES = Object.freeze([
    // Wave 1: gentle introduction across west & center
    [40, 0, 'sneezer'], [110, 1, 'sneezer'], [185, 2, 'sneezer'], [265, 0, 'sneezer'], [335, 1, 'sniffle'], [415, 2, 'sneezer'],
    // Wave 2: faster sniffles + coordinated lanes
    [660, 0, 'sniffle'], [710, 2, 'sniffle'], [775, 1, 'sneezer'], [840, 0, 'sneezer'], [900, 2, 'sneezer'], [960, 1, 'fever'], [1040, 0, 'sniffle'], [1100, 2, 'sniffle'],
    // Wave 3: final push with big fever blobs
    [1360, 1, 'fever'], [1430, 0, 'sneezer'], [1490, 2, 'sneezer'], [1560, 0, 'fever'], [1630, 2, 'fever'], [1700, 1, 'sniffle'], [1755, 0, 'sniffle'], [1810, 2, 'sniffle'],
]);

const dist = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

/**
 * Creates a pure tower-defense ward simulation.
 * @param {{ lanes: number[][][], pads: { x: number, z: number, kind: string }[], clinic: { x: number, z: number, r?: number }, waves?: readonly (readonly [number, number, string])[], startSupplies?: number }} opts
 */
export function createWard({ lanes, pads, clinic, waves = DEFAULT_WAVES, startSupplies = 80 }) {
    let nextId = 1;
    const queue = waves.map(([at, lane, kind]) => ({ at, lane, kind })).sort((a, b) => a.at - b.at);
    const ward = {
        t: 0,
        supplies: startSupplies,
        health: 100,
        maxHealth: 100,
        calmed: 0,
        leaked: 0,
        waveIndex: 0,
        spawned: 0,
        total: queue.length,
        towers: pads.map((p, i) => ({ i, x: p.x, z: p.z, kind: p.kind, level: 0, charge: 100, cool: 0, boost: 0, yaw: 0 })),
        germs: [],
        events: [],
        get lost() { return ward.health <= 0; },
        get done() { return !ward.lost && ward.spawned >= queue.length && ward.germs.length === 0; },
        get wave() { return ward.t < 640 ? 1 : ward.t < 1340 ? 2 : 3; },
        get builtCount() { return ward.towers.filter(o => o.level > 0).length; },
    };

    function spawnGerm(laneIdx, kind) {
        const path = lanes[laneIdx % lanes.length], spec = GERM_KINDS[kind] ?? GERM_KINDS.sneezer;
        const [x, z] = path[0];
        const g = { id: nextId++, kind, lane: laneIdx % lanes.length, wp: 1, x, z, hp: spec.hp, maxHp: spec.hp, speed: spec.speed, hurt: spec.hurt, reward: spec.reward, r: spec.r, slow: 0, stun: 0, progress: 0, yaw: 0 };
        ward.germs.push(g);
        ward.events.push({ type: 'spawn', germ: g });
        return g;
    }

    function hurtGerm(g, amount, slow = 0) {
        if (g.hp <= 0) return false;
        g.hp -= amount;
        if (slow > 0) g.slow = Math.max(g.slow, slow);
        if (g.hp <= 0) {
            g.hp = 0;
            ward.calmed++;
            ward.supplies = Math.min(180, ward.supplies + g.reward);
            ward.events.push({ type: 'calm', germ: g, x: g.x, z: g.z });
            return true;
        }
        return false;
    }

    /** Build level 1 or upgrade to level 2 on pad `i`. Returns { ok, level, kind, reason? }. */
    ward.buildOrUpgrade = i => {
        const t = ward.towers[i];
        if (!t) return { ok: false, reason: 'none' };
        const spec = TOWER_KINDS[t.kind];
        if (t.level >= 2) {
            if (t.charge < 95) {
                t.charge = spec.maxCharge;
                t.boost = Math.max(t.boost, 180);
                ward.events.push({ type: 'recharge', tower: t });
                return { ok: true, level: t.level, kind: t.kind, recharged: true };
            }
            return { ok: false, reason: 'max' };
        }
        const price = t.level === 0 ? spec.cost : spec.upCost;
        if (ward.supplies < price) return { ok: false, reason: 'funds', need: price };
        ward.supplies -= price;
        t.level++;
        t.charge = spec.maxCharge;
        t.cool = 10;
        ward.events.push({ type: t.level === 1 ? 'build' : 'upgrade', tower: t });
        return { ok: true, level: t.level, kind: t.kind };
    };

    /** Ambulance PULSE: recharges & overclocks all built stations within `r`. */
    ward.rechargeNear = (x, z, r = 180) => {
        let count = 0;
        for (const t of ward.towers) {
            if (t.level > 0 && dist(x, z, t.x, t.z) <= r) {
                t.charge = TOWER_KINDS[t.kind].maxCharge;
                t.boost = 260;
                count++;
                ward.events.push({ type: 'recharge', tower: t });
            }
        }
        return count;
    };

    /** Ambulance CARE: directly soothes germs within `r`, and mends clinic if close. */
    ward.careAt = (x, z, r = 108) => {
        let hit = 0, healed = 0;
        for (const g of ward.germs) {
            if (g.hp > 0 && dist(x, z, g.x, g.z) <= r + g.r) {
                hurtGerm(g, 24, 30);
                hit++;
            }
        }
        if (dist(x, z, clinic.x, clinic.z) <= (clinic.r ?? 115) + 40 && ward.health < ward.maxHealth && ward.health > 0) {
            const add = Math.min(12, ward.maxHealth - ward.health);
            ward.health += add;
            healed = add;
            ward.events.push({ type: 'mend', amount: add });
        }
        ward.germs = ward.germs.filter(g => g.hp > 0);
        return { hit, healed };
    };

    /** Ambulance SIREN: pushes back and stuns nearby germs so stations can finish them. */
    ward.sirenAt = (x, z, r = 165) => {
        let pushed = 0;
        for (const g of ward.germs) {
            const d = dist(x, z, g.x, g.z);
            if (g.hp > 0 && d <= r + g.r) {
                g.stun = Math.max(g.stun, 95);
                g.slow = Math.max(g.slow, 120);
                // Nudge back along the lane toward previous waypoint
                const path = lanes[g.lane], prev = path[Math.max(0, g.wp - 1)];
                const dx = prev[0] - g.x, dz = prev[1] - g.z, pd = Math.hypot(dx, dz) || 1;
                const back = Math.min(pd, 32);
                g.x += (dx / pd) * back;
                g.z += (dz / pd) * back;
                g.progress = Math.max(0, g.progress - back);
                pushed++;
            }
        }
        if (pushed) ward.events.push({ type: 'sirenPush', count: pushed, x, z });
        return pushed;
    };

    ward.step = dt => {
        ward.events.length = 0;
        if (ward.lost) return ward.events;
        ward.t += dt;
        // Spawn queued germs
        while (ward.spawned < queue.length && ward.t >= queue[ward.spawned].at) {
            const q = queue[ward.spawned++];
            spawnGerm(q.lane, q.kind);
        }
        // Move germs along their lanes
        for (let i = ward.germs.length - 1; i >= 0; i--) {
            const g = ward.germs[i], path = lanes[g.lane];
            if (g.slow > 0) g.slow = Math.max(0, g.slow - dt);
            if (g.stun > 0) { g.stun = Math.max(0, g.stun - dt); continue; }
            const [tx, tz] = path[Math.min(g.wp, path.length - 1)];
            const dx = tx - g.x, dz = tz - g.z, d = Math.hypot(dx, dz);
            const pace = g.speed * (g.slow > 0 ? 0.42 : 1) * dt;
            if (d <= pace + 2) {
                g.x = tx; g.z = tz; g.progress += d;
                if (g.wp >= path.length - 1) {
                    ward.germs.splice(i, 1);
                    ward.leaked++;
                    ward.health = Math.max(0, ward.health - g.hurt);
                    ward.events.push({ type: 'leak', germ: g, health: ward.health });
                } else {
                    g.wp++;
                }
            } else {
                g.x += (dx / d) * pace;
                g.z += (dz / d) * pace;
                g.progress += pace;
                g.yaw = Math.atan2(dx, dz);
            }
        }
        // Fire built towers
        for (const t of ward.towers) {
            if (t.level <= 0) continue;
            const spec = TOWER_KINDS[t.kind];
            if (t.boost > 0) t.boost = Math.max(0, t.boost - dt);
            // Slow passive trickle recharge so stations never permanently brick
            if (t.charge < spec.maxCharge) t.charge = Math.min(spec.maxCharge, t.charge + 0.035 * dt);
            t.cool = Math.max(0, t.cool - dt * (t.boost > 0 ? 1.55 : 1));
            if (t.cool > 0 || t.charge < spec.drain) continue;
            const reach = spec.range * (t.level > 1 ? 1.18 : 1);
            let best = null, score = -Infinity;
            for (const g of ward.germs) {
                if (g.hp <= 0) continue;
                const d = dist(t.x, t.z, g.x, g.z);
                if (d > reach) continue;
                // Mint prefers un-slowed germs; others prefer furthest along lane
                const s = g.progress + (t.kind === 'mint' && g.slow <= 15 ? 240 : 0) - d * 0.08;
                if (s > score) { score = s; best = g; }
            }
            if (!best) continue;
            t.yaw = Math.atan2(best.x - t.x, best.z - t.z);
            t.cool = spec.rate * (t.level > 1 ? 0.84 : 1);
            t.charge = Math.max(0, t.charge - spec.drain);
            const power = spec.power * (t.level > 1 ? 1.55 : 1) * (t.boost > 0 ? 1.2 : 1);
            const slow = spec.slow * (t.level > 1 ? 1.25 : 1);
            const splash = spec.splash * (t.level > 1 ? 1.15 : 1);
            for (const g of ward.germs) {
                if (g.hp > 0 && dist(best.x, best.z, g.x, g.z) <= splash + g.r) hurtGerm(g, power, slow);
            }
            ward.events.push({ type: 'shot', tower: t, toX: best.x, toZ: best.z, kind: t.kind, level: t.level });
        }
        ward.germs = ward.germs.filter(g => g.hp > 0);
        return ward.events;
    };

    ward.save = () => ({ supplies: ward.supplies, towers: ward.towers.map(t => ({ level: t.level, charge: t.charge })) });
    ward.load = snap => {
        ward.t = 0; ward.health = ward.maxHealth; ward.calmed = 0; ward.leaked = 0; ward.spawned = 0;
        ward.germs.length = 0; ward.events.length = 0;
        ward.supplies = Math.max(75, snap?.supplies ?? startSupplies);
        ward.towers.forEach((t, i) => { t.level = snap?.towers?.[i]?.level ?? 0; t.charge = 100; t.cool = 0; t.boost = 0; });
    };
    return ward;
}

/** Default three-phase treatment sequences for Baron Fever (no attacking!). */
export const DEFAULT_PROTOCOL = Object.freeze([
    Object.freeze({ demo: false, steps: Object.freeze(['ice', 'ecg', 'tea']) }),
    Object.freeze({ demo: true, steps: Object.freeze(['quilt', 'ice', 'ecg', 'tea']) }),
    Object.freeze({ demo: true, steps: Object.freeze(['ecg', 'quilt', 'tea', 'ice', 'heart']) }),
]);

/** Which ambulance action belongs to each treatment pad. */
export const STATION_ACTION = Object.freeze({
    ice: 'fire',
    ecg: 'missile',
    tea: 'flares',
    quilt: 'fire',
    heart: 'fire',
});

/**
 * Pure non-combat sequence state machine for Baron Fever.
 * Tracks demo playback, step verification, mistake handling, and fever temperature (41.0°C → 36.6°C).
 */
export function createProtocol(phasesList = DEFAULT_PROTOCOL) {
    const DEMO_HOLD = 44, DEMO_GAP = 14, CLEAR_WAIT = 70;
    const totalSteps = phasesList.reduce((n, ph) => n + ph.steps.length, 0);
    const proto = {
        phase: 0,
        stepIndex: 0,
        mode: phasesList[0]?.demo ? 'demo' : 'play',
        demoStep: 0,
        demoTimer: 0,
        clearTimer: 0,
        mistakes: 0,
        completed: 0,
        lit: null,
        get currentPhase() { return phasesList[proto.phase] ?? null; },
        get steps() { return proto.currentPhase?.steps ?? []; },
        get expected() { return proto.mode === 'play' ? proto.steps[proto.stepIndex] ?? null : null; },
        get expectedAction() { const id = proto.expected; return id ? STATION_ACTION[id] : null; },
        get progress() { return clamp(proto.completed / Math.max(1, totalSteps), 0, 1); },
        /** Fever temperature in Celsius: drops smoothly from 41.0°C down to a healthy 36.6°C. */
        get temp() { return Number((41.0 - 4.4 * proto.progress).toFixed(1)); },
        get done() { return proto.mode === 'done'; },
    };

    proto.replayDemo = () => {
        if (proto.mode === 'done') return;
        proto.mode = 'demo';
        proto.demoStep = 0;
        proto.demoTimer = 0;
        proto.lit = proto.steps[0] ?? null;
    };

    proto.step = dt => {
        const events = [];
        if (proto.mode === 'demo') {
            const steps = proto.steps;
            if (!steps.length) { proto.mode = 'play'; proto.lit = null; return events; }
            if (proto.demoTimer === 0) {
                proto.lit = steps[proto.demoStep];
                events.push({ type: 'cue', station: proto.lit, index: proto.demoStep });
            }
            proto.demoTimer += dt;
            if (proto.demoTimer >= DEMO_HOLD) proto.lit = null;
            if (proto.demoTimer >= DEMO_HOLD + DEMO_GAP) {
                proto.demoTimer = 0;
                proto.demoStep++;
                if (proto.demoStep >= steps.length) {
                    proto.mode = 'play';
                    proto.lit = null;
                    events.push({ type: 'ready', phase: proto.phase });
                }
            }
        } else if (proto.mode === 'clear') {
            proto.clearTimer += dt;
            if (proto.clearTimer >= CLEAR_WAIT) {
                proto.clearTimer = 0;
                proto.phase++;
                proto.stepIndex = 0;
                if (proto.phase >= phasesList.length) {
                    proto.mode = 'done';
                    proto.lit = null;
                    events.push({ type: 'cured' });
                } else if (phasesList[proto.phase].demo) {
                    proto.replayDemo();
                    events.push({ type: 'nextPhase', phase: proto.phase, demo: true });
                } else {
                    proto.mode = 'play';
                    proto.lit = null;
                    events.push({ type: 'nextPhase', phase: proto.phase, demo: false });
                }
            }
        }
        return events;
    };

    /**
     * Player activates `stationId` with ambulance `action` ('fire' | 'missile' | 'flares').
     */
    proto.trigger = (stationId, action) => {
        if (proto.mode !== 'play') return { ok: false, ignored: true };
        const want = proto.expected, wantAct = STATION_ACTION[want];
        if (stationId === want && action === wantAct) {
            proto.stepIndex++;
            proto.completed++;
            const phaseDone = proto.stepIndex >= proto.steps.length;
            const allDone = phaseDone && proto.phase >= phasesList.length - 1;
            if (phaseDone) {
                proto.mode = allDone ? 'done' : 'clear';
                proto.clearTimer = 0;
                proto.lit = null;
            }
            return { ok: true, station: stationId, action, step: proto.stepIndex, of: proto.steps.length, phaseDone, allDone };
        }
        proto.mistakes++;
        const reset = proto.phase > 0 && proto.stepIndex > 0;
        if (reset) {
            proto.completed = Math.max(0, proto.completed - proto.stepIndex);
            proto.stepIndex = 0;
        }
        return { ok: false, reset, want, wantAct, got: stationId, gotAct: action };
    };

    return proto;
}
