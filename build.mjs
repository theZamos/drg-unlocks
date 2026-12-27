// Builds the website into dist/. No packages needed: node build.mjs [site address]
// GitHub fills in SITE_URL by itself; it is used for link previews, the site map and the "not found" page.
import fs from "node:fs"; import path from "node:path"; import crypto from "node:crypto"; import {fileURLToPath} from "node:url";
const HERE = path.dirname(fileURLToPath(import.meta.url)), SRC = path.join(HERE, "site"), OUT = path.join(HERE, "dist");
const SITE = (process.argv[2] || process.env.SITE_URL || "http://localhost:8000").replace(/\/*$/, "/"), ROOT = new URL(SITE).pathname;
const read = f => fs.readFileSync(path.join(SRC, f), "utf8"), json = f => JSON.parse(read(f)), esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({"&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;"})[c]);

// Cloudflare Web Analytics: counts visits, on the live site only. Copies and test builds leave it out.
const COUNTER = new URL(SITE).hostname === "drg-unlocks.com" ? `<script type="module" src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon='{"token": "1abb49f56a984fe49f9804aefc7cd9fa"}'></script>\n` : "";

fs.rmSync(OUT, {recursive:true, force:true}); fs.mkdirSync(OUT, {recursive:true});
for (const f of fs.readdirSync(SRC)) if (f !== "page.html") fs.cpSync(path.join(SRC, f), path.join(OUT, f), {recursive:true});
const v = "?" + crypto.createHash("sha1").update(["app.js", "style.css", "viewer.js", "scene.js", "save.js", "share.js", "data.json", "ids.json", "plan.json", ...fs.readdirSync(path.join(SRC, "game")).map(f => "game/" + f)].map(read).join("")).digest("hex").slice(0, 8);
const data = json("data.json"), ids = json("ids.json"), page = read("page.html"), NAME = "DRG Unlock Tracker", urls = [];
const slug = t => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f'’".]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");   // same as in app.js

const PAGES = {driller:["Driller", "D"], engineer:["Engineer", "E"], gunner:["Gunner", "G"], scout:["Scout", "S"], "shared-gear":["Shared gear", "A"], all:["All items", ""]};
const a = (dir, text, more = "") => `<a href="${esc(dir)}"${more}>${esc(text)}</a>`;

// One real page per address, so links, bookmarks and link previews work without a server.
function write(dir, title, text, {image = "og.png", body = "", lost = false, big = true, same = ""} = {}) {   // same: the page this one repeats
  const depth = dir.split("/").filter(Boolean).length, base = lost ? ROOT : "../".repeat(depth) || "./", url = SITE + dir, T = title ? `${title} | Deep Rock Galactic Unlock Tracker` : `${NAME} | Deep Rock Galactic overclocks and cosmetics`;
  if (!lost && !same) urls.push(url);
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<base href="${base}"><script>{const b=document.querySelector("base");b.href=b.href}window.SITE={web:true,v:"${v}"};document.documentElement.className="js"</script>
<title>${esc(T)}</title>
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="description" content="${esc(text)}">
${lost ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${esc(same ? SITE + same : url)}">
<meta property="og:type" content="website"><meta property="og:site_name" content="${NAME}"><meta property="og:title" content="${esc(title || NAME)}"><meta property="og:description" content="${esc(text)}"><meta property="og:url" content="${esc(url)}"><meta property="og:image" content="${esc(SITE + image)}"><meta name="twitter:card" content="${big ? "summary_large_image" : "summary"}">`}
<meta name="theme-color" content="#ff9c00"><meta name="darkreader-lock">
<link rel="icon" href="icon.png"><link rel="stylesheet" href="style.css${v}">
<style>.js .plain,html:not(.js) :is(.wait,.who,.side3){display:none}main .plain a{color:var(--O)}</style>
</head>
<body>
${page.replace('id="nav"></div>', `id="nav">${Object.entries(PAGES).map(([d, [n]]) => a(d + "/", n, ' class="plain"')).join("")}</div>`)
  .replace("<p>Loading the catalog…</p></main>", `<p class="wait">Loading the catalog…</p><div class="plain">${body}</div></main><noscript><p class="wrap">This page needs JavaScript to track your progress.</p></noscript>`)}
${["save", "share", "viewer", "scene", "app"].map(f => `<script src="${f}.js${v}"></script>`).join("\n")}
${COUNTER}</body>
</html>
`;
  const f = lost ? path.join(OUT, "404.html") : path.join(OUT, dir, "index.html"); fs.mkdirSync(path.dirname(f), {recursive:true}); fs.writeFileSync(f, html);
}

const ORDER = [...new Set(data.map(x => x.c))], EQUIP = ["Overclocks", "Weapon frameworks", "Weapon paint jobs", "Traversal tool paint jobs"], OTHER = ["Pickaxe", "Bosco", "Drinks"];
const DWARF = {D:"Driller", E:"Engineer", G:"Gunner", S:"Scout"}, BOSCO = ["Bosco frameworks", "Bosco paint jobs"], up = t => t[0].toUpperCase() + t.slice(1), uniq = l => [...new Set(l)], and = l => l.length > 1 ? `${l.slice(0, -1).join(", ")} and ${l.at(-1)}` : l[0] || "";

// Every page also carries its content as plain text and links, for search engines and link previews. The app shows its own version instead.
const full = c => ({Pickaxe:"Pickaxe parts", Bosco:"Bosco unlocks"})[c] || c, low = c => c.startsWith("Bosco") ? c : c.toLowerCase();   // full: same as in app.js
const list = l => `<ul>${l.map(t => `<li>${t}</li>`).join("")}</ul>`;
const ONE = {Headwear:"headwear", Beards:"beard", Moustaches:"moustache", Armor:"armor", "Armor paint jobs":"armor paint job", "Hair colors":"hair color", "Skin colors":"skin color", Tattoos:"tattoo", "Weapon frameworks":"weapon framework", "Weapon paint jobs":"weapon paint job", "Traversal tool paint jobs":"traversal tool paint job", "Victory moves":"victory move", Drinks:"drink"};
const kindOf = x => x.c === "Overclocks" ? `${ids.weapons[x.wp][0]} overclock` : x.c === "Pickaxe" ? x.w.length > 1 ? "pickaxe parts" : "pickaxe part" : x.c === "Bosco" ? `Bosco ${+x.w[0].g[1] === 1 ? "paint job" : "framework"}` : ONE[x.c] || x.c.toLowerCase();   // same as in app.js
const wayName = (g, w) => w ? w + ({"Performance passes":" performance pass", "Cosmetic trees":" cosmetic tree"}[g] || "") : g, wayDir = (g, w) => `unlocks/${slug(g)}/${w ? slug(w) + "/" : ""}`;
const from = m => [m[0] === "Paid DLC" ? `${m[1]}, paid DLC` : wayName(m[0], m[1]), m[2], m[5] && `${m[5][0].toLocaleString("en-US")} credits${m[5][1] ? `, player rank ${m[5][1]}` : ""}`].filter(Boolean).join(", ");
const src = (x, w) => x.s[w.s || 0], gone = x => x.u && ["none", "past"].includes(x.s[0][3]), stop = t => /[.!?]$/.test(t) ? t : t + ".";
const how = (x, ws = x.w) => { if (gone(x)) return x.u[0]; const at = new Map(); for (const w of ws) { const m = src(x, w), k = from([m[0], m[1]]); (at.get(k) || at.set(k, []).get(k)).push(m); }
  return [...at].map(([k, l]) => { const each = uniq(l.map(from)), n = l.map(m => +/^(?:Level|Mastery) (\d+)$/.exec(m[2])?.[1]); return each.length > 1 && n.every(Boolean) ? `${k}, ${l[0][2].startsWith("Level") ? "levels" : "masteries"} ${Math.min(...n)} to ${Math.max(...n)}` : each.join(" or "); }).join("; "); };
const part = w => { const k = w.g[0], n = +w.g.slice(1); return k === "w" ? ids.weapons[n][0] : k === "p" ? ids.icons.parts[n][0] : k === "b" ? ids.icons.bosco[n][0] : DWARF[k] || ""; };
const items = (l, who) => list(l.map(x => `${a(`item/${x.id}/`, x.n)}: ${who === undefined ? `${esc(kindOf(x))}. ` : x.c === "Overclocks" ? `${esc(kindOf(x))}. ` : ""}${esc(stop(how(x, who ? x.w.filter(w => w.w === who) : x.w)))}`));
const inCat = (x, c) => c === "Equipment" ? EQUIP.includes(x.c) : c === "Cosmetics" ? !EQUIP.includes(x.c) && !OTHER.includes(x.c) : BOSCO.includes(c) ? x.c === "Bosco" && x.w.some(w => +w.g[1] === BOSCO.indexOf(c)) : x.c === c;
const inWay = (x, g, s) => [...x.s, ...(x.a ? [x.a] : [])].some(m => m[0] === g && (!s || m[1] === s));
const ways = () => ids.ways.map(([g,, subs]) => a(wayDir(g), g) + (subs.length ? list(subs.map(([s]) => a(wayDir(g, s), wayName(g, s)))) : ""));

const kinds = (dir, who) => ORDER.filter(c => data.some(x => x.c === c && (!who || x.w.some(w => w.w === who))));
const index = (dir, who) => { const l = kinds(dir, who), n = c => DWARF[who] ? `${DWARF[who]} ${low(c)}` : full(c), t = c => a(`${dir}/${slug(c)}/`, n(c)), g = [["Equipment", l.filter(c => EQUIP.includes(c))], ["Cosmetics", l.filter(c => inCat({c}, "Cosmetics"))]];
  return list([...g.filter(([, m]) => m.length).map(([c, m]) => t(c) + list(m.map(t))), ...l.filter(c => OTHER.includes(c)).map(c => t(c) + (c === "Bosco" ? list(BOSCO.map(t)) : ""))]); };
const INTRO = "Load your Deep Rock Galactic save to see every overclock, cosmetic, pickaxe part and drink you have and what's left, by dwarf, type or unlock method.";
write("", "", INTRO, {body:`<h2 class="head">Deep Rock Galactic unlocks</h2><p>${esc(INTRO)} Your save is read in your browser and isn't uploaded.</p><h3>By dwarf</h3>${list(Object.entries(PAGES).map(([d, [n]]) => a(d + "/", n)))}<h3>By type</h3>${index("all", "")}<h3>${a("unlocks/", "By unlock method")}</h3>${list(ways())}`});
for (const [dir, [name, who]] of Object.entries(PAGES)) {
  const mine = data.filter(x => !who || x.w.some(w => w.w === who)), text = `${dir === "all" ? "Every Deep Rock Galactic unlock" : dir === "shared-gear" ? "Pickaxe parts, drinks and Bosco unlocks in Deep Rock Galactic" : `Every ${name} unlock in Deep Rock Galactic`}, and how to get each one.`, own = !!DWARF[who], title = own ? `${name} unlocks` : name;
  write(dir + "/", title, text, {body:`<h2 class="head">${title}</h2><p>${text}</p>${index(dir, who)}`});
  const cats = ORDER.filter(c => mine.some(x => x.c === c)), group = ["Equipment", "Cosmetics"].filter(g => cats.some(c => inCat({c}, g)));
  for (const c of [...group, ...cats, ...(cats.includes("Bosco") ? BOSCO : [])]) {
    const t = own ? `${name} ${low(c)}` : full(c), d = `${own ? `The ${name}'s` : "All"} ${low(full(c))} in Deep Rock Galactic, and how to unlock each one.`;
    write(`${dir}/${slug(c)}/`, t, d, {same:dir === "shared-gear" ? `all/${slug(c)}/` : "", body:`<h2 class="head">${t}</h2><p>${d}</p>${items(mine.filter(x => inCat(x, c)), who)}`});
  }
}
const BY = "Deep Rock Galactic unlocks sorted by how you get them: Matrix Cores, cargo crates, performance passes, events, shops, assignments and more.";
write("unlocks/", "All unlock methods", BY, {body:`<h2 class="head">All unlock methods</h2><p>${BY}</p>${list(ways())}`});
for (const [g,, subs] of ids.ways) for (const s of ["", ...subs.map(w => w[0])]) {
  const t = wayName(g, s), d = `Every Deep Rock Galactic overclock, cosmetic and other unlock listed under ${t.startsWith("Season") || !s ? t : `${t} (${g.toLowerCase().replace("paid dlc", "paid DLC")})`}.`;
  write(wayDir(g, s), t, d, {body:`<h2 class="head">${esc(t)}</h2><p>${esc(d)}</p>${!s && subs.length ? list(subs.map(([w]) => a(wayDir(g, w), wayName(g, w)))) : ""}${items(data.filter(x => inWay(x, g, s)))}`});
}
for (const x of data) {
  const oc = x.c === "Overclocks", kind = kindOf(x), what = oc ? `overclock for the ${ids.weapons[x.wp][0]}` : kind, text = gone(x) ? `${x.n}, ${kind} in Deep Rock Galactic. ${stop(x.u[0])}` : `How to unlock ${x.n.startsWith("The ") ? "" : "the "}${x.n} ${what} in Deep Rock Galactic: ${stop(how(x))}`;
  const by = new Map(); for (const w of x.w) { const k = from(src(x, w)); (by.get(k) || by.set(k, []).get(k)).push(part(w)); }
  const fits = uniq(x.w.map(part).filter(Boolean)), who = uniq(x.w.map(w => DWARF[w.w]).filter(Boolean));
  write(`item/${x.id}/`, `${x.n}, ${kind}`, text, {image:x.v ? `s/${x.v[0][3]}.webp` : "og.png", big:!x.v, body:`<h2 class="head">${esc(x.n)}</h2><p>${esc(up(oc ? `${x.t.toLowerCase()} ${what}` : kind))}${!oc && fits.length ? ` (${esc(and(fits))})` : ""}.</p>${x.v ? `<img src="s/${x.v[0][3]}.webp" alt="${esc(`${x.n}, ${kind}`)}" loading="lazy">` : ""}${x.d ? `<p>${esc(x.d)}</p>` : ""}
<h3>${gone(x) ? "How it was obtained" : "How to unlock"}</h3>${gone(x) ? `<p>${esc(stop(x.u[0]))}${x.u[1] ? ` Source: ${esc(x.u[1])}.` : ""}</p>` : list([...by].map(([m, l]) => esc((by.size > 1 && l.some(Boolean) ? `${and(uniq(l))}: ` : "") + m)))}${x.e ? `<h3>Effects</h3>${list(x.e.map(e => esc(e[0])))}` : ""}${x.q ? `<h3>Stat changes</h3>${list(x.q.map(q => esc(`${q[0]}: ${q[2]}`)))}` : ""}
<h3>See also</h3>${list([a(`all/${slug(x.c)}/`, `All ${low(full(x.c))}`), ...who.map(n => a(`${n.toLowerCase()}/${slug(x.c)}/`, `${n} ${x.c.toLowerCase()}`)), ...uniq([...x.s, ...(x.a ? [x.a] : [])].map(m => a(wayDir(m[0], m[1]), wayName(m[0], m[1]))))])}`});
}
write("404/", "Page not found", "There's no page at this address.", {lost:true});
fs.writeFileSync(path.join(OUT, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(u => `<url><loc>${esc(u)}</loc></url>`).join("\n")}\n</urlset>\n`);
fs.writeFileSync(path.join(OUT, "robots.txt"), `User-agent: *\nAllow: /\nSitemap: ${SITE}sitemap.xml\n`); fs.writeFileSync(path.join(OUT, ".nojekyll"), "");
console.log(`${urls.length} addresses for search engines, built for ${SITE}`);
