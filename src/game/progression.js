/** Score, XP, levelling, healing and kill-streak multiplier. */
import { BOMB_MAX_AMMO, FLARE_MAX_AMMO, GUN_MAX_AMMO, HP_PER_LEVEL, MISSILE_MAX_AMMO, NAPALM_MAX_AMMO, PLAYER_BASE_HP } from '../config.js';
import { state } from '../state.js';
import { RULES } from './rules.js';
import { hpElement, levelElement, scoreElement, xpElement, xpToNextLevelElement } from '../ui/dom.js';
import { showLevelUpBanner, showNotification } from '../ui/notifications.js';
import { updateDamageUI } from '../ui/hud.js';

// Combo: each kill within COMBO_WINDOW of the last raises the score multiplier (ui/comboHud.js shows it draining).
// A gun kill closer than CLOSE_KILL_RANGE is worth CLOSE_BONUS × score and XP (combat/hits.js marks it).
export const COMBO_WINDOW = 5000, MAX_COMBO = 5, CLOSE_KILL_RANGE = 150, CLOSE_BONUS = 1.5;
let combo = 0, lastKillAt = -Infinity, closeNext = false, closeAt = -Infinity;
/** For the HUD: kills in the combo, its multiplier, the share of the window left (1 → 0), and the last close kill's time. */
export function comboState() {
    const left = Math.max(0, 1 - (performance.now() - lastKillAt) / COMBO_WINDOW);
    return { combo: left > 0 ? combo : 0, multi: left > 0 ? Math.min(combo, MAX_COMBO) : 1, left, closeAt };
}
/** combat/hits.js: the next rewarded kill was a gun kill up close (or not). */
export function markCloseKill(close) { closeNext = close; }

/** Career listeners (src/career/career.js): called with (amount, source) for every XP gain that counts. */
const xpListeners = [];
export function onXp(fn) { xpListeners.push(fn); }

/**
 * In-flight XP and levelling; `source` tells listeners where it came from ('kill' from awardKill, else 'other').
 * RULES.levelCap (multiplayer tdm, D-09): levels and XP keep counting, but past the cap a level adds no damage, HP or ammo.
 */
export function addXP(a, source = 'other') {
    if (state.isGameOver) return;
    for (const fn of xpListeners) fn(a, source);
    if (!RULES.levels) return;
    state.xp += a;
    while (state.xp >= state.xpToNextLevel) {
        state.level++; state.xp -= state.xpToNextLevel; state.xpToNextLevel = Math.floor(state.xpToNextLevel * 1.5);
        if (RULES.levelCap == null || state.level <= RULES.levelCap) {
            state.playerDamageMultiplier += Math.max(0, .25 - .01 * Math.max(0, state.level - 20)); // §4.3: gain shrinks by 0.01 per level above 20
            state.gunMaxAmmo += 5;
            state.maxHP += HP_PER_LEVEL; state.planeHP += HP_PER_LEVEL; hpElement.textContent = Math.max(0, state.planeHP); // tougher airframe, and the new HP comes filled
            if (state.level % 5  === 0) state.bombMaxAmmo++;
            if (state.level % 10 === 0) { state.missileMaxAmmo++; state.flareMaxAmmo++; state.napalmMaxAmmo++; }
        }
        levelElement.textContent = state.level; updateDamageUI();
        showLevelUpBanner(state.level); // G18
    }
    xpElement.textContent = state.xp; xpToNextLevelElement.textContent = state.xpToNextLevel;
}
/**
 * A fresh in-match level (multiplayer, when a match goes live — Pitfall 5): level 1, the base damage, HP and ammo, every
 * weapon full and reloaded. Single-player never calls it.
 */
export function resetProgression() {
    Object.assign(state, {
        level: 1, xp: 0, xpToNextLevel: 100, playerDamageMultiplier: 1, maxHP: PLAYER_BASE_HP,
        gunMaxAmmo: GUN_MAX_AMMO, gunAmmo: GUN_MAX_AMMO, gunReloadTimer: 0,
        bombMaxAmmo: BOMB_MAX_AMMO, bombAmmo: BOMB_MAX_AMMO, bombReloadTimer: 0,
        missileMaxAmmo: MISSILE_MAX_AMMO, missileAmmo: MISSILE_MAX_AMMO, missileReloadTimer: 0,
        flareMaxAmmo: FLARE_MAX_AMMO, flareAmmo: FLARE_MAX_AMMO, flareReloadTimer: 0,
        napalmMaxAmmo: NAPALM_MAX_AMMO, napalmAmmo: NAPALM_MAX_AMMO, napalmReloadTimer: 0,
    });
    state.planeHP = state._playerDown ? Math.min(state.planeHP, PLAYER_BASE_HP) : PLAYER_BASE_HP; // a wreck stays a wreck until its respawn
    levelElement.textContent = state.level; xpElement.textContent = state.xp; xpToNextLevelElement.textContent = state.xpToNextLevel;
    hpElement.textContent = Math.max(0, state.planeHP);
    updateDamageUI();
}
// G6: heal on collection group/pipe completion
export function _healPlayer(amount) {
    if (state.isGameOver) return;
    const prev = state.planeHP;
    state.planeHP = Math.min(state.maxHP, state.planeHP + amount);
    if (state.planeHP > prev) { hpElement.textContent = Math.max(0, state.planeHP); showNotification(`+${state.planeHP - prev} HP`, false, { local: true }); }
}
/** Record a kill; returns the combo multiplier it earns. */
export function _addKill() {
    const now = performance.now();
    combo = now - lastKillAt <= COMBO_WINDOW ? combo + 1 : 1;
    lastKillAt = now;
    state._scoreMulti = Math.min(combo, MAX_COMBO);
    return state._scoreMulti;
}
/** The single kill reward: score × combo multiplier (× CLOSE_BONUS up close), and XP (× CLOSE_BONUS up close). No reward after game over. */
export function awardKill(xpValue) {
    const close = closeNext;
    closeNext = false;
    if (state.isGameOver) return;
    const bonus = close ? CLOSE_BONUS : 1;
    if (close) closeAt = performance.now();
    state.score += Math.round(xpValue * _addKill() * bonus);
    scoreElement.textContent = state.score;
    addXP(Math.round(xpValue * bonus), 'kill');
}
