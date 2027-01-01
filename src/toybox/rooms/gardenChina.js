/**
 * China, glass and light of the night garden's visitors: what is not simply painted in the colours of its corners.
 *
 *   glazed(list)               china in one geometry: [[r, y]…] profiles turned about Y, each { pts, as, n?, seg? }. `as` says what is painted on it: 'plate'
 *                              (a plate seen from above), 'cup' (the border, `n` times four flowers round it, upright; 'puc': upside down) or 'plain'
 *   chinaware(ink, picture)    its material, blue, pink or green by `ink`; `picture` is a mask of gardenPaint.js (china, plate, stamp)
 *   glass(color, k)            clear in the middle, bright along its edges, `k` how much of it is seen face on
 *   beam(r0, r1, h, color)     a cone of light that hangs from the origin; run(t): bands climb in it, and what is under it is lit (gardenLight.js shine)
 * Nothing three.js is built when this module loads.
 */
import { shiny } from './bathroomShine.js';
import { lit, shine } from './gardenLight.js';
import * as paint from './gardenPaint.js';
import { groundLevel } from '../../config.js';
import { markShared } from '../../core/utils.js';

const kept = new Map();
const once = (key, make) => { if (!kept.has(key)) kept.set(key, markShared(make())); return kept.get(key); };

export function glazed(list) {
    const pos = [], nor = [], uv = [], index = [];
    for (const { pts, as = 'plain', n = 1, seg = 48, at: [ox, oy, oz] = [0, 0, 0], geo } of list) {
        const base = pos.length / 3;
        if (geo) { const p = geo.attributes.position, q = geo.attributes.normal; for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(q.getX(i), q.getY(i), q.getZ(i)); uv.push(0.75, 0.2); } for (const i of geo.index.array) index.push(base + i); geo.dispose(); continue; }
        const g = new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(Math.max(r, 1e-3), y)), seg), p = g.attributes.position, q = g.attributes.normal, R = Math.max(...pts.map(v => v[0])), y0 = Math.min(...pts.map(v => v[1])), y1 = Math.max(...pts.map(v => v[1]));
        for (let i = 0; i < p.count; i++) {
            const x = p.getX(i), y = p.getY(i), z = p.getZ(i); pos.push(x + ox, y + oy, z + oz); nor.push(q.getX(i), q.getY(i), q.getZ(i));
            if (as === 'plate') uv.push(x / R * 0.498, z / R * 0.498); // (moved to the plate's place in the shader's picture below)
            else if (as === 'plain') uv.push(0.75, 0.2); else { const k = (y - y0) / (y1 - y0); uv.push(2 + Math.floor(i / pts.length) / seg * n, as === 'cup' ? k : 1 - k); }
        }
        for (const i of g.index.array) index.push(base + i); g.dispose();
    }
    const out = new THREE.BufferGeometry(); for (const [k, a, s] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2]]) out.setAttribute(k, new THREE.Float32BufferAttribute(a, s)); out.setIndex(index); return out;
}
/** Of uv the shader tells the three apart: a plate is about 0, the border starts at 2, plain glaze is at 0.75, 0.2. */
const PLACE = sheet => /* glsl */`
    vec2 cell = ${sheet ? 'vChina.x > 1.5 ? vec2(0.5 + 0.5 * fract(vChina.x), 0.5 + 0.5 * vChina.y) : vChina == vec2(0.75, 0.2) || length(vChina) > 0.6 ? vec2(0.75, 0.2) : vec2(0.25, 0.5) + vChina * vec2(0.5, 1.0)' : 'length(vChina) > 0.6 ? vec2(0.004) : vec2(0.5) + vChina'};
    vec4 painted = textureGrad(uChina, cell, dFdx(vChina) * ${sheet ? 'vec2(0.5, 0.75)' : '1.0'}, dFdy(vChina) * ${sheet ? 'vec2(0.5, 0.75)' : '1.0'});
    float inked = smoothstep(0.05, 0.95, painted.r), gilt = smoothstep(0.2, 0.8, painted.g);
    diffuseColor.rgb = mix(mix(diffuseColor.rgb, uInk, inked * 0.95), vec3(0.68, 0.46, 0.16), gilt);`;
