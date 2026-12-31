// What the local server (serve.mjs) takes from the game and writes down: remarks (feedback.mjs) and recordings of flights (playlog.mjs).
// It can be open to the home network (--lan), so each takes only what it is made for, up to a size, and chooses the names itself.
// Another site cannot post here: JSON needs a permission it never gets.
async function body(req, max) {
    const parts = []; let size = 0;
    for await (const part of req) { if ((size += part.length) > max) return null; parts.push(part); }
    return Buffer.concat(parts).toString('utf8');
}
const two = n => String(n).padStart(2, '0');
/** @returns {[string, string[]]} the day, 2026-12-30, and the hour, minute and second, of this computer */
export const stamp = (t = new Date()) => [`${t.getFullYear()}-${two(t.getMonth() + 1)}-${two(t.getDate())}`, [t.getHours(), t.getMinutes(), t.getSeconds()].map(two)];

/**
 * Answer a request: GET says what is kept here, so the game knows that it can save; POST gives JSON to `keep(raw)` → [status, answer].
 * @param {{ name: string, says: () => object | Promise<object>, max: number, keep: (raw: any) => Promise<[number, object]> }} desk  max: bytes
 */
export async function answerDesk(req, res, { name, says, max, keep }) {
    const answer = (status, data) => { res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(data)); };
    if (req.method === 'GET') return answer(200, await says());
    if (req.method !== 'POST') return answer(405, { error: 'GET or POST' });
    const { origin, host } = req.headers;
    if (origin && origin !== `http://${host}` && origin !== `https://${host}`) return answer(403, { error: 'another site' });
    if (!/^application\/json\b/.test(req.headers['content-type'] ?? '')) return answer(415, { error: 'JSON only' });
    const text = await body(req, max);
    if (text === null) { res.setHeader('Connection', 'close'); return answer(413, { error: 'too big' }); }
    let raw;
    try { raw = JSON.parse(text); } catch { return answer(400, { error: 'not JSON' }); }
    try { return answer(...await keep(raw)); } catch (e) { console.warn(`${name}:`, e.message); return answer(500, { error: 'not saved' }); }
}
