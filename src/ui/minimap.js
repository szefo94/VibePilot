/** Radar minimap with sweep snapshot. */
import { MINIMAP_VIEW_RANGE } from '../config.js';
import { tr } from '../core/i18n.js';
import { state } from '../state.js';
import { settings } from '../core/settings.js';
import { _sv1, _wp } from '../core/scratch.js';
import { islets } from '../world/world.js';
import { plane } from '../player/plane.js';
import { airUnits, baseMarkers, collectibles, enemies, groundUnits, markers } from '../entities/registry.js';
import { tubes } from '../entities/tubes.js';
import { rivalMissilesInFlight } from '../entities/rival.js';
import { runHooks } from '../game/hooks.js';
import { drawLandmarkLabels, drawTerrainLayer } from './terrainMap.js';

let _radarBlips = [];                 // frozen positions updated once per sweep
const _radarPlayerPos = new THREE.Vector3(); // frozen player world position at snapshot
let _radarPlayerAngle = 0;           // frozen player heading at snapshot
const minimap = document.getElementById('minimap'), minimapCtx = minimap.getContext('2d'), MINIMAP_SIZE = 400;
minimap.width = MINIMAP_SIZE; minimap.height = MINIMAP_SIZE;
const MINIMAP_HALF_R_SQ = (MINIMAP_SIZE / 2) * (MINIMAP_SIZE / 2); // §2.7 squared threshold for hypot checks
// --- Static minimap rings — rendered once onto offscreen canvas, composited each frame (§3.4) ---
const _ringsCanvas = document.createElement('canvas');
_ringsCanvas.width = MINIMAP_SIZE; _ringsCanvas.height = MINIMAP_SIZE;
let radarInk = '0,255,90'; // r,g,b of the sweep and the rings; a skin may bring its own (toybox/skins)
export function setRadarInk(ink) { radarInk = ink; drawRings(ink); }
function drawRings(ink) {
    const rc = _ringsCanvas.getContext('2d'), cx = MINIMAP_SIZE / 2, maxR = MINIMAP_SIZE / 2;
    rc.clearRect(0, 0, MINIMAP_SIZE, MINIMAP_SIZE); rc.lineWidth = 1;
    [0.33, 0.66, 1.0].forEach(f => { rc.strokeStyle = `rgba(${ink},${f === 1.0 ? 0.25 : 0.12})`; rc.beginPath(); rc.arc(cx, cx, maxR * f, 0, Math.PI * 2); rc.stroke(); });
}
drawRings('0,210,90');

// Settings → Radar range (settings.radarRange): how much of the world the minimap shows; "normal" is MINIMAP_VIEW_RANGE
const RANGE_SCALE = Object.freeze({ near: 0.5, normal: 1, far: 2 });
/** The world distance from the centre of the minimap to its edge, read at every redraw. */
const viewRange = () => MINIMAP_VIEW_RANGE * (RANGE_SCALE[settings.radarRange] ?? 1);

