/** Changes the player's jet for another craft: see player/craft.js for what one is. */
import { restyle } from '../effects/shots.js';
import { bullets } from '../entities/registry.js';
import { craft, craftChanged } from './craft.js';
import { setNozzles } from './exhaust.js';
import { wingTrailL, wingTrailR } from './wingTrails.js';
import { _planeMaterials, aimingLaser, corePlaneComponents, plane } from './plane.js';

export function flyCraft(c) {
    craft.now = c;
    for (const m of corePlaneComponents) m.visible = false;
    for (const m of plane.children) if (m.name === 'decal') m.visible = false; // paint.js puts none on from now on
    plane.add(c.group);
    _planeMaterials.push(...(c.materials ?? []));
    if (c.nozzles !== undefined) setNozzles(c.nozzles);
    if (c.shot?.style) restyle(bullets, c.shot.style);
    if (c.flight) aimingLaser.visible = false; // (key F is off, too: input.js)
    if (c.flight) wingTrailL.pts.visible = wingTrailR.pts.visible = false; // no vapour off a beast's wings (key N brings it back)
    craftChanged();
}
