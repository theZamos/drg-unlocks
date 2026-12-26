// Cooked Unreal 4.27 meshes: positions, texture coordinates, painted colors, triangles and sections of the most detailed level.
import {Cur} from "./files.js";
const u32at = (v, p) => v.getUint32(p, true), i32at = (v, p) => v.getInt32(p, true);
const half = h => { const s = h >> 15 ? -1 : 1, e = h >> 10 & 31, m = h & 1023; return e === 0 ? s * m * 2 ** -24 : e === 31 ? (m ? 0 : s * 65504) : s * (1 + m / 1024) * 2 ** (e - 15); };
const bulk = c => { const es = c.i32(), n = c.i32(), len = es * n; if (len < 0 || len > c.b.length - c.p) throw new Error("mesh buffer"); const d = new DataView(c.b.buffer, c.b.byteOffset + c.p, len); c.p += len; return [es, n, d]; };
function positions(c) { c.i32(); const n = c.i32(), [, , d] = bulk(c), P = new Float64Array(n * 3); for (let i = 0; i < n * 3; i++) P[i] = d.getFloat32(i * 4, true); return P; }
function coords(c) { // tangents are skipped: surfaces are lit flat
  c.p += 2; const nt = c.i32(), n = c.i32(), full = c.i32(); c.i32(); bulk(c); const [, , d] = bulk(c), st = nt * (full ? 8 : 4), T = new Float64Array(n * 2);
  for (let i = 0; i < n; i++) for (let k = 0; k < 2; k++) { const x = full ? d.getFloat32(i * st + k * 4, true) : half(d.getUint16(i * st + k * 2, true)); T[i * 2 + k] = Number.isFinite(x) ? x : 0; }
  return T;
}
const bgra = (b, p, n) => { const o = new Uint8Array(n * 4); for (let i = 0; i < n * 4; i += 4) { o[i] = b[p + i + 2]; o[i + 1] = b[p + i + 1]; o[i + 2] = b[p + i]; o[i + 3] = b[p + i + 3]; } return o; };

