{
const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
// ---- languages. The page is written in English; a language file (window.LANG, loaded before this) has the game's own words for items and terms, and translations of the rest.
// The code keeps working with the English names inside; T is applied only where something is shown.
const LANG = window.LANG || {}, WORDS = LANG.ui || {}, CODE = LANG.code || "en", EN = CODE === "en", LOC = LANG.loc || "en-US";
const T = (s, v) => { const t = WORDS[s] ?? s ?? ""; return v ? t.replace(/\{(\w+)\}/g, (m, k) => v[k] ?? m) : t; };
const fmt = n => n.toLocaleString(LOC), of = (a, b) => T("{a} of {b}", {a:fmt(a), b:fmt(b)});
const day = (t, o = {year:"numeric"}) => new Date(t).toLocaleDateString(LOC, {month:"long", day:"numeric", ...o});
const DW = {D:T("Driller"), E:T("Engineer"), G:T("Gunner"), S:T("Scout"), A:EN ? "Shared" : T("Shared gear")};
const PAGES = {overview:T("Overview"), driller:T("Driller"), engineer:T("Engineer"), gunner:T("Gunner"), scout:T("Scout"), shared:T("Shared gear"), everything:T("All items")};
const LETTER = {driller:"D", engineer:"E", gunner:"G", scout:"S", shared:"A"};
const ORDER = ["Overclocks","Weapon frameworks","Weapon paint jobs","Traversal tool paint jobs","Armor","Armor paint jobs","Headwear","Beards","Moustaches","Sideburns","Eyebrows","Hair colors","Skin colors","Tattoos","Victory moves","Pickaxe","Bosco","Drinks","Not in the game files"];
const GROUPS = [["Equipment", ["Overclocks","Weapon frameworks","Weapon paint jobs","Traversal tool paint jobs"]], ["Cosmetics", ["Armor","Armor paint jobs","Headwear","Beards","Moustaches","Sideburns","Eyebrows","Hair colors","Skin colors","Tattoos","Victory moves"]]];
const groupOf = c => GROUPS.findIndex(g => g[1].includes(c));
const BOSCO = ["Frameworks", "Paint jobs"];
const KEY = "drg-tracker-1", NEWER = "Not in the game files";
// The line under the title: a plain sentence, or {f: file name, t: time, k: 1 when the page keeps up with the file}. Older visits stored it as English text.
const about = l => { const m = typeof l === "string" && /^Showing (.+), loaded (.+)$/.exec(l), t = m && Date.parse(m[2]); if (t) l = {f:m[1], t}; if (l?.f && CODE === "ar") l = {...l, f:`\u2066${l.f}\u2069`}; return !l ? "" : typeof l === "string" ? T(l) : l.k ? T("Keeping up with {x}, saved {d}", {x:l.f, d:new Date(l.t).toLocaleString(LOC, {month:"long", day:"numeric", hour:"numeric", minute:"2-digit"})}) : T("Showing {x}, loaded {d}", {x:l.f, d:day(l.t)}); };
let data = [], base = [], fresh = [], mono = new Set(), ids, own = new Set(), label = "", last = null, timer;
let f = {q:"", show:"missing", by:"type", cat:"", way:"", extra:false};

// "!" + key marks an item switched off by hand; keys starting with L are whole DLC packs shared by many items.
let linked = new Map();   // unlocks that come together, by group number
const has = w => !own.has("!" + w.k[0]) && w.k.some(k => own.has(k));
const src = (x, w) => x.s[w.s || 0];
// Totals and percentages only cover what the base game can give you now, so they're the same for everyone. DLC and unavailable items you have are the "+" beside them.
const counts = (x, w) => src(x, w)[3] === "ok";
const core = w => !!w.u && own.has(w.u) && !has(w);   // found, waiting at the forge
const save = () => { try { localStorage.setItem(KEY, JSON.stringify({v:2, own:[...own], label, fresh})); } catch {} };
// [have, all, unforged, extra, unknown]: extra is DLC and unavailable items you have, unknown is what a save has that the game files don't
const tally = (test, who) => { const n = [0, 0, 0, 0, 0]; for (const x of data) for (const w of x.w) if ((!who || w.w === who) && test(x, w)) add(n, x, w); return n; };
const add = (n, x, w) => { if (counts(x, w)) { n[1]++; if (has(w)) n[0]++; else if (core(w)) n[2]++; } else if (has(w)) n[x.new ? 4 : 3]++; };
// Counts whatever one unlock gives together, such as a season reward for all four dwarves, as one. It's done once everything in it is there.
const once = () => { const G = new Map(), E = new Set(); let n = 0; for (const x of data) for (const w of x.w) { const k = w.t || `s${n++}`; if (counts(x, w)) G.set(k, (G.get(k) ?? true) && has(w)); else if (!x.new && has(w)) E.add(k); } return [[...G.values()].filter(Boolean).length, G.size, 0, E.size]; };
const pct = ([h, t]) => t ? h / t * 100 : 0;

// ---- addresses. On claude.ai the pages are #names. The website (WEB) has a real address for every page, type, unlock method and item.
const SITE = window.SITE || {}, WEB = !!SITE.web, DIR = {overview:"", driller:"driller", engineer:"engineer", gunner:"gunner", scout:"scout", shared:"shared-gear", everything:"all"};
// Every language uses the same addresses and shows them in the visitor's own; only the front page also has one for each language, such as /de/.
const inLang = p => (window.LANGS || []).some(l => l[1] && l[1] === p[0]), HOME = WEB && !EN && inLang([new URL(location.href).pathname.slice(new URL(document.baseURI).pathname.length).split("/")[0]]) ? LANG.dir + "/" : "";
document.documentElement.classList.remove("swap");
let spot = "overview", lost = false, hold = false;   // hold: an item is about to open, so its address stays
const page = () => { if (WEB) return spot; const h = location.hash.slice(1); return PAGES[h] ? h : "overview"; };
const slug = t => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f'’".]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const catSlug = v => slug(v.replace("@", "").replace("|", " ")), waySlug = v => v.split("|").map(slug).join("/");
const catsAll = () => [...GROUPS.map(g => "@" + g[0]), ...ORDER, ...BOSCO.map(b => "Bosco|" + b)], waysAll = () => ids.ways.flatMap(([g,, subs]) => [g, ...subs.map(([s]) => `${g}|${s}`)]);
// o: what to add to the address beyond the page itself
function link(k, cat = "", way = "", o = {}) {
  if (!WEB) return "#" + k;
  const own = k === "everything" && !cat && (way || o.by === "way"), p = own ? `unlocks/${way ? waySlug(way) + "/" : ""}` : `${DIR[k] ? DIR[k] + "/" : ""}${cat ? catSlug(cat) + "/" : ""}`, q = new URLSearchParams();
  if (way && !own) q.set("unlock", waySlug(way).replace("/", ".")); if (o.by === "way" && !own) q.set("sort", "unlock"); if (o.by === "type" && own) q.set("sort", "type");
  if (o.show && o.show !== "missing") q.set("show", o.show); if (o.q) q.set("q", o.q); if (o.extra) q.set("dlc", "1");
  return (p || HOME || "./") + (`${q}` ? "?" + q : "");
}
const here = () => link(page(), f.cat, f.way, f);
// Reads an address into the page's state. fresh: opened directly, so anything it doesn't mention goes back to normal.
function route(url, fresh) {
  const root = new URL(document.baseURI), u = new URL(url, root), p = decodeURIComponent(u.pathname.slice(root.pathname.length)).split("/").filter(x => x && x !== "index.html"), q = u.searchParams; let item = null; if (WEB && inLang(p)) { p.shift(); if (p.length && url === location.href) try { history.replaceState(null, "", root.pathname + p.join("/") + "/" + u.search); } catch {} }
  lost = hold = false; f.cat = f.way = f.q = "";
  if (p[0] === "item" && p[1]) { item = data.findIndex(x => x.id === p[1]); if (item < 0) { item = null; lost = true; } spot = "everything"; f.cat = item === null ? "" : data[item].c; f.by = "type"; hold = item !== null; return item; }
  if (p[0] === "unlocks") { spot = "everything"; f.by = "way"; f.way = p[1] ? waysAll().find(w => waySlug(w) === p.slice(1).join("/")) || "" : ""; lost = !!p[1] && !f.way; }
  else { const k = Object.keys(DIR).find(k => DIR[k] === (p[0] || "")); spot = k || "overview"; f.by = "type"; f.cat = p[1] && k ? catsAll().find(c => catSlug(c) === p[1]) || "" : ""; lost = !k || !!p[1] && !f.cat; }
  if (q.get("unlock")) f.way = waysAll().find(w => waySlug(w) === q.get("unlock").replace(".", "/")) || f.way;
  if (q.get("sort")) f.by = q.get("sort") === "unlock" ? "way" : "type"; f.q = q.get("q") || "";
  if (q.get("show") || fresh) f.show = ["missing", "forge", "have", "all"].includes(q.get("show")) ? q.get("show") : "missing"; if (q.has("dlc") || fresh) f.extra = q.has("dlc");
  return null;
}
// Titles for the browser tab; build.mjs writes the same ones into the pages.
const wayName = v => { const [g, w] = v.split("|"); if (!EN) return w && /^(Perf|Cosmetic trees)/.test(g) ? `${T(g)}, ${T(w)}` : T(w || g); return w ? w + ({"Performance passes":" performance pass", "Cosmetic trees":" cosmetic tree"}[g] || "") : g; };
function headline() {
  if (!EN) { const p = page(), dwarf = LETTER[p] && p !== "shared", what = V ? "" : [f.cat && T(f.cat.replace("@", "").replace("|", " ")), f.way && wayName(f.way)].filter(Boolean).join(", "); return V ? `${V.x.n}, ${kindOf(V.x)}` : what ? dwarf ? `${PAGES[p]}: ${what}` : what : p === "everything" && f.by === "way" ? T("All unlock methods") : p === "overview" ? "" : PAGES[p]; }
  if (V) return `${V.x.n}, ${kindOf(V.x)}`;
  const p = page(), c = f.cat.replace("@", "").replace(/\|(.)/, (_, l) => " " + l.toLowerCase()), dwarf = LETTER[p] && p !== "shared";
  return [c ? dwarf ? `${PAGES[p]} ${c.toLowerCase()}` : {Pickaxe:"Pickaxe parts", Bosco:"Bosco unlocks"}[c] || c : dwarf ? `${PAGES[p]} unlocks` : p === "everything" && f.by === "way" ? f.way ? "" : "All unlock methods" : p === "overview" ? "" : PAGES[p], f.way && wayName(f.way)].filter(Boolean).join(", ");
}
const titled = () => { if (WEB) { const t = headline(); document.title = t ? `${t} | Deep Rock Galactic Unlock Tracker` : EN ? "DRG Unlock Tracker | Deep Rock Galactic overclocks and cosmetics" : `DRG Unlock Tracker | ${T("Deep Rock Galactic unlocks")}`; } };
const stay = () => { if (WEB && !V && !hold) { try { history.replaceState(null, "", here()); } catch {} titled(); } };
const say = (text, good) => { const m = $("msg"); m.hidden = !text; m.className = good ? "good" : ""; m.firstElementChild.textContent = text; };

// Orange icons have a small sheet of their own (mono.webp, made by the build), in the order of mono. Safari is far too slow at tinting them from the full sheet.
const MONO = 8, cellAt = n => { const k = [...mono].indexOf(n); return `${k % MONO / (MONO - 1) * 100}% ${Math.floor(k / MONO) / (Math.ceil(mono.size / MONO) - 1) * 100}%`; };
const ic = n => n == null ? "" : mono.has(n) ? `<i class="ic m" aria-hidden="true" style="--p:${cellAt(n)}"></i>` : n >= 5000 ? `<i class="ic b" aria-hidden="true" style="background-position:${(n - 5000) % ids.wear[0] / (ids.wear[0] - 1) * 100}% ${Math.floor((n - 5000) / ids.wear[0]) / (ids.wear[1] - 1) * 100}%"></i>` : `<i class="ic" aria-hidden="true" style="background-position:${n % ids.cols / (ids.cols - 1) * 100}% ${Math.floor(n / ids.cols) / (ids.rows - 1) * 100}%"></i>`;
const bar = n => `<div class="bar"><i style="width:${pct(n)}%"></i>${n[2] ? `<i style="width:${n[2] / n[1] * 100}%"></i>` : ""}</div>`;
const plus = n => n[3] ? ` <span class="plus" dir="ltr" title="${T("+ is DLC and unavailable items")}">+${fmt(n[3])}</span>` : "";
// "12 of 40 +3"; only the number when nothing here belongs to the totals
const score = n => n[1] ? `${of(n[0], n[1])}${plus(n)}` : n[3] ? plus(n).trim() : n[4] ? fmt(n[4]) : T("None yet"), any = n => n[1] || n[3] || n[4];
const unf = n => T("{n} unforged", {n:fmt(n)}), forge = n => n ? `, <span class="tag">${unf(n)}</span>` : "";
const inCat = (x, w, v) => !v || (v[0] === "@" ? GROUPS.some(g => g[0] === v.slice(1) && g[1].includes(x.c)) : v.startsWith("Bosco|") ? x.c === "Bosco" && +w.g[1] === BOSCO.indexOf(v.slice(6)) : x.c === v);
const groupIcon = g => g ? ids.icons.group.Cosmetics : ids.icons.group[LETTER[page()]] ?? ids.icons.group.E;
// Where an unlock is listed: its method, plus the event for retired anniversary hats (x.a). Totals still count it once.
const spots = (x, w) => x.a ? [src(x, w), [...x.a, ...src(x, w).slice(2)]] : [src(x, w)];
const inWay = (x, w, v) => { const [g, s] = v.split("|"); return spots(x, w).some(m => m[0] === g && (!s || m[1] === s)); };

// The page tabs show only their icons when the names don't all fit.
function fit() { const n = $("nav"); const over = () => n.scrollWidth > n.clientWidth + 1; n.classList.remove("tight", "snug"); if (!EN) n.classList.toggle("snug", over()); if (over()) { n.classList.remove("snug"); n.classList.add("tight"); } }
new ResizeObserver(fit).observe($("nav").parentElement); document.fonts?.ready.then(fit);
function nav() {
  const p = page();
  $("nav").innerHTML = Object.entries(PAGES).map(([k, n]) => `<a href="${link(k)}" title="${n}"${k === p ? ' aria-current="page"' : ""}>${ic(LETTER[k] ? ids.icons.cls[LETTER[k]] : ids.icons.page[k])}<span>${n}</span></a>`).join("");
  fit();
  $("who").textContent = about(label);
}

let wide = new Set();   // dwarves whose section is opened up on the overview
function overview() {
  stay();
  const all = tally(() => true), un = once();
  // A full ring has no gray in it at all, or a sliver would show at the top where the sweep ends.
  const ring = n => n[0] === n[1] ? "background:var(--c)" : n[0] + n[2] === n[1] ? `background:conic-gradient(var(--c) ${pct(n)}%,var(--U) 0)` : `--v:${pct(n)}%;--u:${pct([n[0] + n[2], n[1]])}%`;
  // Folded, a section is one row of hexagons with only their icons; what they stand for is in the tooltip.
  const strip = (k, l) => `<div class="strip" style="--m:${Math.max(15, l.length)}">${l.map(([c, n]) => { const t = `${T(c)}: ${score(n).replace(/<[^>]+>/g, "")}${n[2] ? `, ${unf(n[2])}` : ""}`; return `<a href="${link(k, c)}" data-cat="${esc(c)}" title="${esc(t)}" aria-label="${esc(t)}"><div class="ring" style="${ring(n)}">${ic(ids.icons.type[c])}</div></a>`; }).join("")}</div>`;
  const block = (k, who) => {
    const rings = l => `<div class="rings">${l.map(([c, n]) => `<a href="${link(k, c)}" data-cat="${esc(c)}"><div class="ring num" style="${ring(n)}"><b>${n[1] ? `${n[0]}<small>${EN ? "of" : "/"} ${n[1]}</small>${plus(n)}` : score(n)}</b></div><span>${ic(ids.icons.type[c])}${esc(T(c))}</span></a>`).join("")}</div>`;
    const tot = tally(() => true, who), cats = ORDER.map(c => [c, tally(x => x.c === c, who)]).filter(c => any(c[1])), open = wide.has(who);
    return `<section class="dw" style="--c:var(--${who})"><div class="fold"><a class="lane" href="${link(k)}" data-all><span class="hx">${ic(ids.icons.face[who])}</span><h2>${PAGES[k]}<span class="num">${score(tot)}${tot[2] ? `, ${unf(tot[2])}` : ""}</span></h2><b>${Math.floor(pct(tot))}%</b>${bar(tot)}</a><button data-fold="${who}" aria-expanded="${open}" aria-controls="full${who}" aria-label="${PAGES[k]}"></button></div>
    ${strip(k, cats)}<div class="full" id="full${who}"${open ? "" : " hidden"}>${GROUPS.map(([g, l], gi) => { const in_ = cats.filter(c => l.includes(c[0])); if (!in_.length) return ""; const n = tally(x => l.includes(x.c), who); return `<h3><a href="${link(k, "@" + g)}" data-cat="@${g}">${ic(gi ? ids.icons.group.Cosmetics : ids.icons.group[who])}${T(g)}</a><span class="num">${score(n)}${forge(n[2])}</span></h3>${rings(in_)}`; }).join("")}${cats.some(c => groupOf(c[0]) < 0) ? rings(cats.filter(c => groupOf(c[0]) < 0)) : ""}</div></section>`;
  };
  const line = (v, n, i, top) => { const c = tally((x, w) => inWay(x, w, v)); return !any(c) ? "" : `<a href="${link("everything", "", v)}" data-way="${esc(v)}"${top ? ' class="top"' : ""}>${ic(i)}<span>${esc(T(n))}</span><span class="num">${score(c)}</span>${c[1] ? bar(c) : ""}</a>`; };
  $("main").innerHTML = `<section class="dw hero" style="--c:var(--O)"><h2>${T("{n} items to go", {n:fmt(all[1] - all[0])})}</h2><button id="snap" aria-haspopup="dialog">${T("Save as image")}</button><p class="num"><b>${T("{a} of {b} items", {a:fmt(all[0]), b:fmt(all[1])})}</b>${plus(all)}, ${Math.floor(pct(all))}%${forge(all[2])}<small>${T("Each dwarf's items count separately")}</small></p>${bar(all)}
    <p class="num"><b>${T("{a} of {b} unlocks", {a:fmt(un[0]), b:fmt(un[1])})}</b>${plus(un)}, ${Math.floor(pct(un))}%<small>${T("Items unlocked together count once")}</small></p>${bar(un)}${all[3] ? `<p class="num key"><small>${T("+ is DLC and unavailable items")}</small></p>` : ""}</section>` +
    Object.entries(LETTER).map(([k, w]) => block(k, w)).join("") +
    `<section class="dw"><h2>${T("By unlock method")}</h2><div class="ways">${ids.ways.map(([g, i, subs]) => { const top = line(g, g, i, true); return top && `<div class="way">${top}${subs.map(([s, j]) => line(`${g}|${s}`, s, j)).join("")}</div>`; }).join("")}</div></section>`;
}

function scoped() {
  const who = LETTER[page()];
  return data.map((x, i) => ({x, i, w:who ? x.w.filter(w => w.w === who) : x.w})).filter(r => r.w.length);
}

function shell() {
  const rows = scoped();
  if (f.cat && !rows.some(r => r.w.some(w => inCat(r.x, w, f.cat)))) f.cat = "";
  if (f.way && !rows.some(r => r.w.some(w => inWay(r.x, w, f.way)))) f.way = "";
  $("main").innerHTML = `<h2 class="head">${PAGES[page()]}</h2>
  <div class="tools"><div class="seg" role="group" aria-label="${T("Show")}">${[["all","All"],["missing","Missing"],["forge","Unforged"],["have","Unlocked"]].map(([k, n]) => `<button data-show="${k}" aria-pressed="${f.show === k}">${T(n)}</button>`).join("")}</div>
  <div class="seg" role="group" aria-label="${T("Group by")}">${[["type","By type"],["way","By unlock method"]].map(([k, n]) => `<button data-by="${k}" aria-pressed="${f.by === k}">${T(n)}</button>`).join("")}</div>
  <div class="picks"><div class="pick"><button class="drop" id="cat" aria-haspopup="listbox" aria-expanded="false" aria-label="${T("Type")}"></button><button class="x" data-clear="cat" aria-label="${EN ? "Reset to all types" : T("All types")}" title="${EN ? "Reset to all types" : T("All types")}" hidden><svg viewBox="0 0 14 14" aria-hidden="true"><path d="M2 2l10 10M12 2L2 12"/></svg></button></div>
  <div class="pick"><button class="drop" id="way" aria-haspopup="listbox" aria-expanded="false" aria-label="${T("Unlock method")}"></button><button class="x" data-clear="way" aria-label="${EN ? "Reset to all unlock methods" : T("All unlock methods")}" title="${EN ? "Reset to all unlock methods" : T("All unlock methods")}" hidden><svg viewBox="0 0 14 14" aria-hidden="true"><path d="M2 2l10 10M12 2L2 12"/></svg></button></div></div>
  <input type="search" id="q" placeholder="${T("Search items")}" aria-label="${T("Search items")}" value="${esc(f.q)}">
  <label><input type="checkbox" id="extra"${f.extra ? " checked" : ""}> ${T("Also show DLC and unavailable items I don't have")}</label></div>
  <p id="count" class="num" role="status"></p><div id="list"></div>`;
  list();
}

const cmp = (a, b) => { for (let i = 0; i < a.length; i++) { const d = typeof a[i] === "number" ? a[i] - b[i] : a[i].localeCompare(b[i], CODE, {numeric:true}); if (d) return d; } return 0; };
const TYPES = ["Clean", "Balanced", "Unstable"], WHO = "DEGSA";
const range = l => { const n = l.map(d => +/\d+$/.exec(d)?.[0]), a = Math.min(...n), b = Math.max(...n); return n.every(Boolean) ? (a === b ? `${a}` : T("{a} to {b}", {a, b})) : ""; };
const price = p => EN ? `${fmt(p[0])} credits${p[1] ? `, player rank ${p[1]}` : ""}` : `${fmt(p[0])} ${T("Credits")}${p[1] ? `, ${T("Player rank")} ${p[1]}` : ""}`;
// "Level 5", "Mastery 4" and so on; longer ones are in the language file whole
const det = s => { if (EN || !s || WORDS[s]) return T(s); const m = /^(Level|Mastery|Reward|Player rank) (\d+)$/.exec(s); return !m ? s : m[1] === "Level" || m[1] === "Reward" ? T(`${m[1]} {n}`, {n:m[2]}) : `${T(m[1])} ${m[2]}`; };

// One icon and name for each thing an entry can be unlocked for: a dwarf, a weapon, a pickaxe part.
function forWhat(w) {
  const I = ids.icons, k = w.g[0], n = +w.g.slice(1);
  if (k === "w") return {n:T(ids.weapons[n][0]), i:ids.weapons[n][1], o:n};
  if (k === "p") return {n:T(I.parts[n][0]), i:I.parts[n][1], o:n};
  if (k === "b") return {n:T(I.bosco[n][0]), i:I.bosco[n][1], o:n};
  return {n:DW[k], i:I.cls[k], o:WHO.indexOf(k)};
}

// Short requirement line under the name; the tooltip has the full story.
function detail(x, ws) {
  if (x.new) return f.by === "way" ? "" : T(NEWER);
  const S = [...new Set(ws.map(w => src(x, w)))], a = S[0], way = f.by === "way", places = [...new Set(S.map(s => s[1] || s[0]))];
  if (S.some(s => s[3] !== "ok") && S.length === 1) return way ? "" : a[0] === "Paid DLC" ? T(a[1]) : T(a[1] === "Past events" ? "Past event" : "Unused or exclusive");
  if (places.length > 1) return T("{n} ways to unlock", {n:places.length});
  const where = way ? "" : !EN ? /^(Perf|Cosmetic trees)/.test(a[0]) ? `${T(a[0])} ${/\d/.exec(a[1])[0]}` : T(a[1]) : (/^Season \d/.exec(a[1])?.[0] ?? a[1] ?? "") + (a[0] === "Performance passes" ? " pass" : a[0] === "Cosmetic trees" ? " tree" : "");
  let how = S.length === 1 ? a[5] ? price(a[5]) : det(a[2]) : a[5] ? T("Price varies by dwarf") : range(S.map(s => s[2])) ? EN ? `Levels ${range(S.map(s => s[2]))}` : T("Level {n}", {n:range(S.map(s => s[2]))}) : T("Varies");
  if (x.c === "Overclocks") return T(x.t);
  if (a[0] === "Matrix Cores") return [way ? "" : EN ? "Matrix Core" : T("Matrix Cores"), T(x.r)].filter(Boolean).join(", ");
  return [where, how].filter(Boolean).join(way ? "" : ": ") || (way ? "" : T(a[0]));
}
// Sorted by unlock method there are no type headings, so the line names the type.
const brief = (x, ws) => [f.by === "way" && x.c !== "Overclocks" ? T(x.c) : "", detail(x, ws)].filter(Boolean).join(", ");

const model = (x, w) => w.m || x.m;
const EYE = '<path d="M12 3.500h4.500V8M8 16.500H3.500V12M16.500 3.500 11.500 8.500M3.500 16.500l5-5"/>';
const pic = (x, i, n) => WEB && !solid(x) ? `<button class="pic" data-view="${i}" aria-label="${EN ? `View ${esc(x.n)}` : `${T("View")}: ${esc(x.n)}`}" title="${T("View")}">${ic(n)}<svg viewBox="0 0 20 20" aria-hidden="true">${EYE}</svg></button>` : x.w.some(w => model(x, w)) ? `<button class="pic" data-view="${i}" aria-label="${EN ? `View ${esc(x.n)} in 3D` : `${T("View in 3D")}: ${esc(x.n)}`}" title="${T("View in 3D")}">${ic(n)}<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 10a7 3.4 0 1 0 5-3.2M8 3.6v3.6h3.4"/></svg></button>` : ic(n);

const INFO = '<svg viewBox="0 0 27 30" aria-hidden="true"><path d="M13.500 1.500 25 8.200v13.600L13.500 28.500 2 21.800V8.200z"/><path class="i" d="M11.500 7h4v3.600h-4zM10 12.500h5.500V20H18v2.600H9.500V20H12v-4.900h-2z"/></svg>';
function card({x, i, w:ws, k:key}) {
  const one = ws.length === 1, guns = ws.some(w => w.g[0] === "w"), color = new Set(ws.map(w => w.w)).size === 1 ? ws[0].w : LETTER[page()] || "A";
  const list = ws.map(w => ({w, j:x.w.indexOf(w), ...forWhat(w)})).sort((a, b) => WHO.indexOf(a.w.w) - WHO.indexOf(b.w.w) || a.o - b.o);
  const state = w => EN ? has(w) ? w.u ? "forged" : "unlocked" : core(w) ? "found, not forged" : "missing" : T(has(w) ? w.u ? "Forged" : "Unlocked" : core(w) ? "Unforged" : "Missing");
  const face = pic(x, i, (one || page() !== "everything" ? ws[0].i : null) ?? x.i), line = [esc(brief(x, ws)), one && core(ws[0]) ? `<span class="tag">${T("Unforged")}</span>` : ""].filter(Boolean).join(", ");
  const head = `${face}<b>${esc(x.n)}</b><button class="info" data-tip="${i}" aria-expanded="false" aria-label="${EN ? `Details for ${esc(x.n)}` : `${T("Details")}: ${esc(x.n)}`}">${INFO}</button><p>${line}</p>`;
  if (one) return `<div data-k="${esc(key)}" class="it one${has(ws[0]) ? " done" : core(ws[0]) ? " core" : ""}" style="--c:var(--${color})"><button class="hit" data-i="${i}" data-j="${list[0].j}" aria-label="${esc(`${x.n}, ${list[0].n}: ${state(ws[0])}`)}"></button>${head}</div>`;
  // One unlock gives everything here: the whole card is a button too.
  const pack = ws[0].t && ws.every(w => w.t === ws[0].t) ? `<button class="hit" data-i="${i}" data-j="${list[0].j}" aria-label="${esc(`${x.n}, ${EN ? "all" : T("All")}: ${state(ws[0])}`)}"></button>` : "";
  // Weapon buttons: one row per dwarf, as wide as the dwarf with the most.
  const per = [..."DEGSA"].map(k => list.filter(l => l.w.w === k)).filter(l => l.length), most = Math.max(...per.map(l => l.length));
  const cols = per.length === 1 ? Math.min(6, most) : most === 1 ? per.length : most;
  const chip = ({w, j, n, i:p}, first) => `<button data-i="${i}" data-j="${j}" style="--c:var(--${w.w})${guns && first && most > 1 ? ";grid-column-start:1" : ""}" class="${has(w) ? "got" : core(w) ? "core" : ""}" aria-label="${esc(`${x.n}, ${n}: ${state(w)}`)}" title="${esc(`${n}: ${state(w)}`)}">${ic(p)}</button>`;
  return `<div data-k="${esc(key)}" class="it${ws.every(has) ? " done" : ""}" style="--c:var(--${color})">${pack}${head}<div class="chips${guns ? " guns" : ""}" style="--n:${cols}">${per.map(l => l.map((c, k) => chip(c, !k)).join("")).join("")}</div></div>`;
}

function tipHtml(x, ws) {
  const I = ids.icons, oc = x.c === "Overclocks", many = new Set(ws.map(w => w.g)).size > 1;
  const tint = (n, c) => { const p = `${n % ids.cols / (ids.cols - 1) * 100}% ${Math.floor(n / ids.cols) / (ids.rows - 1) * 100}%`; return `<i class="ic tint ${c || ""}" style="--m:url(icons.webp);-webkit-mask-size:var(--sheet);mask-size:var(--sheet);-webkit-mask-position:${p};mask-position:${p}"></i>`; };
  const pics = l => `<span class="for">${l.map(forWhat).sort((a, b) => a.o - b.o).map(t => ic(t.i).replace("<i ", `<i title="${esc(t.n)}" `)).join("")}</span>`;
  const money = l => l.map(([r, n]) => `<span>${ic(r === "Credits" ? I.credits : I.res[r])}${fmt(n)} ${esc(T(r))}</span>`).join("");
  const split = key => { const m = new Map(); for (const w of ws) { const k = key(w); (m.get(k) || m.set(k, []).get(k)).push(w); } return [...m]; };
  let h = `<header>${ic(x.i)}<b>${esc(x.n)}</b><span>${esc(oc ? EN ? `${x.t} overclock, ${ids.weapons[x.wp][0]}` : `${T(x.t)}, ${T(ids.weapons[x.wp][0])}` : [T(x.c), T(x.r)].filter(Boolean).join(", "))}</span></header>`;
  if (x.d) h += `<p class="quote">${esc(x.d)}</p>`;
  if (x.e) h += `<h6>${T("Effects")}</h6><ul>${x.e.map(([t, g]) => `<li class="${g ? "good" : "bad"}">${tint(I.tri, "tri")}<span>${esc(t)}</span></li>`).join("")}</ul>`;
  if (x.q) h += `<h6>${T("Stat changes")}</h6><ul class="nums">${x.q.map(([l, k, v, g]) => `<li class="${g ? "good" : "bad"}">${tint(I.stat[k])}<span>${esc(T(l))}</span><span class="val num">${esc(v)}</span></li>`).join("")}</ul>`;
  const off = src(x, ws[0])[3];
  if (x.u && (off === "none" || off === "past")) h += `<h6>${T("How it was obtained")}</h6><p style="margin:0">${esc(T(x.u[0]))}${x.u[1] ? ` <small>${esc(T("Source: {x}", {x:T(x.u[1])}))}</small>` : ""}</p>`;
  else {
    const S = split(w => src(x, w)).sort((a, b) => a[0][4] - b[0][4]);
    if (!x.new) h += `<h6>${T("How to unlock")}</h6><ul>${S.map(([m, l]) => `<li>${S.length > 1 && many ? pics(l) : ""}<span>${esc((EN ? [m[1] || m[0], m[0] === "Performance passes" ? "performance pass" : m[0] === "Cosmetic trees" ? "cosmetic tree" : m[0] === "Paid DLC" ? "paid DLC" : "", m[2]] : [wayName(`${m[0]}|${m[1]}`), m[0] === "Paid DLC" && T("Paid DLC"), det(m[2])]).filter(Boolean).join(", "))}${m[5] ? `<span class="cost"><span>${ic(I.credits)}${fmt(m[5][0])} ${T("Credits")}</span>${m[5][1] ? `<span>${ic(I.rank)}${T("Player rank")} ${m[5][1]}</span>` : ""}</span>` : ""}</span></li>`).join("")}</ul>`;
  }
  if (x.b) for (const [k, t] of [["u", "Cost to unlock"], ["p", "Cost per round"]]) if (x.b[k]) h += `<h6>${T(t)}</h6><div class="cost num">${money(x.b[k])}${k === "u" && x.b.r ? `<span>${ic(I.rank)}${T("Player rank")} ${x.b.r}</span>` : ""}</div>`;
  if (x.f) { const C = split(w => w.f || 0); h += `<h6>${T(C.length > 1 ? "Forge cost by dwarf" : "Forge cost")}</h6><ul>${C.map(([k, l]) => `<li>${C.length > 1 ? pics(l) : ""}<span class="cost num">${money(x.f[k])}</span></li>`).join("")}</ul>`; }
  return h;
}

let tipFor = null, pinned = false;
function closeTip() { if (tipFor) tipFor.setAttribute("aria-expanded", "false"); tipFor = null; pinned = false; $("tip").hidden = true; }
function openTip(b, pin) {
  if (tipFor && tipFor !== b) closeTip();
  tipFor = b; pinned = pin || pinned;
  const r = scoped().find(r => r.i === +b.dataset.tip), t = $("tip");
  if (!r) return;
  t.innerHTML = tipHtml(r.x, r.w); t.hidden = false; t.scrollTop = 0; t.style.pointerEvents = pinned ? "auto" : "none";
  b.setAttribute("aria-expanded", "true");
  const a = b.getBoundingClientRect(), w = t.offsetWidth, h = t.offsetHeight, W = document.documentElement.clientWidth, H = innerHeight;
  const left = a.right + 10 + w < W ? a.right + 10 : a.left - 10 - w > 0 ? a.left - 10 - w : Math.max(12, Math.min(a.right - w, W - w - 12));
  const side = left > a.right || left + w < a.left;
  const top = side ? a.top - 20 : a.bottom + 8 + h < H ? a.bottom + 8 : a.top - 8 - h > 0 ? a.top - 8 - h : H - h - 12;
  t.style.left = left + "px"; t.style.top = Math.max(12, Math.min(top, H - h - 12)) + "px";
}

// Which headings an entry sits under: g is the big one, s the one inside it, t a small label inside that.
function place(x, m, w) {
  const I = ids.icons, o = ids.ways.findIndex(w => w[0] === m[0]), [, wi, subs] = ids.ways[o], p = subs.findIndex(s => s[0] === m[1]);
  const type = {n:x.c, i:I.type[x.c], o:ORDER.indexOf(x.c)}, gun = x.c === "Overclocks" ? {n:ids.weapons[x.wp][0], i:ids.weapons[x.wp][1], o:x.wp, c:page() === "everything" ? I.cls[ids.weapons[x.wp][2]] : null} : null;
  // Only the chosen dimension gets headings; overclocks also keep their weapon.
  if (f.by === "way") return [{n:m[0], i:wi, o}, m[1] ? {n:m[1], i:subs[p]?.[1], o:p} : null, gun];
  const g = groupOf(x.c);
  if (g >= 0) return [{n:GROUPS[g][0], i:groupIcon(g), o:g}, type, gun];
  return [{...type, o:type.o + 9}, x.c === "Bosco" ? {n:BOSCO[+w.g[1]], i:I.bosco[+w.g[1]][1], o:+w.g[1]} : null, null];
}

function order(x, ws, m) {
  const g = ids.ways.findIndex(w => w[0] === m[0]), p = m[1] ? ids.ways[g][2].findIndex(s => s[0] === m[1]) : 0, all = new Set(ws.map(w => w.w)).size;
  if (x.c === "Overclocks") return [0, 0, x.wp, TYPES.indexOf(x.t), 0, 0, x.n];
  return [ORDER.indexOf(x.c), g, p, Math.min(...(x.a ? [m[4]] : []), ...ws.map(w => src(x, w)).filter(s => s[0] === m[0] && s[1] === m[1]).map(s => s[4])), all > 1 ? 0 : 1, all > 1 ? 0 : WHO.indexOf(ws[0].w), x.n];
}

// keep: after ticking an item, the same cards stay on screen so nothing moves; a new filter sorts them out again.
let shown = new Set(), vis = new Set();
function build(keep) {
  const q = f.q.trim().toLowerCase(), tree = new Map(), who = LETTER[page()] || "A", way = f.by === "way";
  const cats = new Set(), ways = new Set();   // filter choices that would list something
  const sum = [0, 0, 0, 0, 0], join = (a, b) => b.forEach((v, i) => a[i] += v);
  for (const {x, i, w:all} of scoped()) {
    const wp = x.wp != null ? ids.weapons[x.wp][0] : "", text = q && `${x.n} ${x.c} ${x.t || ""} ${x.r || ""} ${wp}${EN ? "" : ` ${x.en || ""} ${T(x.c)} ${T(x.t)} ${T(x.r)} ${T(wp)}`}`.toLowerCase();
    const now = w => counts(x, w) || f.extra && !x.new || has(w);
    let ws = all.filter(w => now(w) || keep && vis.has(w));
    if (q && !text.includes(q)) ws = ws.filter(w => `${src(x, w).slice(0, 3).join(" ")} ${EN ? "" : `${T(src(x, w)[0])} ${T(src(x, w)[1])} ${det(src(x, w)[2])}`} ${forWhat(w).n}`.toLowerCase().includes(q));
    if (!ws.length) continue;
    const some = l => l.length > 0, live1 = l => seen(l.filter(now)), seen = l => f.show === "missing" ? l.some(w => !has(w) && !core(w)) : f.show === "forge" ? l.some(core) : f.show === "have" ? l.some(has) : some(l);
    const mine = ws.filter(w => inCat(x, w, f.cat)), byWay = f.way ? ws.filter(w => inWay(x, w, f.way)) : ws, inside = mine.filter(w => byWay.includes(w));
    if (live1(byWay)) { cats.add(x.c); const g = groupOf(x.c); if (g >= 0) cats.add("@" + GROUPS[g][0]); if (x.c === "Bosco") for (const k of [0, 1]) { const l = byWay.filter(w => +w.g[1] === k); if (live1(l)) cats.add("Bosco|" + BOSCO[k]); } }
    if (mine.length) for (const m of mine.flatMap(w => spots(x, w))) if (live1(mine.filter(w => inWay(x, w, m[0])))) { ways.add(m[0]); if (live1(mine.filter(w => inWay(x, w, `${m[0]}|${m[1]}`)))) ways.add(`${m[0]}|${m[1]}`); }
    if (!inside.length) continue;
    // By unlock method, an entry appears under each method it has; by type it stays whole, under its main method.
    const parts = new Map();
    for (const w of inside) for (const m of way ? spots(x, w).filter(m => !f.way || m[0] === f.way.split("|")[0] && (!f.way.includes("|") || m[1] === f.way.split("|")[1])) : [src(x, w)]) { const k = way ? `${m[0]}|${m[1]}` : x.c === "Bosco" ? w.g : ""; if (!parts.has(k)) parts.set(k, Object.assign([], {m:way ? m : null})); parts.get(k).push(w); }
    for (const w of inside) add(sum, x, w);
    for (const [pk, l] of parts) {
      const freq = m => l.filter(w => src(x, w)[0] === m[0] && src(x, w)[1] === m[1]).length;
      const m = l.m || l.map(w => src(x, w)).sort((a, b) => freq(b) - freq(a))[0], got = [0, 0, 0, 0, 0]; for (const w of l) add(got, x, w);
      const path = place(x, m, l[0]), nodes = [], key = `${i}:${pk}`;
      let at = tree;
      for (const p of path.slice(0, 2).map(p => p || {n:"", o:-1})) { const n = at.get(p.n) || at.set(p.n, {...p, sum:[0, 0, 0, 0, 0], kids:new Map(), rows:[]}).get(p.n); join(n.sum, got); nodes.push(n); at = n.kids; }
      if (path[2]) { const L = nodes[1].labs ??= new Map(), n = L.get(path[2].n) || L.set(path[2].n, {sum:[0, 0, 0, 0, 0]}).get(path[2].n); join(n.sum, got); }
      if (!keep) for (const w of l) vis.add(w);
      if (keep ? keep.has(key) : seen(l)) nodes[1].rows.push({x, i, w:l, k:key, label:path[2], key:order(x, l, m)});
    }
  }
  const num = (n, id) => `<span class="num" data-h="${esc(id)}">${score(n.sum)}${forge(n.sum[2])}</span>`, by = (a, b) => a.o - b.o, meter = (n, id) => n.sum[1] ? `<div class="meter" data-h="${esc(`bar ${id}`)}">${bar(n.sum)}</div>` : "";
  const cards = (S, id) => { let out = "", last; for (const r of S.rows.sort((a, b) => cmp(a.key, b.key))) { const l = r.label?.n; if (out === "" || l !== last) out += `${out ? "</div>" : ""}${l ? `<h5>${ic(r.label.c)}${ic(r.label.i)}<span>${esc(T(l))}</span>${num(S.labs.get(l), `${id}/${l}`)}${meter(S.labs.get(l), `${id}/${l}`)}</h5>` : ""}<div class="grid">`; last = l; out += card(r); } return out + "</div>"; };
  const SEP = EN ? ", " : " · ", [h, t, u] = sum, count = t ? `${T("{n} missing", {n:fmt(t - h - u)})}${u ? `${SEP}${unf(u)}` : ""}${SEP}${T("{a} of {b} unlocked", {a:fmt(h), b:fmt(t)})}${plus(sum)}` : any(sum) ? `${T("Unlocked")}: ${score(sum)}` : T("None yet");
  const html = [...tree.values()].sort(by).map(G => { const subs = [...G.kids.values()].filter(S => S.rows.length).sort(by); return subs.length ? `<section class="big" style="--c:var(--${who})"><h3>${ic(G.i)}<span>${esc(T(G.n))}</span>${num(G, G.n)}${meter(G, G.n)}</h3>${subs.map(S => `${S.n ? `<h4>${ic(S.c)}${ic(S.i)}<span>${esc(T(S.n))}</span>${num(S, `${G.n}/${S.n}`)}${meter(S, `${G.n}/${S.n}`)}</h4>` : ""}${cards(S, `${G.n}/${S.n}`)}`).join("")}</section>` : ""; }).join("")
    || `<div class="none">${any(sum) && t === h && f.show === "missing" ? `${T("Everything here is unlocked.")} <button data-show="all" style="margin-inline-start:10px">${T("Show the items")}</button>` : T(f.show === "forge" && !q ? "Nothing here is waiting at the forge." : "No items match. Clear the search or choose other filters.")}</div>`;
  return {html, count, cats, ways, keys:[...tree.values()].flatMap(G => [...G.kids.values()].flatMap(S => S.rows.map(r => r.k)))};
}

function list() {
  closeTip(); vis.clear(); stay();
  const r = build();
  shown = new Set(r.keys); live = {cat:r.cats, way:r.ways};
  for (const [id, none] of [["cat", "All types"], ["way", "All unlock methods"]]) {
    const o = choices(id).find(o => o.v === f[id]), b = $(id);
    b.innerHTML = f[id] && o ? `${ic(o.i)}<span>${esc(o.n)}</span>` : `<span>${T(none)}</span>`;
    b.setAttribute("aria-label", `${T(id === "cat" ? "Type" : "Unlock method")}: ${f[id] && o ? o.n : T(none)}`);
    b.nextElementSibling.hidden = !f[id]; b.classList.toggle("on", !!f[id]);
  }
  $("count").innerHTML = r.count; $("list").innerHTML = r.html;
}

// Redraw only what changed, in place, so the page doesn't move.
function refresh() {
  closeTip();
  if (page() === "overview") { overview(); return; }
  const r = build(shown), t = document.createElement("template"), old = new Map([...$("list").querySelectorAll("[data-k],[data-h]")].map(e => [e.dataset.k ?? "h " + e.dataset.h, e]));
  t.innerHTML = r.html; live = {cat:r.cats, way:r.ways}; $("count").innerHTML = r.count;
  for (const e of t.content.querySelectorAll("[data-k],[data-h]")) { const o = old.get(e.dataset.k ?? "h " + e.dataset.h); if (o && o.outerHTML !== e.outerHTML) o.replaceWith(e.cloneNode(true)); }
}


// ---- 3D viewer: the item as the reward screen shows it, with the colors it can take
let prov = null, kept = null;   // website only: where the 3D models come from, once the visitor has given their game file
const solid = x => (!WEB || !!prov) && x.w.some(w => model(x, w));
let studio, V = null, yaw = 0, zoom = 1, job = 0, scn = null;
// Zooming out slides from the close framing to the one that shows the whole model.
const low = () => scn ? Math.min(1, scn.full[2] / scn.fit[2]) * .94 : .5;
const paint3 = () => {
  if (!scn) return;
  const c = $("vc"), r = Math.min(devicePixelRatio || 1, 2), w = Math.round(c.clientWidth * r), h = Math.round(c.clientHeight * r);
  if (!w || !h) return;
  if (c.width !== w || c.height !== h) { c.width = w; c.height = h; scn.at = 0; }
  if (scn.at !== w / h) { scn.refit(); scn.at = w / h; }   // the framing depends on the shape of the window
  const [x, y, k] = scn.fit, F = scn.full, end = F[2] / k, t = zoom >= 1 || end >= 1 ? 0 : Math.min(1, Math.log(zoom) / Math.log(end));
  studio.ok.S.draw({...scn, yaw, fit:[x + (F[0] - x) * t, y + (F[1] - y) * t, k * zoom]});
};
// Glowing patterns that move in the game move here too.
let clock = 0;
const run = () => { cancelAnimationFrame(clock); if (!scn || !$("view").open || matchMedia("(prefers-reduced-motion:reduce)").matches || !studio.ok.S.moves(scn)) return; let last = 0, slow = 0; const step = t => { if (!scn || !$("view").open) return; if (t - last > 40) { slow = last && t - last > 160 ? slow + 1 : 0; if (slow > 3) return; last = t; scn.time = 10 + t / 1000 % 600; paint3(); } clock = requestAnimationFrame(step); }; clock = requestAnimationFrame(step); };
const setZoom = z => { zoom = Math.max(low(), Math.min(5, z)); paint3(); };
const MK1 = {D:"VAN_ArmorDriller_MK1", E:"VAN_ArmorEngineer_MK1", G:"VAN_ArmorGunner_MK1", S:"VAN_ArmorScout_MK1"};
const sortBy = (l, first) => l.sort((a, b) => cmp([first?.(a) ? 0 : 1, ids.ways.findIndex(w => w[0] === src(a.x, a.w)[0]), ...order(a.x, [a.w], src(a.x, a.w))], [first?.(b) ? 0 : 1, ids.ways.findIndex(w => w[0] === src(b.x, b.w)[0]), ...order(b.x, [b.w], src(b.x, b.w))]));
const every = (c, test) => data.filter(x => x.c === c && !x.new).flatMap(x => x.w.filter(test).map(w => ({x, w, m:model(x, w)})));

// fromUrl: the address already names this item
async function view(i, fromUrl) {
  hold = false;
  const x = data[i], all = (scoped().find(r => r.i === i) || {w:x.w}).w, ws = all.filter(w => model(x, w)), is3 = solid(x);
  if (WEB && !fromUrl) history.pushState({in:1}, "", `item/${x.id}/`);
  // weapons and Bosco face left, turned toward the viewer, like in the game's loadout screen
  yaw = x.c === "Bosco" ? 35 : GUNS.includes(x.c) ? 40 : 0; zoom = 1; scn = null; V = {x, ws, at:0, sel:{}, want:{}};
  $("vname").textContent = x.n; $("vsub").textContent = T(x.c); $("vopt").innerHTML = ""; $("vmsg").textContent = is3 ? T("Loading the model…") : "";
  if (WEB) { V.all = all; $("vmore").innerHTML = tipHtml(x, all).replace(/<header>.*?<\/header>/s, ""); titled(); }
  $("vc").hidden = document.querySelector("#view .zoom").hidden = !is3; $("still").hidden = is3;
  const c = $("vc"); c.getContext("webgl2")?.clear?.(16640);
  if (!$("view").open) $("view").showModal();
  document.querySelector("#view .side").scrollTop = 0;
  if (!is3) { stills(); return; }
  try {
    studio ??= Studio(c, WEB ? {from:prov} : undefined).then(ok => { if (!ok) throw new Error("no webgl"); studio.ok = ok; return ok; });
    await studio;
  } catch (e) { if (e.message !== "no webgl") studio = null; $("vmsg").textContent = T(e.message === "no webgl" ? "This browser can't show 3D. Turn on hardware acceleration to see it." : "The model didn't load. Close this and try again."); return; }
  if (V?.x === x) options();
}

// What can be chosen for the open item: who or which part it is shown for, then its colors.
// The same choice for another dwarf: assets differ only by the dwarf's name.
const alike = a => a.replace(/Driller|Engine?er|Enginer|Gunner|Scout/g, "*");
const GUNS = ["Weapon frameworks", "Weapon paint jobs", "Traversal tool paint jobs"];
const covers = (w, n) => w.g === `w${n}` || w.g === ids.weapons[n][2];   // does this unlock fit weapon n?
const toolOf = k => ids.weapons.findIndex(w => w[0] === ids.tools[k]);

// Weapons, tools and Bosco: a framework in any paint job, or a paint job on any framework.
function gunOptions() {
  const {x, ws} = V, I = studio.ok.I, G = [], spec = {}, asset = w => model(x, w);
  const once = l => [...new Map(l.map(o => [o.x, o])).values()], sw = o => ({v:o.m, n:o.x.n, i:o.w.i ?? o.x.i, w:o.w, x:o.x});
  if (x.c === "Bosco") {
    const f = ws.find(w => w.g === "b0"), p = ws.find(w => w.g === "b1");
    if (!f) G.push({id:"frame", n:T("Framework"), start:"", list:[{v:"", n:T("Default"), std:1}, ...sortBy(every("Bosco", w => w.g === "b0")).map(sw)]});
    if (f) G.push({id:"wpaint", n:T("Paint job"), start:p ? asset(p) : "", list:[{v:"", n:T("Default"), std:1}, ...sortBy(every("Bosco", w => w.g === "b1"), o => o.w === p).map(sw)]});
    return {tabs:[{n:"", w:[ws[0]]}], G, spec, frame:f ? asset(f) : "", stock:ids.bosco, paint:f ? "" : asset(p)};
  }
  const tool = x.c === "Traversal tool paint jobs", fits = ids.weapons.map((w, n) => n).filter(n => ids.stock[n] && ws.some(w => covers(w, n)) && (toolOf(ids.weapons[n][2]) === n) === tool);
  const tabs = [..."DEGS"].filter(k => fits.some(n => ids.weapons[n][2] === k)).map(k => ({n:DW[k], i:ids.icons.cls[k], k, w:[]}));
  V.at = Math.min(V.at, tabs.length - 1);
  const mine = fits.filter(n => ids.weapons[n][2] === tabs[V.at].k);
  if (mine.length > 1) G.push({id:"gun", n:T("Weapon"), start:`${mine[0]}`, list:mine.map(n => ({v:`${n}`, n:T(ids.weapons[n][0]), i:ids.weapons[n][1], w:ws.find(w => covers(w, n))}))});
  settle(G);
  const n = mine.length > 1 ? +V.sel.gun : mine[0], w = ws.find(w => covers(w, n)), fr = x.c === "Weapon frameworks";
  if (fr) G.push({id:"wpaint", n:T("Paint job"), start:"", list:[{v:"", n:T("Default"), std:1}, ...sortBy(once(every("Weapon paint jobs", z => covers(z, n)))).map(sw)]});
  else if (!tool) G.push({id:"frame", n:T("Framework"), start:"", list:[{v:"", n:T("Default"), std:1}, ...sortBy(once(every("Weapon frameworks", z => covers(z, n)))).map(sw)]});
  return {tabs, G, spec, frame:fr ? asset(w) : "", stock:ids.stock[n], paint:fr ? "" : asset(w), one:mine.length === 1 ? ids.weapons[n][0] : ""};
}
// Keep what was last picked when the list changes, matching by item or by the same set for another dwarf.
function settle(G) {
  for (const g of G) {
    const t = V.want[g.id], o = t && (g.list.find(o => o.v === t.v) || g.list.find(o => o.x && o.x === t.x) || t.v && g.list.find(o => alike(o.v) === alike(t.v)));
    V.sel[g.id] = o ? o.v : g.start;
  }
}
// Every default look of an item, for drawing its still pictures: who or what it is shown on, and the scene.
function looks(x, st) {
  const out = [], ws = x.w.filter(w => model(x, w)); if (!ws.length || x.new) return out; studio = {ok:st};
  const at = (a, want = {}) => { V = {x, ws, at:a, sel:{}, want}; return compose(); }, turn = x.c === "Bosco" ? 35 : GUNS.includes(x.c) ? 40 : 0, n = at(0).tabs.length;
  for (let a = 0; a < n; a++) {
    let q = at(a); const t = q.tabs[a], g = x.c === "Weapon frameworks" && q.G.find(g => g.id === "gun"), who = t.k || (["Armor", "Armor paint jobs"].includes(x.c) ? t.w[0].w : "");
    if (g) for (const o of g.list) { q = at(a, {gun:{v:o.v}}); out.push({who, n:o.n, i:o.i, spec:q.spec, turn}); }
    else if (x.c === "Weapon frameworks") { const o = ids.weapons.find(w => w[0] === q.guns.one); out.push({who, n:q.guns.one, i:o?.[1], spec:q.spec, turn}); }
    else out.push({who, n:t.n, i:t.i, spec:q.spec, turn});
  }
  V = null; studio = null; return out;
}
// The two halves of a tattoo are separate assets; the entry names one of them.
const armOf = (x, ws, k) => { const t = studio.ok.I.tats, a = model(x, ws[0]), n = [a, a.replace(/_([LR])(?=_|$)/, `_${k}`)].find(n => t[n] && new RegExp(`_${k}(_|$)`).test(n)); return n && [k === "L" ? "Left arm" : "Right arm", n]; };
// Works out what the open item can be shown as, and the scene for what is chosen now.
function compose() {
  const {x, ws} = V, I = studio.ok.I, gun = GUNS.includes(x.c) || x.c === "Bosco", pick = x.c === "Pickaxe", who = ["Armor", "Armor paint jobs"].includes(x.c);
  const asset = w => model(x, w), solid = pick ? ws.filter(w => I.items[asset(w)]) : [];
  const armored = !pick && ws.some(w => I.items[asset(w)]?.s.some(s => s[1] === "p" || s[1] === "l"));
  let tabs = [];
  const guns = gun && gunOptions();
  if (gun) tabs = guns.tabs;
  else if (pick) { const l = solid.slice().sort((a, b) => forWhat(a).o - forWhat(b).o); tabs = l.length > 1 ? [{n:T("Whole pickaxe"), w:l}, ...l.map(w => ({...forWhat(w), w:[w]}))] : [{n:"", w:l}]; }
  else if (x.c === "Tattoos") { const l = ["L", "R"].map(k => armOf(x, ws, k)).filter(Boolean); tabs = l.map(([n, m]) => ({n:T(n), arm:n, m, w:[ws[0]]})); }
  else if (who || armored) tabs = "DEGS".split("").flatMap(k => ws.filter(w => w.w === k).slice(0, 1)).map(w => ({n:DW[w.w], i:ids.icons.cls[w.w], w:[w]}));
  else tabs = [{n:"", w:[ws[0]]}];
  V.at = Math.min(V.at, tabs.length - 1);
  const tab = tabs[V.at], w = tab.w[0], k = w?.w, a = w && asset(w), it = I.items[a], G = gun ? guns.G : [];
  const spec = {p:[]}, own1 = pick && ws.find(z => z.g === "p6"), P = I.paints, name = n => l => l[0] === n;
  if (gun) {
    settle(G);
    spec.p = [[guns.frame || V.sel.frame || guns.stock, 0]];
    const m = I.wmat[guns.paint || V.sel.wpaint]; if (m >= 0) spec.wmat = m;
  } else if (pick) {
    spec.p = tab.w.length ? tab.w.map(z => [asset(z), z.g === "p1" && tab.w.length > 1 ? 180 : 0]) : I.base;
    // A front blade also fits the back, so a set without its own back blade uses it on both sides.
    if (tab.w.length > 1 && !tab.w.some(z => z.g === "p1")) for (const z of tab.w) if (z.g === "p0") spec.p.push([asset(z), 180]);
    const l = sortBy(every("Pickaxe", z => z.g === "p6"), o => o.w === own1);
    G.push({id:"pick", n:T("Paint job"), start:own1 ? asset(own1) : "", list:[{v:"", n:T("Default"), std:1}, ...l.map(o => ({v:o.m, n:o.x.n, i:o.w.z, w:o.w}))]});
  } else if (x.c === "Armor paint jobs") {
    const p = P.find(name(a)), lock = p?.[3], l = sortBy(every("Armor", z => z.w === k)).filter(o => { const q = I.items[o.m]; return q && (lock ? o.m === lock : !q.o && !p?.[5].includes(o.m)); });
    spec.paint = P.indexOf(p); const list = l.map(o => ({v:o.m, n:o.x.n, i:o.w.i ?? o.x.i, w:o.w, x:o.x}));
    if (!lock && !list.some(o => o.v === MK1[k])) list.unshift({v:MK1[k], n:"MK1", i:ids.mk1[k]});
    G.push({id:"armor", n:T("Shown on"), start:lock || MK1[k], list}); settle(G);
    spec.p = [[V.sel.armor, 0]];
  } else if (x.c === "Tattoos") {
    spec.p = [["VAN_TattooPreviewArmor", 0]]; spec.tat = ["L", "R"].map(k => armOf(x, ws, k)?.[1]); spec.cam = tab.arm === "Left arm" ? "LeftArm" : "RightArm";
    const l = sortBy([...new Map(every("Skin colors", z => ws.some(w => w.w === z.w)).map(o => [o.m, o])).values()]);
    G.push({id:"skin", n:T("Skin color"), start:"", list:[{v:"", n:T("Default"), hue:I.ruddy}, ...l.map(o => ({v:o.m, n:o.x.n, hue:I.skins.find(name(o.m))[1], w:o.w, x:o.x}))]});
    settle(G); spec.arms = V.sel.skin ? I.skins.find(name(V.sel.skin))[1] : I.ruddy; spec.skin = spec.arms;
  } else if (x.c === "Hair colors") { spec.p = I.hairset.map(n => [n, 0]); spec.hair = I.hairs.findIndex(name(a)); spec.cam = "FullHeadClose"; }
  else if (x.c === "Skin colors") { spec.skin = I.skins.find(name(a))?.[1]; spec.cam = "FullHeadClose"; }
  else if (!it) spec.cam = "FullHeadClose";
  else {
    spec.p = [[a, 0]]; if (x.c !== "Armor") spec.cls = k;
    if (it.s.some(s => s[1] === "h" || s[1] === "t")) G.push({id:"hair", n:T("Hair color"), start:"", list:[{v:"", n:T("Default red"), hue:I.HAIR}, ...sortBy([...new Map(every("Hair colors", () => true).filter(o => ws.some(z => z.w === o.w.w)).map(o => [o.m, o])).values()]).map(o => ({v:o.m, n:o.x.n, hue:I.hairs.find(name(o.m))[1], w:o.w, all:o.x}))]});
    if (it.s.some(s => s[1] === "p")) {
      const suit = x.c === "Armor", l = it.o ? [] : sortBy(every("Armor paint jobs", z => z.w === k), o => P.find(name(o.m))?.[3] === a).filter(o => { const p = P.find(name(o.m)); return p && (suit ? (!p[3] || p[3] === a) && !p[5].includes(a) && o.m !== it.d : !p[3]); });
      if (l.length) G.push({id:"paint", n:T("Armor paint job"), start:"", list:[{v:"", n:T(suit ? "Its own colors" : "Default"), std:1}, ...l.map(o => ({v:o.m, n:o.x.n, i:o.w.i ?? o.x.i, w:o.w, x:o.x}))]});
    }
  }
  settle(G);
  if (V.sel.hair) spec.hair = I.hairs.findIndex(name(V.sel.hair));
  if (V.sel.paint && !spec.paint) spec.paint = P.findIndex(name(V.sel.paint));
  if (V.sel.pick) spec.pick = I.picks.findIndex(name(V.sel.pick));
  return {tabs, G, spec, guns, it, gun, pick};
}
function options() {
  const {x, ws} = V, I = studio.ok.I, {tabs, G, spec, guns, it, gun, pick} = compose();
  V.lists = G;
  const css = m => { const q = I.hue[m], h = v => `rgb(${v.map(c => Math.round(255 * Math.min(1, c * 1.3) ** (1 / 2.2))).join(" ")})`; return `radial-gradient(circle at 40% 35%,${h(q[0])},${h(q[1])} 95%)`; };
  const state = o => !o.w ? "" : T(has(o.w) ? "Unlocked" : "Missing");
  $("vsub").textContent = [EN && x.c === "Pickaxe" ? "Pickaxe parts" : T(x.c), gun && T(guns.one)].filter(Boolean).join(", ");
  $("vopt").innerHTML = (tabs.length > 1 ? `<div class="tabs" role="group" aria-label="${T("Shown on")}">${tabs.map((t, j) => `<button data-at="${j}" aria-pressed="${j === V.at}">${t.i != null ? ic(t.i) : ""}${esc(t.n)}</button>`).join("")}</div>` : "") + (
    G.map(g => { const cur = g.list.find(o => o.v === V.sel[g.id]) || g.list[0]; return `<div><h3>${esc(g.n)}<span>${esc([cur?.n, cur && state(cur)].filter(Boolean).join(", "))}</span></h3><div class="sw" role="group" aria-label="${esc(g.n)}">${g.list.map(o => `<button data-g="${g.id}" data-v="${esc(o.v)}" aria-pressed="${o.v === V.sel[g.id]}" aria-label="${esc([o.n, state(o)].filter(Boolean).join(", "))}" title="${esc([o.n, state(o)].filter(Boolean).join(", "))}">${o.hue != null ? `<i class="hue" style="background:${css(o.hue)}"></i>` : o.std ? `<span class="std">${T("Default")}</span>` : ic(o.i)}</button>`).join("")}</div></div>`; }).join("") ||
    `<p style="margin:0;color:var(--soft)">${gun ? "" : T(it?.o ? "This armor can't be repainted. It only comes in these colors." : / colors$/.test(x.c) ? (x.c === "Skin colors" ? "Shown on the plain mannequin." : "Shown on hair, eyebrows, moustache, sideburns and beard together.") : "This one has a single look, with no colors to choose.")}</p>`);
  const n = ++job;
  studio.ok.scene(spec).then(s => { if (n !== job || V?.x !== x) return; scn = s; scn.time = 10; setTimeout(run); zoom = Math.max(low(), zoom); $("vfull").hidden = pick || gun; $("vmsg").textContent = matchMedia("(pointer:coarse)").matches ? T("Swipe to turn, pinch to zoom") : T("Drag to turn, scroll to zoom"); paint3(); }).catch(e => { if (n === job) $("vmsg").textContent = T(!WEB ? "The model didn't load. Close this and try again." : e.message === "need file" ? "This model isn't in the copy your browser keeps. Choose the game file again under 3D previews." : e.message === "no compressed textures" ? "This device's graphics can't show the game's textures." : "This model couldn't be read. The game may have changed since this page was last updated."); });
}
$("vopt").addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b || !V) return;
  const side = document.querySelector("#view .side"), y = side.scrollTop, key = b.dataset.at != null ? `[data-at="${b.dataset.at}"]` : `[data-g="${b.dataset.g}"][data-v="${b.dataset.v}"]`;
  if (b.dataset.still) { V.at = +b.dataset.still; stills(); $("vopt").querySelector(`[data-still="${V.at}"]`)?.focus({preventScroll:true}); return; }
  if (b.id === "to3") { open3(); return; }
  if (b.dataset.at != null) V.at = +b.dataset.at; else V.want[b.dataset.g] = {v:b.dataset.v, x:V.lists.find(g => g.id === b.dataset.g)?.list.find(o => o.v === b.dataset.v)?.x};
  options(); $("vopt").querySelector(key)?.focus({preventScroll:true}); side.scrollTop = y;
});
// quiet: the address is being changed by something else
function gone(quiet) { V = null; scn = null; job++; if (WEB && !quiet) { if (history.state?.in) history.back(); else stay(); } }
function shutView(quiet) { if (V) gone(quiet); $("view").close(); }
$("vshut").onclick = () => shutView();
$("view").addEventListener("close", () => { if (V && !$("view").open) gone(); });
$("view").addEventListener("click", e => { if (e.target === $("view")) shutView(); });
{ const c = $("vc"), at = new Map(); const gap = () => { const [a, b] = [...at.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
  c.addEventListener("pointerdown", e => { at.set(e.pointerId, {x:e.clientX, y:e.clientY}); c.setPointerCapture(e.pointerId); });
  c.addEventListener("pointermove", e => {
    const o = at.get(e.pointerId); if (!o) return;
    if (at.size === 2) { const g = gap(); at.set(e.pointerId, {x:e.clientX, y:e.clientY}); setZoom(zoom * gap() / Math.max(1, g)); return; }
    yaw += (e.clientX - o.x) * .6; at.set(e.pointerId, {x:e.clientX, y:e.clientY}); paint3();
  });
  for (const t of ["pointerup", "pointercancel"]) c.addEventListener(t, e => at.delete(e.pointerId));
  c.addEventListener("wheel", e => { e.preventDefault(); setZoom(zoom * Math.exp(-e.deltaY * .0015)); }, {passive:false});
  c.addEventListener("keydown", e => { const d = {ArrowLeft:-15, ArrowRight:15}[e.key], z = {"+":1.25, "=":1.25, "-":.8}[e.key]; if (!d && !z) return; e.preventDefault(); if (d) { yaw += d; paint3(); } else setZoom(zoom * z); });
  document.querySelector("#view .zoom").onclick = e => { const z = e.target.closest("button")?.dataset.z; if (z) setZoom(z === "full" ? 0 : zoom * z); };
  new ResizeObserver(paint3).observe(c); }

// ---- website: still pictures, and 3D from the visitor's own game file
function stills() {
  const {x, all} = V, who = new Set(all.map(w => w.w)), l = (x.v || []).filter(v => !v[0] || who.has(v[0])); V.at = Math.min(V.at, Math.max(0, l.length - 1)); const v = l[V.at];
  $("still").innerHTML = v ? `<img src="s/${v[3]}.webp" alt="${esc([x.n, T(v[1])].filter(Boolean).join(", "))}">` : ic(all[0]?.i ?? x.i); $("still").classList.toggle("small", !v);
  $("vsub").textContent = [T(x.c), x.t && `${T(x.t)}, ${T(ids.weapons[x.wp][0])}`, T(x.r)].filter(Boolean).join(", ");
  $("vopt").innerHTML = (l.length > 1 ? `<div class="tabs" role="group" aria-label="${T("Shown on")}">${l.map((v, j) => `<button data-still="${j}" aria-pressed="${j === V.at}">${v[2] != null ? ic(v[2]) : ""}${esc(T(v[1]))}</button>`).join("")}</div>` : "") + (v && matchMedia("(any-pointer:fine)").matches ? `<div class="box"><h3>${T("See it in 3D")}</h3><p>${T("Turn it around and try every color, using your own copy of the game.")}</p><div class="row"><button class="main" id="to3">${T("Turn on 3D")}</button></div></div>` : "");
}
const copying = k => T("Copying the models into this browser: {n}%. You can close this window and keep browsing.", {n:Math.floor(k * 100)});
let work = null;   // models being copied into the browser
async function models() { return Promise.all([import(new URL("game/models.js" + (SITE.v || ""), document.baseURI)), fetch("plan.json" + (SITE.v || "")).then(r => r.json())]); }
function show3(text, bad) { $("t3msg").textContent = text; $("t3msg").className = bad ? "bad" : ""; $("t3msg").hidden = !text; $("t3off").hidden = !prov; $("t3pick").textContent = T(prov ? "Choose the game file again" : "Choose game file"); }
function open3() { show3(work || (prov ? T("3D previews are on. The models are kept in this browser.") : "")); $("three").showModal(); }
async function use3(file) {
  const [m, plan] = await models(); kept ??= await m.Kept.open(); if (!file && !kept.info?.done) return false;
  const game = await m.fromFile(file, plan); prov = m.provider(plan, game, kept); studio = null; if (page() !== "overview") refresh(); return true;
}
if (WEB) {
  $("three3").onclick = open3; $("t3pick").onclick = () => $("gamefile").click();
  $("three").addEventListener("click", e => { if (e.target === $("three") || e.target.closest("[data-shut]")) $("three").close(); });
  $("gamefile").onchange = async e => {
    const file = e.target.files[0]; e.target.value = ""; if (!file) return; show3(T("Opening the game file…"));
    try { await use3(file); } catch (err) { show3(EN ? `That file couldn't be used (${err.message}). Choose FSD-WindowsNoEditor.pak, the largest file in the Paks folder.` : T("That file couldn't be used. Choose FSD-WindowsNoEditor.pak, the largest file in the Paks folder."), true); return; }
    if (V) { const i = data.indexOf(V.x); $("three").close(); view(i, true); }
    const tell = t => { work = t; show3(t || T("3D previews are on. The models are kept in this browser.")); };
    if (!$("t3keep").checked || !kept.db) { show3(T("3D previews are on until you close this page.")); return; }
    try { navigator.storage?.persist?.(); tell(copying(0)); await prov.keep(k => tell(copying(k))); try { localStorage.setItem("drg-3d", "1"); } catch {} tell(""); }
    catch { work = null; show3(`${T("3D previews are on until you close this page.")} ${T("This browser didn't have room to keep the models.")}`, true); }
  };
  $("t3off").onclick = async () => { await kept?.clear(); prov = null; studio = null; try { localStorage.removeItem("drg-3d"); } catch {} if (page() !== "overview") refresh(); show3(T("3D previews are off, and the models were removed from this browser.")); };
  $("vlink").onclick = async () => { const b = $("vlink"); try { await navigator.clipboard.writeText(new URL(`item/${V.x.id}/`, document.baseURI).href); b.textContent = T("Link copied"); } catch { b.textContent = T("Copy it from the address bar"); } setTimeout(() => b.textContent = T("Copy link"), 2000); };
}

// ---- filter menus: only choices that would list something, with headings that can be chosen too
let live = {cat:new Set(), way:new Set()}, menuFor = null;
const choices = id => every_(id).map(o => ({...o, n:T(o.n)}));
const every_ = id => id === "cat" ? [...GROUPS.flatMap(([g, l], i) => [{v:"@" + g, n:g, i:groupIcon(i), k:"hd"}, ...l.map(c => ({v:c, n:c, i:ids.icons.type[c], k:"sub"}))]), ...ORDER.filter(c => groupOf(c) < 0).flatMap(c => [{v:c, n:c, i:ids.icons.type[c], k:"hd"}, ...(c === "Bosco" ? BOSCO.map((b, i) => ({v:"Bosco|" + b, n:b, i:ids.icons.bosco[i][1], k:"sub"})) : [])])]
  : ids.ways.flatMap(([g, i, subs]) => [{v:g, n:g, i, k:"hd"}, ...subs.map(([s, j]) => ({v:`${g}|${s}`, n:s, i:j, k:"sub"}))]);
// Focuses a choice and scrolls only the menu to it; left to itself, the browser scrolls the whole page.
const step = o => { const m = $("menu"), a = o.getBoundingClientRect(), b = m.getBoundingClientRect(); o.focus({preventScroll:true}); if (a.top < b.top + 8) m.scrollTop -= b.top + 8 - a.top; else if (a.bottom > b.bottom - 8) m.scrollTop += a.bottom - b.bottom + 8; };
function openMenu(id) {
  const b = $(id), m = $("menu"), a = b.getBoundingClientRect(), W = document.documentElement.clientWidth;
  const l = choices(id).filter(o => o.v === f[id] || live[id].has(o.v));
  m.innerHTML = [{v:"", n:T(id === "cat" ? "All types" : "All unlock methods"), k:"hd"}, ...l].map(o => `<button role="option" class="${o.k}" data-v="${esc(o.v)}" aria-selected="${o.v === f[id]}">${o.i == null ? "" : ic(o.i)}<span>${esc(o.n)}</span></button>`).join("");
  m.setAttribute("aria-label", T(id === "cat" ? "Type" : "Unlock method"));
  menuFor = id; m.showPopover(); b.setAttribute("aria-expanded", "true");
  m.style.minWidth = a.width + "px"; m.style.maxWidth = W - 24 + "px";
  // Placed on the page, not on the screen, so it stays with its box while scrolling.
  const h = m.offsetHeight, below = innerHeight - a.bottom - 12, down = below >= h || below > a.top, room = down ? below : a.top - 12;
  m.style.maxHeight = room + "px";
  m.style.left = scrollX + Math.max(12, Math.min(a.left, W - m.offsetWidth - 12)) + "px"; m.style.top = scrollY + (down ? a.bottom + 4 : a.top - 4 - Math.min(h, room)) + "px";
  step(m.querySelector("[aria-selected=true]") || m.firstElementChild);
}
$("menu").addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; const id = menuFor; f[id] = b.dataset.v; $("menu").hidePopover(); list(); $(id).focus({preventScroll:true}); });
$("menu").addEventListener("toggle", e => { if (e.newState === "closed" && menuFor) { $(menuFor)?.setAttribute("aria-expanded", "false"); setTimeout(() => menuFor = null); } });
$("menu").addEventListener("keydown", e => {
  const l = [...$("menu").children], i = l.indexOf(document.activeElement);
  let n = {ArrowDown:i + 1, ArrowUp:i - 1, Home:0, End:l.length - 1}[e.key];
  if (n == null && e.key.length === 1 && /\S/.test(e.key)) { n = [...l.keys()].map(k => (i + 1 + k) % l.length).find(k => l[k].textContent.toLowerCase().startsWith(e.key.toLowerCase())); }
  if (n == null) return; e.preventDefault(); step(l[Math.max(0, Math.min(l.length - 1, n))]);
});

