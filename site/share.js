// Draws the overview as a picture to share. d.once is [have, all], counting what comes together as one. d.total and every v are [have, all, unforged, extra], extra being DLC and unavailable items; i is a cell in an icon sheet.
// S: {icons, wear, cols, wearCols, mono} are the icon sheets, their width in cells, and which icons are drawn orange.
async function sharePen(H, d, S) {
  const W = 1600, c = document.createElement("canvas"); c.width = W; c.height = H;
  const g = c.getContext("2d", {willReadFrequently:true}), O = "#ff9c00", U = "#b58cff", soft = "#c3bbab", T = d.T, fmt = n => n.toLocaleString(d.loc), pct = v => v[1] ? Math.floor(v[0] / v[1] * 100) : 0;
  await Promise.all(["60px Head", "20px Text", "20px Num"].map(f => document.fonts.load(f, d.title + (d.ways || d.types || []).map(t => t.n).join(""))));
  const N = S.icons.naturalWidth / S.cols, tmp = document.createElement("canvas"); tmp.width = tmp.height = N;
  const icon = (i, x, y, s, tint) => {
    const w = i >= 5000, k = w ? i - 5000 : i, n = w ? S.wearCols : S.cols, t = tmp.getContext("2d", {willReadFrequently:true}), z = (w ? S.wear.naturalWidth : S.icons.naturalWidth) / n;
    t.clearRect(0, 0, N, N); t.drawImage(w ? S.wear : S.icons, k % n * z, Math.floor(k / n) * z, z, z, 0, 0, N, N);
    if (tint) { const m = t.getImageData(0, 0, N, N), p = m.data; for (let j = 0; j < p.length; j += 4) { p[j + 3] = p[j + 3] * (.21 * p[j] + .72 * p[j + 1] + .07 * p[j + 2]) / 255; p[j] = 255; p[j + 1] = 156; p[j + 2] = 0; } t.putImageData(m, 0, 0); }
    g.imageSmoothingQuality = "high"; g.drawImage(tmp, x, y, s, s);
  };
  const BACK = `, Text, ${getComputedStyle(document.documentElement).getPropertyValue("--alt")}`;   // for alphabets the fonts don't have
  const text = (s, x, y, font, color, align = "left", edge) => { g.font = font + BACK; g.direction = /[\u0600-\u06ff]/.test(s) ? "rtl" : "ltr"; g.textAlign = align; g.textBaseline = "alphabetic"; if (edge) { g.lineJoin = "round"; g.lineWidth = edge; g.strokeStyle = "#000"; g.strokeText(s, x, y); } g.fillStyle = color; g.fillText(s, x, y); return g.measureText(s).width; };
  const bar = (v, x, y, w, h, color = O) => { g.fillStyle = "#000"; g.fillRect(x, y, w, h); const a = v[1] ? w * v[0] / v[1] : 0; g.fillStyle = color; g.fillRect(x, y, a, h); if (v[2]) { g.fillStyle = U; g.fillRect(x + a, y, w * v[2] / v[1], h); } };
  const hex = (x, y, r) => { g.beginPath(); for (let k = 0; k < 6; k++) { const a = Math.PI / 3 * k - Math.PI / 2; g[k ? "lineTo" : "moveTo"](x + r * Math.cos(a), y + r * Math.sin(a)); } g.closePath(); };
  const bg = g.createRadialGradient(W * .5, H * .35, 60, W * .5, H * .35, 1000); bg.addColorStop(0, "#51452a"); bg.addColorStop(.5, "#2d2617"); bg.addColorStop(1, "#120f09"); g.fillStyle = bg; g.fillRect(0, 0, W, H);
  // The site's icon: a check mark in a hexagon, h high, with its left edge at x and its middle at y. Returns its width.
  const badge = (x, y, h) => {
    const k = h / 199, X = v => x + (v - 10) * k, Y = v => y + (v - 96) * k, poly = p => { g.beginPath(); p.forEach(([a, b], i) => g[i ? "lineTo" : "moveTo"](X(a), Y(b))); };
    g.lineJoin = "miter"; g.strokeStyle = O; poly([[96, 8.2], [172, 52.1], [172, 139.9], [96, 183.8], [20, 139.9], [20, 52.1]]); g.closePath(); g.fillStyle = "#17130c"; g.fill(); g.lineWidth = 20 * k; g.stroke();
    poly([[61, 100], [87, 125.6], [136, 73]]); g.lineWidth = 23 * k; g.stroke(); return 172 * k;
  };
  const date = text(d.when, W - 56, 88, "22px Num", soft, "right"), tx = 70 + badge(56, 70, 60); let tz = 62; do g.font = `${tz}px Head${BACK}`; while (g.measureText(d.title).width > W - 86 - date - tx && --tz > 30); text(d.title, tx, 92, `${tz}px Head`, O);
  g.beginPath(); g.moveTo(40, 122); g.lineTo(W - 40, 122); g.lineTo(W - 40, H - 90); g.lineTo(W - 74, H - 56); g.lineTo(40, H - 56); g.closePath(); g.fillStyle = "#0a0805c4"; g.fill(); g.fillStyle = O; g.fillRect(40, 118, W - 80, 6);
  text("drg-unlocks.com", 64 + badge(56, H - 28, 32), H - 18, "30px Head", O); text(T("A fan-made tracker. Not made or endorsed by Ghost Ship Games."), W - 56, H - 20, "20px Text", soft, "right");
  // The largest size up to z that keeps the text within w
  const fit = (s, x, y, z, face, w, color = "#fff", align = "left") => { do g.font = `${z}px ${face}${BACK}`; while (g.measureText(s).width > w && --z > 9); return text(s, x, y, `${z}px ${face}`, color, align); };
  // R: right edge. "+" is DLC and unavailable items, which aren't part of the total.
  const total = (x, y, R) => {
    const w = x + text(`${pct(d.total)}%`, x, y, "132px Head", "#fff") + 26, k = d.total[2] ? 0 : 8, line = (s, n, y, z, color) => { const p = n ? `+${fmt(n)}` : ""; g.font = `${z}px Num${BACK}`; const pw = p ? g.measureText(p).width + 14 : 0, l = w + fit(s, w, y, z, "Num", R - w - pw, color); if (p) text(p, l + 14, y, `${z}px Num`, O); };
    line(T("{a} of {b} items", {a:fmt(d.total[0]), b:fmt(d.total[1])}), d.total[3], y - 68 + k, 32, "#fff"); line(`${T("{a} of {b} unlocks", {a:fmt(d.once[0]), b:fmt(d.once[1])})}, ${pct(d.once)}%`, d.once[3], y - 32 + k, 25, soft);
    if (d.total[2]) text(T("{n} unforged", {n:fmt(d.total[2])}), w, y - 1, "25px Text", U);
  };
  return {W, g, O, soft, fmt, pct, T, BACK, icon, text, fit, bar, hex, total, done:() => new Promise(r => c.toBlob(r, "image/png"))};
}

