/**
 * A scripted driver for the plush clinic (src/toybox/rooms/clinic.js), run inside the page: it drives Pola the ambulance
 * with the same keys a player uses, guided by src/toybox/hints/clinic.js.
 *
 *   await page.evaluate(driveClinic, { limit, only, until }) → { done, points, stars, times, rescued, built, calmed, temp, mistakes, log }
 */
export async function driveClinic({ limit = 400, only = 99, until = 99 } = {}) {
    const { wheelKeys } = await import('/tests/helpers/wheels.js'), { vehicle } = await import('/src/player/vehicle.js');
    const [{ _toyboxDebug: T }, { simulate }, { keys }, { rig }, hints, W] = await Promise.all(
        ['toybox/index.js', 'game/simulation.js', 'input.js', 'player/vehicles/ambulance.js', 'toybox/hints/clinic.js', 'combat/weapons.js'].map(m => import(`/src/${m}`))
    );
    const log = [], wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
    let now = 0, was = '', actCool = 0, mark = [0, 0], still = 0, back = 0, turn = 1;
    const site = () => T.run.room.site;
    for (const end = limit * 60; now < end && !T.run.done && T.run.task <= only && !((T.boss()?.fight.index ?? -1) >= until); now++) {
        const kind = T.list[T.run.task].kind;
        const h = hints.default[kind]({ stage: T.stage(), run: T.run });
        const t = rig.t;
        const at = `${T.run.task}.${T.boss()?.now.phase ?? 0}.${T.boss()?.now.mode ?? ''}`;
        if (at !== was) { was = at; log.push(`${(now / 60).toFixed(1)}s ${at}`); }
        const dx = (h?.to?.x ?? t.x) - t.x, dz = (h?.to?.z ?? t.z) - t.z, d = Math.hypot(dx, dz);
        const off = wrap(Math.atan2(dx, dz) - t.heading), on = h?.to && d > (h.near ?? 16);
        const rear = on && d < 85 && Math.abs(off) > 2.0, o = rear ? wrap(off + Math.PI) : off;
        if (now % 70 === 0) {
            still = on && Math.hypot(t.x - mark[0], t.z - mark[1]) < 6 ? still + 1 : 0;
            mark = [t.x, t.z];
            if (still > 1) { back = 40; turn = -turn; still = 0; log.push(`${(now / 60).toFixed(1)}s stuck ${Math.round(t.x)} ${Math.round(t.z)}`); }
        }
        back--;
        const run = on && (Math.abs(o) < 1.1 || d > 55 || now % 2 === 0);
        keys.throttleUp = back <= 0 && run && !rear;
        keys.throttleDown = back > 0 || (back <= 0 && run && rear);
        keys.yawLeft = back > 0 ? turn > 0 : on && o > 0.06;
        keys.yawRight = back > 0 ? turn < 0 : on && o < -0.06;

        wheelKeys(keys, t, vehicle().gear, { on, off, d, heads: h?.heads, near: h?.near ?? 16, rear: d < 85, back, turn });

        actCool--;
        keys.fire = false;
        if (h?.ready && actCool <= 0) {
            if (h.act === 'fire') { keys.fire = true; actCool = 18; }
            else if (h.act === 'missile') { W.tryFireMissile(); actCool = 26; }
            else if (h.act === 'flares') { W.tryDeployFlares(); actCool = 28; }
        }
        simulate(1);
        if (now % 600 === 0) await new Promise(r => setTimeout(r));
    }
    for (const k of ['throttleUp', 'throttleDown', 'yawLeft', 'yawRight', 'fire']) keys[k] = false;
    const r = T.result(), s = site();
    return {
        done: T.run.done, points: r.points, stars: r.stars, times: T.run.times.map(sec => Math.round(sec)),
        losses: T.run.losses, rescued: s.rescued, built: s.ward.builtCount, calmed: s.ward.calmed,
        health: s.ward.health, temp: T.boss()?.now.temp ?? null, mistakes: T.boss()?.now.mistakes ?? 0,
        stepsDone: T.boss()?.now.stepsDone ?? 0, log,
    };
}