function draw() { if (lost) say(T("There's no page at that address, so here's the closest one.")); nav(); if (page() === "overview") overview(); else shell(); }

// ---- unlocks a save has that this version of the catalog doesn't: listed with a placeholder until the catalog catches up
// fresh: [kind, owner, id, type] as readSave reports them, kept so a listing stays after another save is loaded
const ONE = {Headwear:"headwear", Beards:"beard", Moustaches:"moustache", Sideburns:"sideburns", Eyebrows:"eyebrows", Armor:"armor", "Armor paint jobs":"armor paint job", "Hair colors":"hair color", "Skin colors":"skin color", Tattoos:"tattoo",
  "Weapon frameworks":"weapon framework", "Weapon paint jobs":"weapon paint job", "Traversal tool paint jobs":"traversal tool paint job", "Victory moves":"victory move", Drinks:"drink"};
const kindOf = x => !EN ? x.wp != null ? `${T(x.t)} (${T(ids.weapons[x.wp][0])})` : T(x.c) : x.c === "Overclocks" ? `${ids.weapons[x.wp][0]} overclock` : x.c === "Pickaxe" ? x.w.length > 1 ? "pickaxe parts" : "pickaxe part" : x.c === "Bosco" ? `Bosco ${+x.w[0].g[1] === 1 ? "paint job" : "framework"}` : ONE[x.c] || x.c.toLowerCase();
function catalog() {
  const known = new Set(ids.known.match(/.{8}/g)), byId = new Map(), names = new Map(), rows = [];
  fresh = fresh.filter(r => !known.has(r[2].slice(0, 8)));
  for (const r of fresh) { const k = (r[0] === "U" ? "S" : r[0]) + r[2]; (byId.get(k) || byId.set(k, []).get(k)).push(r); }
  for (const l of byId.values()) {
    const kind = l[0][0] === "U" ? "S" : l[0][0], id = l[0][2], slot = l.find(r => r[3])?.[3];
    const [c, n] = kind === "V" ? slot ? [slot, EN ? `Unknown ${ONE[slot] || "cosmetic"}` : T("Unknown item {n}", {n:""}).trim()] : [NEWER, EN ? "Unknown cosmetic" : T("Unknown item {n}", {n:""}).trim()] : {P:["Victory moves", "Unknown victory move"], K:["Pickaxe", "Unknown pickaxe part"], R:["Drinks", "Unknown drink"], S:[NEWER, "Unknown forge item"], G:[l.length > 1 ? "Weapon paint jobs" : NEWER, "Unknown weapon skin"], L:[NEWER, "Unknown DLC pack"]}[kind].map((t, i) => i && !EN ? T("Unknown item {n}", {n:""}).trim() : t);
    const w = kind === "G" ? l.map(r => { const g = ids.guns[r[1]]; return {w:g == null ? "A" : ids.weapons[g][2], g:g == null ? "A" : `w${g}`, k:[r[1].slice(0, 8) + id]}; })
      : kind === "V" || kind === "P" ? [...new Set(l.map(r => r[1]))].map(o => ({w:o, g:o, k:[o + id]})) : [{w:"A", g:"A", k:[(kind === "L" ? "L" : "A") + id], ...(kind === "S" ? {u:"U" + id} : {})}];
    const x = {c, n, i:ids.icons.new, s:[[NEWER, "", "", "new", 0]], w, new:1, d:T("A save loaded here has this, but it isn't in the game files this tracker was built from (version 1.40). It usually comes from a mod, or from a game update newer than this tracker. It doesn't count toward the totals.")};
    rows.push(x); (names.get(n) || names.set(n, []).get(n)).push(x);
  }
  for (const l of names.values()) if (l.length > 1) l.forEach((x, i) => x.n += ` ${i + 1}`);
  data = base.concat(rows); ids.ways = ids.ways.filter(w => w[0] !== NEWER);
  if (rows.length) ids.ways.push([NEWER, ids.icons.new, []]);
  return rows.length;
}