// --- Minimap ---
export function updateRadarSnapshot() {
    _radarPlayerPos.copy(plane.position);
    plane.getWorldDirection(_sv1);
    _radarPlayerAngle = Math.atan2(_sv1.x, _sv1.z);
    _radarBlips = [];
    markers.forEach(m => _radarBlips.push({ wx: m.position.x, wz: m.position.z, color: 'yellow', shape: 'dot' }));
    collectibles.forEach(c => _radarBlips.push({ wx: c.position.x, wz: c.position.z, color: '#00ff44', shape: 'dot' }));
    enemies.forEach(e => { if (e.parts.length > 0) _radarBlips.push({ wx: e.parts[0].position.x, wz: e.parts[0].position.z, color: 'red', shape: 'dot' }); });
    groundUnits.forEach(u => { if (u.userData.hp > 0) { u.getWorldPosition(_wp); _radarBlips.push({ wx: _wp.x, wz: _wp.z, color: u.userData.isHostile ? 'orange' : 'white', shape: 'dot' }); } });
    airUnits.forEach(au => { if (au.hp > 0 && !au.proxy && !au.noBlip) _radarBlips.push(au.blip ? { wx: au.group.position.x, wz: au.group.position.z, ...au.blip } : au.isRival
        ? { wx: au.group.position.x, wz: au.group.position.z, color: au.blipColor ?? '#ff33cc', shape: 'ace', label: au.blipLabel ?? tr`ACE ${au.callsign}` }
        : { wx: au.group.position.x, wz: au.group.position.z, color: au.isHostile ? '#ff4444' : '#aaddff', shape: 'triangle' }); });
    rivalMissilesInFlight().forEach(m => { if (!m.userData.decoyed) _radarBlips.push({ wx: m.position.x, wz: m.position.z, color: '#ff33cc', shape: 'dot' }); });
    baseMarkers.forEach(bm => { if (!bm.eliminated) _radarBlips.push({ wx: bm.position.x, wz: bm.position.z, color: bm.isHostile ? '#ff8844' : '#88ccff', shape: 'square', label: tr`${bm.name} ${bm.alive}/${bm.total}` }); });
    tubes.forEach(t => { if (!t.completed) _radarBlips.push({ wx: t.mesh.position.x, wz: t.mesh.position.z, color: t.isChallenge ? '#00ccff' : '#ff8800', shape: 'ring', dashed: !t.isChallenge }); }); // dashed = fly-through
    runHooks('radarBlips', _radarBlips); // extra blips from optional systems (game/hooks.js)
}
export function updateMinimap() {
    minimapCtx.clearRect(0, 0, MINIMAP_SIZE, MINIMAP_SIZE);
    // Terrain under everything, turned with the plane like the blips
    const range = viewRange();
    const scale0 = (MINIMAP_SIZE / 2) / range, getMinimapPoint = wp => ({ x: -(wp.x - _radarPlayerPos.x) * scale0, y: -(wp.z - _radarPlayerPos.z) * scale0 });
    minimapCtx.save();
    minimapCtx.translate(MINIMAP_SIZE / 2, MINIMAP_SIZE / 2);
    minimapCtx.rotate(_radarPlayerAngle);
    if (!drawTerrainLayer(minimapCtx, _radarPlayerPos, scale0, performance.now() / 1000)) islets.forEach(islet => { // relief, contours, landmarks (ui/terrainMap.js); islet outlines until it is baked
        minimapCtx.fillStyle = 'rgba(85,107,47,0.7)';
        const ic = getMinimapPoint(islet), ir = islet.radius * scale0;
        const _rd = MINIMAP_SIZE / 2 + ir;
        if (ic.x * ic.x + ic.y * ic.y >= _rd * _rd) return;
        minimapCtx.beginPath();
        islet.polygon.forEach((pt, k) => {
            const mp = getMinimapPoint(pt);
            k === 0 ? minimapCtx.moveTo(mp.x, mp.y) : minimapCtx.lineTo(mp.x, mp.y);
        });
        minimapCtx.closePath(); minimapCtx.fill();
    });
    minimapCtx.restore();
    // Composite pre-drawn static rings (§3.4)
    minimapCtx.drawImage(_ringsCanvas, 0, 0);
    const playerPos = _radarPlayerPos, scale = (MINIMAP_SIZE / 2) / range;
    const playerAngle = _radarPlayerAngle;
    const cx = MINIMAP_SIZE / 2, cy = MINIMAP_SIZE / 2, maxR = MINIMAP_SIZE / 2;
    // Sweep trail — 8 graduated slices fading behind the sweep line
    const TRAIL_ARC = Math.PI * 0.55, STEPS = 10;
    for (let i = 0; i < STEPS; i++) {
        const t = i / STEPS;
        const a0 = state._radarSweepAngle - TRAIL_ARC * (1 - t);
        const a1 = state._radarSweepAngle - TRAIL_ARC * (1 - t - 1 / STEPS);
        minimapCtx.beginPath();
        minimapCtx.moveTo(cx, cy);
        minimapCtx.arc(cx, cy, maxR, a0, a1);
        minimapCtx.closePath();
        minimapCtx.fillStyle = `rgba(${radarInk},${0.09 * t * t})`;
        minimapCtx.fill();
    }
    // Sweep line
    minimapCtx.beginPath();
    minimapCtx.moveTo(cx, cy);
    minimapCtx.lineTo(cx + Math.cos(state._radarSweepAngle) * maxR, cy + Math.sin(state._radarSweepAngle) * maxR);
    minimapCtx.strokeStyle = `rgba(${radarInk},0.65)`;
    minimapCtx.lineWidth = 1.5;
    minimapCtx.stroke();
    minimapCtx.lineWidth = 1;
    // ------------------------------------------------------------------
    minimapCtx.save();
    minimapCtx.translate(MINIMAP_SIZE / 2, MINIMAP_SIZE / 2);
    minimapCtx.rotate(playerAngle);
    const compassRadius = MINIMAP_SIZE / 2 - 12;
    minimapCtx.fillStyle = 'rgba(255,255,255,0.8)'; minimapCtx.font = 'bold 12px Arial'; minimapCtx.textAlign = 'center'; minimapCtx.textBaseline = 'middle';
    minimapCtx.fillText(tr('N'), 0, -compassRadius); minimapCtx.fillText(tr('S'), 0, compassRadius); minimapCtx.fillText(tr('E'), compassRadius, 0); minimapCtx.fillText(tr('W'), -compassRadius, 0);
    // Draw blips from last radar snapshot (positions frozen until next sweep)
    const namedLabels = [];
    _radarBlips.forEach(b => {
        const mp = { x: -(b.wx - playerPos.x) * scale, y: -(b.wz - playerPos.z) * scale };
        if (mp.x*mp.x + mp.y*mp.y >= MINIMAP_HALF_R_SQ) return;
        if (b.shape === 'triangle') {
            minimapCtx.fillStyle = b.color;
            minimapCtx.beginPath(); minimapCtx.moveTo(mp.x, mp.y - 5); minimapCtx.lineTo(mp.x - 4, mp.y + 3); minimapCtx.lineTo(mp.x + 4, mp.y + 3); minimapCtx.closePath(); minimapCtx.fill();
        } else if (b.shape === 'square' || b.shape === 'ace') {
            if (b.shape === 'ace') { // larger outlined triangle — the rival stands out from ordinary fighters
                minimapCtx.fillStyle = b.color; minimapCtx.strokeStyle = '#ffffff'; minimapCtx.lineWidth = 1.5;
                minimapCtx.beginPath(); minimapCtx.moveTo(mp.x, mp.y - 8); minimapCtx.lineTo(mp.x - 6, mp.y + 5); minimapCtx.lineTo(mp.x + 6, mp.y + 5); minimapCtx.closePath(); minimapCtx.fill(); minimapCtx.stroke();
                minimapCtx.lineWidth = 1;
            } else { minimapCtx.fillStyle = b.color; minimapCtx.fillRect(mp.x - 3, mp.y - 3, 6, 6); }
            if (b.label) {
                const sx = MINIMAP_SIZE / 2 + mp.x * Math.cos(playerAngle) - mp.y * Math.sin(playerAngle);
                const sy = MINIMAP_SIZE / 2 + mp.x * Math.sin(playerAngle) + mp.y * Math.cos(playerAngle);
                namedLabels.push({ sx, sy, name: tr(b.label), color: b.color });
            }
        } else if (b.shape === 'ring') {
            minimapCtx.strokeStyle = b.color; minimapCtx.lineWidth = 1.5;
            if (b.dashed) minimapCtx.setLineDash([3, 3]);
            minimapCtx.beginPath(); minimapCtx.arc(mp.x, mp.y, 6, 0, Math.PI * 2); minimapCtx.stroke();
            minimapCtx.setLineDash([]); minimapCtx.lineWidth = 1;
        } else {
            minimapCtx.fillStyle = b.color; minimapCtx.fillRect(mp.x - 1.5, mp.y - 1.5, 3, 3);
        }
    });
    minimapCtx.restore();
    drawLandmarkLabels(minimapCtx, playerPos, scale, (x, y) => ({ x: cx + x * Math.cos(playerAngle) - y * Math.sin(playerAngle), y: cy + x * Math.sin(playerAngle) + y * Math.cos(playerAngle) }));
    minimapCtx.font = 'bold 10px Arial'; minimapCtx.textAlign = 'left'; minimapCtx.lineWidth = 2;
    namedLabels.forEach(({ sx, sy, name, color }) => {
        minimapCtx.strokeStyle = 'rgba(0,0,0,0.85)'; minimapCtx.strokeText(name, sx + 5, sy + 3);
        minimapCtx.fillStyle = color; minimapCtx.fillText(name, sx + 5, sy + 3);
    });
    minimapCtx.fillStyle = 'white';
    minimapCtx.beginPath(); minimapCtx.moveTo(MINIMAP_SIZE / 2, MINIMAP_SIZE / 2 - 6); minimapCtx.lineTo(MINIMAP_SIZE / 2 - 4, MINIMAP_SIZE / 2 + 6); minimapCtx.lineTo(MINIMAP_SIZE / 2 + 4, MINIMAP_SIZE / 2 + 6); minimapCtx.closePath(); minimapCtx.fill();
}
