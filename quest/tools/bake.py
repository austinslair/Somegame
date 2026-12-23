#!/usr/bin/env python3
"""Runs the web game once and writes down everything the Quest version draws: shapes, shaders, pictures, colliders and lists.
usage: bake.py <url of the game> <output folder>"""
import sys, base64, zlib
from playwright.sync_api import sync_playwright
URL, OUT = sys.argv[1], sys.argv[2]
JS = r"""
async () => {
  const G = game, R = G.renderer, gl = R.getContext(), T = await import('three'), SH = await import('./src/shading.js'), { U } = SH, wait = ms => new Promise(r => setTimeout(r, ms));
  R.setAnimationLoop(null); G.story.stop(); G.hero.vr = true; G.view.quality(0); G.day.minutes = 0;
  for (let k = 0; k < 200 && (U.uDet.value.image.width < 8 || !G.clouds.m); k++) await wait(200);
  const V = G.view, C = G.city, S = G.scene, txt = [], bin = { geo: { p: [], n: 0 }, tex: { p: [], n: 0 }, dat: { p: [], n: 0 } }; const put = (a, k = 'geo') => { const u = new Uint8Array(a.buffer, a.byteOffset, a.byteLength), pad = (16 - u.length % 16) % 16, B = bin[k], o = B.n; B.p.push(u); if (pad) B.p.push(new Uint8Array(pad)); B.n += u.length + pad; return [o, u.length]; };   // geo goes to the graphics chip whole, tex picture by picture, dat stays with the processor
  const fix = new Map(), data = (name, arr, w = 1) => { const a = arr instanceof Array ? new Float32Array(arr) : arr, [o, n] = put(a, 'dat'); txt.push(`D ${name} ${o} ${a.length} ${w} ${a.constructor === Float32Array ? 'f' : a.constructor === Uint16Array ? 'h' : a.constructor === Uint8Array ? 'b' : 'i'}`); };
  // ---- textures
  const tex = new Map(), F16 = T.HalfFloatType; const texture = t => { if (!t || t.isRenderTargetTexture) return -1; if (tex.has(t)) return tex.get(t); const id = tex.size; tex.set(t, id); let im = t.image, d = im.data, w = im.width, h = im.height, dep = im.depth || 1, kind = t.isDataArrayTexture ? 'array' : t.isData3DTexture ? '3d' : '2d', f = t.format === T.RedFormat ? 1 : t.format === T.RGFormat ? 2 : 4; if (!d) { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.drawImage(im, 0, 0); d = new Uint8Array(x.getImageData(0, 0, w, h).data.buffer); if (t.flipY) { const o = new Uint8Array(d.length), r = w * 4; for (let y = 0; y < h; y++) o.set(d.subarray(y * r, y * r + r), (h - 1 - y) * r); d = o; } }
    const mip = t.minFilter !== T.LinearFilter && t.minFilter !== T.NearestFilter ? 1 : 0, near = t.magFilter === T.NearestFilter ? 1 : 0, [o, n] = put(d, 'tex'); txt.push(`T ${id} ${kind} ${w} ${h} ${dep} ${f} ${t.colorSpace === T.SRGBColorSpace ? 1 : 0} ${t.wrapS === T.RepeatWrapping ? 1 : 0} ${mip} ${near} ${t.anisotropy || 1} ${o} ${n}`); return id; };
  // ---- programs and materials
  const prog = new Map(), mats = new Map(), rt = new T.WebGLRenderTarget(16, 16); const enc = new TextEncoder();
  const material = (m, o) => { const key = m.uuid + (o.isInstancedMesh ? 'I' : '') + (o.instanceColor ? 'C' : ''); if (mats.has(key)) return mats.get(key);
    const sc = new T.Scene(), was = o.parent; const c = o.isPoints ? new T.Points(o.geometry, m) : o.isInstancedMesh ? Object.assign(new T.InstancedMesh(o.geometry, m, 1), { instanceColor: o.instanceColor }) : new T.Mesh(o.geometry, m); c.frustumCulled = false; sc.add(c); R.compile(sc, G.camera);
    const p = R.properties.get(m).currentProgram.program, [a, b] = gl.getAttachedShaders(p).map(s => gl.getShaderSource(s)), vs = /gl_Position/.test(a) ? a : b, fs = vs === a ? b : a, pk = vs + fs; if (!prog.has(pk)) { const id = prog.size; prog.set(pk, id); const v = put(enc.encode(vs), 'dat'), f = put(enc.encode(fs), 'dat'); txt.push(`P ${id} ${v[0]} ${v[1]} ${f[0]} ${f[1]}`); }
    const id = mats.size; mats.set(key, id); const un = []; for (const [k, u] of Object.entries(m.uniforms || {})) { if (U[k] === u) { continue; } const v = u.value; if (v === null || v === undefined) continue; if (v.isTexture) { un.push(`t ${k} ${texture(v)}`); continue; } const flat = [], push = q => { if (typeof q === 'number') flat.push(q); else if (typeof q === 'boolean') flat.push(+q); else if (q.isColor) flat.push(q.r, q.g, q.b); else if (q.elements) flat.push(...q.elements); else if (q.isQuaternion || q.isVector4) flat.push(q.x, q.y, q.z, q.w); else if (q.isVector3) flat.push(q.x, q.y, q.z); else if (q.isVector2) flat.push(q.x, q.y); else for (const e of q) push(e); }; push(v); const n = Array.isArray(v) ? v.length : 1; un.push(`f ${k} ${flat.length / n} ${n} ${flat.map(x => +x.toPrecision(7)).join(' ')}`); }
    const bl = m.blending === T.AdditiveBlending ? 1 : m.blending === T.CustomBlending ? 2 : 0; txt.push(`M ${id} ${prog.get(pk)} ${m.side === T.DoubleSide ? 2 : m.side === T.BackSide ? 1 : 0} ${m.transparent ? 1 : 0} ${m.depthWrite ? 1 : 0} ${m.depthTest ? 1 : 0} ${bl} ${m.blendSrc || 0} ${m.blendDst || 0} ${un.length}`); for (const u of un) txt.push('u ' + u); return id; };
  // ---- shapes: normals in four bytes, small numbers in halves
  const half = T.DataUtils.toHalfFloat, bufs = new Map(), geos = new Map(); const LOC = { position: 0, normal: 1, slot: 2, uv: 3, iPos: 9, iSize: 10, iCol: 11, iSty: 12, iA: 9, iB: 10, bone: 11, bind: 9, ao: 10, fing: 9, col: 9, knd: 10, iR: 9, iK: 9, rest: 9, size: 9, dim: 9, aP: 9, aV: 10, aK: 11 };
  const attr = (name, a) => { if (a.isInterleavedBufferAttribute) { const b = a.data; let q = bufs.get(b); if (!q) bufs.set(b, q = put(b.array)); return [LOC[name], a.itemSize, 'f', b.stride * 4, a.offset * 4 + q[0], q[1], 1]; }
    const inst = a.isInstancedBufferAttribute ? 1 : 0; let q = bufs.get(a.array); if (!q) { const s = a.array, n = a.count, w = a.itemSize; if (name === 'normal') { const o = new Int8Array(n * 4); for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) o[i * 4 + k] = Math.round(Math.max(-1, Math.min(1, s[i * w + k])) * 127); q = [...put(o), 'n', 4, 4]; } else if (!inst && ['slot', 'fing', 'knd', 'ao', 'col', 'bone', 'uv'].includes(name)) { const W = w === 1 ? 2 : w === 3 ? 4 : w, o = new Uint16Array(n * W); for (let i = 0; i < n; i++) for (let k = 0; k < w; k++) o[i * W + k] = half(s[i * w + k]); q = [...put(o), 'h', W * 2, w]; } else q = [...put(s instanceof Float32Array ? s : new Float32Array(s)), 'f', w * 4, w]; bufs.set(a.array, q); } return [LOC[name], name === 'normal' ? 3 : q[4], q[2], q[3], q[0], q[1], inst]; };
  const geometry = g => { if (geos.has(g)) return geos.get(g); const id = geos.size; geos.set(g, id); const L = []; for (const [k, a] of Object.entries(g.attributes)) { if (LOC[k] === undefined) { L.miss = k; continue; } L.push(attr(k, a).join(' ')); } let ix = '- 0 0'; if (g.index) { let q = bufs.get(g.index.array); if (!q) bufs.set(g.index.array, q = put(g.index.array)); ix = `${g.index.array instanceof Uint32Array ? 'I' : 'H'} ${q[0]} ${g.index.count}`; } txt.push(`G ${id} ${ix} ${g.attributes.position.count} ${L.length} ${L.join(' ')}`); return id; };
  S.updateMatrixWorld(true); const used = new Set(), sph = new T.Sphere(), N = x => +(x ?? 0).toPrecision(8);
  // one thing to draw. tag says who decides whether it is drawn, and the numbers after it are theirs
  const obj = (tag, o, ...num) => { if (!o || !o.geometry || !o.material || !o.material.isShaderMaterial) return; used.add(o); const g = o.geometry; let im = [0, 0], ic = [0, 0]; if (o.isInstancedMesh) { im = put(o.instanceMatrix.array); if (o.instanceColor) ic = put(o.instanceColor.array); } if (!g.boundingSphere) g.computeBoundingSphere(); if (o.isInstancedMesh && o.boundingSphere) sph.copy(o.boundingSphere); else sph.copy(g.boundingSphere); if (o.isInstancedMesh && !o.boundingSphere && o.count && o.frustumCulled) { o.computeBoundingSphere(); sph.copy(o.boundingSphere); } sph.applyMatrix4(o.matrixWorld); const n = o.isInstancedMesh ? o.instanceMatrix.count : g.isInstancedBufferGeometry ? (Object.values(g.attributes).find(a => a.isInstancedBufferAttribute || a.data?.isInstancedInterleavedBuffer) || { count: 1 }).count : 1;
    txt.push(`O ${tag} ${material(o.material, o)} ${geometry(g)} ${o.isPoints ? 'p' : 't'} ${o.renderOrder} ${o.isInstancedMesh ? 2 : g.isInstancedBufferGeometry ? 1 : 0} ${n} ${im[0]} ${ic[1] ? ic[0] : -1} ${o.matrixWorld.elements.map(N).join(' ')} ${[sph.center.x, sph.center.y, sph.center.z, sph.radius].map(x => isFinite(x) ? N(x) : -1).join(' ')} ${num.length} ${num.map(N).join(' ')}`); };
  const tree = (tag, r, ...num) => r?.traverse(o => { if (o.geometry && !used.has(o) && o.visible) obj(tag, o, ...num); });
  G.day.set('day'); for (let k = 0; k < 6; k++) V.update({ x: 180, y: 1, z: 1465 }, .5, { x: 0, y: 0, z: 1 });
  for (const c of V.chunks) { obj('main', c.main, c.x, c.z); obj('tanks', c.tanks, c.x, c.z); obj('halo', c.halo, c.x, c.z); if (c.bikes) c.bikes.children.forEach(o => obj('bike', o, c.bikes.userData.x, c.bikes.userData.z)); }
  for (const c of V.fine) { obj(c.near ? 'near' : 'tree', c.m[0], c.x, c.z); if (c.bit) obj('bit', c.bit, c.x, c.z); if (c.dark) (c.dark.geometry ? obj('dark', c.dark, c.x, c.z) : c.dark.children.forEach(o => obj('dark', o, c.x, c.z))); }
  V.pools.forEach((q, k) => { obj('pool', q.im, k, 0, q.R, q.n); if (q.fm) obj('pool', q.fm, k, 1, q.R, q.n); data('pool' + k, q.all.flat(), 4); });
  V.fronts.forEach((f, k) => { obj('front', f.im, k, 0, f.n, f.D); if (f.also) obj('front', f.also, k, 1, f.n, f.D); const c = new T.Color(); data('front' + k, f.all.flatMap(([x, z, s, w, col, yaw]) => { c.set(col); return [x, z, yaw ?? (s > 0 ? 0 : Math.PI), w, c.r, c.g, c.b]; }), 7); });
  V.lods.forEach((l, k) => { const kind = l === V.walkers.userData.lod ? 2 : G.view.bridge.cars.children.includes(l.m) ? 1 : 0, at = [[l.m, 0], [l.f, 1], [l.h, 2], [l.t, 3], [l.u, 4]]; for (const [m, j] of at) if (m) obj('lod', m, k, j, kind, l.max, m === l.h ? l.h.userData.n : 0); data('lod' + k, l.set.map(o => o.slice(0, 6)).flat(), 6); });
  V.cars.children.forEach((m, i) => { if (!used.has(m)) obj('shade', m, 0, m.geometry.instanceCount); }); V.bridge.cars.children.forEach(m => { if (!used.has(m)) obj('shade', m, 1, m.geometry.instanceCount); });
  V.still.forEach((s, k) => { [s.h, s.m, s.g, s.f, s.dm].forEach((m, j) => obj('still', m, k, j, s.n)); }); data('parked', C.parked.flatMap(c => c.slice(0, 5)), 5);
  V.bridge.bays.forEach((t, k) => t.forEach((m, f) => obj('bay', m, k, f)));
  G.homes.forEach((g, i) => g.children.forEach((o, j) => { o.visible = true; const c = o.geometry.boundingSphere; obj('home', o, i, j, g.children.length, c ? c.center.x : 0, c ? c.center.y : 0, c ? c.center.z : 0, c ? c.radius : 0); }));
  for (const h of C.halls || []) { h.visible = true; tree('hall', h, h.position.x, h.position.z); } for (const m of C.markMeshes || []) { m.visible = true; tree('mark', m, m.position.x, m.position.z); }
  V.keep.visible = V.keep1.visible = false; obj('keep', V.keep, 0); obj('keep', V.keep1, 1); data('people', C.people.flatMap(q => q.slice(0, 4)), 4);
  for (const m of V.group.children) if (m.geometry && !used.has(m)) obj('world', m, m.frustumCulled ? 1 : 0);
  for (const s of Object.values(G.props.sites)) { s.n.visible = true; tree('prop', s.n, s.x, s.z); }
  // doors and windows in their moving pieces, and the loose things
  G.doors.forEach((D, i) => { for (const m of D.m.children) obj('door', m, i, m === D.lev ? 1 : m === D.turn ? 2 : m === D.bar ? 3 : 0); }); G.win.forEach((w, i) => { if (w.sash) w.mesh.traverse(m => { if (m.isMesh) obj('sash', m, i, m === w.mesh.userData.arm ? 1 : 0); }); else w.leaf.forEach((l, s) => l.traverse(m => { if (m.isMesh) obj('leaf', m, i, s); })); });
  data('doors', C.doors.flatMap(d => [d.x0, d.x1, d.y0, d.y1, d.z, d.o]), 6); data('windows', C.windows.flatMap(d => [d.x0, d.x1, d.y0, d.y1, d.z, d.sash ? 1 : 0, d.o]), 7);
  { const K = ['crate', 'barrel', 'bin', 'cone', 'ball', 'tyre', 'web', 'web2']; K.forEach((k, i) => obj('loose', G.looseM[k], i)); data('loose', C.loose.flatMap(([k, x, z, y = 0, a = 0]) => [K.indexOf(k), x, z, y, a]), 5); }
  const near = [...(G.fixed || []), ...(G.famCar || []), ...S.children.slice(75, 98).filter(o => o.isMesh)]; for (const m of near) if (m && m.isObject3D) tree('close', m); for (const m of [...(G.folk || []), G.teo]) tree('folk', m);
  // hands, webs, light in the air: moved by the game itself
  G.vr.hands.forEach((h, i) => { h.gl.geometry = G.hero.gloveG[i]; h.gl.material = G.hero.gloveM[i]; obj('glove', h.gl, i); }); /* a left and a right one, each with its own fingers */ obj('web', G.rope[0].mesh); obj('threads', G.bits.mesh); obj('aim', G.vr.hands[0].aim); obj('shafts', G.rays.shafts); obj('burst', G.rays.burst); obj('dust', G.air.dust);
  { const m = G.clouds.quad; m.material = G.clouds.m; obj('cloudm', m); m.material = G.clouds.sm; obj('cloudb', m); }
  for (const k of ['uDet', 'uNz', 'uWx', 'uCells', 'uMoon', 'uSwell']) txt.push(`W ${k} ${texture(U[k].value)}`);
  { const H = G.hero, PE = await import('./src/people.js'); H.wings({ state: 'glide', vel: { x: 0, y: 0, z: 0 } }, .05); obj('skin', H.skin); H.wing.forEach((m, i) => obj('wing', m, i)); data('unbind', PE.UNBIND.flatMap(m => [...m.elements]), 16); }
  // solid things, and the map the shadows are swept from
  data('cb', C.cb); const r = C.raster(); data('raster', r.H, r.w); txt.push(`N raster ${r.w} ${r.h} ${r.c} ${r.x0} ${r.z0}`);
  { const LP = (await import('./src/city.js')).landPolygons; txt.push(`N land ${LP.length}`); LP.forEach((p, i) => data('land' + i, p.flat(), 2)); } data('glows', C.glows.flatMap(q => q.slice(0, 4)), 4); data('awnings', C.awnings.flatMap(a => a.slice(0, 4)), 4);
  txt.push(`N globals ${Object.keys(U).length}`);
  // what is left out, for whoever runs this
  const left = []; S.traverse(o => { if (o.geometry && !used.has(o) && !o.material?.isMeshBasicMaterial) left.push((o.parent?.children.indexOf(o)) + ':' + Object.keys(o.geometry.attributes).join()); });
window.BAKE = {}; for (const [k, B] of Object.entries(bin)) { const all = new Uint8Array(B.n); let o = 0; for (const p of B.p) { all.set(p, o); o += p.length; } BAKE[k] = all; } return { txt: txt.join('\n') + '\n', size: { geo: bin.geo.n, tex: bin.tex.n, dat: bin.dat.n }, left: left.length, n: { prog: prog.size, mat: mats.size, geo: geos.size, tex: tex.size } };
}
"""
with sync_playwright() as p:
    b = p.chromium.launch(args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
    g = b.new_page(viewport={"width": 640, "height": 480}); g.on("pageerror", lambda e: print("page error", e, e.stack[:600]))
    g.route("**/fonts.g*/**", lambda r: r.abort()); g.goto(URL); g.wait_for_function("window.game&&game.air&&game.rays&&game.clouds.m", timeout=180000)
    r = g.evaluate(JS); print(r["n"], {k: round(v / 1e6, 1) for k, v in r["size"].items()}, "MB, left out:", r["left"])
    for k, n in r["size"].items():
        with open(f"{OUT}/{k}.bin", "wb") as f:
            step = 24 << 20
            for o in range(0, n, step): f.write(base64.b64decode(g.evaluate("""([k,a,b])=>{const u=BAKE[k].subarray(a,b);let s='';for(let i=0;i<u.length;i+=32766)s+=btoa(String.fromCharCode.apply(null,u.subarray(i,Math.min(u.length,i+32766))));return s}""", [k, o, min(n, o + step)])))
    open(OUT + "/world.txt", "w").write(r["txt"]); b.close()
