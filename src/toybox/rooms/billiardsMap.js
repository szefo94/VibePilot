/** Pressed billiards as data: a farmyard on a golden evening, with a table for eight-ball mown into the grass before the red barn. The rest is in cuePlace.js. */
import { cueMap } from './cuePlace.js';

export const BILLIARDS_MAP = cueMap({
    id: 'toybox-billiards', kind: 'pool', target: 300, caps: { soft: 420, last: 600 },
    why: 'Eight-ball against Kostek. Pot all the balls of your group, and the black 8 after them. Your tank is the cue.',
    sky: { dome: true, fogDensity: 0.00016, horizon: 0xe8cda0, background: 0xe8cda0, light: { fogDensity: 0.00016, zenith: 0x4f86c0, horizon: 0xe8cda0, haze: 0xd8ae7c, mountain: 0x8b9a72, cloud: 0xffeccb, clouds: 0.6, stars: 0, disc: 0xfff0c4, glow: 0xffc06a, discSize: 0.9994, ambient: 0.27, hemi: [0xfff3e0, 0x9a8458, 0.56], sun: [0xffe9c4, 1.0], sunDir: [-0.5, 0.72, -0.44] } },
    toys: [[-1290, 18, 820], [1300, 18, -760], [1180, 18, 880]],
});