// quiet: a newer version of the save that is already shown; the page stays where it is
async function open(file, quiet) {
  if (quiet) return again(file);
  say(""); $("toast").hidden = true; $("oops").hidden = true;
  try {
    take(readSave(await file.arrayBuffer(), ids));
    label = {f:file.name, t:Date.now()};
    save(); if ($("load").open) $("load").close(); draw();
    const n = tally(() => true), more = data.filter(x => x.new && x.w.some(has)).length;
    say(`${T("Save loaded: {a} of {b} unlocked.", {a:fmt(n[0]), b:fmt(n[1])})}${more ? ` ${EN && more === 1 ? "1 unlock isn't in the game files, so it's listed separately and doesn't count toward the totals." : T("{n} unlocks aren't in the game files, so they're listed separately and don't count toward the totals.", {n:fmt(more)})}` : ""}`, true);
  } catch (e) {
    const t = `${T("Couldn't read {x}.", {x:file.name})} ${e instanceof RangeError || /ends unexpectedly/.test(e.message) && !EN ? T("The file looks damaged or incomplete.") : T(e.message)} ${T("Your progress here hasn't changed.")}`;
    if ($("load").open) { $("oops").textContent = t; $("oops").hidden = false; $("load").scrollTop = 0; } else say(t);
  }
}

