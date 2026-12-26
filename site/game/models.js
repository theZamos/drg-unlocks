// Hands the 3D viewer meshes, materials and textures straight from the player's own game file.
import {Pak, Cur, memo, disk} from "./files.js";
import {Shaders} from "./shader.js";
import {materials} from "./material.js";
import {skeletal, still, world, mul, inv, turn, frame0, skeleton} from "./mesh.js";

const BC = {PF_DXT1: 8, PF_DXT3: 16, PF_DXT5: 16, PF_BC4: 8, PF_BC5: 16, PF_BC7: 16}, WANT = 512;

export async function openGame(src, plan) {
  const P = await Pak.open(src), shaders = await Shaders.open(P), M = materials(P, shaders, src.size === plan.pak ? plan.shaders : null), {asset} = M;

  // the mannequin's standing pose
  const pose = memo(async () => {
    const [anim, rigA, sk] = await Promise.all(["/Game/CharacterStructure/Gear_Unarmed/TP/TP_Unarmed_Idle_A", "/Game/Character/Vanity2/Mannequin/SK_Vanity_Mannequin_Body", "/Game/CharacterStructure/Rig/3P_Dwarf_Rig_Skeleton"].map(asset));
    const f = frame0(anim), names = skeleton(sk), ann = new Map(); for (const [i, v] of f) if (i < names.length) ann.set(names[i], v);
    const rig = skeletal(rigA), place = r => r.bones.map(([n], i) => { const a = ann.get(n); return a ? [...a[1], ...a[0], 1, 1, 1] : r.pose[i]; }), h = rig.bones.findIndex(b => b[0] === "Dwarf_Head"), sock = turn(90, 0, 167.42245483398438);
    return {place, moved: mul(world(rig.bones, place(rig))[h], sock), rest: mul(world(rig.bones, rig.pose)[h], sock)};
  });
  const put = (m, x, y, z) => [m[0] * x + m[1] * y + m[2] * z + m[3], m[4] * x + m[5] * y + m[6] * z + m[7], m[8] * x + m[9] * y + m[10] * z + m[11]];
  async function posed(r) {
    const q = await pose(), n = r.pos.length / 3, out = new Float64Array(n * 3), first = r.bones[0][0], root = r.bones.some(b => b[0] === "Dwarf_Pelvis"); let one = null, mats = null;
    if (first === "Dwarf_Head_Attach") one = mul(q.moved, inv(q.rest)); else if (!root) one = q.moved; else { const a = world(r.bones, q.place(r)), b = world(r.bones, r.pose); mats = a.map((m, i) => mul(m, inv(b[i]))); }
    const head = Math.max(0, r.bones.findIndex(b => b[0] === "Dwarf_Head")), flat = r.W.every(w => w === 0);
    for (let i = 0; i < n; i++) {
      const x = r.pos[i * 3], y = r.pos[i * 3 + 1], z = r.pos[i * 3 + 2]; let p = [0, 0, 0];
      if (flat) p = put(one || mats[head], x, y, z); else { let s = 0; for (let k = 0; k < r.mi; k++) s += r.W[i * r.mi + k]; if (s > 0) for (let k = 0; k < r.mi; k++) { const w = r.W[i * r.mi + k] / s; if (!w) continue; const t = put(one || mats[r.B[i * r.mi + k]], x, y, z); p[0] += w * t[0]; p[1] += w * t[1]; p[2] += w * t[2]; } }
      out[i * 3] = -p[1]; out[i * 3 + 1] = -p[0]; out[i * 3 + 2] = p[2];
    }
    return out;
  }
  // where a named attachment point sits, in the mesh's own space
  async function socket(r, a, name) {
    const W = world(r.bones, r.pose), nb = r.bones.map(b => b[0].toLowerCase()), sk = a.find(t => t === "SkeletalMesh").Skeleton;
    for (const q of [a, await asset(sk)]) for (let i = 0; i < q.exp.length; i++) if (q.exp[i].type === "SkeletalMeshSocket") { const o = q.obj(i), b = nb.indexOf(String(o.BoneName).toLowerCase()); if (o.SocketName === name && b >= 0) return mul(W[b], turn(...(o.RelativeRotation || [0, 0, 0]), o.RelativeLocation || [0, 0, 0])); }
    const b = nb.indexOf(name.toLowerCase()); return b >= 0 ? W[b] : null;
  }
  async function mesh([path, kind, extra]) {
    const a = await asset(path); let r = kind === "static" ? still(a) : skeletal(a), {pos, uv, col, idx} = r, secs = r.secs;
    if (kind === "posed") pos = await posed(r); else { pos = pos.slice(); }
    for (const [ap, name, sc] of extra || []) { // pieces hung on a weapon
      const m = await socket(r, a, name), q = skeletal(await asset(ap)); if (!m) continue; const n0 = pos.length / 3, n1 = q.pos.length / 3, i0 = idx.length, join = (A, B, T) => { const o = new T(A.length + B.length); o.set(A); o.set(B, A.length); return o; }, w = (c, n) => c || new Uint8Array(n * 4).fill(255);
      const p = new Float64Array(n1 * 3); for (let i = 0; i < n1; i++) p.set(put(m, q.pos[i * 3] * sc[0], q.pos[i * 3 + 1] * sc[1], q.pos[i * 3 + 2] * sc[2]), i * 3);
      col = join(w(col, n0), w(q.col, n1), Uint8Array); pos = join(pos, p, Float64Array); uv = join(uv, q.uv, Float64Array); idx = join(idx, q.idx.map(i => i + n0), Uint32Array); secs = [...secs, ...q.secs.map(([s, b, t]) => [s, b + i0, t])];
    }
    if (kind !== "posed") for (let i = 1; i < pos.length; i += 3) pos[i] = -pos[i];
    return pack(pos, uv, col, idx, secs);
  }
  async function texture(path) {
    const a = await asset(path), e = a.exp.find(e => e.type === "Texture2D"), c = new Cur(a.x, e.off), o = a.props(c), end = e.off + e.size; let p = c.p; while (p < end && !(a.x[p] === 80 && a.x[p + 1] === 70 && a.x[p + 2] === 95)) p++;
    c.p = p - 16; c.p += 12; const f = c.str(); c.i32(); const l = [];
    for (let n = c.i32(); n--;) { c.i32(); const fl = c.u32(), big = fl & 0x2000; big ? c.i64() : c.i32(); const size = big ? c.i64() : c.u32(), off = c.i64(); let data = null; if (fl & 0x40) { data = a.x.subarray(c.p, c.p + size); c.p += size; } const w = c.i32(), h = c.i32(); c.i32(); l.push({w, h, size, off, data}); }
    let s = 0; l.forEach((m, i) => { if (!i || Math.max(m.w, m.h) >= WANT) s = i; });
    const bulk = disk(path) + ".ubulk", have = P.has(bulk) ? P.size(bulk) : 0, mips = await Promise.all(l.slice(s).map(async m => {
      if (!m.data) { const t = [m.off, m.off - a.hl - a.x.length, m.off - a.hl - a.x.length + 4].find(q => have && q >= 0 && q + m.size <= have); m.data = t === undefined ? a.x.subarray(m.off - a.hs, m.off - a.hs + m.size) : await P.range(bulk, t, m.size); }
      return {w: m.w, h: m.h, data: m.data};
    }));
    const cs = String(o.CompressionSettings || ""), wrap = v => ({TA_Clamp: 1, TA_Mirror: 2})[String(v || "").split("::").pop()] || 0;
    return {f, mips, srgb: !(o.SRGB === false || cs.includes("Normalmap") || cs.includes("Masks")), ax: wrap(o.AddressX), ay: wrap(o.AddressY)};
  }
  return {P, M, mesh, texture, stamp: P.stamp};
}

