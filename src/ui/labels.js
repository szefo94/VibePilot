/**
 * Floating labels above units: level, name and a health bar.
 *
 * There are about two hundred of them and only a handful can be read at a time, so a label costs next to nothing until
 * the player gets close: its canvas is made and drawn the first time it comes within reach (Settings → Graphics sets
 * how far that is) and redrawn only when something on it changed while it is on screen.
 */
import { tr } from '../core/i18n.js';
import { nearOnly, unbatch } from '../core/batches.js';
import { quality } from '../core/quality.js';
import { scene } from '../core/scene.js';

const W = 256, H = 72, BAR = Object.freeze({ x: 28, y: 44, w: 200, h: 12 });
const blank = document.createElement('canvas'); blank.width = blank.height = 1; // every label's image until it is first seen
const labelRange = () => quality().labelRange;

/** marker: 'skull' draws a red ☠ before the name (the pilot's nemesis, career/nemesis.js); null draws none. */
export function createUnitLabel(name, level, initialHp, maxHp, { marker = null } = {}) {
    const texture = new THREE.CanvasTexture(blank);
    const mat = new THREE.SpriteMaterial({ map: texture, sizeAttenuation: true, depthTest: false, depthWrite: false });
    const sprite = new THREE.Sprite(mat);
    sprite.scale.set(20, 20 * H / W, 1); sprite.renderOrder = 1;
    const data = { sprite, context: null, canvas: null, texture, maxHp, name, level, marker, hp: initialHp, stale: true };
    nearOnly(sprite, labelRange, () => { if (data.stale) draw(data); });
    updateUnitLabel(data, initialHp);
    return data;
}
export function updateUnitLabel(data, currentHp) {
    data.hp = Math.max(0, currentHp);
    data.stale = true; // drawn when it is next on screen
    if (data.sprite) data.sprite.visible = data.hp > 0;
}

function draw(data) {
    data.stale = false;
    if (!data.canvas) {
        data.canvas = document.createElement('canvas'); data.canvas.width = W; data.canvas.height = H;
        data.context = data.canvas.getContext('2d');
        data.texture.dispose(); // the GPU copy has the blank's size
        data.texture.image = data.canvas;
    }
    const { context: ctx, texture, maxHp, name, level, marker, hp } = data, ratio = Math.min(1, hp / maxHp);
    ctx.clearRect(0, 0, W, H);
    ctx.font = 'bold 22px system-ui, Arial, sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.lineJoin = 'round';
    ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(6,12,18,0.85)'; // an outline instead of a box: the unit stays visible behind it
    const words = [[marker === 'skull' ? '☠ ' : '', '#ff3b3b'], [`${level} `, '#ffd257'], [tr(name), '#f4f8fb']];
    let x = (W - words.reduce((w, [text]) => w + ctx.measureText(text).width, 0)) / 2;
    for (const [text, color] of words) { ctx.strokeText(text, x, 30); ctx.fillStyle = color; ctx.fillText(text, x, 30); x += ctx.measureText(text).width; }
    ctx.fillStyle = 'rgba(6,12,18,0.72)'; ctx.fillRect(BAR.x - 3, BAR.y - 3, BAR.w + 6, BAR.h + 6);
    ctx.fillStyle = ratio > 0.6 ? '#46e08a' : ratio > 0.3 ? '#ffc04a' : '#ff5a4a'; ctx.fillRect(BAR.x, BAR.y, BAR.w * ratio, BAR.h);
    texture.needsUpdate = true;
}

// Consistent label cleanup — used by every unit-destruction path (§3.5)
export function destroyLabel(label) {
    if (!label) return;
    label.sprite?.parent?.remove(label.sprite);
    scene.remove(label.sprite);
    unbatch(label.sprite);
    label.texture.dispose();
    label.sprite.material.dispose();
}
