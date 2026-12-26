// Builds the website into dist/. No packages needed: node build.mjs [site address]
// GitHub fills in SITE_URL by itself; it is used for link previews, the site map and the "not found" page.
import fs from "node:fs"; import path from "node:path"; import crypto from "node:crypto"; import {fileURLToPath} from "node:url";
const HERE = path.dirname(fileURLToPath(import.meta.url)), SRC = path.join(HERE, "site"), OUT = path.join(HERE, "dist");
const SITE = (process.argv[2] || process.env.SITE_URL || "http://localhost:8000").replace(/\/*$/, "/"), ROOT = new URL(SITE).pathname;
const read = f => fs.readFileSync(path.join(SRC, f), "utf8"), json = f => JSON.parse(read(f)), esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({"&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;"})[c]);

fs.rmSync(OUT, {recursive:true, force:true}); fs.mkdirSync(OUT, {recursive:true});
for (const f of fs.readdirSync(SRC)) if (f !== "page.html") fs.cpSync(path.join(SRC, f), path.join(OUT, f), {recursive:true});
const v = "?" + crypto.createHash("sha1").update(["app.js", "style.css", "viewer.js", "scene.js", "save.js", "share.js", "data.json", "ids.json", "plan.json", ...fs.readdirSync(path.join(SRC, "game")).map(f => "game/" + f)].map(read).join("")).digest("hex").slice(0, 8);
const data = json("data.json"), ids = json("ids.json"), page = read("page.html"), NAME = "DRG Unlock Tracker", urls = [];
const slug = t => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f'’".]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");   // same as in app.js

// One real page per address, so links, bookmarks and link previews work without a server.
function write(dir, title, text, {image = "og.png", body = "", lost = false, big = true} = {}) {
  const depth = dir.split("/").filter(Boolean).length, base = lost ? ROOT : "../".repeat(depth) || "./", url = SITE + dir, T = title ? `${title} | ${NAME}` : NAME;
  if (!lost) urls.push(url);
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<base href="${base}"><script>{const b=document.querySelector("base");b.href=b.href}window.SITE={web:true,v:"${v}"}</script>
<title>${esc(T)}</title>
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="description" content="${esc(text)}">
${lost ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${esc(url)}">
<meta property="og:type" content="website"><meta property="og:site_name" content="${NAME}"><meta property="og:title" content="${esc(title || NAME)}"><meta property="og:description" content="${esc(text)}"><meta property="og:url" content="${esc(url)}"><meta property="og:image" content="${esc(SITE + image)}"><meta name="twitter:card" content="${big ? "summary_large_image" : "summary"}">`}
<meta name="theme-color" content="#ff9c00">
<link rel="icon" href="icon.png"><link rel="stylesheet" href="style.css${v}">
</head>
<body>
${page.replace("<p>Loading the catalog…</p></main>", `${body || "<p>Loading the catalog…</p>"}</main><noscript><p class="wrap">This page needs JavaScript to track your progress.</p></noscript>`)}
${["save", "share", "viewer", "scene", "app"].map(f => `<script src="${f}.js${v}"></script>`).join("\n")}
</body>
</html>
`;
  const f = lost ? path.join(OUT, "404.html") : path.join(OUT, dir, "index.html"); fs.mkdirSync(path.dirname(f), {recursive:true}); fs.writeFileSync(f, html);
}

const ORDER = [...new Set(data.map(x => x.c))], EQUIP = ["Overclocks", "Weapon frameworks", "Weapon paint jobs", "Traversal tool paint jobs"], OTHER = ["Pickaxe", "Bosco", "Drinks"], PAGES = {driller:["Driller", "D"], engineer:["Engineer", "E"], gunner:["Gunner", "G"], scout:["Scout", "S"], "shared-gear":["Shared gear", "A"], all:["All items", ""]};
write("", "", "Load your Deep Rock Galactic save to see every overclock, cosmetic, pickaxe part and drink you have and what's left, by dwarf, type or unlock method.");
for (const [dir, [name, who]] of Object.entries(PAGES)) {
  const has = c => data.some(x => x.c === c && (!who || x.w.some(w => w.w === who))), all = dir === "all" ? "Every Deep Rock Galactic unlock" : dir === "shared-gear" ? "Pickaxe parts, drinks and Bosco unlocks in Deep Rock Galactic" : `Every ${name} unlock in Deep Rock Galactic`;
  write(dir + "/", name, `${all}, and how to get each one.`);
  const cats = ORDER.filter(has), group = [["Equipment", cats.some(c => EQUIP.includes(c))], ["Cosmetics", cats.some(c => !EQUIP.includes(c) && !OTHER.includes(c))]].filter(g => g[1]).map(g => g[0]);
  for (const c of [...group, ...cats, ...(cats.includes("Bosco") ? ["Bosco frameworks", "Bosco paint jobs"] : [])]) write(`${dir}/${slug(c)}/`, dir === "all" || dir === "shared-gear" ? c : `${name} ${c.toLowerCase()}`, `${dir === "all" || dir === "shared-gear" ? "All" : `The ${name}'s`} ${c.toLowerCase()} in Deep Rock Galactic, and how to unlock each one.`);
}
write("unlocks/", "By unlock method", "Deep Rock Galactic unlocks sorted by how you get them: Matrix Cores, cargo crates, performance passes, events, shops, assignments and more.");
for (const [g,, subs] of ids.ways) { write(`unlocks/${slug(g)}/`, g, `Everything in Deep Rock Galactic from ${g}.`); for (const [s] of subs) write(`unlocks/${slug(g)}/${slug(s)}/`, s, `Everything in Deep Rock Galactic from ${s} (${g.toLowerCase()}).`); }
for (const x of data) {
  const s = x.s[0], how = [s[1] || s[0], s[2]].filter(Boolean).join(", "), kind = x.t ? `${x.t} overclock for the ${ids.weapons[x.wp][0]}` : x.c, text = `${kind}. How to unlock: ${how}.`;
  write(`item/${x.id}/`, x.n, text, {image:x.v ? `s/${x.v[0][3]}.webp` : "og.png", big:!x.v, body:`<h2 class="head">${esc(x.n)}</h2><p>${esc(text)}</p>${x.d ? `<p>${esc(x.d)}</p>` : ""}`});
}
write("404/", "Page not found", "There's no page at this address.", {lost:true});
fs.writeFileSync(path.join(OUT, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(u => `<url><loc>${esc(u)}</loc></url>`).join("\n")}\n</urlset>\n`);
fs.writeFileSync(path.join(OUT, "robots.txt"), `User-agent: *\nAllow: /\nSitemap: ${SITE}sitemap.xml\n`); fs.writeFileSync(path.join(OUT, ".nojekyll"), "");
console.log(`${urls.length} pages built for ${SITE}`);
