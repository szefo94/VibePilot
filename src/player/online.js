/** Is this a multiplayer page? Apart from everything, so that the input modules can ask without importing what reads them. */
export const ONLINE = new URLSearchParams(globalThis.location?.search ?? '').has('mp');
