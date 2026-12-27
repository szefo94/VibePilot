/* global window -- it runs in the page */
/** What the scripted driver (toyboxDriver.mjs, `more`) does in the desert: src/toybox/rooms/desert.js. Loaded by the page itself. */
export default function desertPlans({ T, state, keys, tank, t, go, point, mortar, fight, nearest, clear, wouldHit, wrap, now }) {
    const desert = () => T.run.room.desert, far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), spot = u => u.group.position;
    /** The nearest enemy who is awake and in reach, dealt with. */
    const enemy = (r = 330) => { const u = nearest(desert().living().filter(o => !o.asleep)); if (!u || far(spot(u), t) > r) return false; fight(u, { range: 160, lob: u.kind === 'plate' }); return true; };
    const friend = r => desert().allies.find(a => a.down && far(spot(a), t) < r);
    /** The drives between the fights: window.drives, in seconds, from the last enemy gone to the next one there (or the well, the dump, the den). */
    const drives = window.drives = []; let since = null;
    const watch = busy => { const { t: clock } = desert().storm; if (!busy) since ??= clock; else if (since !== null) { drives.push(Math.round((clock - since) * 10) / 10); since = null; } };
    return {
        march() { watch(desert().living().length > 0); if (enemy()) return; const g = T.goal(); if (g) go(g.x, g.z, 40); },
        well() { watch(T.stage().here()); const g = T.goal(); if (!T.stage().here()) { go(g.x, g.z, 30); return; } if (enemy(420)) return; const a = friend(400); if (a) { go(spot(a).x, spot(a).z, 52); return; } if (g && T.units().length) go(g.x, g.z, 60); else go(g.x - 92, g.z - 100, 40); },
        raid() {
            watch(T.stage().here() && (T.units().length > 0));
            if (!T.stage().here()) { const g = T.goal(); go(g.x, g.z, 30); return; }
            if (!T.units().some(o => o.kind === 'dump')) { if (!enemy(900)) { const g = T.goal(); if (g) go(g.x, g.z, 30); } return; } const u = nearest(T.units()), foe = nearest(desert().living().filter(o => !o.asleep)); if (!u) return; const g = spot(u), d = far(g, t);
            if (foe && far(spot(foe), t) < 210) { fight(foe, { range: 150 }); return; }
            if (d > 215 || !clear(t.x, t.z, g.x, g.z, 3)) go(g.x, g.z, 60); else go(t.x, t.z); if (d < 260 && point(g.x, g.z)) keys.fire = wouldHit(tank.turret, u, 18) > 0;
        },
        boss() {
            const b = T.boss(); if (!b) return; watch(true); const g = b.group.position, d = far(g, t), i = b.fight.index;
            if (i === 0) { // shoot, and be somewhere else when they come down
                const e = nearest(b.ears.filter(o => o.alive).map(o => o.unit)), a = Math.atan2(t.x - g.x, t.z - g.z) + 0.55; go(g.x + Math.sin(a) * 215, g.z + Math.cos(a) * 215, 8); if (e && d < 320 && point(spot(e).x, spot(e).z)) keys.fire = now() % 200 < 110 && clear(t.x, t.z, g.x, g.z, 2); return;
            }
            if (i === 1) { // from rock to rock
                const [kx, kz] = [b.press.at.x, b.press.at.z], north = Math.hypot(kx - t.x, kz - t.z), rocks = T.map.arena.solids.filter(s => s.id.startsWith('shelter')).map(s => ({ x: s.cx, z: s.cz - 62 })).filter(o => o.z > t.z - 40), here = rocks.sort((p, q) => far(p, t) - far(q, t))[0];
                if (!b.blowing() || north < 120 || !here) go(kx, kz, 5); else go(here.x, here.z, 12); return;
            }
            const back = b.yaw() + Math.PI, a = Math.atan2(t.x - g.x, t.z - g.z), off = wrap(back - a), q = a + Math.max(-0.7, Math.min(0.7, off)); go(g.x + Math.sin(q) * 190, g.z + Math.cos(q) * 190, 10);
            const p = b.unit.group.position; if (Math.abs(off) < 1.2) { if (state.missileAmmo > 0 && d > 90) mortar(p.x, p.z); else if (point(p.x, p.z)) keys.fire = true; }
        },
    };
}
