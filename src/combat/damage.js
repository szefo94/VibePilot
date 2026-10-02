/** Shared damage rules for ground units: weapon eligibility and world-space position. */
import { canDamageUnit } from '../sim/combatRules.js';

/**
 * World-space position of a ground unit. Airport turrets are parented to their airport, so their
 * `.position` is local — always use this for targeting, range, collision and splash checks.
 * Cached on `userData.worldPos` and refreshed every frame by updateAI.
 */
export function groundUnitWorldPos(u) {
    return u.userData.worldPos || refreshGroundUnitWorldPos(u);
}
export function refreshGroundUnitWorldPos(u) {
    if (!u.userData.worldPos) u.userData.worldPos = new THREE.Vector3();
    return u.getWorldPosition(u.userData.worldPos);
}

const _unit = { hp: 0, bombOnly: false, protector: null }; // scratch: no allocation per call

/**
 * Whether `weapon` ('bullet' | 'bomb' | 'missile' | 'napalm') can damage ground unit `gu` right now:
 * dead units take no damage, units with a living protector (airport turrets) are immune, and
 * hardened units (hangars) ignore everything except bombs and napalm.
 */
export function canDamageGround(gu, weapon) {
    const ud = gu.userData;
    _unit.hp = ud.hp;
    _unit.bombOnly = ud.bombOnly;
    _unit.protector = ud.protector ? ud.protector.userData : null;
    const ok = canDamageUnit(_unit, weapon); // the rules live in src/sim/combatRules.js
    _unit.protector = null; // don't keep a destroyed unit alive through the scratch
    return ok;
}
