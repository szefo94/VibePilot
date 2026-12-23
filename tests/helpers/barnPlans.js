/** What the scripted driver (toyboxDriver.mjs, `more`) does at the barn: src/toybox/rooms/barn.js. Loaded by the page itself. */
export default function barnPlans({ T, state, keys, W, tank, t, V, go, point, mortar, fight, nearest, clear, wouldHit, wrap, now }) {
    const barn = () => T.run.room.barn, far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), WALLS = [[0, -810], [248, -560], [0, -270]], ok = (x, z) => Math.abs(x) < 415 && z > -1060;
    /** Behind bale `b`, as seen from (x, z), and a shell into it. */
    function cue(b, x, z, back = 84) {
        const a = Math.atan2(x - b.x, z - b.z), px = b.x - Math.sin(a) * back, pz = b.z - Math.cos(a) * back, off = Math.abs(wrap(Math.atan2(b.x - t.x, b.z - t.z) - a)), near = far(b, t);
        if (off < 0.13 && near < 170) { go(t.x, t.z); if (point(b.x, b.z) && Math.hypot(b.vx, b.vz) < 0.4) keys.fire = true; return true; }
        // round it, not through it
        const side = Math.sign(wrap(Math.atan2(t.x - b.x, t.z - b.z) - (a + Math.PI))) || 1; if (near < 120 && off > 0.9) { const q = Math.atan2(t.x - b.x, t.z - b.z) - side * 0.8; go(b.x + Math.sin(q) * 92, b.z + Math.cos(q) * 92, 3); } else go(px, pz, 3); return false;
    }
    let side = 1, wait = 0;
    return {
        maze() {
            const w = WALLS.findIndex((_, i) => !barn().walls.open(i)), u = nearest(T.units()); if (w < 0 || t.z > WALLS[w][1]) { const g = T.goal(); go(g.x, g.z, 60); return; }
            const [gx, gz] = WALLS[w], z0 = w ? WALLS[w - 1][1] : -1080; if (t.z < z0) { const hole = barn().walls.columns.filter(c => c.wall === w - 1 && !c.there), hx = hole.reduce((s, c) => s + c.x, 0) / hole.length; go(hx, z0 + 60, 8); return; }
            if (u && far(u.group.position, t) < 260 && now() % 400 < 150) { const g = u.group.position; go(t.x, t.z); point(g.x, g.z); keys.fire = wouldHit(tank.turret, u, 60) > 0; return; }
            const b = barn().rolls.filter(o => o.z > z0 && o.z < gz).sort((p, q) => Math.abs(p.x - gx) - Math.abs(q.x - gx))[0]; if (!b) return;
            if (Math.hypot(b.vx, b.vz) > 0.3) { go(t.x, t.z); return; } if (Math.abs(b.x - gx) > 28) { const s = Math.sign(b.x - gx); if (ok(b.x + s * 70, b.z)) cue(b, gx, b.z, 72); else cue(b, b.x - s * 60, b.z - 60, 72); } else cue(b, b.x, gz, 74);
        },
        hens() {
            const [mx, mz] = [700, 250], h = T.stage().flock().sort((p, q) => far(p, { x: mx, z: mz }) - far(q, { x: mx, z: mz }))[0]; if (!h) return; const a = Math.atan2(h.x - mx, h.z - mz), off = Math.abs(wrap(Math.atan2(t.x - h.x, t.z - h.z) - a));
            if (off < 0.5 || far(h, t) > 190) go(h.x + Math.sin(a) * (off < 0.5 ? 40 : 110), h.z + Math.cos(a) * (off < 0.5 ? 40 : 110), 4); else { const q = Math.atan2(t.x - h.x, t.z - h.z) - Math.sign(wrap(Math.atan2(t.x - h.x, t.z - h.z) - a)) * 0.7; go(h.x + Math.sin(q) * 165, h.z + Math.cos(q) * 165, 4); }
        },
        billiards() { const r = T.stage().rings()[0], b = T.stage().loose().filter(o => Math.hypot(o.vx, o.vz) < 0.5).sort((p, q) => far(p, r) - far(q, r))[0]; if (r && b) cue(b, r.x, r.z); else go(t.x, t.z); },
        grain() {
            const s = T.stage(), train = barn().train; keys.fire = false;
            if (t.z < -196 && t.x > -130 && t.x < 90 && (s.going() || !s.units().some(u => u.kind === 'hatch'))) { go(...(t.z < -300 ? [0, -290] : Math.abs(t.x) > 30 && t.z < -225 ? [0, t.z] : [t.x < -30 ? t.x + 14 : 10, -150]), 4); return; } // out of the gap in the straw, not along its edge
            if (!s.going()) { const h = s.units().find(u => u.kind === 'hatch'), c = s.units().find(u => u.kind === 'cock'); if (state.missileAmmo > 0 && h) { const { x, z } = h.group.position; if (go(x, -190, 12) < 14) mortar(x, z); } else if (h) { if (c) { go(200, -200, 16); point(250, -50); keys.fire = wouldHit(tank.turret, c, 60) > 0; } } else if (t.x > -200) go(-230, -190, 20); else go(-280, 20, 20); return; }
            const e = train.engine, w = train.cart, b = train.stopped ?? barn().rolls.find(o => far(o, e) < 420 && Math.abs(wrap(Math.atan2(o.x - e.x, o.z - e.z) - e.yaw)) < 0.3 && far(o, e) > 60), bird = nearest(s.units().filter(u => u.sits)) ?? nearest(s.units().filter(u => far(u.group.position, w) < 260));
            if (train.waits) { const q = e.yaw + 0.5, s = Math.sign(wrap(Math.atan2(t.x - e.x, t.z - e.z) - e.yaw)) || 1; go(e.x + Math.sin(q) * 260 + Math.cos(e.yaw) * s * 60, e.z + Math.cos(q) * 260 - Math.sin(e.yaw) * s * 60, 4); if (bird) { const g = bird.group.position; point(g.x, g.z); keys.fire = wouldHit(tank.turret, bird, 12) > 0; } return; }
            if (bird && far(bird.group.position, t) < 420) { const g = bird.group.position, there = point(g.x, g.z), hits = wouldHit(tank.turret, bird, 12) > 0; keys.fire = hits; wait = (hits || !there) && far(g, t) > 100 ? wait + 1 : 0; if (wait && wait < 150) { go(t.x, t.z); return; } if (wait > 260) wait = 0; } // no shot from here, or none that hits: on to the next job
            if (b) { const q = Math.atan2(b.x - e.x, b.z - e.z) + side * 0.9; cue(b, b.x + Math.sin(q) * 90, b.z + Math.cos(q) * 90, 78); if (now() % 600 === 0) side = -side; return; }
            const a = e.yaw + 0.9; go(e.x + Math.sin(a) * 120, e.z + Math.cos(a) * 120, 30);
        },
        boss() {
            const b = T.boss(); if (!b) return; const g = b.body.group.position, yaw = b.yaw(), d = far(g, t), a = Math.atan2(t.x - g.x, t.z - g.z), box = (x, z) => [Math.max(-840, Math.min(840, x)), Math.max(430, Math.min(1060, z))], mode = b.mode(), off = wrap(a - yaw);
            if (b.fight.index === 0) { // before him, a little to the side: stand and shoot; from his header, away
                const l = nearest(b.lamps.filter(o => o.alive).map(o => o.unit)); if (!l) return; const p = l.group.position, s = Math.sign(off) || 1; if (Math.abs(off) < 1.25 && d > 235 && d < 460) go(t.x, t.z); else if (Math.abs(off) < 1.25 && d <= 235) go(...box(g.x + Math.sin(yaw + s * 1.5) * 330, g.z + Math.cos(yaw + s * 1.5) * 330), 2); else go(...box(g.x + Math.sin(yaw + s * 0.7) * 330, g.z + Math.cos(yaw + s * 0.7) * 330), 14);
                keys.fire = point(p.x, p.z) && !!tank.locked; return;
            }
            if (b.fight.index === 1) { // a bale between the two of them, and the shell when he comes for it
                const line = o => Math.abs(wrap(Math.atan2(o.x - t.x, o.z - t.z) - Math.atan2(g.x - t.x, g.z - t.z))), loose = barn().rolls.filter(o => o.z > 420 && Math.abs(o.x) < 800 && far(o, g) > 190), r = loose.sort((p, q) => far(p, t) + line(p) * 90 - far(q, t) - line(q) * 90)[0], ready = r && far(r, t) < 170 && line(r) < 0.16;
                if (ready && mode !== 'choke') { go(t.x, t.z); keys.fire = point(r.x, r.z) && Math.abs(off) < 0.6 && far(r, g) < 520; if (keys.fire || d > 260) return; }
                if ((mode === 'charge' || mode === 'aim' || d < 230) && Math.abs(off) < 0.7 && d < 420) { const s = Math.sign(off) || 1; go(...box(t.x + Math.cos(yaw) * s * 110, t.z - Math.sin(yaw) * s * 110), 2); if (d < 230 && mode === 'charge') W.tryDeployFlares(); return; }
                if (r) { const q = Math.atan2(r.x - g.x, r.z - g.z); go(...box(r.x + Math.sin(q) * 95, r.z + Math.cos(q) * 95), 6); } else go(...box(g.x + Math.sin(a + 0.4) * 330, g.z + Math.cos(a + 0.4) * 330), 20); return;
            }
            const p = b.unit.group.getWorldPosition(new V()), q = a + Math.max(-0.6, Math.min(0.6, wrap(yaw + Math.PI - a))); go(...box(g.x + Math.sin(q) * 305, g.z + Math.cos(q) * 305), 12); point(p.x, p.z); keys.fire = Math.cos(off) < -0.2 && clear(t.x, t.z, p.x, p.z, 2); if (state.missileAmmo && Math.cos(off) < 0) mortar(p.x, p.z); if (!keys.fire && !fight) return;
        },
    };
}
