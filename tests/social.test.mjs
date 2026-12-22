import test from 'node:test'; import assert from 'node:assert/strict';
import { register } from 'node:module';
const three = new URL('../vendor/three.module.js', import.meta.url).href;   // in the browser an import map does this
register('data:text/javascript,' + encodeURIComponent(`export const resolve = (s, c, n) => n(s === 'three' ? ${JSON.stringify(three)} : s, c)`));
const { Squall, answer, captions, WHO } = await import('../src/social.js'), { MISSIONS, RUNS, TALK, CHAPTERS } = await import('../src/missions.js');
const game = () => { const g = { save: {}, mask: true, time: 0, day: { clock: '12:00', name: 'day' }, persist() {}, phone: { note() {} } }; g.squall = new Squall(g); return g; };
test('a post gathers likes and answers, and a comment is answered', () => {
  const g = game(), q = g.squall, p = q.post('Read the table', { id: 1, tags: ['selfie', 'high'] }); for (let t = 0; t < 60; t += .1) q.tick(.1); assert.ok(p.likes > 5 && p.likes <= p.goal && p.re.length >= 2, JSON.stringify(p)); assert.ok(q.s.notes.length >= 2);
  const n = p.re.length; q.comment(p, 'thanks!'); for (let t = 0; t < 8; t += .1) q.tick(.1); assert.ok(p.re.length >= n + 2);
});
test('mask off keeps a post among friends', () => { const g = game(); g.mask = false; const p = g.squall.post('hello', null); assert.equal(p.u, '@nico.vance'); assert.ok(p.goal < 60); });
test('the feed stays small and never drops your posts first', () => { const g = game(), mine = g.squall.post('keep me', null); for (let i = 0; i < 90; i++) g.squall.put('@ferrynerd', 'x' + i); assert.equal(g.squall.s.feed.length, 40); assert.ok(g.squall.s.feed.includes(mine)); assert.ok(JSON.stringify(g.save).length < 30000); });
test('every chapter has news from people who exist, and lines to text back', () => { const g = game(); for (const m of MISSIONS) { const n = g.squall.s.seq; g.squall.chapter(m.id); assert.ok(g.squall.s.seq > n, m.name); for (const [who, t, o] of m.after || []) { assert.ok(who && t); for (const r of o || []) assert.equal(r.length, 2); } } for (const p of g.squall.s.feed) assert.ok(WHO[p.u]); assert.ok(answer('hello') && captions(null, g).length); });
test('the story is numbered in order and everyone has something to say throughout', () => { MISSIONS.forEach((m, i) => assert.equal(m.id, i + 1)); assert.equal(Object.keys(CHAPTERS).length, 3); for (const l of Object.values(TALK)) assert.equal(l.length, Math.ceil((MISSIONS.length + 1) / 2)); assert.ok(RUNS.length >= 4); });
