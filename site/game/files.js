// Reads Deep Rock Galactic's main data file (an Unreal .pak) piece by piece, in the browser.
// src: {size, read(offset, length) -> Promise<Uint8Array>}. Nothing is ever written or sent anywhere.

export class Cur {
  constructor(b, p = 0) { this.b = b; this.v = new DataView(b.buffer, b.byteOffset, b.byteLength); this.p = p; }
  u8() { return this.b[this.p++]; }
  i8() { return this.v.getInt8(this.p++); }
  i32() { const x = this.v.getInt32(this.p, true); this.p += 4; return x; }
  u32() { const x = this.v.getUint32(this.p, true); this.p += 4; return x; }
  i64() { const x = Number(this.v.getBigInt64(this.p, true)); this.p += 8; return x; }
  f32() { const x = this.v.getFloat32(this.p, true); this.p += 4; return x; }
  f64() { const x = this.v.getFloat64(this.p, true); this.p += 8; return x; }
  floats(n) { const r = []; while (n--) r.push(this.f32()); return r; }
  ints(n) { const r = []; while (n--) r.push(this.i32()); return r; }
  str() {
    const n = this.i32(); if (!n) return "";
    const len = n < 0 ? -2 * n : n; if (len > this.b.length - this.p) throw new Error("bad string");
    let s = ""; if (n < 0) s = new TextDecoder("utf-16le").decode(this.b.subarray(this.p, this.p + len)); else s = latin(this.b, this.p, this.p + n);
    this.p += len; return s.replace(/\0+$/, "");
  }
}
const dec = new TextDecoder("latin1");
export const latin = (b, a, z) => dec.decode(b.subarray(a, z));
const inflate = async u => new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream("deflate"))).arrayBuffer());
export const memo = f => { const m = new Map(); return k => { if (!m.has(k)) { const r = f(k); m.set(k, r); r?.catch?.(() => m.delete(k)); } return m.get(k); }; };

export class Pak {
  static async open(src) {
    const P = new Pak(); P.src = src;
    if (src.size < 1000) throw new Error("not a pak");
    const tail = await src.read(src.size - 300, 300), tv = new DataView(tail.buffer, tail.byteOffset, 300);
    let at = -1; for (let i = 296; i >= 0; i--) if (tv.getUint32(i, true) === 0x5A6F12E1) { at = i; break; }
    if (at < 0) throw new Error("not a pak");
    let c = new Cur(tail, at + 4); const ver = c.i32(), ioff = c.i64(), isize = c.i64(); c.p += 20;
    if (ver < 10) throw new Error("unknown pak version " + ver);
    if (tail[at - 1]) throw new Error("the file is encrypted");
    P.methods = [""]; for (let p = c.p; p + 32 <= 300; p += 32) P.methods.push(latin(tail, p, p + 32).replace(/\0.*$/s, ""));
    P.stamp = `${src.size}-${[...tail.subarray(at + 24, at + 44)].map(x => x.toString(16).padStart(2, "0")).join("")}`;
    c = new Cur(await src.read(ioff, isize)); c.str(); c.i32(); c.p += 8; if (c.i32()) c.p += 36;
    if (!c.i32()) throw new Error("no file list");
    const doff = c.i64(), dsize = c.i64(); c.p += 20; const n = c.i32(); P.enc = c.b.subarray(c.p, c.p + n);
    const d = new Cur(await src.read(doff, dsize)); P.files = new Map();
    for (let k = d.i32(); k--;) { const dir = d.str(); for (let j = d.i32(); j--;) { const f = d.str(), o = d.i32(); if (o >= 0) P.files.set((dir + f).replace(/^\/+/, ""), o); } }
    if (!P.files.has("FSD/Content/ShaderArchive-FSD-PCD3D_SM5.ushaderbytecode")) throw new Error("not the main game file");
    return P;
  }
  has(name) { return this.files.has(name); }
  entry(name) {
    const o = this.files.get(name); if (o === undefined) throw new Error("missing file " + name); if (typeof o === "object") return o;
    const c = new Cur(this.enc, o), f = c.u32(), bs = (f & 63) === 63 ? c.u32() : (f & 63) << 11, off = f >>> 31 ? c.u32() : c.i64(), usize = f >>> 30 & 1 ? c.u32() : c.i64(), m = f >>> 23 & 63, size = m ? (f >>> 29 & 1 ? c.u32() : c.i64()) : usize, n = f >>> 6 & 65535;
    if (f >>> 22 & 1) throw new Error("encrypted entry");
    const e = {off, size, usize, m, bs: n === 1 ? usize : bs, blocks: []}; let q = 53 + (m ? 4 + 16 * n : 0);
    if (n === 1) e.blocks.push([q, q + size]); else for (let i = 0; i < n; i++) { const s = c.u32(); e.blocks.push([q, q + s]); q += s; }
    this.files.set(name, e); return e;
  }
  size(name) { return this.entry(name).usize; }
  async range(name, off, len) {
    const e = this.entry(name); len = Math.min(len, e.usize - off); if (len <= 0) return new Uint8Array(0);
    if (!e.m) return this.src.read(e.off + 53 + off, len);
    if (this.methods[e.m] !== "Zlib") throw new Error("unknown compression " + this.methods[e.m]);
    const a = Math.floor(off / e.bs), z = Math.floor((off + len - 1) / e.bs), A = e.blocks[a][0], raw = await this.src.read(e.off + A, e.blocks[z][1] - A);
    const l = await Promise.all(e.blocks.slice(a, z + 1).map(([x, y]) => inflate(raw.subarray(x - A, y - A)))), out = new Uint8Array(l.reduce((s, x) => s + x.length, 0));
    let p = 0; for (const x of l) { out.set(x, p); p += x.length; } return out.subarray(off - a * e.bs, off - a * e.bs + len);
  }
  get(name) { return this.range(name, 0, this.size(name)); }
}