function take(keys) {   // what a save has, as this page's progress; returns how many listings are new
  const seen = new Set(fresh.map(r => r.slice(0, 3).join())), n = data.length;
  fresh = fresh.concat(keys.items.filter(r => !seen.has(r.slice(0, 3).join()))); catalog();
  const known = new Set(data.flatMap(x => x.w.flatMap(w => [...w.k, w.u]))); own = new Set([...keys].filter(k => known.has(k)));
  return data.length - n;
}
async function again(file) {
  const keys = readSave(await file.arrayBuffer(), ids), old = tally(() => true), more = take(keys), now = tally(() => true), got = n => n[0] + n[3] + n[4], d = got(now) - got(old);
  save(); if (more || page() === "overview") { const y = scrollY; draw(); scrollTo(0, y); } else if (!V) refresh();
  if (d || now[2] !== old[2]) { say(""); toast(d > 0 ? EN ? `Save updated: ${fmt(d)} new unlock${d > 1 ? "s" : ""}` : `${T("Save updated")}: +${fmt(d)}` : T("Save updated"), null); $("undo").hidden = true; }
}

// ---- website: keeps up with a save file that was dragged onto the page. Only Chromium browsers hand out a lasting reference to a dropped file.
let watch = null;   // {h: the file, seen: when the version shown was written}
const KEEPS = WEB && "getAsFileSystemHandle" in (window.DataTransferItem?.prototype || {}), flag = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch {} return null; };
const soon = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error("too slow")), ms))]);
const vault = () => new Promise((ok, no) => { const q = indexedDB.open("drg-save", 1); q.onupgradeneeded = () => q.result.createObjectStore("x"); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); });
const stored = async () => { const d = await vault(); return new Promise((ok, no) => { const q = d.transaction("x").objectStore("x").get("h"); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); }); };
// Chrome won't give back files from protected folders such as Program Files, so using the stored reference right away tells whether next time will work.
async function remember(h) {
  try { const d = await soon(vault(), 2000), t = d.transaction("x", "readwrite"); t.objectStore("x").put(h, "h"); await soon(new Promise((ok, no) => { t.oncomplete = ok; t.onerror = t.onabort = no; }), 2000); await soon((await soon(stored(), 2000)).getFile(), 2000); flag("drg-save", "1"); return true; }
  catch { flag("drg-save", null); return false; }
}
function unwatch() { watch = null; flag("drg-save", null); $("resume")?.setAttribute("hidden", ""); }
const told = (f, h) => { label = {f:h.name, t:f.lastModified, k:1}; $("who").textContent = about(label); flag("drg-save-seen", `${f.lastModified}`); save(); };
async function follow(h) {
  const f = await h.getFile(); await open(f); if (!$("oops").hidden || $("msg").className !== "good") return;   // it wasn't a save
  watch = {h, seen:f.lastModified}; told(f, h); const text = $("msg").firstElementChild.textContent, ok = await remember(h);
  say(`${text} ${T("This page now updates by itself each time the game saves.")} ${T(ok ? "It will find the file again on your next visit." : "Your browser doesn't let websites remember files in this folder, so drag it here again on your next visit.")}`, true);
}
async function look() {
  const w = watch; if (!w || w.busy || document.hidden) return; w.busy = true;
  try { const f = await w.h.getFile(); if (f.lastModified !== w.seen) { await open(f, true); w.seen = f.lastModified; told(f, w.h); } }
  catch (e) { if (e.name === "NotAllowedError" && watch === w) { watch = null; $("resume").hidden = false; } }   // a half-written save is simply read again a moment later
  w.busy = false;
}
async function resume(ask) {
  let h; try { h = await soon(stored(), 2500); } catch {} if (!h) { unwatch(); return; }
  let p; try { p = ask ? await h.requestPermission({mode:"read"}) : await soon(h.queryPermission({mode:"read"}), 2500); } catch { if (!ask) unwatch(); return; }
  $("resume").hidden = p === "granted"; if (p === "granted") { watch = {h, seen:+flag("drg-save-seen")}; await look(); }
}
if (WEB) {
  if (KEEPS) $("auto").hidden = false; $("resume").onclick = () => resume(true).catch(() => {});
  setInterval(look, 5000); addEventListener("focus", look); document.addEventListener("visibilitychange", look);
}

