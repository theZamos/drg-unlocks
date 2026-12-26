// The game's compiled pixel shaders, translated to GLSL ES 3.00.
import {latin, lz4, memo} from "./files.js";
const NAMES = {0:"add",1:"and",2:"break",3:"breakc",6:"case",7:"continue",8:"continuec",10:"default",11:"ddx",12:"ddy",13:"discard",14:"div",15:"dp2",16:"dp3",17:"dp4",18:"else",21:"endif",22:"endloop",23:"endswitch",24:"eq",25:"exp2",26:"frc",27:"ftoi",28:"ftou",29:"ge",30:"iadd",31:"if",32:"ieq",33:"ige",34:"ilt",35:"imad",36:"imax",37:"imin",38:"imul",39:"ine",40:"ineg",41:"ishl",42:"ishr",43:"itof",45:"ld",47:"log2",48:"loop",49:"lt",50:"mad",51:"min",52:"max",53:"customdata",54:"mov",55:"movc",56:"mul",57:"ne",59:"not",60:"or",61:"resinfo",62:"ret",63:"retc",64:"rndne",65:"floor",66:"ceil",67:"trunc",68:"rsq",69:"sample",72:"sample_l",73:"sample_d",74:"sample_b",75:"sqrt",77:"sincos",79:"ult",80:"uge",86:"utof",87:"xor",88:"dcl_res",89:"dcl_cb",90:"dcl_smp",95:"dcl_in",98:"dcl_in_ps",99:"dcl_in_sgv",100:"dcl_in_siv",101:"dcl_out",103:"dcl_out_siv",104:"dcl_temps",106:"dcl_flags",122:"ddx",123:"ddx",124:"ddy",125:"ddy",129:"rcp"};
const ARCHIVE = "FSD/Content/ShaderArchive-FSD-PCD3D_SM5.ushaderbytecode";

