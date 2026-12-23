// The web game makes every sound from arithmetic when it starts. Here they are made once and written down. usage: sounds.mjs <out folder>
import { recipes } from '../../src/foley.js'; import { writeFileSync } from 'node:fs';
const C = recipes(24000), N = { shot: 6, splat: 4, release: 3, payout: 1, grab: 4, jump: 1, cloth: 3, sling: 1, taut: 1, creak: 4, whoosh: 3, swish: 2, mantle: 1, splash: 1, rub: 1, zip: 1, 'step-concrete': 6, 'step-gravel': 5, 'step-metal': 4 }, parts = [], T = []; let o = 0;
const put = (k, x, lp) => { const b = Buffer.alloc(x.length * 2); for (let i = 0; i < x.length; i++) b.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(x[i] * 32767))), i * 2); parts.push(b); T.push(`${k} ${o} ${x.length} ${lp}`); o += b.length; };
for (const [k, n] of Object.entries(N)) if (C.take[k]) for (let i = 0; i < n; i++) put(k, C.take[k](), 0); else console.log('no recipe for', k); for (const k of ['city', 'air', 'gust', 'flap']) put(k, C.loop[k](), 1);
writeFileSync(process.argv[2] + '/sounds.bin', Buffer.concat(parts)); writeFileSync(process.argv[2] + '/sounds.txt', T.join('\n') + '\n'); console.log(T.length, 'sounds,', (o / 1e6).toFixed(1), 'MB');