export function skeletal(a) {
  const e = a.exp.find(e => e.type === "SkeletalMesh"), c = new Cur(a.x, e.off), props = a.props(c), x = a.x, V = c.v, end = e.off + e.size;
  if (c.i32()) c.p += 16; c.p += 30; const mats = [];
  for (let n = c.i32(); n--;) { const m = a.ref(c.i32()), s = a.fn(c); if (c.i32()) a.fn(c); c.p += 24; mats.push([m, s]); }
  const bones = [], pose = []; for (let n = c.i32(); n--;) bones.push([a.fn(c), c.i32()]); for (let n = c.i32(); n--;) pose.push(c.floats(10)); for (let n = c.i32(); n--;) { a.fn(c); c.i32(); }
  c.i32(); c.i32(); c.p += 10; { const n = c.i32(); c.p += 2 * n; } c.i32(); const start = c.p;
  let best = -1; // the triangle buffer, followed by the position buffer, marks the end of the section list
  for (let q = start; q < end - 40; q++) {
    const s = x[q]; if (s !== 2 && s !== 4 || x[q + 1] !== s || x[q + 2] || x[q + 3] || x[q + 4]) continue;
    const n = i32at(V, q + 5), r = q + 9 + n * s; if (n > 0 && n % 3 === 0 && r + 16 < end && i32at(V, r) === 12 && i32at(V, r + 8) === 12 && i32at(V, r + 4) === i32at(V, r + 12) && i32at(V, r + 4) > 0) { best = q; break; }
  }
  if (best < 0) throw new Error("no triangles");
  c.p = best + 1; const [es, ni, id] = bulk(c), idx = new Uint32Array(ni); for (let i = 0; i < ni; i++) idx[i] = es === 2 ? id.getUint16(i * 2, true) : id.getUint32(i * 4, true);
  const pos = positions(c), uv = coords(c), N = pos.length / 3, tot = ni / 3, secs = [], maps = []; let vsum = 0, need = 0;
  const layout = (q, mode) => {
    const b0 = u32at(V, q + 4), t0 = u32at(V, q + 8); let vmax = 0; for (let i = b0; i < Math.min(ni, b0 + 3 * t0); i++) if (idx[i] >= vmax) vmax = idx[i] + 1;
    for (const skip of [13, 12, 9, 8]) {
      const z = q + 12 + skip; if (z + 12 > best) return null; const bv = u32at(V, z), cl = i32at(V, z + 4);
      if (cl < 0 || cl > 200000 || (mode === 0 ? bv !== vsum : bv > N)) continue;
      for (const cs of cl ? [64, 60, 52] : [0]) {
        const y = z + 8 + cl * cs; if (y + 8 > best) continue; const nb = i32at(V, y); if (nb <= 0 || nb > 256 || y + 12 + 2 * nb > best) continue;
        const bm = []; for (let i = 0; i < nb; i++) bm.push(V.getUint16(y + 4 + i * 2, true)); const nv = i32at(V, y + 4 + 2 * nb), mi = i32at(V, y + 8 + 2 * nb);
        if (Math.max(...bm) < bones.length && (mode === 0 ? bv + nv === vmax : mode === 1 ? vmax <= bv + nv && bv + nv <= N : nv > 0 && nv <= N - bv) && mi > 0 && mi <= 12) return [bv, nv, bm, y + 12 + 2 * nb];
      }
    }
    return null;
  };
  for (let p = start; need < tot && p < best - 12;) {
    const m = V.getUint16(p + 2, true), b = u32at(V, p + 4), t = u32at(V, p + 8);
    if (b === need * 3 && t > 0 && t <= tot - need && m < Math.max(1, mats.length) && x[p] < 8 && x[p + 1] < 8) { const f = layout(p, 0) || layout(p, 1) || layout(p, 2); if (f) { secs.push([m, b, t]); maps.push(f); vsum = f[0] + f[1]; need += t; p = f[3]; continue; } }
    p++;
  }
  const rest = c.p; c.p += 2; const vary = c.i32(), mi = c.i32(); c.i32(); c.i32(); const b16 = c.i32(), [, , wd] = bulk(c), W = new Float64Array(N * mi), B = new Uint16Array(N * mi);
  if (!vary) {
    const st = mi * (b16 ? 3 : 2); for (let i = 0; i < N; i++) for (let k = 0; k < mi; k++) { B[i * mi + k] = b16 ? wd.getUint16(i * st + k * 2, true) : wd.getUint8(i * st + k); W[i * mi + k] = wd.getUint8(i * st + st - mi + k); }
    for (const [bv, nv, bm] of maps) for (let i = bv * mi; i < (bv + nv) * mi; i++) B[i] = bm[Math.min(B[i], bm.length - 1)];
  }
  let col = null; if (props.bHasVertexColors) for (let z = rest; z < end - 16; z++) if (i32at(V, z) === 4 && i32at(V, z + 4) === N && i32at(V, z + 8) === 4 && i32at(V, z + 12) === N) { col = bgra(x, z + 16, N); break; }
  return {mats, idx, pos, uv, col, secs, bones, pose, W, B, mi};
}