// ---- website: the language menu. The page's first script picks the language: the front page's own, else the one chosen here, else the browser's.
if (WEB && window.LANGS) {
  const pref = v => flag("drg-lang", v), L = window.LANGS, swap = c => {
    const u = new URL(location.href), root = new URL(document.baseURI).pathname, p = u.pathname.slice(root.length).split("/"), dir = L.find(l => l[0] === c)[1]; if (inLang(p)) p.shift();
    pref(c); try { sessionStorage.removeItem("drg-lang"); } catch {}
    const to = pref() === c ? root + p.join("/") + u.search : root + (dir && dir + "/");   // a browser that remembers nothing gets the language's front page
    if (to === u.pathname + u.search) location.reload(); else location.href = to;
  };
  $("lang").innerHTML = L.map(l => `<option value="${l[0]}" lang="${l[0]}"${l[0] === CODE ? " selected" : ""}>${l[2]}</option>`).join(""); $("lang").onchange = e => swap(e.target.value);
  // Someone who opened another language's front page is offered their own.
  const want = SITE.own, o = want && want !== CODE && L.find(l => l[0] === want);
  if (o) { const b = $("offer"); b.lang = o[0]; b.dir = o[0] === "ar" ? "rtl" : "ltr"; b.firstElementChild.innerHTML = `<span>${esc(o[3])}</span><button class="yes">${esc(o[2])}</button><button class="shut" aria-label="${T("Close")}"><svg viewBox="0 0 14 14" aria-hidden="true"><path d="M2 2l10 10M12 2L2 12"/></svg></button>`; b.hidden = false; b.onclick = e => { const k = e.target.closest("button"); if (!k) return; if (k.className === "yes") swap(o[0]); else { pref(CODE); try { sessionStorage.removeItem("drg-lang"); } catch {} b.hidden = true; } }; }
}

