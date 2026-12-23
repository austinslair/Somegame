import { volume, weather } from './cloud-noise.js';
const w = weather(), v = volume(); postMessage({ w, v }, [w.buffer, v.buffer]);
