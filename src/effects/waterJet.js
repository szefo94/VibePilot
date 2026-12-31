/**
 * A water cannon's jet: the rounds of the gun, drawn as the water they are. The rounds fly and hit as they always do; this
 * only strings those in the air together into one stream, so what is seen is where the water really is.
 *
 *   waterJet()         → { draw(dt), clear() }
 *     draw(dt)         every simulated step: the stream through what is in the air now, and the drops that fall off it
 *   waterSplash(p)     where it strikes something · waterSpray(p, d)   what flies off the nozzle, p and d as craft.js `leaves`
 */
import { bulletLife } from '../config.js';
import { scene } from '../core/scene.js';
import { bullets } from '../entities/registry.js';
import { flexTube } from '../toybox/hose.js';
import { PUFF, emit } from './particles.js';
import { drawnAt } from './shots.js';

const NODES = 48, FAR = 90, TORN = 42; // the jet's points · frames after which it is only drops · farther apart than this, two rounds are two jets
const WATER = [0.66, 0.87, 1], FOAM = [0.93, 0.98, 1], rnd = (a, b) => a + Math.random() * (b - a);

export function waterSplash(p) {
    emit(PUFF, p.x, p.y, p.z, { life: 0.3, s0: 3, s1: 10, color: FOAM, a: 0.5 });
    for (let i = 0; i < 4; i++) emit(PUFF, p.x, p.y, p.z, { vx: rnd(-46, 46), vy: rnd(12, 62), vz: rnd(-46, 46), g: 190, life: rnd(0.35, 0.6), s0: 1.8, s1: 3.6, color: i % 2 ? FOAM : WATER, a: 0.7 });
}
export function waterSpray(p, d) { emit(PUFF, p.x, p.y, p.z, { vx: d.x * 60 + rnd(-9, 9), vy: d.y * 60 + rnd(0, 12), vz: d.z * 60 + rnd(-9, 9), g: 50, life: 0.3, s0: 0.8, s1: 2.6, color: FOAM, a: 0.45 }); }

export function waterJet() {
    const at = Array.from({ length: NODES }, () => new THREE.Vector3()), size = new Float32Array(NODES), _v = new THREE.Vector3();
    const line = flexTube(at, i => size[i], new THREE.MeshStandardMaterial({ color: 0xa8dcff, transparent: true, opacity: 0.7, roughness: 0.06, metalness: 0.05, emissive: 0x2a6690, depthWrite: false }));
    line.mesh.renderOrder = 4; line.mesh.visible = false; scene.add(line.mesh);
    let t = 0;
    return {
        draw(dt) {
            t += dt; let n = 0;
            for (let i = bullets.length - 1; i >= 0 && n < NODES; i--) { // the newest first: from the nozzle outwards
                const b = bullets[i], age = bulletLife - b.life; if (!b.thrown || b.life <= 0) continue;
                if (age > FAR) { if (Math.random() < 0.2 * dt) emit(PUFF, b.position.x, b.position.y, b.position.z, { vy: -8, g: 60, life: 0.5, s0: 1.4, s1: 3, color: WATER, a: 0.5 }); continue; }
                drawnAt(b, age, _v); const wave = Math.min(1, age / 30) * 0.7; _v.y += Math.sin(t * 0.5 - age * 0.35) * wave; _v.x += Math.cos(t * 0.43 - age * 0.3) * wave;
                const gap = n && at[n - 1].distanceToSquared(_v) > TORN * TORN;
                if (gap && n < NODES - 2) { at[n].copy(at[n - 1]); size[n - 1] = size[n++] = 0; at[n].copy(_v); size[n++] = 0; }
                if (n >= NODES) break;
                at[n].copy(_v); size[n++] = (0.75 + 2.1 * (age / FAR) ** 0.8) * Math.min(1, (FAR - age) / 26);
                if (Math.random() < 0.12 * dt) emit(PUFF, _v.x, _v.y, _v.z, { vx: b.velocity.x * 24 + rnd(-8, 8), vy: rnd(-4, 10), vz: b.velocity.z * 24 + rnd(-8, 8), g: 90, life: 0.55, s0: 1, s1: 2.6, color: FOAM, a: 0.6 });
            }
            line.mesh.visible = n > 1; if (n < 2) return;
            size[n - 1] = 0; for (let i = n; i < NODES; i++) { at[i].copy(at[n - 1]); size[i] = 0; }
            line.draw();
        },
        clear() { line.mesh.visible = false; },
    };
}