export class Shaders {
  static async open(P) {
    const s = new Shaders(); s.P = P; let p = 0; const rd = async n => { const b = await P.range(ARCHIVE, p, n); p += n; return b; }, count = async () => { const b = await rd(4); return new DataView(b.buffer, b.byteOffset, 4).getInt32(0, true); }, view = b => new DataView(b.buffer, b.byteOffset, b.length);
    await rd(4); const n = await count(); s.hashes = await rd(20 * n); await rd(20 * await count());
    const me = view(await rd(16 * await count())), se = view(await rd(17 * await count())); await rd(16 * await count()); const k = await count(), si = view(await rd(4 * k)); s.base = p;
    s.map = i => { const a = me.getUint32(i * 16, true), c = me.getUint32(i * 16 + 4, true), l = []; for (let j = 0; j < c; j++) l.push(si.getUint32((a + j) * 4, true)); return l; };
    s.info = i => ({off: Number(se.getBigUint64(i * 17, true)), size: se.getUint32(i * 17 + 8, true), full: se.getUint32(i * 17 + 12, true), kind: se.getUint8(i * 17 + 16)});
    const hv = view(s.hashes); s.first = new Map(); for (let i = 0; i < n; i++) { const w = hv.getUint32(i * 20, true); (s.first.get(w) || s.first.set(w, []).get(w)).push(i); }
    s.code = memo(async i => { const e = s.info(i), d = await P.range(ARCHIVE, s.base + e.off, e.size); return e.size === e.full ? d : lz4(d, e.full); });
    s.glsl = memo(async i => glsl(await s.code(i))); s.textures = memo(async i => slots(await s.code(i)));
    return s;
  }
  // where shader-map hashes sit in a file: [[offset, map index]]
  find(b) {
    const v = new DataView(b.buffer, b.byteOffset, b.length), r = [];
    for (let i = 0; i < b.length - 20; i++) { const l = this.first.get(v.getUint32(i, true)); if (l) for (const k of l) { let j = 4; while (j < 20 && b[i + j] === this.hashes[k * 20 + j]) j++; if (j === 20) { r.push([i, k]); break; } } }
    return r;
  }
  // the deferred base pass shader that a skinned mesh uses
  async pick(maps) {
    let best = null; const less = (a, b) => { for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] < b[i]; return false; };
    for (const [, m] of maps) for (const i of this.map(m)) if (this.info(i).kind === 3) {
      const d = dxbc(await this.code(i)), l = lines(d); if (l.outs < 5 || !l.cb) continue; const s = new Set(d.sig.filter(x => x[3]).map(x => x[0]));
      const k = [+s.has("COLOR1"), +s.has("PRIMITIVE_ID0"), +!s.has("TEXCOORD11"), +s.has("TEXCOORD3"), -+s.has("COLOR0"), l.n, i]; if (!best || less(k, best)) best = k;
    }
    return best ? best[6] : null;
  }
}
const at = b => { for (let i = 0; i < b.length - 3; i++) if (b[i] === 68 && b[i + 1] === 88 && b[i + 2] === 66 && b[i + 3] === 67) return i; throw new Error("no shader"); };
function dxbc(code) {
  const o = at(code), d = code.slice(o), v = new DataView(d.buffer), n = v.getUint32(28, true), r = {sig: [], w: null};
  for (let i = 0; i < n; i++) {
    const p = v.getUint32(32 + i * 4, true), t = latin(d, p, p + 4);
    if (t === "SHEX" || t === "SHDR") { const sz = v.getUint32(p + 4, true) >> 2; r.w = new Uint32Array(sz); for (let k = 0; k < sz; k++) r.w[k] = v.getUint32(p + 8 + k * 4, true); }
    if (t === "ISGN") for (let k = 0; k < v.getUint32(p + 8, true); k++) { const q = p + 16 + 24 * k, nm = p + 8 + v.getUint32(q, true); let z = nm; while (d[z]) z++; const mk = v.getUint32(q + 20, true); r.sig.push([latin(d, nm, z) + v.getUint32(q + 4, true), v.getUint32(q + 16, true), mk & 15, mk >> 8 & 15]); }
  }
  return r;
}
function lines({w}) { let p = 2, n = 0, outs = 0, cb = false; while (p < w.length) { const t = w[p], oc = t & 0x7ff; if (oc === 53) { p += w[p + 1]; n++; continue; } const L = t >>> 24 & 127; if (!L) break; n++; if (oc === 101) outs++; if (oc === 89) cb = true; p += L; } return {n, outs, cb}; }
function slots(code) { const n = at(code) >> 2, v = new DataView(code.buffer, code.byteOffset), r = new Map(); for (let i = 0; i < n; i++) { const t = v.getUint32(i * 4, true), a = t >>> 24; if (t !== 0xffffffff && a >= 1 && a <= 3 && (t >>> 8 & 0xffff) % 2 === 0 && (t & 255) < 32) r.set(t & 255, (t >>> 8 & 0xffff) / 2); } return r; }

