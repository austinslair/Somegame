import { recipes } from './foley.js';
let C; onmessage = e => { if (e.data.sr) { C = recipes(e.data.sr); return; } const x = C.take[e.data.k](); postMessage({ k: e.data.k, x }, [x.buffer]); };
