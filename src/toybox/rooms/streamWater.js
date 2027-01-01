/**
 * The stream's surface.
 *
 *   streamWater()       → the mesh. It is drawn along the stream: streaks run down it as fast as the current runs, white where the bed drops, foam round
 *                       the stones and at the banks; clear over the gravel, peaty where it is deep; the woods and the sky stand in it (lakeWater.js
 *                       reflectShore; on the level "low" a plain line of trees)
 *                       WATERS.refresh(tide) (streamShade.js) sets where the water stands
 * Nothing three.js is built when this module loads.
 */
import { groundLevel as F } from '../../config.js';
import { quality } from '../../core/quality.js';
import { shore } from './lakeWater.js';
import { groundAt } from './streamLand.js';
import { ROCKS, SAMPLES, STREAM_MAP, find, levelAt, speedAt } from './streamMap.js';
import { EYE, SHORE, SKY, WATERS, rippled, sunGlsl, uTime } from './streamShade.js';

const ramp = (a, b, x) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
const f = (x, n = 4) => x.toFixed(n);

/** Foam round a stone and in the wake behind it. */
function foamAt(x, z, q) {
    let foam = 0;
    for (const o of ROCKS) { const dx = x - o.x, dz = z - o.z, l = dx * q.tx + dz * q.tz, c = Math.abs(dx * q.tz - dz * q.tx); if (Math.abs(l) > 130 || c > 60) continue; foam = Math.max(foam, 1.1 - Math.max(0, Math.hypot(dx, dz) - o.r) / 13, l > 0 ? (1 - l / 120) * (1 - Math.abs(c - o.r * 0.9 - l * 0.12) / 13) : 0); }
    return Math.max(0, foam);
}
export function streamWater() {
    const { detail } = quality(), cell = detail ? 13 : 19, { min, max } = STREAM_MAP.arena.room, P = [], A = [], B = [], I = [], ids = new Map(), where = [], q = {};
    for (let j = 0; min[2] + j * cell < max[2]; j++) for (let i = 0; min[0] + i * cell < max[0]; i++) {
        const x = min[0] + i * cell, z = min[2] + j * cell; find(x, z, q); if (q.e > 26) continue;
        ids.set(j * 1000 + i, where.length); where.push({ s: q.s, e: q.e, bed: groundAt(x, z) }); P.push(x, 0, z); A.push(q.s, q.c, 0, 0); B.push(foamAt(x, z, q), 0, -q.e, Math.atan2(q.tx, q.tz)); // along, across, speed, slope · foam, rush, depth, heading
    }
    for (const [key, a] of ids) { const b = ids.get(key + 1), c = ids.get(key + 1000), d = ids.get(key + 1001); if (b !== undefined && c !== undefined && d !== undefined) I.push(a, c, b, b, c, d); }
    const g = new THREE.BufferGeometry(); for (const [name, a, k] of [['position', P, 3], ['aRun', A, 4], ['aEdge', B, 4]]) g.setAttribute(name, new THREE.Float32BufferAttribute(a, k)); g.setIndex(I);
    const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: true, defines: detail ? { RICH: '' } : {}, uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uTime, uMap: rippled(), uShore: shore },
        vertexShader: `attribute vec4 aRun, aEdge; uniform float uTime; varying vec4 vRun; varying vec3 vEdge, vAt; varying vec2 vWay;
            #include <fog_pars_vertex>
            void main() { vRun = aRun; vEdge = aEdge.xyz; vWay = vec2(sin(aEdge.w), cos(aEdge.w)); vec3 p = position; p.y += 0.9 * sin(p.x * 0.045 + uTime * 1.7) + 0.7 * sin(p.z * 0.052 - uTime * 1.4) + 2.2 * aEdge.y * sin(aRun.x * 0.16 - uTime * 9.0 + aRun.y * 0.05);
                vAt = p; vec4 mvPosition = viewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mvPosition;
                #include <fog_vertex>
            }`,
        fragmentShader: `uniform float uTime; uniform sampler2D uMap; uniform samplerCube uShore; varying vec4 vRun; varying vec3 vEdge, vAt; varying vec2 vWay;
            #include <fog_pars_fragment>
            const vec3 SUN = ${sunGlsl()};
            // Two layers of the same pattern, each carried along for two seconds and faded out before it is stretched too far
            vec3 carried(vec2 k, float go) { float a = fract(uTime * 0.5); vec2 q = vRun.yx * k;
                #ifdef RICH
                    float b = fract(uTime * 0.5 + 0.5); return mix(texture2D(uMap, q - vec2(0.0, go * a * 2.0 * k.y)).rgb, texture2D(uMap, q + vec2(0.37, 0.61) - vec2(0.0, go * b * 2.0 * k.y)).rgb, abs(2.0 * a - 1.0));
                #else
                    return texture2D(uMap, q - vec2(0.0, uTime * 0.5 * k.y * 60.0)).rgb; // (all of it at one pace)
                #endif
            }
            vec3 above(vec3 dir) { // the sky, and the woods in front of it
                vec3 c = ${SKY} + vec3(1.0, 0.8, 0.5) * 0.25 * pow(max(dot(dir, SUN), 0.0), 9.0);
                #ifdef RICH
                    float b = dot(vAt.xz, dir.xz), q = max(dot(dir.xz, dir.xz), 1e-4), t = (-b + sqrt(max(b * b - q * (dot(vAt.xz, vAt.xz) - ${f(SHORE * SHORE, 1)}), 0.0))) / q;
                    vec4 s = textureCube(uShore, vec3(vAt.x, vAt.y - ${f(F + EYE, 1)}, vAt.z) + dir * min(t, 9000.0), 0.8); c = mix(c, s.rgb / max(s.a, 0.01), s.a);
                #else
                    float a = atan(dir.z, dir.x), h = 0.25 + 0.04 * sin(a * 23.0) + 0.03 * sin(a * 41.0 + 2.0); c = mix(c, vec3(0.25, 0.36, 0.2), 0.85 * smoothstep(h, h - 0.06, dir.y));
                #endif
                return c;
            }
            void main() {
                float go = vRun.z * 60.0, fast = clamp(vRun.z * 1.5, 0.0, 1.0), rush = vEdge.y, depth = vEdge.z; vec3 to = cameraPosition - vAt; float far = length(to); vec3 v = to / far; v.y = abs(v.y) + 0.001;
                vec3 fine = carried(vec2(1.0 / 92.0, 1.0 / 230.0), go), streak = carried(vec2(1.0 / 105.0, 1.0 / 1500.0), go);
                vec2 run = (fine.rg - 0.5) * vec2(0.62, 0.34) + (streak.gr - 0.5) * 0.22, slope = (run.y * vWay + run.x * vec2(vWay.y, -vWay.x)) * mix(1.0, 0.4, smoothstep(300.0, 1500.0, far)) * (0.55 + 0.6 * fast) + vec2(0.03 * cos(vAt.x * 0.045 + uTime * 1.7), 0.03 * cos(vAt.z * 0.052 - uTime * 1.4));
                vec3 n = normalize(vec3(-slope.x, 1.0, -slope.y)), r = reflect(-v, n); r.y = abs(r.y) + 0.01; r = normalize(r);
                float look = max(dot(n, v), 0.0), fres = 0.03 + 0.97 * pow(1.0 - look, 4.6), sd = max(dot(r, SUN), 0.0), high = fine.b - 0.5;
                float deep = 1.0 - exp(-max(depth, 0.0) * 0.085 / max(v.y, 0.3)), body = 0.12 + 0.74 * deep; vec3 tint = mix(vec3(0.4, 0.43, 0.28), vec3(0.1, 0.26, 0.23), deep) * (1.0 + 0.5 * high);
                float alpha = fres + (1.0 - fres) * body; vec3 c = (above(r) * fres + tint * body * (1.0 - fres)) / max(alpha, 0.001);
                float glint = pow(sd, 380.0) * 2.2 + pow(sd, 50.0) * 0.14, grain = fine.b * 0.55 + streak.b * 0.45;
                float lines = smoothstep(0.5, 0.7, streak.b * 0.72 + fine.b * 0.28) * (0.32 + 0.68 * smoothstep(0.04, 0.5, fast)) * smoothstep(2.0, 11.0, depth) * 0.74, lap = smoothstep(4.5, 0.6, depth + 2.4 * high + 1.2 * sin(uTime * 0.9 + vRun.x * 0.05)) * 0.55;
                float foam = max(max(lines, lap), smoothstep(0.56, 0.86, grain * 0.8 + vEdge.x * (0.2 + 0.5 * fast)) * smoothstep(0.05, 0.5, vEdge.x)); foam = clamp(max(foam, rush * smoothstep(0.36, 0.62, grain)), 0.0, 0.94);
                c = mix(c, vec3(0.93, 0.96, 0.93) * (0.84 + 0.3 * high), foam) + vec3(1.0, 0.9, 0.68) * glint * (1.0 - foam);
                gl_FragColor = vec4(c, clamp(max(alpha, foam) + glint, 0.0, 1.0) * smoothstep(-1.6, 1.4, depth));
                #include <fog_fragment>
            }`,
    })); mesh.renderOrder = 1; mesh.frustumCulled = false; mesh.name = 'water'; mesh.userData.noHit = mesh.userData.noMirror = true;
    let was = '';
    WATERS.refresh = tide => {
        const key = `${tide.gate.toFixed(2)} ${tide.dam.toFixed(2)} ${tide.rise.toFixed(2)} ${tide.surge.toFixed(1)}`; if (key === was) return; was = key;
        const pos = g.attributes.position, run = g.attributes.aRun, edge = g.attributes.aEdge;
        // Along the stream only `s` matters: work it out once per step of it
        const T = Array.from({ length: Math.ceil(SAMPLES.s.at(-1) / 10) + 2 }, (_, i) => [levelAt(i * 10, tide), Math.max(0, (levelAt(i * 10 - 12, tide) - levelAt(i * 10 + 12, tide)) / 24), speedAt(i * 10, tide)]);
        where.forEach((o, i) => { const k = o.s / 10, a = Math.floor(k), u = k - a, mix = n => T[a][n] + (T[a + 1][n] - T[a][n]) * u; pos.setY(i, F + mix(0)); edge.setZ(i, mix(0) - o.bed); const side = Math.max(0, Math.min(1, -o.e / 110)); run.setZ(i, mix(2) * side * (2 - side) * 1.15); run.setW(i, mix(1)); edge.setY(i, ramp(0.05, 0.2, mix(1)) * ramp(0.2, 0.5, mix(2)) * ramp(0, 14, -o.e)); });
        pos.needsUpdate = run.needsUpdate = edge.needsUpdate = true;
    };
    WATERS.refresh({ gate: 0, dam: 0, rise: 0, surge: 0 });
    return mesh;
}