// Vertices with the same place, texture spot and color are shared; positions become 16-bit steps of the mesh's own box.
function pack(P, T, C, idx, secs) {
  const n = P.length / 3, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], tl = [1e9, 1e9], th = [-1e9, -1e9];
  for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) { const x = P[i * 3 + k]; if (x < lo[k]) lo[k] = x; if (x > hi[k]) hi[k] = x; } for (let k = 0; k < 2; k++) { const x = T[i * 2 + k]; if (x < tl[k]) tl[k] = x; if (x > th[k]) th[k] = x; } }
  const s = Math.max(...hi.map((x, k) => x - lo[k])) / 65535, us = [0, 1].map(k => Math.max((th[k] - tl[k]) / 65535, 1 / 4096)), ck = [0, 1, 2, 3].map(k => { if (!C) return 255; for (let i = 1; i < n; i++) if (C[i * 4 + k] !== C[k]) return -1; return C[k]; });
  const V = new DataView(new ArrayBuffer(n * 16)); for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) V.setUint16(i * 16 + k * 2, Math.round((P[i * 3 + k] - lo[k]) / s), true); for (let k = 0; k < 2; k++) V.setUint16(i * 16 + 6 + k * 2, Math.round((T[i * 2 + k] - tl[k]) / us[k]), true); if (C) for (let k = 0; k < 4; k++) if (ck[k] < 0) V.setUint8(i * 16 + 12 + k, C[i * 4 + k]); }
  return {h: {n, i: idx.length, b: +(n > 65535), o: lo, s, u: [...tl, ...us], c: ck, g: secs.map(([, a, c]) => [a, c])}, V, idx: n > 65535 ? idx : Uint16Array.from(idx)};
}

