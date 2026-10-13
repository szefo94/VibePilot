/**
 * The greybox of an authored room: plain untextured shapes built from the very primitives the collision engine tests
 * (arena.solids, arena.room, arena.fan — src/sim/bedroom.js through src/net/arena.js), so what is drawn is what is solid.
 *
 *   buildGreybox(arena)   → { group, blades }: one THREE.Group, to be added to the scene by the caller, holding
 *                             the hard furniture     one merged mesh, a grey-brown family by piece; the fan's hub and rod
 *                                                    (the parts of the fan that stand still) are baked into it
 *                             the soft furniture     one merged mesh, warm (bedding, the curtain, the plush toy: D-06)
 *                             the shell              the room's six inner faces, turned inward: the floor darker than the
 *                                                    walls and the ceiling lighter, so the horizon reads
 *                             the edge lines         every box's twelve edges as one set of dark line segments: what
 *                                                    makes one flat-shaded piece read against the next
 *                             the blades             the fan's blades, a mesh of its own at the fan's centre. A blade
 *                                                    lies along +z at angle 0 and the others follow at equal pitch, so
 *                                                    the caller turns the fan with
 *                                                        blades.rotation.y = fanAngle(tMs, arena.fan)
 *                                                    — the engine measures the fan's angle from +z towards +x, which is
 *                                                    three's rotation about y (tests/solids.mjs fanMeshConvention)
 *                           `blades` is that mesh (null for a room without a fan).
 *
 * Five draw calls. The meshes use the kit's material (core/meshkit.js: vertex colours, flat shading) under the scene's
 * own lights: no light is added, here or anywhere (the shader's light count never changes).
 * Nothing is built when this module loads: a three.js object draws a random uuid, which would shift a seeded map.
 */
import { bake, kitMaterial, part } from '../../core/meshkit.js';
import { SOFT } from '../../sim/solids.js';

const SOFT_COLOR = 0xc9a27a;
const HARD_COLOR = 0x8a8078;
/** The hard pieces by the first part of their id: one family, a shade apart, so a piece reads against its neighbour. */
const HARD_SHADES = Object.freeze({ desk: 0x8a8078, bed: 0x7b7166, chair: 0x6c6763, chandelier: 0x9c9284, toy: 0x97856f, pc: 0x5e5b59, monitor: 0x5e5b59, keyboard: 0x676360, mouse: 0x676360 });
const FAN_COLOR = 0x77726c, BLADE_COLOR = 0x4f4b47;
const SHELL = Object.freeze({ floor: 0x5b5751, wall: 0x99a0a6, ceiling: 0xc6cbd0 });
const EDGE_COLOR = 0x1c1b1a;
/** The fan's rod: the engine's FAN_ROD_R (src/sim/solids.js), a hard cylinder of this radius from the blade plane up to the ceiling. */
const FAN_ROD_R = 6;
const RADIAL = 12, SPHERE_ROWS = 8;
/** The furniture's faces are drawn a hair behind their own edge lines, which lie exactly on them. */
const BEHIND_LINES = Object.freeze({ polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });

const hardColor = id => HARD_SHADES[id.split('.')[0]] ?? HARD_COLOR;

/** One primitive of the engine as a part of the kit: the same box, turned box, cylinder or sphere, where the engine has it. */
function primitivePart(prim, color) {
    if (prim.k === 'box') {
        const mn = prim.min, mx = prim.max;
        return part(new THREE.BoxGeometry(mx[0] - mn[0], mx[1] - mn[1], mx[2] - mn[2]), color, { x: (mn[0] + mx[0]) / 2, y: (mn[1] + mx[1]) / 2, z: (mn[2] + mx[2]) / 2 });
    }
    // A turned box: its own +z points to (sin yaw, 0, cos yaw) — three's rotation about y by yaw
    if (prim.k === 'ybox') return part(new THREE.BoxGeometry(prim.half[0] * 2, prim.half[1] * 2, prim.half[2] * 2), color, { x: prim.c[0], y: prim.c[1], z: prim.c[2], ry: prim.yaw });
    if (prim.k === 'cyl') return part(new THREE.CylinderGeometry(prim.r, prim.r, prim.y1 - prim.y0, RADIAL), color, { x: prim.cx, y: (prim.y0 + prim.y1) / 2, z: prim.cz });
    if (prim.k === 'sph') return part(new THREE.SphereGeometry(prim.r, RADIAL, SPHERE_ROWS), color, { x: prim.c[0], y: prim.c[1], z: prim.c[2] });
    return null;
}

