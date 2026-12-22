import { sweep, toHalf } from './shadow.js';
let R; onmessage = e => { if (e.data.raster) { R = e.data.raster; return; } const t = toHalf(sweep(R, ...e.data.sun)); postMessage(t, [t.buffer]); };
