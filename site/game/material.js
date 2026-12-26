// A material as the game draws it: translated shader, evaluated constants and textures.
import {Asset, disk, latin, memo} from "./files.js";
const isMat = t => t.startsWith("MaterialInstance") && !t.includes("EditorOnly") || t === "Material";
const pad = v => [...v, 1, 1, 1, 1].slice(0, 4), r3 = v => [0, 1, 2].map(i => Math.round(v[i] * 1e3) / 1e3), base = p => p.split("/").pop().split(".")[0];

export function materials(P, shaders, hints) {
  const asset = memo(p => Asset.load(P, disk(p)));
  const chain = memo(async p => { // the merged settings of a material and everything it inherits from
    const r = {T: {}, V: {}, S: {}}, set = (t, n, v) => { if (!(n in r[t])) r[t][n] = v; };
    for (let par = p; par;) {
      let a; try { a = await asset(par); } catch { return null; } const o = a.find(isMat); if (!o) return null;
      if (a.exp.find(e => isMat(e.type)).type === "Material") {
        const Q = o.CachedExpressionData?.Parameters || {}; for (const [k, vv, t] of [["RuntimeEntries", "ScalarValues", "S"], ["RuntimeEntries[1]", "VectorValues", "V"], ["RuntimeEntries[2]", "TextureValues", "T"]]) { const n = (Q[k]?.ParameterInfos || []).map(x => x.Name), v = Array.isArray(Q[vv]) ? Q[vv] : []; for (let i = 0; i < Math.min(n.length, v.length); i++) set(t, n[i], v[i]); }
        r.master = base(par); return r;
      }
      for (const [k, t] of [["TextureParameterValues", "T"], ["VectorParameterValues", "V"], ["ScalarParameterValues", "S"]]) for (const x of o[k] || []) set(t, x.ParameterInfo.Name, x.ParameterValue);
      par = o.Parent || "";
    }
  });
  const uexp = async p => (await asset(p)).x, maps = memo(async p => shaders.find(await uexp(p)));
  const owner = memo(async p => { for (let q = p.split(".")[0]; q;) { let h; try { h = await maps(q); } catch { return null; } if (h.length) return q; q = ((await asset(q)).find(isMat)?.Parent || "").split(".")[0]; } return null; });
  const pick = memo(async o => hints?.[o] ?? shaders.pick(await maps(o)));
  const refs = memo(async o => { for (let q = o; q;) { const x = (await asset(q)).find(isMat); if (x.CachedReferencedTextures?.length) return x.CachedReferencedTextures; const c = x.CachedExpressionData?.ReferencedTextures; if (c?.length) return c; q = (x.Parent || "").split(".")[0]; } return []; });
  const exprs = memo(async p => expressions(await uexp(p), await maps(p)));

  async function compiled(p, over) {
    const o = await owner(p), i = o && await pick(o); if (!i) return null;
    let [g, u, c, R, m] = await Promise.all([shaders.glsl(i), exprs(o), chain(p), refs(o), shaders.textures(i)]); if (over) c = {...c, S: {...c.S, ...over.S}, V: {...c.V, ...over.V}, T: {...c.T, ...over.T}};
    const S = u.S.map(([n, v]) => c.S[n] ?? v), V = u.V.map(([n, v]) => pad(c.V[n] ?? v)), nv = u.vp.length, M = new Float32Array(Math.max(1, g.used.length) * 4);
    g.used.forEach((k, j) => { if (k < nv) M.set(evaluate(u.D, u.vp[k][0], u.vp[k][1], S, V), j * 4); else for (let q = 0; q < 4; q++) { const s = u.sp[(k - nv) * 4 + q]; M[j * 4 + q] = s ? evaluate(u.D, s[0], s[1], S, V)[0] : 0; } });
    const T = g.dims.map(([t, dm]) => { if (dm !== 3) return null; const ix = m.get(t), n = ix !== undefined && u.tx[ix] || [undefined, 0], d = R[n[1]] || ""; return ((n[0] ? c.T[n[0]] || d : d) || "").split(".")[0]; });
    return {i, src: g.src, M, T};
  }
  // k: "x" nothing to draw, "G" see-through, otherwise the game's own shader
  async function material(p) {
    const c = await chain(p); if (!c) return {k: "N"}; const {V, S} = c, n2 = x => Math.round(x * 1e3) / 1e3, G = o => ({k: "G", h: [0, 1], g: [0, 0, 0], f: [0, 0], ...o}); let t, m;
    switch (true) {
      case c.master === "MB_Gear_OverheatNew" || c.master.includes("Decal"): return {k: "x"};
      case c.master === "MB_HairColor_Transparent": t = r3(V.Texture_Tint1); return G({a: t, b: t, o: [.62, .62], s: .1, r: .8, d: 1});
      case c.master === "MB_Vanity_GradientGlass": return G({a: r3(V["Color Top"]), b: r3(V["Color Bottom"]), o: [n2(S["Translucency Top"]), n2(S["Translucency Bottom"])], h: [n2(S["Height Offset"]), n2(S["Blend Smoothness"])], s: S.Specular, r: Math.max(.08, S.Roughness)});
      case c.master === "MB_MatrixCore_Glass": t = r3(V.ColorGlass); return G({a: t, b: t, o: [.12, .12], g: r3(V.Glow_Color), f: [n2(S.Glow_Contrast), n2(S.Glow_BasePoint)], s: 1, r: .15, add: 1});
      case c.master === "M_DiveMaskGlass": t = r3(V.GlassTint); return G({a: t, b: t, o: [n2(S.Opacity), n2(S.Opacity)], g: r3(V.GlassGlow), f: [S.Fresnel, -9], s: 1, r: Math.max(.08, S.Roughness)});
    }
    if (!(m = await compiled(p))) { t = r3((V[Object.keys(V).find(n => n.includes("Tint"))] || [.05, .05, .05]).map(x => Math.min(1, 8 * x))); return G({a: t, b: t, o: [.92, .92], g: t, s: .5, r: .3, d: 1}); }
    return m;
  }
  return {asset, material, compiled};
}

