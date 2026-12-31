/**
 * How the moth-eaten get into the valley: moths eat a hole in the evening air, and they step out of it. Small holes for the waves, a large one
 * for a captain, the largest for the lord himself; nobody stands there before.
 *
 *   createPortals()        → { doors: three of them, rift, move(i), step(s), dusk }
 *     move(i)                to camp i: the doors at the ends of its three roads, the rift where its captain will step out
 *     door.open(on = true)   it is eaten open, or sewn up · door.k: 0 shut … 1 open · door.at: its middle
 *   entrance(raid, boss)   the boss of a stage begins behind the rift: the sky darkens, the hole opens, he steps out, and only then does
 *                          he think, shoot or get hurt → { step(s), out: is he here?, end() }
 */
import { playBossRoar, playNova, playThunder } from '../../audio.js';
import { groundLevel } from '../../config.js';
import { scene } from '../../core/scene.js';
import { GLOW, PUFF, RING, emit } from '../../effects/particles.js';
import { tube } from '../../world/roomKit.js';
import { bake, kitMaterial, part } from '../../core/meshkit.js';
import { dimSky } from '../../world/sky.js';
import { CAMPS, RIFTS, footing } from './raidMap.js';
import { TAU, burst, clamp01, ease, near, rnd } from './spaceKit.js';