const X = "xyzw", CMP = {eq: "==", ne: "!=", ge: ">=", lt: "<"}, ICMP = {ieq: "==", ine: "!=", ige: ">=", ilt: "<", uge: ">=", ult: "<"}, TY = {0: "r", 1: "v", 2: "o", 6: "s", 7: "t", 8: "cb", 13: "null"};
function decode({w}) {
  let p = 2; const out = [];
  const op = () => {
    const t = w[p++]; let mod = 0; if (t >>> 31) { const e = w[p++]; mod = (e & 63) === 1 ? e >>> 6 & 255 : 0; }
    const ty = t >>> 12 & 255, nc = t & 3, sel = t >>> 2 & 3, dim = t >>> 20 & 3;
    if (ty === 4) { const k = nc === 2 ? 4 : 1, r = [...w.slice(p, p + k)]; p += k; return {t: "imm", v: k === 4 ? r : [r[0], r[0], r[0], r[0]], mod, sw: [0, 1, 2, 3]}; }
    const ix = []; for (let i = 0; i < dim; i++) { if (t >>> 22 + 3 * i & 7) throw new Error("relative index"); ix.push(w[p++]); }
    if (!TY[ty]) throw new Error("operand " + ty); const r = {t: TY[ty], ix, mod};
    if (nc === 2) { if (sel === 0) { r.m = [0, 1, 2, 3].filter(i => t >>> 4 + i & 1); r.sw = [0, 1, 2, 3]; } else r.sw = [0, 1, 2, 3].map(i => sel === 1 ? t >>> 4 + 2 * i & 3 : t >>> 4 & 3); }
    return r;
  };
  while (p < w.length) {
    const t = w[p], oc = t & 0x7ff, st = p, L = t >>> 24 & 127; if (oc === 53) throw new Error("constant table"); if (!L) break;
    const nm = NAMES[oc]; if (!nm) throw new Error("instruction " + oc); p++; let e = t >>> 31; while (e) e = w[p++] >>> 31; const a = [];
    if (oc === 104) a.push(w[p]); else if (oc === 88) a.push(op(), t >>> 11 & 31); else if (oc === 89) a.push(op()); else if (![90, 95, 98, 99, 100, 101, 103, 106].includes(oc)) while (p < st + L) a.push(op());
    p = st + L; out.push([nm, !!(t >>> 13 & 1) && oc < 88, !!(t >>> 18 & 1), a]);
  }
  return out;
}
// engine constants a studio view needs; everything else in those buffers reads as zero
const CB0 = {141: [1, 1, 1, 1], 44: [1, 0, 0, 0], 45: [0, 1, 0, 0], 46: [0, 0, 1, 0], 47: [0, 0, 0, 1], 70: [0, 0, 0, 0], 135: [1, 1, 1, 1], 136: [0, 0, 0, 1], 137: [0, 0, 0, 1], 138: [0, 0, 0, 1], 139: [0, 1, 0, 0], 140: [0, 0, 0, 0], 143: [0, 0, 0, 0], 145: [0, 0, 0, 0], 183: [0, 0, 0, 0]};
const CB1 = {4: [1, 1, 1, 1], 5: [0, 0, 0, 100], 6: [1, 0, 0, 0], 7: [0, 1, 0, 0], 8: [0, 0, 1, 0], 9: [0, 0, 0, 1], 19: [1e5, 1e5, 1e5, 1], 20: [0, 0, 0, 0]};
const fb = new DataView(new ArrayBuffer(4)), num = x => { const s = String(Math.abs(x) > 1e-4 ? Math.round(x * 1e9) / 1e9 : x); return /[.e]/.test(s) ? s : s + "."; }, lit = u => { fb.setUint32(0, u); const x = fb.getFloat32(0); return Number.isFinite(x) ? num(Object.is(x, -0) ? 0 : x) : `uintBitsToFloat(${u}u)`; };
const INPUT = {SV_Position0: ["P.x", "P.y", "P.z", "1."], TEXCOORD10: ["X0.x", "X0.y", "X0.z", "0."], TANGENTX0: ["X0.x", "X0.y", "X0.z", "0."], TEXCOORD11: ["N0.x", "N0.y", "N0.z", "1."], TANGENTZ0: ["N0.x", "N0.y", "N0.z", "1."], TEXCOORD0: ["T.x", "T.y", "T.x", "T.y"], TEXCOORD3: ["T.x", "T.y", "T.x", "T.y"], COLOR0: ["VC.x", "VC.y", "VC.z", "VC.w"]};
function glsl(code) {
  const d = dxbc(code), L = decode(d), cbs = L.filter(l => l[0] === "dcl_cb").map(l => l[3][0].ix), mcb = cbs.at(-1)[0], us = new Set(), dims = new Map();
  for (const [n,,, a] of L) { if (n === "dcl_res") dims.set(a[0].ix[0], a[1]); if (n !== "dcl_cb") for (const q of a) if (q?.t === "cb" && q.ix[0] === mcb) us.add(q.ix[1]); }
  const used = [...us].sort((a, b) => a - b), mp = new Map(used.map((c, k) => [c, k])), S = new Map();
  for (const [nm, reg, mk] of d.sig) for (let c = 0; c < 4; c++) if (mk >> c & 1) S.set(reg * 4 + c, (INPUT[nm] || ["0.", "0.", "0.", "0."])[c]);
  const vec = (l, t) => l.length === 1 ? l[0] : `${t}${l.length}(${l.join(",")})`, sw = l => l.map(c => X[c]).join("");
  const srcf = (q, cs) => {
    const w = cs.map(c => q.sw[c]); let s;
    if (q.t === "imm") s = vec(cs.map(c => lit(q.v[c])), "vec"); else if (q.t === "r") s = `uintBitsToFloat(r${q.ix[0]}.${sw(w)})`; else if (q.t === "v") s = vec(w.map(c => S.get(q.ix[0] * 4 + c) || "0."), "vec");
    else if (q.t === "cb") { const [b, k] = q.ix; if (b === mcb) s = `M[${mp.get(k)}].${sw(w)}`; else if (b === 0 && k === 70) s = vec(w.map(c => ["W0.x", "W0.y", "W0.z", "0."][c]), "vec"); else if (b === 0 && k === 142) s = vec(w.map(() => "TIME"), "vec"); else { const r = (b === 0 ? CB0 : b === 1 ? CB1 : {})[k] || [0, 0, 0, 0]; s = vec(w.map(c => num(r[c])), "vec"); } }
    else throw new Error("source " + q.t);
    if (q.mod & 2) s = `abs(${s})`; if (q.mod & 1) s = `(-${s})`; return s;
  };
  const srcu = (q, cs) => !q.mod && q.t === "r" ? `r${q.ix[0]}.${sw(cs.map(c => q.sw[c]))}` : q.t === "imm" && !q.mod ? vec(cs.map(c => q.v[c] + "u"), "uvec") : `floatBitsToUint(${srcf(q, cs)})`;
  const B = [], put = s => B.push(s), setf = (q, e, sat) => { if (q.t === "null") return; if (sat) e = `clamp(${e},0.,1.)`; put(q.t === "r" ? `r${q.ix[0]}.${sw(q.m)}=floatBitsToUint(${e});` : `o${q.ix[0]}.${sw(q.m)}=${e};`); }, setu = (q, e) => put(q.t === "r" ? `r${q.ix[0]}.${sw(q.m)}=${e};` : `o${q.ix[0]}.${sw(q.m)}=uintBitsToFloat(${e});`);
  let nt = 0;
  for (const [n, sat, nz, a] of L) {
    if (n.startsWith("dcl_")) { if (n === "dcl_temps") nt = a[0]; continue; } if (n === "ret") continue;
    const test = () => `${srcu(a[0], [0])}${nz ? "!=" : "=="}0u`;
    if (n === "if") { put(`if(${test()}){`); continue; } if (n === "else") { put("}else{"); continue; } if (n === "endif" || n === "endloop") { put("}"); continue; } if (n === "loop") { put("for(int L=0;L<64;L++){"); continue; } if (n === "breakc") { put(`if(${test()})break;`); continue; } if (n === "discard") { put(`if(${test()})discard;`); continue; }
    const D = a[0], cs = D.m || [0], k = cs.length, f = j => srcf(a[j], cs), u = j => srcu(a[j], cs), V = k > 1 ? "vec" + k : "float";
    if (n === "add" || n === "mul" || n === "div") setf(D, f(1) + {add: "+", mul: "*", div: "/"}[n] + f(2), sat); else if (n === "mad") setf(D, `${f(1)}*${f(2)}+${f(3)}`, sat); else if (n === "min" || n === "max") setf(D, `${n}(${f(1)},${f(2)})`, sat);
    else if (n === "mov") { if (sat || D.t === "o" || a[1].mod || a[1].t === "v" || a[1].t === "cb") setf(D, f(1), sat); else setu(D, u(1)); }
    else if (/^dp[234]$/.test(n)) { const q = [0, 1, 2, 3].slice(0, +n[2]), e = `dot(${srcf(a[1], q)},${srcf(a[2], q)})`; setf(D, k === 1 ? e : `${V}(${e})`, sat); }
    else if (["sqrt", "floor", "ceil", "exp2"].includes(n)) setf(D, `${n}(${f(1)})`, sat); else if (n === "log2") setf(D, `log2(max(${f(1)},1e-12))`, sat); else if (n === "rsq") setf(D, `inversesqrt(max(${f(1)},1e-20))`, sat); else if (n === "rcp") setf(D, `${V}(1.)/${f(1)}`, sat); else if (n === "frc") setf(D, `fract(${f(1)})`, sat);
    else if (n === "ddx") setf(D, `dFdx(${f(1)})`, sat); else if (n === "ddy") setf(D, `(-dFdy(${f(1)}))`, sat); else if (n === "itof") setf(D, `${V}(${k > 1 ? "ivec" + k : "int"}(${u(1)}))`, sat); else if (n === "utof") setf(D, `${V}(${u(1)})`, sat);
    else if (CMP[n] || ICMP[n]) { const g = CMP[n] ? (j, c) => srcf(a[j], [c]) : (j, c) => n[0] === "i" ? `int(${srcu(a[j], [c])})` : srcu(a[j], [c]); setu(D, vec(cs.map(c => `(${g(1, c)}${CMP[n] || ICMP[n]}${g(2, c)}?4294967295u:0u)`), "uvec")); }
    else if (n === "and" || n === "or" || n === "xor") setu(D, u(1) + {and: "&", or: "|", xor: "^"}[n] + u(2)); else if (n === "iadd") setu(D, `${u(1)}+${u(2)}`); else if (n === "not") setu(D, "~" + u(1));
    else if (n === "movc") { const e = vec(cs.map(c => `(${srcu(a[1], [c])}!=0u?${srcu(a[2], [c])}:${srcu(a[3], [c])})`), "uvec"); if (sat) setf(D, `uintBitsToFloat(${e})`, true); else setu(D, e); }
    else if (n === "sincos") { put(`{vec4 q=vec4(${[0, 1, 2, 3].map(c => srcf(a[2], [c])).join(",")});`); for (const [j, fn] of [[0, "sin"], [1, "cos"]]) if (a[j].t !== "null") put(`r${a[j].ix[0]}.${sw(a[j].m)}=floatBitsToUint(${fn}(q.${sw(a[j].m)}));`); put("}"); }
    else if (n === "sample" || n === "sample_b" || n === "sample_l") { const t = a[2].ix[0], uv = srcf(a[1], dims.get(t) === 3 ? [0, 1] : [0, 1, 2]); setf(D, `${n === "sample_l" ? `textureLod(t${t},${uv},${srcf(a[4], [0])})` : `texture(t${t},${uv})`}.${sw(cs.map(c => a[2].sw[c]))}`, sat); }
    else throw new Error("instruction " + n);
  }
  const N = Math.max(1, used.length), ds = [...dims].sort((a, b) => a[0] - b[0]);
  return {src: `const int NM=${N};uniform vec4 M[${N}];\n${ds.map(([t, m]) => `uniform ${m === 3 ? "sampler2D" : m === 5 ? "sampler3D" : "samplerCube"} t${t};\n`).join("")}vec4 o0,o1,o2,o3,o4;\nvoid gbuffer(vec3 P,vec3 N0,vec3 X0,vec2 T,vec4 VC,float TIME,vec3 LO){\n vec3 W0=P-LO;${Array.from({length: nt}, (_, k) => `uvec4 r${k}=uvec4(0u);`).join(" ")}\n${B.join("\n")}\n}\n`, used, dims: ds};
}