document.body.dataset.drop = T("Drop your save file");
let shot = null, sheets = null, sort = "type";
const picture = async u => { const i = new Image(); i.src = u; await i.decode(); return i; };
async function share(by) {
  if (by) sort = by;
  const css = getComputedStyle(document.documentElement), I = ids.icons, mine = sort;
  if (!$("share").open) $("share").showModal();
  for (const b of $("shareby").children) b.setAttribute("aria-pressed", b.dataset.shot === sort);
  $("sharemsg").textContent = T("Drawing the picture…"); $("keep").hidden = $("copyimg").hidden = true;
  try {
    sheets ??= Promise.all([picture("icons.webp"), picture("wear.webp")]).catch(e => { sheets = null; throw e; });
    const [icons, wear] = await sheets, S = {icons, wear, cols:ids.cols, wearCols:ids.wear[0], mono}, n = tally(() => true), way = v => tally((x, w) => inWay(x, w, v));
    const d = {total:n, once:once(), T, loc:LOC, title:EN ? "DEEP ROCK GALACTIC UNLOCKS" : T("Deep Rock Galactic unlocks").toLocaleUpperCase(LOC).replace("GALACTİC", "GALACTIC"), when:day(Date.now())};
    if (sort !== "way") Object.assign(d, {lanes:Object.entries(LETTER).map(([k, w]) => ({n:PAGES[k], c:css.getPropertyValue("--" + w).trim(), i:I.face[w], v:tally(() => true, w)})), types:ORDER.map(c => ({n:T(c), i:I.type[c], v:tally(x => x.c === c)})).filter(t => t.v[1])});
    if (sort !== "type") {
      const [packs, away, ...rest] = ["Paid DLC", "Not available now", ...ids.ways.map(w => w[0]).filter(g => !["Paid DLC", "Not available now", NEWER].includes(g))].map(key => { const [g, i, subs] = ids.ways.find(w => w[0] === key); return {key, n:T(g), i, v:way(g), subs:subs.map(([s, j]) => ({n:T(s), i:j, v:way(`${g}|${s}`)}))}; });
      Object.assign(d, {packs, gone:away, ways:rest.map(w => ({...w, subs:w.subs.filter(s => s.v[1])}))});
    }
    const blob = await drawShare(d, S);
    if (mine !== sort) return;   // the other picture was asked for meanwhile
    shot = blob;
    if ($("shot").src) URL.revokeObjectURL($("shot").src);
    $("shot").src = URL.createObjectURL(shot); $("shot").alt = !EN ? T("{a} of {b} unlocked", {a:fmt(n[0]), b:fmt(n[1])}) : `Progress picture: ${fmt(n[0])} of ${fmt(n[1])} unlocked, with a bar for each ${{type:"dwarf and type", way:"unlock method", both:"dwarf, type and unlock method"}[sort]}.`;
    $("copyimg").hidden = !(window.ClipboardItem && navigator.clipboard?.write);
    $("sharemsg").textContent = matchMedia("(pointer:coarse)").matches ? T("You can also hold the picture to save or copy it.") : T("You can also right-click the picture to save or copy it.");
    // Hosted on claude.ai, saving goes through its download service; anywhere else, a normal download works.
    $("keep").hidden = !!window.claude?.use && !(await window.claude.use("downloads"));
  } catch { $("sharemsg").textContent = T("The picture couldn't be drawn. Close this and try again."); }
}
$("shareby").onclick = e => { const b = e.target.closest("button"); if (b) share(b.dataset.shot); };
const shotName = () => `drg-unlocks${{type:"-by-type", way:"-by-method", both:""}[sort]}.png`;
$("keep").onclick = async () => {
  try {
    const d = window.claude?.use && await window.claude.use("downloads");
    if (d) await d.save({filename:shotName(), data:shot});
    else { const a = document.createElement("a"); a.href = $("shot").src; a.download = shotName(); a.click(); }
    $("sharemsg").textContent = T("Image saved.");
  } catch { $("sharemsg").textContent = "The image wasn't saved. You can right-click the picture, or hold it on a phone, to save it."; }
};
$("copyimg").onclick = async () => { try { await navigator.clipboard.write([new ClipboardItem({"image/png":shot})]); $("sharemsg").textContent = T("Image copied."); } catch { $("sharemsg").textContent = T("This browser didn't allow copying. You can right-click the picture, or hold it on a phone, to copy it."); } };

