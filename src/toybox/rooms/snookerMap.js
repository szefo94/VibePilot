/** Pressed snooker as data: a meadow after sunset, with lanterns over a table of dark grass. The rest is in cuePlace.js. */
import { cueMap } from './cuePlace.js';

export const SNOOKER_MAP = cueMap({
    id: 'toybox-snooker', kind: 'snooker', target: 650, caps: { soft: 900, last: 1270 },
    why: 'Snooker against Kostek. Pot a red, then a colour, then a red again. Whoever has more points at the end wins.',
    sky: { dome: true, fogDensity: 0.00014, horizon: 0x5a5a92, background: 0x4a4f86, light: { fogDensity: 0.00014, zenith: 0x0d1436, horizon: 0x8a6a96, haze: 0x5a5488, mountain: 0x20284c, cloud: 0x7a6a9a, clouds: 0.35, stars: 1, disc: 0xfff2cf, glow: 0xa8a0e0, discSize: 0.9982, ambient: 0.36, hemi: [0xffe9cc, 0x4c5a48, 0.78], sun: [0xffe2b8, 0.92], sunDir: [0.28, 0.86, -0.42] } },
    toys: [[1390, 18, 860], [-1400, 18, -820], [-1330, 18, 900]],
});