export const chinaware = (ink, picture = 'china') => once(`china.${ink}.${picture}`, () => {
    const m = new THREE.MeshStandardMaterial({ color: 0xf1eee6, roughness: 0.16, metalness: 0 }), sheet = picture === 'china';
    m.onBeforeCompile = shader => {
        Object.assign(shader.uniforms, { uChina: { value: paint[picture]() }, uInk: { value: new THREE.Color(ink) } });
        shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vChina;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvChina = uv;');
        shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vChina; uniform sampler2D uChina; uniform vec3 uInk;').replace('#include <color_fragment>', `#include <color_fragment>${PLACE(sheet)}`);
    };
    m.customProgramCacheKey = () => `garden-china${sheet}`; return lit(shiny(m, 0.55), 'china');
});

export const glass = (color, k = 0.2, edge = 0.8) => once(`glass.${color}.${k}`, () => {
    const m = new THREE.MeshStandardMaterial({ color, roughness: 0.06, metalness: 0, transparent: true, opacity: k, depthWrite: false, side: THREE.DoubleSide });
    m.onBeforeCompile = shader => {
        shader.uniforms.uEdge = { value: edge };
        shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uEdge;').replace('#include <opaque_fragment>', /* glsl */`
            { float rim = pow(1.0 - min(1.0, abs(dot(normalize(vViewPosition), normal))), 2.2); diffuseColor.a = mix(diffuseColor.a, uEdge, rim); outgoingLight = outgoingLight * (1.0 + rim) + mix(diffuseColor.rgb, vec3(0.8, 0.9, 1.0), 0.3) * rim * 0.14; float gleam = dot(reflectedLight.directSpecular + reflectedLight.indirectSpecular, vec3(0.5)); diffuseColor.a = min(1.0, diffuseColor.a + gleam); }
            #include <opaque_fragment>`);
    };
    m.customProgramCacheKey = () => 'garden-glass'; return lit(shiny(m, 0.9), 'glass');
});

export function beam(r0, r1, h, color = 0x9dff8a) {
    const time = { value: 0 }, light = new THREE.Color(color), at = new THREE.Vector3();
    const cone = (k, a) => {
        const m = new THREE.Mesh(new THREE.CylinderGeometry(r0 * k, r1 * k, h, 44, 1, true).translate(0, -h / 2, 0), new THREE.ShaderMaterial({
            uniforms: { uTime: time, uColor: { value: light }, uSize: { value: new THREE.Vector3(h, a, r1) } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
            vertexShader: 'varying vec2 vUv; varying vec3 vN, vAt; void main() { vUv = uv; vN = normalMatrix * normal; vec4 p = modelViewMatrix * vec4(position, 1.0); vAt = p.xyz; gl_Position = projectionMatrix * p; }',
            fragmentShader: /* glsl */`
                varying vec2 vUv; varying vec3 vN, vAt; uniform float uTime; uniform vec3 uColor, uSize;
                float dot2(vec2 cell) { return fract(sin(dot(cell, vec2(127.1, 311.7))) * 43758.5); }
                void main() {
                    float down = 1.0 - vUv.y, soft = pow(abs(dot(normalize(vN), normalize(vAt))), 1.3), y = down * uSize.x;
                    float band = pow(0.5 + 0.5 * sin(y * 0.13 + uTime * 6.0), 10.0) + 0.5 * pow(0.5 + 0.5 * sin(y * 0.047 + uTime * 3.1), 6.0);
                    vec2 grid = vec2(vUv.x * 26.0, y / 11.0 + uTime * 2.2); vec2 cell = floor(grid), in1 = fract(grid) - 0.5; float dust = step(0.86, dot2(cell)) * smoothstep(0.34, 0.0, length(in1 * vec2(0.8, 1.0)));
                    float a = uSize.y * soft * (0.34 + 0.75 * band * (0.4 + down) + dust * 1.6) * smoothstep(0.0, 0.1, vUv.y) * (1.15 - 0.55 * down);
                    gl_FragColor = vec4(mix(uColor, vec3(1.0), 0.25 * band + 0.6 * dust), a);
                    #include <colorspace_fragment>
                }`,
        })); m.userData.noHit = true; m.renderOrder = 2; return m;
    };
    const root = cone(1, 0.5); root.add(cone(0.55, 0.42));
    /** Bands that climb in it, `t` in seconds; what lies under it is lit. */
    root.run = t => { time.value = t; if (!root.visible) return; at.set(0, -h * 0.55, 0).applyMatrix4(root.matrixWorld); shine(at, color, 1.5, Math.max(130, h * 0.62 + r1)); at.y = groundLevel + 46; shine(at, color, 1.1, r1 * 2.4); };
    root.run(0); return root;
}
