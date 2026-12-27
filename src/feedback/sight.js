/** What a remark (window.js) knows of the flight: the picture, the craft, where it is and where it looks. Part of the game, not of the start menu. */
import { camera } from '../core/scene.js';
import { craft } from '../player/craft.js';
import { arcade, mounted } from '../player/flightMode.js';
import { plane } from '../player/plane.js';
import { vehicle } from '../player/vehicle.js';
import { takePicture } from './picture.js';
import { setSight } from './window.js';

const round = v => v.toArray().map(n => Math.round(n)).join(', ');
const degrees = v => Math.round((Math.atan2(v.x, v.z) * 180 / Math.PI + 360) % 360);
function where() {
    const v = vehicle(), nose = new THREE.Vector3(0, 0, 1).applyQuaternion(plane.quaternion), eye = camera.getWorldDirection(new THREE.Vector3());
    return {
        craft: v ? `${v.name} (${v.id})` : mounted() ? 'a beast (player/mount.js)' : `${craft.now ? 'plane in another shape' : 'jet'}, ${arcade() ? 'arcade' : 'classic'} flight`,
        position: `${round(plane.position)} · heading ${degrees(nose)}°`,
        camera: `${round(camera.position)} · looks ${degrees(eye)}°, ${Math.round(Math.asin(eye.y) * 180 / Math.PI)}° up`,
    };
}
setSight({ picture: takePicture, where });