function toast(text, undo) { $("undo").hidden = false; last = undo; $("toast").firstElementChild.textContent = text; $("toast").hidden = false; clearTimeout(timer); timer = setTimeout(() => $("toast").hidden = true, 6000); }

$("pick").onclick = () => { $("oops").hidden = true; $("load").showModal(); };
$("file").onchange = e => { if (e.target.files[0]) { if (WEB) unwatch(); open(e.target.files[0]); } e.target.value = ""; };
for (const d of [$("load"), $("share")]) d.addEventListener("click", e => { if (e.target === d || e.target.closest("[data-shut]")) d.close(); });
document.addEventListener("click", async e => {
  if (e.target.closest("[data-pick]")) $("file").click();
  const b = e.target.closest("[data-copy]"); if (!b) return;
  try { await navigator.clipboard.writeText($(b.dataset.copy).textContent); b.textContent = T("Copied"); } catch { b.textContent = T("Select the path to copy it"); }
  setTimeout(() => b.textContent = T("Copy folder path"), 2000);
});
$("empty").onclick = () => { if (WEB) unwatch(); const o = own, l = label; own = new Set(); label = "Starting empty. Tick items or load a save file."; save(); $("load").close(); draw(); toast(T("Cleared"), () => { own = o; label = l; }); };
$("undo").onclick = () => { last?.(); $("toast").hidden = true; save(); if (about(label) !== $("who").textContent) draw(); else refresh(); };
addEventListener("dragover", e => { e.preventDefault(); document.body.classList.add("drag"); });
addEventListener("dragleave", e => { if (!e.relatedTarget) document.body.classList.remove("drag"); });
addEventListener("drop", e => { e.preventDefault(); document.body.classList.remove("drag"); const f = e.dataTransfer.files[0], h = KEEPS && e.dataTransfer.items[0]?.getAsFileSystemHandle();
  if (!h) { if (f) open(f); return; }
  h.then(h => h?.kind === "file" ? follow(h) : f && open(f)).catch(() => { if (f) { unwatch(); open(f); } }); });