// d.lanes and d.types: a lane for each dwarf and a line for each type.  d.ways: every unlock method, in three columns.  Either or both.
// d.ways: {key, n, i, v, subs}, d.packs: the DLC section, d.gone: the unavailable one. Everyone's picture has the same sections in the same places:
// only what the base game offers sets their size. Seasons and DLC are at the bottom, so new ones never move what's above them.
const PLACES = [["Matrix Cores", "Found in missions", "Performance passes"], ["Shops", "Upgrades and maintenance", "Cosmetic trees"], ["Events", "Assignments"]], LEVEL = ["Performance passes", "Cosmetic trees"];
async function drawShare(d, S) {
  const HEAD = 50, ROW = 33, GAP = 16, top = d.types ? 872 : 316, cols = [[], [], []], y = [top, top, top]; let band = top, end = 0, dlc = 0;
  if (d.ways) {
    for (const w of d.ways) { const k = PLACES.findIndex(p => p.includes(w.key)); cols[k < 0 ? 2 : k].push(w); }   // a kind the game adds later joins the third column
    cols.forEach((c, k) => c.sort((a, b) => (PLACES[k].indexOf(a.key) + 99) % 99 - (PLACES[k].indexOf(b.key) + 99) % 99));
    const size = w => HEAD + w.subs.length * ROW + GAP, tall = c => c.reduce((s, w) => s + size(w), 0);
    band = top + Math.max(...cols.slice(0, 2).map(c => tall(c.filter(w => !LEVEL.includes(w.key)))));   // the two season lists start level
    dlc = Math.ceil(d.packs.subs.length / 2);
    end = Math.max(...cols.map(c => band + tall(c.filter(w => LEVEL.includes(w.key)))), top + tall(cols[2]) + HEAD + dlc * 21 + 14 + ROW + GAP);
  }
  const {W, g, O, soft, fmt, pct, T, icon, text, fit, bar, hex, total, done} = await sharePen(d.ways ? end + 66 : 900, d, S);
  const plus = T("+ is DLC and unavailable items"), note = d.total[3] > 0;
  if (d.types) {
    const L = 80, LW = 690, X = 830, step = Math.min(38, 690 / d.types.length);
    total(L, 246, L + LW); bar(d.total, L, 272, LW, 22); if (note) fit(plus, L + LW, 321, 19, "Text", 560, soft, "right");
    d.lanes.forEach((l, i) => {
      const y = 382 + i * 100, r = 46;
      bar(l.v, L + 40, y - 29, LW - 40, 58, l.c);
      hex(L + 40, y, r + 4); g.fillStyle = l.c; g.fill(); hex(L + 40, y, r); g.save(); g.clip(); g.fillStyle = "#0d0b07"; g.fillRect(L - 10, y - 50, 100, 100);
      if (S.mono.has(l.i)) icon(l.i, L + 12, y - 28, 56, true); else icon(l.i, L + 40 - r, y - r, r * 2); g.restore();
      text(l.n.toLocaleUpperCase(d.loc), L + 104, y - 1, "28px Head", "#fff", "left", 6); const w = text(T("{a} of {b}", {a:fmt(l.v[0]), b:fmt(l.v[1])}), L + 104, y + 22, "19px Num", "#fff", "left", 5); if (l.v[3]) text(`+${fmt(l.v[3])}`, L + 112 + w, y + 22, "19px Num", "#fff", "left", 5);
      text(`${pct(l.v)}%`, L + LW - 14, y + 13, "36px Head", "#fff", "right", 7);
    });
    d.types.forEach((t, i) => {
      const y = 144 + i * step, m = y + step / 2;
      g.fillStyle = "#000000a0"; g.fillRect(X, y, W - 80 - X, step - 4);
      icon(t.i, X + 8, m - 15, 26, S.mono.has(t.i)); const n = text(`${fmt(t.v[0])} / ${fmt(t.v[1])}`, X + 396, m + 4, "17px Num", soft, "right"); fit(t.n, X + 46, m + 5, 23, "Text", 338 - n);
      if (t.v[3]) text(`+${fmt(t.v[3])}`, X + 406, m + 4, "17px Num", O);
      bar(t.v, X + 464, m - 8, 138, 12); text(`${pct(t.v)}%`, W - 90, m + 5, "21px Head", "#fff", "right");
    });
  } else { total(80, 246, 1040); bar(d.total, 80, 268, 1440, 22); if (note) fit(plus, W - 80, 246, 22, "Text", 460, soft, "right"); }
  if (!d.ways) return done();
  const CW = 466, at = k => 80 + k * (CW + 21);
  const line = (k, t, h, big, extra) => {
    const x = at(k), R = x + CW, m = y[k] + h / 2, z = big ? 34 : 25; g.fillStyle = big ? "#000" : "#000000a0"; g.fillRect(x, y[k], CW, h - 4); if (big) { g.fillStyle = O; g.fillRect(x, y[k] + h - 6, CW, 2); }
    icon(t.i, x + 26 - z / 2, m - 3 - z / 2, z, S.mono.has(t.i)); fit(t.n, x + 52, m + (big ? 7 : 5), big ? 27 : 21, big ? "Head" : "Text", extra ? 330 : 212);
    if (extra) text(t.v[3] ? `+${fmt(t.v[3])}` : "0", R - 10, m + (big ? 6 : 5), big ? "21px Num" : "17px Num", t.v[3] ? O : soft, "right");
    else { text(`${fmt(t.v[0])} / ${fmt(t.v[1])}`, x + 350, m + (big ? 5 : 4), big ? "17px Num" : "15px Num", soft, "right"); bar(t.v, x + 358, m - 7, 46, 10); text(`${pct(t.v)}%`, R - 8, m + 5, big ? "23px Head" : "19px Head", "#fff", "right"); }
    y[k] += h;
  };
  cols.forEach((c, k) => { for (const w of c) { if (LEVEL.includes(w.key)) y[k] = band; line(k, w, HEAD, true); for (const s of w.subs) line(k, s, ROW); y[k] += GAP; } });
  // DLC is a checklist, not a score. It fills the third column down to where the season lists end.
  line(2, d.packs, HEAD, true, true);
  const foot = end - GAP - ROW, from = y[2] + 3, h = Math.min(30, (foot - 8 - from) / dlc), x = at(2), edge = from + (foot - 5 - from - h * dlc) / 2;
  d.packs.subs.forEach((p, i) => {
    const on = p.v[3] > 0, X = x + 12 + Math.floor(i / dlc) * CW / 2, m = edge + (i % dlc + .5) * h;
    g.fillStyle = O; g.strokeStyle = "#6b6353"; g.lineWidth = 2; if (on) g.fillRect(X, m - 6, 12, 12); else g.strokeRect(X + 1, m - 5, 10, 10);
    fit(p.n, X + 22, m + 6, Math.min(21, Math.round(h - 3)), "Text", CW / 2 - 44, on ? "#fff" : "#8b8271");
  });
  y[2] = foot; line(2, d.gone, ROW, false, true);
  return done();
}