export function still(a) { // a static mesh
  const e = a.exp.find(e => e.type === "StaticMesh"), c = new Cur(a.x, e.off), props = a.props(c), V = c.v, x = a.x, end = e.off + e.size, mats = (props.StaticMaterials || []).map(m => [m.MaterialInterface || "", m.MaterialSlotName]);
  let q = c.p; while (q < end - 40 && !(i32at(V, q) === 12 && i32at(V, q + 8) === 12 && i32at(V, q + 4) === i32at(V, q + 12) && i32at(V, q + 4) > 2)) q++;
  c.p = q; const pos = positions(c), uv = coords(c), N = pos.length / 3; c.p += 2; c.i32(); let col = null; if (c.i32()) { const es = c.i32(), n = c.i32(); col = bgra(x, c.p, n); c.p += es * n; }
  let idx = null; for (let z = c.p; z < c.p + 64 && !idx; z++) {
    const b32 = i32at(V, z), n = i32at(V, z + 8); if (b32 !== 0 && b32 !== 1 || i32at(V, z + 4) !== 1 || n <= 5 || z + 12 + n > end) continue;
    const w = b32 ? 4 : 2, k = Math.floor(n / w); if (k % 3) continue; const t = new Uint32Array(k); let mx = 0; for (let i = 0; i < k; i++) { t[i] = w === 4 ? u32at(V, z + 12 + i * 4) : V.getUint16(z + 12 + i * 2, true); if (t[i] > mx) mx = t[i]; } if (mx < N) idx = t;
  }
  const tot = idx.length / 3; let secs = null;
  for (let z = Math.max(0, q - 600); z < q - 20 && !secs; z++) {
    const n = i32at(V, z); if (n <= 0 || n > 16) continue;
    for (const w of [9, 8, 7]) {
      if (z + 4 + n * w * 4 > q + 4) continue; let at = 0, ok = true; const l = [];
      for (let k = 0; k < n && ok; k++) { const o = z + 4 + k * w * 4, m = i32at(V, o), b = i32at(V, o + 4), t = i32at(V, o + 8), lo = i32at(V, o + 12), hi = i32at(V, o + 16); ok = m >= 0 && m < Math.max(1, mats.length) && lo >= 0 && lo <= hi && hi < N && b === at && t > 0; at += t * 3; l.push([m, b, t]); }
      if (ok && at === tot * 3) { secs = l; break; }
    }
  }
  return {mats, idx, pos, uv, col, secs: secs || [[0, 0, tot]]};
}

// 4x4 matrices, row by row
export const mul = (a, b) => { const r = new Float64Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) r[i * 4 + j] = a[i * 4] * b[j] + a[i * 4 + 1] * b[4 + j] + a[i * 4 + 2] * b[8 + j] + a[i * 4 + 3] * b[12 + j]; return r; };
export function inv(m) { const a = []; for (let i = 0; i < 4; i++) a.push([...m.slice(i * 4, i * 4 + 4), +(i === 0), +(i === 1), +(i === 2), +(i === 3)]); for (let i = 0; i < 4; i++) { let p = i; for (let j = i + 1; j < 4; j++) if (Math.abs(a[j][i]) > Math.abs(a[p][i])) p = j; [a[i], a[p]] = [a[p], a[i]]; const d = a[i][i]; for (let k = 0; k < 8; k++) a[i][k] /= d; for (let j = 0; j < 4; j++) if (j !== i) { const f = a[j][i]; if (f) for (let k = 0; k < 8; k++) a[j][k] -= f * a[i][k]; } } return Float64Array.from(a.flatMap(r => r.slice(4))); }
const mat = ([x, y, z, w, tx, ty, tz, a = 1, b = 1, c = 1]) => Float64Array.of((1 - 2 * (y * y + z * z)) * a, 2 * (x * y - z * w) * b, 2 * (x * z + y * w) * c, tx, 2 * (x * y + z * w) * a, (1 - 2 * (x * x + z * z)) * b, 2 * (y * z - x * w) * c, ty, 2 * (x * z - y * w) * a, 2 * (y * z + x * w) * b, (1 - 2 * (x * x + y * y)) * c, tz, 0, 0, 0, 1);
export const world = (bones, loc) => { const g = []; bones.forEach(([, p], i) => { const m = mat(loc[i]); g.push(p < 0 ? m : mul(g[p], m)); }); return g; };
export function turn(p, y, r, t = [0, 0, 0]) { const d = Math.PI / 180, cp = Math.cos(p * d), sp = Math.sin(p * d), cy = Math.cos(y * d), sy = Math.sin(y * d), cr = Math.cos(r * d), sr = Math.sin(r * d); return Float64Array.of(cp * cy, sr * sp * cy - cr * sy, -(cr * sp * cy + sr * sy), t[0], cp * sy, sr * sp * sy + cr * cy, cy * sr - cr * sp * sy, t[1], sp, -sr * cp, cr * cp, t[2], 0, 0, 0, 1); }