if (!WEB) addEventListener("hashchange", () => { say(""); closeTip(); draw(); scrollTo(0, 0); });
else {
  document.addEventListener("click", e => {
    const a = e.target.closest("a[href]"); if (!a || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || a.target || a.origin !== location.origin || !a.pathname.startsWith(new URL(document.baseURI).pathname)) return;
    e.preventDefault(); say(""); closeTip(); if (V) shutView(true); history.pushState(null, "", a.href); const i = route(a.href); draw(); scrollTo(0, 0); if (i !== null) view(i, true);
  });
  addEventListener("popstate", () => {
    closeTip(); if (V) shutView(true);
    const was = {...f}, on = spot, sig = () => [spot, f.cat, f.way, f.by, f.show, f.q, f.extra].join("|"), before = sig(), i = route(location.href, true);
    if (i !== null) { Object.assign(f, was); spot = on; view(i, true); }   // the list behind an item stays as it was
    else if (sig() !== before || lost) draw(); else titled();
  });
}
$("main").addEventListener("click", e => {
  const a = e.target.closest("a[data-cat],a[data-way],a[data-all]"), b = e.target.closest("button");
  if (b?.dataset.fold) { const w = b.dataset.fold, on = !wide.has(w); on ? wide.add(w) : wide.delete(w); b.setAttribute("aria-expanded", on); $("full" + w).hidden = !on; return; }
  if (a && WEB) return;
  if (a) { f.cat = a.dataset.cat || ""; f.way = a.dataset.way || ""; f.q = ""; f.by = f.way ? "way" : "type"; return; }
  if (!b) return;
  if (b.id === "snap") { share(); return; }
  if (b.dataset.view) { closeTip(); view(+b.dataset.view); return; }
  if (b.dataset.tip) { const again = tipFor === b && pinned; closeTip(); if (!again) openTip(b, true); return; }
  if (b.dataset.clear) { const s = $(b.dataset.clear); f[s.id] = ""; list(); s.focus(); return; }
  if (b.classList.contains("drop")) { if (menuFor !== b.id) openMenu(b.id); return; }
  if (b.dataset.show || b.dataset.by) { if (b.dataset.show) f.show = b.dataset.show; else f.by = b.dataset.by; $("main").querySelectorAll(".seg button").forEach(x => x.setAttribute("aria-pressed", x.dataset.show ? x.dataset.show === f.show : x.dataset.by === f.by)); list(); return; }
  if (b.dataset.i) {
    // Craftable items go missing, unforged, forged; everything else is on or off, along with whatever the same unlock gives.
    const x = data[b.dataset.i], w = x.w[b.dataset.j], old = new Set(own), key = `[data-i="${b.dataset.i}"][data-j="${b.dataset.j}"]`;
    const to = has(w) ? "missing" : w.u && !core(w) ? "unforged" : w.u ? "forged" : "unlocked", all = w.t ? linked.get(w.t) : [[x, w]];
    for (const [, w] of all) {
      if (to === "missing") { w.k.forEach(k => own.delete(k)); if (w.u) own.delete(w.u); }
      else if (to === "unforged") own.add(w.u);
      else { if (w.u) own.delete(w.u); w.k.forEach(k => own.delete("!" + k)); own.add(w.k.find(k => k[0] === "L") || w.k[0]); }
    }
    save(); refresh(); $("list").querySelector(key)?.focus({preventScroll:true});
    const names = [...new Set(all.map(a => a[0]))], who = new Set(all.map(a => a[1].w)), pack = src(x, w);
    const st = EN ? to : T({missing:"Missing", unforged:"Unforged", forged:"Forged", unlocked:"Unlocked"}[to]);
    const what = !EN && all.length > 1 ? names.length > 1 ? T("{x} and {n} more", {x:x.n, n:names.length - 1}) : who.size === 4 ? `${x.n}, ${T("All dwarves")}` : x.n : all.length === 1 ? `${x.n}, ${forWhat(w).n}` : pack[0] === "Paid DLC" ? `${pack[1]}, all ${all.length} unlocks` : `${x.n}${names.length > 1 ? ` and ${names.length - 1} more` : ""}${who.size > 1 ? who.size === 4 ? ", all dwarves" : `, ${[...who].map(k => DW[k]).join(" and ")}` : ""}`;
    toast(`${what}: ${st}`, () => { own = old; });
  }
});
$("main").addEventListener("input", e => { const k = e.target.id; if (k === "q") f[k] = e.target.value; else if (k === "extra") f.extra = e.target.checked; else return; list(); });
$("main").addEventListener("pointerover", e => { const b = e.target.closest?.(".info"); if (b && e.pointerType === "mouse" && !pinned) openTip(b); });
$("main").addEventListener("pointerout", e => { if (e.target.closest?.(".info") && !pinned) closeTip(); });
$("main").addEventListener("focusin", e => { if (e.target.matches(".info:focus-visible") && !pinned) openTip(e.target); });
$("main").addEventListener("focusout", e => { if (e.target.matches(".info") && !pinned) closeTip(); });
addEventListener("keydown", e => { if (e.key === "Escape") closeTip(); });
addEventListener("pointerdown", e => { if (pinned && !e.target.closest("#tip,.info")) closeTip(); });
// Once its box has gone under the page tabs or off the screen, the open menu closes.
addEventListener("scroll", () => { if (!menuFor) return; const a = $(menuFor)?.getBoundingClientRect(); if (!a || a.bottom < document.querySelector("nav").getBoundingClientRect().bottom || a.top > innerHeight) $("menu").hidePopover(); }, {passive:true});
addEventListener("scroll", e => { if (tipFor && e.target === document) closeTip(); }, true);
window.claude?.hot?.snapshot(() => ({f}));

async function start(state) {
  if (state?.f) f = {...f, ...state.f};
  try {
    const get = async u => { const r = await fetch(u); if (!r.ok) throw new Error(u); return r.json(); };
    const v = SITE.v || "", [d, i, s] = await Promise.all([get("data.json" + v), get("ids.json" + v), WEB ? [] : get("start.json")]);
    base = d; ids = i; const I = i.icons, dot = (1.5).toLocaleString(LOC)[1];
    // The game's own names, descriptions and effects in this language; what the game leaves in English stays in English.
    if (!EN) for (const x of d) { const q = LANG.items[x.id] || {}; x.en = x.n; x.n = q.n || x.n; if (q.d) x.d = q.d; if (q.e) x.e = x.e.map((e, i) => [q.e[i] || e[0], e[1]]); if (dot !== ".") x.q = x.q?.map(v => [v[0], v[1], v[2].replace(/(\d)\.(\d)/, `$1${dot}$2`), v[3]]); }
    I.type[NEWER] = I.new; mono = new Set([...i.gray, I.new, ...I.bosco.map(b => b[1])]);
    for (const x of d) for (const w of x.w) if (w.t) (linked.get(w.t) || linked.set(w.t, []).get(w.t)).push([x, w]);
    document.documentElement.style.setProperty("--sheet", `${i.cols * 100}% ${i.rows * 100}%`);
    document.documentElement.style.setProperty("--sheet3", `${MONO * 100}% ${Math.ceil(mono.size / MONO) * 100}%`);
    document.documentElement.style.setProperty("--sheet2", `${i.wear[0] * 100}% ${i.wear[1] * 100}%`);
    let mine; try { mine = JSON.parse(localStorage.getItem(KEY)); } catch {}
    if (Array.isArray(mine?.fresh)) fresh = mine.fresh.filter(r => Array.isArray(r) && typeof r[2] === "string");
    catalog();
    if (mine?.own) {
      own = new Set(mine.own); label = mine.label;
      // Progress stored before DLC was tracked: add the packs when it came from the same save.
      if (!mine.v) { const base = s.filter(k => k[0] !== "L"); if (base.filter(k => own.has(k)).length > base.length * .9) s.forEach(k => k[0] === "L" && own.add(k)); save(); }
    }
    else if (WEB) label = "No save loaded yet. Load yours, or tick items by hand.";
    else { own = new Set(s); label = "Showing the save read on December 26, 2026"; }
    if (WEB) {
      let on; try { on = localStorage.getItem("drg-3d"); } catch {}
      const item = route(location.href, true); draw(); if (on) await use3(null).catch(() => {}); if (item !== null) view(item, true); if (KEEPS && flag("drg-save")) resume().catch(() => {});
    } else draw();
    SITE.hook?.({data, ids, looks});
  } catch (e) { $("who").textContent = ""; $("main").innerHTML = `<p>${T("The catalog didn't load. Reload the page to try again.")}</p>`; }
}
if (window.claude?.hot?.ready) window.claude.hot.ready(start); else start(window.claude?.hot?.data);
}