const F = groundLevel, EMBER = [1, 0.5, 0.2], VIOLET = [0.62, 0.3, 0.95], DUST = [0.5, 0.42, 0.55];
let hole = null, frayed = null;
/** The hole itself: ragged where it has been eaten, dark inside, and something glows a long way in. */
const inside = () => new THREE.ShaderMaterial({
    uniforms: { uK: { value: 0 }, uT: { value: 0 }, uBig: { value: 0 } }, transparent: true, side: THREE.DoubleSide, depthWrite: false,
    vertexShader: /* glsl */'varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */`
        uniform float uK, uT, uBig; varying vec2 vP;
        float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y); }
        void main() {
            float r = length(vP), a = atan(vP.y, vP.x);
            vec2 round = vec2(cos(a), sin(a));
            float edge = uK * (0.8 + 0.13 * noise(round * 3.0 + 5.0) + 0.09 * noise(round * 9.0 + uT * 0.2) + 0.05 * noise(round * 23.0));
            float in0 = edge - r;
            if (in0 < -0.09) discard;
            float turn = a + 2.6 * log(r + 0.08) - uT * 0.9;
            float arms = noise(vec2(cos(turn * 2.0), sin(turn * 2.0)) * 1.7 + r * 4.0 - uT * 0.35);
            vec3 deep = mix(vec3(0.02, 0.0, 0.05), vec3(0.34, 0.08, 0.5), smoothstep(0.35, 0.85, arms) * smoothstep(0.0, 0.75, r));
            deep += vec3(1.0, 0.42, 0.12) * pow(smoothstep(0.55, 0.95, arms), 2.0) * 0.9 * r;
            deep += vec3(1.0, 0.5, 0.2) * 0.55 * exp(-r * r * 26.0) * (0.7 + 0.3 * sin(uT * 5.0));
            float rim = exp(-abs(in0) * 26.0);
            vec3 col = deep + mix(vec3(1.0, 0.5, 0.18), vec3(0.75, 0.35, 1.0), 0.5 + 0.5 * sin(a * 3.0 + uT)) * rim * 1.5;
            gl_FragColor = vec4(col, in0 > 0.0 ? 1.0 : (1.0 + in0 / 0.09) * 0.8);
        }`,
});
/** Loose threads round the hole: what is left of the evening there. */
function threads() {
    const out = [], look = [0x5a4a78, 0x7a5a4a, 0x3a3560, 0xa07050];
    for (let k = 0; k < 30; k++) { const a = k / 30 * TAU + 0.1 * Math.sin(k * 5), l = 0.12 + 0.12 * Math.abs(Math.sin(k * 2.7)), c = Math.cos(a), s = Math.sin(a), b = 0.1 * Math.sin(k * 3.1); out.push(part(tube([[c * 0.97, s * 0.97, 0], [c * (0.93 - l * 0.4) - s * b * 0.4, s * (0.93 - l * 0.4) + c * b * 0.4, 0.04], [c * (0.93 - l) - s * b, s * (0.93 - l) + c * b - 0.03, 0.09]], 0.009, 6, 4), look[k % 4])); }
    return bake(out);
}

function portal() {
    hole ??= new THREE.CircleGeometry(1.08, 48); frayed ??= threads();
    const group = new THREE.Group(), disc = new THREE.Mesh(hole, inside()), rim = new THREE.Mesh(frayed, kitMaterial({ flatShading: false, metalness: 0, emissive: 0x201028 })); let want = 0, size = 60, t = rnd(0, 9);
    group.add(disc, rim); group.visible = false; disc.userData.noHit = rim.userData.noHit = true; scene.add(group);
    const me = {
        group, k: 0, at: group.position, get size() { return size; }, get wanted() { return want > 0; },
        put([x, z], a, r) { size = r; group.position.set(x, F + footing(x, z) + r * 0.9, z); group.rotation.y = a; group.scale.setScalar(r); me.k = want = 0; group.visible = false; },
        open(on = true) { if (on && !want) { playNova(size > 100 ? 1 : 0.35); emit(RING, group.position.x, group.position.y, group.position.z, { life: 1, s0: 8, s1: size * 2.2, color: VIOLET, glow: 1 }); } want = on ? 1 : 0; },
        step(s) {
            me.k = near(me.k, want, s * (size > 100 ? 0.45 : 0.9)); group.visible = me.k > 0.01; if (!group.visible) return;
            t += s; const k = ease(me.k); disc.material.uniforms.uK.value = k * (1 + 0.03 * Math.sin(t * 3)); disc.material.uniforms.uT.value = t; rim.scale.setScalar(Math.max(0.01, k)); rim.rotation.z = 0.03 * Math.sin(t * 0.8);
            const a = rnd(0, TAU), q = size * k; if (Math.random() < s * 26) { const u = Math.cos(a) * q * 0.9, x = group.position.x + Math.cos(group.rotation.y) * u, z = group.position.z - Math.sin(group.rotation.y) * u, y = group.position.y + Math.sin(a) * q * 0.9; emit(GLOW, x, y, z, { vx: rnd(-9, 9), vy: rnd(-4, 16), vz: rnd(-9, 9), life: 1.1, s0: size * 0.09, s1: 1, color: Math.random() < 0.5 ? EMBER : VIOLET, glow: 1 }); if (Math.random() < 0.3) emit(PUFF, x, y, z, { vy: -8, life: 2, s0: size * 0.05, s1: size * 0.22, color: DUST, a: 0.4 }); }
        },
    };
    return me;
}

export function createPortals() {
    const doors = [portal(), portal(), portal()], rift = portal(); let dusk = 0, lit = 0;
    const all = {
        doors, rift, dusk: 0,
        move(i) { doors.forEach((d, k) => { const [a, b] = CAMPS[i].roads[k]; d.put(a, Math.atan2(b[0] - a[0], b[1] - a[1]), 62); }); const { at, a, size } = RIFTS[i]; rift.put(at, a, size); },
        shut() { for (const d of [...doors, rift]) d.open(false); all.dusk = 0; },
        step(s) { for (const d of doors) d.step(s); rift.step(s); dusk = near(dusk, all.dusk, s * 0.55); if (Math.abs(dusk - lit) > 0.004 || (dusk === 0 && lit)) { lit = dusk; dimSky(ease(dusk)); } },
    };
    return all;
}

const DARK_S = 1.6, OPEN_S = 2.4, STEP_S = 2.2; // the sky darkens, the hole is eaten open, he steps out
export function entrance(raid, boss, i) {
    const { rift } = raid.portals, { at: [x, z], a } = RIFTS[i], { unit, parts = [] } = boss, g = unit.group, all = [unit, ...parts.map(p => p.unit)], think = unit.think, body = g.scale.x, lift = g.position.y - F - footing(g.position.x, g.position.z), from = new THREE.Vector3(); let t = 0, k = 0;
    const me = { out: false };
    for (const u of all) { const own = u.resist; u.resist = (n, w) => (me.out ? own(n, w) : 0); u.group.visible = false; u.away = true; }
    unit.think = (au, dt) => { if (me.out) think(au, dt); };
    g.rotation.y = a; raid.portals.dusk = 1; playThunder(0.7);
    return Object.assign(me, {
        step(s) {
            if (me.out) return; const was = t; t += s;
            if (t > DARK_S && !rift.wanted) rift.open();
            if (Math.floor(t * 1.4) !== Math.floor(was * 1.4) && t > DARK_S) { emit(RING, rift.at.x, rift.at.y, rift.at.z, { life: 0.9, s0: rift.size * 0.4, s1: rift.size * 2.4, color: EMBER, glow: 1, a: 0.6 }); }
            const begins = DARK_S + OPEN_S; if (t < begins) return;
            if (was < begins) { playBossRoar(); g.visible = true; burst(rift.at, 40, { color: DUST, v: 150, s0: 8, s1: 30 }); }
            k = clamp01((t - begins) / STEP_S); const q = ease(k), d = 14 + rift.size * 0.62 * q; from.set(x + Math.sin(a) * d, 0, z + Math.cos(a) * d); g.position.set(from.x, F + footing(from.x, from.z) + lift + Math.abs(Math.sin(k * 9)) * 5 * (1 - k), from.z); g.scale.setScalar(body * (0.12 + 0.88 * Math.min(1, q * 1.5)));
            if (k < 1) return;
            me.out = true; g.scale.setScalar(body); for (const u of all) { u.group.visible = true; u.away = false; } rift.open(false); raid.portals.dusk = 0.5; playThunder(0.9); emit(RING, g.position.x, g.position.y + 10, g.position.z, { life: 1.2, s0: 20, s1: 420, color: VIOLET, glow: 1 });
        },
        end() { rift.open(false); raid.portals.dusk = 0; },
    });
}
