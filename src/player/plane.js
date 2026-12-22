/** Player aircraft mesh, collision boxes, aiming laser and target arrows. */
import { groundLevel } from '../config.js';
import { scene } from '../core/scene.js';
import { offSeed } from '../core/offSeed.js';
import { FACTORY_PALETTE } from '../career/catalog.js';
import { fighterGeos, fighterMaterial, glassMaterial, hingePieces } from '../entities/fighterModel.js';
import { hullFuselageGeo, hullTailGeo, hullWingGeo } from '../entities/models.js';

// --- Player Plane ---
// What you see: entities/fighterModel.js (six hinged pieces, moved by player/surfaces.js). One material: effects.js blinks it on damage.
// What it collides with: the four boxes of the hull in entities/models.js; they do not move with the wings.
export const plane = new THREE.Group();
const planeMaterial = fighterMaterial();
const hull = [hullFuselageGeo, hullWingGeo(-1), hullWingGeo(1), hullTailGeo];
const looks = fighterGeos(FACTORY_PALETTE);
/** The drawn pieces: body, left and right wing, left and right tailplane, canopy (sides as fighterModel.js: -1, 1). */
export const corePlaneComponents = hull.map((_, i) => new THREE.Mesh(looks[i], planeMaterial)); // four on the seeded stream, as there have always been
corePlaneComponents.push(...offSeed(() => [new THREE.Mesh(looks[4], planeMaterial), new THREE.Mesh(looks[5], glassMaterial())]));
hingePieces(corePlaneComponents);
plane.add(...corePlaneComponents);
export const _planeMaterials = [planeMaterial]; // for player blink-on-damage (idea 3)
plane.position.set(0, groundLevel + 20, 0);
scene.add(plane);
export const planePartBoxes = hull.map(() => new THREE.Box3());
export const planeSphereRadius = 2.5;
// The hull's boxes in the plane's own space — built once, moved with the plane each frame (§2.1)
export const planePartLocalBoxes = hull.map(g => g.boundingBox.clone());

// --- Aiming & Targeting ---
const laserMaterial = new THREE.LineBasicMaterial({ color: 0x00ff00 });
const laserGeometry = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 2), new THREE.Vector3(0, 0, 1500)]);
export const aimingLaser = new THREE.Line(laserGeometry, laserMaterial); aimingLaser.visible = true; plane.add(aimingLaser);
const arrowGeometry = new THREE.ConeGeometry(0.3, 1.2, 8);
arrowGeometry.translate(0, -0.6, 0); arrowGeometry.rotateX(Math.PI / 2);
export const markerArrow = new THREE.Mesh(arrowGeometry, new THREE.MeshBasicMaterial({ color: 0xffff00 }));
export const groundTargetArrow = new THREE.Mesh(arrowGeometry, new THREE.MeshBasicMaterial({ color: 0x00ff00 }));
export const enemyArrow = new THREE.Mesh(arrowGeometry, new THREE.MeshBasicMaterial({ color: 0xffffff }));
markerArrow.position.set(-1.5, 1.5, 0); groundTargetArrow.position.set(1.5, 1.5, 0); enemyArrow.position.set(0, 2.0, 0);
markerArrow.visible = false; groundTargetArrow.visible = false; enemyArrow.visible = false;
plane.add(markerArrow, groundTargetArrow, enemyArrow);
// V13: muzzle PointLight — starts off, flashes briefly on each player shot
export const _playerMuzzleLight = new THREE.PointLight(0xffa500, 0, 18);
_playerMuzzleLight.position.set(0, 0, 4); plane.add(_playerMuzzleLight);
