/**
 * Which multiplayer server a page talks to. Pure (no browser globals at module load), so Node tests import it too.
 *
 * Resolution order (resolveServer):
 *   1. an explicit ?mp=ws(s)://host/ link wins — the Pi's own address redirects players to Pages with one of these;
 *   2. a page on *.github.io (the Pages site) uses PUBLIC_SERVER for a bare ?mp or ?mp=<mode>;
 *   3. any other page uses the server that served it (the multiplayer server serves the game itself).
 * Without ?mp nothing resolves and the game stays single-player.
 */

/**
 * The tunnel hostname a Pages page uses for a bare ?mp, e.g. 'wss://mp.<your-domain>/' — a hostname, never an IP.
 * Empty until the owner chooses to commit it (go-live, 02-06/02-08): until then a bare ?mp on Pages shows
 * "no server" and players come in through the server's own link (?mp=wss://…).
 */
export const PUBLIC_SERVER = '';

/**
 * @param {{ mpParam: string|null, protocol: string, host: string, hostname: string }} page  the ?mp value and the page's location parts
 * @param {string} [publicServer]  the Pages default (PUBLIC_SERVER)
 * @returns {{ url: string, source: 'off'|'explicit'|'public'|'none'|'same' }}  url '' when there is no server to connect to
 */
export function resolveServer({ mpParam, protocol, host, hostname }, publicServer = PUBLIC_SERVER) {
    if (mpParam === null || mpParam === undefined) return { url: '', source: 'off' };
    if (/^wss?:\/\//.test(mpParam)) return { url: mpParam, source: 'explicit' };
    // A bare ?mp, an empty ?mp= (a malformed redirect) and ?mp=<mode> all land here
    if (/\.github\.io$/i.test(hostname ?? '')) return { url: publicServer, source: publicServer ? 'public' : 'none' };
    return { url: `${protocol === 'https:' ? 'wss' : 'ws'}://${host}/`, source: 'same' };
}
