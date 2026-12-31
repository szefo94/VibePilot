/**
 * What the co-pilot knows about hockey (toybox/copilotHints.js): it plays with the same head as the rivals (sim/hockeyBot.js), one level above them, and drives. The
 * player shoots: the key is ready when the head would press it.
 */
import { LEVELS, createBot } from '../../sim/hockeyBot.js';
import { groundLevel } from '../../config.js';

const _to = new THREE.Vector3(); let mind = null, of = null, last = 0;
export default {
    match({ stage }) {
        const s = stage.hockey, { m } = s; if (m.mode !== 'play') return { helm: {}, act: 'fire', ready: false };
        if (of !== m) { of = m; last = m.clock; mind = createBot(0, s.level > 1 ? LEVELS.good : { ...LEVELS.fair, look: 12, aims: 0.08 }); }
        const { forward, turn, strafe, shoot } = mind.think(m, Math.max(0, m.clock - last)); last = m.clock;
        return { to: _to.set(m.puck.x, groundLevel + 12, m.puck.z), near: 4, straight: true, helm: { forward, turn, strafe }, act: 'fire', ready: shoot, tap: true };
    },
};
