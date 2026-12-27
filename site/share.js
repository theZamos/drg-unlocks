// Draws the overview as a picture to share. d.once is [have, all], counting what comes together as one. d.total and every v are [have, all, unforged]; i is a cell in an icon sheet.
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
  text(d.title, 56, 92, "62px Head", O); text(d.when, W - 56, 88, "22px Num", soft, "right");
  g.beginPath(); g.moveTo(40, 122); g.lineTo(W - 40, 122); g.lineTo(W - 40, H - 90); g.lineTo(W - 74, H - 56); g.lineTo(40, H - 56); g.closePath(); g.fillStyle = "#0a0805c4"; g.fill(); g.fillStyle = O; g.fillRect(40, 118, W - 80, 6);
  text("drg-unlocks.com", 56, H - 18, "30px Head", O); text(T("A fan-made tracker. Not made or endorsed by Ghost Ship Games."), W - 56, H - 20, "20px Text", soft, "right");
  const total = (x, y) => {
    const w = x + text(`${pct(d.total)}%`, x, y, "132px Head", "#fff") + 26, k = d.total[2] ? 0 : 8;
    text(T("{a} of {b} items", {a:fmt(d.total[0]), b:fmt(d.total[1])}), w, y - 68 + k, "32px Num", "#fff"); text(`${T("{a} of {b} unlocks", {a:fmt(d.once[0]), b:fmt(d.once[1])})}, ${pct(d.once)}%`, w, y - 32 + k, "25px Num", soft);
    if (d.total[2]) text(T("{n} unforged", {n:fmt(d.total[2])}), w, y - 1, "25px Text", U);
  };
  return {W, g, O, soft, fmt, pct, T, BACK, icon, text, bar, hex, total, done:() => new Promise(r => c.toBlob(r, "image/png"))};
}

// d.lanes and d.types: a lane for each dwarf and a line for each type.  d.ways: every unlock method, in three columns.  Either or both.
async function drawShare(d, S) {
  const HEAD = 50, ROW = 33, GAP = 16, size = w => HEAD + w.subs.length * ROW + GAP, tall = c => c.reduce((s, w) => s + size(w), 0), cols = [[], [], []], top = d.types ? 872 : 316;
  if (d.ways) { // the longest groups are placed first, each in the shortest column; within a column they keep their usual order
    const order = w => w ? d.ways.indexOf(w) : 99;
    for (const w of [...d.ways].sort((a, b) => size(b) - size(a))) cols.reduce((a, b) => tall(b) < tall(a) ? b : a).push(w);
    for (const c of cols) c.sort((a, b) => order(a) - order(b)); cols.sort((a, b) => order(a[0]) - order(b[0]));
  }
  const {W, g, O, soft, fmt, pct, T, BACK, icon, text, bar, hex, total, done} = await sharePen(d.ways ? Math.max(900, top + Math.max(...cols.map(tall)) + 70) : 900, d, S);
  if (d.types) {
    const L = 80, LW = 690, X = 830, step = Math.min(38, 690 / d.types.length);
    total(L, 246); bar(d.total, L, 272, LW, 22);
    d.lanes.forEach((l, i) => {
      const y = 376 + i * 100, r = 46;
      bar(l.v, L + 40, y - 29, LW - 40, 58, l.c);
      hex(L + 40, y, r + 4); g.fillStyle = l.c; g.fill(); hex(L + 40, y, r); g.save(); g.clip(); g.fillStyle = "#0d0b07"; g.fillRect(L - 10, y - 50, 100, 100);
      if (S.mono.has(l.i)) icon(l.i, L + 12, y - 28, 56, true); else icon(l.i, L + 40 - r, y - r, r * 2); g.restore();
      text(l.n.toLocaleUpperCase(d.loc), L + 104, y - 1, "28px Head", "#fff", "left", 6); text(T("{a} of {b}", {a:fmt(l.v[0]), b:fmt(l.v[1])}), L + 104, y + 22, "19px Num", "#fff", "left", 5);
      text(`${pct(l.v)}%`, L + LW - 14, y + 13, "36px Head", "#fff", "right", 7);
    });
    d.types.forEach((t, i) => {
      const y = 144 + i * step, m = y + step / 2;
      g.fillStyle = "#000000a0"; g.fillRect(X, y, W - 80 - X, step - 4);
      icon(t.i, X + 8, m - 15, 26, S.mono.has(t.i)); { let z = 23; do g.font = `${z}px Text${BACK}`; while (g.measureText(t.n).width > 285 && --z > 12); text(t.n, X + 46, m + 5, `${z}px Text`, "#fff"); } text(`${fmt(t.v[0])} / ${fmt(t.v[1])}`, X + 420, m + 4, "17px Num", soft, "right");
      bar(t.v, X + 440, m - 8, 162, 12); text(`${pct(t.v)}%`, W - 90, m + 5, "21px Head", "#fff", "right");
    });
  } else { total(80, 246); bar(d.total, 80, 268, 1440, 22); }
  cols.forEach((c, k) => {
    const CW = 466, x = 80 + k * (CW + 21), R = x + CW; let y = top;
    const line = (t, h, big) => {
      const m = y + h / 2, z = big ? 34 : 25; g.fillStyle = big ? "#000" : "#000000a0"; g.fillRect(x, y, CW, h - 4); if (big) { g.fillStyle = O; g.fillRect(x, y + h - 6, CW, 2); }
      icon(t.i, x + 26 - z / 2, m - 3 - z / 2, z, S.mono.has(t.i)); let z2 = big ? 27 : 21; const F = big ? "Head" : "Text"; do g.font = `${z2}px ${F}${BACK}`; while (g.measureText(t.n).width > 212 && --z2 > 11);
      text(t.n, x + 52, m + (big ? 7 : 5), `${z2}px ${F}`, "#fff"); text(`${fmt(t.v[0])} / ${fmt(t.v[1])}`, x + 350, m + (big ? 5 : 4), big ? "17px Num" : "15px Num", soft, "right");
      bar(t.v, x + 358, m - 7, 46, 10); text(`${pct(t.v)}%`, R - 8, m + 5, big ? "23px Head" : "19px Head", "#fff", "right"); y += h;
    };
    for (const w of c) { line(w, HEAD, true); for (const s of w.subs) line(s, ROW); y += GAP; }
  });
  return done();
}