// The first frame of an animation: bone -> [translation, rotation]
export function frame0(a) {
  const c = new Cur(a.x, a.exp[0].off), o = a.props(c), tm = o.TrackToSkeletonMapTable.map(x => x.BoneTreeIndex || 0), n = tm.length, V = c.v; let i = c.p;
  while (!(i32at(V, i) === n && tm.slice(0, 4).every((t, k) => i32at(V, i + 4 + k * 4) === t))) i++;
  c.p = i + 4; const tr = c.ints(n); for (let k = c.i32(); k--;) c.p += 8; const nb = c.i32(); c.i32(); const S = new DataView(a.x.buffer, a.x.byteOffset + c.p, nb), off = []; for (let k = 0; k < n; k++) off.push([i32at(S, 8 * k), i32at(S, 8 * k + 4)]);
  const hdr = (b, x) => { const h = S.getUint32(b + x, true); return [h >>> 28, h >>> 24 & 15, h & 0xffffff]; }; let best = null;
  for (let b = 0; b < 1600; b += 4) { let g = 0; try { for (const p of off) for (const x of p) if (x >= 0) { const [f, , k] = hdr(b, x); if (f <= 6 && k > 0 && k <= o.NumFrames) g++; } } catch { continue; } if (!best || g > best[0]) best = [g, b]; }
  const base = best[1], out = new Map(), F = p => S.getFloat32(p, true);
  const rd = (x, rot) => {
    if (x < 0) return [0, 0, 0]; const [f, fl] = hdr(base, x), m = fl & 7; let p = base + x + 4; const v = [0, 0, 0];
    if (f === 6) return v; if (f === 0 || f === 1 && !m) return [F(p), F(p + 4), F(p + 8)];
    if (f === 1) { for (let k = 0; k < 3; k++) if (m >> k & 1) { v[k] = F(p); p += 4; } return v; }
    if (f === 2) { for (let k = 0; k < 3; k++) if ((m || 7) >> k & 1) { v[k] = (S.getUint16(p, true) - 32767) / 32767 * (rot ? 1 : 128); p += 2; } return v; }
    if (f === 3) { const mn = [0, 0, 0], rg = [0, 0, 0]; for (let k = 0; k < 3; k++) if ((m || 7) >> k & 1) { mn[k] = F(p); rg[k] = F(p + 4); p += 8; } const u = S.getUint32(p, true), q = [(u >>> 21) / 1023 - 1, ((u & 0x1ffc00) >>> 10) / 1023 - 1, (u & 0x3ff) / 511 - 1]; if (!rot) q.reverse(); return q.map((z, k) => z * rg[k] + mn[k]); }
    throw new Error("animation format " + f);
  };
  off.forEach(([t, r], k) => { const R = rd(r, 1); out.set(tr[k], [rd(t, 0), [...R, Math.sqrt(Math.max(0, 1 - R[0] ** 2 - R[1] ** 2 - R[2] ** 2))]]); });
  return out;
}
export function skeleton(a) { // bone names of a skeleton
  const e = a.exp.find(e => e.type === "Skeleton"), V = new DataView(a.x.buffer, a.x.byteOffset, a.x.length), end = e.off + e.size; let best = [];
  for (let q = e.off; q < end - 20; q++) {
    const n = i32at(V, q); if (n <= 20 || n >= 400 || n <= best.length || q + 4 + n * 12 > end) continue; const l = [];
    for (let k = 0; k < n; k++) { const o = q + 4 + k * 12, i = i32at(V, o), m = i32at(V, o + 4), p = i32at(V, o + 8); if (i < 0 || i >= a.names.length || p < -1 || p >= k || m < 0 || m >= 5000 || !k && p !== -1) break; l.push(a.names[i] + (m ? `_${m - 1}` : "")); }
    if (l.length === n) best = l;
  }
  return best;
}
