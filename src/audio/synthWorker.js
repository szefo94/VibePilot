/** Renders instrument samples off the main thread: { name, midi } in, { name, midi, rate, data } out (src/audio/samples.js). */
import { render } from './synth.js';

self.onmessage = e => {
    const { name, midi } = e.data, { rate, data } = render(name, midi);
    self.postMessage({ name, midi, rate, data }, [data.buffer]);
};
