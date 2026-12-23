/**
 * A picture of the game as the player sees it: the 3-D view, and over it the page's own displays. A browser gives a page no
 * screenshot of itself, so the displays are painted again from what the page knows of them: backgrounds, borders, words and
 * canvases (minimap, reticle). Close enough to see what lies where; icons and gradients are left out.
 */
import { offSeed } from '../core/offSeed.js';
import { camera, renderer, scene } from '../core/scene.js';

const WIDTH = 1280, SEEN = 0.05; // px of the picture · opacity below which a display counts as hidden
const LEFT_OUT = '#paused, #feedback, #steer-cursor, script, style, svg';
const visible = colour => colour !== 'transparent' && !/, 0\)$/.test(colour);

/** @returns {{ picture: string | null, words: string }} a JPEG as a data URL (null when the browser refuses), and every word on the screen */
export function takePicture() {
    const words = [];
    try {
        const k = Math.min(1, WIDTH / window.innerWidth), out = document.createElement('canvas'), ctx = out.getContext('2d');
        out.width = Math.round(window.innerWidth * k); out.height = Math.round(window.innerHeight * k);
        offSeed(() => renderer.render(scene, camera)); // WebGL forgets its picture once it was shown: draw it again and copy it at once
        ctx.drawImage(renderer.domElement, 0, 0, out.width, out.height);
        ctx.scale(k, k); ctx.textBaseline = 'middle';
        const layer = el => Number(getComputedStyle(el).zIndex) || 0;
        for (const el of [...document.body.children].map(el => [el, layer(el)]).sort((a, b) => a[1] - b[1])) paint(ctx, el[0], 1, words);
        return { picture: out.toDataURL('image/jpeg', 0.82), words: words.join(' ') };
    } catch (e) {
        console.warn('feedback picture:', e);
        return { picture: null, words: words.join(' ') };
    }
}

function paint(ctx, el, alpha, words) {
    if (el === renderer.domElement || el.matches(LEFT_OUT)) return;
    const style = getComputedStyle(el);
    if (style.display === 'none' || (alpha *= Number(style.opacity)) < SEEN) return;
    const seen = style.visibility === 'visible', r = el.getBoundingClientRect();
    if (seen && r.width > 0 && r.height > 0) {
        ctx.globalAlpha = alpha;
        const border = parseFloat(style.borderTopWidth) || 0;
        ctx.beginPath(); ctx.roundRect(r.left, r.top, r.width, r.height, Math.min(parseFloat(style.borderTopLeftRadius) * (style.borderTopLeftRadius.endsWith('%') ? r.width / 100 : 1) || 0, r.width / 2, r.height / 2));
        if (visible(style.backgroundColor)) { ctx.fillStyle = style.backgroundColor; ctx.fill(); }
        if (border && visible(style.borderTopColor)) { ctx.strokeStyle = style.borderTopColor; ctx.lineWidth = border; ctx.stroke(); }
        if (el.tagName === 'CANVAS' && el.width && el.height) ctx.drawImage(el, r.left, r.top, r.width, r.height);
    }
    for (const child of el.childNodes) {
        if (child.nodeType === Node.ELEMENT_NODE) paint(ctx, child, alpha, words);
        else if (child.nodeType === Node.TEXT_NODE && seen) write(ctx, child, style, alpha, words);
    }
}

/** Word by word, each where the browser has put it: lines break by themselves. */
function write(ctx, node, style, alpha, words) {
    const range = document.createRange();
    for (const m of node.data.matchAll(/\S+/g)) {
        range.setStart(node, m.index); range.setEnd(node, m.index + m[0].length);
        const r = range.getBoundingClientRect();
        if (!r.width || r.right < 0 || r.bottom < 0 || r.left > window.innerWidth || r.top > window.innerHeight) continue;
        ctx.globalAlpha = alpha; ctx.fillStyle = style.color;
        ctx.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
        ctx.fillText(style.textTransform === 'uppercase' ? m[0].toUpperCase() : m[0], r.left, r.top + r.height / 2, r.width);
        words.push(m[0]);
    }
}
