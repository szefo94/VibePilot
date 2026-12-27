/** The start menu's map (ui/mapPicker.js), once there is a world to draw it from. */
import { tr } from '../core/i18n.js';
import { baseMarkers } from '../entities/registry.js';
import { onHook } from '../game/hooks.js';
import { islets } from '../world/world.js';
import { showMapPreview } from './mapPicker.js';
import { drawMapPreview, highestSummit } from './terrainMap.js';

onHook('worldReady', () => {
    const peak = highestSummit();
    showMapPreview(drawMapPreview, tr`#${window.__vpSeed >>> 0} · ${islets.length} islands · ${baseMarkers.length} bases${peak ? tr` · summit ${peak} m` : ''}`);
});
