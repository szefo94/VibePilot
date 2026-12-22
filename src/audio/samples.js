/**
 * The rendered instruments as AudioBuffers. Rendering runs in a worker, one sample at a time, so it never holds up a frame;
 * a browser that cannot start the worker renders between frames instead.
 */
import { render, zoneOf } from './synth.js';

const buffers = new Map(); // 'name|zone' → AudioBuffer, or null while it is being made
const keyOf = (name, midi) => `${name}|${zoneOf(name, midi)}`;
let worker, jobs = [], timer = 0;

function store(name, midi, rate, data) {
    const buffer = new AudioBuffer({ length: data.length, numberOfChannels: 1, sampleRate: rate }); // needs no context: made ahead of the first gesture
    buffer.copyToChannel(data, 0);
    buffers.set(`${name}|${midi}`, buffer);
}
function renderHere() { // the way without a worker
    if (timer) return;
    timer = setTimeout(() => { timer = 0; const job = jobs.shift(); if (!job) return; const { rate, data } = render(job.name, job.midi); store(job.name, job.midi, rate, data); if (jobs.length) renderHere(); }, 30);
}
function startWorker() {
    try {
        worker = new Worker(new URL('./synthWorker.js', import.meta.url), { type: 'module' });
        worker.onmessage = ({ data: d }) => { jobs = jobs.filter(j => j.name !== d.name || j.midi !== d.midi); store(d.name, d.midi, d.rate, d.data); };
        worker.onerror = () => { worker = null; renderHere(); }; // what it still owed is made here
    } catch { worker = null; }
}
/** Have these ready soon: a list of [name, midi]. */
export function want(list) {
    for (const [name, midi] of list) {
        const key = keyOf(name, midi);
        if (buffers.has(key)) continue;
        buffers.set(key, null);
        if (worker === undefined) startWorker();
        const job = { name, midi: zoneOf(name, midi) };
        jobs.push(job);
        if (worker) worker.postMessage(job); else renderHere();
    }
}
/** → { buffer, rate } to play this note with, or null while it is not ready. */
export function sample(name, midi = 0) {
    const buffer = buffers.get(keyOf(name, midi));
    if (!buffer) { if (buffer === undefined) want([[name, midi]]); return null; }
    return { buffer, rate: midi ? 2 ** ((midi - zoneOf(name, midi)) / 12) : 1 };
}
export const ready = list => list.every(([name, midi]) => !!buffers.get(keyOf(name, midi)));
