/*
 * 🪶 Riot's Big Day: a YvyGrounds arcade game.
 * Riot has a list: breakfast, a drink, a dust bath, passion fruit off the vine
 * and as many veggie-bed noms as she can get away with. Beyonce has other
 * plans. Hide in the bushes, hop in a bed (Beyonce won't get her feet dirty),
 * or stick by Yvy, but get out of the veggies before anybody sees.
 *
 * Plain canvas, no libraries. Everything is drawn on a 320x240 "pixel" grid
 * and scaled up K times so it stays crisp.
 */
(function () {
  "use strict";

  const W = 320, H = 240, K = 3, TOP = 24;
  const WW = 640, WH = 452;                       // the garden is bigger than the screen
  const FEATHERS = 4;
  const BEST_KEY = "yvy-riotday-best";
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
  const padPeck = document.getElementById("padPeck");
  const padDash = document.getElementById("padDash");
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
  /* ---------- Riot, and Beyonce (facing left) ---------- */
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
  /* ---------- People: [front, back] x [stand, step, step] (facing right) ---------- */
  const person = (o) => ["front", "back"].map((way) => [0, 1, 2].map((n) => pix(34, 48, ({ r, oval, line, tri }) => {
    const back = way === "back", S = o.skin, SD = o.skinD, HR = o.hair;
    if (o.long) { oval(16, 22, 9, 10, HR); line(9, 20, 9, 30, 3, HR); line(23, 20, 23, 29, 3, HR); }
    const a = n === 1 ? 2 : 0, b = n === 2 ? 2 : 0;
    r(11, 36, 5, 7 - a, o.leg); r(18, 36, 5, 7 - b, o.legD);
    r(10, 42 - a, 6, 4, o.boot); r(18, 42 - b, 6, 4, o.bootD); r(10, 45 - a, 7, 2, o.bootD); r(18, 45 - b, 7, 2, o.bootD);
    oval(17, 32, 7.4, 7, o.top); r(10, 31, 3, 6, o.topD); r(12, 31, 11, 7, o.leg); r(12, 37, 11, 1, o.legD); r(12, 26, 3, 6, o.leg); r(20, 26, 3, 6, o.legD);
    if (!back) { r(15, 32, 5, 3, o.legD); r(12, 29, 2, 2, "#ffd23f"); r(20, 29, 2, 2, "#ffd23f"); }
    line(10, 30, 8, 36 - (n === 1 ? 1 : 0), 4, SD); line(23, 29, 26, 35 - (n === 2 ? 1 : 0), 4, S); r(22, 26, 4, 4, o.top); r(8, 26, 4, 4, o.topD);
    if (back) { oval(17, 17, 9, 8.6, HR); line(12, 18, 12, 26, 1, o.hairL); line(20, 17, 21, 26, 1, o.hairL); }
    else {
      oval(17, 17, 9, 8.4, HR); oval(18, 18, 7.6, 7, S); oval(18, 21, 5, 3.8, S); tri([[10, 11], [18, 11], [10, 20]], HR); tri([[18, 11], [26, 11], [26, 17]], HR); if (o.long) { r(9, 15, 2, 8, HR); r(25, 15, 1, 7, HR); }
      [[14], [21]].forEach(([x]) => { r(x, 16, 2, 4, "#ffffff"); r(x, 17, 2, 3, o.eye); r(x + 1, 17, 1, 1, "#ffffff"); r(x, 15, 3, 1, "#26150f"); });
      r(12, 20, 2, 1, "#f59aa0"); r(22, 20, 2, 1, "#f59aa0"); r(18, 19, 1, 2, SD); r(16, 22, 5, 1, "#b03a56"); r(17, 23, 3, 1, "#d96a82");
      if (o.glasses) { r(13, 15, 5, 1, "#2b1a52"); r(20, 15, 5, 1, "#2b1a52"); r(13, 20, 5, 1, "#2b1a52"); r(20, 20, 5, 1, "#2b1a52"); r(18, 17, 2, 1, "#2b1a52"); }
    }
    oval(17, 11, 14, 3.8, o.hatD); oval(17, 10, 13.4, 3.2, o.hat); oval(17, 6, 8, 5.2, o.hat); r(10, 8, 15, 2, o.band); r(13, 2, 7, 1, "rgba(255,255,255,.5)");
    if (o.daisy && !back) { r(21, 5, 3, 3, "#ffffff"); r(20, 6, 5, 1, "#ffffff"); r(22, 4, 1, 5, "#ffffff"); r(22, 6, 1, 1, "#ffb62e"); }
    if (o.can && !back) { r(25, 35, 7, 7, "#3fb8b0"); r(25, 35, 2, 7, "#8ae8dc"); line(31, 37, 33, 33, 1, "#2a8f90"); }
  })));
  const PEOPLE = {
    yvy: person({ skin: "#f2c09c", skinD: "#dc9c78", hair: "#3a2319", hairL: "#6b4330", eye: "#4a6f9c", long: true, top: "#ff8cc6", topD: "#e0609c", leg: "#6f8fd8", legD: "#5470b6", boot: "#ffd23f", bootD: "#e0a52a", hat: "#f2d489", hatD: "#d9b25a", band: "#ff6fae", daisy: true }),
    fern: person({ skin: "#a8704a", skinD: "#8a5838", hair: "#241814", hairL: "#4a342a", eye: "#3a2419", long: false, top: "#7de0a8", topD: "#4fb880", leg: "#8a6a4a", legD: "#6f5238", boot: "#e8604f", bootD: "#b8402f", hat: "#c9e8a0", hatD: "#9cc474", band: "#7d5ad4", glasses: true, can: true }),
    basil: person({ skin: "#ffd9b8", skinD: "#e8b490", hair: "#c9743a", hairL: "#e89a5c", eye: "#3f8f4a", long: true, top: "#ffd23f", topD: "#e0a52a", leg: "#5a7a5a", legD: "#456245", boot: "#7cc6ff", bootD: "#4a94d0", hat: "#ffb3d9", hatD: "#e088b8", band: "#fff8e4", can: true }),
    sage: person({ skin: "#d8a07a", skinD: "#b8805c", hair: "#d9d4e4", hairL: "#ffffff", eye: "#5a4a86", long: false, top: "#c9b8f2", topD: "#a08ee0", leg: "#4a5a8a", legD: "#38466e", boot: "#6fc46a", bootD: "#4f9a4a", hat: "#f0e2c0", hatD: "#d0bc90", band: "#e8352e", glasses: true }),
  };

  /* ---------- Things in the garden ---------- */
  const IMG = {
    feeder: pix(30, 34, ({ r, oval }) => { oval(15, 30, 14, 4, "#b0211a"); oval(15, 28, 14, 4, "#e8352e"); oval(15, 27, 11, 2.6, "#e0c488"); r(8, 8, 14, 19, "#f2dcae"); r(8, 8, 3, 19, "#fff0d0"); r(19, 8, 3, 19, "#d0b480"); r(6, 5, 18, 4, "#e8352e"); r(12, 2, 6, 3, "#b0211a"); for (let i = 0; i < 10; i++) r(10 + ((i * 5) % 10), 12 + ((i * 7) % 13), 2, 1, "#c98f3a"); }),
    water: pix(30, 32, ({ r, oval }) => { oval(15, 28, 14, 4, "#3f74b8"); oval(15, 26, 14, 4, "#6fa8e8"); oval(15, 25.5, 11, 2.6, "#d6f0ff"); r(8, 6, 14, 19, "#bfe6ff"); r(8, 6, 3, 19, "#ffffff"); r(8, 12, 14, 12, "#7cc6ff"); r(8, 12, 3, 12, "#d6f0ff"); r(7, 3, 16, 4, "#4a8ad0"); }),
    sand: pix(84, 44, ({ oval, r }) => { oval(42, 24, 41, 19, "#a8845a"); oval(42, 23, 39, 17, "#d9bc88"); oval(42, 24, 34, 13, "#e8d0a0"); for (let i = 0; i < 40; i++) r(14 + ((i * 23) % 56), 12 + ((i * 11) % 24), 3, 1, i % 2 ? "#c9a86c" : "#f6e6c2"); [[6, 14], [16, 6], [66, 6], [78, 16], [72, 36], [10, 34], [40, 41]].forEach(([x, y]) => oval(x, y, 5, 4, "#b9b4cc")); }),
    bush: pix(50, 40, ({ oval, r }) => { oval(25, 30, 24, 9, "#2a6a3e"); oval(13, 24, 12, 10, "#37844c"); oval(36, 23, 13, 11, "#37844c"); oval(24, 16, 13, 12, "#439a5a"); oval(20, 12, 6, 4, "#5cb472"); oval(37, 18, 5, 3, "#5cb472"); [[10, 22], [30, 12], [40, 26], [22, 26], [16, 32], [33, 33]].forEach(([x, y]) => { r(x - 1, y, 3, 1, "#ff8cc6"); r(x, y - 1, 1, 3, "#ff8cc6"); r(x, y, 1, 1, "#ffd23f"); }); }),
    tree: pix(60, 70, ({ oval, r }) => { r(26, 40, 9, 28, "#8a5a38"); r(26, 40, 3, 28, "#a8714a"); oval(30, 66, 11, 3, "#6f452a"); oval(30, 24, 26, 20, "#3f8f5a"); oval(16, 34, 14, 11, "#3f8f5a"); oval(45, 33, 14, 12, "#3f8f5a"); oval(24, 17, 15, 10, "#58ac70"); oval(42, 26, 9, 6, "#58ac70"); oval(20, 12, 7, 4, "#78c88a"); [[18, 30], [38, 18], [46, 36], [28, 34]].forEach(([x, y]) => { oval(x, y, 3, 3, "#ff9a3c"); r(x - 1, y - 1, 1, 1, "#fff"); }); }),
    fruit: pix(11, 12, ({ oval, r }) => { oval(5.5, 6.5, 5, 5.2, "#4a1f5a"); oval(5, 6, 4, 4.2, "#7a3a8f"); oval(4, 4.6, 1.6, 1.4, "#b07ac4"); r(5, 0, 1, 2, "#4fa64a"); }),
    drop: pix(9, 11, ({ r }) => { r(4, 0, 1, 2, "#7cc6ff"); r(3, 2, 3, 2, "#7cc6ff"); r(2, 4, 5, 2, "#4a9cf0"); r(1, 6, 7, 3, "#4a9cf0"); r(2, 9, 5, 1, "#4a9cf0"); r(3, 5, 1, 3, "#fff"); }),
    seed: pix(11, 10, ({ oval, r }) => { oval(5.5, 7, 5, 3, "#e8352e"); oval(5.5, 5.5, 4.4, 2.4, "#e0c488"); r(3, 4, 2, 1, "#c98f3a"); r(6, 5, 2, 1, "#c98f3a"); }),
    dust: pix(12, 10, ({ oval, r }) => { oval(6, 6, 5.6, 3.6, "#d9bc88"); oval(6, 5.4, 4.4, 2.4, "#f2e2b8"); r(2, 2, 1, 1, "#d9bc88"); r(9, 1, 1, 1, "#d9bc88"); }),
    leaf: pix(11, 11, ({ oval, line }) => { oval(5.5, 5, 5, 4.4, "#2f8a3a"); oval(5, 4.4, 3.8, 3, "#6fc45a"); line(5, 2, 5, 10, 1, "#c2f2a4"); }),
    feather: pix(8, 13, ({ oval, line }) => { oval(4, 5, 3.2, 5, "#fbeed6"); oval(3.4, 4.4, 1.8, 3.4, "#ffffff"); line(4, 2, 4, 12, 1, "#c99a62"); }),
    plucked: pix(8, 13, ({ oval, line }) => { oval(4, 5, 3.2, 5, "#4a3a72"); line(4, 2, 4, 12, 1, "#5a4a86"); }),
    coop: pix(96, 84, ({ r, oval, tri }) => { r(12, 34, 72, 46, "#e8604f"); for (let y = 38; y < 80; y += 7) r(12, y, 72, 1, "#c9483a"); r(12, 34, 3, 46, "#fff0e0"); r(81, 34, 3, 46, "#e0d0c0"); tri([[2, 37], [48, 4], [94, 37]], "#7a66c4"); tri([[10, 33], [48, 6], [56, 12]], "#9a86e0"); r(2, 35, 92, 3, "#fff0e0"); oval(30, 54, 8, 8, "#fff0e0"); oval(30, 54, 6, 6, "#7cc6ff"); oval(66, 54, 8, 8, "#fff0e0"); oval(66, 54, 6, 6, "#7cc6ff"); r(40, 58, 16, 22, "#fff0e0"); r(42, 60, 12, 20, "#5a3018"); for (let i = 0; i < 4; i++) r(40, 80 + i, 16, 1, "#c98f5e"); r(34, 22, 28, 9, "#fff0e0"); r(38, 25, 4, 3, "#ff5a8a"); r(46, 25, 4, 3, "#ffd23f"); r(54, 25, 4, 3, "#7cc6ff"); }),
  };
  // Beds: what's growing, with a nibbled version
  const CROPS = {
    kale: ({ oval, r }, x, y) => { oval(x, y, 6, 5, "#2f7a4a"); oval(x - 1, y - 2, 4.4, 3.4, "#4fa66a"); r(x, y - 5, 1, 6, "#b8e6b0"); },
    lettuce: ({ oval, r }, x, y) => { oval(x, y, 6.4, 5, "#4fa64a"); oval(x, y - 1, 4.8, 3.6, "#8ad46a"); oval(x - 1, y - 2, 2.4, 1.8, "#d6f5b0"); },
    tomato: ({ oval, r }, x, y) => { r(x, y - 12, 1, 14, "#c98f5e"); oval(x, y - 4, 5.4, 6, "#3f8f3a"); oval(x - 3, y - 2, 2.6, 2.6, "#e8352e"); oval(x + 3, y - 6, 2.6, 2.6, "#ff5a46"); },
    berry: ({ oval, r }, x, y) => { oval(x, y, 6, 4, "#3f8f3a"); oval(x - 3, y, 2.2, 2, "#e0263e"); oval(x + 3, y + 1, 2.2, 2, "#e0263e"); r(x, y - 3, 2, 2, "#fff"); },
    chard: ({ oval, r, line }, x, y) => { [-3, 0, 3].forEach((d, i) => { line(x + d, y + 2, x + d, y - 6, 1, ["#ff5a8a", "#ffd23f", "#ff8a1e"][i]); oval(x + d, y - 7, 2.6, 4, "#2f8a4a"); }); },
    peas: ({ oval, r, line }, x, y) => { line(x - 4, y + 2, x - 4, y - 12, 1, "#c98f5e"); line(x + 4, y + 2, x + 4, y - 12, 1, "#c98f5e"); oval(x, y - 5, 5, 6, "#5fb05a"); r(x - 2, y - 7, 5, 2, "#b8ec8a"); r(x, y - 3, 4, 2, "#b8ec8a"); },
  };

  /* ---------- The map ---------- */
  const COOP = { x: 70, y: 96 };
  const BEDS = [
    { x: 206, y: 158, crop: "kale" }, { x: 330, y: 158, crop: "tomato" }, { x: 454, y: 178, crop: "peas" },
    { x: 196, y: 272, crop: "berry" }, { x: 322, y: 284, crop: "lettuce" }, { x: 448, y: 300, crop: "chard" },
  ].map((b) => Object.assign(b, { w: 92, h: 46, noms: 10, full: 10 }));
  const STOPS = [
    { kind: "eat", x: 146, y: 112 }, { kind: "eat", x: 566, y: 372 },
    { kind: "drink", x: 196, y: 92 }, { kind: "drink", x: 400, y: 398 }, { kind: "drink", x: 590, y: 196 },
    { kind: "dust", x: 548, y: 112 }, { kind: "dust", x: 92, y: 368 },
  ];
  const VINES = [{ x0: 250, x1: 380 }, { x0: 430, x1: 520 }];    // along the top fence
  const VINE_Y = 66;
  const BUSHES = [[150, 206], [290, 236], [424, 130], [562, 264], [116, 284], [286, 392], [606, 420], [470, 400], [40, 200], [300, 110]].map(([x, y]) => ({ x, y }));
  const TREES = [[620, 110], [24, 430], [530, 440], [196, 420]].map(([x, y]) => ({ x, y }));
  const ROUTES = {
    yvy: [[270, 130], [420, 150], [420, 260], [300, 260], [180, 240], [180, 150]],
    fern: [[580, 290], [430, 270], [300, 350], [430, 370], [560, 320]],
    basil: [[150, 330], [300, 250], [160, 240], [120, 320]],
    sage: [[430, 240], [560, 220], [430, 140], [300, 220]],
  };
  const KIND = {
    eat: { label: "BREAKFAST", icon: "seed", ms: 1700, pts: 30, cool: 11000, r: 26 },
    drink: { label: "A DRINK", icon: "drop", ms: 1200, pts: 20, cool: 8000, r: 26 },
    dust: { label: "DUST BATH", icon: "dust", ms: 2400, pts: 40, cool: 9000, r: 34 },
    fruit: { label: "PASSION FRUIT", icon: "fruit", ms: 700, pts: 40, r: 20 },
    noms: { label: "VEGGIE NOMS", icon: "leaf" },
  };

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
    peck: () => { noise(0.03, 0.05, 2600); tone(640, 460, 0.05, "square", 0.02); },
    nom: (n) => { noise(0.03, 0.06, 2200); const f = 420 + (n % 14) * 34; tone(f, f * 1.3, 0.05, "square", 0.03); },
    done: () => [523, 659, 784].forEach((f, i) => tone(f, 0, 0.09, "square", 0.045, i * 0.06)),
    bank: (n) => [659, 784, 988].forEach((f, i) => tone(f * (1 + Math.min(8, n) * 0.03), 0, 0.08, "square", 0.045, i * 0.05)),
    drink: () => tone(rand(500, 700), 900, 0.06, "sine", 0.05),
    dust: () => noise(0.16, 0.06, 900),
    fruit: () => { tone(380, 760, 0.1, "triangle", 0.06); },
    bawk: () => { tone(500, 700, 0.07, "sawtooth", 0.035); tone(620, 420, 0.13, "sawtooth", 0.035, 0.1); },
    ow: () => { noise(0.08, 0.12, 1400); tone(760, 380, 0.16, "sawtooth", 0.05); },
    spotted: () => [440, 554, 440].forEach((f, i) => tone(f, 0, 0.09, "sawtooth", 0.035, i * 0.09)),
    slip: () => [988, 784, 1175].forEach((f, i) => tone(f, 0, 0.08, "triangle", 0.05, i * 0.06)),
    hey: () => { tone(520, 620, 0.1, "square", 0.04); tone(420, 380, 0.14, "square", 0.04, 0.11); },
    shoo: () => { noise(0.2, 0.08, 1600); [392, 330, 262].forEach((f, i) => tone(f, 0, 0.1, "square", 0.04, i * 0.08)); },
    dash: () => noise(0.12, 0.06, 1500),
    tick: () => tone(880, 0, 0.05, "square", 0.03),
    go: () => [523, 784].forEach((f, i) => tone(f, 0, 0.12, "square", 0.05, i * 0.1)),
    win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0, 0.12, "square", 0.05, i * 0.09)),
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
    [0, "Ruffled"], [500, "Survivor"], [1300, "Sneaky Snacker"], [2800, "Dust Bath Diva"],
    [5000, "Bed Bandit"], [8500, "Pom-Pom Phantom"], [14000, "Having the Best Day Ever"],
  ];
  const DAY_MS = 85000;
  let state = "title";          // title, ready, play, day, paused, over
  let pausedFrom = "play", pausedT = 0, stateT = 0;
  let day = 1, score = 0, feathers = FEATHERS, dayMs = DAY_MS, timeLeft = DAY_MS, list = {}, done = {}, result = null, failed = "";
  let best = parseInt(store.get(BEST_KEY), 10) || 0, newBest = false, quip = "";
  let stats = { noms: 0, slips: 0, shooed: 0, pecked: 0, fruit: 0 };
  let shakeT = 0, act = null, actT = 0, haul = 0, inBed = null, hidden = false, fluff = false, nomT = 0, chaseT = 0, readyHome = false, cluckT = 0, featherT = 0, guideT = 0;
  const you = { x: 90, y: 130, vx: 0, vy: 0, face: 1, walk: 0, stam: 100, dash: 0, stun: 0, safe: 0, peck: 0 };
  const bey = { x: 400, y: 120, vx: 0, vy: 0, face: 1, walk: 0, st: "stroll", t: 0, goal: null, lost: 0, gloat: 0, calm: 0 };
  let people = [], stops = [], fruits = [];
  const cam = { x: 0, y: 0 };
  const bits = [], popups = [];
  const keys = { l: 0, r: 0, u: 0, d: 0, peck: 0, dash: 0 };
  const drag = { on: false, x: 0, y: 0 };

  const playing = () => state === "play" || state === "ready" || state === "day";
  function setState(s) {
    state = s;
    stateT = 0;
    const on = playing();
    pad.hidden = !(on && touch);
    pauseBtn.hidden = !on;
    if (!on) releaseAll();
  }
  function hard() { return clamp((day - 1) / 6, 0, 1); }
  const rankFor = (s) => RANKS.filter((r) => s >= r[0]).pop()[1];
  const left = (k) => Math.max(0, list[k] - done[k]);
  const allDone = () => Object.keys(list).every((k) => done[k] >= list[k]);

  function startGame() {
    audio();
    day = 1; score = 0; feathers = FEATHERS; newBest = false;
    stats = { noms: 0, slips: 0, shooed: 0, pecked: 0, fruit: 0 };
    menu.hidden = true;
    overMenu.hidden = true;
    canvas.focus({ preventScroll: true });
    startDay();
  }
  function startDay() {
    list = { eat: 1 + Math.floor(day / 4), drink: 1 + Math.floor(day / 3), dust: 1 + Math.floor(day / 5), fruit: Math.min(7, 1 + day), noms: Math.min(40, 3 + day * 4) };
    done = { eat: 0, drink: 0, dust: 0, fruit: 0, noms: 0 };
    dayMs = timeLeft = Math.max(48000, DAY_MS - Math.max(0, day - 2) * 3500);
    Object.assign(you, { x: 92, y: 136, vx: 0, vy: 0, face: 1, walk: 0, stam: 100, dash: 0, stun: 0, safe: 1500, peck: 0 });
    Object.assign(bey, { x: 420, y: 130, vx: 0, vy: 0, face: -1, st: "stroll", t: 0, goal: null, lost: 0, gloat: 0, calm: 4000 });
    people = ["yvy"].concat(day >= 2 ? ["fern"] : [], day >= 4 ? ["basil"] : [], day >= 6 ? ["sage"] : []).map((who) => ({ who, x: ROUTES[who][0][0], y: ROUTES[who][0][1], i: 1, vx: 0, vy: 0, dx: 1, dy: 0, walk: 0, wait: 0, see: 0, st: "walk", t: 0 }));
    stops = STOPS.map((s) => Object.assign({ cool: 0 }, s));
    fruits = [];
    VINES.forEach((v) => { for (let x = v.x0 + 10; x < v.x1; x += 26) fruits.push({ x, y: VINE_Y, ripe: Math.random() < 0.7, t: rand(2000, 9000) }); });
    BEDS.forEach((b) => { b.noms = b.full; });
    bits.length = popups.length = 0;
    act = null; actT = 0; haul = 0; inBed = null; hidden = false; fluff = false; chaseT = 0; readyHome = false; guideT = 0;
    result = null;
    snapCam();
    setState("ready");
  }
  function snapCam() { cam.x = clamp(you.x - W / 2, 0, WW - W); cam.y = clamp(you.y - 130, -TOP, WH - H); }
  const say = (t, x, y, c) => popup(t, x - cam.x, y - cam.y, c);

  /* ---------- Riot's list ---------- */
  function finish(kind, pts, x, y) {
    const was = done[kind];
    done[kind]++;
    if (was >= list[kind]) pts = Math.round(pts / 4);      // already crossed off
    score += pts;
    SFX.done();
    say(`${KIND[kind].label} +${pts}`, x, y - 26, "#7dff9d");
    if (was < list[kind] && done[kind] === list[kind]) check();
  }
  function check() {
    if (allDone() && !readyHome) { readyHome = true; SFX.win(); say("LIST DONE! HOME TO THE COOP", you.x, you.y - 46, "#ffd23f"); }
  }
  function bank() {
    if (!haul) return;
    const pts = haul * 15 + haul * haul * 2, was = done.noms;
    score += pts;
    done.noms += haul;
    stats.noms += haul;
    SFX.bank(haul);
    say(`${haul} NOMS BANKED +${pts}`, you.x, you.y - 34, "#ffd23f");
    haul = 0;
    if (was < list.noms && done.noms >= list.noms) check();
  }
  function nearThing() {
    let bestD = 1e9, t = null;
    stops.forEach((s) => { const d = Math.hypot(s.x - you.x, (s.y - you.y) * 1.2); if (d < KIND[s.kind].r && d < bestD && s.cool <= 0) { bestD = d; t = { kind: s.kind, ref: s }; } });
    fruits.forEach((f) => { const d = Math.hypot(f.x - you.x, (f.y + 22 - you.y) * 1.1); if (f.ripe && d < KIND.fruit.r && d < bestD) { bestD = d; t = { kind: "fruit", ref: f }; } });
    return t;
  }

  /* ---------- Riot ---------- */
  function updateYou(dt) {
    const s = dt / 1000;
    ["stun", "safe", "dash", "peck"].forEach((k) => { if (you[k] > 0) you[k] -= dt; });
    let x = keys.r - keys.l, y = keys.d - keys.u;
    if (drag.on) { x += drag.x; y += drag.y; }
    const d = Math.hypot(x, y);
    if (d > 1) { x /= d; y /= d; }
    const busy = act && actT > 0;
    if (keys.dash && you.stam >= 30 && you.dash <= 0 && d > 0.2 && you.stun <= 0) { you.dash = 380; you.stam -= 30; SFX.dash(); burstAt(you.x, you.y - 8, 5, ["#fbeed6", "#e2c596"], 0.08); }
    you.stam = Math.min(100, you.stam + 15 * s);
    const top = you.stun > 0 ? 0 : busy ? 18 : (inBed ? 62 : 86) * (you.dash > 0 ? 2.1 : 1);
    const k = Math.min(1, s * (you.stun > 0 ? 4 : 12));
    you.vx += (x * top - you.vx) * k;
    you.vy += (y * top * 0.9 - you.vy) * k;
    you.x = clamp(you.x + you.vx * s, 14, WW - 14);
    you.y = clamp(you.y + you.vy * s, 84, WH - 10);
    // The coop is solid (the door's in front)
    if (you.x > COOP.x - 44 && you.x < COOP.x + 44 && you.y < COOP.y + 8 && you.y > COOP.y - 30) you.y = COOP.y + 8;
    if (Math.abs(x) > 0.15) you.face = Math.sign(x);
    you.walk = d > 0.1 && you.stun <= 0 ? you.walk + dt * (you.dash > 0 ? 1.8 : 1) : 0;

    // In a bed? In a bush?
    const bed = BEDS.find((b) => you.x > b.x && you.x < b.x + b.w && you.y > b.y + 2 && you.y < b.y + b.h);
    if (inBed && !bed && you.stun <= 0) bank();
    if (bed && !inBed && guideT < 2) { guideT++; say("DON'T GET SEEN!", you.x, you.y - 34, "#ffffff"); }
    inBed = bed || null;
    hidden = BUSHES.some((b) => Math.hypot(b.x - you.x, (b.y - 4 - you.y) * 1.2) < 22);

    // Peck: noms in a bed, or whatever's nearby
    if (keys.peck && you.stun <= 0) {
      if (inBed) {
        act = null;
        if (inBed.noms >= 1 && (nomT -= dt) <= 0) {
          nomT = 260; inBed.noms -= 1; haul++;
          you.peck = 150;
          SFX.nom(haul);
          say(String(haul), you.x + you.face * 10, you.y - 24, "#b8ff7a");
          burstAt(you.x + you.face * 10, you.y - 6, 4, ["#6fc45a", "#2f8a3a", "#6b4a30"], 0.07);
        }
      } else {
        const t = nearThing();
        if (t) {
          if (!act || act.ref !== t.ref) { act = t; actT = 0; }
          const was = actT;
          actT += dt;
          if (Math.floor(actT / 220) !== Math.floor(was / 220)) {
            you.peck = 130;
            if (t.kind === "drink") SFX.drink(); else if (t.kind === "dust") { SFX.dust(); burstAt(you.x, you.y - 4, 8, ["#e8d0a0", "#d9bc88", "#f6e6c2"], 0.1); } else SFX.peck();
          }
          if (actT >= KIND[t.kind].ms) {
            actT = 0; act = null;
            if (t.kind === "fruit") { t.ref.ripe = false; t.ref.t = rand(9000, 15000); stats.fruit++; SFX.fruit(); burstAt(t.ref.x, t.ref.y, 10, ["#7a3a8f", "#ffd23f", "#b07ac4"], 0.1); }
            else t.ref.cool = KIND[t.kind].cool;
            if (t.kind === "dust") { fluff = true; if (feathers < FEATHERS) { feathers++; featherT = 900; } say("FLUFFED UP!", you.x, you.y - 42, "#f6e6c2"); }
            finish(t.kind, KIND[t.kind].pts, you.x, you.y);
          }
        } else { act = null; actT = 0; }
      }
    } else { act = null; actT = 0; nomT = 0; }
    if (inBed && !keys.peck) nomT = 0;
    // Home, sweet coop
    if (readyHome && Math.abs(you.x - COOP.x) < 22 && you.y < COOP.y + 34) endDay(true);
  }
  function burstAt(x, y, n, c, sp) { burst(x - cam.x, y - cam.y, n, c, sp); }

  /* ---------- Beyonce ---------- */
  function updateBey(dt) {
    const s = dt / 1000, dx = you.x - bey.x, dy = you.y - bey.y, d = Math.hypot(dx, dy) || 1;
    bey.t += dt;
    if (bey.calm > 0) bey.calm -= dt;
    if (bey.gloat > 0) { bey.gloat -= dt; bey.vx *= 0.9; bey.vy *= 0.9; return; }
    const watched = people.some((p) => p.who === "yvy" && Math.hypot(p.x - bey.x, p.y - bey.y) < 62);
    const sight = lerp(78, 124, hard());
    const canSee = !hidden && d < sight && !(inBed && d > 60);
    let gx = bey.x, gy = bey.y, sp = 46;
    if (bey.st === "chase") {
      if (watched) { bey.st = "angel"; bey.t = 0; say("I WASN'T DOING ANYTHING", bey.x, bey.y - 30, "#ffd23f"); slipped(); }
      else if (hidden || (!canSee && d > sight * 1.25)) { bey.lost += dt; if (bey.lost > 900) { bey.st = "huh"; bey.t = 0; slipped(); } }
      else bey.lost = 0;
      chaseT += dt;
      if (bey.t > lerp(6000, 9000, hard()) && d > 30 && bey.st === "chase") { bey.st = "huh"; bey.t = 0; slipped(); }   // bored
      gx = you.x; gy = you.y;
      sp = lerp(80, 104, hard());
      if (inBed) {                                  // she won't get her feet dirty
        const b = inBed, cx = clamp(bey.x, b.x - 12, b.x + b.w + 12), cy = clamp(bey.y, b.y - 8, b.y + b.h + 14);
        gx = you.x < b.x + b.w / 2 ? b.x - 14 : b.x + b.w + 14; gy = clamp(you.y, b.y, b.y + b.h); sp *= 0.7;
        if (bey.t > 5000) { bey.st = "huh"; bey.t = 0; slipped(); }
      }
    } else if (bey.st === "angel") { gx = bey.x; gy = bey.y; if (bey.t > 1500 && !watched) { bey.st = "stroll"; bey.goal = null; } else if (bey.t > 1500) { const y = people[0]; gx = bey.x + (bey.x - y.x); gy = bey.y + (bey.y - y.y); sp = 40; } }
    else if (bey.st === "huh") { if (bey.t > 1400) { bey.st = "stroll"; bey.t = 0; } }
    else {
      if (!bey.goal || Math.hypot(bey.goal.x - bey.x, bey.goal.y - bey.y) < 16 || bey.t > 9000) {
        // She likes to hang around wherever Riot needs to go next
        const wants = Object.keys(list).filter((k) => left(k) > 0), q = Math.random();
        if (q < 0.3 + hard() * 0.5 && wants.length) { const k = pick(wants); bey.goal = k === "fruit" ? { x: pick(fruits).x, y: 96 } : k === "noms" ? (() => { const b = pick(BEDS); return { x: b.x - 14, y: b.y + b.h + 14 }; })() : Object.assign({}, pick(stops.filter((t) => t.kind === k))); }
        else bey.goal = { x: rand(40, WW - 40), y: rand(100, WH - 20) };
        bey.t = 0;
      }
      gx = bey.goal.x; gy = bey.goal.y; sp = lerp(44, 56, hard());
      if (canSee && !watched && you.safe <= 0 && bey.calm <= 0 && !inBed) { bey.st = "chase"; bey.t = 0; bey.lost = 0; chaseT = 0; SFX.spotted(); say("THERE YOU ARE", bey.x, bey.y - 30, "#ff8c9a"); }
    }
    const ex = gx - bey.x, ey = gy - bey.y, e = Math.hypot(ex, ey) || 1, go = e > 4 && bey.st !== "huh" ? sp : 0;
    bey.vx += ((ex / e) * go - bey.vx) * Math.min(1, s * 7);
    bey.vy += ((ey / e) * go - bey.vy) * Math.min(1, s * 7);
    let nx = clamp(bey.x + bey.vx * s, 14, WW - 14), ny = clamp(bey.y + bey.vy * s, 88, WH - 10);
    const bl = BEDS.find((b) => nx > b.x - 5 && nx < b.x + b.w + 5 && ny > b.y - 3 && ny < b.y + b.h + 7);
    if (bl) { // walk round the beds
      const inX = bey.x > bl.x - 5 && bey.x < bl.x + bl.w + 5;
      if (inX) { ny = bey.y; nx = clamp(bey.x + (gx > bl.x + bl.w / 2 ? 1 : -1) * Math.max(30, sp) * s, 14, WW - 14); }
      else { nx = bey.x; ny = clamp(bey.y + (gy > bl.y + bl.h / 2 ? 1 : -1) * Math.max(30, sp) * s, 88, WH - 10); }
    }
    bey.walk = Math.hypot(nx - bey.x, ny - bey.y) > 0.2 ? bey.walk + dt : 0;
    bey.x = nx; bey.y = ny;
    if (Math.abs(bey.vx) > 6) bey.face = Math.sign(bey.vx);
    if (bey.st === "chase" && d < 17 && you.safe <= 0 && !hidden && !inBed) peckRiot();
  }
  function slipped() {
    bey.calm = lerp(6000, 2200, hard()); bey.goal = { x: you.x < WW / 2 ? rand(380, 600) : rand(40, 260), y: rand(110, WH - 30) };
    if (chaseT < 900) return;
    chaseT = 0;
    stats.slips++; score += 40;
    SFX.slip();
    say("GAVE HER THE SLIP +40", you.x, you.y - 40, "#7dff9d");
  }
  function peckRiot() {
    const dx = you.x - bey.x, dy = you.y - bey.y, d = Math.hypot(dx, dy) || 1;
    bey.gloat = 1700; bey.st = "stroll"; bey.calm = lerp(7000, 3000, hard()); bey.t = 0; bey.goal = { x: you.x < WW / 2 ? rand(380, 600) : rand(40, 260), y: rand(110, WH - 30) };
    you.vx = (dx / d) * 190; you.vy = (dy / d) * 150;
    if (fluff) { fluff = false; you.safe = 1800; say("POOF! TOO FLUFFY", you.x, you.y - 34, "#f6e6c2"); burstAt(you.x, you.y - 10, 18, ["#f6e6c2", "#e8d0a0", "#ffffff"], 0.14); SFX.dust(); return; }
    feathers--;
    featherT = 900;
    stats.pecked++;
    you.stun = 500; you.safe = 2400;
    SFX.ow();
    say(pick(["OW! RUDE", "PECK!", "MY FEATHER!"]), you.x, you.y - 34, "#ff8c9a");
    burstAt(you.x, you.y - 10, 14, ["#fbeed6", "#e2c596", "#ffffff"], 0.14);
    if (!reduceMotion) shakeT = 180;
    if (feathers <= 0) { failed = "pecked"; endGame(); }
  }

  /* ---------- Yvy and the Garden Society ---------- */
  function updatePerson(p, dt) {
    const s = dt / 1000;
    p.t += dt;
    const dx = you.x - p.x, dy = you.y - p.y, d = Math.hypot(dx, dy) || 1;
    const range = lerp(78, 98, hard()), facing = (dx * p.dx + dy * p.dy) / d;
    const sees = inBed && !hidden && d < range && (facing > 0.45 || d < 26);
    let sp = 0, gx = p.x, gy = p.y;
    if (p.st === "shoo") {
      if (!inBed) { p.st = "walk"; p.wait = 900; say("...hmph", p.x, p.y - 46, "#ffffff"); }
      else { gx = you.x; gy = you.y + 4; sp = lerp(104, 124, hard()); if (d < 24) shoo(p); }
    } else {
      if (sees) { p.see += dt * (haul > 0 ? 1.15 : 0.8); if (p.see > lerp(950, 620, hard())) { p.st = "shoo"; p.t = 0; SFX.hey(); say(p.who === "yvy" ? "RIOT! MY KALE!" : pick(["HEY! SHOO!", "NOT THE VEGGIES!", "CHICKEN IN THE BED!"]), p.x, p.y - 48, "#ffd23f"); } }
      else p.see = Math.max(0, p.see - dt * 0.7);
      if (p.wait > 0) p.wait -= dt;
      else if (p.see < 300) {
        const R = ROUTES[p.who], t = R[p.i % R.length];
        gx = t[0]; gy = t[1]; sp = lerp(32, 44, hard());
        if (Math.hypot(gx - p.x, gy - p.y) < 6) { p.i++; p.wait = rand(700, 2200); if (Math.random() < 0.6) { const a = rand(0, Math.PI * 2); p.dx = Math.cos(a); p.dy = Math.sin(a); } }
      } else { p.dx = lerp(p.dx, dx / d, s * 4); p.dy = lerp(p.dy, dy / d, s * 4); }
    }
    const ex = gx - p.x, ey = gy - p.y, e = Math.hypot(ex, ey) || 1;
    if (sp && e > 3) { p.vx = (ex / e) * sp; p.vy = (ey / e) * sp; p.x += p.vx * s; p.y += p.vy * s; p.dx = lerp(p.dx, ex / e, Math.min(1, s * 6)); p.dy = lerp(p.dy, ey / e, Math.min(1, s * 6)); p.walk += dt * (p.st === "shoo" ? 1.8 : 1); }
    else p.walk = 0;
  }
  function shoo(p) {
    stats.shooed++;
    SFX.shoo();
    const lost = haul, b = inBed;
    haul = 0;
    say(lost ? `SHOOED! ${lost} NOMS LOST` : "SHOOED!", you.x, you.y - 40, "#ff8c9a");
    burstAt(you.x, you.y - 8, 14, ["#fbeed6", "#e2c596", "#6fc45a"], 0.14);
    const dx = you.x - p.x || 1, dy = you.y - p.y;
    // Out the nearest far side
    you.x = dx > 0 ? b.x + b.w + 12 : b.x - 12;
    you.vx = Math.sign(dx) * 170; you.vy = dy > 0 ? 60 : -60;
    you.stun = 600; you.safe = Math.max(you.safe, 900);
    inBed = null;
    people.forEach((q) => { if (q.st === "shoo") { q.st = "walk"; q.wait = 1800; q.see = 0; } });
    if (!reduceMotion) shakeT = 140;
  }

  function endDay(home) {
    result = { bonus: 200 * day, time: Math.ceil(timeLeft / 1000) * 3, home };
    score += result.bonus + result.time;
    popups.length = 0;
    SFX.win();
    setState("day");
  }
  function endGame() {
    if (score > best) { best = score; newBest = score > 0; store.set(BEST_KEY, String(best)); }
    if (failed === "pecked") quip = "Beyonce would like it noted that she won.";
    else if (stats.shooed >= 5) quip = "The whole Garden Society knows her name now.";
    else if (stats.noms >= 60) quip = "Riot regrets nothing. Neither does the kale.";
    else quip = pick(["Tomorrow will be a better day. With more kale.", "She couldn't see the list anyway.", "There was dust. There were snacks. Close enough."]);
    SFX.end();
    popups.length = 0;
    setState("over");
    if (score > 0 && window.YvyScores) {
      setTimeout(() => {
        if (state === "over") YvyScores.show({ game: "riots-big-day", score, onPlayAgain: startGame, onClose: () => canvas.focus({ preventScroll: true }) });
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
    if (state === "ready" && stateT > 2600) { setState("play"); SFX.go(); }
    if (state === "play") {
      const before = timeLeft;
      timeLeft -= dt;
      if (timeLeft < 8200 && Math.ceil(before / 1000) !== Math.ceil(timeLeft / 1000)) SFX.tick();
      updateYou(dt);
      if (state !== "play") { updateFx(dt); return; }
      updateBey(dt);
      if (state !== "play") { updateFx(dt); return; }
      people.forEach((p) => updatePerson(p, dt));
      stops.forEach((t) => { if (t.cool > 0) t.cool -= dt; });
      fruits.forEach((f) => { if (!f.ripe && (f.t -= dt) <= 0) f.ripe = true; });
      BEDS.forEach((b) => { if (b !== inBed) b.noms = Math.min(b.full, b.noms + dt / 2600); });
      const tx = clamp(you.x - W / 2, 0, WW - W), ty = clamp(you.y - 130, -TOP, WH - H), k = Math.min(1, dt * 0.006);
      const ox = cam.x, oy = cam.y;
      cam.x += (tx - cam.x) * k; cam.y += (ty - cam.y) * k;
      popups.forEach((p) => { p.x -= cam.x - ox; p.y -= cam.y - oy; }); bits.forEach((p) => { p.x -= cam.x - ox; p.y -= cam.y - oy; });
      if (timeLeft <= 0) { timeLeft = 0; if (inBed) bank(); if (allDone()) endDay(false); else { failed = "time"; endGame(); } }
    }
    if (state === "day" && stateT > 3200) { day++; startDay(); }
    if (state === "over" && stateT > 700 && overMenu.hidden) {
      overMenu.hidden = false;
      document.getElementById("again").focus({ preventScroll: true });
    }
    if (featherT > 0) featherT -= dt;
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
  // The whole garden, painted once
  const MAP = (() => {
    const c = document.createElement("canvas");
    c.width = WW; c.height = WH;
    const g = c.getContext("2d");
    const R = (x, y, w, h, color) => { g.fillStyle = color; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
    const O = (cx, cy, rx, ry, color) => { g.fillStyle = color; for (let y = Math.floor(cy - ry); y <= cy + ry; y++) { const dy = (y + 0.5 - cy) / ry; if (dy * dy > 1) continue; const half = Math.sqrt(1 - dy * dy) * rx, a = Math.round(cx - half), b = Math.round(cx + half); g.fillRect(a, y, b - a, 1); } };
    let seed = 47;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    R(0, 0, WW, 60, "#a8dcf5"); R(0, 30, WW, 30, "#c9ecf7"); for (let x = 10; x < WW; x += 74) { O(x, 44, 46, 22, "#8fcf92"); O(x - 8, 38, 26, 10, "#a8dea0"); }
    // Grass
    R(0, 76, WW, WH - 76, "#8ccf6a"); for (let y = 78; y < WH; y += 24) R(0, y, WW, 12, "#96d674");
    for (let i = 0; i < 1300; i++) { const x = rnd() * WW, y = 80 + rnd() * (WH - 84); R(x, y, 1, 3, i % 2 ? "#78bd58" : "#aee48c"); }
    // Wood chip paths
    const path = (x0, y0, x1, y1, w) => { const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 4); for (let i = 0; i <= n; i++) O(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, w, w * 0.8, "#d9b98a"); };
    [[70, 112, 180, 130], [180, 130, 180, 250], [180, 250, 160, 340], [180, 130, 430, 130], [430, 130, 430, 270], [180, 250, 440, 250], [430, 270, 580, 300], [300, 250, 300, 360], [300, 360, 440, 380], [440, 380, 560, 340], [430, 150, 560, 130], [160, 340, 100, 366]].forEach(([a, b, d, e]) => path(a, b, d, e, 13));
    // Fence along the top, with the passion fruit vines
    for (let x = 0, i = 0; x < WW; x += 13, i++) { R(x, 46, 11, 36, "#e0bd92"); R(x, 46, 2, 36, "#f6dcb8"); R(x + 9, 46, 2, 36, "#b8926a"); R(x + 2, 44, 7, 2, "#e0bd92"); } R(0, 54, WW, 3, "#b8926a"); R(0, 72, WW, 3, "#b8926a");
    VINES.forEach((v) => { for (let x = v.x0 - 6; x < v.x1 + 8; x += 5) { const y = 52 + rnd() * 24; O(x, y, 7, 5, "#2f7a3e"); O(x - 1, y - 1, 5, 3, "#4f9f50"); R(x - 2, y - 2, 3, 1, "#8ad47a"); } for (let x = v.x0; x < v.x1; x += 31) { O(x + 8, 60, 4, 3, "#f8f2ff"); O(x + 8, 60, 2, 2, "#8a5ad0"); R(x + 8, 60, 1, 1, "#ffd23f"); } });
    // Flowers
    for (let i = 0; i < 60; i++) { const x = 14 + rnd() * (WW - 28), y = 96 + rnd() * (WH - 110), col = ["#ff8cc6", "#ffd23f", "#ffffff", "#c9b8f2"][i % 4]; R(x - 1, y, 3, 1, col); R(x, y - 1, 1, 3, col); R(x, y, 1, 1, "#ff8a1e"); }
    // Society sign
    R(364, 236, 3, 14, "#8f5f38"); R(340, 222, 52, 16, "#e8c9a0"); R(340, 222, 52, 1, "#fff0d6"); R(340, 237, 52, 1, "#a06c3e"); g.fillStyle = INK; g.font = '5px "Press Start 2P", monospace'; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("NO HENS", 366, 230.5);
    // Beds
    BEDS.forEach((b) => {
      R(b.x - 2, b.y + b.h + 4, b.w + 6, 3, "rgba(43,26,82,.22)"); R(b.x - 4, b.y - 4, b.w + 8, b.h + 8, "#8f5f38"); R(b.x - 4, b.y - 4, b.w + 8, 2, "#d9a670"); R(b.x - 4, b.y - 4, 2, b.h + 8, "#c98f5e"); R(b.x, b.y, b.w, b.h, "#5f4030");
      for (let i = 0; i < 120; i++) R(b.x + 2 + rnd() * (b.w - 6), b.y + 2 + rnd() * (b.h - 4), 3, 1, i % 2 ? "#75523e" : "#4f3426");
      R(b.x - 4, b.y + b.h, b.w + 8, 5, "#b57f4e"); R(b.x - 4, b.y + b.h, b.w + 8, 1, "#d9a670"); R(b.x - 4, b.y + b.h + 4, b.w + 8, 1, "#7d5230");
    });
    return c;
  })();
  const CROP_IMG = {};
  Object.keys(CROPS).forEach((k) => { CROP_IMG[k] = pix(20, 24, (p) => CROPS[k](p, 10, 18)); });
  const NIBBLED = pix(20, 24, ({ r, line }) => { line(8, 22, 8, 17, 1, "#6fa64a"); line(11, 22, 12, 18, 1, "#6fa64a"); r(6, 17, 3, 1, "#8ad46a"); });

  function drawHen(n, x, y, face, walk, o) {
    o = o || {};
    const hop = walk > 0 && !reduceMotion ? Math.floor(walk / 85) % 2 : 0;
    const set = HEN[n], img = o.img || set.sit;
    if (!o.noShadow) shadow(x, y + 1, 9, 0.3);
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y) - hop + (o.dip || 0));
    ctx.scale(face > 0 ? -1 : 1, 1);
    if (o.rot) { ctx.translate(0, -9); ctx.rotate(o.rot); ctx.translate(0, 9); }
    const k = o.k || 0.8;
    ctx.drawImage(img, -18 * k, -34 * k, 36 * k, 36 * k);
    ctx.restore();
  }
  function drawRiot(now) {
    const dusting = act && act.kind === "dust" && actT > 0, dip = you.peck > 0 ? 3 : 0;
    if (you.safe > 0 && you.stun <= 0 && !reduceMotion && Math.floor(now / 80) % 2) return;
    if (hidden) ctx.globalAlpha = 0.45;
    if (fluff) sparkles(you.x, you.y - 12, 17, now, "#f6e6c2");
    const img = you.stun > 0 || you.dash > 0 ? (Math.floor(now / 70) % 2 ? HEN.riot.up : HEN.riot.down) : dusting ? (Math.floor(now / 110) % 2 ? HEN.riot.down : HEN.riot.sit) : HEN.riot.sit;
    const spin = you.stun > 0 && !reduceMotion ? Math.sin(now / 50) * 0.2 : dusting ? (reduceMotion ? 0.8 : 0.8 + Math.sin(now / 90) * 0.5) : dip ? -0.4 : 0;
    drawHen("riot", you.x, you.y + (dusting ? 4 : 0), you.face, dusting ? 0 : you.walk, { img, rot: spin, dip, k: fluff ? 0.92 : 0.8 });
    ctx.globalAlpha = 1;
    if (act && actT > 0) bar(you.x - 13, you.y - 34, 26, 3, actT / KIND[act.kind].ms, "#7dff9d", "#4a3a72");
    else if (you.stam < 98) bar(you.x - 10, you.y + 5, 20, 2, you.stam / 100, "#ffd23f", "#4a3a72");
    if (haul > 0) { sprite(IMG.leaf, you.x - 12, you.y - 44); text(`x${haul}`, you.x + 8, you.y - 38, { size: 7, color: "#b8ff7a" }); }
  }
  function drawPerson(p, now) {
    const step = p.walk > 0 && !reduceMotion ? 1 + (Math.floor(p.walk / 130) % 2) : 0;
    const back = p.dy < -0.6 && Math.abs(p.dx) < 0.7;
    shadow(p.x, p.y, 10, 0.3);
    sprite(PEOPLE[p.who][back ? 1 : 0][step], p.x - 17, p.y - 47, 1, p.dx < 0);
    if (p.st === "shoo") text("!", p.x, p.y - 54, { size: 10, color: "#ff5a6e" });
    else if (p.see > 60) { bar(p.x - 10, p.y - 56, 20, 3, p.see / lerp(950, 620, hard()), "#ffd23f", "#4a3a72"); }
  }
  // Where they're looking (only matters when you're in the veggies)
  function drawCone(p) {
    const range = lerp(78, 98, hard()), a = Math.atan2(p.dy, p.dx), hot = p.st === "shoo" || p.see > 60;
    ctx.fillStyle = hot ? "rgba(255, 90, 110, .22)" : "rgba(255, 246, 194, .2)";
    ctx.beginPath(); ctx.moveTo(p.x, p.y - 6); ctx.arc(p.x, p.y - 6, range, a - 1.1, a + 1.1); ctx.closePath(); ctx.fill();
  }
  function drawScene(now) {
    ctx.save();
    ctx.beginPath(); ctx.rect(0, TOP, W, H - TOP); ctx.clip();
    ctx.translate(-Math.round(cam.x), -Math.round(cam.y));
    ctx.drawImage(MAP, 0, 0);
    stops.forEach((s) => { if (s.kind === "dust") sprite(IMG.sand, s.x - 42, s.y - 24); });
    if (inBed) people.forEach(drawCone);
    fruits.forEach((f) => { if (f.ripe) sprite(IMG.fruit, f.x - 5, f.y - 4 + (reduceMotion ? 0 : Math.round(Math.sin(now / 400 + f.x)))); else if (f.t < 3000) { ctx.fillStyle = "#6fa64a"; ctx.fillRect(f.x - 2, f.y, 4, 4); } });
    const list2 = [];
    list2.push([COOP.y + 4, () => { shadow(COOP.x, COOP.y + 4, 46, 0.3); sprite(IMG.coop, COOP.x - 48, COOP.y - 76); if (readyHome) sparkles(COOP.x, COOP.y - 30, 44, now, "#ffd23f"); }]);
    BEDS.forEach((b) => { for (let i = 0; i < 10; i++) { const x = b.x + 10 + (i % 5) * 18, y = b.y + 18 + Math.floor(i / 5) * 22, ok = i < Math.round(b.noms); list2.push([y, () => sprite(ok ? CROP_IMG[b.crop] : NIBBLED, x - 10, y - 20 + (ok && inBed === b && keys.peck && !reduceMotion && Math.hypot(x - you.x, y - you.y) < 22 ? Math.floor(now / 80) % 2 : 0))]); } });
    stops.forEach((s) => { if (s.kind !== "dust") list2.push([s.y, () => { ctx.globalAlpha = s.cool > 0 ? 0.55 : 1; sprite(s.kind === "eat" ? IMG.feeder : IMG.water, s.x - 15, s.y - 28); ctx.globalAlpha = 1; if (s.cool <= 0 && left(s.kind) > 0) sparkles(s.x, s.y - 14, 18, now + s.x * 9, "#fff6c2"); }]); else if (s.cool <= 0 && left("dust") > 0) list2.push([s.y - 30, () => sparkles(s.x, s.y, 34, now, "#fff6c2")]); });
    BUSHES.forEach((b) => list2.push([b.y + 8, () => { const here = hidden && Math.hypot(b.x - you.x, b.y - you.y) < 26; sprite(IMG.bush, b.x - 25 + (here && !reduceMotion ? Math.round(Math.sin(now / 90)) : 0), b.y - 26); }]));
    TREES.forEach((t) => list2.push([t.y, () => sprite(IMG.tree, t.x - 30, t.y - 66)]));
    people.forEach((p) => list2.push([p.y, () => drawPerson(p, now)]));
    list2.push([bey.y, () => {
      const gl = bey.gloat > 0, img = gl ? HEN.beyonce.wow : bey.st === "chase" && !reduceMotion && Math.floor(now / 90) % 2 ? HEN.beyonce.down : HEN.beyonce.sit;
      drawHen("beyonce", bey.x, bey.y, gl ? Math.sign(you.x - bey.x) || 1 : bey.face, bey.walk, { img, k: 0.86 });
      if (bey.st === "chase") text("!", bey.x, bey.y - 40, { size: 9, color: "#ff5a6e" });
      else if (bey.st === "huh") text("?", bey.x, bey.y - 40, { size: 9, color: "#ffd23f" });
      else if (bey.st === "angel") { ctx.strokeStyle = "#ffd23f"; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(bey.x, bey.y - 38, 8, 3, 0, 0, Math.PI * 2); ctx.stroke(); }
    }]);
    list2.push([you.y + 0.5, () => drawRiot(now)]);
    list2.sort((a, b) => a[0] - b[0]).forEach((t) => t[1]());
    ctx.restore();
    // The day goes golden, then dusky
    const k = 1 - timeLeft / dayMs;
    if (k > 0.55) { ctx.fillStyle = `rgba(255, 120, 90, ${0.26 * ((k - 0.55) / 0.45)})`; ctx.fillRect(0, TOP, W, H - TOP); }
    drawView(now);
  }
  // Riot's view of the world: hair in her eyes
  function drawView(now) {
    const x = you.x - cam.x, y = you.y - cam.y - 10;
    const gr = ctx.createRadialGradient(x, y, 92, x, y, 190);
    gr.addColorStop(0, "rgba(70, 50, 30, 0)"); gr.addColorStop(1, "rgba(70, 50, 30, .55)");
    ctx.fillStyle = gr; ctx.fillRect(0, TOP, W, H - TOP);
    for (let i = 0; i < 17; i++) { const fx = i * 20 - 2, l = 9 + ((i * 7) % 9) + (reduceMotion ? 0 : Math.round(Math.sin(now / 500 + i) * 1.5)); ctx.fillStyle = i % 2 ? "#fbeed6" : "#eedcb8"; ctx.beginPath(); ctx.moveTo(fx - 8, TOP); ctx.lineTo(fx + 14, TOP); ctx.lineTo(fx + 4, TOP + l); ctx.fill(); }
    // Pointers at the edge: what's left to do, where Beyonce is
    const edge = (wx, wy, draw) => {
      const sx = wx - cam.x, sy = wy - cam.y;
      if (sx > 6 && sx < W - 6 && sy > TOP + 8 && sy < H - 6) return;
      const dx = sx - x, dy = sy - y, m = Math.max(Math.abs(dx) / (W / 2 - 14), Math.abs(dy) / ((H - TOP) / 2 - 16)) || 1;
      draw(clamp(x + dx / m, 12, W - 12), clamp(y + dy / m, TOP + 24, H - 12));
    };
    const pt = (icon, wx, wy) => edge(wx, wy, (px, py) => { ctx.globalAlpha = 0.85; ctx.fillStyle = "rgba(43,26,82,.7)"; ctx.beginPath(); ctx.arc(px, py, 9, 0, Math.PI * 2); ctx.fill(); centered(IMG[icon], px, py, 0.9); ctx.globalAlpha = 1; });
    if (state === "play") {
      const nearest = (arr) => arr.reduce((a, b) => (!a || Math.hypot(b.x - you.x, b.y - you.y) < Math.hypot(a.x - you.x, a.y - you.y) ? b : a), null);
      ["eat", "drink", "dust"].forEach((kk) => { if (left(kk) > 0) { const t = nearest(stops.filter((s) => s.kind === kk && s.cool <= 0)); if (t) pt(KIND[kk].icon, t.x, t.y); } });
      if (left("fruit") > 0) { const t = nearest(fruits.filter((f) => f.ripe)); if (t) pt("fruit", t.x, t.y); }
      if (readyHome) pt("feather", COOP.x, COOP.y);
      if (Math.hypot(bey.x - you.x, bey.y - you.y) < 260) edge(bey.x, bey.y, (px, py) => { const hot = bey.st === "chase"; ctx.fillStyle = hot ? "#e8352e" : "#40281c"; ctx.beginPath(); ctx.arc(px, py, hot && !reduceMotion && Math.floor(now / 120) % 2 ? 11 : 9, 0, Math.PI * 2); ctx.fill(); ctx.drawImage(HEN.beyonce.sit, px - 8, py - 9, 18, 18); });
    }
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
    ctx.fillStyle = "rgba(43, 26, 82, .96)";
    ctx.fillRect(0, 0, W, 22);
    ctx.fillStyle = "#ff8cc6";
    ctx.fillRect(0, 22, W, 2);
    ["eat", "drink", "dust", "fruit", "noms"].forEach((k, i) => {
      const x = 6 + i * 37, ok = done[k] >= list[k];
      sprite(IMG[KIND[k].icon], x, 6);
      text(ok ? "OK" : `${done[k]}/${list[k]}`, x + 14, 12, { size: 6, align: "left", outline: false, color: ok ? "#7dff9d" : "#fff8e4" });
    });
    const k = 1 - timeLeft / dayMs, late = timeLeft < 12000 && (reduceMotion || Math.floor(now / 200) % 2);
    bar(198, 16, 58, 3, k, late ? "#ff5a6e" : "#ffa31a", "#7cc6ff");
    const sx = Math.round(198 + 58 * k); ctx.fillStyle = "#ffd23f"; ctx.fillRect(sx - 3, 15, 7, 5); ctx.fillRect(sx - 2, 14, 5, 7);
    text(`DAY ${day}  ${score}`, 227, 8, { size: 5, outline: false });
    for (let i = 0; i < FEATHERS; i++) { const hot = featherT > 0 && !reduceMotion && Math.floor(now / 90) % 2; sprite(i < feathers ? IMG.feather : IMG.plucked, 268 + i * 12, 5 + (hot ? -1 : 0)); }
  }

  function drawTitle(now) {
    panel(14, 28, 292, 206);
    text("Riot's Big Day", W / 2, 52, { font: "logo", size: 38, color: "#ffb62e", outline: INK, ow: 5 });
    text("A list, a dream, and a bully.", W / 2, 76, { size: 7, color: "#d4377f", outline: false });
    const rows = [["seed", "EAT, DRINK, TAKE A DUST BATH"], ["fruit", "PASSION FRUIT OFF THE VINE"], ["leaf", "HOP IN BEDS FOR EXTRA NOMS"]];
    rows.forEach(([k, label], i) => { const y = 94 + i * 15; centered(IMG[k], 40, y, 1.1); text(label, 56, y, { size: 6, align: "left", color: INK, outline: false }); });
    centered(HEN.beyonce.sit, 40, 140, 0.5); text("BUSHES, BEDS, YVY: SAFE FROM HER", 56, 140, { size: 6, align: "left", color: INK, outline: false });
    centered(PEOPLE.fern[0][0], 40, 160, 0.5); text("HOP OUT BEFORE YOU GET SHOOED!", 56, 160, { size: 6, align: "left", color: INK, outline: false });
    if (best) text(`BEST ${best}`, 296, 40, { size: 5, align: "right", color: "#7d5ad4", outline: false });
    const b = reduceMotion ? 0 : Math.floor(now / 260) % 2;
    sprite(HEN.riot[b ? "sit" : "wow"], 56, 188 - b, 1, true); sprite(IMG.feather, 46, 180 + b);
    sprite(HEN.beyonce.sit, 228, 188 - (1 - b), 1); sprite(PEOPLE.yvy[0][b], 264, 180);
  }
  function drawReady() {
    // The day's list, on a scrap of paper
    panel(86, 58, 148, 150);
    text(`Day ${day}`, W / 2, 78, { font: "logo", size: 26, color: "#ffb62e", outline: INK, ow: 4 });
    text("RIOT'S LIST", W / 2, 96, { size: 6, color: "#d4377f", outline: false });
    ["eat", "drink", "dust", "fruit", "noms"].forEach((k, i) => { const y = 114 + i * 17; centered(IMG[KIND[k].icon], 102, y); text(`${KIND[k].label}${list[k] > 1 || k === "noms" ? ` x${list[k]}` : ""}`, 114, y, { size: 6, align: "left", color: INK, outline: false }); });
    text("THEN HOME TO THE COOP", W / 2, 200, { size: 5, color: "#7d5ad4", outline: false });
  }
  function drawDay() {
    ctx.fillStyle = "rgba(43, 26, 82, .55)";
    ctx.fillRect(0, TOP, W, H - TOP);
    text("A successful day!", W / 2, 82, { font: "logo", size: 36, color: "#ffd23f", outline: INK, ow: 6 });
    text(`DAY BONUS +${result.bonus}`, W / 2, 116, { size: 8, color: "#7dff9d" });
    text(`HOME EARLY +${result.time}`, W / 2, 132, { size: 7, color: "#7cc6ff" });
    const hint = { 1: "Tomorrow: the Garden Society's here", 2: "Tomorrow: a longer list", 3: "Tomorrow: more gardeners" }[day] || "Beyonce is having ideas...";
    text(hint, W / 2, 156, { size: 6, color: "#ffc2df" });
    sprite(HEN.riot.wow, W / 2 - 27, 166, 1.5, true);
  }
  function drawOver(now) {
    panel(26, 34, 268, 198);
    text(failed === "pecked" ? "All plucked out!" : "Day's over!", W / 2, 58, { font: "logo", size: 32, color: "#ffa31a", outline: INK, ow: 5 });
    text(`SCORE ${score}`, W / 2, 84, { size: 10, color: INK, outline: false });
    if (newBest) { if (reduceMotion || Math.floor(now / 300) % 2 === 0) text("NEW BEST!", W / 2, 99, { size: 7, color: "#ff5a3c", outline: false }); }
    else text(`BEST ${best}`, W / 2, 99, { size: 7, color: "#7d5ad4", outline: false });
    text(`DAY ${day}   NOMS ${stats.noms}   FRUIT ${stats.fruit}`, W / 2, 117, { size: 6, color: INK, outline: false });
    text(`GAVE HER THE SLIP ${stats.slips}   SHOOED ${stats.shooed}`, W / 2, 130, { size: 6, color: INK, outline: false });
    text(quip, W / 2, 146, { size: 5, color: "#7d5ad4", outline: false });
    text(`RANK: ${rankFor(score).toUpperCase()}`, W / 2, 161, { size: 6, color: "#ff5a3c", outline: false });
    sprite(HEN.riot.sit, 42, 182, 1, true); sprite(HEN.beyonce.sit, 242, 182);
  }

  function draw(now) {
    ctx.setTransform(K, 0, 0, K, 0, 0);
    ctx.imageSmoothingEnabled = false;
    if (state === "title") { ctx.drawImage(MAP, -180, -20); drawTitle(now); return; }
    if (shakeT > 0) ctx.translate(Math.round(rand(-2, 2)), Math.round(rand(-2, 2)));
    drawScene(now);
    drawFx();
    drawHud(now);
    if (state === "ready") { if (stateT < 2000) drawReady(); else text("GO!", W / 2, 116, { font: "logo", size: 46, color: "#ffd23f", outline: INK, ow: 6 }); }
    else if (state === "day") drawDay();
    else if (state === "paused") drawPaused();
    else if (state === "over") drawOver(now);
  }

  /* ---------- Input ---------- */
  function releaseAll() {
    Object.keys(keys).forEach((k) => { keys[k] = 0; });
    endDrag();
    [padPeck, padDash].forEach((b) => b.classList.remove("is-down"));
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

  // Touch: a little joystick at the bottom left, and anywhere in the garden works as one too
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
  [[padPeck, "peck"], [padDash, "dash"]].forEach(([el, k]) => {
    el.addEventListener("pointerdown", (e) => { e.preventDefault(); try { el.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ } el.classList.add("is-down"); keys[k] = 1; });
    ["pointerup", "pointercancel"].forEach((t) => el.addEventListener(t, () => { el.classList.remove("is-down"); keys[k] = 0; }));
  });
  pad.addEventListener("contextmenu", (e) => e.preventDefault());

  const MOVES = { a: "l", d: "r", w: "u", s: "d", arrowleft: "l", arrowright: "r", arrowup: "u", arrowdown: "d", " ": "peck", j: "peck", shift: "dash", x: "dash", k: "dash" };
  window.addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.key === "Tab") return;
    if (scoresOpen()) return; // typing initials
    if (e.target.tagName === "BUTTON" && (e.key === " " || e.key === "Enter")) return; // let buttons work
    const key = e.key.toLowerCase();
    let handled = true;
    if (playing() && MOVES[key]) keys[MOVES[key]] = 1;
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
