/**
 * What stands on the screen in flight. The view comes first: but for the weapons, every panel that can be done without is off
 * until the player switches it on (Settings → On the screen), and the key `fullHud` shows all of them at once and puts them away again.
 *   PARTS          setting → the class on <body> while that part is off; style.css (and toybox.css) hide its panels
 *   partShown(key) is this part switched on, or everything? For work nobody would see (main.js: the radar's picture)
 * A part that is off still speaks up when it matters: health after a hit and while low, a weapon while it reloads, the stars
 * and the clock when one is about to go (toybox/hud.js), an ace's panel while there is an ace. Never hidden: the task, the
 * pointer to it, the boss, the sights, the warnings and whoever is speaking.
 */
import { onSettingChange, settings } from '../core/settings.js';
import { state } from '../state.js';
import { onHook } from '../game/hooks.js';

export const PARTS = Object.freeze({
    hudRadar: 'hud-no-radar', hudWeapons: 'hud-no-weapons', hudHealth: 'hud-no-health', hudScore: 'hud-no-score',
    hudStars: 'hud-no-stars', hudTargets: 'hud-no-targets', hudMotion: 'hud-no-motion', hudRails: 'hud-no-rails',
});
export const partShown = key => settings.fullHud || settings[key];

const apply = () => { for (const [key, name] of Object.entries(PARTS)) document.body.classList.toggle(name, !partShown(key)); };
onSettingChange(key => { if (key === 'fullHud' || key in PARTS) apply(); });
apply();

const HURT_SECONDS = 3, LOW = 0.5; // health shows this long after a hit, and all the time below this share
const rows = ['gun', 'bomb', 'missile', 'flare', 'napalm'].map(weapon => ({ ammo: `${weapon}Ammo`, max: `${weapon}MaxAmmo`, el: document.getElementById(`${weapon}-bar`).closest('.ammo-row') }));
let health = state.planeHP, hurt = 0;
onHook('frame', rawDelta => {
    hurt = state.planeHP < health ? HURT_SECONDS : Math.max(0, hurt - rawDelta);
    health = state.planeHP;
    document.body.classList.toggle('hp-matters', hurt > 0 || health < state.maxHP * LOW);
    for (const r of rows) r.el.classList.toggle('need', state[r.ammo] <= 0 && state[r.max] > 0);
});