/** The room's six inner faces as planes turned inward (a plane faces +z until it is turned). */
function shellParts(room) {
    const [x0, y0, z0] = room.min, [x1, y1, z1] = room.max, w = x1 - x0, h = y1 - y0, d = z1 - z0;
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, cz = (z0 + z1) / 2, turn = Math.PI / 2;
    return [
        part(new THREE.PlaneGeometry(w, d), SHELL.floor, { x: cx, y: y0, z: cz, rx: -turn }),
        part(new THREE.PlaneGeometry(w, d), SHELL.ceiling, { x: cx, y: y1, z: cz, rx: turn }),
        part(new THREE.PlaneGeometry(w, h), SHELL.wall, { x: cx, y: cy, z: z0 }),
        part(new THREE.PlaneGeometry(w, h), SHELL.wall, { x: cx, y: cy, z: z1, ry: Math.PI }),
        part(new THREE.PlaneGeometry(d, h), SHELL.wall, { x: x0, y: cy, z: cz, ry: turn }),
        part(new THREE.PlaneGeometry(d, h), SHELL.wall, { x: x1, y: cy, z: cz, ry: -turn }),
    ];
}

/**
 * The edges of every box and turned box as one LineSegments: each primitive's EdgesGeometry, moved to where the
 * primitive stands, its positions run together into one array (the vendored three.js build has no geometry merger).
 */
function edgeLines(solids) {
    const positions = [], m = new THREE.Matrix4(), v = new THREE.Vector3();
    for (const prim of solids) {
        let size;
        if (prim.k === 'box') {
            size = [0, 1, 2].map(k => prim.max[k] - prim.min[k]);
            m.makeTranslation((prim.min[0] + prim.max[0]) / 2, (prim.min[1] + prim.max[1]) / 2, (prim.min[2] + prim.max[2]) / 2);
        } else if (prim.k === 'ybox') {
            size = prim.half.map(h => h * 2);
            m.makeRotationY(prim.yaw).setPosition(prim.c[0], prim.c[1], prim.c[2]);
        } else continue;
        const box = new THREE.BoxGeometry(size[0], size[1], size[2]), edges = new THREE.EdgesGeometry(box), at = edges.attributes.position;
        for (let i = 0; i < at.count; i++) { v.fromBufferAttribute(at, i).applyMatrix4(m); positions.push(v.x, v.y, v.z); }
        box.dispose(); edges.dispose();
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(positions), 3));
    return new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: EDGE_COLOR }));
}

/** The fan's blades about the fan's own centre: boxes `width` wide and `thick` thick from the hub out to the tip, the first along +z. */
function bladesMesh(fan) {
    const length = fan.tip - fan.hub, mid = (fan.hub + fan.tip) / 2, parts = [];
    for (let k = 0; k < fan.blades; k++) {
        const a = k * 2 * Math.PI / fan.blades;
        parts.push(part(new THREE.BoxGeometry(fan.width, fan.thick, length), BLADE_COLOR, { x: Math.sin(a) * mid, z: Math.cos(a) * mid, ry: a }));
    }
    const mesh = new THREE.Mesh(bake(parts), kitMaterial());
    mesh.position.set(fan.c[0], fan.c[1], fan.c[2]);
    return mesh;
}

export function buildGreybox(arena) {
    const hard = [], soft = [];
    for (const prim of arena.solids) {
        const p = primitivePart(prim, prim.m === SOFT ? SOFT_COLOR : hardColor(prim.id));
        if (p) (prim.m === SOFT ? soft : hard).push(p);
    }
    const fan = arena.fan;
    if (fan) {
        const [fx, fy, fz] = fan.c, top = arena.room.max[1];
        hard.push(part(new THREE.CylinderGeometry(fan.hub, fan.hub, fan.thick, RADIAL), FAN_COLOR, { x: fx, y: fy, z: fz }));
        hard.push(part(new THREE.CylinderGeometry(FAN_ROD_R, FAN_ROD_R, top - fy, RADIAL), FAN_COLOR, { x: fx, y: (fy + top) / 2, z: fz }));
    }
    const group = new THREE.Group();
    group.name = `greybox:${arena.id}`;
    const add = (name, object) => { object.name = name; group.add(object); return object; };
    if (hard.length) add('hard', new THREE.Mesh(bake(hard), kitMaterial(BEHIND_LINES)));
    if (soft.length) add('soft', new THREE.Mesh(bake(soft), kitMaterial(BEHIND_LINES)));
    add('shell', new THREE.Mesh(bake(shellParts(arena.room)), kitMaterial()));
    add('edges', edgeLines(arena.solids));
    const blades = fan ? add('blades', bladesMesh(fan)) : null;
    return { group, blades };
}