// The constants a cooked material computes for its shader, as small stack programs.
function evaluate(D, p, n, S, V) {
  const st = [], v = new DataView(D.buffer, D.byteOffset, D.length), end = p + n, un = f => st.push(st.pop().map(f)), bi = f => { const b = st.pop(), a = st.pop(); st.push(a.map((x, i) => f(x, b[i]))); };
  while (p < end) {
    const o = D[p++];
    switch (o) {
      case 0: break; case 1: st.push([0, 0, 0, 0]); break; case 2: st.push([0, 4, 8, 12].map(k => v.getFloat32(p + k, true))); p += 16; break;
      case 3: { const x = S[v.getUint16(p, true)]; p += 2; st.push([x, x, x, x]); break; } case 4: st.push(V[v.getUint16(p, true)]); p += 2; break;
      case 5: bi((a, b) => a + b); break; case 6: bi((a, b) => a - b); break; case 7: bi((a, b) => a * b); break; case 8: bi((a, b) => b ? a / b : 0); break; case 10: bi(Math.min); break; case 11: bi(Math.max); break;
      case 13: un(Math.sin); break; case 14: un(Math.cos); break; case 22: un(x => Math.sqrt(Math.max(x, 0))); break;
      case 20: { const k = {1: 1, 2: 2, 4: 3, 8: 4}[D[p++]] || 4, b = st.pop(), a = st.pop(); let s = 0; for (let i = 0; i < k; i++) s += a[i] * b[i]; st.push([s, s, s, s]); break; }
      case 0x23: { const m = D[p], ix = D.subarray(p + 1, p + 5); p += 5; const a = st.pop(); st.push(m > 1 ? [0, 1, 2, 3].map(k => k < m && ix[k] < 4 ? a[ix[k]] : 0) : Array(4).fill(a[ix[0]])); break; }
      case 0x24: { const m = D[p++], b = st.pop(), a = st.pop(); st.push([...a.slice(0, m), ...b].slice(0, 4)); break; }
      default: throw new Error("expression " + o);
    }
  }
  return st.at(-1);
}
function expressions(b, maps) {
  const v = new DataView(b.buffer, b.byteOffset, b.length), U = o => v.getUint32(o, true), I = o => v.getInt32(o, true), images = [];
  for (const [o] of maps) for (let s = o - 8; s > 8; s--) { const n = U(s); if (n > 2000 && n < o - s && [4, 8, 16, 0xffffffff].includes(U(s - 8)) && U(s - 4) < 256) images.push([s, n]); }
  const tables = []; // lists of names stored in the file
  for (let q = 0; q < b.length - 12;) {
    const k = I(q), L = I(q + 4), ok = (o, l) => { if (b[o + l - 1]) return false; for (let i = o; i < o + l - 1; i++) if (b[i] < 32 || b[i] >= 127) return false; return true; };
    if (k > 0 && k < 5000 && L > 1 && L < 200 && ok(q + 8, L)) { let o = q + 4; const t = []; for (let j = 0; j < k && o + 4 <= b.length; j++) { const l = I(o); if (l <= 1 || l >= 400 || o + 4 + l > b.length || b[o + 3 + l]) break; t.push(latin(b, o + 4, o + 3 + l)); o += 8 + l; } if (t.length === k) { tables.push(t); q = o; continue; } }
    q++;
  }
  for (const [s, n] of images) {
    const c0 = s + 4 + n; if (c0 + 12 > b.length) continue; const sn = U(c0 + 4), mn = U(c0 + 8); if (U(c0) || !sn || sn >= 3000 || mn > 50) continue;
    next: for (const t of tables) {
      let c = c0 + 12, mx = 0; const nm = new Map();
      for (let j = 0; j < sn + mn; j++) { if (c + 12 > b.length) continue next; const i = U(c), k = U(c + 4), m = U(c + 8); c += 12; if (m > 5000 || i >= t.length || c + 4 * m > b.length) continue next; mx = Math.max(mx, i); for (let q = 0; q < m; q++) nm.set(U(c + 4 * q), t[i] + (k ? `_${k - 1}` : "")); c += 4 * m; }
      if (mx + 1 !== t.length) continue; return table(b.subarray(s + 4, c0), nm);
    }
  }
  throw new Error("no material constants");
}
function table(img, nm) {
  const v = new DataView(img.buffer, img.byteOffset, img.length), n = img.length, U = o => v.getUint32(o, true);
  const arr = k => { const o = 112 + 16 * k; if (o + 16 > n) return null; const x = v.getBigInt64(o, true), N = v.getInt32(o + 8, true), M = v.getInt32(o + 12, true); if (!x && !N) return [0, 0]; if (!(x & 1n) || N < 0 || N > M || N > 200000) return null; const t = o + Number(x >> 1n); return t >= 0 && t < n ? [t, N] : null; };
  const A = Array.from({length: 12}, (_, k) => arr(k)), pairs = ([t, N]) => Array.from({length: N}, (_, i) => [U(t + 8 * i), U(t + 8 * i + 4)]), name = o => nm.get(o);
  const vp = pairs(A[0]), sp = pairs(A[1]), S = Array.from({length: A[2][1]}, (_, i) => [name(A[2][0] + 24 * i), v.getFloat32(A[2][0] + 24 * i + 20, true)]), V = Array.from({length: A[3][1]}, (_, i) => [name(A[3][0] + 36 * i), [0, 4, 8, 12].map(q => v.getFloat32(A[3][0] + 36 * i + 20 + q, true))]);
  const tx = []; for (let k = 4; k < 10; k++) if (A[k]?.[1]) for (let i = 0; i < A[k][1]; i++) { const o = A[k][0] + 28 * i; tx.push([name(o), v.getInt32(o + 20, true)]); }
  return {vp, sp, S, V, tx, D: img.subarray(A[11][0], A[11][0] + A[11][1])};
}
