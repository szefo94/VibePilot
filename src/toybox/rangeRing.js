/**
 * How far a turret reaches: a dashed circle on the floor, in the turret's own colour (toybox/turretShop.js, rooms/clinicPlay.js).
 *
 *   rangeRing(color)     → mesh with `reach(r)`: draws it with that radius (made anew only when it changes) and shows it; `reach(0)` hides it.
 *                          Its dashes are equally long at every radius. `strong(on)`: brighter, for the one that is being looked at
 *
 * Nothing three.js is built when this module loads.
 */
const DASH = 17, GAP = 12, WIDE = 4, TAU = Math.PI * 2, FINE = 4;

function dashes(r, wide = WIDE) {
    const n = Math.max(8, Math.round(TAU * r / (DASH + GAP))), each = TAU / n, long = each * DASH / (DASH + GAP), pos = [], index = [];
    for (let i = 0; i < n; i++) for (let k = 0; k <= FINE; k++) {
        const a = i * each + long * k / FINE, s = Math.sin(a), c = Math.cos(a), at = pos.length / 3;
        pos.push(s * (r - wide / 2), 0, c * (r - wide / 2), s * (r + wide / 2), 0, c * (r + wide / 2));
        if (k < FINE) index.push(at, at + 1, at + 2, at + 1, at + 3, at + 2);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(index); return g;
}

const look = (color, opacity) => ({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, fog: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 });
export function rangeRing(color) {
    const m = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial(look(color, 0.8))), edge = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial(look(0x1a1e2a, 0.34))); // a dark edge, so that it is seen on any floor
    m.add(edge); m.userData.noHit = edge.userData.noHit = true; m.visible = false; m.renderOrder = 3; edge.renderOrder = 2; let now = 0;
    m.radius = () => (m.visible ? now : 0);
    m.reach = r => { m.visible = r > 0; if (r > 0 && r !== now) { m.geometry.dispose(); edge.geometry.dispose(); m.geometry = dashes(now = r); edge.geometry = dashes(r, WIDE + 3); } return m; };
    m.strong = on => { m.material.opacity = on ? 1 : 0.8; return m; };
    return m;
}
