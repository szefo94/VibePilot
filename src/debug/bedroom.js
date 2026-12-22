/**
 * ?bedroom — the bedroom with no bots and no match (Phase 8.1, D-16). Developer-facing: tuning, screenshots,
 * a look around; the start menu has no button for it (its Bedroom is the Toybox mission ?toybox=gamer). A multiplayer page (?mp) ignores it:
 * there the server's arena decides the room.
 *
 * src/main.js imports this module only with the flag, before its own body runs — so the rules below are set before the
 * world is populated, and the scene's baseline is taken before anything of the islands is in it. On worldReady the
 * islands are parked and the room entered (src/world/bedroom/index.js) with the page's own clock for the fan, and the
 * plane is placed at Red's centre start, facing north. A crash is a wreck and, 1.5 s later, the same start again.
 * No socket, no bots, no match. ?invulnerable and ?seed= work as usual.
 *
 * Nothing three.js is built when this module loads.
 */
import { onHook } from '../game/hooks.js';
import { respawnPlayer } from '../game/respawn.js';
import { setRules } from '../game/rules.js';
import { ARENAS, arenaSpawn } from '../net/arena.js';
import { hideMapPicker } from '../ui/mapPicker.js';
import { captureBaseline, enterRoom, snapshotWorld } from '../world/bedroom/index.js';
import { setRoomHold } from '../world/solidWorld.js';

const RESPAWN_MS = 1500;

// An empty world to look around in; respawn on, so a crash is a wreck (game/respawn.js), never the end of the run
setRules({ enemies: false, roamingFighters: false, interceptors: false, ace: false, bosses: false, mission: false, respawn: true });
captureBaseline();
hideMapPicker(); // the room is the map

/** Put the plane at Red's centre start and let the room's crash test see it again. */
function place() {
    const { p, q } = arenaSpawn(ARENAS.bedroom, 0, 2);
    respawnPlayer(new THREE.Vector3(p[0], p[1], p[2]), new THREE.Quaternion(q[0], q[1], q[2], q[3]));
    setRoomHold(false);
}

// The last worldReady hook of the page: every static import registered its own before this module was evaluated
onHook('worldReady', () => {
    snapshotWorld();
    enterRoom(ARENAS.bedroom, { now: Date.now });
    place();
});
onHook('playerDown', () => setTimeout(place, RESPAWN_MS));
