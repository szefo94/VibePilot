/** A base has lost a unit: how many are left, and what its fall brings (banner, XP, the conquered panel, dark searchlights). */
import { tr } from '../core/i18n.js';
import { runHooks } from '../game/hooks.js';
import { addXP } from '../game/progression.js';
import { state } from '../state.js';
import { scoreElement } from '../ui/dom.js';
import { addToConqueredRow, isQuiet, showCongratsBanner, showNotification } from '../ui/notifications.js';
import { isAlive } from './contract.js';
import { _searchlights, _updateFenceDamageState } from './fences.js';
import { basesById } from './registry.js';

function addToConqueredPanel(bmName) { addToConqueredRow(tr`✓ ${bmName}`, 'row1-scroll'); }
export function notifyBase(baseId) { // (§2.2) unified signature — pass baseId string directly
    if (!baseId) return;
    const bm = basesById[baseId];
    if (!bm || bm.eliminated) return;
    bm.alive = bm.units.filter(isAlive).length; // ground and air units alike (entities/contract.js)
    _updateFenceDamageState(bm.id); // F10
    if (bm.alive === 0) {
        if (!isQuiet()) { // the bonus belongs to whoever eliminated it
            showNotification(tr`◆ ${bm.name} ELIMINATED  +${bm.bonusXp} XP`, true);
            showCongratsBanner(bm.name);
            runHooks('baseDown', bm);
            if (!state.isGameOver) { addXP(bm.bonusXp); state.score += Math.floor(bm.bonusXp / 2); scoreElement.textContent = state.score; }
        }
        bm.eliminated = true; addToConqueredPanel(bm.name);
        // Silence any searchlights owned by this base (intensity=0, not scene.remove — avoids shader recompile)
        if (bm._spotLight) { bm._spotLight.intensity = 0; }
        for (let _si = _searchlights.length - 1; _si >= 0; _si--) {
            if (_searchlights[_si].baseIds && _searchlights[_si].baseIds.includes(bm.id)) _searchlights.splice(_si, 1);
        }
    } else {
        showNotification(tr`▶ ${bm.name}  ${bm.alive}/${bm.total}`);
    }
}
