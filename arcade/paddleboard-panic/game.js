/*
 * 🏄 Paddleboard Panic: a tiny YvyGrounds arcade game for summer.
 * Paddle around the bay with Peaches as lookout. Steer around (or hop over)
 * whatever floats by, kneel when it gets wobbly, and stay mostly standing:
 * the longer you're on your feet, the more every meter is worth.
 *
 * Plain canvas, no libraries. Everything is drawn on a 320x240 "pixel" grid
 * and scaled up K times so it stays crisp.
 */
(function () {
  "use strict";

  const W = 320, H = 240, K = 3;
  const TOWELS = 3;
  const BEST_KEY = "yvy-paddle-best";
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
  const padHop = document.getElementById("padHop");
  const padKneel = document.getElementById("padKneel");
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
  const SKIN = "#f2c09c", SKIN_D = "#dc9c78", HAIR = "#3a2319", HAIR_L = "#6b4330";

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
  /* ---------- Peaches, lookout ---------- */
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
  // ...in her life jacket
  const PUP = PEA.map((img) => pix(36, 36, ({ g, r, oval }) => { g.drawImage(img, 0, 2); oval(16, 25, 10, 6, "#ff8a1e"); oval(16, 23, 9, 3.4, "#ffb04a"); r(9, 26, 15, 2, "#fff3c2"); r(13, 17, 5, 3, "#d9661a"); oval(24, 22, 4, 2.4, "#ff8a1e"); }));

  /* ---------- Yvy: rash guard, pink life vest, sunnies, ponytail (facing right) ---------- */
  // pose: stand 0/1 (paddling), kneel, hop, yikes
  const YVY = {};
  ["stand0", "stand1", "kneel", "hop", "yikes"].forEach((pose) => {
    YVY[pose] = pix(60, 74, ({ g, r, oval, line, tri }) => {
      const kneel = pose === "kneel", hop = pose === "hop", yikes = pose === "yikes", two = pose === "stand1";
      const L = (a, b, c, d, e, f, col) => limbOn(g, a, b, c, d, e, f, col);
      const by = kneel ? 14 : 0;                                  // everything above the hips moves down to kneel
      const PUR = "#7c62d8", PUR_D = "#5c44b2", VEST = "#ff6fae", VEST_D = "#d94a8c", VEST_L = "#ff9cc8";
      // Ponytail
      L(22, 22 + by, 4, two || yikes ? 10 : 12, 28 + by, 3, HAIR); L(two || yikes ? 10 : 12, 28 + by, 3, yikes ? 4 : 10, 35 + by, 1.6, HAIR); line(18, 24 + by, 13, 29 + by, 1, HAIR_L);
      // Paddle behind her when it's on the far side
      const paddle = (x0, y0, x1, y1) => { L(x0, y0, 1.1, x1, y1, 1.1, "#ffd23f"); L(x1, y1, 2, x1 + (x1 - x0) * 0.16, y1 + (y1 - y0) * 0.16, 3.2, "#3fb8b0"); L(x1, y1, 1, x1 + (x1 - x0) * 0.14, y1 + (y1 - y0) * 0.14, 1.6, "#8ae8dc"); r(x0 - 2, y0 - 1, 5, 3, "#ff8a1e"); };
      // Legs
      if (kneel) { L(26, 56, 5, 36, 64, 4, SKIN_D); L(36, 64, 4, 22, 67, 3, SKIN_D); L(30, 56, 5, 40, 64, 4, SKIN); L(40, 64, 4, 27, 68, 3, SKIN); oval(25, 68, 3.4, 2.4, SKIN); }
      else if (hop) { L(26, 46, 5, 34, 51, 4, SKIN_D); L(34, 51, 4, 26, 59, 3, SKIN_D); L(31, 46, 5, 40, 50, 4, SKIN); L(40, 50, 4, 34, 59, 3, SKIN); oval(27, 60, 3.6, 2, SKIN_D); oval(36, 60, 3.8, 2, SKIN); }
      else { const s = yikes ? 5 : 0, b = two ? 1 : 0; L(27, 46, 4.6, 23 - s, 56 + b, 3.8, SKIN_D); L(23 - s, 56 + b, 3.8, 23 - s, 66, 3, SKIN_D); oval(25 - s, 68, 4, 2, SKIN_D); L(31, 46, 4.8, 36 + s, 55 + b, 4, SKIN); L(36 + s, 55 + b, 4, 36 + s, 66, 3, SKIN); oval(38 + s, 68, 4.2, 2, SKIN); }
      // Hips (dark swim shorts), torso, vest
      L(26, 45 + by, 5, 32, 45 + by, 5, PUR_D); L(27, 47 + by, 4, 33, 47 + by, 4.4, PUR_D);
      L(29, 32 + by, 6.6, 29, 42 + by, 5.4, PUR); L(28, 31 + by, 7.2, 28, 40 + by, 6.2, VEST_D); L(29.5, 31 + by, 6.6, 29.5, 39 + by, 5.8, VEST); L(31, 30 + by, 4, 31, 38 + by, 3.4, VEST_L); r(22, 37 + by, 15, 2, "#fff8e4"); r(30, 36 + by, 3, 4, "#ffd23f");
      // Arms and paddle
      if (yikes) { L(24, 30 + by, 3.2, 12, 24 + by, 2.6, PUR_D); L(12, 24 + by, 2.4, 6, 18 + by, 2.2, SKIN_D); L(35, 30 + by, 3.4, 46, 24 + by, 2.8, PUR); L(46, 24 + by, 2.6, 53, 17 + by, 2.4, SKIN); paddle(48, 30 + by, 56, 8 + by); }
      else if (kneel) { paddle(24, 22 + by, 50, 48 + by); L(24, 30 + by, 3.2, 27, 25 + by, 2.4, PUR_D); oval(27, 24 + by, 2.4, 2.2, SKIN_D); L(34, 31 + by, 3.4, 41, 38 + by, 2.6, PUR); oval(42, 39 + by, 2.6, 2.4, SKIN); }
      else if (hop) { paddle(16, 22, 50, 30); L(24, 30, 3.2, 20, 25, 2.4, PUR_D); oval(20, 23, 2.4, 2.2, SKIN_D); L(35, 30, 3.4, 43, 29, 2.6, PUR); oval(44, 28, 2.6, 2.4, SKIN); }
      else if (two) { paddle(34, 14, 40, 60); L(25, 30, 3.2, 33, 20, 2.4, PUR_D); oval(34, 18, 2.4, 2.2, SKIN_D); L(35, 31, 3.4, 39, 40, 2.6, PUR); oval(38, 42, 2.6, 2.4, SKIN); }
      else { paddle(30, 16, 50, 56); L(25, 30, 3.2, 30, 22, 2.4, PUR_D); oval(31, 19, 2.4, 2.2, SKIN_D); L(35, 31, 3.4, 43, 37, 2.6, PUR); oval(42, 39, 2.6, 2.4, SKIN); }
      // Head
      oval(29, 18 + by, 9.6, 9.4, HAIR); oval(31, 20 + by, 8, 7.6, SKIN); oval(32, 23 + by, 5.6, 4, SKIN);
      tri([[22, 14 + by], [34, 9 + by], [23, 23 + by]], HAIR); tri([[33, 9 + by], [40, 15 + by], [40, 19 + by]], HAIR); line(24, 12 + by, 31, 9 + by, 1, HAIR_L); oval(21, 17 + by, 3, 3, "#ffd23f"); r(20, 16 + by, 2, 1, "#fff0a8"); oval(24, 21 + by, 1.6, 2, SKIN_D);
      if (yikes) { r(29, 17 + by, 3, 5, "#fff"); r(36, 17 + by, 3, 5, "#fff"); r(30, 18 + by, 2, 3, "#4a6f9c"); r(37, 18 + by, 2, 3, "#4a6f9c"); oval(34.5, 25.5 + by, 2.6, 2.6, "#7a2238"); r(33, 26 + by, 3, 1, "#ff8aa4"); line(27, 14 + by, 32, 12 + by, 2, "#ff5a8a"); line(32, 12 + by, 40, 12 + by, 2, "#ff5a8a"); }
      else { r(27, 17 + by, 6, 4, "#2b1a52"); r(34, 17 + by, 6, 4, "#2b1a52"); r(33, 18 + by, 1, 1, "#ff5a8a"); r(27, 16 + by, 13, 1, "#ff5a8a"); r(28, 18 + by, 2, 1, "#8fa8ff"); r(35, 18 + by, 2, 1, "#8fa8ff"); r(31, 24 + by, 5, 1, "#b03a56"); r(32, 25 + by, 3, 1, hop ? "#7a2238" : "#d96a82"); }
      r(27, 22 + by, 2, 1, "#f59aa0"); r(38, 22 + by, 2, 1, "#f59aa0"); r(37, 24 + by, 1, 1, "#7a4632");
    });
  });
  const BOARD = pix(112, 22, ({ r, oval }) => {
    oval(56, 13, 55, 8.4, "#1f8a8a"); oval(56, 11, 55, 8, "#ffffff"); oval(56, 10.6, 53, 7, "#3fd0c4"); oval(56, 10, 46, 5, "#7ae8dc"); r(12, 10, 90, 2, "#ff8cc6"); r(20, 13, 74, 1, "#ffd23f"); oval(46, 10.5, 20, 4.4, "#2f9c96"); for (let i = 0; i < 9; i++) r(30 + i * 4, 8 + (i % 2), 2, 4, "#258480"); r(96, 7, 6, 1, "#fff"); r(99, 9, 6, 1, "#fff");
  });

  /* ---------- What floats by ---------- */
  const IMG = {
    buoy: pix(24, 38, ({ r, oval, tri, line }) => { oval(12, 32, 11, 5, "#b0211a"); oval(12, 30, 10.6, 5, "#e8352e"); r(6, 14, 12, 16, "#e8352e"); r(6, 14, 3, 16, "#ff6a55"); r(6, 20, 12, 4, "#ffffff"); tri([[4, 15], [20, 15], [12, 5]], "#ffffff"); r(10, 1, 4, 5, "#ffd23f"); r(11, 2, 1, 2, "#fff6c2"); r(9, 25, 2, 2, INK); r(14, 25, 2, 2, INK); r(11, 28, 3, 1, INK); }),
    log: pix(56, 34, ({ r, oval, line, tri }) => { oval(28, 27, 27, 6, "#4a2f1e"); oval(28, 25, 26, 5.4, "#7a5230"); oval(28, 23, 24, 3, "#a06c3e"); oval(4, 25, 4, 5, "#c9955e"); oval(4, 25, 2, 2.6, "#8f5f38"); r(16, 25, 10, 1, "#5f3e22"); r(34, 26, 12, 1, "#5f3e22"); // a cormorant drying its wings
      oval(34, 16, 4, 6, "#2d2742"); tri([[31, 12], [22, 8], [28, 20]], "#3a3358"); tri([[37, 12], [46, 8], [40, 20]], "#3a3358"); line(35, 11, 36, 5, 3, "#2d2742"); oval(36, 4, 2.6, 2.4, "#2d2742"); r(38, 4, 5, 1, "#ffb62e"); r(36, 3, 1, 1, "#7de0c8"); }),
    kelp: [0, 1].map((n) => pix(54, 20, ({ oval, r, line }) => { oval(27, 12, 26, 7, "#3f5a24"); [[8, 10], [18, 8], [28, 11], [38, 8], [46, 12], [14, 14], [33, 15], [23, 14]].forEach(([x, y], i) => { oval(x + (n ? 1 : 0), y, 6, 2.4, i % 2 ? "#6f8a2e" : "#8fa83c"); r(x - 3, y - 1, 5, 1, "#b8cc5a"); }); [[12, 6], [30, 6], [42, 14]].forEach(([x, y]) => oval(x, y, 2, 2, "#c9b04a")); })),
    turtle: [0, 1].map((n) => pix(46, 28, ({ oval, r, tri }) => { tri([[14, n ? 22 : 18], [4, n ? 27 : 24], [16, 14]], "#4a9460"); tri([[30, n ? 18 : 22], [26, 27], [36, n ? 24 : 27]], "#4a9460"); oval(39, 12, 6, 5, "#5fb074"); oval(22, 15, 16, 10, "#2f6b4a"); oval(22, 13, 15, 8.6, "#4a9c6a"); [[16, 10], [24, 8], [30, 13], [20, 16], [12, 15]].forEach(([x, y]) => oval(x, y, 3.4, 2.6, "#7cc890")); r(41, 10, 2, 3, INK); r(41, 10, 1, 1, "#fff"); r(40, 15, 4, 1, "#2f6b4a"); r(37, 14, 2, 1, "#ff9ebb"); })),
    lion: [0, 1].map((n) => pix(40, 40, ({ oval, r, line }) => { oval(20, 36, 18, 4, "#d6f4ff"); oval(20, 28, 11, 11, "#6b4a38"); oval(22, 28, 7, 9, "#8a6248"); oval(20, 15, 10, 9, "#6b4a38"); oval(18, 12, 6, 4, "#8a6248"); oval(14, 19, 6, 4.4, "#a87e60"); r(11, 12, 3, 4, INK); r(20, 12, 3, 4, INK); r(11, 12, 1, 1, "#fff"); r(20, 12, 1, 1, "#fff"); oval(13, 17, 2.4, 1.6, INK); line(8, 19, 2, 18, 1, "#f2e6d8"); line(8, 21, 2, 23, 1, "#f2e6d8"); line(18, 20, 25, 22, 1, "#f2e6d8"); if (n) { oval(13, 23, 3.4, 2.6, "#7a2238"); r(12, 24, 3, 1, "#ff8aa4"); } else r(11, 21, 5, 1, "#3a2418"); oval(30, 30, 5, 3, "#5a3c2c"); })),
    pelican: [0, 1].map((n) => pix(54, 40, ({ oval, r, tri, line }) => { const B = "#9a8468", L = "#c4ae8e", D = "#6f5c44"; if (n) { tri([[22, 20], [38, 20], [26, 2]], D); tri([[24, 20], [36, 20], [28, 6]], B); } else { tri([[22, 20], [38, 20], [34, 38]], D); tri([[24, 20], [36, 20], [33, 33]], B); } oval(30, 20, 14, 7, B); oval(28, 18, 11, 4, L); tri([[42, 18], [53, 14], [52, 22]], D); line(20, 18, 16, 12, 5, "#f4ead8"); oval(15, 11, 4.6, 4.4, "#fff6e2"); tri([[13, 9], [13, 14], [0, 15]], "#ffb62e"); oval(8, 15, 5, 3.4, "#e08a2a"); r(14, 9, 2, 2, INK); r(16, 6, 3, 2, "#f2d27a"); })),
    // Somebody let the raccoon rent a jet ski
    ski: [0, 1].map((n) => pix(62, 46, ({ oval, r, tri, line }) => { oval(34, 40, 26, 5, "#d6f4ff"); tri([[2, 34], [58, 24], [58, 40]], "#c9377f"); tri([[4, 33], [56, 24], [54, 34]], "#ff5aa8"); r(26, 24, 30, 12, "#ff5aa8"); r(26, 24, 30, 3, "#ff9ccc"); r(20, 31, 36, 2, "#ffd23f"); line(22, 26, 18, 18, 3, "#4a4458"); r(13, 16, 10, 2, "#4a4458"); oval(38, 20, 8, 8, "#9a94a8"); oval(30, 10, 9, 7.6, "#9a94a8"); oval(24, 4, 3, 3, "#5f5870"); oval(36, 4, 3, 3, "#5f5870"); oval(26, 10, 4, 3, "#2b2433"); oval(34, 10, 4, 3, "#2b2433"); r(25, 9, 2, 2, "#fff"); r(33, 9, 2, 2, "#fff"); oval(29, 14, 4.6, 3, "#f4f0f7"); oval(28, 13, 1.6, 1.2, "#1d1018"); r(26, 15, 6, n ? 2 : 1, n ? "#7a2238" : "#2b2433"); line(34, 18, 23, 18, 3, "#8a84a0"); oval(36, 21, 6, 5, "#ffd23f"); r(33, 21, 8, 2, "#e0a012"); })),
    shell: pix(13, 12, ({ oval, r, line }) => { oval(6.5, 6, 6, 5.4, "#ff9ebb"); oval(6.5, 5, 5, 4.2, "#ffd0da"); [[3, 2], [6, 1], [9, 2]].forEach(([x, y]) => line(6.5, 10, x, y, 1, "#e0718f")); r(5, 10, 4, 2, "#e0718f"); }),
    star: pix(15, 15, ({ g, r }) => { for (let y = 0; y < 15; y++) for (let x = 0; x < 15; x++) { const dx = x - 7, dy = y - 7.4, a = Math.atan2(dy, dx) + Math.PI / 2, k = Math.abs((((a / (Math.PI * 2)) * 5) % 1 + 1) % 1 - 0.5) * 2, edge = 3 + 4.4 * k, d = Math.hypot(dx, dy); if (d < edge) { g.fillStyle = d > edge - 1.2 ? "#e0701a" : "#ff9a3c"; g.fillRect(x, y, 1, 1); } } r(5, 6, 1, 2, INK); r(9, 6, 1, 2, INK); r(6, 9, 3, 1, INK); }),
    boba: pix(16, 22, ({ r, oval, line }) => { line(10, 0, 8, 8, 2, "#ff5a8a"); r(2, 5, 12, 2, "#ffffff"); r(3, 7, 10, 13, "#e8c49a"); r(3, 7, 2, 13, "#f6dfc2"); r(4, 20, 8, 1, "#c99a6a"); r(3, 12, 10, 2, "#d9a878"); [[5, 17], [8, 18], [11, 17], [6, 14], [10, 15]].forEach(([x, y]) => oval(x, y, 1.4, 1.4, "#3a2319")); r(5, 9, 1, 2, INK); r(10, 9, 1, 2, INK); r(7, 11, 2, 1, INK); }),
    lotion: pix(14, 22, ({ r, oval }) => { r(4, 0, 6, 4, "#ffffff"); r(2, 4, 10, 17, "#ffb62e"); r(2, 4, 2, 17, "#ffd98a"); r(10, 4, 2, 17, "#e0902a"); oval(7, 12, 4, 4, "#fff6c2"); oval(7, 12, 2.6, 2.6, "#ff8a1e"); r(3, 18, 8, 1, "#fff"); }),
    dolphin: pix(54, 34, ({ oval, r, tri, line }) => { [[6, 26, 4], [12, 20, 6], [20, 15, 7.6], [29, 13, 8], [38, 15, 7], [45, 19, 5]].forEach(([x, y, n]) => oval(x, y, n, n * 0.8, "#6f94c4")); [[14, 22, 4], [22, 18, 5], [30, 17, 5.4], [38, 19, 4.6]].forEach(([x, y, n]) => oval(x, y, n, n * 0.6, "#c9dcf0")); tri([[24, 8], [30, 0], [34, 8]], "#54789f"); tri([[8, 26], [0, 22], [2, 33]], "#54789f"); line(46, 20, 53, 23, 4, "#6f94c4"); r(43, 17, 2, 2, INK); r(43, 17, 1, 1, "#fff"); line(46, 22, 52, 24, 1, "#3a5478"); tri([[28, 20], [34, 20], [26, 28]], "#54789f"); }),
    towel: pix(13, 12, ({ r }) => { r(1, 1, 11, 10, "#ff8cc6"); r(1, 3, 11, 2, "#fff8e4"); r(1, 7, 11, 2, "#fff8e4"); r(1, 1, 1, 10, "#ffc2df"); [1, 4, 7, 10].forEach((x) => r(x, 11, 2, 1, "#ff8cc6")); }),
    wet: pix(13, 12, ({ r }) => { r(1, 1, 11, 10, "#4a3a72"); r(1, 3, 11, 2, "#5a4a86"); r(1, 7, 11, 2, "#5a4a86"); }),
  };

  /* ---------- The bay ---------- */
  const SEA = 92;                                   // where the water starts
  const BOX = { l: 44, r: 190, t: 116, b: 216 };    // where the board can go
  // kind: [needs, half-width, half-depth]
  const KINDS = {
    buoy: { hw: 9, hd: 6, bump: true, img: "buoy", lift: 33 },
    log: { hw: 19, hd: 6, bump: true, img: "log", lift: 28 },
    turtle: { hw: 16, hd: 7, bump: true, img: "turtle", lift: 21, slow: 0.12, gentle: true },
    lion: { hw: 13, hd: 7, bump: true, img: "lion", lift: 36, pops: true },
    ski: { hw: 22, hd: 7, bump: true, img: "ski", lift: 40, fast: 95 },
    kelp: { hw: 24, hd: 8, img: "kelp", lift: 13, wobble: 34 },
    pelican: { hw: 18, hd: 12, img: "pelican", air: true, fast: 46 },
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
    paddle: () => noise(0.12, 0.03, 900),
    hop: () => tone(330, 660, 0.16, "triangle", 0.06),
    land: () => { noise(0.12, 0.09, 1400); tone(160, 100, 0.08, "triangle", 0.05); },
    wobble: () => tone(260, 340, 0.1, "sine", 0.06),
    splash: () => { noise(0.5, 0.2, 2400); tone(400, 90, 0.4, "sine", 0.08); },
    shell: (n) => tone(780 + (n % 8) * 60, 0, 0.06, "square", 0.04),
    star: () => [660, 880, 1175].forEach((f, i) => tone(f, 0, 0.08, "square", 0.04, i * 0.05)),
    boba: () => [392, 523, 659, 784].forEach((f, i) => tone(f, 0, 0.09, "triangle", 0.06, i * 0.06)),
    nice: () => [784, 1047].forEach((f, i) => tone(f, 0, 0.08, "square", 0.045, i * 0.06)),
    arf: () => { tone(220, 150, 0.12, "sawtooth", 0.05); tone(240, 160, 0.12, "sawtooth", 0.05, 0.16); },
    yap: () => { tone(900, 1300, 0.06, "square", 0.035); tone(1000, 1400, 0.07, "square", 0.035, 0.1); },
    wave: () => noise(0.8, 0.07, 700),
    zoom: () => tone(140, 320, 0.5, "sawtooth", 0.04),
    style: () => [523, 659, 784].forEach((f, i) => tone(f, 0, 0.09, "square", 0.04, i * 0.06)),
    go: () => [523, 784].forEach((f, i) => tone(f, 0, 0.12, "square", 0.05, i * 0.1)),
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
    [0, "Professional Swimmer"], [400, "Damp Beginner"], [1200, "Mostly Standing"], [2800, "Bay Cruiser"],
    [5500, "Board Boss"], [10000, "Sea Legs"], [18000, "Queen of the Bay"],
  ];
  let state = "title";          // title, ready, play, splash, paused, over
  let pausedFrom = "play", pausedT = 0, stateT = 0;
  let score = 0, dist = 0, towels = TOWELS, style = 1, styleT = 0, shells = 0, scroll = 0;
  let best = parseInt(store.get(BEST_KEY), 10) || 0, newBest = false, quip = "";
  let stats = { shells: 0, hops: 0, falls: 0, style: 1, waves: 0 };
  let shakeT = 0, nextT = 0, itemT = 0, waveT = 0, boostT = 0, lotion = false, safeT = 0, strokeT = 0, dolphinT = 0, kneelT = 0, why = "";
  const you = { x: 84, y: 166, vx: 0, vy: 0, z: 0, vz: 0, wob: 0, kneel: false, air: false, lean: 0 };
  const things = [], items = [], waves = [], bits = [], popups = [], wakes = [];
  let pod = null;
  const keys = { l: 0, r: 0, u: 0, d: 0, kneel: 0 };
  const drag = { on: false, x: 0, y: 0 };

  const playing = () => state === "play" || state === "ready" || state === "splash";
  function setState(s) {
    state = s;
    stateT = 0;
    const on = playing();
    pad.hidden = !(on && touch);
    pauseBtn.hidden = !on;
    if (!on) releaseAll();
  }
  const rankFor = (s) => RANKS.filter((r) => s >= r[0]).pop()[1];
  const hard = () => clamp(dist / 1100, 0, 1);
  const speed = () => 84 + hard() * 78 + Math.max(0, dist - 1100) * 0.02;
  // Morning, golden hour, then a glowing night, over and over
  const DAY_LEN = 340;
  const phase = () => (dist / DAY_LEN) % 3;

  function startGame() {
    audio();
    score = 0; dist = 0; towels = TOWELS; style = 1; styleT = 0; newBest = false; scroll = 0;
    stats = { shells: 0, hops: 0, falls: 0, style: 1, waves: 0 };
    things.length = items.length = waves.length = bits.length = popups.length = wakes.length = 0;
    pod = null;
    Object.assign(you, { x: 84, y: 166, vx: 0, vy: 0, z: 0, vz: 0, wob: 0, kneel: false, air: false, lean: 0 });
    nextT = 1600; itemT = 900; waveT = 15000; dolphinT = 26000; boostT = 0; lotion = false; safeT = 0;
    menu.hidden = true;
    overMenu.hidden = true;
    canvas.focus({ preventScroll: true });
    setState("ready");
  }

  function wobble(n, msg) {
    if (safeT > 0 || boostT > 0) return;
    you.wob = Math.min(120, you.wob + n * (you.kneel ? 0.35 : 1));
    SFX.wobble();
    if (msg) popup(msg, you.x + 10, you.y - 66, "#ffd23f");
  }
  function fall(reason) {
    if (safeT > 0 || state !== "play") return;
    if (lotion) { lotion = false; safeT = 1600; you.wob = 0; SFX.boba(); popup("SLIPPED RIGHT PAST!", you.x + 10, you.y - 66, "#ffd98a"); return; }
    stats.falls++;
    towels--;
    why = reason;
    style = 1; styleT = 0;
    SFX.splash();
    SFX.yap();
    if (!reduceMotion) shakeT = 220;
    burst(you.x, you.y - 10, 30, ["#d6f4ff", "#ffffff", "#7cc6ff"], 0.2);
    setState("splash");
  }
  function hop() {
    if (state !== "play" || you.air) return;
    you.kneel = false;
    you.air = true;
    you.vz = 188;
    stats.hops++;
    SFX.hop();
  }

  /* ---------- Things in the way ---------- */
  function spawn() {
    const h = hard(), pool = ["buoy", "kelp", "buoy", "log"];
    if (dist > 60) pool.push("turtle", "kelp");
    if (dist > 120) pool.push("pelican", "lion");
    if (dist > 230) pool.push("ski", "pelican", "lion");
    const kind = pick(pool);
    const y = KINDS[kind].air ? you.y + rand(-12, 12) : Math.random() < 0.5 ? clamp(you.y + rand(-14, 14), BOX.t, BOX.b) : rand(BOX.t, BOX.b);
    const t = { kind, x: W + 40, y: clamp(y, BOX.t, BOX.b), t: 0, hit: false, warn: kind === "ski" ? 900 : 0, up: 0 };
    if (kind === "ski") { SFX.zoom(); t.x = W + 120; }
    things.push(t);
    // Sometimes two at once, with a way through
    if (h > 0.25 && Math.random() < h * 0.5 && !KINDS[kind].air) {
      const other = t.y > 166 ? rand(BOX.t, t.y - 42) : rand(t.y + 42, BOX.b);
      if (other >= BOX.t && other <= BOX.b) things.push({ kind: pick(["buoy", "kelp", "log"]), x: W + 40 + rand(-10, 30), y: other, t: 0, hit: false, warn: 0, up: 0 });
    }
    nextT = lerp(1750, 880, h) * rand(0.75, 1.2);
  }
  function spawnItems() {
    const r = Math.random(), y = rand(BOX.t, BOX.b);
    if (r < 0.1) items.push({ kind: "boba", x: W + 20, y, t: 0 });
    else if (r < 0.16 && !lotion) items.push({ kind: "lotion", x: W + 20, y, t: 0 });
    else if (r < 0.3) items.push({ kind: "star", x: W + 20, y, t: 0 });
    else {
      const n = 5, dy = rand(-9, 9), arc = Math.random() < 0.3;
      for (let i = 0; i < n; i++) items.push({ kind: "shell", x: W + 20 + i * 18, y: clamp(y + dy * i, BOX.t, BOX.b), z: arc ? Math.sin((i / (n - 1)) * Math.PI) * 26 : 0, t: 0 });
    }
    itemT = rand(1300, 2400);
  }

  function updatePlay(dt) {
    const s = dt / 1000, v = speed() * (boostT > 0 ? 1.15 : 1);
    scroll += v * s;
    dist += (v * s) / 10;
    score += ((v * s) / 10) * style;
    // Steering
    let x = keys.r - keys.l, y = keys.d - keys.u;
    if (drag.on) { x += drag.x; y += drag.y; }
    const d = Math.hypot(x, y);
    if (d > 1) { x /= d; y /= d; }
    you.kneel = Boolean(keys.kneel) && !you.air;
    const grip = you.kneel ? 0.5 : you.air ? 0.5 : 1;
    const k = Math.min(1, s * 7);
    you.vx += (x * 88 * grip - you.vx) * k;
    you.vy += (y * 104 * grip - you.vy) * k;
    you.x = clamp(you.x + you.vx * s, BOX.l, BOX.r);
    you.y = clamp(you.y + you.vy * s, BOX.t, BOX.b);
    if (you.air) {
      you.vz -= 400 * s;
      you.z += you.vz * s;
      if (you.z <= 0) { you.z = 0; you.air = false; you.vz = 0; SFX.land(); you.wob = Math.min(120, you.wob + (boostT > 0 ? 0 : 6)); burst(you.x, you.y, 8, ["#d6f4ff", "#ffffff"], 0.1); }
    }
    // Balance: kneeling settles it fast
    const choppy = 2.2 + hard() * 3;
    you.wob = Math.max(0, you.wob + (you.kneel ? -42 : -7 + (Math.abs(you.vy) > 70 ? choppy * 2 : 0)) * s);
    if (boostT > 0) { boostT -= dt; you.wob = Math.max(0, you.wob - 60 * s); }
    if (safeT > 0) safeT -= dt;
    if (you.wob >= 100) { fall(why === "pelican" ? why : "wobble"); return; }
    if (you.wob < 20) why = "";
    // Standing builds style, kneeling loses it
    if (you.kneel) { kneelT += dt; if (kneelT > 350 && style > 1) { style = 1; popup("STYLE LOST", you.x, you.y - 60, "#c9b8f2"); } styleT = 0; }
    else {
      kneelT = 0;
      if (you.wob < 70) styleT += dt;
      if (styleT > 4500 && style < 5) { style++; styleT = 0; stats.style = Math.max(stats.style, style); SFX.style(); popup(`STANDING x${style}!`, you.x + 14, you.y - 70, "#7dff9d"); }
    }
    if (!you.air && (strokeT -= dt) <= 0) { strokeT = 620; SFX.paddle(); }
    if (!reduceMotion && Math.random() < 0.5 && you.z < 2) wakes.push({ x: you.x - 48, y: you.y + rand(-4, 5), t: 0 });

    if ((nextT -= dt) <= 0) spawn();
    if ((itemT -= dt) <= 0) spawnItems();
    if ((waveT -= dt) <= 0) {
      const n = 1 + Math.floor(hard() * 2.4);
      for (let i = 0; i < n; i++) waves.push({ x: W + 50 + i * 105, hit: false });
      SFX.wave();
      popup(n > 1 ? `${n} WAVES!` : "BIG WAVE!", W - 70, 108, "#ffffff");
      waveT = lerp(19000, 11000, hard()) * rand(0.9, 1.2);
    }
    if (!pod && (dolphinT -= dt) <= 0) { pod = { x: -60, t: 0 }; dolphinT = 34000; popup("DOLPHINS!", 60, 108, "#bfe6ff"); SFX.star(); }
    if (pod) {
      pod.t += dt;
      pod.x += 118 * s;
      if (Math.floor(pod.t / 330) !== Math.floor((pod.t - dt) / 330) && pod.x > 130 && pod.x < W) items.push({ kind: "shell", x: pod.x, y: clamp(166 + Math.sin(pod.t / 500) * 40, BOX.t, BOX.b), t: 0 });
      if (pod.x > W + 80) pod = null;
    }

    for (let i = things.length - 1; i >= 0; i--) {
      const t = things[i], T = KINDS[t.kind];
      t.t += dt;
      t.x -= (v * (T.slow ? 1 - T.slow : 1) + (T.fast || 0)) * s;
      if (T.pops) t.up = clamp((W - 60 - t.x) / 46, 0, 1);
      if (T.pops && t.up > 0.5 && !t.said) { t.said = true; SFX.arf(); popup("ARF ARF!", t.x, t.y - 40, "#ffd98a"); }
      if (!t.hit && Math.abs(t.x - you.x - 10) < T.hw + (T.air ? 12 : 18) && Math.abs(t.y - you.y) < T.hd + 6) {
        if (T.air) { if (Math.abs(t.x - you.x) < T.hw + 4 && !you.kneel) { t.hit = true; why = "pelican"; wobble(72, "BONK!"); burst(you.x, you.y - 56, 8, ["#c4ae8e", "#9a8468"], 0.1); } }
        else if (you.z < 9 && !(T.pops && t.up < 0.4)) {
          t.hit = true;
          if (T.wobble) { wobble(T.wobble, "KELP!"); burst(you.x + 20, you.y, 6, ["#8fa83c", "#6f8a2e"], 0.08); }
          else if (T.gentle) { wobble(52, "EXCUSE ME, SIR"); }
          else { fall(t.kind); if (state === "splash") return; }
        }
      }
      if (!t.cleared && t.x < you.x - 40) { t.cleared = true; if (T.bump && Math.abs(t.y - you.y) < 16 && you.z > 2) { score += 25 * style; popup(`HOP! +${25 * style}`, you.x, you.y - 66, "#7dff9d"); SFX.nice(); } else if (T.air && you.kneel) { score += 25; popup("DUCKED! +25", you.x, you.y - 56, "#7dff9d"); SFX.nice(); } }
      if (t.x < -80) things.splice(i, 1);
    }
    for (let i = items.length - 1; i >= 0; i--) {
      const q = items[i];
      q.x -= v * s;
      q.t += dt;
      if (Math.abs(q.x - you.x - 4) < 36 && Math.abs(q.y - you.y) < 13 && Math.abs((q.z || 0) - you.z) < 24) {
        items.splice(i, 1);
        burst(q.x, q.y - 6, 5, ["#ffffff", "#ffd23f", "#ff9ebb"], 0.08);
        if (q.kind === "shell") { shells++; stats.shells++; score += 10; SFX.shell(shells); if (stats.shells % 25 === 0) popup("25 SHELLS!", you.x, you.y - 70, "#ff9ebb"); }
        else if (q.kind === "star") { score += 50; SFX.star(); popup("+50", q.x, q.y - 20, "#ff9a3c"); }
        else if (q.kind === "boba") { boostT = 6000; you.wob = 0; SFX.boba(); popup("BOBA BALANCE!", you.x, you.y - 70, "#e8c49a"); }
        else { lotion = true; SFX.boba(); popup("SUNSCREEN! One free bump", you.x + 20, you.y - 70, "#ffd98a"); }
      } else if (q.x < -20) items.splice(i, 1);
    }
    for (let i = waves.length - 1; i >= 0; i--) {
      const w = waves[i];
      w.x -= (v + 46) * s;
      if (!w.hit && Math.abs(w.x - you.x) < 12) {
        w.hit = true;
        stats.waves++;
        if (you.z > 9) { score += 40 * style; SFX.nice(); popup(`OVER IT! +${40 * style}`, you.x, you.y - 70, "#7dff9d"); }
        else wobble(66, you.kneel ? "HOLD ON!" : "WHOA WHOA WHOA");
      }
      if (w.x < -60) waves.splice(i, 1);
    }
  }

  function endGame() {
    score = Math.floor(score);
    if (score > best) { best = score; newBest = score > 0; store.set(BEST_KEY, String(best)); }
    if (why === "pelican") quip = "The pelican wasn't even sorry.";
    else if (why === "ski") quip = "Who keeps renting to that raccoon?";
    else if (why === "lion") quip = "The sea lion gives your dismount a 9.";
    else if (why === "wobble") quip = "Mostly standing. Occasionally swimming.";
    else quip = pick(["Peaches stayed dry. Somehow.", "The water was lovely, anyway.", "Technically, swimming is also cardio.", "Mostly standing. Occasionally swimming."]);
    SFX.end();
    setState("over");
    if (score > 0 && window.YvyScores) {
      setTimeout(() => {
        if (state === "over") YvyScores.show({ game: "paddleboard-panic", score, onPlayAgain: startGame, onClose: () => canvas.focus({ preventScroll: true }) });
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
    if (state === "ready") { scroll += 60 * (dt / 1000); if (stateT > 1500) { setState("play"); SFX.go(); } }
    if (state === "play") updatePlay(dt);
    if (state === "splash") {
      scroll += 20 * (dt / 1000);
      if (stateT > 1700) {
        if (towels <= 0) endGame();
        else {
          // Anything close by drifts off while she climbs back on
          for (let i = things.length - 1; i >= 0; i--) if (things[i].x < 250) things.splice(i, 1);
          waves.length = 0;
          Object.assign(you, { z: 0, vz: 0, vx: 0, vy: 0, wob: 0, air: false });
          safeT = 2200; nextT = Math.max(nextT, 900);
          setState("play");
        }
      }
    }
    if (state === "over" && stateT > 700 && overMenu.hidden) {
      overMenu.hidden = false;
      document.getElementById("again").focus({ preventScroll: true });
    }
    for (let i = wakes.length - 1; i >= 0; i--) { const w = wakes[i]; w.t += dt; w.x -= speed() * 0.6 * (dt / 1000); if (w.t > 700) wakes.splice(i, 1); }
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
  // Sky and water for each time of day, painted once; a wide beach strip scrolls in front of the sky
  function paintSky(sky, sea, sun, night) {
    const c = document.createElement("canvas");
    c.width = W; c.height = H;
    const g = c.getContext("2d");
    const r = (x, y, w, h, color) => { g.fillStyle = color; g.fillRect(Math.round(x), Math.round(y), w, h); };
    const oval = (cx, cy, rx, ry, color) => { g.fillStyle = color; for (let y = Math.floor(cy - ry); y <= cy + ry; y++) { const dy = (y + 0.5 - cy) / ry; if (dy * dy > 1) continue; const half = Math.sqrt(1 - dy * dy) * rx; g.fillRect(Math.round(cx - half), y, Math.round(cx + half) - Math.round(cx - half), 1); } };
    sky.forEach((col, i) => r(0, (i * 78) / sky.length, W, 78 / sky.length + 1, col));
    if (night) { [[20, 34], [66, 46], [110, 30], [150, 52], [196, 36], [240, 28], [284, 50], [306, 34]].forEach(([x, y]) => { r(x, y - 1, 1, 3, "#fff6c2"); r(x - 1, y, 3, 1, "#fff6c2"); }); oval(250, 48, 11, 11, "#fff6c2"); oval(254, 45, 9, 9, sky[1]); }
    else { oval(250, sun.y, 18, 18, sun.a); oval(250, sun.y, 15, 15, sun.b); [[40, 42], [120, 32], [300, 36]].forEach(([x, y]) => { oval(x, y + 4, 18, 4, "rgba(255,255,255,.5)"); oval(x - 5, y, 9, 6, "rgba(255,255,255,.75)"); oval(x + 6, y + 1, 8, 5, "rgba(255,255,255,.75)"); }); }
    const n = sea.length;
    sea.forEach((col, i) => { const y0 = SEA + ((H - SEA) * i * i) / (n * n), y1 = SEA + ((H - SEA) * (i + 1) * (i + 1)) / (n * n); r(0, y0, W, y1 - y0 + 1, col); });
    return c;
  }
  const SKIES = [
    paintSky(["#7cc6f5", "#92d2f8", "#aadefa", "#c4eafc", "#e0f5fd"], ["#6fd0e0", "#4fc0da", "#3aaed2", "#2f9cc8", "#288cbc"], { y: 46, a: "#ffe9a8", b: "#ffd23f" }),
    paintSky(["#7a5cc4", "#b070cc", "#e888b8", "#ffa890", "#ffd08a"], ["#f2a48c", "#d986a0", "#b474b4", "#8a66b8", "#6a5cae"], { y: 66, a: "#ffc27a", b: "#ffe08a" }),
    paintSky(["#171040", "#201650", "#2c1e64", "#3a2a78", "#4a3a8c"], ["#2c3a86", "#243078", "#1d286a", "#18205c", "#141a50"], null, true),
  ];
  const BEACH = pix(480, 50, ({ r, oval, tri, line }) => {
    // Hills, hotels, palms and umbrellas along the shore (tiles every 480)
    [[40, 34, 70, 22], [170, 36, 90, 20], [300, 34, 80, 24], [430, 36, 70, 20]].forEach(([x, y, a, b]) => oval(x, y, a, b, "#7fa8b8"));
    [[60, 18, 22, 24], [96, 24, 16, 18], [214, 14, 26, 28], [250, 22, 18, 20], [366, 20, 20, 22], [398, 26, 26, 16]].forEach(([x, y, w, h], i) => { r(x, y, w, h, ["#fff0e0", "#ffd6c2", "#f6e2ff", "#e0f2ff"][i % 4]); r(x, y, 2, h, "#ffffff"); for (let yy = y + 3; yy < y + h - 3; yy += 5) for (let xx = x + 4; xx < x + w - 3; xx += 5) r(xx, yy, 2, 2, "#7cb0d0"); r(x, y - 2, w, 2, "#e8805a"); });
    r(0, 41, 480, 9, "#f2dcae"); r(0, 41, 480, 1, "#fff0cc"); r(0, 48, 480, 2, "#e0c490");
    for (let i = 0; i < 80; i++) r((i * 37) % 480, 42 + (i % 6), 2, 1, "#e0c490");
    [[20, 8], [130, 12], [182, 6], [290, 10], [344, 8], [452, 12]].forEach(([x, h]) => { line(x, 44, x + 3, h + 6, 2, "#8a5a38"); [[-9, 4], [-6, -2], [8, -3], [11, 4], [0, -5], [5, 7]].forEach(([dx, dy]) => line(x + 3, h + 5, x + 3 + dx, h + 5 + dy, 2, "#3f8f5a")); r(x + 1, h + 6, 2, 2, "#6b4a2e"); });
    [[44, "#ff5a8a"], [112, "#ffd23f"], [160, "#7cc6ff"], [276, "#ff8a1e"], [330, "#a8e384"], [424, "#ff8cc6"]].forEach(([x, c]) => { r(x, 34, 1, 12, "#fff8e4"); oval(x + 0.5, 34, 9, 4, c); r(x - 9, 34, 19, 4, "#f2dcae"); for (let i = -8; i < 9; i += 6) r(x + i, 31, 3, 3, "#fff8e4"); r(x + 6, 44, 9, 2, c); });
  });

  function drawWater(now) {
    const p = phase(), a = Math.floor(p), f = p - a, mix = clamp((f - 0.75) / 0.25, 0, 1);
    ctx.drawImage(SKIES[a], 0, 0, W, H);
    if (mix > 0) { ctx.globalAlpha = mix; ctx.drawImage(SKIES[(a + 1) % 3], 0, 0, W, H); ctx.globalAlpha = 1; }
    const night = (a === 2 ? 1 - mix : 0) + (a === 1 ? mix : 0), gold = (a === 1 ? 1 - mix : 0) + (a === 0 ? mix : 0);
    const bx = Math.round(scroll * 0.18) % 480;
    ctx.drawImage(BEACH, -bx, 44); ctx.drawImage(BEACH, 480 - bx, 44);
    if (night > 0) { ctx.fillStyle = `rgba(20, 14, 60, ${night * 0.62})`; ctx.fillRect(0, 44, W, 50); ctx.fillStyle = `rgba(255, 224, 130, ${night})`; for (let i = 0; i < 26; i++) { const x = ((i * 53 - bx * 1) % 480 + 480) % 480; if (x < W) ctx.fillRect(x, 66 + ((i * 7) % 18), 2, 2); } }
    else if (gold > 0) { ctx.fillStyle = `rgba(255, 120, 90, ${gold * 0.22})`; ctx.fillRect(0, 44, W, 50); }
    // Ripples, faster up close
    for (let i = 0; i < 60; i++) {
      const row = i % 15, y = SEA + 5 + row * row * 0.62 + row * 1.2, sp = 0.3 + row * 0.06;
      const x = ((i * 97 - scroll * sp) % (W + 60) + W + 60) % (W + 60) - 40, w = 6 + row;
      ctx.fillStyle = night > 0.5 ? (i % 3 ? "rgba(90, 120, 220, .5)" : "rgba(90, 255, 240, .75)") : gold > 0.5 ? "rgba(255, 224, 190, .5)" : "rgba(255, 255, 255, .45)";
      ctx.fillRect(Math.round(x), Math.round(y + (reduceMotion ? 0 : Math.sin(now / 500 + i) * 1.5)), w, 1);
      if (row > 8) ctx.fillRect(Math.round(x + w * 0.4), Math.round(y + 2), Math.round(w * 0.6), 1);
    }
    return night;
  }
  function drawYou(now, night) {
    if (state === "splash") {
      // Occasionally swimming
      const k = stateT / 1700, bob = reduceMotion ? 0 : Math.round(Math.sin(now / 150) * 2);
      ctx.save(); ctx.translate(Math.round(you.x + 4), Math.round(you.y) + 1); ctx.rotate(k < 0.15 ? -k * 1.4 : -0.06); ctx.drawImage(BOARD, -56, -12); ctx.restore();
      sprite(PUP[reduceMotion ? 0 : Math.floor(now / 140) % 2], you.x + 14, you.y - 40 + bob, 1);
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, you.y + 8); ctx.clip(); ctx.drawImage(YVY.yikes, Math.round(you.x - 62), Math.round(you.y - 34 + bob + Math.max(0, 20 - k * 100))); ctx.restore();
      ctx.fillStyle = "#d6f4ff"; for (let i = 0; i < 6; i++) ctx.fillRect(Math.round(you.x - 58 + i * 8 + Math.sin(now / 100 + i) * 3), Math.round(you.y + 6 + (i % 2) * 2), 7, 2);
      return;
    }
    const shake = you.wob / 100, tilt = reduceMotion ? 0 : Math.sin(now / lerp(260, 90, shake)) * shake * 0.2;
    const bob = you.z > 0 || reduceMotion ? 0 : Math.round(Math.sin(now / 300));
    ctx.fillStyle = night > 0.5 ? "rgba(90, 255, 240, .3)" : "rgba(20, 60, 110, .3)";
    ctx.beginPath(); ctx.ellipse(Math.round(you.x + 4), Math.round(you.y) + 4, 56 - you.z * 0.4, 7, 0, 0, Math.PI * 2); ctx.fill();
    if (safeT > 0 && !reduceMotion && Math.floor(now / 90) % 2) return;
    ctx.save();
    ctx.translate(Math.round(you.x + 4), Math.round(you.y - you.z) + bob);
    ctx.rotate(tilt * 0.35);
    ctx.drawImage(BOARD, -56, -12);
    const pup = PUP[reduceMotion ? 0 : Math.floor(now / 260) % 2];
    ctx.drawImage(pup, 18, -40 - (you.air && !reduceMotion ? 5 : 0));
    ctx.rotate(tilt * 0.8);
    const pose = you.air ? "hop" : you.kneel ? "kneel" : you.wob > 62 ? "yikes" : Math.floor(now / 310) % 2 && !reduceMotion ? "stand1" : "stand0";
    ctx.drawImage(YVY[pose], -50, pose === "kneel" ? -72 : -71);
    ctx.restore();
    if (lotion) sparkles(you.x - 6, you.y - 34 - you.z, 32, now, "#ffd98a");
    if (boostT > 0) sparkles(you.x - 6, you.y - 34 - you.z, 28, now, "#e8c49a");
    // Wobble meter
    if (you.wob > 4) { const w = you.wob; bar(you.x - 26, you.y - 80 - you.z + (you.kneel ? 12 : 0), 34, 3, w / 100, w > 70 ? (reduceMotion || Math.floor(now / 120) % 2 ? "#ff5a6e" : "#fff") : w > 40 ? "#ffd23f" : "#7dff9d", "#4a3a72"); }
  }
  function drawWave(w, now, night) {
    // A swell that runs the whole width of the water
    for (let y = SEA + 14; y < H; y += 3) {
      const k = (y - SEA) / (H - SEA), x = w.x + (y - 166) * 0.22 + (reduceMotion ? 0 : Math.sin(now / 160 + y * 0.2) * 2), wide = 8 + k * 16, tall = 4 + k * 10;
      ctx.fillStyle = night > 0.5 ? "#2f4cb0" : "#2f8cc0"; ctx.fillRect(Math.round(x - wide * 0.3), Math.round(y - tall * 0.5), Math.round(wide * 1.2), 4);
      ctx.fillStyle = night > 0.5 ? "#4a6ad8" : "#6fc4e8"; ctx.fillRect(Math.round(x - wide * 0.4), Math.round(y - tall * 0.8), Math.round(wide * 0.7), 4);
      ctx.fillStyle = night > 0.5 ? "#7dfff0" : "#ffffff"; ctx.fillRect(Math.round(x - wide * 0.6), Math.round(y - tall), Math.round(wide * 0.45), 3);
    }
  }
  function drawThing(t, now, night) {
    const T = KINDS[t.kind], f = reduceMotion ? 0 : Math.floor(now / 160 + t.y) % 2;
    let img = IMG[T.img];
    if (Array.isArray(img)) img = img[f];
    const bob = reduceMotion ? 0 : Math.round(Math.sin(now / 280 + t.x * 0.02 + t.y));
    if (T.air) {
      ctx.fillStyle = "rgba(20, 40, 80, .3)"; ctx.beginPath(); ctx.ellipse(t.x, t.y + 3, 16, 3, 0, 0, Math.PI * 2); ctx.fill();
      sprite(img, t.x - 27, t.y - 72 + bob * 2);
      if (t.x > you.x + 40 && t.x < W + 10 && (reduceMotion || Math.floor(now / 140) % 2)) text("DUCK!", clamp(t.x, 30, W - 30), t.y - 80, { size: 6, color: "#ffd23f" });
      return;
    }
    if (T.pops && t.up < 1) {
      if (t.up <= 0) { ctx.fillStyle = "#d6f4ff"; for (let i = 0; i < 5; i++) ctx.fillRect(Math.round(t.x - 12 + i * 6), Math.round(t.y - 2 - ((now / 60 + i * 3) % 7)), 2, 2); return; }
      ctx.save(); ctx.beginPath(); ctx.rect(t.x - 30, t.y - 60, 60, 64); ctx.clip(); sprite(img, t.x - img.width / 2, t.y - T.lift * t.up); ctx.restore();
      return;
    }
    ctx.fillStyle = night > 0.5 ? "rgba(90, 255, 240, .35)" : "rgba(255, 255, 255, .45)"; ctx.beginPath(); ctx.ellipse(Math.round(t.x), Math.round(t.y) + 3, T.hw + 5, 4, 0, 0, Math.PI * 2); ctx.fill();
    sprite(img, t.x - img.width / 2, t.y - T.lift + bob + (T.img === "kelp" ? 2 : 0));
    if (t.kind === "ski") { ctx.fillStyle = "#ffffff"; for (let i = 0; i < 5; i++) ctx.fillRect(Math.round(t.x + 28 + i * 6), Math.round(t.y - 6 - ((now / 30 + i * 5) % 12)), 4, 3); if (t.x > W - 10) { ctx.fillStyle = "#e8352e"; ctx.fillRect(W - 20, t.y - 24, 16, 18); text("!", W - 11.5, t.y - 14, { size: 10 }); ctx.fillStyle = "rgba(255, 210, 63, .28)"; ctx.fillRect(0, t.y - 7, W, 13); } }
  }
  function drawScene(now) {
    const night = drawWater(now);
    if (pod) [0, 1, 2].forEach((i) => { const t = pod.t / 420 + i * 0.9, z = Math.sin(t), x = pod.x - i * 46, y = 112 + i * 10; if (z > -0.2) { ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, y + 6); ctx.clip(); ctx.translate(x, y - z * 26); ctx.rotate(-Math.cos(t) * 0.5); ctx.drawImage(IMG.dolphin, -27, -17); ctx.restore(); } if (Math.abs(z) < 0.3) { ctx.fillStyle = "#d6f4ff"; ctx.fillRect(Math.round(x - 10), y + 3, 20, 2); } });
    wakes.forEach((w) => { ctx.globalAlpha = (1 - w.t / 700) * 0.6; ctx.fillStyle = night > 0.5 ? "#7dfff0" : "#ffffff"; ctx.fillRect(Math.round(w.x), Math.round(w.y), 8, 1); ctx.globalAlpha = 1; });
    const list = things.map((t) => [KINDS[t.kind].air ? t.y + 30 : t.y, () => drawThing(t, now, night)]);
    items.forEach((q) => list.push([q.y, () => {
      const img = IMG[q.kind], b = reduceMotion ? 0 : Math.round(Math.sin(now / 200 + q.x * 0.03) * 2);
      ctx.fillStyle = "rgba(20, 60, 110, .25)"; ctx.fillRect(Math.round(q.x - 6), Math.round(q.y + 1), 12, 2);
      centered(img, q.x, q.y - 7 - (q.z || 0) + b);
      if (q.kind === "boba" || q.kind === "lotion") sparkles(q.x, q.y - 8, 15, now, "#fff6c2");
    }]));
    list.push([you.y, () => drawYou(now, night)]);
    waves.forEach((w) => drawWave(w, now, night));
    list.sort((a, b) => a[0] - b[0]).forEach((t) => t[1]());
    if (night > 0.3 && !reduceMotion) { ctx.fillStyle = "#7dfff0"; for (let i = 0; i < 16; i++) { const t = now / 700 + i * 2.3, x = ((i * 71 - scroll * 0.7) % (W + 20) + W + 20) % (W + 20) - 10, y = 106 + ((i * 37) % 128); ctx.globalAlpha = (Math.sin(t) + 1) * 0.35 * night; ctx.fillRect(Math.round(x), y, 2, 2); } ctx.globalAlpha = 1; }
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
    text(String(Math.floor(score)), 6, 10, { align: "left", size: 8, outline: false });
    text(`${Math.floor(dist)}m`, 92, 10, { size: 7, outline: false, color: "#bfe6ff" });
    text(`STANDING x${style}`, 168, 7, { size: 6, outline: false, color: style > 1 ? "#7dff9d" : "#c9b8f2" });
    bar(134, 14, 68, 2, style >= 5 ? 1 : styleT / 4500, "#7dff9d", "#4a3a72");
    sprite(IMG.shell, 214, 4); text(String(stats.shells), 231, 10, { size: 7, align: "left", outline: false });
    for (let i = 0; i < TOWELS; i++) sprite(i < towels ? IMG.towel : IMG.wet, 268 + i * 16, 4);
  }

  function drawTitle(now) {
    panel(14, 28, 292, 206);
    text("Paddleboard Panic", W / 2, 52, { font: "logo", size: 34, color: "#3fd0c4", outline: INK, ow: 5 });
    text("Stay (mostly) standing!", W / 2, 76, { size: 7, color: "#d4377f", outline: false });
    const rows = [
      [IMG.buoy, "STEER AROUND, OR HOP OVER", 0.45],
      [IMG.pelican[0], "PELICAN? KNEEL!", 0.45],
      [YVY.kneel, "KNEELING STOPS THE WOBBLE", 0.34],
      [YVY.stand0, "STANDING MULTIPLIES POINTS", 0.28],
      [IMG.boba, "BOBA = PERFECT BALANCE", 0.8],
    ];
    rows.forEach(([img, label, s], i) => { const y = 95 + i * 18; centered(img, 40, y, s); text(label, 60, y, { size: 6, align: "left", color: INK, outline: false }); });
    if (best) text(`BEST ${best}`, 296, 40, { size: 5, align: "right", color: "#7d5ad4", outline: false });
    const b = reduceMotion ? 0 : Math.round(Math.sin(now / 300) * 2), f = reduceMotion ? 0 : Math.floor(now / 310) % 2;
    ctx.drawImage(BOARD, 196, 204 + b); ctx.drawImage(PUP[f], 268, 174 + b); ctx.drawImage(YVY[f ? "stand1" : "stand0"], 206, 142 + b);
  }
  function drawOver(now) {
    panel(26, 34, 268, 198);
    text("All wet!", W / 2, 58, { font: "logo", size: 34, color: "#ffa31a", outline: INK, ow: 5 });
    text(`SCORE ${score}`, W / 2, 84, { size: 10, color: INK, outline: false });
    if (newBest) { if (reduceMotion || Math.floor(now / 300) % 2 === 0) text("NEW BEST!", W / 2, 99, { size: 7, color: "#ff5a3c", outline: false }); }
    else text(`BEST ${best}`, W / 2, 99, { size: 7, color: "#7d5ad4", outline: false });
    text(`PADDLED ${Math.floor(dist)}m   SHELLS ${stats.shells}`, W / 2, 117, { size: 7, color: INK, outline: false });
    text(`HOPS ${stats.hops}   BEST STANDING x${stats.style}`, W / 2, 130, { size: 7, color: INK, outline: false });
    text(quip, W / 2, 146, { size: 5, color: "#7d5ad4", outline: false });
    text(`RANK: ${rankFor(score).toUpperCase()}`, W / 2, 161, { size: 7, color: "#ff5a3c", outline: false });
    sprite(IMG.lion[reduceMotion ? 0 : Math.floor(now / 300) % 2], 38, 182, 1, true); sprite(PUP[0], 244, 184, 1, true);
  }

  function draw(now) {
    ctx.setTransform(K, 0, 0, K, 0, 0);
    ctx.imageSmoothingEnabled = false;
    if (state === "title") { drawWater(now); drawTitle(now); return; }
    if (shakeT > 0) ctx.translate(Math.round(rand(-2, 2)), Math.round(rand(-2, 2)));
    drawScene(now);
    drawFx();
    drawHud(now);
    if (state === "ready") text(stateT < 1050 ? "Ready?" : "GO!", W / 2, 84, { font: "logo", size: 42, color: "#ffd23f", outline: INK, ow: 6 });
    else if (state === "splash" && stateT < 1300) text("SPLASH!", W / 2, 84, { font: "logo", size: 40, color: "#7cc6ff", outline: INK, ow: 6 });
    else if (state === "paused") drawPaused();
    else if (state === "over") drawOver(now);
  }

  /* ---------- Input ---------- */
  function releaseAll() {
    Object.keys(keys).forEach((k) => { keys[k] = 0; });
    endDrag();
    padHop.classList.remove("is-down");
    padKneel.classList.remove("is-down");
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

  // Touch: a little joystick at the bottom left, and anywhere on the water works as one too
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
  padHop.addEventListener("pointerdown", (e) => { e.preventDefault(); padHop.classList.add("is-down"); hop(); });
  ["pointerup", "pointercancel", "pointerleave"].forEach((t) => padHop.addEventListener(t, () => padHop.classList.remove("is-down")));
  padKneel.addEventListener("pointerdown", (e) => { e.preventDefault(); try { padKneel.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ } padKneel.classList.add("is-down"); keys.kneel = 1; });
  ["pointerup", "pointercancel"].forEach((t) => padKneel.addEventListener(t, () => { padKneel.classList.remove("is-down"); keys.kneel = 0; }));
  pad.addEventListener("contextmenu", (e) => e.preventDefault());

  const MOVES = { a: "l", d: "r", w: "u", s: "d", arrowleft: "l", arrowright: "r", arrowup: "u", arrowdown: "d", shift: "kneel", c: "kneel", x: "kneel" };
  window.addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.key === "Tab") return;
    if (scoresOpen()) return; // typing initials
    if (e.target.tagName === "BUTTON" && (e.key === " " || e.key === "Enter")) return; // let buttons work
    const key = e.key.toLowerCase();
    let handled = true;
    if (playing() && MOVES[key]) keys[MOVES[key]] = 1;
    else if (key === " " && playing()) { if (!e.repeat) hop(); }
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
