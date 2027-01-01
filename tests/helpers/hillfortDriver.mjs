/**
 * A scripted driver for the chestnut fort (src/toybox/rooms/hillfort.js), run inside the page: it drives the ballista
 * with the same keys a player uses, guided by src/toybox/hints/hillfort.js.
 *
 *   await page.evaluate(driveHillfort, { limit, only, until, gun: 0 … 1 how much of the time it shoots bolts }) → { done, points, stars, times, losses, built, kills, health, acorns, log }
 */
export async function driveHillfort({ limit = 900, only = 99, until = 99, gun = 1 } = {}) {
    const { wheelKeys } = await import('/tests/helpers/wheels.js'), { vehicle } = await import('/src/player/vehicle.js');
    const [{ _toyboxDebug: T }, { simulate }, { keys }, { rig }, hints, W] = await Promise.all(
        ['toybox/index.js', 'game/simulation.js', 'input.js', 'player/vehicles/ballista.js', 'toybox/hints/hillfort.js', 'combat/weapons.js'].map(m => import(`/src/${m}`))
    );
    const log = [], wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
    let now = 0, was = '', actCool = 0, mark = [0, 0], still = 0, back = 0, turn = 1;
    const site = () => T.run.room.site;
    for (const end = limit * 60; now < end && !T.run.done && T.run.task <= only && !((T.boss()?.fight.index ?? -1) >= until); now++) {
        const kind = T.list[T.run.task].kind;
        const h = hints.default[kind]({ stage: T.stage(), run: T.run });
        const t = rig.t;
        const q = site().siege, at = `${T.run.task}.${q.wave}${q.boss ? `.${q.boss.mode}` : ''}`;
        if (at !== was) { was = at; log.push(`${(now / 60).toFixed(0)}s ${at} h${Math.round(q.health)} a${Math.round(q.acorns)} t${q.built}`); }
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

        if (h?.arm) vehicle().aimAt(h.arm);
        actCool--;
        keys.fire = false;
        if (h?.act === 'fire' && (now % 600) >= gun * 600) { /* a hand that rests now and then */ } else if (h?.ready && h.act === 'fire') keys.fire = !h.arm || vehicle().aimed(h.arm.x, h.arm.z);
        else if (h?.ready && actCool <= 0) {
            if (h.act === 'missile') { W.tryFireMissile(); actCool = 26; }
            else if (h.act === 'flares') { W.tryDeployFlares(); actCool = 28; }
        }
        simulate(1);
        if (now % 600 === 0) await new Promise(r => setTimeout(r));
    }
    for (const k of ['throttleUp', 'throttleDown', 'yawLeft', 'yawRight', 'fire']) keys[k] = false;
    const r = T.result(), s = site().siege;
    return { done: T.run.done, points: r.points, stars: r.stars, times: T.run.times.map(sec => Math.round(sec)), losses: T.run.losses, built: s.built, levels: s.towers.map(o => o.level).join(''), bow: s.bow, health: Math.round(s.health), acorns: Math.round(s.acorns), log };
}
