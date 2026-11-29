/*
 * 🤸 Handstand Hero: a tiny YvyGrounds arcade game for the new year.
 * Yvy's resolution: hold a handstand for longer than one hiccup. Lean left and
 * right to stay up, and squeeze your core right before a hiccup hits. The
 * critters are all very helpful about it. Three kick-ups, then it's over.
 *
 * Plain canvas, no libraries. Everything is drawn on a 320x240 "pixel" grid
 * and scaled up K times so it stays crisp.
 */
(function () {
  "use strict";

  const W = 320, H = 240, K = 3;
  const TRIES = 3;
  const BEST_KEY = "yvy-handstand-best";
  const MUTE_KEY = "yvy-arcade-muted";

  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");
  const muteBtn = document.getElementById("mute");
  const pauseBtn = document.getElementById("pause");
  const menu = document.getElementById("menu");
  const overMenu = document.getElementById("overMenu");
  const pad = document.getElementById("pad");
  const padMove = document.getElementById("padMove");
  const padSqueeze = document.getElementById("padSqueeze");
  const embedded = window.self !== window.top;
  if (embedded) document.body.classList.add("embedded");
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let touch = window.matchMedia("(pointer: coarse)").matches;   // show the on-screen buttons

  const store = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* storage blocked */ } },
  };
  const lerp = (a, b, t) => a + (b - a) * Math.min(1, Math.max(0, t));
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = (list) => list[Math.floor(Math.random() * list.length)];
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const secs = (ms) => (ms / 1000).toFixed(1);

  if (document.fonts) {
    document.fonts.load('8px "Press Start 2P"');
    document.fonts.load('40px "Chewy"');
  }

  /* ---------- Pixel painter: crisp little sprites built from pixel ovals and lines ---------- */
  // A tapered, round-ended limb drawn row by row, so it's crisp at any angle
  function limbOn(g, x0, y0, r0, x1, y1, r1, color) {
    const top = Math.floor(Math.min(y0 - r0, y1 - r1)), bottom = Math.ceil(Math.max(y0 + r0, y1 + r1));
    const left = Math.floor(Math.min(x0 - r0, x1 - r1)), right = Math.ceil(Math.max(x0 + r0, x1 + r1));
    const dx = x1 - x0, dy = y1 - y0, len = dx * dx + dy * dy || 1;
    g.fillStyle = color;
    for (let y = top; y <= bottom; y++) {
      let a = null, b = 0;
      for (let x = left; x <= right; x++) {
        const px = x + 0.5 - x0, py = y + 0.5 - y0;
        const t = Math.min(1, Math.max(0, (px * dx + py * dy) / len));
        const ex = px - dx * t, ey = py - dy * t, r = r0 + (r1 - r0) * t;
        if (ex * ex + ey * ey <= r * r) { if (a === null) a = x; b = x; }
      }
      if (a !== null) g.fillRect(a, y, b - a + 1, 1);
    }
  }
  function pix(w, h, paint) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const g = c.getContext("2d");
    const r = (x, y, rw, rh, color) => { g.fillStyle = color; g.fillRect(x, y, rw, rh); };
    const oval = (cx, cy, rx, ry, color) => {
      g.fillStyle = color;
      for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
        const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry;
        if (dx * dx + dy * dy <= 1) g.fillRect(x, y, 1, 1);
      }
    };
    const line = (x0, y0, x1, y1, size, color) => {
      const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0)));
      g.fillStyle = color;
      for (let i = 0; i <= n; i++) g.fillRect(Math.round(x0 + ((x1 - x0) * i) / n - size / 2), Math.round(y0 + ((y1 - y0) * i) / n - size / 2), size, size);
    };
    const tri = (pts, color) => {
      const [[ax, ay], [bx, by], [cx, cy]] = pts;
      const side = (px, py, qx, qy, x, y) => (x - qx) * (py - qy) - (px - qx) * (y - qy);
      g.fillStyle = color;
      for (let y = Math.floor(Math.min(ay, by, cy)); y <= Math.max(ay, by, cy); y++) for (let x = Math.floor(Math.min(ax, bx, cx)); x <= Math.max(ax, bx, cx); x++) {
        const s1 = side(ax, ay, bx, by, x + 0.5, y + 0.5), s2 = side(bx, by, cx, cy, x + 0.5, y + 0.5), s3 = side(cx, cy, ax, ay, x + 0.5, y + 0.5);
        if ((s1 >= 0 && s2 >= 0 && s3 >= 0) || (s1 <= 0 && s2 <= 0 && s3 <= 0)) g.fillRect(x, y, 1, 1);
      }
    };
    paint({ g, r, oval, line, tri });
    return c;
  }
  // Turn a sprite without blurring it
  function turned(img, angle) {
    const size = Math.ceil(Math.hypot(img.width, img.height)) | 1;
    const c = document.createElement("canvas");
    c.width = c.height = size;
    const g = c.getContext("2d");
    const src = img.getContext("2d").getImageData(0, 0, img.width, img.height).data;
    const cos = Math.cos(angle), sin = Math.sin(angle), m = size / 2;
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const dx = x + 0.5 - m, dy = y + 0.5 - m;
      const sx = Math.floor(dx * cos + dy * sin + img.width / 2), sy = Math.floor(-dx * sin + dy * cos + img.height / 2);
      if (sx < 0 || sy < 0 || sx >= img.width || sy >= img.height) continue;
      const i = (sy * img.width + sx) * 4;
      if (src[i + 3] < 128) continue;
      g.fillStyle = `rgb(${src[i]},${src[i + 1]},${src[i + 2]})`;
      g.fillRect(x, y, 1, 1);
    }
    return c;
  }

  const INK = "#2b1a52";
  const SKIN = "#f2c09c", SKIN_D = "#dc9c78", SKIN_L = "#fbd6b8", HAIR = "#3a2319", HAIR_L = "#6b4330", HAIR_D = "#26150f";
  const TOP = "#ff6fae", TOP_D = "#d94a8c", TOP_L = "#ff9cc8", LEG = "#7c62d8", LEG_D = "#5c44b2", LEG_L = "#a592f2";

  /* ---------- Yvy's face (drawn right way up, then flipped over) ---------- */
  function face(o) {
    const up = pix(37, 37, ({ r, oval, line }) => {
      // Hair behind, and the crown (the long ends are drawn live so they can swish)
      oval(18.5, 14, 12.5, 12, HAIR_D);
      oval(18.5, 14, 11.8, 11.3, HAIR);
      // Ears with little silver hoops
      oval(7.5, 19, 2, 2.8, SKIN_D); oval(29.5, 19, 2, 2.8, SKIN_D);
      r(6, 21, 2, 2, "#dfe6f2"); r(29, 21, 2, 2, "#dfe6f2");
      // Face
      oval(18.5, 19, 10, 9.6, SKIN);
      oval(18.5, 24, 7.4, 5.8, SKIN);
      oval(18.5, 28, 4, 1.8, SKIN_D);
      oval(18.5, 26.4, 4.6, 2.6, SKIN);
      // Hairline: centre part, bangs swept off to both sides
      for (let x = 8; x <= 28; x++) {
        const d = Math.abs(x - 18);
        const drop = 8 + Math.round(d * d * 0.085);
        r(x, 5, 1, Math.max(1, drop - 2), HAIR);
      }
      line(8, 13, 8, 20, 2, HAIR); line(29, 13, 29, 20, 2, HAIR);
      r(8, 20, 1, 3, HAIR); r(28, 20, 1, 3, HAIR);
      [[12, 7, 10, 11], [15, 6, 14, 10], [25, 7, 27, 11], [22, 6, 23, 10]].forEach(([a, b, c, d]) => line(a, b, c, d, 1, HAIR_L));
      // Brows
      const worry = o.eyes === "worried" ? 1 : 0, mad = o.eyes === "shut" ? 1 : 0;
      r(11, 14 + worry - 0, 2, 1, HAIR_D); r(13, 14 - worry + mad, 3, 1, HAIR_D);
      r(24, 14 + worry, 2, 1, HAIR_D); r(21, 14 - worry + mad, 3, 1, HAIR_D);
      // Eyes: blue-gray, with winged liner
      [[12, -1], [21, 1]].forEach(([x, d]) => {
        const wing = d < 0 ? x - 1 : x + 4;
        if (o.eyes === "shut") { r(x, 18, 4, 1, HAIR_D); r(d < 0 ? x + 2 : x, 17, 2, 1, HAIR_D); r(d < 0 ? x + 2 : x, 19, 2, 1, HAIR_D); return; }
        if (o.eyes === "happy") { r(x, 18, 1, 1, HAIR_D); r(x + 1, 17, 2, 1, HAIR_D); r(x + 3, 18, 1, 1, HAIR_D); r(wing, 18, 1, 1, HAIR_D); return; }
        if (o.eyes === "dizzy") { r(x, 16, 1, 1, HAIR_D); r(x + 3, 16, 1, 1, HAIR_D); r(x + 1, 17, 2, 2, HAIR_D); r(x, 19, 1, 1, HAIR_D); r(x + 3, 19, 1, 1, HAIR_D); return; }
        if (o.eyes === "blink") { r(x, 19, 4, 1, HAIR_D); r(wing, 18, 1, 1, HAIR_D); return; }
        r(x, 16, 4, 5, "#ffffff");
        r(x + (d < 0 ? 1 : 0), 16, 3, 5, "#6f9bc4");
        r(x + (d < 0 ? 1 : 0), 17, 3, 3, "#4a6f9c");
        r(x + (d < 0 ? 2 : 1), 17, 1, 3, "#1e2a48");
        r(x + (d < 0 ? 1 : 2), 16, 1, 2, "#ffffff"); r(x + (d < 0 ? 3 : 0), 20, 1, 1, "#b6d4ee");
        r(x, 15, 4, 1, HAIR_D); r(wing, 15, 1, 1, HAIR_D); r(wing, 16, 1, 1, HAIR_D); r(wing + d, 14, 1, 1, HAIR_D);
      });
      // Blush, nose, beauty mark
      r(10, 22, 3, 1, "#f59aa0"); r(9, 23, 3, 1, "#f59aa0"); r(24, 22, 3, 1, "#f59aa0"); r(25, 23, 3, 1, "#f59aa0");
      r(19, 20, 1, 2, "#e8ad88"); r(17, 22, 3, 1, SKIN_D); r(18, 21, 1, 1, SKIN_L);
      r(23, 24, 1, 1, "#7a4632");
      // Mouth
      if (o.mouth === "hic") { oval(18.5, 25.5, 2.4, 2.2, "#7a2238"); r(18, 26, 1, 1, "#ff8aa4"); }
      else if (o.mouth === "laugh") { r(15, 24, 7, 1, "#b03a56"); r(16, 25, 5, 2, "#7a2238"); r(17, 24, 3, 1, "#ffffff"); r(17, 26, 3, 1, "#ff8aa4"); }
      else if (o.mouth === "grit") { r(15, 24, 7, 3, "#b03a56"); r(16, 25, 5, 1, "#ffffff"); r(18, 25, 1, 1, "#e0c8d0"); }
      else if (o.mouth === "wobble") { r(15, 25, 2, 1, "#b03a56"); r(17, 24, 2, 1, "#b03a56"); r(19, 25, 2, 1, "#b03a56"); r(21, 24, 1, 1, "#b03a56"); }
      else { r(15, 24, 1, 1, "#c4506a"); r(16, 24, 5, 1, "#b03a56"); r(21, 24, 1, 1, "#c4506a"); r(16, 25, 5, 1, "#d96a82"); r(17, 25, 2, 1, "#eb92a4"); }
      if (o.puff) { oval(10.5, 24, 2.6, 2.2, "#f7a9a4"); oval(26.5, 24, 2.6, 2.2, "#f7a9a4"); }
    });
    return pix(37, 37, ({ g }) => { g.translate(37, 37); g.rotate(Math.PI); g.drawImage(up, 0, 0); });
  }
  const FACE = {};
  {
    const looks = {
      calm: {}, blink: { eyes: "blink" }, worried: { eyes: "worried", mouth: "wobble" }, squeeze: { eyes: "shut", mouth: "grit", puff: true },
      hic: { eyes: "worried", mouth: "hic" }, laugh: { eyes: "happy", mouth: "laugh" }, dizzy: { eyes: "dizzy", mouth: "wobble" },
    };
    Object.keys(looks).forEach((k) => {
      const base = face(looks[k]);
      FACE[k] = {};
      // Only the tumbling faces need every angle
      for (let a = -90; a <= 90; a += 15) if (a === 0 || k === "dizzy" || k === "worried" || k === "calm") FACE[k][a] = a === 0 ? base : turned(base, (a * Math.PI) / 180);
    });
  }

  /* ---------- The unimpressed judges: Riot and Beyonce ---------- */
  function hen(c, o) {
    return pix(36, 36, ({ r, oval, line, tri }) => {
      // Facing left. Tail, body, wing
      [[27, 14, 30, 7], [28, 15, 33, 10], [28, 17, 34, 14]].forEach(([a, b, x, y]) => line(a, b, x, y, 3, c.dark));
      line(27, 15, 31, 9, 2, c.mid);
      const legY = o.fly ? 29 : 28;
      [[16], [21]].forEach(([x]) => { line(x, legY, o.fly ? x + 3 : x, o.fly ? 32 : 33, 2, "#f0a63a"); if (!o.fly) { r(x - 3, 33, 5, 1, "#f0a63a"); } });
      oval(19, 21, 11, 8.5, c.base);
      oval(14, 23, 6.5, 6.5, c.light);
      // Laced feathers
      [[12, 22], [16, 25], [20, 27], [13, 27], [24, 25], [17, 21]].forEach(([x, y]) => { r(x, y, 2, 1, c.lace); r(x + 2, y - 1, 1, 1, c.lace); });
      if (o.fly) { tri([[16, 21], [29, 21], [24, o.up ? 4 : 33]], c.mid); tri([[18, 21], [26, 21], [23, o.up ? 9 : 29]], c.light); }
      else { oval(22, 20, 6.5, 5, c.mid); [[18, 20], [21, 22], [24, 20], [21, 18]].forEach(([x, y]) => r(x, y, 2, 1, c.lace)); }
      // Neck, head, big fancy hairdo
      line(13, 19, 10, 13, 6, c.light);
      oval(9.5, 12, 4.6, 4.4, c.light);
      tri([[6, 12], [1, 14], [6, 15]], "#ffb62e");
      r(6, 16, 2, 3, "#e8423f");
      oval(11, 7.5, 7.2, 6, c.pom);
      [[5, 8], [7, 3], [12, 2], [16, 5], [17, 9], [6, 11]].forEach(([x, y]) => oval(x, y, 2.2, 2.2, c.pom));
      [[7, 5], [11, 4], [14, 7], [9, 8], [12, 9]].forEach(([x, y]) => r(x, y, 2, 1, c.pomL));
      if (c.eye) {
        r(7, 11, 3, 3, "#fff6dc"); r(7, 12, 2, 2, "#1d1018"); r(6, 10, 4, 1, c.dark);   // the Signature Glare
        if (o.wow) { r(6, 10, 4, 4, "#fff6dc"); r(7, 11, 2, 2, "#1d1018"); }
      } else if (o.wow) { r(7, 12, 3, 3, "#fff6dc"); r(7, 13, 2, 2, "#1d1018"); }        // ...so THAT'S where Riot's eyes are
    });
  }
  const RIOT = { base: "#f2dcb8", light: "#f9ead0", mid: "#e6c99c", dark: "#c99a62", lace: "#cda16a", pom: "#fbeed6", pomL: "#e8c998" };
  const BEYONCE = { base: "#7a4a1c", light: "#b97a2a", mid: "#8c5520", dark: "#33201a", lace: "#33201a", pom: "#33201a", pomL: "#c9862e", eye: true };
  const HEN = {};
  [["riot", RIOT], ["beyonce", BEYONCE]].forEach(([n, c]) => {
    HEN[n] = { sit: hen(c, {}), wow: hen(c, { wow: true }), up: hen(c, { fly: true, up: true }), down: hen(c, { fly: true }) };
  });

  /* ---------- Peaches: a little apricot Pomeranian with a star bow ---------- */
  const PEA = [0, 1].map((step) => pix(36, 34, ({ r, oval, line, tri }) => {
    const O = "#f2a95e", L = "#ffd9a8", D = "#d8873c", C = "#fff0dc";
    oval(8, 14, 6, 6.5, L); oval(7, 12, 4, 4, C); oval(10, 18, 4, 4, O);
    const l = step ? [[9, -3], [15, 3], [20, -3], [25, 3]] : [[11, 2], [14, -2], [21, 2], [24, -2]];
    l.forEach(([x, d], i) => { line(x, 26, x + d, 31, 3, i % 2 ? D : O); r(x + d - 1, 31, 4, 2, C); });
    oval(16, 22, 10.5, 7, O); oval(14, 18, 7, 2, L); oval(22, 23, 5.5, 6.5, C);
    [[8, 25], [13, 27], [18, 27]].forEach(([x, y]) => r(x, y, 2, 2, D));
    tri([[17, 10], [17, 2], [23, 7]], O); tri([[25, 7], [31, 2], [31, 10]], O);
    r(18, 5, 1, 3, "#ffb0a0"); r(29, 5, 1, 3, "#ffb0a0");
    oval(24, 13, 9, 8, O); oval(17, 16, 3, 4, L); oval(31, 16, 3, 4, L); oval(24, 17, 5, 4, C); oval(24, 8, 5, 2, L);
    [[19], [26]].forEach(([x]) => { r(x, 11, 3, 4, "#2b1418"); r(x + 1, 11, 1, 1, "#fff"); r(x + 2, 13, 1, 1, "#8a5a48"); });
    r(17, 15, 2, 1, "#ff9a8a"); r(29, 15, 2, 1, "#ff9a8a"); r(23, 15, 3, 2, "#1d1418");
    r(22, 18, 5, 3, "#3a1a22"); r(23, 19, 3, 2, "#ff8aa4");
    tri([[24, 5], [18, 2], [19, 8]], "#7cc6ff"); tri([[24, 5], [30, 2], [29, 8]], "#7cc6ff"); r(23, 4, 3, 3, "#ffd23f");
  }));

  /* ---------- Bojjii: golden-ginger, dark ear tips and muzzle, cream chest (facing right) ---------- */
  const BOJ = [0, 1, 2].map((n) => pix(50, 48, ({ r, oval, line, tri }) => {
    const F = "#d9934a", D = "#b8763a", L = "#ecb873", K2 = "#5a3a26", C = "#f6e6cc";
    const wag = n === 1 ? -3 : 0;
    [[8, 30, 3.6], [5, 26 + wag / 2, 4], [4, 22 + wag, 3.6], [6, 18 + wag, 2.4]].forEach(([x, y, s], i) => oval(x, y, s, s, i < 3 ? "#9a6234" : "#c98a52"));
    const legs = n === 1 ? [[14, 18, 1], [26, 22, 1], [11, 6, 0], [30, 35, 0]] : [[15, 15, 1], [26, 26, 1], [11, 11, 0], [30, 30, 0]];
    legs.forEach(([a, b, far]) => { line(a, 36, b, 44, 4, far ? D : F); r(b - 2, 44, 5, 3, far ? "#e2cda8" : C); });
    oval(20, 31, 13, 7.5, F); oval(17, 27, 8, 2, L); oval(20, 36, 9, 2.5, D); oval(31, 32, 5.5, 7, C);
    r(29, 34, 1, 3, "#dcc6a2"); r(33, 33, 1, 3, "#dcc6a2");
    tri([[21, 17], [18, 2], [31, 10]], K2); tri([[22, 18], [21, 9], [31, 12]], F);
    tri([[45, 17], [48, 2], [35, 10]], K2); tri([[44, 18], [45, 9], [35, 12]], F);
    oval(22.5, 21, 3.4, 5, L); oval(43.5, 21, 3.4, 5, L);
    oval(33, 17.5, 11.5, 9.4, F); oval(33, 11.5, 7, 2.6, L); r(32, 9, 2, 4, D);
    r(25, 28, 16, 2, "#2c2430"); r(32, 30, 3, 3, "#ffd23f");
    oval(34, 22, 7, 5, "#7a5038"); oval(34, 20, 4.6, 3.4, "#69432f");
    if (n === 2) [[26], [38]].forEach(([x]) => { r(x, 16, 1, 1, INK); r(x + 1, 15, 2, 1, INK); r(x + 3, 16, 1, 1, INK); });
    else [[26], [38]].forEach(([x]) => { r(x, 14, 4, 4, "#3a2016"); r(x, 14, 4, 1, "#1d1018"); r(x + 2, 14, 1, 2, "#ffffff"); r(x + 1, 17, 2, 1, "#7a4a2a"); });
    r(27, 11, 2, 1, K2); r(39, 11, 2, 1, K2);
    oval(34, 19, 3.2, 2.2, "#1d1418"); r(32, 18, 2, 1, "#6a5a66");
    r(30, 25, 1, 1, "#2b1418"); r(31, 26, 3, 1, "#2b1418"); r(35, 26, 3, 1, "#2b1418"); r(38, 25, 1, 1, "#2b1418");
    if (n === 2) { r(37, 24, 8, 3, "#ff8aa4"); r(43, 23, 3, 3, "#ff8aa4"); r(38, 25, 6, 1, "#e0607e"); }
    else { r(32, 27, 4, 3, "#ff8aa4"); r(34, 27, 1, 2, "#e0607e"); }
  }));

  /* ---------- Lychee: a gray tabby with a fluffy striped tail (facing right) ---------- */
  const LYC = [0, 1, 2].map((n) => pix(44, 40, ({ r, oval, line, tri }) => {
    const G = "#8a8078", S = "#4c4540", L = "#c9beb2", E = "#b9cf6a";
    // Tail straight up, like a flag
    const t = n === 1 ? 2 : 0;
    line(8, 26, 6 + t, 6, 5, G); oval(6 + t, 5, 3, 3, G);
    [10, 15, 20].forEach((y) => r(4 + Math.round(t * (26 - y) / 20), y, 6, 2, S));
    oval(6 + t, 4, 2.4, 2, S);
    const legs = n === 1 ? [[12, 15], [16, 12], [25, 28], [29, 25]] : [[12, 12], [16, 16], [25, 25], [29, 29]];
    legs.forEach(([a, b], i) => { line(a, 29, b, 36, 3, i % 2 ? G : "#776e66"); r(b - 2, 36, 4, 2, L); r(b - 1, 33, 3, 1, S); });
    oval(19, 26, 12, 6.5, G); oval(19, 30, 9, 2.4, L);
    [[12, 21], [17, 20], [22, 20]].forEach(([x, y]) => line(x, y, x - 1, y + 6, 2, S));
    // Head, ears, stripes
    tri([[24, 12], [23, 2], [30, 8]], G); tri([[34, 8], [41, 2], [40, 12]], G);
    tri([[25, 10], [25, 5], [28, 8]], "#e8a9a4"); tri([[36, 8], [39, 5], [39, 10]], "#e8a9a4");
    oval(32, 16, 9.6, 8.4, G);
    r(28, 8, 1, 4, S); r(31, 8, 2, 5, S); r(35, 8, 1, 4, S);
    r(23, 16, 3, 1, S); r(23, 19, 3, 1, S); r(39, 16, 3, 1, S); r(39, 19, 3, 1, S);
    oval(32, 20, 5, 3.4, L);
    if (n === 2) [[26], [35]].forEach(([x]) => { r(x, 16, 1, 1, INK); r(x + 1, 17, 2, 1, INK); r(x + 3, 16, 1, 1, INK); });
    else [[26], [35]].forEach(([x]) => { r(x, 14, 4, 4, E); r(x, 13, 4, 1, S); r(x + 1, 14, 2, 4, "#1d1a22"); r(x + 1, 14, 1, 1, "#ffffff"); });
    r(31, 18, 3, 2, "#e58a9a"); r(30, 21, 2, 1, S); r(33, 21, 2, 1, S);
    r(27, 24, 10, 2, "#ff8a1e"); r(31, 26, 2, 2, "#ffd23f");
    line(38, 20, 43, 19, 1, "#f4eee6"); line(38, 21, 43, 23, 1, "#f4eee6");
  }));

  /* ---------- Bits and bobs ---------- */
  // A resolution star
  const STAR = [0, 1].map((n) => pix(20, 20, ({ g, r }) => {
    for (let y = 0; y < 20; y++) for (let x = 0; x < 20; x++) {
      const dx = x - 9.5, dy = y - 9.5, a = Math.atan2(dy, dx) + Math.PI / 2 + n * 0.25, d = Math.hypot(dx, dy);
      const k = Math.abs((((a / (Math.PI * 2)) * 5) % 1 + 1) % 1 - 0.5) * 2;
      const edge = 4 + 5 * k;
      if (d < edge) { g.fillStyle = d > edge - 1.4 ? "#e09a12" : "#ffd23f"; g.fillRect(x, y, 1, 1); }
    }
    r(7, 8, 1, 2, INK); r(11, 8, 1, 2, INK); r(8, 11, 3, 1, INK); r(7, 5, 2, 1, "#fff6c2");
  }));
  // One try left: a tiny pair of feet in the air
  const ICON = pix(9, 11, ({ r }) => { r(2, 0, 2, 2, SKIN); r(5, 0, 2, 2, SKIN); r(2, 2, 2, 4, LEG); r(5, 2, 2, 4, LEG); r(2, 5, 5, 2, TOP); r(1, 7, 1, 4, SKIN); r(7, 7, 1, 4, SKIN); r(3, 7, 3, 3, SKIN); r(3, 10, 3, 1, HAIR_L); });

  /* ---------- Yard layout and balance ---------- */
  const CX = 160, GROUND = 190;                       // the middle of her hands (the grass below is for the touch buttons)
  const SHOULDER = 40, HIP = 70, LEG_LEN = 54;        // distances up her body
  const FALL_AT = 0.62;                               // radians (about 35 degrees)
  const STEADY = 0.13;
  const PUSH = 4.5;                                   // how hard her fingertips can push
  const HEN_SPOT = { riot: { x: 30, y: 178 }, beyonce: { x: 66, y: 182 } };

  /* ---------- Sound (tiny WebAudio bleeps) ---------- */
  let actx = null;
  let noiseBuf = null;
  let muted = store.get(MUTE_KEY) === "1";
  function audio() {
    if (!actx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) actx = new AC({ latencyHint: "interactive" });
    }
    if (actx && actx.state === "suspended") actx.resume();
    return actx;
  }
  function tone(freq, freq2, dur, type, vol, delay) {
    if (muted) return;
    const a = audio();
    if (!a) return;
    const t = a.currentTime + (delay || 0);
    const o = a.createOscillator();
    const g = a.createGain();
    o.type = type || "square";
    o.frequency.setValueAtTime(freq, t);
    if (freq2) o.frequency.exponentialRampToValueAtTime(freq2, t + dur);
    g.gain.setValueAtTime(vol || 0.06, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(a.destination);
    o.start(t);
    o.stop(t + dur + 0.02);
  }
  function noise(dur, vol, cutoff) {
    if (muted) return;
    const a = audio();
    if (!a) return;
    if (!noiseBuf) {
      noiseBuf = a.createBuffer(1, a.sampleRate, a.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    const t = a.currentTime;
    const src = a.createBufferSource();
    const filter = a.createBiquadFilter();
    const g = a.createGain();
    src.buffer = noiseBuf;
    filter.type = "lowpass";
    filter.frequency.value = cutoff;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filter).connect(g).connect(a.destination);
    src.start(t, Math.random() * Math.max(0, 1 - dur), dur);
  }
  const SFX = {
    kick: () => { noise(0.12, 0.1, 900); tone(220, 560, 0.22, "triangle", 0.07); },
    uhoh: () => tone(520, 620, 0.08, "triangle", 0.05),
    hic: () => { tone(300, 900, 0.09, "square", 0.06); tone(900, 400, 0.06, "square", 0.04, 0.09); },
    braced: () => [784, 1047].forEach((f, i) => tone(f, 0, 0.09, "square", 0.045, i * 0.06)),
    record: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0, 0.11, "square", 0.05, i * 0.08)),
    star: () => [880, 1175, 1568].forEach((f, i) => tone(f, 0, 0.09, "square", 0.045, i * 0.05)),
    good: () => [660, 880].forEach((f, i) => tone(f, 0, 0.08, "triangle", 0.07, i * 0.07)),
    bawk: () => { tone(500, 700, 0.07, "sawtooth", 0.035); tone(620, 420, 0.13, "sawtooth", 0.035, 0.1); },
    yap: () => { tone(900, 1300, 0.06, "square", 0.04); tone(1000, 1400, 0.07, "square", 0.04, 0.1); },
    woof: () => { tone(260, 150, 0.12, "sawtooth", 0.06); },
    purr: () => { for (let i = 0; i < 6; i++) tone(70, 60, 0.07, "sawtooth", 0.06, i * 0.09); },
    wind: () => noise(0.9, 0.07, 700),
    tired: () => tone(260, 160, 0.2, "triangle", 0.05),
    thud: () => { noise(0.2, 0.2, 500); tone(150, 60, 0.25, "triangle", 0.1); },
    end: () => [392, 370, 349, 294].forEach((f, i) => tone(f, i === 3 ? 200 : 0, i === 3 ? 0.5 : 0.18, "triangle", 0.08, i * 0.2)),
  };
  function setMuted(on) {
    muted = on;
    store.set(MUTE_KEY, on ? "1" : "0");
    muteBtn.textContent = on ? "🔇" : "🔊";
    muteBtn.setAttribute("aria-pressed", String(on));
    muteBtn.setAttribute("aria-label", on ? "Turn sound on" : "Mute sound");
  }
  setMuted(muted);
  muteBtn.addEventListener("click", () => { setMuted(!muted); canvas.focus({ preventScroll: true }); });

  /* ---------- Game state ---------- */
  const RANKS = [
    [0, "One Hiccup"], [150, "Wobbly Noodle"], [400, "Wall Hugger"], [900, "Human Teapot"],
    [1600, "Upside-Down Expert"], [2700, "Gravity's Nemesis"], [4200, "Handstand Hero"],
  ];
  let state = "title";          // title, kick, play, fall, paused, over
  let pausedFrom = "play", pausedT = 0;
  let stateT = 0;               // ms spent in the current state
  let score = 0, tries = TRIES, elapsed = 0, hold = 0;
  let best = parseInt(store.get(BEST_KEY), 10) || 0, newBest = false, quip = "";
  let stats = { hold: 0, hiccups: 0, braced: 0, stars: 0, guests: 0 };
  let shakeT = 0, guestT = 0, starT = 0, recordSet = false;
  const you = { a: 0, v: 0, drift: 0, driftTo: 0, driftT: 0, core: 100, spent: false, squeezing: false, legs: 0, spread: 0, laugh: 0, hicFace: 0, from: 1 };
  const keys = { left: false, right: false, squeeze: false };
  const hic = { next: 4500, warn: 0, dir: 1, after: 0, braced: false, n: 0 };
  let guest = null, lastGuest = "", star = null;
  let remark = null;            // what a hen has to say about it
  const bits = [], popups = [];

  function setState(s) {
    state = s;
    stateT = 0;
    const playing = s === "play" || s === "kick" || s === "fall";
    pad.hidden = !(playing && touch);
    pauseBtn.hidden = !playing;
    if (!playing) releaseAll();
  }

  const progress = () => clamp(elapsed / 80000, 0, 1);
  const late = () => Math.max(0, (elapsed - 80000) / 60000);   // and after that it just keeps getting harder
  const rankFor = (s) => RANKS.filter((r) => s >= r[0]).pop()[1];

  function startGame() {
    audio();
    score = elapsed = 0;
    tries = TRIES; newBest = false; recordSet = false; lastGuest = "";
    stats = { hold: 0, hiccups: 0, braced: 0, stars: 0, guests: 0 };
    bits.length = popups.length = 0;
    remark = null;
    menu.hidden = true;
    overMenu.hidden = true;
    canvas.focus({ preventScroll: true });
    kickUp();
  }

  function kickUp() {
    Object.assign(you, { a: 0, v: 0, drift: 0, driftTo: 0, driftT: 0, core: 100, spent: false, squeezing: false, legs: 0, spread: 0.5, laugh: 0, hicFace: 0, from: -you.from });
    Object.assign(hic, { next: lerp(4600, 3400, progress()), warn: 0, after: 0, n: 0 });
    hold = 0;
    guest = null;
    star = null;
    guestT = lerp(7500, 4500, progress());
    starT = 3000;
    setState("kick");
    SFX.kick();
  }

  function fall() {
    stats.hold = Math.max(stats.hold, hold);
    tries--;
    if (!reduceMotion) shakeT = 260;
    const gone = guest && guest.kind === "hen" && guest.t > 1300;
    if (guest) guest.bye = true;
    star = null;
    hic.warn = 0;
    popup(hic.after > 0 ? "HIC... OOPS!" : gone ? "BAWK!!" : pick(["TIMBER!", "WHOOPS!", "OOF!", "SO CLOSE!"]), CX, 92, "#ff8cc6");
    hic.after = 0;
    say(pick(["riot", "beyonce"]), pick(["bawk.", "...bawk.", "hm.", "seen better."]));
    elapsed = Math.max(0, elapsed - 9000);             // a little easier after a tumble
    setState("fall");
  }

  function endGame() {
    if (score > best) { best = score; newBest = score > 0; store.set(BEST_KEY, String(best)); }
    if (stats.hiccups < 1 && stats.hold < 6000) quip = "Shorter than a hiccup. A new kind of record!";
    else if (stats.hold > 45000) quip = "The chickens are... impressed?!";
    else if (stats.guests >= 6) quip = "Basically a jungle gym with feelings.";
    else if (stats.braced >= 8) quip = "Abs of steel-cut oats!";
    else quip = pick(["Riot couldn't see it, but she's sure it was fine.", "Beyonce says do it again.", "There's always next hiccup."]);
    SFX.end();
    guest = null;
    remark = null;
    setState("over");
    if (score > 0 && window.YvyScores) {
      setTimeout(() => {
        if (state === "over") YvyScores.show({ game: "handstand-hero", score, onPlayAgain: startGame, onClose: () => canvas.focus({ preventScroll: true }) });
      }, 1600);
    }
  }

  function popup(text, x, y, color) { popups.push({ text, x, y, t: 0, color: color || "#fff" }); }
  function say(who, text) { remark = { who, text, t: 0 }; }
  function burst(x, y, n, colors, speed) {
    for (let i = 0; i < n; i++) {
      const a = rand(0, Math.PI * 2), v = rand(0.03, speed || 0.12);
      bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 0.06, life: 0, max: rand(350, 700), color: pick(colors), size: pick([1, 2, 2, 3]), g: 0.0005 });
    }
  }
  function earn(n, label, x, y, color) { score += n; popup(`${label} +${n}`, x, y, color); }

  /* ---------- Where everything on her body is ---------- */
  function body(a) {
    const at = (d, ang) => ({ x: CX + Math.sin(ang) * d, y: GROUND - Math.cos(ang) * d });
    const sh = at(SHOULDER, a), hip = at(HIP, a);
    const la = a + you.legs;                           // legs swing the other way to help
    const leg = (s) => {
      const ang = la + s * you.spread;
      const bend = s * (0.06 + you.spread * 0.35);
      const knee = { x: hip.x + Math.sin(ang + bend) * LEG_LEN * 0.5, y: hip.y - Math.cos(ang + bend) * LEG_LEN * 0.5 };
      const foot = { x: knee.x + Math.sin(ang - bend * 1.4) * LEG_LEN * 0.5, y: knee.y - Math.cos(ang - bend * 1.4) * LEG_LEN * 0.5 };
      return { knee, foot, ang: ang - bend * 1.4 };
    };
    const L = leg(-1), R = leg(1);
    return { a, sh, hip, head: at(19, a), L, R, feet: { x: (L.foot.x + R.foot.x) / 2, y: (L.foot.y + R.foot.y) / 2 } };
  }

  /* ---------- Hiccups ---------- */
  function updateHic(dt) {
    if (hic.warn > 0) {
      hic.warn -= dt;
      if (hic.warn > 0) return;
      // HIC!
      hic.n++;
      hic.braced = you.squeezing;
      you.hicFace = 420;
      SFX.hic();
      const kick = (lerp(0.6, 1.05, progress()) + late() * 0.25) * (hic.braced ? 0.12 : 1);
      you.v += hic.dir * kick;
      if (!reduceMotion && !hic.braced) shakeT = 120;
      const b = body(you.a);
      burst(b.head.x, b.head.y, 8, ["#ffffff", "#bfe6ff", "#ffd6ec"], 0.1);
      hic.after = 900;
      if (hic.braced) { stats.braced++; SFX.braced(); earn(25, "BRACED!", CX, 128, "#7dff9d"); }
    } else if (hic.after > 0) {
      hic.after -= dt;
      if (hic.after > 0) return;
      hic.after = 0;
      stats.hiccups++;
      if (!hic.braced) earn(10, "PHEW!", CX, 128, "#ffd23f");
      if (!recordSet) {
        recordSet = true;
        SFX.record();
        popup("LONGER THAN ONE HICCUP!", CX, 60, "#ffd23f");
        popup("OLD RECORD SMASHED!", CX, 74, "#ff8cc6");
        burst(CX, 70, 26, ["#ff8cc6", "#ffd23f", "#7cc6ff", "#7dff9d"], 0.18);
      }
      hic.next = lerp(5600, 3000, progress()) * rand(0.85, 1.15);
    } else if ((hic.next -= dt) <= 0) {
      hic.warn = lerp(950, 720, progress());
      hic.dir = Math.random() < 0.5 ? -1 : 1;
      SFX.uhoh();
    }
  }

  /* ---------- Guests (they're helping) ---------- */
  const SIGN = { hen: "INCOMING CHICKEN!", peaches: "PEACHES ZOOMIES!", bojjii: "BOJJII KISSES!", lychee: "LYCHEE HUGS!", wind: "A BREEZE!" };
  function inviteGuest() {
    const kinds = ["hen", "peaches", "bojjii", "lychee", "wind"].filter((k) => k !== lastGuest);
    const kind = lastGuest ? pick(kinds) : "hen";       // a chicken always goes first
    lastGuest = kind;
    const side = Math.random() < 0.5 ? -1 : 1;
    guest = { kind, side, t: 0, jit: 0, x: side < 0 ? -30 : W + 30, y: GROUND, sign: 1500, bye: false };
    if (kind === "hen") { guest.who = pick(["riot", "beyonce"]); guest.x = HEN_SPOT[guest.who].x; guest.y = HEN_SPOT[guest.who].y; SFX.bawk(); }
    if (kind === "peaches") SFX.yap();
    if (kind === "bojjii") SFX.woof();
    if (kind === "lychee") SFX.purr();
    if (kind === "wind") SFX.wind();
  }
  function guestDone(n, label) {
    const g = guest;
    guest = null;
    guestT = lerp(6200, 3200, progress()) * rand(0.85, 1.15);
    if (state !== "play" || !label) return;
    stats.guests++;
    SFX.good();
    earn(n, label, clamp(g.x, 60, W - 60), clamp(g.y - 40, 50, 150), "#ffd23f");
  }
  // Moves the guest, and returns how hard they're pushing her over (rad/s²)
  function updateGuest(dt) {
    if (!guest) {
      if (state === "play" && (guestT -= dt) <= 0) inviteGuest();
      return 0;
    }
    const g = guest, hard = lerp(0.75, 1.25, progress()) + late() * 0.4;
    g.t += dt;
    g.sign -= dt;
    if (g.kind === "wind") {
      if (g.bye || g.t > 2700) { guestDone(20, "BREEZY!"); return 0; }
      if (!reduceMotion && Math.random() < dt / 45) {
        bits.push({ x: g.side < 0 ? -4 : W + 4, y: rand(50, 180), vx: -g.side * rand(0.2, 0.34), vy: rand(-0.02, 0.03), life: 0, max: 1500, color: pick(["#8fd05f", "#5fae4a", "#ffa94d", "#ffd6ec"]), size: 3, g: 0.00002 });
      }
      return g.t > 700 && g.t < 2500 ? -g.side * 1.25 * hard : 0;
    }
    if (g.kind === "hen") {
      const home = HEN_SPOT[g.who];
      if (g.bye && !g.out) { g.out = 1; g.ox = g.x; g.oy = g.y; }
      if (g.out) {                                     // flutter back to her spot
        g.out += dt;
        const k = Math.min(1, g.out / 1000);
        g.x = lerp(g.ox, home.x, k);
        g.y = lerp(g.oy, home.y, k * k) - Math.sin(k * Math.PI) * 14;
        if (k >= 1) guestDone(0, "");
        return 0;
      }
      const f = body(you.a).feet;
      if (g.t < 1300) {
        const k = g.t / 1300;
        g.x = lerp(home.x, f.x + g.side * 4, k);
        g.y = lerp(home.y, f.y, k) - Math.sin(k * Math.PI) * 30;
        g.dir = f.x > home.x ? 1 : -1;
        return 0;
      }
      if (!g.landed) { g.landed = true; SFX.bawk(); you.v += g.side * 0.12; }
      g.x = f.x + g.side * 4;
      g.y = f.y;
      if (g.t > 6000) {
        stats.guests++;
        SFX.good();
        earn(50, "SOFT LANDING!", CX, 60, "#ffd23f");
        g.out = 1; g.ox = g.x; g.oy = g.y;
        return 0;
      }
      return g.side * 0.8 * hard;
    }
    if (g.kind === "peaches") {
      g.x -= (g.side * 210 * dt) / 1000;
      if (g.side < 0 ? g.x > W + 30 : g.x < -30) { guestDone(25, "ZOOMED!"); return 0; }
      if (Math.abs(g.x - CX) < 64 && (g.jit -= dt) <= 0) { g.jit = 85; you.v += rand(-0.19, 0.19) * hard; burst(g.x, GROUND, 3, ["#8fd05f", "#c9a274"], 0.06); }
      return 0;
    }
    // Bojjii and Lychee walk up, do their thing for two seconds, then wander off
    const stop = CX + g.side * (g.kind === "bojjii" ? 46 : 40);
    const speed = (g.kind === "bojjii" ? 92 : 72) * dt / 1000;
    if (!g.here) {
      if (g.bye) { g.here = 99999; return 0; }
      g.x -= g.side * speed;
      if (g.side < 0 ? g.x >= stop : g.x <= stop) { g.x = stop; g.here = 1; if (g.kind === "lychee") SFX.purr(); }
      return 0;
    }
    g.here += dt;
    if (g.here < 2000 && !g.bye) {
      if (g.kind === "lychee") return -g.side * 1.15 * hard;
      you.laugh = 160;
      return Math.sin(g.here / 150) * 2.7 * hard;
    }
    if (!g.done) { g.done = true; if (!g.bye) { stats.guests++; SFX.good(); earn(25, g.kind === "bojjii" ? "SMOOCHED!" : "PURRFECT!", CX + g.side * 60, 132, "#ffd23f"); } }
    g.x += g.side * speed * 1.3;
    if (g.x < -32 || g.x > W + 32) guestDone(0, "");
    return 0;
  }

  /* ---------- Resolution stars: lean over so your toes can tap them ---------- */
  function updateStar(dt, b) {
    if (!star) {
      if ((starT -= dt) <= 0) {
        const s = Math.random() < 0.5 ? -1 : 1, ang = s * rand(0.2, 0.3);
        star = { x: CX + Math.sin(ang) * 122, y: GROUND - Math.cos(ang) * 122, t: 0 };
      }
      return;
    }
    star.t += dt;
    const near = [b.L.foot, b.R.foot].some((f) => Math.hypot(f.x - star.x, f.y - star.y) < 15);
    if (near) {
      stats.stars++;
      SFX.star();
      burst(star.x, star.y, 16, ["#ffd23f", "#fff6c2", "#ff8cc6"], 0.14);
      you.core = Math.min(100, you.core + 30);
      earn(50, "STAR!", star.x, star.y - 6, "#ffd23f");
    }
    if (near || star.t > 7000) { star = null; starT = lerp(5500, 3800, progress()) * rand(0.8, 1.2); }
  }

  /* ---------- Balance ---------- */
  function updateBalance(dt) {
    const s = dt / 1000, p = progress();
    // Core: squeeze to lock in, but it runs out
    if (you.spent && you.core > 30) you.spent = false;
    const want = keys.squeeze && !you.spent;
    if (want) {
      you.core -= 46 * s;
      if (you.core <= 0) { you.core = 0; you.spent = true; SFX.tired(); popup("PHEW... REST!", CX, 128, "#ff8cc6"); }
    } else you.core = Math.min(100, you.core + 17 * s);
    you.squeezing = want && !you.spent;

    if ((you.driftT -= dt) <= 0) { you.driftT = rand(600, 1400); you.driftTo = rand(-1, 1) * (lerp(0.3, 0.95, p) + late() * 0.7); }
    you.drift += (you.driftTo - you.drift) * Math.min(1, s * 3);

    const lean = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    const push = updateGuest(dt) + you.drift;
    if (state !== "play") return;
    const g = (lerp(1.5, 3.3, p) + late() * 0.7) * lerp(0.6, 1, hold / 3500);      // the first moments are gentle
    const acc = you.squeezing
      ? Math.sin(you.a) * g * 0.2 + push * 0.4 + lean * PUSH * 0.8 - you.v * 4
      : Math.sin(you.a) * g + push + lean * PUSH - you.v * 1.7;
    you.v += acc * s;
    you.a += you.v * s;

    // Legs swing the other way, and split apart when it's going badly
    const wob = Math.min(1, Math.abs(you.a) / FALL_AT + Math.abs(you.v) * 0.25);
    you.legs += (clamp(-you.a * 0.35 - you.v * 0.08, -0.4, 0.4) - you.legs) * Math.min(1, s * 8);
    you.spread += ((you.squeezing ? 0.02 : 0.05 + wob * 0.42) - you.spread) * Math.min(1, s * (you.squeezing ? 14 : 6));
    if (Math.abs(you.a) > FALL_AT) fall();
  }

  let pointBank = 0;
  function update(dt) {
    stateT += dt;
    if (state === "kick") {
      const k = Math.min(1, stateT / 900), e = 1 - Math.pow(1 - k, 3);
      you.a = you.from * 1.42 * (1 - e);
      you.spread = lerp(0.75, 0.1, e);
      if (k >= 1) { you.a = 0; you.v = rand(-0.05, 0.05); pointBank = 0; setState("play"); }
    } else if (state === "play") {
      elapsed += dt;
      hold += dt;
      updateBalance(dt);
      if (state === "play") {
        updateHic(dt);
        updateStar(dt, body(you.a));
        // Points: more when you're nice and steady, double with a chicken on your feet
        const riding = guest && guest.kind === "hen" && guest.landed && !guest.out;
        pointBank += (dt / 1000) * (Math.abs(you.a) < STEADY ? 15 : 8) * (riding ? 2 : 1);
        const whole = Math.floor(pointBank);
        score += whole;
        pointBank -= whole;
        if (hold > 20000 && hold - dt <= 20000) { say("riot", "bawk?!"); popup("20 SECONDS!", CX, 60, "#7dff9d"); SFX.record(); }
        if (hold > 40000 && hold - dt <= 40000) { say("beyonce", "BAWK!!"); popup("40 SECONDS!!", CX, 60, "#7dff9d"); SFX.record(); }
      }
    } else if (state === "fall") {
      updateGuest(dt);
      const dir = Math.sign(you.a) || 1, before = Math.abs(you.a);
      if (before < 1.45) {
        you.v += dir * 7 * (dt / 1000);
        you.a += you.v * (dt / 1000);
        if (Math.sign(you.a) !== dir) you.a = dir * 0.1;
        you.spread = Math.min(0.6, you.spread + dt / 900);
        if (Math.abs(you.a) >= 1.45) {
          you.a = dir * 1.45; you.v = 0;
          SFX.thud();
          burst(CX + dir * 70, GROUND, 16, ["#8fd05f", "#5fae4a", "#fff8e4"], 0.14);
          stateT = 1000;
        } else if (stateT > 950) stateT = 950;
      } else if (stateT > 2500) { if (tries > 0) { you.from = -dir; kickUp(); } else endGame(); }
    }
    if (state === "over" && stateT > 700 && overMenu.hidden) {
      overMenu.hidden = false;
      document.getElementById("again").focus({ preventScroll: true });
    }
    for (let i = bits.length - 1; i >= 0; i--) {
      const b = bits[i];
      b.life += dt;
      b.vy += b.g * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.life >= b.max) bits.splice(i, 1);
    }
    for (let i = popups.length - 1; i >= 0; i--) if ((popups[i].t += dt) > 1300) popups.splice(i, 1);
    if (remark && (remark.t += dt) > 2200) remark = null;
    ["laugh", "hicFace"].forEach((k) => { if (you[k] > 0) you[k] -= dt; });
    if (shakeT > 0) shakeT -= dt;
  }

  /* ---------- Drawing ---------- */
  function text(str, x, y, o) {
    o = o || {};
    const size = o.size || 8;
    ctx.font = o.font === "logo" ? `${size}px "Chewy", "Comic Sans MS", cursive` : `${size}px "Press Start 2P", monospace`;
    ctx.textAlign = o.align || "center";
    ctx.textBaseline = "middle";
    if (o.outline !== false) {
      ctx.lineJoin = "round";
      ctx.lineWidth = o.ow || 2;
      ctx.strokeStyle = o.outline || INK;
      ctx.strokeText(str, x, y);
    }
    ctx.fillStyle = o.color || "#fff";
    ctx.fillText(str, x, y);
  }
  function sprite(img, x, y, scale, flipX) {
    const s = scale || 1;
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    if (flipX) { ctx.translate(img.width * s, 0); ctx.scale(-1, 1); }
    ctx.drawImage(img, 0, 0, img.width * s, img.height * s);
    ctx.restore();
  }
  const centered = (img, x, y, scale) => sprite(img, x - (img.width * (scale || 1)) / 2, y - (img.height * (scale || 1)) / 2, scale);
  function panel(x, y, w, h) {
    ctx.fillStyle = "rgba(43, 26, 82, .35)";
    ctx.fillRect(x + 4, y + 4, w, h);
    ctx.fillStyle = "#fff8e4";
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(x, y, w, h, 12) : ctx.rect(x, y, w, h);
    ctx.fill();
    ctx.stroke();
  }
  function shadow(x, y, rx, alpha) {
    ctx.fillStyle = `rgba(43, 26, 82, ${alpha})`;
    ctx.beginPath(); ctx.ellipse(Math.round(x), y, rx, 3, 0, 0, Math.PI * 2); ctx.fill();
  }
  const limb = (a, ra, b, rb, color) => limbOn(ctx, a.x, a.y, ra, b.x, b.y, rb, color);

  // The yard never changes, so it's painted once and stamped each frame
  const YARD = (() => {
    const c = document.createElement("canvas");
    c.width = W * K;
    c.height = H * K;
    const g = c.getContext("2d");
    g.setTransform(K, 0, 0, K, 0, 0);
    const r = (x, y, w, h, color) => { g.fillStyle = color; g.fillRect(x, y, w, h); };
    const oval = (cx, cy, rx, ry, color) => {
      g.fillStyle = color;
      for (let y = Math.floor(cy - ry); y <= cy + ry; y++) {
        const k = 1 - ((y + 0.5 - cy) / ry) ** 2;
        if (k > 0) { const w = Math.round(Math.sqrt(k) * rx); g.fillRect(Math.round(cx - w), y, w * 2, 1); }
      }
    };
    // A soft New Year's morning sky, in pixel bands
    ["#a8d8ff", "#b6dcff", "#c6e0ff", "#d6e2ff", "#e6e2fb", "#f3e0f2", "#fbe0e8", "#ffe4d8"].forEach((col, i) => r(0, i * 16, W, 16, col));
    r(0, 128, W, 16, "#ffe9cf");
    oval(250, 112, 20, 20, "#fff3c0"); oval(250, 112, 15, 15, "#ffe07a");
    [[40, 52, 1], [206, 60, 0.8], [120, 84, 0.7]].forEach(([x, y, s]) => { oval(x, y, 16 * s, 5 * s, "#ffffff"); oval(x - 7 * s, y - 4 * s, 7 * s, 5 * s, "#ffffff"); oval(x + 6 * s, y - 5 * s, 8 * s, 6 * s, "#ffffff"); });
    // Hills
    oval(60, 152, 90, 28, "#b9d8a0"); oval(240, 154, 110, 30, "#a6cc90");
    // Wooden fence
    for (let x = 0; x < W; x += 14) { r(x, 122, 12, 50, "#e6bf92"); r(x + 1, 120, 10, 2, "#e6bf92"); r(x + 3, 118, 6, 2, "#e6bf92"); r(x + 10, 122, 2, 50, "#cfa274"); r(x + 4, 134, 1, 8, "#cfa274"); r(x + 6, 154, 1, 6, "#cfa274"); }
    r(0, 130, W, 3, "#c4946a"); r(0, 158, W, 3, "#c4946a");
    // Orange tree (it's citrus season in San Diego)
    r(277, 112, 9, 64, "#8a5a36"); r(277, 112, 3, 64, "#a87148"); r(268, 118, 12, 4, "#8a5a36"); r(284, 112, 12, 4, "#8a5a36");
    [[262, 96, 20, 16], [298, 92, 22, 18], [280, 78, 24, 18], [280, 100, 24, 14]].forEach(([x, y, a, b]) => oval(x, y, a, b, "#3f8f4a"));
    [[258, 92, 14, 9], [296, 86, 15, 10], [278, 72, 16, 10]].forEach(([x, y, a, b]) => oval(x, y, a, b, "#5fae5a"));
    [[252, 100], [268, 92], [284, 84], [300, 98], [290, 108], [272, 108], [306, 82], [264, 76]].forEach(([x, y]) => { oval(x, y, 4, 4, "#ff9a2e"); r(x - 2, y - 2, 2, 1, "#ffd08a"); r(x, y - 4, 1, 1, "#2f6a3a"); });
    // Coop
    r(6, 118, 62, 58, "#ffb3d4"); for (let x = 12; x < 66; x += 8) r(x, 118, 1, 58, "#ef97c0");
    for (let i = 0; i < 20; i++) r(37 - 2 * i, 98 + i, 4 * i + 2, 1, i % 4 === 3 ? "#8a66d4" : "#a07ce8");
    r(0, 117, 76, 3, "#6f4fc0");
    oval(37, 112, 5, 4, "#fff3c0"); r(36, 108, 2, 8, "#6f4fc0");
    r(26, 136, 22, 40, "#6b3f5a"); oval(37, 137, 11, 10, "#6b3f5a"); r(28, 140, 18, 36, "#4a2a44");
    r(10, 130, 12, 10, "#ffffff"); r(11, 131, 10, 8, "#bfe6ff"); r(15, 131, 1, 8, "#ffffff"); r(52, 130, 12, 10, "#ffffff"); r(53, 131, 10, 8, "#bfe6ff"); r(57, 131, 1, 8, "#ffffff");
    r(9, 141, 14, 3, "#c4713e"); r(51, 141, 14, 3, "#c4713e");
    [[10, "#ff6fae"], [14, "#ffd23f"], [18, "#ff6fae"], [52, "#ffd23f"], [56, "#ff6fae"], [60, "#ffd23f"]].forEach(([x, col]) => { r(x, 139, 3, 2, col); r(x + 1, 138, 1, 1, col); });
    // Grass
    r(0, 170, W, 70, "#8ccb6a"); r(0, 170, W, 3, "#a9dc84");
    for (let y = 176, n = 0; y < H; y += 8, n++) for (let x = (n % 2) * 10; x < W; x += 20) { r(x + 4, y, 1, 3, "#74b556"); r(x + 6, y + 1, 1, 2, "#74b556"); r(x + 12, y + 3, 2, 1, "#a9dc84"); }
    [[96, 178, "#ffffff"], [238, 180, "#ff8cc6"], [300, 186, "#ffffff"], [104, 226, "#ffd23f"], [226, 230, "#ffffff"], [12, 206, "#ff8cc6"], [308, 214, "#ffd23f"]].forEach(([x, y, col]) => { r(x - 1, y, 3, 1, col); r(x, y - 1, 1, 3, col); r(x, y, 1, 1, "#ffb62e"); });
    // Veggie bed by the tree
    r(232, 168, 44, 9, "#a8714a"); r(232, 168, 44, 2, "#c48a5e"); [[238, 166], [248, 165], [258, 166], [268, 165]].forEach(([x, y]) => { oval(x, y, 4, 4, "#5fae5a"); oval(x, y - 1, 2, 2, "#8fd05f"); });
    // Yoga mat
    r(92, 183, 136, 18, "#3fb8b0"); r(88, 186, 4, 12, "#3fb8b0"); r(228, 186, 4, 12, "#3fb8b0"); r(92, 183, 136, 2, "#6fd8d0"); r(92, 199, 136, 2, "#2f9690");
    for (let x = 100; x < 224; x += 16) { r(x, 191, 2, 2, "#6fd8d0"); r(x + 8, 195, 2, 1, "#6fd8d0"); }
    // Water bottle and towel
    r(238, 182, 7, 14, "#ff8cc6"); r(239, 179, 5, 3, "#ffffff"); r(239, 184, 2, 10, "#ffc2df");
    r(250, 190, 18, 6, "#ffffff"); r(250, 192, 18, 1, "#ffd6ec"); r(250, 194, 18, 1, "#ffd6ec");
    // New Year bunting
    const letters = "HAPPYNEWYEAR!", cols = ["#ff8cc6", "#ffd23f", "#7cc6ff", "#8fd05f", "#b79cf2"];
    g.strokeStyle = "#8a66d4"; g.lineWidth = 1; g.beginPath(); g.moveTo(0, 22);
    for (let x = 0; x <= W; x += 8) g.lineTo(x, 22 + Math.sin((x / W) * Math.PI) * 10); g.stroke();
    letters.split("").forEach((ch, i) => {
      const x = 13 + i * 18 + (i > 4 ? 10 : 0) + (i > 7 ? 10 : 0), y = Math.round(22 + Math.sin((x / W) * Math.PI) * 10);
      for (let k = 0; k < 12; k++) r(Math.round(x - 7 + k * 0.58), y + k, Math.max(1, Math.round(14 - k * 1.16)), 1, cols[i % 5]);
    });
    c.letters = letters.split("").map((ch, i) => { const x = 13 + i * 18 + (i > 4 ? 10 : 0) + (i > 7 ? 10 : 0); return [ch, x, Math.round(22 + Math.sin((x / W) * Math.PI) * 10) + 5]; });
    return c;
  })();

  function drawYard() {
    ctx.drawImage(YARD, 0, 0, W, H);
    YARD.letters.forEach(([ch, x, y]) => text(ch, x + 0.5, y, { size: 6, outline: false, color: INK }));
  }

  function faceFor(now) {
    if (state === "fall") return "dizzy";
    if (state === "kick") return "worried";
    if (you.hicFace > 0) return "hic";
    if (you.laugh > 0) return "laugh";
    if (you.squeezing) return "squeeze";
    if (Math.abs(you.a) > 0.3) return "worried";
    if (!reduceMotion && now % 3400 < 130) return "blink";
    return "calm";
  }

  function drawYvy(now, o) {
    o = o || {};
    const b = body(you.a);
    const px = { x: Math.cos(b.a), y: Math.sin(b.a) };      // across her body
    const shift = (p, s, up) => ({ x: p.x + px.x * s + Math.sin(b.a) * (up || 0), y: p.y + px.y * s - Math.cos(b.a) * (up || 0) });
    const tremble = you.squeezing && !reduceMotion ? (Math.floor(now / 50) % 2) * 0.6 : 0;
    const down = Math.abs(b.a) > 1;
    if (!o.noShadow) shadow(CX + Math.sin(b.a) * 46, GROUND + 5, 30 + Math.abs(b.a) * 22, 0.22);

    // Hair: long ends spilling onto the mat, swishing behind
    const crown = { x: b.head.x - Math.sin(b.a) * 9, y: b.head.y + Math.cos(b.a) * 9 };
    const swish = clamp(-you.v * 5, -8, 8) + (reduceMotion ? 0 : Math.sin(now / 420) * 1.2);
    [-11, -7, -3, 1, 5, 9].forEach((dx, i) => {
      const tip = { x: crown.x + dx * 1.7 + swish * (1 + (i % 2) * 0.3), y: GROUND + 4 + (i % 2) * 2 };
      limb({ x: crown.x + dx * 0.8, y: crown.y - 3 }, 3, { x: crown.x + dx * 1.2 + swish * 0.4, y: GROUND + 1 }, 2.6, i % 3 === 1 ? HAIR_L : HAIR);
      limb({ x: crown.x + dx * 1.2 + swish * 0.4, y: GROUND + 1 }, 2.6, tip, 1.1, i % 3 === 1 ? HAIR_L : HAIR);
    });

    // Legs, back one first
    const order = b.a + you.legs > 0 ? [b.L, b.R] : [b.R, b.L];
    order.forEach((l, i) => {
      const root = shift(b.hip, l === b.L ? -4 : 4, 1);
      const main = i ? LEG : "#6f56c8", hi = i ? LEG_L : LEG;
      const ankle = { x: l.foot.x - Math.sin(l.ang) * 5, y: l.foot.y + Math.cos(l.ang) * 5 };
      limb(shift(root, 1), 5.4, shift(l.knee, 1), 3.8, LEG_D);
      limb(root, 5.2, l.knee, 3.7, main);
      limb(shift(l.knee, 1), 3.8, shift(ankle, 0.7), 2.5, LEG_D);
      limb(l.knee, 3.7, ankle, 2.4, main);
      limb(shift(root, -2), 1.3, shift(l.knee, -1.3), 0.9, hi);
      // Pointed bare foot, with toes
      const toe = { x: l.foot.x + Math.sin(l.ang) * 5, y: l.foot.y - Math.cos(l.ang) * 5 };
      limb(ankle, 2.2, { x: l.foot.x, y: l.foot.y }, 2.5, SKIN_D);
      limb(ankle, 2, { x: l.foot.x - 0.4, y: l.foot.y }, 2.3, SKIN);
      limb(l.foot, 2.2, toe, 1.5, SKIN);
      ctx.fillStyle = "#ff6fae"; ctx.fillRect(Math.round(toe.x - 0.5), Math.round(toe.y - 1), 1, 1);   // polish
    });

    // Torso: leggings waistband, a little middle, pink top
    const waist = shift(b.hip, 0, -8), ribs = shift(b.sh, 0, 12);
    limb(shift(b.hip, 0.8, 1), 8, shift(b.hip, 0.8, -4), 7, LEG_D);
    limb(shift(b.hip, 0, 1), 7.8, shift(b.hip, 0, -4), 6.8, LEG);
    limb(shift(b.hip, -5, -5), 1.2, shift(b.hip, 5, -5), 1.2, LEG_L);
    limb(shift(waist, 0.8), 5.8, shift(ribs, 0.8), 6.4, SKIN_D);
    limb(waist, 5.6, ribs, 6.2, SKIN);
    limb(shift(ribs, 0.8, 1), 6.9, shift(b.sh, 0.8, 4), 8, TOP_D);
    limb(shift(ribs, 0, 1), 6.7, shift(b.sh, 0, 4), 7.8, TOP);
    limb(shift(ribs, -3, 0), 1.6, shift(b.sh, -4, 6), 1.6, TOP_L);
    // A little heart on her top
    const heart = shift(b.sh, 0, 9);
    ctx.fillStyle = "#fff8e4";
    ["..#..", ".###.", "#####", "##.##"].forEach((row, y) => [...row].forEach((c, x) => { if (c === "#") ctx.fillRect(Math.round(heart.x) - 3 + x, Math.round(heart.y) - 2 + y, 1, 1); }));

    // Neck, shoulders, arms, hands
    const chin = { x: b.head.x + Math.sin(b.a) * 7, y: b.head.y - Math.cos(b.a) * 7 };
    limb(shift(b.sh, -8, 0), 3.4, shift(b.sh, 8, 0), 3.4, SKIN);
    limb(shift(b.sh, 0.7), 3.8, shift(chin, 0.7), 3, SKIN_D);
    limb(b.sh, 3.7, chin, 2.8, SKIN);
    [-1, 1].forEach((s) => {
      const top = shift(b.sh, s * 9, 1);
      const hand = { x: CX + s * 20 + tremble * s, y: GROUND + 1 };
      const bow = s * (2 + Math.abs(b.a) * 5);
      const elbow = { x: (top.x + hand.x) / 2 + bow, y: (top.y + hand.y) / 2 };
      if (down) { hand.x = b.head.x + s * 14; elbow.x = (top.x + hand.x) / 2; elbow.y = (top.y + hand.y) / 2 - 4; }
      limb(shift(top, 0.8), 4, { x: elbow.x + 0.8, y: elbow.y }, 2.9, SKIN_D);
      limb(top, 3.8, elbow, 2.7, SKIN);
      limb({ x: elbow.x + 0.8, y: elbow.y }, 2.9, { x: hand.x + 0.8, y: hand.y - 2 }, 2.3, SKIN_D);
      limb(elbow, 2.7, { x: hand.x, y: hand.y - 2 }, 2.1, SKIN);
      limb({ x: hand.x - 2, y: hand.y }, 1.6, { x: hand.x + s * 4, y: hand.y + 1 }, 1.6, SKIN);
      ctx.fillStyle = SKIN_D;
      [0, 2, 4].forEach((f) => ctx.fillRect(Math.round(hand.x + s * f), Math.round(hand.y + 2), 1, 1));
      // Scrunchie
      if (s > 0 && !down) { ctx.fillStyle = "#ffd23f"; ctx.fillRect(Math.round(hand.x - 3), Math.round(hand.y - 5), 6, 2); }
      // Top straps
      limb(shift(b.sh, s * 6, 5), 1.8, shift(b.sh, s * 6, 0), 1.4, TOP);
    });

    // Face
    limb({ x: chin.x - 3, y: chin.y - 1 }, 1.4, { x: chin.x + 3, y: chin.y - 1 }, 1.4, SKIN_D);
    const look = o.face || faceFor(now);
    const deg = Math.abs(b.a) < FALL_AT ? 0 : clamp(Math.round(((b.a * 180) / Math.PI) / 15) * 15, -90, 90);
    const set = FACE[look];
    const img = set[deg] || set[0];
    const pop = you.hicFace > 250 ? -2 : 0;
    centered(img, b.head.x, b.head.y + pop);

    // Sweat when it's a struggle
    if (state === "play" && !reduceMotion && (Math.abs(you.a) > 0.28 || you.core < 25)) {
      const t = (now / 500) % 1;
      ctx.fillStyle = "#7cc6ff";
      [[-13, 0], [13, 0.5]].forEach(([dx, off]) => { const k = (t + off) % 1; ctx.fillRect(Math.round(b.head.x + dx + Math.sign(dx) * k * 5), Math.round(b.head.y - 8 + k * 10), 2, 3); });
    }
    if (you.squeezing) sparkles(b.hip.x, b.hip.y + 6, 17, now, "#fff6c2");
    if (state === "fall" && down) {
      for (let i = 0; i < 3; i++) { const t = reduceMotion ? i * 2.1 : now / 260 + i * 2.1; centered(STAR[0], b.head.x + Math.cos(t) * 18, b.head.y - 16 + Math.sin(t) * 5, 0.5); }
    }
    return b;
  }

  function sparkles(x, y, rad, now, color) {
    const spin = reduceMotion ? 0 : now / 250;
    ctx.fillStyle = color || "#fff6c2";
    for (let i = 0; i < 4; i++) {
      const a = spin + (i * Math.PI) / 2;
      const sx = Math.round(x + Math.cos(a) * rad), sy = Math.round(y + Math.sin(a) * rad * 0.8);
      ctx.fillRect(sx - 1, sy - 2, 2, 4); ctx.fillRect(sx - 2, sy - 1, 4, 2);
    }
  }

  // The hens watch from the coop, unless one's on Yvy's feet
  function drawHens(now) {
    ["riot", "beyonce"].forEach((n, i) => {
      if (guest && guest.kind === "hen" && guest.who === n) return;
      const p = HEN_SPOT[n];
      const wow = state === "play" && hold > 20000;
      const peck = !reduceMotion && Math.floor(now / 900 + i * 1.4) % 4 === 0 ? 1 : 0;
      shadow(p.x, p.y, 10, 0.22);
      sprite(wow ? HEN[n].wow : HEN[n].sit, p.x - 18, p.y - 34 + peck, 1, true);
    });
    if (remark) {
      const p = HEN_SPOT[remark.who];
      ctx.font = '7px "Press Start 2P", monospace';
      const w = Math.ceil(ctx.measureText(remark.text).width) + 10;
      const x = clamp(p.x - 6, 4, W - w - 4), y = p.y - 54;
      ctx.fillStyle = INK; ctx.fillRect(x - 1, y - 1, w + 2, 17); ctx.fillRect(p.x + 3, y + 16, 6, 4);
      ctx.fillStyle = "#ffffff"; ctx.fillRect(x, y, w, 15); ctx.fillRect(p.x + 4, y + 14, 4, 4);
      text(remark.text, x + w / 2, y + 8, { size: 7, color: INK, outline: false });
    }
  }

  function drawGuest(now, front) {
    if (!guest) return;
    const g = guest, step = reduceMotion ? 0 : Math.floor(now / 110) % 2;
    if (g.kind === "hen") {
      if (front !== true) return;
      const flying = g.t < 1300 || g.out;
      const img = flying ? (Math.floor(now / 90) % 2 ? HEN[g.who].up : HEN[g.who].down) : HEN[g.who][Math.abs(you.a) > 0.3 ? "wow" : "sit"];
      const faceRight = g.out ? false : flying ? g.dir > 0 : g.side > 0;
      sprite(img, g.x - 18, g.y - 34 - (flying ? 0 : 3), 1, faceRight);
      return;
    }
    if (g.kind === "wind" || front !== false) {
      if (g.kind === "wind" && front && g.t > 300) {
        ctx.fillStyle = "rgba(255,255,255,.8)";
        for (let i = 0; i < 5; i++) { const t = reduceMotion ? 0.5 : (g.t / 700 + i * 0.23) % 1; const x = g.side < 0 ? t * W : W - t * W; ctx.fillRect(Math.round(x), 66 + i * 22, 24, 1); ctx.fillRect(Math.round(x) + 6, 69 + i * 22, 14, 1); }
      }
      return;
    }
    shadow(g.x, GROUND + 3, 14, 0.25);
    if (g.kind === "peaches") { sprite(PEA[step], g.x - 18, GROUND - 30 - step, 1, g.side > 0); return; }
    const walking = !g.here || g.done, toward = g.done ? g.side > 0 : g.side < 0;
    if (g.kind === "bojjii") { sprite(walking ? BOJ[step] : BOJ[step ? 2 : 0], g.x - 25, GROUND - 43, 1, !toward); }
    else sprite(walking ? LYC[step] : LYC[2], g.x - 22 + (walking ? 0 : -g.side * (3 + step)), GROUND - 33, 1, !toward);
  }

  function drawHic(b, now) {
    if (hic.warn <= 0 && !(you.hicFace > 0)) return;
    const x = clamp(b.head.x - hic.dir * 46, 34, W - 34), y = b.head.y - 10;
    const burstNow = you.hicFace > 0;
    const size = burstNow ? 17 : 13 + (reduceMotion ? 0 : Math.floor(now / 90) % 2);
    ctx.fillStyle = INK;
    ctx.beginPath(); ctx.ellipse(x, y, size + 8, size, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = burstNow ? "#ffd23f" : "#ffffff";
    ctx.beginPath(); ctx.ellipse(x, y, size + 6, size - 2, 0, 0, Math.PI * 2); ctx.fill();
    text(burstNow ? "HIC!" : "hic", x, y - (burstNow ? 0 : 3), { size: burstNow ? 8 : 7, color: burstNow ? "#e8352e" : INK, outline: false });
    // Which way it will shove her
    if (!burstNow) {
      ctx.fillStyle = "#e8352e";
      for (let i = 0; i < 4; i++) ctx.fillRect(Math.round(x + hic.dir * (4 - i) - 0.5), Math.round(y + 6 - i), 1, i * 2 + 1);
      ctx.fillRect(Math.round(x - (hic.dir > 0 ? 6 : 0)), Math.round(y + 5), 6, 3);
    }
  }

  function bar(x, y, w, h, k, color, back) {
    ctx.fillStyle = INK; ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
    ctx.fillStyle = back; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = color; ctx.fillRect(x, y, Math.round(w * clamp(k, 0, 1)), h);
  }
  function drawHud(now) {
    ctx.fillStyle = "rgba(43, 26, 82, .92)";
    ctx.fillRect(0, 0, W, 18);
    ctx.fillStyle = "#ff8cc6";
    ctx.fillRect(0, 18, W, 2);
    text(`SCORE ${String(score).padStart(4, "0")}`, 6, 10, { align: "left", outline: false });
    text(`${secs(hold)}s`, 150, 10, { outline: false, color: "#ffd23f" });
    text("CORE", 186, 10, { size: 6, align: "left", outline: false, color: you.spent ? "#ff8cc6" : "#fff" });
    const low = you.spent && !reduceMotion && Math.floor(now / 160) % 2;
    bar(213, 7, 52, 6, you.core / 100, you.spent ? (low ? "#ff5a6e" : "#a83a52") : you.core < 25 ? "#ffa31a" : "#7dff9d", "#4a3a72");
    for (let i = 0; i < TRIES; i++) {
      ctx.globalAlpha = i < tries ? 1 : 0.25;
      sprite(ICON, W - 44 + i * 14, 4);
    }
    ctx.globalAlpha = 1;
    // Balance gauge, low in the middle (between the touch buttons)
    const gx = 116, gw = 88, gy = 224;
    ctx.fillStyle = INK; ctx.fillRect(gx - 2, gy - 2, gw + 4, 11);
    ctx.fillStyle = "#ff6a7e"; ctx.fillRect(gx, gy, gw, 7);
    ctx.fillStyle = "#ffd23f"; ctx.fillRect(gx + 14, gy, gw - 28, 7);
    const sw = Math.round((gw * STEADY) / FALL_AT / 2);
    ctx.fillStyle = "#7dde8d"; ctx.fillRect(gx + gw / 2 - sw, gy, sw * 2, 7);
    const nx = Math.round(gx + gw / 2 + clamp(you.a / FALL_AT, -1, 1) * (gw / 2 - 1));
    ctx.fillStyle = INK; ctx.fillRect(nx - 2, gy - 4, 5, 15);
    ctx.fillStyle = "#ffffff"; ctx.fillRect(nx - 1, gy - 3, 3, 13);
    const steady = state === "play" && Math.abs(you.a) < STEADY;
    text(steady ? "STEADY!" : "BALANCE", CX, gy - 10, { size: 6, color: steady ? "#7dff9d" : "#fff" });
    // Who's coming
    if (guest && guest.sign > 0 && !guest.bye && state === "play" && (reduceMotion || Math.floor(now / 220) % 4 !== 3)) text(SIGN[guest.kind], CX, 52, { size: 8, color: "#ffd23f" });
  }

  function drawTitle(now) {
    panel(14, 34, 292, 200);
    text("Handstand Hero", 150, 56, { font: "logo", size: 34, color: "#ffd23f", outline: INK, ow: 5 });
    if (best) text(`BEST ${best}`, 296, 78, { size: 6, align: "right", color: "#7d5ad4", outline: false });
    text("This year: longer than", 26, 82, { size: 6, align: "left", color: "#7d5ad4", outline: false });
    text("one hiccup!", 26, 92, { size: 6, align: "left", color: "#7d5ad4", outline: false });
    const row = (y, a, b) => {
      text(a, 26, y, { size: 7, align: "left", color: "#d4377f", outline: false });
      text(b, 26, y + 11, { size: 6, align: "left", color: INK, outline: false });
    };
    row(107, touch ? "◀ ▶ BUTTONS" : "LEFT / RIGHT", "Lean to stay up");
    row(131, touch ? "SQUEEZE BUTTON" : "HOLD SPACE", "Brace for each hiccup");
    row(155, "STARS +50", "Tap them with your toes");
    row(179, "CHICKEN = DOUBLE", "Don't drop the chicken");
    // Yvy shows how it's done
    ctx.save();
    ctx.translate(72, 32);
    const sway = reduceMotion ? 0.04 : Math.sin(now / 700) * 0.1;
    Object.assign(you, { a: sway, v: reduceMotion ? 0 : Math.cos(now / 700) * 0.14, legs: -sway * 0.35, spread: 0.1, squeezing: false, hicFace: 0, laugh: 0 });
    drawYvy(now);
    ctx.restore();
    sprite(HEN.riot.sit, 254, 190, 1, false);
  }

  function drawOver(now) {
    panel(24, 34, 272, 200);
    text("Happy landings!", W / 2, 56, { font: "logo", size: 28, color: "#ff8cc6", outline: INK, ow: 5 });
    text(`SCORE ${score}`, W / 2, 80, { size: 10, color: INK, outline: false });
    if (newBest) {
      if (reduceMotion || Math.floor(now / 300) % 2 === 0) text("NEW BEST!", W / 2, 94, { size: 7, color: "#ff5a3c", outline: false });
    } else text(`BEST ${best}`, W / 2, 94, { size: 7, color: "#7d5ad4", outline: false });
    text(`LONGEST HOLD ${secs(stats.hold)}s`, W / 2, 112, { size: 8, color: "#d4377f", outline: false });
    text(`HICCUPS ${stats.hiccups}   BRACED ${stats.braced}`, W / 2, 127, { size: 7, color: INK, outline: false });
    text(`STARS ${stats.stars}   GUESTS ${stats.guests}`, W / 2, 139, { size: 7, color: INK, outline: false });
    text(quip, W / 2, 153, { size: 5, color: "#7d5ad4", outline: false });
    text(`RANK: ${rankFor(score).toUpperCase()}`, W / 2, 166, { size: 7, color: "#ff5a3c", outline: false });
    // The judges hold up their cards
    const mark = clamp(Math.round(stats.hold / 6000), 0, 10);
    [["riot", 58, Math.min(10, mark + 1), false], ["beyonce", 262, mark, true]].forEach(([n, x, m, left]) => {
      sprite(mark >= 7 ? HEN[n].wow : HEN[n].sit, x - 18, 190, 1, !left);
      ctx.fillStyle = INK; ctx.fillRect(x - 10, 171, 20, 17); ctx.fillRect(x - 1, 188, 2, 5);
      ctx.fillStyle = "#ffffff"; ctx.fillRect(x - 9, 172, 18, 15);
      text(String(m), x + 0.5, 180, { size: 8, color: mark >= 7 ? "#2f8f4e" : "#e8352e", outline: false });
    });
  }

  function draw(now) {
    ctx.setTransform(K, 0, 0, K, 0, 0);
    ctx.imageSmoothingEnabled = false;
    if (shakeT > 0) ctx.translate(Math.round(rand(-2, 2)), Math.round(rand(-2, 2)));
    drawYard();
    if (state === "title") { drawTitle(now); return; }
    drawHens(now);
    drawGuest(now, false);
    if (star) { const t = star.t > 5500 && !reduceMotion && Math.floor(star.t / 120) % 2; if (!t) { centered(STAR[Math.floor(now / 260) % 2], star.x, star.y); sparkles(star.x, star.y, 14, now); } }
    const b = drawYvy(now);
    drawGuest(now, true);
    if (state === "play") drawHic(b, now);
    bits.forEach((p) => {
      ctx.globalAlpha = 1 - p.life / p.max;
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
    });
    ctx.globalAlpha = 1;
    popups.forEach((p) => {
      ctx.globalAlpha = Math.min(1, 2 - (p.t / 1300) * 2);
      ctx.font = '8px "Press Start 2P", monospace';
      const half = ctx.measureText(p.text).width / 2 + 3; // keep text on screen near the edges
      text(p.text, Math.min(W - half, Math.max(half, p.x)), Math.max(30, p.y - (p.t / 1300) * 16), { size: 8, color: p.color });
    });
    ctx.globalAlpha = 1;
    drawHud(now);
    if (state === "kick") {
      text(tries === TRIES ? "Kick up!" : tries === 1 ? "Last try!" : "Try again!", W / 2, 74, { font: "logo", size: 36, color: "#ffd23f", outline: INK, ow: 6 });
    } else if (state === "paused") {
      ctx.fillStyle = "rgba(43, 26, 82, .55)";
      ctx.fillRect(0, 20, W, H - 20);
      text("Paused", W / 2, H / 2 - 12, { font: "logo", size: 40, color: "#fff8e4", outline: INK, ow: 6 });
      text(touch ? "TAP TO KEEP BALANCING" : "CLICK OR SPACE TO KEEP BALANCING", W / 2, H / 2 + 22, { size: 6 });
    } else if (state === "over") drawOver(now);
  }

  /* ---------- Input ---------- */
  function releaseAll() {
    keys.left = keys.right = keys.squeeze = false;
    pad.querySelectorAll(".is-down").forEach((b) => b.classList.remove("is-down"));
  }
  const playing = () => state === "play" || state === "kick" || state === "fall";
  function pause() {
    if (!playing()) return;
    pausedFrom = state;
    pausedT = stateT;
    setState("paused");
  }
  function resume() { if (state === "paused") { setState(pausedFrom); stateT = pausedT; } }

  const scoresOpen = () => Boolean(window.YvyScores && YvyScores.isOpen());
  function primary() {
    if (scoresOpen()) return;
    if (state === "title") startGame();
    else if (state === "over" && stateT > 900) startGame();
    else if (state === "paused") resume();
  }

  document.getElementById("start").addEventListener("click", startGame);
  document.getElementById("again").addEventListener("click", startGame);
  pauseBtn.addEventListener("click", () => { pause(); canvas.focus({ preventScroll: true }); });

  // Touch buttons. The two arrows act as one strip, so a thumb can slide between them.
  let moveId = null;
  function steer(e) {
    const rect = padMove.getBoundingClientRect();
    const right = e.clientX > rect.left + rect.width / 2;
    keys.left = !right;
    keys.right = right;
    padMove.querySelectorAll("button").forEach((b) => b.classList.toggle("is-down", (b.dataset.dir === "right") === right));
  }
  function stopSteer(e) {
    if (e.pointerId !== moveId) return;
    moveId = null;
    keys.left = keys.right = false;
    padMove.querySelectorAll("button").forEach((b) => b.classList.remove("is-down"));
  }
  padMove.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    moveId = e.pointerId;
    try { padMove.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    steer(e);
  });
  padMove.addEventListener("pointermove", (e) => { if (e.pointerId === moveId) steer(e); });
  padMove.addEventListener("pointerup", stopSteer);
  padMove.addEventListener("pointercancel", stopSteer);
  padSqueeze.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    try { padSqueeze.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    padSqueeze.classList.add("is-down");
    keys.squeeze = true;
  });
  ["pointerup", "pointercancel"].forEach((t) => padSqueeze.addEventListener(t, () => { padSqueeze.classList.remove("is-down"); keys.squeeze = false; }));
  pad.addEventListener("contextmenu", (e) => e.preventDefault());

  // Holding the mouse on the game squeezes (a click also starts and resumes)
  canvas.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    canvas.focus({ preventScroll: true });
    if (e.pointerType === "touch" && !touch) { touch = true; if (playing()) pad.hidden = false; }
    if (!playing()) { primary(); return; }
    if (e.pointerType !== "touch") keys.squeeze = true;
  });
  ["pointerup", "pointercancel", "pointerleave"].forEach((t) => canvas.addEventListener(t, () => { keys.squeeze = false; }));

  const SQUEEZE_KEYS = [" ", "arrowup", "w"];
  window.addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.key === "Tab" || e.key === "Shift") return;
    if (scoresOpen()) return; // typing initials
    if (e.target.tagName === "BUTTON" && (e.key === " " || e.key === "Enter")) return; // let buttons work
    const key = e.key.toLowerCase();
    let handled = true;
    if (key === "arrowleft" || key === "a") keys.left = true;
    else if (key === "arrowright" || key === "d") keys.right = true;
    else if (SQUEEZE_KEYS.includes(key) && playing()) keys.squeeze = true;
    else if (key === " " || key === "enter") { if (!e.repeat) primary(); }
    else if (key === "m") setMuted(!muted);
    else if (key === "p") (state === "paused" ? resume() : pause());
    else if (key === "escape") {
      if (playing()) pause();
      else if (embedded) { try { window.parent.postMessage({ yvyArcade: "close" }, location.origin); } catch (err) { /* ignore */ } }
    } else handled = false;
    if (handled) e.preventDefault();
  });
  window.addEventListener("keyup", (e) => {
    const key = e.key.toLowerCase();
    if (key === "arrowleft" || key === "a") keys.left = false;
    else if (key === "arrowright" || key === "d") keys.right = false;
    else if (SQUEEZE_KEYS.includes(key)) keys.squeeze = false;
  });

  document.addEventListener("visibilitychange", () => { if (document.hidden) pause(); });
  window.addEventListener("blur", pause);

  /* ---------- Go! ---------- */
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(50, now - last);
    last = now;
    if (state !== "paused") update(dt);
    draw(now);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  if (!embedded) document.getElementById("start").focus({ preventScroll: true });
})();
