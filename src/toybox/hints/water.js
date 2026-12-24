/** What the co-pilot knows about the bosses in and on the water (toybox/copilotHints.js): the beaver's hatch, and who does not like the sonar. */
import { state } from '../../state.js';

const up = new THREE.Vector3();
export default {
    boss({ stage }) {
        const { boss } = stage; if (!boss) return null; const { index } = boss.fight, g = boss.unit.group.position, name = boss.unit.blip?.label;
        if (name === 'Master Beaver') return index === 2 ? { face: up.copy(g).setY(g.y + 40), unit: boss.unit, act: 'fire' } : null;
        const ping = boss.laughs ? index === 0 && boss.laughs() <= 0 : boss.stun ? index === 1 && !boss.stun() : false; // Mr Pleco on his pane; Professor Glove
        return ping ? { to: g, near: 170, act: 'bomb', ready: state.bombAmmo > 0 && state.bombCooldown <= 0 } : null;
    },
};