// ---- a small store in the visitor's browser, so the game file is needed only once
const NAME = "drg-models", wait = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
export class Kept {
  static async open() { const k = new Kept(); try { const r = indexedDB.open(NAME, 1); r.onupgradeneeded = () => r.result.createObjectStore("x"); k.db = await wait(r); k.info = await k.get("info"); } catch { k.db = null; } return k; }
  async get(key) { return this.db ? wait(this.db.transaction("x").objectStore("x").get(key)).catch(() => undefined) : undefined; }
  async has(key) { return this.db ? !!await wait(this.db.transaction("x").objectStore("x").getKey(key)).catch(() => undefined) : false; }
  put(key, value) { return new Promise((ok, no) => { const t = this.db.transaction("x", "readwrite"); t.objectStore("x").put(value, key); t.oncomplete = ok; t.onerror = t.onabort = () => no(t.error || new Error("no room")); }); }
  async clear() { if (this.db) { const t = this.db.transaction("x", "readwrite"); t.objectStore("x").clear(); await new Promise(r => t.oncomplete = t.onerror = r); } this.info = undefined; }
}
const zip = async (u, S) => new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(new S("deflate"))).arrayBuffer());
// meshes are kept as columns of differences, which compress well
async function shrink(m) {
  const n = m.h.n, k = m.idx.length, o = new Uint8Array(n * 14 + k * 4); let p = 0; const col = (f, c, t) => { let w = 0; for (let j = 0; j < c; j++) { const x = f(j), d = t ? x - w : x - w << 16 >> 16, z = d << 1 ^ d >> 31; w = x; o[p + j] = z; o[p + c + j] = z >> 8; if (t) o[p + 2 * c + j] = z >> 16; } p += (t ? 3 : 2) * c; };
  for (let q = 0; q < 5; q++) col(j => m.V.getUint16(j * 16 + q * 2, true), n); for (let q = 0; q < 4; q++) { for (let j = 0; j < n; j++) o[p + j] = m.V.getUint8(j * 16 + 12 + q); p += n; } col(j => m.idx[j], k, true);
  return {h: m.h, z: await zip(o.subarray(0, p), CompressionStream)};
}
async function grow({h, z}) {
  const o = await zip(z, DecompressionStream), n = h.n, k = h.i, V = new DataView(new ArrayBuffer(n * 16)), idx = h.b ? new Uint32Array(k) : new Uint16Array(k); let p = 0;
  const col = (f, c, t) => { let w = 0; for (let j = 0; j < c; j++) { const v = o[p + j] | o[p + c + j] << 8 | (t ? o[p + 2 * c + j] << 16 : 0); w += v >>> 1 ^ -(v & 1); if (!t) w &= 65535; f(j, w); } p += (t ? 3 : 2) * c; };
  for (let q = 0; q < 5; q++) col((j, x) => V.setUint16(j * 16 + q * 2, x, true), n); for (let q = 0; q < 4; q++) { for (let j = 0; j < n; j++) V.setUint8(j * 16 + 12 + q, o[p + j]); p += n; } col((j, x) => { idx[j] = x; }, k, true);
  return {h, V, idx};
}

