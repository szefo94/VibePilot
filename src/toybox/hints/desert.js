/** What the co-pilot knows about the desert (toybox/copilotHints.js): a friend to wind up, light to keep out of, a gun that hears, a rock against the wind. */
import { groundLevel } from '../../config.js';
import { plane } from '../../player/plane.js';
import { seen } from '../../player/copilot/route.js';
import { tank } from '../../player/vehicles/tank.js';
import { state } from '../../state.js';
import { DEN, WELL } from '../rooms/desertMap.js';

const F = groundLevel, wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), V = (x, z) => new THREE.Vector3(x, F + 20, z);
const nearest = (list, p) => list.reduce((a, b) => (a && far(a.group.position, p) <= far(b.group.position, p) ? a : b), null);
const go = (x, z, near = 12, more = {}) => ({ to: V(x, z), near, ...more }), stay = more => ({ to: plane.position, near: 30, ...more });
const awake = (run, r) => { const u = nearest(run.room.desert.living().filter(o => !o.asleep), tank.drive); return u && far(u.group.position, tank.drive) < r ? u : null; };
const shot = (u, d) => ({ face: u.group.position.clone().setY(u.group.position.y + (u.aimUp ?? 15)), unit: u, act: u.kind === 'plate' && d > 110 && state.missileAmmo > 0 ? 'missile' : 'fire' });
/** Nothing between the barrel and it? */
const open = p => seen(plane.position, V(p.x, p.z));
/** One's own distance to it, and the shell; round whatever stands between. */
const fight = u => { const t = tank.drive, p = u.group.position, d = far(p, t); return d > 230 || !open(p) ? { ...go(p.x, p.z, 60), ...shot(u, d) } : stay(shot(u, d)); };

export default {
    march({ run }) { const u = awake(run, 330); return u ? fight(u) : null; },
    well({ stage, run }) {
        if (!stage.here()) return null; // on the way there: from lamp to lamp
        const u = awake(run, 420), t = tank.drive; if (u) return fight(u);
        const a = run.room.desert.allies.find(o => o.down && far(o.group.position, t) < 420); if (a) return { ...go(a.group.position.x, a.group.position.z, 50), linger: true };
        return run.room.desert.living().length ? null : go(WELL.x - 92, WELL.z - 100, 40);
    },
    raid({ stage, run }) {
        if (!stage.here()) return null;
        const t = tank.drive, foe = awake(run, 240); if (foe) return fight(foe);
        const u = nearest(stage.units().filter(o => o.kind === 'dump'), t); if (!u) return null; const p = u.group.position, d = far(p, t);
        if (stage.sleeping()) { const l = stage.lights().find(q => far(q, t) < 120); if (l) { const a = Math.atan2(t.x - l.x, t.z - l.z); return go(t.x + Math.sin(a) * 90, t.z + Math.cos(a) * 90, 6, d < 250 ? shot(u, d) : {}); } }
        return d > 200 || !open(p) ? go(p.x, p.z, 60) : stay(shot(u, 0));
    },
    boss({ stage }) {
        const { boss } = stage; if (!boss) return null; const t = tank.drive, g = boss.body.group.position, d = far(g, t), a = Math.atan2(t.x - g.x, t.z - g.z);
        if (boss.fight.index === 0) { // always round him: whatever he heard is behind one by the time it comes down
            const e = nearest(boss.ears.filter(o => o.alive).map(o => o.unit), t); return { ...go(g.x + Math.sin(a + 0.55) * 215, g.z + Math.cos(a + 0.55) * 215, 6), ...(e && d < 320 ? shot(e, 0) : {}) };
        }
        if (boss.fight.index === 1) {
            const { at } = boss.press, rock = DEN.rocks.map(([x, z]) => ({ x, z: z - 62 })).filter(o => o.z > t.z - 40).sort((p, q) => far(p, t) - far(q, t))[0];
            return !boss.blowing() || far(at, t) < 120 || !rock ? go(at.x, at.z, 4) : go(rock.x, rock.z, 10);
        }
        const off = wrap(boss.yaw() + Math.PI - a), q = a + Math.max(-0.7, Math.min(0.7, off)), x = g.x + Math.sin(q) * 190, z = g.z + Math.cos(q) * 190;
        return { ...go(Math.max(DEN.x - 340, Math.min(DEN.x + 340, x)), z, 10), ...(Math.abs(off) < 1.2 ? { face: boss.unit.group.position, unit: boss.unit, act: state.missileAmmo > 0 && d > 110 ? 'missile' : 'fire' } : {}) };
    },
};