const FLOATS = {Vector: 3, Rotator: 3, Vector2D: 2, LinearColor: 4, Quat: 4, Vector4: 4}, INTS = {IntPoint: 2, IntVector: 3, FrameNumber: 1};
// A cooked game asset: names, imports, exports and tagged properties.
export class Asset {
  static async load(P, path) {
    const a = new Asset(); a.path = path; const [h, x] = await Promise.all([P.get(path + ".uasset"), P.has(path + ".uexp") ? P.get(path + ".uexp") : new Uint8Array(0)]); a.x = x;
    let c = new Cur(h, 20); { const n = c.i32(); c.p += 20 * n; } a.hs = c.i32(); c.str(); c.u32();
    const [nc, no,,, ec, eo, ic, io] = c.ints(8); a.hl = h.length;
    c.p = no; a.names = []; for (let i = 0; i < nc; i++) { a.names.push(c.str()); c.p += 4; }
    c.p = io; a.imp = []; for (let i = 0; i < ic; i++) { a.fn(c); const cl = a.fn(c), o = c.i32(); a.imp.push([cl, o, a.fn(c)]); }
    c.p = eo; a.exp = []; for (let i = 0; i < ec; i++) { const cls = c.i32(); c.p += 12; const name = a.fn(c); c.p += 4; const size = c.i64(), off = c.i64(); c.p += 60; a.exp.push({cls, name, size, off: off - a.hs}); }
    for (const e of a.exp) e.type = a.ref(e.cls).split(".").pop().split("/").pop();
    return a;
  }
  fn(c) { const i = c.i32(), n = c.i32(), s = this.names[i]; if (s === undefined) throw new Error("bad name"); return n ? `${s}_${n - 1}` : s; }
  ref(i) { if (!i) return ""; if (i > 0) return "#" + (i - 1); const [, o, n] = this.imp[-i - 1]; return o ? this.ref(o) + "." + n : n; }
  props(c) {
    const r = {};
    for (;;) {
      let n = this.fn(c); if (n === "None") return r;
      const t = this.fn(c), size = c.i32(), ai = c.i32(); let st, inn, kt, bv;
      if (t === "StructProperty") { st = this.fn(c); c.p += 16; } else if (t === "BoolProperty") bv = !!c.u8(); else if (t === "ByteProperty" || t === "EnumProperty") st = this.fn(c);
      else if (t === "ArrayProperty" || t === "SetProperty") inn = this.fn(c); else if (t === "MapProperty") { kt = this.fn(c); inn = this.fn(c); }
      if (c.u8()) c.p += 16;
      const p = c.p; let v; try { v = t === "BoolProperty" ? bv : this.val(c, t, size, st, inn, kt); } catch { v = undefined; }
      c.p = p + size; if (ai || n in r) n = `${n}[${ai}]`; r[n] = v;
    }
  }
  struct(c, st) {
    if (st === "Guid") { c.p += 16; return ""; }
    if (st === "SoftObjectPath" || st === "SoftClassPath") { const a = this.fn(c), b = c.str(); return b ? a + ":" + b : a; }
    if (st === "GameplayTagContainer") { const l = []; for (let n = c.i32(); n--;) l.push(this.fn(c)); return l; }
    if (FLOATS[st]) return c.floats(FLOATS[st]); if (INTS[st]) return c.ints(INTS[st]);
    if (st === "Color") return [c.u8(), c.u8(), c.u8(), c.u8()]; if (st === "DateTime" || st === "Timespan") return c.i64();
    return this.props(c);
  }
  val(c, t, size, st, inn, kt) {
    switch (t) {
      case "IntProperty": return c.i32(); case "FloatProperty": return c.f32(); case "NameProperty": case "EnumProperty": return this.fn(c);
      case "ByteProperty": return size === 8 ? this.fn(c) : c.u8(); case "StrProperty": return c.str(); case "BoolProperty": return !!c.u8();
      case "ObjectProperty": case "ClassProperty": case "WeakObjectProperty": case "InterfaceProperty": return this.ref(c.i32());
      case "SoftObjectProperty": case "SoftClassProperty": return this.struct(c, "SoftObjectPath"); case "Int64Property": return c.i64(); case "UInt32Property": return c.u32(); case "DoubleProperty": return c.f64();
      case "StructProperty": return this.struct(c, st);
      case "ArrayProperty": case "SetProperty": {
        if (t === "SetProperty") c.i32(); const n = c.i32(), l = [];
        if (inn === "StructProperty") { let it = null; if (t === "ArrayProperty") { this.fn(c); this.fn(c); c.p += 8; it = this.fn(c); c.p += 17; } else if (size === 8 + 16 * n) it = "Guid"; for (let i = 0; i < n; i++) l.push(it ? this.struct(c, it) : this.props(c)); return l; }
        for (let i = 0; i < n; i++) l.push(this.val(c, inn, inn === "ByteProperty" && size >= 4 + 8 * n ? 8 : 0)); return l;
      }
      case "MapProperty": { c.i32(); const l = [], g = k => k === "StructProperty" ? this.props(c) : this.val(c, k, 0); for (let n = c.i32(); n--;) l.push([g(kt), g(inn)]); return l; }
    }
  }
  obj(i) { return this.props(new Cur(this.x, this.exp[i].off)); }
  find(f) { const i = this.exp.findIndex(e => f(e.type)); return i < 0 ? null : this.obj(i); }
}
export const disk = p => p.startsWith("/Game/") ? "FSD/Content/" + p.slice(6).split(".")[0] : p.startsWith("/Engine/") ? "Engine/Content/" + p.slice(8).split(".")[0] : p;
export function lz4(d, n) {
  const o = new Uint8Array(n); let p = 0, q = 0;
  while (p < d.length) {
    const t = d[p++]; let l = t >> 4; if (l === 15) { let b; do { b = d[p++]; l += b; } while (b === 255); }
    o.set(d.subarray(p, p + l), q); p += l; q += l; if (p >= d.length) break;
    const back = d[p] | d[p + 1] << 8; p += 2; let m = (t & 15) + 4; if (m === 19) { let b; do { b = d[p++]; m += b; } while (b === 255); }
    for (let s = q - back; m--;) o[q++] = o[s++];
  }
  return o;
}