// What scene.js asks for: meshes, materials and textures by number, from the kept copy or from the game file.
export function provider(plan, game, kept) {
  const I = {...plan, H: [], mats: [], tx: []}, src = [], tabs = [], pics = new Map(), jobs = new Map();
  const once = (k, f) => { if (!jobs.has(k)) { const r = f(); jobs.set(k, r); r.catch(() => jobs.delete(k)); } return jobs.get(k); };
  const from = async (key, make, inn = x => x) => { const k = await kept.get(key); if (k) return inn(k); if (!game) throw new Error("need file"); return make(); };
  const meshKey = i => "m:" + JSON.stringify(plan.H[i]), tex = p => { p = (p || "").split(".")[0]; if (!p || p.includes("T_transparent8x8")) return -1; if (!pics.has(p)) { pics.set(p, I.tx.length); I.tx.push(p); } return pics.get(p); };
  const raw = p => from("a:" + p, () => game.M.material(p)), ink = async n => from("k:" + n, () => game.M.compiled(plan.mats[plan.ruddy], plan.tats[n]));
  return {
    I, src, tabs,
    attach(S) { S.setMaterials(I.mats, src, tabs); this.S = S; },
    need: i => once("m" + i, async () => { const m = await from(meshKey(i), () => game.mesh(plan.H[i]), grow); I.H[i] = m.h; jobs.delete("m" + i); return m; }),
    mat: i => once("a" + i, async () => {
      const m = await raw(plan.mats[i]); if (!m.src) { I.mats[i] = m; return; }
      let k = src.indexOf(m.src); if (k < 0) { k = src.push(m.src) - 1; tabs.push([]); } tabs[k].push(m.M); I.mats[i] = [k, tabs[k].length - 1, m.T.map(tex)];
    }),
    tat: n => once("k" + n, async () => { const [a, b] = await Promise.all([raw(plan.mats[plan.ruddy]), ink(n)]), M = [], T = []; b.M.forEach((x, i) => { if (x !== a.M[i]) M.push([i >> 2, i & 3, x]); }); b.T.forEach((t, i) => { if (t !== a.T[i]) T.push([i, tex(t)]); }); return {M, T}; }),
    pic: i => from("t:" + I.tx[i], () => game.texture(I.tx[i])),
    // copies everything the items need into the browser; stop() ends it early
    async keep(step) {
      const mats = [...new Set(plan.mats)].filter(Boolean), tats = Object.keys(plan.tats), n = plan.H.length + mats.length + tats.length, T = new Set(); let k = 0, last = 0; const tick = async () => { k++; if (performance.now() - last > 40) { step(k / n); await new Promise(r => setTimeout(r)); last = performance.now(); } };
      const save = async (key, make) => { const h = await kept.get(key); if (h) return h; const v = await make(); await kept.put(key, v); return v; };
      for (const p of mats) { const m = await save("a:" + p, () => game.M.material(p)); m.T?.forEach(t => t && T.add(t)); await tick(); }
      for (const t of tats) { const m = await save("k:" + t, () => game.M.compiled(plan.mats[plan.ruddy], plan.tats[t])); m.T.forEach(t => t && T.add(t)); await tick(); }
      for (const t of T) if (!t.includes("T_transparent8x8")) await save("t:" + t, async () => { const x = await game.texture(t); x.mips = x.mips.map(m => ({...m, data: m.data.slice()})); return x; });
      for (let i = 0; i < plan.H.length; i++) { await save(meshKey(i), async () => shrink(await game.mesh(plan.H[i]))); await tick(); }
      kept.info = {done: true, version: plan.version, meshes: plan.H.length}; await kept.put("info", kept.info);
    },
  };
}
export async function fromFile(file, plan) {
  if (!file) return null; const size = file.size;
  return openGame({size, read: async (o, n) => { const b = await file.slice(o, o + n).arrayBuffer(); if (b.byteLength !== n) throw new Error("the file ends early"); return new Uint8Array(b); }}, plan);
}
