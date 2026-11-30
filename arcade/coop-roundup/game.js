/*
 * 🌙 Coop Roundup: a tiny YvyGrounds arcade game.
 * It's bedtime, and nobody told the chickens. Herd the flock into the coop as
 * Bojjii before dark. They scoot away from him, a WOOF sends them running, and
 * corn brings them back. Riot can't see where she's going, and Beyonce will go
 * when she's ready.
 *
 * Plain canvas, no libraries. Everything is drawn on a 320x240 "pixel" grid
 * and scaled up K times so it stays crisp.
 */
(function () {
  "use strict";

  const W = 320, H = 240, K = 3;
  const LAMPS = 4;
  const BEST_KEY = "yvy-roundup-best";
  const MUTE_KEY = "yvy-arcade-muted";

  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");
  const muteBtn = document.getElementById("mute");
  const pauseBtn = document.getElementById("pause");
  const menu = document.getElementById("menu");
  const overMenu = document.getElementById("overMenu");
  const pad = document.getElementById("pad");
  const stick = document.getElementById("stick");
  const knob = document.getElementById("knob");
  const padWoof = document.getElementById("padWoof");
  const padCorn = document.getElementById("padCorn");
  const embedded = window.self !== window.top;
  if (embedded) document.body.classList.add("embedded");
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let touch = window.matchMedia("(pointer: coarse)").matches;   // show the on-screen controls

  const store = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* storage blocked */ } },
  };
  const lerp = (a, b, t) => a + (b - a) * Math.min(1, Math.max(0, t));
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = (list) => list[Math.floor(Math.random() * list.length)];
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  if (document.fonts) {
    document.fonts.load('8px "Press Start 2P"');
    document.fonts.load('40px "Chewy"');
  }
  const INK = "#2b1a52";

  /* ---------- Pixel painter: crisp little sprites built from pixel ovals and lines ---------- */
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
  /* ---------- Riot and Beyonce ---------- */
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
  /* ---------- Bojjii, herding dog on duty ---------- */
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
  /* ---------- The neighbor's flock, here for a sleepover (facing left like the others) ---------- */
  function visitor(c) {
    const paint = (o) => pix(36, 36, ({ r, oval, line, tri }) => {
      [[27, 15, 31, 7], [28, 16, 33, 10], [28, 18, 34, 14]].forEach(([a, b, x, y], i) => line(a, b, x, y, 4, i % 2 ? c.mid : c.dark));
      const legY = o.fly ? 29 : 28;
      [16, 21].forEach((x) => { line(x, legY, o.fly ? x + 3 : x, o.fly ? 32 : 33, 2, "#f0a63a"); if (!o.fly) r(x - 3, 33, 5, 1, "#f0a63a"); });
      oval(19, 21, 11, 8.5, c.base); oval(14, 23, 6.5, 6.5, c.light);
      if (o.fly) { tri([[16, 21], [29, 21], [24, o.up ? 4 : 33]], c.dark); tri([[18, 21], [26, 21], [23, o.up ? 9 : 29]], c.mid); }
      else { oval(22, 20, 7, 5.2, c.dark); oval(22, 19.4, 6.4, 4.4, c.mid); r(18, 20, 4, 1, c.dark); r(22, 22, 4, 1, c.dark); }
      line(13, 19, 10, 12, 7, c.light); oval(9.5, 11, 5, 5, c.light);
      [[7, 5, 2], [10, 3.6, 2.4], [13, 5, 2]].forEach(([x, y, n]) => oval(x, y, n, n, "#e8352e"));
      tri([[5, 9], [0, 12], [5, 13]], "#ffb62e"); oval(6, 15, 1.6, 2.4, "#e8352e");
      r(7, 9, 3, 3, "#1d1018"); r(7, 9, 1, 1, "#ffffff"); if (o.wow) { r(6, 8, 4, 5, "#ffffff"); r(7, 9, 2, 3, "#1d1018"); }
      r(9, 13, 2, 1, "#ff9a8a");
    });
    return { sit: paint({}), wow: paint({ wow: true }), up: paint({ fly: true, up: true }), down: paint({ fly: true }) };
  }
  Object.assign(HEN, {
    waffles: visitor({ base: "#e8a84a", light: "#f6cc7c", mid: "#d08a34", dark: "#a8641e" }),
    pepper: visitor({ base: "#6a6478", light: "#d9d4e4", mid: "#4a4458", dark: "#2f2a3c" }),
    rosie: visitor({ base: "#b8502e", light: "#d9744a", mid: "#9a3c20", dark: "#6b2814" }),
    blueberry: visitor({ base: "#8fa4c4", light: "#bccbe2", mid: "#6f86aa", dark: "#50648a" }),
    biscuit: visitor({ base: "#f6ecd8", light: "#fffaf0", mid: "#e2d2b4", dark: "#c4ae88" }),
    cocoa: visitor({ base: "#7a5238", light: "#9c7050", mid: "#5f3e28", dark: "#412818" }),
  });
  const VISITORS = ["waffles", "pepper", "rosie", "blueberry", "biscuit", "cocoa"];
  const CHICK = [0, 1].map((n) => pix(14, 14, ({ r, oval }) => { r(5 + n, 11, 1, 3, "#f0a63a"); r(9 - n, 11, 1, 3, "#f0a63a"); oval(7.5, 8, 5.4, 4.4, "#ffd23f"); oval(8.5, 8, 2.6, 2, "#f0b62a"); oval(5, 5, 4, 3.8, "#ffe27a"); r(3, 4, 2, 2, "#1d1018"); r(3, 4, 1, 1, "#fff"); r(0, 5, 2, 2, "#ff8a1e"); r(4, 7, 2, 1, "#ffb3a0"); }));
  const COON = [0, 1].map((n) => pix(36, 28, ({ r, oval, line, tri }) => {
    const G = "#9a94a8", D = "#5f5870", L = "#c4bfd0", M = "#2b2433", C = "#f4f0f7";
    [[5, 18, 4], [3, 14, 4], [3, 10, 3.6], [5, 6, 3]].forEach(([x, y, s], i) => oval(x, y, s, s, i % 2 ? D : G));
    const l = n ? [[12, 8], [17, 20], [23, 20], [26, 30]] : [[12, 13], [16, 15], [23, 24], [26, 27]];
    l.forEach(([a, b]) => { line(a, 21, b, 26, 3, D); r(b - 2, 26, 4, 2, M); });
    oval(18, 18, 11, 6.4, G); oval(18, 22, 8, 2, L); oval(20, 13, 5, 1.6, L);
    oval(20, 6, 3, 3, D); oval(33, 6, 3, 3, D); oval(26.5, 12, 9, 7.4, G); oval(26.5, 7, 4, 2, L);
    oval(22.5, 12, 4.4, 3, M); oval(30.5, 12, 4.4, 3, M); oval(27, 16, 5, 3.4, C); r(21, 11, 2, 2, "#fff"); r(30, 11, 2, 2, "#fff"); r(22, 11, 1, 2, INK); r(31, 11, 1, 2, INK); oval(27, 15, 2, 1.4, M); r(25, 18, 4, 1, M);
  }));
  // Yvy in star pajamas, holding a lantern
  const YVY = [0, 1].map((wave) => pix(34, 44, ({ r, oval, line, tri }) => {
    const PJ = "#8a7ce6", PJ_D = "#6a5cc4", HAIR = "#3a2319", HL = "#6b4330", SK = "#f2c09c", SK_D = "#dc9c78";
    oval(16, 18, 9, 9, HAIR); line(9, 16, 9, 28, 4, HAIR); line(23, 16, 23, 27, 3, HAIR); line(8, 20, 8, 28, 1, HL);
    r(11, 32, 5, 8, PJ); r(17, 32, 5, 8, PJ_D); r(9, 39, 7, 4, "#ff9ccc"); r(17, 39, 7, 4, "#ff7ab8"); r(10, 38, 2, 2, "#ffd6ec"); r(18, 38, 2, 2, "#ffd6ec");
    oval(16.5, 29, 7.4, 6.4, PJ); r(10, 31, 13, 3, PJ_D); [[12, 28], [19, 27], [16, 31], [13, 35], [19, 36]].forEach(([x, y]) => { r(x, y, 1, 3, "#ffd23f"); r(x - 1, y + 1, 3, 1, "#ffd23f"); }); r(15, 24, 4, 1, "#fff8e4");
    if (wave) { line(22, 26, 28, 19, 3, PJ_D); oval(29, 18, 2.4, 2.4, SK); } else { line(22, 26, 26, 30, 3, PJ_D); oval(27, 31, 2.2, 2.2, SK); }
    line(10, 26, 6, 30, 3, PJ_D); oval(5, 31, 2.2, 2.2, SK_D);
    // Lantern
    line(5, 32, 5, 34, 1, "#4a4458"); r(2, 34, 7, 2, "#4a4458"); r(2, 36, 7, 6, "#ffe27a"); r(4, 37, 3, 4, "#fffbe0"); r(2, 42, 7, 1, "#4a4458"); r(2, 36, 1, 6, "#4a4458"); r(8, 36, 1, 6, "#4a4458");
    oval(16.5, 16, 8.4, 7.6, HAIR); oval(17, 17, 7, 6.6, SK); oval(17, 20, 5, 3.6, SK);
    tri([[9, 11], [17, 10], [9, 19]], HAIR); tri([[17, 10], [25, 11], [25, 16]], HAIR); line(12, 10, 21, 10, 3, HAIR); line(13, 9, 11, 13, 1, HL);
    [[13], [20]].forEach(([x]) => { r(x, 15, 2, 4, "#fff"); r(x, 16, 2, 3, "#4a6f9c"); r(x + 1, 16, 1, 1, "#fff"); r(x, 15, 3, 1, "#26150f"); });
    r(11, 19, 2, 1, "#f59aa0"); r(21, 19, 2, 1, "#f59aa0"); r(17, 18, 1, 2, SK_D); r(15, 21, 5, 1, "#b03a56"); r(16, 22, 3, 1, "#d96a82"); r(21, 21, 1, 1, "#7a4632");
    // Sleep mask pushed up on her hair
    r(10, 8, 14, 3, "#ff8cc6"); r(10, 8, 14, 1, "#ffc2df"); r(12, 9, 3, 1, "#c9377f"); r(19, 9, 3, 1, "#c9377f");
  }));

  /* ---------- Bits and bobs ---------- */
  const IMG = {
    hay: pix(38, 26, ({ r }) => { r(2, 4, 34, 20, "#e6c35c"); r(2, 4, 34, 6, "#f6dc8a"); r(2, 22, 34, 2, "#b8913a"); r(10, 4, 2, 20, "#c96a5a"); r(26, 4, 2, 20, "#c96a5a"); for (let i = 0; i < 26; i++) r(3 + ((i * 11) % 30), 5 + ((i * 7) % 17), 4, 1, i % 2 ? "#c9a23c" : "#fbeab0"); r(0, 14, 3, 1, "#e6c35c"); r(35, 10, 3, 1, "#e6c35c"); }),
    bush: pix(38, 30, ({ oval, r }) => { oval(19, 20, 18, 9, "#2f6a4a"); oval(10, 16, 9, 8, "#3a7d54"); oval(26, 15, 10, 9, "#3a7d54"); oval(18, 11, 9, 8, "#468f60"); oval(15, 8, 4, 3, "#5aa872"); oval(27, 12, 3, 2, "#5aa872"); [[9, 17], [22, 20], [30, 18], [17, 14]].forEach(([x, y]) => { r(x - 1, y, 3, 1, "#ff8cc6"); r(x, y - 1, 1, 3, "#ff8cc6"); r(x, y, 1, 1, "#ffd23f"); }); }),
    pond: pix(70, 34, ({ oval, r }) => { oval(35, 17, 34, 16, "#8a8aa4"); oval(35, 17, 31, 13.6, "#3f74b8"); oval(35, 18, 28, 11, "#4a8ad0"); r(16, 14, 12, 1, "#a8d4f8"); r(40, 20, 14, 1, "#a8d4f8"); r(30, 25, 8, 1, "#a8d4f8"); oval(50, 12, 5, 2.6, "#4fa64a"); oval(22, 22, 4, 2.2, "#4fa64a"); r(49, 10, 3, 2, "#ff8cc6"); [[4, 12], [12, 6], [60, 8], [66, 20], [10, 27]].forEach(([x, y]) => oval(x, y, 4, 3, "#aeaec8")); }),
    kale: pix(44, 24, ({ oval, r, line }) => { oval(22, 14, 21, 9, "#5f4030"); for (let i = 0; i < 4; i++) { const x = 7 + i * 10, y = 13 + (i % 2) * 3; oval(x, y, 5, 4, "#2f7a4a"); oval(x - 1, y - 2, 3.4, 2.6, "#4fa66a"); line(x, y - 3, x, y + 2, 1, "#b8e6b0"); } }),
    corn: pix(5, 4, ({ r }) => { r(1, 0, 3, 4, "#e0a012"); r(0, 1, 5, 2, "#ffd23f"); r(1, 1, 1, 1, "#fff6c2"); }),
    cob: pix(14, 14, ({ oval, r, tri }) => { oval(8, 6, 3.6, 6, "#e0a012"); oval(7.6, 6, 3, 5.4, "#ffd23f"); [[6, 3], [8, 3], [6, 6], [8, 6], [7, 8]].forEach(([x, y]) => r(x, y, 1, 1, "#fff6c2")); tri([[2, 6], [7, 14], [8, 10]], "#4fa64a"); tri([[13, 7], [7, 14], [8, 10]], "#7fd06a"); }),
    lamp: pix(9, 12, ({ r }) => { r(3, 0, 3, 1, "#8a84a3"); r(1, 2, 7, 2, "#6c647e"); r(1, 4, 7, 6, "#ffe27a"); r(3, 5, 3, 4, "#fffbe0"); r(1, 10, 7, 2, "#6c647e"); r(1, 4, 1, 6, "#6c647e"); r(7, 4, 1, 6, "#6c647e"); }),
    lampOff: pix(9, 12, ({ r }) => { r(3, 0, 3, 1, "#5a4a86"); r(1, 2, 7, 2, "#4a3a72"); r(1, 4, 7, 6, "#34285a"); r(1, 10, 7, 2, "#4a3a72"); }),
    // Snow's star: she's still looking out for the flock
    star: pix(26, 24, ({ g, r, oval }) => {
      for (let y = 0; y < 24; y++) for (let x = 0; x < 26; x++) { const dx = x - 12.5, dy = y - 12.5, a = Math.atan2(dy, dx) + Math.PI / 2, k = Math.abs((((a / (Math.PI * 2)) * 5) % 1 + 1) % 1 - 0.5) * 2, edge = 6 + 6 * k, d = Math.hypot(dx, dy); if (d < edge) { g.fillStyle = d > edge - 1.4 ? "#e0d4f8" : "#ffffff"; g.fillRect(x, y, 1, 1); } }
      r(9, 11, 2, 3, INK); r(15, 11, 2, 3, INK); r(12, 14, 2, 2, "#9a94a8"); r(7, 14, 2, 1, "#ffb3cf"); r(17, 14, 2, 1, "#ffb3cf"); oval(7, 11, 1.4, 1.6, "#37c6e6"); oval(13, 4, 3, 2.4, "#f4eefc");
    }),
  };

  /* ---------- Yard layout ---------- */
  const BOX = { l: 14, r: W - 14, t: 78, b: 230 };
  const PEN = { l: 114, r: 206, b: 106 };         // get a hen in here and she'll see herself to bed
  const DOOR = { x: 160, y: 76 };
  const NIGHT_MS = 50000;
  const YARDS = [
    [],
    [["hay", 70, 170], ["hay", 250, 170]],
    [["pond", 160, 172]],
    [["bush", 70, 130], ["bush", 250, 130], ["kale", 160, 200]],
    [["hay", 110, 150], ["hay", 210, 150], ["kale", 50, 206], ["kale", 270, 206]],
    [["pond", 84, 160], ["pond", 236, 160]],
    [["bush", 160, 150], ["hay", 60, 180], ["hay", 260, 180], ["kale", 160, 214]],
    [["pond", 160, 160], ["bush", 60, 150], ["bush", 260, 150], ["kale", 60, 212], ["kale", 260, 212]],
  ];
  const SOLID = { hay: [20, 10], bush: [20, 10], pond: [36, 17] };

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
    woof: () => { tone(260, 130, 0.14, "sawtooth", 0.09); tone(210, 100, 0.12, "square", 0.04, 0.02); noise(0.08, 0.06, 1200); },
    cluck: () => { tone(500, 640, 0.05, "sawtooth", 0.02); tone(560, 440, 0.06, "sawtooth", 0.02, 0.07); },
    bawk: () => { tone(500, 700, 0.07, "sawtooth", 0.035); tone(620, 420, 0.13, "sawtooth", 0.035, 0.1); },
    home: (n) => [523, 659, 784].forEach((f, i) => tone(f * (1 + Math.min(7, n) * 0.07), 0, 0.08, "square", 0.045, i * 0.05)),
    peep: () => tone(1300, 1700, 0.06, "triangle", 0.04),
    corn: () => { for (let i = 0; i < 5; i++) tone(rand(900, 1300), rand(600, 800), 0.04, "triangle", 0.03, i * 0.04); },
    no: () => tone(180, 140, 0.1, "square", 0.03),
    coon: () => { tone(300, 240, 0.12, "sawtooth", 0.04); tone(280, 200, 0.14, "sawtooth", 0.04, 0.14); },
    scram: () => [660, 520, 400].forEach((f, i) => tone(f, f * 0.9, 0.07, "square", 0.04, i * 0.06)),
    star: () => [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0, 0.16, "triangle", 0.05, i * 0.12)),
    tick: () => tone(880, 0, 0.05, "square", 0.03),
    go: () => [523, 784].forEach((f, i) => tone(f, 0, 0.12, "square", 0.05, i * 0.1)),
    win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0, 0.12, "square", 0.05, i * 0.09)),
    dark: () => [392, 330, 262].forEach((f, i) => tone(f, f * 0.95, 0.2, "triangle", 0.07, i * 0.16)),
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
    [0, "Very Good Try"], [500, "Chicken Chaser"], [1300, "Flock Friend"], [2600, "Bedtime Boss"],
    [5500, "Coop Captain"], [10000, "Top Dog"], [18000, "Legendary Herder"],
  ];
  let state = "title";          // title, ready, play, night, paused, over
  let pausedFrom = "play", pausedT = 0, stateT = 0;
  let night = 1, score = 0, lamps = LAMPS, nightMs = NIGHT_MS, timeLeft = NIGHT_MS, inside = 0, total = 0, chain = 0, chainT = 0, corn = 3;
  let best = parseInt(store.get(BEST_KEY), 10) || 0, newBest = false, quip = "", result = null;
  let stats = { home: 0, woofs: 0, coons: 0, chain: 0 };
  let woofT = 0, woofCool = 0, shakeT = 0, coonT = 0, starT = 0, lullT = 0, waveT = 0, lampT = 0, cluckT = 0;
  const dog = { x: 160, y: 200, vx: 0, vy: 0, face: 1, walk: 0 };
  let hens = [], props = [], coon = null, star = null;
  const kernels = [], bits = [], popups = [], rings = [];
  const keys = { l: 0, r: 0, u: 0, d: 0 };
  const drag = { on: false, x: 0, y: 0 };

  const playing = () => state === "play" || state === "ready" || state === "night";
  function setState(s) {
    state = s;
    stateT = 0;
    const on = playing();
    pad.hidden = !(on && touch);
    pauseBtn.hidden = !on;
    if (!on) releaseAll();
  }
  const rankFor = (s) => RANKS.filter((r) => s >= r[0]).pop()[1];
  const hard = () => clamp((night - 1) / 7, 0, 1);
  const inPen = (x, y) => x > PEN.l + 3 && x < PEN.r - 3 && y < PEN.b - 4;

  function startGame() {
    audio();
    night = 1; score = 0; lamps = LAMPS; newBest = false;
    stats = { home: 0, woofs: 0, coons: 0, chain: 0 };
    menu.hidden = true;
    overMenu.hidden = true;
    canvas.focus({ preventScroll: true });
    startNight();
  }
  function blocked(x, y, extra) {
    if (x < BOX.l || x > BOX.r || y < BOX.t || y > BOX.b) return true;
    return props.some((p) => SOLID[p.kind] && ((x - p.x) / (SOLID[p.kind][0] + extra)) ** 2 + ((y - p.y) / (SOLID[p.kind][1] + extra)) ** 2 < 1);
  }
  function openSpot() {
    for (let i = 0; i < 60; i++) {
      const x = rand(30, W - 30), y = rand(124, 222);
      if (!blocked(x, y, 14) && Math.hypot(x - 160, y - 200) > 40) return { x, y };
    }
    return { x: 60, y: 160 };
  }
  function addHen(who, chick) {
    const s = openSpot();
    hens.push({ who, chick: Boolean(chick), mom: chick || null, x: s.x, y: s.y, vx: 0, vy: 0, face: pick([-1, 1]), wx: 0, wy: 0, wt: rand(0, 1200), panic: 0, snack: 0, home: 0, walk: rand(0, 500), sass: 0 });
    return hens[hens.length - 1];
  }
  function startNight() {
    props = YARDS[night === 1 ? 0 : 1 + ((night - 2) % (YARDS.length - 1))].map(([kind, x, y]) => ({ kind, x, y }));
    hens = [];
    kernels.length = bits.length = popups.length = rings.length = 0;
    const crew = ["waffles", "riot"].concat(night >= 2 ? ["beyonce"] : []);
    const n = Math.min(13, 3 + night);
    const extra = VISITORS.filter((v) => !crew.includes(v));
    for (let i = 0; crew.length < n; i++) crew.push(extra[(i + night) % extra.length]);
    crew.forEach((w) => addHen(w));
    if (night >= 3) {
      const mom = hens.find((h) => h.who !== "riot" && h.who !== "beyonce");
      for (let i = 0; i < Math.min(3, night - 2); i++) { const c = addHen("chick", mom); c.x = mom.x + rand(-10, 10); c.y = mom.y + rand(4, 10); }
    }
    total = hens.length;
    inside = 0; chain = 0; chainT = 0; corn = 3;
    nightMs = timeLeft = Math.max(15000, lerp(NIGHT_MS, 34000, hard()) - Math.max(0, night - 8) * 1500);
    Object.assign(dog, { x: 160, y: 204, vx: 0, vy: 0, face: 1, walk: 0 });
    coon = star = null;
    coonT = night >= 4 ? 14000 : 1e9;
    starT = night >= 2 ? rand(16000, 24000) : 22000;
    woofT = woofCool = lullT = waveT = 0;
    result = null;
    setState("ready");
  }

  function woof() {
    if (state !== "play" || woofCool > 0) return;
    woofCool = 1100;
    woofT = 350;
    stats.woofs++;
    SFX.woof();
    popup("WOOF!", dog.x, dog.y - 36, "#ffffff");
    rings.push({ x: dog.x, y: dog.y - 8, r: 66, t: 0 });
    hens.forEach((h) => {
      if (h.home) return;
      const dx = h.x - dog.x, dy = h.y - dog.y, d = Math.hypot(dx, dy) || 1;
      if (d > 72) return;
      const f = lerp(150, 70, d / 72);
      h.vx += (dx / d) * f; h.vy += (dy / d) * f;
      h.snack = 0; h.sass = 0;
      h.panic = d < 20 ? 900 : 0;              // right in her ear: she loses it
      if (h.panic) { popup("BAWK?!", h.x, h.y - 24, "#ffd23f"); SFX.bawk(); }
    });
    if (coon && !coon.off && Math.hypot(coon.x - dog.x, coon.y - dog.y) < 84) { coon.off = true; stats.coons++; score += 60; SFX.scram(); popup("SCRAM! +60", coon.x, coon.y - 22, "#7dff9d"); }
  }
  function tossCorn() {
    if (state !== "play") return;
    if (corn <= 0) { SFX.no(); popup("NO MORE CORN", dog.x, dog.y - 36, "#ff8c9a"); return; }
    corn--;
    SFX.corn();
    const x = clamp(dog.x + dog.face * 10, BOX.l + 8, BOX.r - 8), y = clamp(dog.y + 6, BOX.t + 8, BOX.b - 4);
    kernels.push({ x, y, t: 5500 });
    popup("CORN!", x, y - 20, "#ffd23f");
  }

  /* ---------- The flock ---------- */
  function updateHen(h, dt) {
    const s = dt / 1000;
    h.walk += Math.hypot(h.vx, h.vy) > 8 ? dt : 0;
    if (h.home) {
      // Trotting up the ramp
      h.home += dt;
      const dx = DOOR.x - h.x, dy = DOOR.y - h.y, d = Math.hypot(dx, dy) || 1;
      h.x += (dx / d) * 62 * s; h.y += (dy / d) * 62 * s;
      if (Math.abs(dx) > 2) h.face = Math.sign(dx);
      if (d < 5) h.gone = true;
      return;
    }
    const riot = h.who === "riot", bey = h.who === "beyonce";
    let ax = 0, ay = 0;
    // Wandering about, not thinking about bedtime
    if ((h.wt -= dt) <= 0) { h.wt = rand(900, 2400); const a = rand(0, Math.PI * 2), go = Math.random() < (riot ? 0.9 : 0.55); h.wx = go ? Math.cos(a) : 0; h.wy = go ? Math.sin(a) : 0; }
    ax += h.wx * (riot ? 34 : 16 + hard() * 16); ay += h.wy * (riot ? 34 : 16 + hard() * 16);
    // Stay with the group
    let cx = 0, cy = 0, n = 0;
    hens.forEach((o) => {
      if (o === h || o.home) return;
      const dx = o.x - h.x, dy = o.y - h.y, d = Math.hypot(dx, dy) || 1;
      if (d < 13) { ax -= (dx / d) * (13 - d) * 12; ay -= (dy / d) * (13 - d) * 12; }
      if (d < 62 && !o.chick) { cx += o.x; cy += o.y; n++; }
    });
    if (n && !riot) { const dx = cx / n - h.x, dy = cy / n - h.y, d = Math.hypot(dx, dy) || 1; if (d > 16) { ax += (dx / d) * 22; ay += (dy / d) * 22; } }
    if (h.chick && h.mom && !h.mom.gone) {
      const dx = h.mom.x - h.x, dy = h.mom.y + 6 - h.y, d = Math.hypot(dx, dy) || 1;
      if (d > 12) { ax += (dx / d) * 90; ay += (dy / d) * 90; }
    }
    // As it gets dark, the coop light starts to look pretty good
    {
      // (around the pen's fence, not through it)
      const beside = h.y < PEN.b + 6 && (h.x <= PEN.l || h.x >= PEN.r);
      const dx = (beside ? (h.x < 160 ? PEN.l - 8 : PEN.r + 8) : 160) - h.x, dy = (beside ? PEN.b + 20 : 92) - h.y, d = Math.hypot(dx, dy) || 1, sleepy = clamp((1 - timeLeft / nightMs - 0.3) / 0.7, 0, 1);
      const pull = (beside ? (Math.min(Math.abs(h.x - PEN.l), Math.abs(h.x - PEN.r)) < 26 ? 110 : 12) : d < 44 ? 24 : 0) + sleepy * (riot ? 3 : 12);
      ax += (dx / d) * pull; ay += (dy / d) * pull;
    }
    // Scoot away from the dog (Riot can't see him till he's right there, Beyonce isn't impressed)
    const flee = (ox, oy, range, force) => {
      const dx = h.x - ox, dy = h.y - oy, d = Math.hypot(dx, dy) || 1;
      if (d < range) { const k = (1 - d / range) * force; ax += (dx / d) * k; ay += (dy / d) * k; return true; }
      return false;
    };
    const range = riot ? 38 : bey ? 38 : 54;
    if (flee(dog.x, dog.y, range, h.snack > 0 ? 150 : bey ? 230 : 330)) { h.wx *= 0.9; h.wy *= 0.9; if (bey && h.sass <= 0 && Math.random() < s * 0.5) { h.sass = 2500; popup("EXCUSE ME?", h.x, h.y - 24, "#ffd23f"); } }
    if (coon && !coon.off) flee(coon.x, coon.y, 52, 420);
    if (h.sass > 0) h.sass -= dt;
    // Corn is worth a detour
    kernels.forEach((c) => {
      const dx = c.x - h.x, dy = c.y - h.y, d = Math.hypot(dx, dy) || 1;
      if (d < 96 && d > 9) { ax += (dx / d) * 120; ay += (dy / d) * 120; } else if (d <= 9) { h.vx *= 0.8; h.vy *= 0.8; }
    });
    // Kale patch: snack time
    const kale = props.find((p) => p.kind === "kale" && Math.abs(p.x - h.x) < 22 && Math.abs(p.y - h.y) < 11);
    if (kale && h.snack <= 0 && Math.random() < s * 2) h.snack = rand(1500, 3000);
    if (h.snack > 0) { h.snack -= dt; ax *= 0.55; ay *= 0.55; }
    if (lullT > 0) { const dx = 160 - h.x, dy = 96 - h.y, d = Math.hypot(dx, dy) || 1; ax = ax * 0.3 + (dx / d) * 170; ay = ay * 0.3 + (dy / d) * 170; }
    if (h.panic > 0) { h.panic -= dt; ax += rand(-400, 400); ay += rand(-400, 400); }
    // Fences and furniture
    const edge = 16;
    if (h.x < BOX.l + edge) ax += (BOX.l + edge - h.x) * 9;
    if (h.x > BOX.r - edge) ax -= (h.x - (BOX.r - edge)) * 9;
    if (h.y > BOX.b - edge) ay -= (h.y - (BOX.b - edge)) * 9;
    if (h.y < BOX.t + edge && !(h.x > PEN.l && h.x < PEN.r)) ay += (BOX.t + edge - h.y) * 9;
    props.forEach((p) => {
      const S2 = SOLID[p.kind];
      if (!S2) return;
      const ex = (h.x - p.x) / (S2[0] + 10), ey = (h.y - p.y) / (S2[1] + 9), e = Math.hypot(ex, ey) || 0.01;
      if (e < 1) { ax += (ex / e) * (1 - e) * 700; ay += (ey / e) * (1 - e) * 700; }
    });
    h.vx += ax * s * 2; h.vy += ay * s * 2;
    const k = Math.pow(0.09, s);
    h.vx *= k; h.vy *= k;
    const top = h.panic > 0 ? 120 : h.chick ? 92 : 80 + hard() * 18, v = Math.hypot(h.vx, h.vy);
    if (v > top) { h.vx *= top / v; h.vy *= top / v; }
    let nx = clamp(h.x + h.vx * s, BOX.l, BOX.r), ny = clamp(h.y + h.vy * s, BOX.t, BOX.b);
    // The pen's side fences
    [[PEN.l, -1], [PEN.r, 1]].forEach(([fx, out]) => {
      if (h.y >= PEN.b) return;
      if (Math.abs(nx - fx) < 5 || (h.x - fx) * (nx - fx) < 0) { const side = (h.x - fx) * out >= -1 ? out : -out; nx = fx + side * 5; h.vx = side * 8; }
    });
    if (blocked(nx, h.y, 0)) { nx = h.x; h.vx *= -0.2; }
    if (blocked(nx, ny, 0)) { ny = h.y; h.vy *= -0.2; }
    h.x = nx; h.y = ny;
    if (Math.abs(h.vx) > 6) h.face = Math.sign(h.vx);
    if (inPen(h.x, h.y)) goHome(h);
  }
  function goHome(h) {
    h.home = 1;
    inside++;
    stats.home++;
    chain = chainT > 0 ? chain + 1 : 1;
    chainT = 2600;
    stats.chain = Math.max(stats.chain, chain);
    const pts = (h.chick ? 30 : h.who === "riot" || h.who === "beyonce" ? 80 : 50) + (chain - 1) * 20;
    score += pts;
    if (h.chick) SFX.peep();
    SFX.home(chain);
    popup(chain > 1 ? `+${pts} x${chain}` : `+${pts}`, h.x, h.y - 24, chain > 1 ? "#ffd23f" : "#7dff9d");
    if (inside === total) waveT = 4000;
  }

  function updateDog(dt) {
    const s = dt / 1000;
    let x = keys.r - keys.l, y = keys.d - keys.u;
    if (drag.on) { x += drag.x; y += drag.y; }
    const d = Math.hypot(x, y);
    if (d > 1) { x /= d; y /= d; }
    const k = Math.min(1, s * 11);
    dog.vx += (x * 112 - dog.vx) * k;
    dog.vy += (y * 98 - dog.vy) * k;
    let nx = clamp(dog.x + dog.vx * s, BOX.l, BOX.r), ny = clamp(dog.y + dog.vy * s, BOX.t + 8, BOX.b);
    [PEN.l, PEN.r].forEach((fx) => { if (dog.y < PEN.b && (dog.x - fx) * (nx - fx) < 0) nx = dog.x; });
    if (inPen(nx, ny)) { if (!inPen(nx, dog.y)) ny = dog.y; else nx = dog.x; }    // he's not allowed in the coop. He knows why.
    if (!blocked(nx, dog.y, -2)) dog.x = nx; else dog.vx = 0;
    if (!blocked(dog.x, ny, -2)) dog.y = ny; else dog.vy = 0;
    if (Math.abs(x) > 0.15) dog.face = Math.sign(x);
    dog.walk = d > 0.1 ? dog.walk + dt : 0;
  }

  function updateOthers(dt) {
    const s = dt / 1000;
    if (!coon && (coonT -= dt) <= 0 && timeLeft > 9000) {
      const side = pick([-1, 1]);
      coon = { side, x: side < 0 ? -18 : W + 18, y: rand(130, 215), off: false, t: 0 };
      coonT = lerp(17000, 9000, hard());
      SFX.coon();
      popup("RACCOON! WOOF AT HIM!", W / 2, 120, "#ff8cc6");
    }
    if (coon) {
      coon.t += dt;
      if (coon.off || coon.t > 11000) { coon.off = true; coon.x += coon.side * 170 * s; if (coon.x < -24 || coon.x > W + 24) coon = null; }
      else {
        const out = hens.filter((h) => !h.home);
        const t = out.length ? out.reduce((a, h) => (Math.hypot(h.x - coon.x, h.y - coon.y) < Math.hypot(a.x - coon.x, a.y - coon.y) ? h : a)) : { x: 160, y: 180 };
        const dx = t.x - coon.x, dy = t.y - coon.y, d = Math.hypot(dx, dy) || 1;
        coon.x += (dx / d) * 34 * s; coon.y += (dy / d) * 34 * s;
        coon.face = Math.sign(dx) || 1;
      }
    }
    if (!star && (starT -= dt) <= 0 && timeLeft > 8000) { const p = openSpot(); star = { x: p.x, y: p.y, t: 0 }; starT = 1e9; }
    if (star) {
      star.t += dt;
      if (Math.hypot(star.x - dog.x, star.y - dog.y) < 20) { lullT = 4500; score += 40; SFX.star(); popup("SNOW'S LULLABY", star.x, star.y - 26, "#e9ddff"); burst(star.x, star.y - 10, 16, ["#ffffff", "#e0d4f8", "#ffd23f"], 0.1); star = null; }
      else if (star.t > 10000) star = null;
    }
    if (lullT > 0) lullT -= dt;
    for (let i = kernels.length - 1; i >= 0; i--) {
      const c = kernels[i];
      const eaters = hens.filter((h) => !h.home && Math.hypot(h.x - c.x, h.y - c.y) < 14).length;
      c.t -= dt * (1 + eaters * 0.35);
      if (c.t <= 0) kernels.splice(i, 1);
    }
  }

  function endNight() {
    const out = hens.filter((h) => !h.home).length;
    result = { out, secs: Math.ceil(timeLeft / 1000), bonus: out ? 0 : Math.ceil(timeLeft / 1000) * 5 + night * 50 };
    score += result.bonus;
    popups.length = 0;
    if (out) { lamps -= out; lampT = 1200; SFX.dark(); } else SFX.win();
    setState("night");
  }
  function afterNight() {
    if (lamps <= 0) { lamps = 0; endGame(); }
    else { night++; startNight(); }
  }
  function endGame() {
    if (score > best) { best = score; newBest = score > 0; store.set(BEST_KEY, String(best)); }
    if (stats.woofs === 0) quip = "Not one woof. The neighbors send thanks.";
    else if (stats.woofs > 80) quip = "The whole street knows it's bedtime.";
    else if (stats.chain >= 5) quip = "That last group walked in like a parade.";
    else quip = pick(["Beyonce will go to bed when Beyonce is ready.", "Riot thought the pond was the coop.", "Bojjii would like a pancake for his trouble.", "Yvy carried the rest in. They loved it."]);
    SFX.end();
    setState("over");
    if (score > 0 && window.YvyScores) {
      setTimeout(() => {
        if (state === "over") YvyScores.show({ game: "coop-roundup", score, onPlayAgain: startGame, onClose: () => canvas.focus({ preventScroll: true }) });
      }, 1500);
    }
  }

  function popup(text, x, y, color) { popups.push({ text, x, y, t: 0, color: color || "#fff" }); }
  function burst(x, y, n, colors, speed) {
    for (let i = 0; i < n; i++) {
      const a = rand(0, Math.PI * 2), v = rand(0.03, speed || 0.12);
      bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 0.06, life: 0, max: rand(350, 700), color: pick(colors), size: pick([1, 2, 2, 3]), g: 0.0005 });
    }
  }
  function updateFx(dt) {
    for (let i = bits.length - 1; i >= 0; i--) {
      const b = bits[i];
      b.life += dt;
      b.vy += b.g * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.life >= b.max) bits.splice(i, 1);
    }
    for (let i = popups.length - 1; i >= 0; i--) if ((popups[i].t += dt) > 1100) popups.splice(i, 1);
    if (shakeT > 0) shakeT -= dt;
  }
  function update(dt) {
    stateT += dt;
    if (state === "ready" && stateT > 1500) { setState("play"); SFX.go(); }
    if (state === "play") {
      const before = timeLeft;
      timeLeft -= dt;
      if (timeLeft < 8200 && Math.ceil(before / 1000) !== Math.ceil(timeLeft / 1000)) SFX.tick();
      if (woofCool > 0) woofCool -= dt;
      if (chainT > 0) chainT -= dt;
      updateDog(dt);
      hens.forEach((h) => updateHen(h, dt));
      updateOthers(dt);
      if ((cluckT -= dt) <= 0) { cluckT = rand(900, 2200); if (hens.some((h) => !h.home)) SFX.cluck(); }
      if (inside === total) { if (hens.every((h) => h.gone)) endNight(); }
      else if (timeLeft <= 0) { timeLeft = 0; endNight(); }
    }
    if (state === "night") { hens.forEach((h) => { if (h.home && !h.gone) updateHen(h, dt); }); if (stateT > 3000) afterNight(); }
    if (state === "over" && stateT > 700 && overMenu.hidden) {
      overMenu.hidden = false;
      document.getElementById("again").focus({ preventScroll: true });
    }
    if (woofT > 0) woofT -= dt;
    if (waveT > 0) waveT -= dt;
    if (lampT > 0) lampT -= dt;
    for (let i = rings.length - 1; i >= 0; i--) if ((rings[i].t += dt) > 380) rings.splice(i, 1);
    updateFx(dt);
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
  function sparkles(x, y, rad, now, color) {
    const spin = reduceMotion ? 0 : now / 250;
    ctx.fillStyle = color || "#fff6c2";
    for (let i = 0; i < 4; i++) {
      const a = spin + (i * Math.PI) / 2;
      const sx = Math.round(x + Math.cos(a) * rad), sy = Math.round(y + Math.sin(a) * rad * 0.8);
      ctx.fillRect(sx - 1, sy - 2, 2, 4); ctx.fillRect(sx - 2, sy - 1, 4, 2);
    }
  }
  function bar(x, y, w, h, k, color, back) {
    ctx.fillStyle = INK; ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
    ctx.fillStyle = back; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = color; ctx.fillRect(x, y, Math.round(w * clamp(k, 0, 1)), h);
  }
  // The yard never changes, so it's painted once and stamped each frame
  const YARD = (() => {
    const c = document.createElement("canvas");
    c.width = W * K;
    c.height = H * K;
    const g = c.getContext("2d");
    g.setTransform(K, 0, 0, K, 0, 0);
    const r = (x, y, w, h, color) => { g.fillStyle = color; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
    const oval = (cx, cy, rx, ry, color) => { g.fillStyle = color; for (let y = Math.floor(cy - ry); y <= cy + ry; y++) { const dy = (y + 0.5 - cy) / ry; if (dy * dy > 1) continue; const half = Math.sqrt(1 - dy * dy) * rx; g.fillRect(Math.round(cx - half), y, Math.round(cx + half) - Math.round(cx - half), 1); } };
    let seed = 21;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    // Sunset
    ["#6a5cc4", "#8a6cd0", "#b07ad6", "#d98acc", "#f7a0b8", "#ffb89a"].forEach((col, i) => r(0, i ? 20 + i * 7 : 0, W, i ? 8 : 28, col));
    oval(262, 60, 18, 18, "#ffd08a"); oval(262, 60, 15, 15, "#ffe2a0");
    oval(40, 66, 70, 18, "#6a4f9c"); oval(290, 70, 80, 18, "#6a4f9c"); oval(170, 70, 90, 12, "#7a5cac");
    [[14, 54, 16], [52, 58, 13], [92, 58, 12], [232, 58, 12], [286, 56, 15], [312, 54, 14]].forEach(([x, y, s]) => { oval(x, y, s, s * 0.8, "#4f5a8c"); oval(x - s * 0.3, y - s * 0.3, s * 0.5, s * 0.35, "#62709c"); });
    // Back fence
    for (let x = -2; x < W; x += 13) { r(x, 56, 10, 22, "#c9a88a"); r(x + 1, 54, 8, 2, "#c9a88a"); r(x + 3, 52, 4, 2, "#c9a88a"); r(x, 56, 2, 22, "#e0c4a4"); r(x + 8, 55, 2, 23, "#a8846a"); }
    r(0, 60, W, 2, "#a8846a"); r(0, 72, W, 2, "#a8846a");
    // Grass
    r(0, 76, W, H - 76, "#7fb86a"); for (let y = 78; y < H; y += 22) r(0, y, W, 11, "#88c272");
    for (let i = 0; i < 360; i++) { const x = Math.floor(rnd() * W), y = 80 + Math.floor(rnd() * 156); r(x, y, 1, 3, i % 2 ? "#6aa556" : "#a2d88a"); if (i % 3 === 0) r(x + 2, y + 1, 1, 2, "#6aa556"); }
    [[24, 100, "#ff8cc6"], [60, 226, "#fff8e4"], [100, 190, "#ffd23f"], [226, 206, "#ff8cc6"], [298, 110, "#fff8e4"], [280, 228, "#ffd23f"], [40, 146, "#c9b8f2"], [200, 226, "#fff8e4"], [140, 140, "#ff8cc6"], [250, 110, "#c9b8f2"]].forEach(([x, y, col]) => { r(x - 1, y, 3, 1, col); r(x, y - 1, 1, 3, col); r(x, y, 1, 1, "#ff8a1e"); });
    // Straw pen in front of the coop, with picket sides
    oval(160, 93, 50, 17, "#c9a86a"); oval(160, 93, 47, 15, "#e0c488"); r(PEN.l + 2, 78, PEN.r - PEN.l - 4, 18, "#e0c488");
    for (let i = 0; i < 90; i++) r(PEN.l + 4 + rnd() * (PEN.r - PEN.l - 14), 80 + rnd() * 24, 5, 1, i % 2 ? "#f2e0b0" : "#c4a258");
    // The coop
    r(126, 34, 68, 44, "#e8604f"); for (let y = 38; y < 78; y += 6) r(126, y, 68, 1, "#c9483a"); r(126, 34, 3, 44, "#fff0e0"); r(191, 34, 3, 44, "#e0d0c0");
    for (let i = 0; i < 18; i++) r(116 + i * 2.4, 36 - i, 88 - i * 4.8, 1, i % 5 === 0 ? "#5a48a0" : "#7a66c4"); r(114, 35, 92, 3, "#fff0e0");
    oval(140, 52, 7, 7, "#fff0e0"); oval(140, 52, 5.4, 5.4, "#ffe27a"); r(139, 46, 2, 12, "#fff0e0"); r(134, 51, 12, 2, "#fff0e0"); oval(180, 52, 7, 7, "#fff0e0"); oval(180, 52, 5.4, 5.4, "#ffe27a"); r(179, 46, 2, 12, "#fff0e0"); r(174, 51, 12, 2, "#fff0e0");
    oval(160, 60, 10, 10, "#fff0e0"); r(150, 60, 20, 18, "#fff0e0"); oval(160, 60, 8, 8, "#ffd98a"); r(152, 60, 16, 18, "#ffd98a"); r(152, 70, 16, 8, "#e0b05a"); r(156, 64, 8, 2, "#fff0b8");
    r(146, 40, 28, 8, "#fff0e0"); g.fillStyle = INK; g.font = '5px "Press Start 2P", monospace'; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("ZZZ", 160.5, 44.5);
    for (let i = 0; i < 12; i++) r(152 - i * 0.7, 78 + i, 16 + i * 1.4, 1, i % 3 === 0 ? "#8f5f38" : "#c98f5e");
    return c;
  })();
  const PICKET = pix(10, 34, ({ r }) => { r(1, 4, 7, 30, "#f6e6d0"); r(2, 2, 5, 2, "#f6e6d0"); r(3, 0, 3, 2, "#f6e6d0"); r(1, 4, 2, 30, "#ffffff"); r(6, 3, 2, 31, "#d0b89c"); });

  function drawHen(h, now) {
    if (h.gone) return;
    const moving = Math.hypot(h.vx, h.vy) > 14 || h.home;
    const hop = moving && !reduceMotion ? Math.floor(h.walk / 90) % 2 : 0;
    shadow(h.x, h.y + 1, h.chick ? 4 : 8, 0.3);
    ctx.save();
    if (h.home && h.y < 86) ctx.globalAlpha = clamp((h.y - 76) / 10, 0.2, 1);
    if (h.chick) sprite(CHICK[hop], h.x - 7, h.y - 13 - hop, 1, h.face > 0);
    else {
      const set = HEN[h.who], fast = Math.hypot(h.vx, h.vy) > 62;
      const img = h.panic > 0 ? (Math.floor(now / 70) % 2 ? set.up : set.down) : fast && !reduceMotion ? (Math.floor(now / 80) % 2 ? set.down : set.sit) : set.sit;
      const peck = (h.snack > 0 || kernels.some((c) => Math.hypot(c.x - h.x, c.y - h.y) < 16)) && !reduceMotion ? Math.floor(now / 160 + h.x) % 2 : 0;
      const w = 24, hh = 24;
      ctx.translate(Math.round(h.x), Math.round(h.y) - hop + peck);
      if (h.face > 0) ctx.scale(-1, 1);
      ctx.drawImage(img, -w / 2, -hh + 2, w, hh);
    }
    ctx.restore();
    if (h.sass > 1400) text("!", h.x + 10, h.y - 26, { size: 8, color: "#ffd23f" });
    if (lullT > 0 && !h.home && (reduceMotion || Math.floor(now / 300 + h.x) % 2)) text("z", h.x + 8, h.y - 24, { size: 6, color: "#e9ddff" });
  }
  function drawDog(now) {
    const step = dog.walk > 0 && !reduceMotion ? Math.floor(dog.walk / 95) % 2 : 0;
    const img = woofT > 0 ? BOJ[2] : BOJ[step];
    shadow(dog.x, dog.y + 1, 13, 0.35);
    ctx.save();
    ctx.translate(Math.round(dog.x), Math.round(dog.y) + 2 - step);
    ctx.scale(dog.face, 1);
    const k = 0.76, pop = woofT > 200 ? 1.1 : 1;
    ctx.drawImage(img, -25 * k * pop, -47 * k * pop, 50 * k * pop, 48 * k * pop);
    ctx.restore();
    if (woofCool > 0) bar(dog.x - 9, dog.y - 40, 18, 2, 1 - woofCool / 1100, "#ffffff", "#4a3a72");
  }
  function drawScene(now) {
    ctx.drawImage(YARD, 0, 0, W, H);
    props.filter((p) => p.kind === "kale" || p.kind === "pond").forEach((p) => centered(IMG[p.kind], p.x, p.y));
    kernels.forEach((c) => { for (let i = 0; i < 9; i++) sprite(IMG.corn, c.x - 12 + ((i * 7) % 22), c.y - 6 + ((i * 5) % 11)); });
    const things = hens.map((h) => [h.y, () => drawHen(h, now)]);
    things.push([dog.y, () => drawDog(now)]);
    props.forEach((p) => { if (p.kind === "hay" || p.kind === "bush") things.push([p.y + 8, () => { shadow(p.x, p.y + 10, 19, 0.3); sprite(IMG[p.kind], p.x - 19, p.y - 16); }]); });
    things.push([98, () => { const wave = waveT > 0 && !reduceMotion && Math.floor(now / 200) % 2; shadow(228, 97, 9, 0.3); sprite(YVY[wave ? 1 : 0], 212, 55 - (waveT > 0 && !reduceMotion ? Math.abs(Math.round(Math.sin(now / 120) * 3)) : 0)); }]);
    [PEN.l, PEN.r].forEach((x) => [84, 94, 104].forEach((y) => things.push([y, () => sprite(PICKET, x - 5, y - 24)])));
    if (coon) things.push([coon.y, () => { shadow(coon.x, coon.y + 1, 11, 0.3); sprite(COON[reduceMotion ? 0 : Math.floor(now / (coon.off ? 70 : 140)) % 2], coon.x - 18, coon.y - 26, 1, coon.off ? coon.side < 0 : coon.face < 0); }]);
    if (star) things.push([star.y, () => { const b = reduceMotion ? 0 : Math.round(Math.sin(now / 250) * 3); if (star.t > 8000 && !reduceMotion && Math.floor(star.t / 120) % 2) return; ctx.fillStyle = "rgba(255,255,255,.25)"; ctx.beginPath(); ctx.arc(star.x, star.y - 14 + b, 18, 0, Math.PI * 2); ctx.fill(); centered(IMG.star, star.x, star.y - 14 + b); sparkles(star.x, star.y - 14 + b, 19, now, "#ffffff"); }]);
    things.sort((a, b) => a[0] - b[0]).forEach((t) => t[1]());
    rings.forEach((q) => { const k = q.t / 380; ctx.globalAlpha = 1 - k; ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(q.x, q.y, q.r * (0.2 + k * 0.8), q.r * 0.75 * (0.2 + k * 0.8), 0, 0, Math.PI * 2); ctx.stroke(); ctx.globalAlpha = 1; });
    // Night comes in
    const k = 1 - timeLeft / nightMs;
    const dark = clamp((k - 0.25) / 0.75, 0, 1);
    if (dark > 0) {
      ctx.fillStyle = `rgba(30, 20, 78, ${dark * 0.56})`;
      ctx.fillRect(0, 20, W, H - 20);
      // Warm light from the coop, the lantern and a few fireflies
      const glow = (x, y, rad, a) => { const gr = ctx.createRadialGradient(x, y, 2, x, y, rad); gr.addColorStop(0, `rgba(255, 220, 130, ${a * dark})`); gr.addColorStop(1, "rgba(255, 220, 130, 0)"); ctx.fillStyle = gr; ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2); };
      glow(160, 78, 62, 0.6); glow(217, 94, 34, 0.5); glow(dog.x, dog.y - 14, 40, 0.28);
      ctx.fillStyle = `rgba(255, 246, 194, ${dark})`;
      [[16, 30], [50, 38], [84, 28], [108, 40], [214, 30], [240, 40], [276, 28], [304, 38]].forEach(([x, y], i) => { if (reduceMotion || Math.floor(now / 500 + i) % 4) { ctx.fillRect(x, y - 1, 1, 3); ctx.fillRect(x - 1, y, 3, 1); } });
      if (!reduceMotion) for (let i = 0; i < 9; i++) { const t = now / 1000 + i * 1.7, x = 30 + ((i * 67) % 260) + Math.sin(t * 0.7 + i) * 14, y = 110 + ((i * 41) % 110) + Math.cos(t * 0.9) * 9; ctx.globalAlpha = dark * (0.5 + Math.sin(t * 3) * 0.5); ctx.fillStyle = "#e6ff8a"; ctx.fillRect(Math.round(x), Math.round(y), 2, 2); ctx.globalAlpha = 1; }
    }
    if (lullT > 0) { ctx.fillStyle = "rgba(220, 205, 255, .16)"; ctx.fillRect(0, 20, W, H - 20); text("SNOW'S LULLABY", W / 2, 116, { size: 6, color: "#e9ddff" }); }
  }

  function drawFx() {
    bits.forEach((p) => {
      ctx.globalAlpha = 1 - p.life / p.max;
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
    });
    ctx.globalAlpha = 1;
    popups.forEach((p) => {
      ctx.globalAlpha = Math.min(1, 2 - (p.t / 1100) * 2);
      ctx.font = '8px "Press Start 2P", monospace';
      const half = ctx.measureText(p.text).width / 2 + 3; // keep text on screen near the edges
      text(p.text, Math.min(W - half, Math.max(half, p.x)), Math.max(30, p.y - (p.t / 1100) * 16), { size: 8, color: p.color });
    });
    ctx.globalAlpha = 1;
  }
  function drawPaused() {
    ctx.fillStyle = "rgba(43, 26, 82, .55)";
    ctx.fillRect(0, 20, W, H - 20);
    text("Paused", W / 2, H / 2 - 12, { font: "logo", size: 40, color: "#fff8e4", outline: INK, ow: 6 });
    text(touch ? "TAP TO KEEP GOING" : "CLICK OR SPACE TO KEEP GOING", W / 2, H / 2 + 22, { size: 6 });
  }
  function drawHud(now) {
    ctx.fillStyle = "rgba(43, 26, 82, .94)";
    ctx.fillRect(0, 0, W, 20);
    ctx.fillStyle = "#ff8cc6";
    ctx.fillRect(0, 20, W, 2);
    text(String(score), 6, 10, { align: "left", size: 8, outline: false });
    const k = clamp(1 - timeLeft / nightMs, 0, 1), late = timeLeft < 10000 && (reduceMotion || Math.floor(now / 200) % 2);
    bar(78, 13, 82, 3, k, late ? "#ff5a6e" : "#4a3a9c", "#ffb89a");
    const sx = Math.round(78 + 82 * k);
    ctx.fillStyle = k > 0.75 ? "#fff6c2" : "#ffd23f"; ctx.fillRect(sx - 3, 12, 7, 5); ctx.fillRect(sx - 2, 11, 5, 7);
    text(`NIGHT ${night}`, 119, 6, { size: 5, outline: false, color: "#fff8e4" });
    ctx.drawImage(HEN.waffles.sit, 168, 1, 18, 18);
    text(`${inside}/${total}`, 202, 10, { size: 7, outline: false, color: inside === total ? "#7dff9d" : "#ffd23f" });
    sprite(IMG.cob, 221, 3); text(String(corn), 242, 10, { size: 7, outline: false, color: corn ? "#fff" : "#8a84a3" });
    for (let i = 0; i < LAMPS; i++) { const hot = lampT > 0 && !reduceMotion && Math.floor(now / 90) % 2; sprite(i < lamps ? IMG.lamp : IMG.lampOff, 260 + i * 14, 4 + (hot ? -1 : 0)); }
  }

  function drawTitle(now) {
    panel(14, 28, 292, 206);
    text("Coop Roundup", W / 2, 52, { font: "logo", size: 38, color: "#ffb62e", outline: INK, ow: 5 });
    text("It's bedtime! Nobody told the hens.", W / 2, 76, { size: 7, color: "#d4377f", outline: false });
    const rows = [
      [BOJ[0], "HERD THEM INTO THE COOP", 0.44],
      [BOJ[2], "WOOF = SCOOT (NOT TOO CLOSE!)", 0.44],
      [IMG.cob, "CORN BRINGS THEM OVER", 1.1],
      [COON[0], "WOOF AT THE RACCOON", 0.5],
      [IMG.star, "SNOW'S STAR CALMS EVERYONE", 0.7],
    ];
    rows.forEach(([img, label, s], i) => { const y = 95 + i * 18; centered(img, 40, y, s); text(label, 60, y, { size: 6, align: "left", color: INK, outline: false }); });
    if (best) text(`BEST ${best}`, 296, 40, { size: 5, align: "right", color: "#7d5ad4", outline: false });
    const b = reduceMotion ? 0 : Math.floor(now / 220) % 2;
    sprite(HEN.riot.sit, 258, 92 - b, 1); sprite(HEN.beyonce.sit, 262, 128 - (1 - b), 1); sprite(CHICK[b], 250, 154);
    sprite(BOJ[b], 34, 180, 1); sprite(HEN.waffles.down, 214, 190 - b, 1, true); sprite(HEN.pepper.sit, 248, 192 + b, 1, true);
  }
  function drawNight() {
    ctx.fillStyle = "rgba(43, 26, 82, .5)";
    ctx.fillRect(0, 22, W, H - 22);
    const r = result;
    text(r.out ? "Lights out!" : "All tucked in!", W / 2, 84, { font: "logo", size: 38, color: "#ffd23f", outline: INK, ow: 6 });
    text(`${inside} OF ${total} IN BED`, W / 2, 116, { size: 9 });
    if (r.out) { text(`Yvy carried in ${r.out}.  -${r.out} ${r.out > 1 ? "LANTERNS" : "LANTERN"}`, W / 2, 138, { size: 6, color: "#ff8c9a" }); }
    else { text(`${r.secs} SECONDS TO SPARE`, W / 2, 136, { size: 7, color: "#7cc6ff" }); text(`BONUS +${r.bonus}`, W / 2, 154, { size: 8, color: "#7dff9d" }); }
    const hint = { 1: "Next: Beyonce joins the party", 2: "Next: there are chicks!", 3: "Next: something's in the bushes" }[night];
    if (hint && lamps > 0) text(hint, W / 2, 176, { size: 6, color: "#ffc2df" });
  }
  function drawOver(now) {
    panel(26, 34, 268, 198);
    text("Good night!", W / 2, 58, { font: "logo", size: 34, color: "#ffa31a", outline: INK, ow: 5 });
    text(`SCORE ${score}`, W / 2, 84, { size: 10, color: INK, outline: false });
    if (newBest) { if (reduceMotion || Math.floor(now / 300) % 2 === 0) text("NEW BEST!", W / 2, 99, { size: 7, color: "#ff5a3c", outline: false }); }
    else text(`BEST ${best}`, W / 2, 99, { size: 7, color: "#7d5ad4", outline: false });
    text(`NIGHT ${night}   TUCKED IN ${stats.home}`, W / 2, 117, { size: 7, color: INK, outline: false });
    text(`WOOFS ${stats.woofs}   BEST PARADE x${Math.max(1, stats.chain)}`, W / 2, 130, { size: 7, color: INK, outline: false });
    text(quip, W / 2, 146, { size: 5, color: "#7d5ad4", outline: false });
    text(`RANK: ${rankFor(score).toUpperCase()}`, W / 2, 161, { size: 7, color: "#ff5a3c", outline: false });
    sprite(BOJ[2], 40, 172); sprite(HEN.riot.sit, 226, 184); sprite(HEN.beyonce.sit, 250, 184);
  }

  function draw(now) {
    ctx.setTransform(K, 0, 0, K, 0, 0);
    ctx.imageSmoothingEnabled = false;
    if (state === "title") { ctx.drawImage(YARD, 0, 0, W, H); drawTitle(now); return; }
    if (shakeT > 0) ctx.translate(Math.round(rand(-2, 2)), Math.round(rand(-2, 2)));
    drawScene(now);
    drawFx();
    drawHud(now);
    if (state === "ready") {
      text(stateT < 1050 ? `Night ${night}` : "GO!", W / 2, 124, { font: "logo", size: 42, color: "#ffd23f", outline: INK, ow: 6 });
      if (stateT < 1050) text(`${total} ${total === 1 ? "BIRD" : "BIRDS"} TO TUCK IN`, W / 2, 156, { size: 7 });
    } else if (state === "night") drawNight();
    else if (state === "paused") drawPaused();
    else if (state === "over") drawOver(now);
  }

  /* ---------- Input ---------- */
  function releaseAll() {
    Object.keys(keys).forEach((k) => { keys[k] = 0; });
    endDrag();
    padWoof.classList.remove("is-down");
    padCorn.classList.remove("is-down");
  }
  function pause() {
    if (!playing()) return;
    pausedFrom = state;
    pausedT = stateT;
    setState("paused");
  }
  function resume() { if (state === "paused") { setState(pausedFrom); stateT = pausedT; } }

  const scoresOpen = () => Boolean(window.YvyScores && YvyScores.isOpen());
  pauseBtn.addEventListener("click", () => { pause(); canvas.focus({ preventScroll: true }); });
  document.addEventListener("visibilitychange", () => { if (document.hidden) pause(); });
  window.addEventListener("blur", pause);
  function primary() {
    if (scoresOpen()) return;
    if (state === "paused") resume();
    else if (state === "over" && stateT > 900) startGame();
  }
  document.getElementById("start").addEventListener("click", startGame);
  document.getElementById("again").addEventListener("click", startGame);

  // Touch: a little joystick at the bottom left, and anywhere in the yard works as one too
  let dragId = null, dragAt = { x: 0, y: 0 };
  function moveDrag(e) {
    const reach = Math.max(18, canvas.clientWidth * 0.07);
    const dx = (e.clientX - dragAt.x) / reach, dy = (e.clientY - dragAt.y) / reach, d = Math.hypot(dx, dy);
    drag.x = d > 1 ? dx / d : Math.abs(dx) < 0.15 ? 0 : dx;
    drag.y = d > 1 ? dy / d : Math.abs(dy) < 0.15 ? 0 : dy;
    knob.style.transform = `translate(${drag.x * 60}%, ${drag.y * 60}%)`;
  }
  function startDrag(e, x, y, el) {
    dragId = e.pointerId;
    dragAt = { x, y };
    drag.on = true;
    try { el.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    moveDrag(e);
  }
  function endDrag() { dragId = null; drag.on = false; drag.x = drag.y = 0; knob.style.transform = ""; }
  stick.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    const r = stick.getBoundingClientRect();
    startDrag(e, r.left + r.width / 2, r.top + r.height / 2, stick);
  });
  [stick, canvas].forEach((el) => {
    el.addEventListener("pointermove", (e) => { if (e.pointerId === dragId) moveDrag(e); });
    ["pointerup", "pointercancel"].forEach((t) => el.addEventListener(t, (e) => { if (e.pointerId === dragId) endDrag(); }));
  });
  canvas.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    canvas.focus({ preventScroll: true });
    if (e.pointerType === "touch" && !touch) { touch = true; if (playing()) pad.hidden = false; }
    if (!playing()) { primary(); return; }
    if (dragId === null) startDrag(e, e.clientX, e.clientY, canvas);
  });
  [[padWoof, woof], [padCorn, tossCorn]].forEach(([el, fn]) => {
    el.addEventListener("pointerdown", (e) => { e.preventDefault(); el.classList.add("is-down"); fn(); });
    ["pointerup", "pointercancel", "pointerleave"].forEach((t) => el.addEventListener(t, () => el.classList.remove("is-down")));
  });
  pad.addEventListener("contextmenu", (e) => e.preventDefault());

  const MOVES = { a: "l", d: "r", w: "u", s: "d", arrowleft: "l", arrowright: "r", arrowup: "u", arrowdown: "d" };
  window.addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.key === "Tab") return;
    if (scoresOpen()) return; // typing initials
    if (e.target.tagName === "BUTTON" && (e.key === " " || e.key === "Enter")) return; // let buttons work
    const key = e.key.toLowerCase();
    let handled = true;
    if (playing() && MOVES[key]) keys[MOVES[key]] = 1;
    else if (key === " " && playing()) { if (!e.repeat) woof(); }
    else if ((key === "c" || key === "x" || key === "shift") && playing()) { if (!e.repeat) tossCorn(); }
    else if (key === " " || key === "enter") { if (!e.repeat) primary(); }
    else if (key === "m") setMuted(!muted);
    else if (key === "p") (state === "paused" ? resume() : pause());
    else if (key === "escape") {
      if (playing()) pause();
      else if (embedded) { try { window.parent.postMessage({ yvyArcade: "close" }, location.origin); } catch (err) { /* ignore */ } }
    } else handled = false;
    if (handled) e.preventDefault();
  });
  window.addEventListener("keyup", (e) => { const m = MOVES[e.key.toLowerCase()]; if (m) keys[m] = 0; });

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
