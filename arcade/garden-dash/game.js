/*
 * 🌱 Garden Society Dash: a tiny YvyGrounds arcade game, Diner Dash style.
 * The Garden Society keeps the garden going! Beds ask for seeds, water,
 * weeding, compost and harvesting, each with a patience meter. Grab the right
 * tool from the shed, tap the bed, and bring the harvest to the farm stand.
 * Five garden days, each busier than the last.
 *
 * The ten students are placeholders (Player 1-10) until Yvy describes them.
 *
 * Plain canvas, no libraries. Drawn on a 320x240 "pixel" grid, scaled K times.
 */
(function () {
  "use strict";

  const W = 320, H = 240, K = 3;
  const HUD_H = 20;
  const SPEED = 140;            // how fast the student walks (px/s)
  const WORK_MS = 450;          // time spent doing a job at a bed
  const HANDS = 2;              // things you can carry at once
  const SAVE_KEY = "yvy-garden-dash";
  const MUTE_KEY = "yvy-arcade-muted";

  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");
  const muteBtn = document.getElementById("mute");
  const dropBtn = document.getElementById("dropBtn");      // empty hands, for touch screens (same as X)
  const titleMenu = document.getElementById("titleMenu");
  const selectMenu = document.getElementById("select");
  const daysMenu = document.getElementById("days");
  const endMenu = document.getElementById("endMenu");
  const embedded = window.self !== window.top;
  if (embedded) document.body.classList.add("embedded");
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const store = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* storage blocked */ } },
  };
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = (list) => list[Math.floor(Math.random() * list.length)];
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  if (document.fonts) {
    document.fonts.load('8px "Press Start 2P"');
    document.fonts.load('40px "Chewy"');
  }

  /* ---------- Pixel art ---------- */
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
  // Tools and veggies (18 x 18 each; fx() draws them 12 or 24 wide)
  const FX = {
    "💧": pix(18, 18, ({ r, oval, line }) => { r(4, 6, 8, 9, "#3fb8b0"); r(4, 6, 2, 9, "#8ae8dc"); r(10, 6, 2, 9, "#2a8f90"); oval(8, 6, 4, 1.6, "#bff5ee"); r(4, 14, 8, 1, "#2a8f90"); line(11, 11, 15, 5, 2, "#2a8f90"); r(14, 3, 3, 2, "#8ae8dc"); line(3, 7, 1, 9, 1, "#2a8f90"); line(1, 9, 2, 13, 1, "#2a8f90"); line(2, 13, 4, 13, 1, "#2a8f90"); r(5, 3, 6, 1, "#2a8f90"); r(4, 4, 1, 2, "#2a8f90"); r(11, 4, 1, 2, "#2a8f90"); r(7, 9, 2, 2, "#ffffff"); r(15, 7, 1, 2, "#7cc6ff"); r(17, 6, 1, 2, "#7cc6ff"); r(16, 10, 1, 2, "#4ab0ff"); }),
    "🌱": pix(18, 18, ({ r, oval, line }) => { r(3, 2, 12, 15, "#fff8e4"); r(3, 2, 12, 3, "#ff8cc6"); r(3, 2, 2, 15, "#ffffff"); r(13, 2, 2, 15, "#e0d0b4"); r(3, 16, 12, 1, "#e0d0b4"); line(9, 14, 9, 9, 1, "#2f7a38"); oval(6.5, 8.5, 2.6, 2, "#4fa64a"); oval(11.5, 8.5, 2.6, 2, "#7fd06a"); r(6, 14, 7, 1, "#8f5f38"); r(5, 3, 8, 1, "#fff0f8"); }),
    "🌿": pix(18, 18, ({ line, oval, r }) => { line(9, 17, 9, 5, 1, "#2f7a38"); [[5, 13, 4, 10], [5, 9, 3, 6], [13, 13, 14, 10], [13, 9, 15, 6], [9, 4, 9, 1]].forEach(([x, y, a, b], i) => { line(9, y + 2, a, b, 2, i % 2 ? "#4fa64a" : "#3f8f3a"); oval(a, b, 2, 2, i % 2 ? "#8ad46a" : "#6fc45a"); }); r(8, 1, 3, 3, "#ffd23f"); r(9, 2, 1, 1, "#ff8a1e"); r(6, 16, 7, 2, "#8f5f38"); }),
    "🧺": pix(18, 18, ({ r, oval, line }) => { line(4, 9, 5, 4, 1, "#8f5f38"); line(5, 4, 12, 4, 2, "#a8714a"); line(13, 4, 14, 9, 1, "#8f5f38"); oval(6, 8, 2.6, 2.6, "#e8352e"); oval(11, 8, 2.6, 2.4, "#ff9a3c"); oval(8.6, 7, 2.4, 2.4, "#6fc45a"); r(2, 9, 14, 2, "#d9a670"); r(3, 11, 12, 5, "#b57f4e"); r(4, 16, 10, 1, "#8f5f38"); for (let i = 0; i < 6; i++) r(3 + i * 2, 11 + (i % 2) * 2, 1, 3, "#8f5f38"); r(2, 9, 14, 1, "#f0c890"); }),
    "🪱": pix(18, 18, ({ r, oval }) => { r(3, 10, 12, 7, "#8f5f38"); r(3, 10, 12, 1, "#c98f5e"); r(3, 13, 12, 1, "#6f452a"); oval(9, 10, 6, 2.4, "#4a2f22"); r(6, 9, 2, 1, "#6b4632"); r(11, 10, 2, 1, "#6b4632"); [[8, 8, 2.6], [7, 5, 2.6], [10, 3.4, 2.8]].forEach(([x, y, n]) => oval(x, y, n, n, "#e0718f")); [[8, 7.4, 2], [7, 4.4, 2], [10, 3, 2.3]].forEach(([x, y, n]) => oval(x, y, n, n, "#ff9eb5")); r(9, 2, 1, 2, "#2b1a52"); r(11, 2, 1, 2, "#2b1a52"); }),
    "🍅": pix(18, 18, ({ oval, r, line }) => { oval(9, 11, 7, 6, "#b0211a"); oval(8.6, 10.4, 6.2, 5.2, "#e8352e"); oval(6.4, 8.4, 2.2, 1.6, "#ff8a78"); r(5, 7, 1, 1, "#fff"); [[5, 5], [13, 5], [9, 8], [7, 4], [11, 4]].forEach(([x, y]) => line(9, 5, x, y, 1, "#3f8f2e")); line(9, 5, 10, 1, 1, "#2f6b24"); }),
    "🥕": pix(18, 18, ({ tri, line, r }) => { tri([[4, 6], [13, 6], [8, 17]], "#d9620b"); tri([[5, 6], [12, 6], [8, 15]], "#ff8a1e"); r(6, 7, 2, 4, "#ffb66b"); r(8, 9, 3, 1, "#d9620b"); r(6, 12, 2, 1, "#d9620b"); line(8, 6, 4, 1, 2, "#3f8f3a"); line(8, 6, 9, 1, 2, "#4fa64a"); line(8, 6, 13, 2, 2, "#3f8f3a"); r(4, 1, 1, 2, "#8ad46a"); r(9, 1, 1, 3, "#8ad46a"); r(13, 2, 1, 2, "#8ad46a"); }),
    "🥒": pix(18, 18, ({ line, r }) => { line(4, 14, 14, 4, 6, "#1f4a24"); line(4, 13, 13, 4, 5, "#2f6b34"); line(4, 12, 12, 4, 2, "#5fa860"); [[5, 13], [8, 10], [11, 7], [8, 13], [11, 10]].forEach(([x, y]) => r(x, y, 1, 1, "#a8dca0")); r(15, 1, 2, 3, "#c9b06a"); }),
    "🍓": pix(18, 18, ({ oval, tri, r, line }) => { oval(9, 9, 6, 4.6, "#c9284e"); tri([[3, 9], [15, 9], [9, 17]], "#c9284e"); oval(8.6, 8.6, 5, 3.6, "#ff4f6a"); tri([[4, 9], [13, 9], [9, 15]], "#ff4f6a"); [[6, 8], [10, 8], [8, 11], [11, 11], [9, 14]].forEach(([x, y]) => r(x, y, 1, 1, "#ffe27a")); [[4, 4], [14, 4], [9, 6], [6, 3], [12, 3]].forEach(([x, y]) => line(9, 4, x, y, 1, "#3f8f2e")); r(8, 1, 2, 3, "#4fa64a"); r(5, 7, 2, 1, "#ff9eb0"); }),
    "🥬": pix(18, 18, ({ oval, line, r }) => { oval(9, 10, 7.6, 6.6, "#2f7a38"); oval(4.4, 8, 3.4, 4, "#3f8f3a"); oval(13.6, 8, 3.4, 4, "#3f8f3a"); oval(9, 9, 5.8, 6, "#6fc45a"); oval(9, 8, 4, 4.4, "#a8e37a"); line(9, 4, 9, 15, 1, "#e6f6c2"); line(9, 10, 5, 7, 1, "#e6f6c2"); line(9, 10, 13, 7, 1, "#e6f6c2"); }),
    "🌻": pix(18, 18, ({ oval, r, line }) => { line(9, 17, 9, 12, 2, "#3f8f3a"); oval(5, 15, 3, 1.6, "#4fa64a"); oval(13, 15, 3, 1.6, "#4fa64a"); for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; oval(9 + Math.cos(a) * 5.2, 7 + Math.sin(a) * 5.2, 2.2, 2.2, i % 2 ? "#ffd23f" : "#ffa31a"); } oval(9, 7, 4, 4, "#6b3d1e"); r(7, 6, 1, 2, "#26150f"); r(10, 6, 1, 2, "#26150f"); r(8, 9, 2, 1, "#26150f"); }),
    "🐛": pix(18, 18, ({ oval, r, line }) => { [[3, 12, 2.6], [6.4, 11, 2.8], [10, 12, 2.8]].forEach(([x, y, n], i) => { oval(x, y, n, n, "#3f8f3a"); oval(x, y - 0.6, n - 0.7, n - 0.8, i % 2 ? "#a8e37a" : "#8ad46a"); }); oval(14, 9, 3.4, 3.4, "#3f8f3a"); oval(14, 8.6, 2.8, 2.8, "#a8e37a"); r(12, 7, 1, 2, "#2b1a52"); r(15, 7, 1, 2, "#2b1a52"); r(13, 10, 2, 1, "#ff6fa8"); line(12, 6, 11, 2, 1, "#3f8f3a"); line(15, 6, 16, 2, 1, "#3f8f3a"); r(11, 1, 2, 2, "#ff8cc6"); r(16, 1, 2, 2, "#ff8cc6"); }),
    "✨": pix(18, 18, ({ r, tri }) => { tri([[9, 1], [6, 9], [12, 9]], "#ffd23f"); tri([[9, 17], [6, 9], [12, 9]], "#ffd23f"); tri([[1, 9], [9, 6], [9, 12]], "#ffd23f"); tri([[17, 9], [9, 6], [9, 12]], "#ffd23f"); r(8, 8, 3, 3, "#fff6c2"); r(15, 2, 1, 3, "#ffd23f"); r(14, 3, 3, 1, "#ffd23f"); r(2, 14, 1, 3, "#ffd23f"); r(1, 15, 3, 1, "#ffd23f"); }),
  };
  const CROP_PLANT = { "🍅": "tomato", "🥕": "carrot", "🥒": "cucumber", "🍓": "strawberry", "🥬": "lettuce", "🌻": "sunflower" };

  /* ---------- Plants in the beds: stage (0 sprout, 1 leafy, 2 nearly, 3 ripe) x wilt (0 happy, 3 crispy) ---------- */
  const GREENS = [["#4fa64a", "#7fd06a", "#2f7a38"], ["#8fae4a", "#b9cc6a", "#6c8a34"], ["#b3a04a", "#d0bd6e", "#8a7630"], ["#9a7448", "#b48f5e", "#735330"]];
  const PLANT = {
    lettuce: (p, s, w, [G, L, D]) => {
      const n = [6, 8, 9, 11][s], y = 25;
      p.oval(13, y - n * 0.45 + w, n, n * (0.62 - w * 0.1), D); p.oval(13, y - n * 0.6 + w, n * 0.82, n * (0.5 - w * 0.07), G); p.oval(13, y - n * 0.75 + w, n * 0.55, n * 0.36, L);
      if (s > 1) { p.line(13, y - n, 13, y - 2, 1, "#e6f6c2"); [[-0.6, -0.4], [0.6, -0.4], [-0.3, -0.8], [0.35, -0.8]].forEach(([a, b]) => p.r(13 + n * a, y + n * b + w, 2, 1, "#e6f6c2")); }
      if (s === 3) [[-0.8, -0.6], [0.8, -0.6], [0, -1]].forEach(([a, b]) => p.oval(13 + n * a * 0.9, y + n * b * 0.9 + w, 2.4, 2, L));
    },
    radish: (p, s, w, [G, L, D]) => {
      const n = [7, 9, 11, 12][s], y = s === 3 ? 18 : 25, bend = w * 2;
      [[-5, 0.8], [0, 1], [5, 0.8]].forEach(([dx, k], i) => {
        const tx = 13 + dx * (n / 11) + Math.sign(dx || 1) * bend, ty = y - n * k + bend * 1.6;
        p.line(13, y, tx, ty, 1, D); p.oval(tx, ty, n * 0.26 + 0.8, n * 0.36 + 0.8, i % 2 ? L : G); p.r(tx, ty, 1, 2, D);
      });
      if (s === 3) { p.oval(13, 22, 5.4, 4.6, "#c9284e"); p.oval(12.4, 21.4, 4.4, 3.6, "#ff4f7a"); p.r(10, 20, 2, 1, "#ffb3c8"); p.r(12, 25, 2, 2, "#ffe6ee"); }
      else if (s === 2) { p.oval(13, 25, 4, 1.8, "#ff4f7a"); }
    },
    strawberry: (p, s, w, [G, L, D]) => {
      const n = [6, 8, 10, 11][s], y = 25, b = w * 1.5;
      [[-1, 0.3], [1, 0.3], [-0.5, 0.75], [0.55, 0.8], [0, 0.45]].slice(0, s === 0 ? 2 : 5).forEach(([a, k], i) => { const x = 13 + a * n * 0.8, yy = y - n * k + b - 1; p.line(13, y, x, yy, 1, D); p.oval(x, yy, n * 0.34 + 0.6, n * 0.28 + 0.6, i % 2 ? L : G); p.r(x, yy, 1, 1, D); });
      if (s === 2) [[7, 18], [18, 15]].forEach(([x, yy]) => { p.r(x - 1, yy + b, 4, 2, "#fff"); p.r(x, yy - 1 + b, 2, 4, "#fff"); p.r(x, yy + b, 2, 2, "#ffd23f"); });
      if (s === 3) [[5, 20], [13, 22], [20, 19]].forEach(([x, yy]) => { p.oval(x, yy + b * 0.6, 3, 2.8, "#e0263e"); p.r(x - 1, yy + 2 + b * 0.6, 2, 2, "#e0263e"); p.r(x - 2, yy - 3 + b * 0.6, 5, 1, "#7fd06a"); p.r(x - 1, yy + b * 0.6, 1, 1, "#ffd08a"); p.r(x + 1, yy + 1 + b * 0.6, 1, 1, "#ffd08a"); });
    },
    tomato: (p, s, w, [G, L, D]) => {
      const n = [8, 13, 18, 21][s], y = 26, b = w * 2;
      if (s > 0) { p.r(13, y - n - 2, 1, n + 2, "#c98f5e"); p.r(12, y - n - 2, 1, n + 2, "#a8714a"); }
      p.line(14, y, 14 + b, y - n + b, 2, D);
      [[-5, 0.35], [5, 0.5], [-4, 0.7], [4, 0.88], [0, 1]].slice(0, s === 0 ? 2 : 5).forEach(([a, k], i) => p.oval(14 + a * (n / 16) + (a ? Math.sign(a) * b * 0.4 : b), y - n * k + b * 1.4, n * 0.2 + 1.2, n * 0.14 + 1.4, i % 2 ? L : G));
      if (s === 2) [[9, 15], [19, 12]].forEach(([x, yy]) => p.oval(x, yy + b, 2.4, 2.4, "#b9d45a"));
      if (s === 3) [[8, 17], [19, 14], [13, 9], [18, 21]].forEach(([x, yy]) => { p.oval(x, yy + b, 3.2, 3, "#c9281e"); p.oval(x - 0.4, yy - 0.4 + b, 2.4, 2.2, "#ff4a36"); p.r(x - 2, yy - 2 + b, 1, 1, "#ffc2b0"); p.r(x - 1, yy - 3 + b, 3, 1, "#4fa64a"); });
    },
    sunflower: (p, s, w, [G, L, D]) => {
      const n = [9, 14, 20, 23][s], y = 26, b = w * 2.2, hx = 13 + b, hy = y - n + b * 1.6;
      p.line(13, y, 13, y - n * 0.6, 2, D); p.line(13, y - n * 0.6, hx, hy, 2, D);
      p.oval(8 - w * 0.6, y - n * 0.35 + b, 4, 2.2, G); p.oval(19 + w * 0.6, y - n * 0.45 + b, 4, 2.2, L);
      if (s === 1) p.oval(hx, hy, 3, 3, L);
      if (s === 2) { p.oval(hx, hy, 4.4, 4.4, G); p.oval(hx, hy, 2.6, 2.6, "#ffd23f"); }
      if (s === 3) {
        const yel = w > 1 ? "#d9b45a" : "#ffd23f", or = w > 1 ? "#b8913a" : "#ffa31a";
        for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; p.oval(hx + Math.cos(a) * 5.4, hy + Math.sin(a) * 5.2, 2.2, 2.2, i % 2 ? yel : or); }
        p.oval(hx, hy, 4.2, 4, "#6b3d1e"); p.r(hx - 2, hy - 1, 1, 1, "#2b1418"); p.r(hx + 1, hy - 1, 1, 1, "#2b1418"); p.r(hx - 1, hy + 1, 2, 1, w > 1 ? "#2b1418" : "#ff9a8a");
      }
    },
    nopal: (p, s, w) => {
      const A = "#4f9a6a", B = "#7cc48c", C = "#347850", y = 26, k = [0.5, 0.75, 0.95, 1][s];
      p.oval(13, y - 7 * k, 5 * k + 0.5, 7 * k, C); p.oval(12.6, y - 7 * k, 4.4 * k, 6.4 * k, A); p.oval(11.6, y - 9 * k, 2 * k, 3 * k, B);
      if (s > 0) { p.oval(7, y - 15 * k, 4 * k, 5 * k, C); p.oval(6.7, y - 15 * k, 3.3 * k, 4.4 * k, A); }
      if (s > 1) { p.oval(19, y - 16, 4, 5.2, C); p.oval(18.7, y - 16, 3.3, 4.5, A); }
      [[11, 8], [15, 5], [14, 11]].forEach(([x, yy]) => p.r(x, y - yy * k, 1, 1, "#fff6c2"));
      if (s > 1) { p.r(7, y - 16, 1, 1, "#fff6c2"); p.r(19, y - 17, 1, 1, "#fff6c2"); }
      if (s === 3) [[6, 5], [19, 4]].forEach(([x, yy]) => { p.oval(x, yy, 3, 2.4, "#ff5a8a"); p.r(x - 1, yy - 2, 3, 2, "#ffd23f"); });
      if (s > 0) { p.r(11, y - 6, 1, 2, INK); p.r(15, y - 6, 1, 2, INK); if (w) p.r(12, y - 3, 3, 1, INK); else { p.r(12, y - 3, 1, 1, INK); p.r(13, y - 2, 1, 1, INK); p.r(14, y - 3, 1, 1, INK); } }
    },
  };
  PLANT.carrot = (p, s, w, [G, L, D]) => {
    const n = [6, 10, 13, 13][s], y = 24;
    [[-6, 0.75], [-3, 0.95], [0, 1], [4, 0.9], [7, 0.7]].forEach(([dx, k], i) => { const tx = 13 + dx * (n / 12) + w * 1.6 * Math.sign(dx || 1), ty = y - n * k + w * 2.4; p.line(13, y, tx, ty, 1, i % 2 ? G : D); p.oval(tx, ty, 2, 2.4, i % 2 ? L : G); p.oval(tx - 1, ty + 2, 1.6, 1.6, G); });
    if (s === 3) { p.oval(13, 24, 5, 3, "#d9620b"); p.oval(12.6, 23.4, 4.2, 2.4, "#ff8a1e"); p.r(10, 22, 2, 1, "#ffb66b"); }
  };
  PLANT.cucumber = (p, s, w, [G, L, D]) => {
    const n = [7, 14, 19, 22][s], y = 26, b = w * 2;
    if (s > 0) { p.r(7, y - n, 1, n, "#c98f5e"); p.r(19, y - n, 1, n, "#c98f5e"); p.r(7, y - n, 13, 1, "#e0b27a"); p.r(7, Math.round(y - n * 0.5), 13, 1, "#c98f5e"); }
    p.line(13, y, 12, y - n * 0.9 + b, 1, D);
    [[-5, 0.25], [5, 0.4], [-4, 0.6], [5, 0.75], [0, 0.95]].slice(0, s === 0 ? 2 : 5).forEach(([a, k], i) => { const x = 13 + a * (n / 18), yy = y - n * k + b; p.oval(x, yy, 3.6, 2.8, i % 2 ? G : D); p.r(x - 2, yy - 1, 3, 1, L); });
    if (s === 2) [[9, 15], [17, 11]].forEach(([x, yy]) => { p.r(x - 1, yy, 3, 1, "#ffd23f"); p.r(x, yy - 1, 1, 3, "#ffd23f"); });
    if (s === 3) [[7, 17], [18, 14], [13, 20]].forEach(([x, yy]) => { p.oval(x, yy + b, 2, 5, "#1f4a24"); p.oval(x - 0.5, yy - 0.5 + b, 1.2, 4, "#4a9450"); p.r(x - 1, yy - 3, 1, 1, "#c2ecb4"); });
  };
  const SPR = {};
  Object.values(CROP_PLANT).forEach((k) => { SPR[k] = [0, 1, 2, 3].map((s) => [0, 3].map((w) => pix(27, 29, (p) => PLANT[k](p, s, w, GREENS[w])))); });
  const WEED = pix(16, 16, ({ line, oval, r }) => { [[3, 6], [6, 2], [10, 2], [13, 6]].forEach(([x, y], i) => { line(8, 15, x, y, 2, i % 2 ? "#5a7a2a" : "#6f8f34"); oval(x, y, 1.6, 2.2, "#8fae4a"); }); r(6, 1, 2, 2, "#ffd23f"); });

  // ----- The Garden Society: thirteen students (first names only) -----
  // Everyone wears the green Garden Society apron (unless their shirt should show). Looks are painted from
  // these by paintKid(); name is first name only.
  const SKIN = ["#f6d2b5", "#e9b48f", "#c98e62", "#a0663f", "#7a4a2a"];
  const BLACK_HAIR = ["#141014", "#2c2633", "#5a5470"];   // black with a cool sheen
  const STUDENTS = [
    { name: "Aiden", skin: SKIN[2], hair: "#1e1414", shirt: "#ffffff", style: "swoop", catShirt: true, cat: "#2b2433", blurb: ["Swoopy hair,", "cat shirt!"] },
    // Long dark brown hair with chestnut and sand-beige highlights framing her face down to her waist, fair peach
    // skin, freckles, brown eyes; maroon-and-white baby tee, watch, hoops, black pants, Converse
    { name: "Vivian", lashes: true, skin: "#f8dcc8", skinShade: "#d9a5ad", hair: "#3b2416", tones: ["#3b2416", "#7b4a2b", "#d8bf94"], eye: "#5a3a26",
      style: "longHair", tall: true, thin: true, freckles: true, hoops: true,
      outfit: "babyTee", shirt: "#ffffff", trim: "#7a1f3a", pants: "#2b2433", converse: true, blurb: ["Baby tee, hoops", "and Converse!"] },
    // Blonde boy, fair, side-swept bangs; gym clothes: gray tee, navy shorts with white stripes, socks, sneakers
    { name: "Andrew", skin: SKIN[0], hair: "#e8c25a", tones: ["#b98a34", "#e8c25a", "#fff0b0"], style: "sweep",
      outfit: "gym", shirt: "#c8ced6", trim: "#2b3a7a", pants: "#2b3a7a", shoes: "#e8352e", blurb: ["Side-swept bangs", "and gym clothes!"] },
    // Pale, hazel eyes, freckles, dark brown low ponytail; a pullover with an anime face on it
    { name: "Phoebe", lashes: true, skin: "#fbe3d3", hair: "#3a2418", eye: "#7a6a2e", freckles: true, style: "lowpony", tall: true, thin: true,
      outfit: "anime", shirt: "#3d3a6a", blurb: ["Low ponytail,", "anime pullover!"] },
    // Same skin tone as Aiden, long black hair like Vivian's; a cute kitty shirt with a bow
    { name: "Ayra", lashes: true, skin: SKIN[2], hair: "#141014", tones: BLACK_HAIR, style: "longHair", thin: true,
      outfit: "tee", art: "kitty", shirt: "#ffd0e6", cat: "#ffffff", ribbon: "#e8357a", blurb: ["Long black hair,", "kitty shirt!"] },
    // Blonde long bob, glasses, brown eyes
    { name: "Ella", lashes: true, skin: SKIN[1], hair: "#e8c25a", eye: "#5a3a26", style: "bob", bobTo: 17, glasses: true, thin: true,
      outfit: "tee", art: "band", shirt: "#24202c", blurb: ["Glasses and a", "black band tee!"] },
    // Brown side-swept bangs (swept the other way), a little tan, jeans
    { name: "Emmett", skin: SKIN[1], hair: "#5a3a22", style: "sweep", sweepRight: true, shirt: "#37c6e6", pants: "#4f78b0", jeans: true,
      blurb: ["Side-swept bangs", "and jeans!"] },
    // Brown shoulder-length bob with the top half pulled up in a claw clip; black-and-white baby tee, black Converse
    { name: "Roweena", lashes: true, skin: "#f8dcc8", hair: "#6b4a2e", style: "bobknot", tall: true, thin: true, converse: true,
      outfit: "ringer", shirt: "#ffffff", trim: "#1e1a24", blurb: ["Half-up bob,", "black & white tee!"] },
    // Tall, tan, dark brown bob; jean shorts
    { name: "Tessa", lashes: true, skin: "#d9a173", hair: "#3a2418", tones: ["#24160e", "#3a2418", "#7b4a2b"], shirt: "#fff8e4", style: "bob", tall: true, thin: true,
      shorts: true, pants: "#5b7fb5", blurb: ["Dark brown bob", "and shorts!"] },
    // Tall and thin, long black hair like Vivian's, with face-framing bangs; lavender tee, baggy pants
    { name: "Juleesa", lashes: true, skin: SKIN[2], hair: "#141014", tones: BLACK_HAIR, style: "longHair", tall: true, thin: true, bangs: true,
      outfit: "tee", shirt: "#c9b8f2", baggy: true, pants: "#8fa8cc", blurb: ["Lavender tee,", "baggy pants!"] },
    // Long dark brown hair past her shoulders, light tan; red sweatshirt, frayed denim skirt over black leggings
    { name: "Maddy", lashes: true, skin: "#e2b08a", hair: "#2a1a12", tones: ["#1a0f0a", "#2e1d14", "#6a4a36"], eye: "#3a2418", style: "longHair", hairTo: 20, thin: true,
      outfit: "sweater", shirt: "#b3262c", skirt: "#7d98bd", pants: "#1e1a24", shoes: "#2b2433",
      blurb: ["Red sweatshirt,", "denim skirt!"] },
    // Short hair, thin; a gray tee under an open black sweater
    { name: "Landon", skin: "#f0c8a8", hair: "#7b5236", style: "crew", thin: true, outfit: "layers", shirt: "#24202c", trim: "#b8bec8",
      blurb: ["Gray tee,", "black sweater!"] },
    // Aiden's skin tone, a touch lighter; black hair combed over to the side; a blue shirt under an open gray sweater
    { name: "Lucas", skin: "#d39a6e", hair: "#141014", tones: BLACK_HAIR, style: "combover", outfit: "layers", shirt: "#8f96a3", trim: "#4f8fe0",
      blurb: ["Blue shirt,", "gray sweater!"] },
  ];
  // Each student is painted from their entry above: [standing, step, step, working]
  const KW = 44, KH = 66;
  function paintKid(k, pose) {
    return pix(KW, KH, (p) => {
      const { g, r, oval, line, tri } = p, limb = (a, b, c, d, e, f, col) => limbOn(g, a, b, c, d, e, f, col);
      const S = k.skin, SD = k.skinShade || mix(shade(k.skin, 0.86), "#7a3a5a", 0.12), SL = mix(k.skin, "#ffffff", 0.3);
      const [D, M, L] = k.tones || [shade(k.hair, 0.78), k.hair, mix(k.hair, "#ffffff", 0.3)];
      const E = k.eye || "#2b1a52", outfit = k.outfit || (k.catShirt ? "cat" : "apron");
      const T = k.tall ? 0 : 4, cx = 22, hy = 18 + T, sy = 32 + T, hip = 46 + Math.round(T / 2), bw = k.thin ? 6.4 : 7.6;
      const shirt = k.shirt, shirtD = shade(k.shirt, 0.82), shirtL = mix(k.shirt, "#ffffff", 0.35), trim = k.trim || "#7a1f3a";
      const pants = k.pants || "#3d5aa8", pantsD = shade(pants, 0.8), pantsL = mix(pants, "#ffffff", 0.25);
      const la = pose === 1 ? 3 : 0, lb = pose === 2 ? 3 : 0, work = pose === 3;
      const longSleeve = ["anime", "sweater", "layers"].includes(outfit), sleeve = ["babyTee", "ringer"].includes(outfit) ? trim : shirt, sleeveD = shade(sleeve, 0.82);
      const long = k.style === "longHair", hairEnd = long ? (k.hairTo ? sy + 8 : hip) : 0;

      // Hair behind everything
      if (long) { limb(13, hy + 4, 5, 13.5, hairEnd - 1, 4, D); limb(31, hy + 4, 5, 30.5, hairEnd - 1, 4, D); oval(cx, hy + 6, 11.4, 12, D); }
      if (k.style === "lowpony") { limb(31, hy + 8, 3.4, 33, sy + 8, 3, D); limb(31, hy + 8, 2.6, 32.6, sy + 7, 2.2, M); line(31, hy + 10, 33, sy + 6, 1, L); r(29, hy + 7, 4, 3, k.ribbon || "#ff8cc6"); }

      // Legs: pants, shorts, a skirt over leggings, baggy jeans
      const lw = k.baggy ? 4 : k.thin ? 2.7 : 3.1, knee = hip + 8;
      [[17.5, la, false], [26.5, lb, true]].forEach(([x, lift, far]) => {
        const c = far ? pantsD : pants, bare = outfit === "gym" || k.shorts, foot = 61 - lift;
        limb(x, hip, lw, x, foot - 2, bare ? lw - 0.4 : lw, bare ? (far ? SD : S) : c);
        if (bare) { limb(x, hip, lw + 0.9, x, knee - 2, lw + 0.9, c); if (k.shorts) r(Math.round(x - 3), knee, 7, 1, mix(pants, "#ffffff", 0.45)); if (outfit === "gym") { r(Math.round(far ? x + 3 : x - 4), hip, 1, 8, "#ffffff"); r(Math.round(x - 2), foot - 4, 5, 3, "#ffffff"); } }
        if (k.jeans) { r(Math.round(x - 3), foot - 5, 6, 2, pantsL); r(Math.round(x), hip + 2, 1, 8, pantsL); }
        if (k.baggy) { r(Math.round(x - 5), foot - 4, 10, 3, c); r(Math.round(x - 1), hip + 3, 1, 9, pantsL); }
        // Shoes
        const sh = k.converse ? "#2b2433" : k.shoes || "#6f4a2e";
        r(Math.round(x - 4), foot - 2, 8, 4, sh); r(Math.round(x - 3), foot - 3, 6, 1, sh); r(Math.round(x - 4), foot + 1, 9, 2, k.converse || k.shoes ? "#ffffff" : shade(sh, 0.7));
        if (k.converse) { r(Math.round(x + 2), foot - 1, 3, 2, "#ffffff"); r(Math.round(x - 1), foot - 3, 3, 3, "#ffffff"); r(Math.round(x), foot - 2, 1, 1, sh); }
        else r(Math.round(x - 3), foot - 2, 3, 1, mix(sh, "#ffffff", 0.4));
      });

      // Body and arms
      const ax = bw + 1.2;
      const arm = (s, far) => {
        const x0 = cx + s * ax, hx = work ? cx + s * (bw + 4) : cx + s * (ax + 2.2), hnd = work ? sy + 2 : hip - 1, mx = (x0 + hx) / 2, my = work ? sy + 8 : (sy + hnd) / 2 + 1;
        const c = far ? sleeveD : sleeve;
        if (work) { limb(x0, sy + 3, 2.8, hx + s * 1.5, sy + 8, 2.4, longSleeve ? c : far ? SD : S); limb(x0, sy + 3, 3, x0 + s * 1.6, sy + 6, 2.8, c); limb(hx + s * 1.5, sy + 8, 2.4, hx, hnd, 2.2, longSleeve ? c : far ? SD : S); }
        else { limb(x0, sy + 3, 2.8, hx, hnd, 2.2, longSleeve ? c : far ? SD : S); limb(x0, sy + 3, 3.1, mx, longSleeve ? my : sy + 8, 2.9, c); }
        oval(hx, hnd + 1, 2.3, 2.3, far ? SD : S);
        if (outfit === "babyTee" && far) r(Math.round(hx - 2), hnd - 2, 4, 2, "#2b1a52");
        if (outfit === "sweater") r(Math.round(hx - 2), hnd - 2, 5, 2, shade(shirt, 0.7));
      };
      arm(1, true);
      limb(cx, sy + 4, bw, cx, hip - 7, bw - 0.6, shirt); r(Math.round(cx - bw + 1), hip - 9, Math.round(bw * 2 - 2), 8, shirt);
      r(Math.round(cx + bw - 3), sy + 3, 2, hip - sy - 5, shirtD); r(Math.round(cx - bw + 1), hip - 2, Math.round(bw * 2 - 2), 1, shirtD);
      arm(-1, false);
      if (k.skirt) { const SK = k.skirt; tri([[cx - 7, hip - 4], [cx + 7, hip - 4], [cx + 11, hip + 8]], SK); tri([[cx - 7, hip - 4], [cx + 11, hip + 8], [cx - 11, hip + 8]], SK); for (let x = -10; x < 11; x += 2) r(cx + x, hip + 8, 1, 1, mix(SK, "#ffffff", 0.6)); r(cx - 7, hip - 4, 14, 1, shade(SK, 0.75)); r(cx - 3, hip, 1, 7, shade(SK, 0.82)); r(cx + 4, hip, 1, 7, mix(SK, "#ffffff", 0.3)); }
      // Neck
      r(cx - 3, sy - 3, 6, 5, SD); r(cx - 2, sy - 2, 4, 3, S);

      // What's on the front
      if (outfit === "apron") {
        const A = "#5aa83c", AD = "#458a2c", AL = "#8ad46a";
        r(cx - 6, sy + 4, 12, hip - sy - 1, A); r(cx - 7, hip - 3, 14, 7, A); r(cx + 4, sy + 4, 2, hip - sy, AD); r(cx + 5, hip - 3, 2, 7, AD); r(cx - 5, sy, 2, 5, A); r(cx + 3, sy, 2, 5, AD); r(cx - 6, sy + 4, 12, 1, AL);
        r(cx - 4, hip - 4, 8, 5, AD); r(cx - 4, hip - 4, 8, 1, AL); r(cx, sy + 8, 1, 3, "#e6f6c2"); r(cx - 2, sy + 6, 2, 2, "#c8f0a0"); r(cx + 1, sy + 6, 2, 2, "#c8f0a0");
      } else if (outfit === "cat") {
        const C = k.cat; tri([[cx - 5, sy + 8], [cx - 5, sy + 3], [cx - 1, sy + 6]], C); tri([[cx + 5, sy + 8], [cx + 5, sy + 3], [cx + 1, sy + 6]], C); oval(cx, sy + 9, 5, 4, C); r(cx - 3, sy + 8, 2, 2, "#7cc6ff"); r(cx + 2, sy + 8, 2, 2, "#7cc6ff"); r(cx - 1, sy + 11, 2, 1, "#ff8cc6"); r(cx - 7, sy + 10, 2, 1, C); r(cx + 5, sy + 10, 2, 1, C); r(cx - 3, sy - 1, 6, 2, shirtD);
      } else if (outfit === "anime") {
        oval(cx, sy, 7.4, 3.4, shirtD); oval(cx, sy - 1, 4.6, 2, SD); line(cx - 2, sy + 2, cx - 2, sy + 5, 1, "#fff"); line(cx + 2, sy + 2, cx + 2, sy + 5, 1, "#fff");
        oval(cx, sy + 9, 5, 4.4, "#ff8cc6"); oval(cx, sy + 10, 3.8, 3.4, "#fff0e0"); tri([[cx - 4, sy + 6], [cx + 4, sy + 6], [cx, sy + 10]], "#ff8cc6"); r(cx - 3, sy + 9, 2, 3, "#5aa8f0"); r(cx + 2, sy + 9, 2, 3, "#5aa8f0"); r(cx - 3, sy + 9, 1, 1, "#fff"); r(cx + 2, sy + 9, 1, 1, "#fff"); r(cx, sy + 12, 1, 1, "#e8607a"); r(cx - 6, hip - 2, 12, 2, shirtD);
      } else if (outfit === "babyTee" || outfit === "ringer") {
        oval(cx, sy, 4.6, 2.4, trim); oval(cx, sy - 1, 3, 1.8, S); r(cx - 3, hip - 2, 6, 1, shirtD); if (outfit === "babyTee") { r(cx - 3, sy + 6, 2, 2, trim); r(cx + 1, sy + 6, 2, 2, trim); r(cx - 3, sy + 8, 6, 1, trim); r(cx - 2, sy + 9, 4, 1, trim); r(cx - 1, sy + 10, 2, 1, trim); } else { r(cx - 4, sy + 7, 8, 1, trim); r(cx - 4, sy + 9, 8, 1, trim); }
      } else if (outfit === "gym") {
        r(cx - 3, sy - 1, 6, 2, shirtD); tri([[cx - 3, sy + 9], [cx + 4, sy + 6], [cx - 2, sy + 7]], trim); r(cx - 3, sy + 8, 4, 1, trim);
      } else if (outfit === "sweater") {
        r(cx - 4, sy - 1, 8, 2, shade(shirt, 0.7)); r(cx - 6, hip - 5, 12, 2, shade(shirt, 0.7)); r(cx - 3, sy + 6, 2, 4, shirtL); line(cx - 6, sy + 12, cx - 4, sy + 14, 1, shirtD);
      } else if (outfit === "layers") {
        r(cx - 3, sy, 6, hip - sy - 1, trim); r(cx + 1, sy + 1, 2, hip - sy - 2, shade(trim, 0.88)); oval(cx, sy - 0.5, 3, 1.6, SD); r(cx - 4, sy, 1, hip - sy - 1, shirtD); r(cx + 3, sy, 1, hip - sy - 1, shirtD); line(cx - 5, sy + 1, cx - 4, sy + 4, 1, shirtL);
      } else {
        r(cx - 3, sy - 1, 6, 2, shirtD);
        if (k.art === "kitty") { const C = k.cat; tri([[cx - 5, sy + 8], [cx - 5, sy + 3], [cx - 1, sy + 6]], C); tri([[cx + 5, sy + 8], [cx + 5, sy + 3], [cx + 1, sy + 6]], C); oval(cx, sy + 9, 5.2, 4, C); r(cx - 3, sy + 9, 1, 2, "#2b1a52"); r(cx + 2, sy + 9, 1, 2, "#2b1a52"); r(cx - 1, sy + 10, 2, 1, "#ffb62e"); r(cx - 5, sy + 11, 2, 1, "#ffb3cf"); r(cx + 3, sy + 11, 2, 1, "#ffb3cf"); r(cx + 2, sy + 3, 2, 3, k.ribbon); r(cx + 6, sy + 3, 2, 3, k.ribbon); r(cx + 4, sy + 4, 2, 2, "#ffd23f"); }
        else if (k.art === "band") { [0, 2, 3, 5, 6, 8].forEach((x) => r(cx - 4 + x, sy + 4, 1, 2, "#ffffff")); r(cx - 4, sy + 4, 9, 1, "#ffffff"); tri([[cx + 2, sy + 7], [cx - 3, sy + 11], [cx, sy + 11]], "#ffd23f"); tri([[cx - 1, sy + 15], [cx + 3, sy + 10], [cx, sy + 10]], "#ffd23f"); }
        else r(cx - 4, sy + 7, 2, 2, shirtL);
      }
      // Long hair falls in front of the shoulders
      if (long) [[-1], [1]].forEach(([s]) => { limb(cx + s * 9, hy + 6, 3.2, cx + s * 8.4, hairEnd, 2.2, D); limb(cx + s * 9, hy + 6, 2.5, cx + s * 8.4, hairEnd - 1, 1.6, M); line(cx + s * 9.6, hy + 8, cx + s * 8.6, hairEnd - 3, 1, L); line(cx + s * 7.6, hy + 12, cx + s * 7.6, hairEnd - 6, 1, L); });

      // Head: hair cap, ears, face
      const bob = k.style === "bob", knot = k.style === "bobknot";
      if (bob || knot) { const end = k.bobTo === 17 || knot ? sy + 2 : sy - 3; oval(cx, hy, 12, 11.4, D); limb(12.5, hy + 2, 3.6, 12.6, end - 2, 3.4, D); limb(31.5, hy + 2, 3.6, 31.4, end - 2, 3.4, D); limb(13, hy + 2, 2.8, 13, end - 3, 2.6, M); limb(31, hy + 2, 2.8, 31, end - 3, 2.6, M); line(11.6, hy + 2, 12, end - 4, 1, L); line(32, hy + 4, 31.6, end - 4, 1, L); }
      else oval(cx, hy - 0.5, k.style === "crew" ? 10.6 : 11.4, 11, D);
      oval(cx, hy - 0.8, k.style === "crew" ? 9.9 : 10.7, 10.2, M);
      const ears = !long && !bob && !knot;
      if (ears) [[-1, S], [1, SD]].forEach(([s, c]) => { oval(cx + s * 10, hy + 4, 2, 2.6, c); r(Math.round(cx + s * 10), hy + 4, 1, 2, SD); });
      oval(cx, hy + 2.4, 9.4, 9, S); oval(cx, hy + 7, 7, 4.8, S);  oval(cx - 3, hy - 1, 4, 2, SL);
      // Brows, eyes, cheeks, nose, smile
      const ey = hy + 2;
      [[-6, -1], [3, 1]].forEach(([dx, s]) => {
        const x = cx + dx;
        r(x, ey - 4, 4, 1, shade(D === M ? k.hair : M, 0.85));
        r(x, ey, 4, 5, "#ffffff"); r(x + (s < 0 ? 1 : 0), ey, 3, 5, mix(E, "#ffffff", 0.22)); r(x + (s < 0 ? 1 : 0), ey, 3, 3, E); r(x + (s < 0 ? 1 : 0) + (s < 0 ? 1 : 0), ey + 1, 1, 2, "#ffffff"); r(x, ey - 1, 4, 1, "#26150f");
        if (k.lashes) { r(s < 0 ? x - 1 : x + 4, ey - 1, 1, 1, "#26150f"); r(s < 0 ? x - 1 : x + 4, ey, 1, 1, "#26150f"); if (!k.glasses) r(s < 0 ? x - 2 : x + 5, ey - 2, 1, 1, "#26150f"); }
      });
      const blush = mix(k.skin, "#ff6f8f", 0.3);
      r(cx - 8, hy + 8, 4, 2, blush); r(cx + 4, hy + 8, 4, 2, blush);
      if (k.freckles) { const FR = mix(k.skin, "#a0603a", 0.6); [[-7, 7], [-5, 8], [-8, 9], [-3, 8], [3, 8], [5, 8], [7, 7], [7, 9]].forEach(([x, y]) => r(cx + x, hy + y, 1, 1, FR)); }
      r(cx, hy + 7, 1, 1, SD); r(cx - 1, hy + 8, 2, 1, SD);
      if (work) { r(cx - 2, hy + 10, 5, 1, "#b03a56"); r(cx - 2, hy + 11, 5, 1, "#7a2238"); r(cx - 1, hy + 12, 3, 1, "#ff8aa4"); } else { r(cx - 2, hy + 10, 1, 1, "#b03a56"); r(cx - 1, hy + 11, 3, 1, "#b03a56"); r(cx + 2, hy + 10, 1, 1, "#b03a56"); }
      if (k.hoops) [[-10], [9]].forEach(([x]) => { r(cx + x, hy + 10, 2, 1, "#ffd23f"); r(cx + x - 1, hy + 11, 1, 3, "#ffd23f"); r(cx + x + 2, hy + 11, 1, 3, "#ffd23f"); r(cx + x, hy + 14, 2, 1, "#ffd23f"); });
      if (k.glasses) { const q = "#2b1a52"; [[-8], [2]].forEach(([dx]) => { const x = cx + dx; r(x, ey - 2, 7, 1, q); r(x, ey + 6, 7, 1, q); r(x - 1, ey - 1, 1, 7, q); r(x + 7, ey - 1, 1, 7, q); r(x + 5, ey, 1, 2, "#eaf4ff"); }); r(cx, ey, 1, 1, q); r(cx - 11, ey, 2, 1, q); r(cx + 10, ey, 2, 1, q); }

      // Hair in front
      if (long) {
        tri([[cx, hy - 11], [cx - 11, hy - 4], [cx - 10, hy + 6]], M); tri([[cx, hy - 11], [cx + 11, hy - 4], [cx + 10, hy + 6]], M); tri([[cx, hy - 8], [cx - 10, hy - 2], [cx - 9, hy + 3]], M); tri([[cx, hy - 8], [cx + 10, hy - 2], [cx + 9, hy + 3]], M);
        line(cx, hy - 11, cx, hy - 6, 1, D); line(cx - 3, hy - 9, cx - 9, hy - 1, 1, L); line(cx + 3, hy - 9, cx + 9, hy - 1, 1, L); line(cx - 6, hy - 8, cx - 10, hy + 2, 1, D); line(cx + 6, hy - 8, cx + 10, hy + 2, 1, D);
        if (k.bangs) { limb(cx - 2, hy - 6, 1.8, cx - 9, hy + 1, 1.8, M); limb(cx + 2, hy - 6, 1.8, cx + 9, hy + 1, 1.8, M); limb(cx - 9, hy + 1, 1.8, cx - 9.4, hy + 9, 1.2, M); limb(cx + 9, hy + 1, 1.8, cx + 9.4, hy + 9, 1.2, M); line(cx - 3, hy - 6, cx - 8, hy - 1, 1, L); line(cx + 3, hy - 6, cx + 8, hy - 1, 1, L); }
        if (k.band) { r(cx - 10, hy - 6, 20, 2, k.band); }
      } else if (k.style === "sweep" || k.style === "swoop" || k.style === "combover") {
        const s = k.sweepRight ? -1 : 1, X = (v) => cx + s * v;
        if (k.style === "combover") {
          tri([[X(-10), hy - 3], [X(-6), hy - 11], [X(11), hy - 5]], M); tri([[X(-6), hy - 12], [X(10), hy - 10], [X(11), hy - 2]], M); oval(X(2), hy - 9, 8.6, 3.6, M); tri([[X(6), hy - 7], [X(11), hy - 4], [X(10), hy + 1]], M); [[-5, -10, 8, -9], [-6, -8, 9, -6], [-3, -12, 7, -11]].forEach(([a, b, c, d]) => line(X(a), hy + b, X(c), hy + d, 1, L)); line(X(-7), hy - 11, X(-9), hy - 4, 1, SD); r(Math.round(X(-10)) - (s < 0 ? 1 : 0), hy - 2, 2, 5, D); r(Math.round(X(9)), hy - 2, 2, 5, D);
        } else {
          tri([[X(9), hy - 10], [X(-11), hy - 5], [X(-10), hy + 2]], M); tri([[X(9), hy - 10], [X(-10), hy + 2], [X(3), hy - 4]], M); tri([[X(6), hy - 10], [X(12), hy - 5], [X(10), hy + 3]], M); tri([[X(8), hy - 9], [X(10), hy + 2], [X(5), hy - 4]], M);
          [[7, -9, -7, -1], [4, -10, -9, -3], [8, -7, -3, -3]].forEach(([a, b, c, d]) => line(X(a), hy + b, X(c), hy + d, 1, L)); line(X(9), hy - 9, X(10), hy - 1, 1, D);
          if (k.style === "swoop") { oval(X(-6), hy - 8, 5, 3.4, M); tri([[X(-4), hy - 8], [X(-12), hy - 3], [X(-10), hy + 4]], M); line(X(-3), hy - 9, X(-10), hy - 1, 1, L); r(Math.round(X(-11)), hy - 2, 2, 6, D); }
          r(Math.round(X(-10)) - (s < 0 ? 1 : 0), hy + 1, 2, 4, D); r(Math.round(X(9)), hy + 1, 2, 4, D);
        }
      } else if (k.style === "crew") {
        oval(cx, hy - 8, 9, 3.4, M); for (let x = -8; x <= 8; x += 2) r(cx + x, hy - 6 + (Math.abs(x) > 5 ? 1 : 0), 2, x % 4 ? 2 : 3, M); [[-5, -10], [0, -11], [4, -10], [-2, -8], [6, -8]].forEach(([a, b]) => r(cx + a, hy + b, 2, 1, L)); r(cx - 10, hy - 3, 2, 5, D); r(cx + 8, hy - 3, 2, 5, D);
      } else if (k.style === "lowpony") {
        tri([[cx - 3, hy - 11], [cx - 11, hy - 3], [cx - 9, hy + 3]], M); tri([[cx - 3, hy - 11], [cx + 11, hy - 3], [cx + 9, hy + 3]], M); tri([[cx - 3, hy - 9], [cx + 10, hy - 2], [cx + 4, hy - 6]], M); tri([[cx - 3, hy - 9], [cx - 10, hy - 2], [cx - 6, hy - 6]], M); line(cx - 1, hy - 9, cx + 8, hy - 3, 1, L); line(cx - 5, hy - 9, cx - 9, hy - 3, 1, L); r(cx - 10, hy + 2, 1, 5, M); r(cx + 9, hy + 2, 1, 4, M);
      } else if (bob) {
        tri([[cx - 4, hy - 11], [cx - 12, hy - 2], [cx - 9, hy + 5]], M); tri([[cx - 4, hy - 11], [cx + 12, hy - 3], [cx + 9, hy + 5]], M); tri([[cx - 4, hy - 10], [cx + 10, hy - 1], [cx + 2, hy - 5]], M); line(cx - 4, hy - 11, cx - 4, hy - 6, 1, D); line(cx - 1, hy - 9, cx + 9, hy - 1, 1, L); line(cx - 6, hy - 8, cx - 10, hy + 2, 1, L); line(cx + 3, hy - 9, cx + 10, hy - 3, 1, L);
      } else if (knot) {
        tri([[cx, hy - 11], [cx - 11, hy - 4], [cx - 10, hy + 5]], M); tri([[cx, hy - 11], [cx + 11, hy - 4], [cx + 10, hy + 5]], M); tri([[cx, hy - 10], [cx - 10, hy - 1], [cx - 4, hy - 5]], M); tri([[cx, hy - 10], [cx + 10, hy - 1], [cx + 4, hy - 5]], M); line(cx - 2, hy - 10, cx - 9, hy - 2, 1, L); line(cx + 2, hy - 10, cx + 9, hy - 2, 1, L); line(cx - 5, hy - 10, cx - 9, hy - 5, 1, D);
        oval(cx, hy - 13, 5, 4, D); oval(cx, hy - 13.4, 4.2, 3.2, M); line(cx - 2, hy - 16, cx + 2, hy - 13, 1, L); r(cx - 5, hy - 12, 2, 3, "#c98a4a"); r(cx + 4, hy - 12, 2, 3, "#c98a4a"); r(cx - 4, hy - 11, 9, 1, "#e0b070");
      }
    });
  }
  const KIDS = STUDENTS.map((s, i) => ({ name: s.name || `Player ${i + 1}`, blurb: s.blurb, img: [0, 1, 2, 3].map((n) => paintKid(s, n)) }));
  function shade(hex, by = 0.75) {
    const n = parseInt(hex.slice(1), 16);
    const f = (v) => Math.max(0, Math.round(v * by));
    return `#${[(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => f(v).toString(16).padStart(2, "0")).join("")}`;
  }

  function mix(a, b, t) {
    const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
    const A = rgb(a), B = rgb(b);
    return `#${A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, "0")).join("")}`;
  }

  /* ---------- The garden ---------- */
  const TOOLS = [
    { tool: "seeds", emoji: "🌱", label: "SEEDS" },
    { tool: "water", emoji: "💧", label: "WATER" },
    { tool: "weed", emoji: "🌿", label: "WEEDS" },
    { tool: "compost", emoji: "🪱", label: "COMPOST" },
  ];
  TOOLS.forEach((t, i) => Object.assign(t, { x: 6, y: 26 + i * 40, w: 50, h: 36 }));
  const STAND = { x: 6, y: 190, w: 50, h: 44 };
  const TASK_EMOJI = { seeds: "🌱", water: "💧", weed: "🌿", compost: "🪱", harvest: "🧺" };
  const CROPS = ["🍅", "🥕", "🥒", "🍓", "🥬", "🌻"];
  const BED_SLOTS = [[94, 40], [168, 40], [242, 40], [94, 126], [168, 126], [242, 126]];
  const BED_ORDER = [0, 2, 4, 1, 3, 5];
  const BED_W = 62, BED_H = 40;

  // Five garden days, each busier than the last
  const DAYS = [
    { name: "Monday", beds: 3, time: 90, goal: 500, expert: 900, patience: 18, extra: 0.25 },
    { name: "Tuesday", beds: 4, time: 100, goal: 650, expert: 1100, patience: 17, extra: 0.35 },
    { name: "Wednesday", beds: 5, time: 110, goal: 750, expert: 1250, patience: 16, extra: 0.45 },
    { name: "Thursday", beds: 6, time: 125, goal: 800, expert: 1250, patience: 15, extra: 0.5 },
    { name: "Garden Day!", beds: 6, time: 135, goal: 850, expert: 1300, patience: 14, extra: 0.6 },
  ];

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
  function noise(dur, vol, cutoff, delay) {
    if (muted) return;
    const a = audio();
    if (!a) return;
    if (!noiseBuf) {
      noiseBuf = a.createBuffer(1, a.sampleRate, a.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    const t = a.currentTime + (delay || 0);
    const src = a.createBufferSource();
    const filter = a.createBiquadFilter();
    const g = a.createGain();
    src.buffer = noiseBuf;
    filter.type = "lowpass";
    filter.frequency.value = cutoff;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filter).connect(g).connect(a.destination);
    src.start(t, Math.random() * (1 - dur), dur);
  }
  const SFX = {
    grab: () => tone(520, 780, 0.08, "square", 0.05),
    queue: () => tone(900, 0, 0.03, "square", 0.025),
    task: (combo) => { const f = 520 + Math.min(combo, 8) * 60; tone(f, f * 1.5, 0.1, "square", 0.05); },
    water: () => { noise(0.25, 0.12, 2500); tone(700, 400, 0.15, "triangle", 0.04); },
    dig: () => noise(0.12, 0.15, 900),
    pluck: () => tone(300, 900, 0.1, "triangle", 0.07),
    sell: () => [988, 1319, 1568].forEach((f, i) => tone(f, 0, 0.09, "square", 0.05, i * 0.06)),
    wrong: () => tone(200, 150, 0.15, "sawtooth", 0.05),
    wilt: () => tone(500, 140, 0.4, "triangle", 0.07),
    need: () => tone(1200, 0, 0.04, "triangle", 0.03),
    tick: () => tone(880, 0, 0.05, "square", 0.04),
    start: () => [523, 659, 784].forEach((f, i) => tone(f, 0, 0.12, "square", 0.05, i * 0.1)),
    win: () => [523, 659, 784, 1046, 784, 1046].forEach((f, i) => tone(f, 0, 0.14, "square", 0.05, i * 0.11)),
    lose: () => [392, 370, 349, 294].forEach((f, i) => tone(f, i === 3 ? 200 : 0, i === 3 ? 0.5 : 0.18, "triangle", 0.07, i * 0.2)),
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
  let state = "title";      // title, select, days, intro, play, end, champion, paused
  let pausedFrom = null, pausedT = 0;
  let stateT = 0;
  let hero = 0, preview = 0;
  let dayIdx = 0, day = DAYS[0];
  let timeLeft = 0, score = 0, combo = 0, lastTask = null, lastTick = 99;
  let stats = null, result = null;
  let beds = [];
  const kid = { x: 140, y: 110, hands: [], queue: [], target: null, workT: 0, face: 1, walking: false };
  let save = { stars: [0, 0, 0, 0, 0] };
  try { Object.assign(save, JSON.parse(store.get(SAVE_KEY)) || {}); } catch (e) { /* fresh save */ }
  const bits = [];
  const popups = [];
  let cheerT = 0;

  function setState(s) { state = s; stateT = 0; syncMenus(); }
  const unlocked = () => { let n = 1; for (let i = 0; i < DAYS.length - 1; i++) if (save.stars[i] > 0) n = i + 2; return n; };

  function showTitle() { setState("title"); document.getElementById("startBtn").focus({ preventScroll: true }); }
  function showSelect() {
    setState("select");
    setPreview(hero);
    selectMenu.querySelector(`[data-pick="${hero}"]`).focus({ preventScroll: true });
  }
  function setPreview(i) {
    preview = i;
    selectMenu.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(+b.dataset.pick === i)));
  }
  function showDays() {
    setState("days");
    const n = unlocked();
    daysMenu.querySelectorAll("[data-day]").forEach((b) => {
      const d = +b.dataset.day;
      b.disabled = d >= n;
      b.textContent = `Day ${d + 1}${save.stars[d] ? " " + "★".repeat(save.stars[d]) : d >= n ? " 🔒" : ""}`;
    });
    const first = daysMenu.querySelector(`[data-day="${Math.min(n - 1, DAYS.length - 1)}"]`);
    first.focus({ preventScroll: true });
  }

  function startDay(i) {
    audio();
    dayIdx = i;
    day = DAYS[i];
    timeLeft = day.time * 1000;
    score = 0; combo = 0; lastTask = null; lastTick = 99;
    stats = { tasks: 0, sold: 0, wilted: 0, bestCombo: 0 };
    bits.length = popups.length = 0;
    Object.assign(kid, { x: 130, y: 112, hands: [], queue: [], target: null, workT: 0, face: 1, walking: false });
    beds = BED_ORDER.slice(0, day.beds).map((slot, n) => ({
      x: BED_SLOTS[slot][0], y: BED_SLOTS[slot][1], state: "rest", restT: 600 + n * 1600,
      task: null, patience: 0, maxPatience: 1, stage: 0, crop: pick(CROPS), growT: 0, extra: null, shake: 0, wiltT: 0,
    }));
    canvas.focus({ preventScroll: true });
    setState("intro");
    SFX.start();
  }

  function endDay() {
    const stars = score >= day.expert ? (stats.wilted === 0 ? 3 : 2) : score >= day.goal ? 1 : 0;
    result = { stars, passed: stars > 0, last: dayIdx === DAYS.length - 1 };
    if (stars > save.stars[dayIdx]) { save.stars[dayIdx] = stars; store.set(SAVE_KEY, JSON.stringify(save)); }
    kid.queue.length = 0; kid.target = null;
    (result.passed ? SFX.win : SFX.lose)();
    setState("end");
  }

  function pause() {
    if (state === "intro" || state === "play") { pausedFrom = state; pausedT = stateT; setState("paused"); }
  }
  function resume() { if (state === "paused") { setState(pausedFrom); stateT = pausedT; } }

  /* ---------- Garden beds ---------- */
  function needs(b, task) {
    b.state = "need";
    b.task = task;
    b.maxPatience = (day.patience + (task === "harvest" ? 3 : 0)) * 1000;
    b.patience = b.maxPatience;
    SFX.need();
  }
  function grow(b, ms, then) { b.state = "grow"; b.task = null; b.growT = ms; b.growMax = ms; b.then = then; }

  function updateBeds(dt) {
    beds.forEach((b) => {
      if (b.shake > 0) b.shake -= dt;
      if (b.state === "rest") {
        b.restT -= dt;
        if (b.restT <= 0) { b.stage = 0; b.extra = null; needs(b, "seeds"); }
      } else if (b.state === "need") {
        b.patience -= dt;
        if (b.patience <= 0) wilt(b);
      } else if (b.state === "grow") {
        b.growT -= dt;
        if (b.growT <= 0) b.then();
      } else if (b.state === "wilt") {
        b.wiltT -= dt;
        if (b.wiltT <= 0) { b.state = "rest"; b.restT = rand(2500, 4000); b.stage = 0; b.crop = pick(CROPS); b.extra = null; }
      }
    });
  }

  // A job got done at a bed: what happens next
  function advance(b, task) {
    if (task === "seeds") { b.stage = 1; needs(b, "water"); }
    else if (task === "water") {
      b.stage = 2;
      grow(b, rand(4000, 6000), () => {
        // Sometimes the garden needs a little extra care before it's ready
        if (Math.random() < day.extra) { b.extra = Math.random() < 0.55 ? "weed" : "compost"; needs(b, b.extra); }
        else { b.stage = 4; needs(b, "harvest"); }
      });
    } else if (task === "weed" || task === "compost") {
      b.extra = null; b.stage = 3;
      grow(b, rand(2500, 3500), () => { b.stage = 4; needs(b, "harvest"); });
    } else if (task === "harvest") {
      b.stage = 0; b.state = "rest"; b.restT = rand(2500, 4000); b.task = null; b.crop = pick(CROPS);
    }
  }

  function wilt(b) {
    b.state = "wilt"; b.wiltT = 1500; b.task = null;
    stats.wilted++;
    combo = 0; lastTask = null;
    score = Math.max(0, score - 15);
    SFX.wilt();
    popup("Wilted! -15", b.x + BED_W / 2, b.y + 6, "#ff6b6b");
  }

  /* ---------- The student ---------- */
  const spotOf = (t) => {
    if (t.kind === "tool") { const s = TOOLS[t.i]; return { x: s.x + s.w + 10, y: s.y + s.h + 4 }; }
    if (t.kind === "stand") return { x: STAND.x + STAND.w + 10, y: STAND.y + 38 };
    const b = beds[t.i];
    return { x: b.x + BED_W / 2, y: b.y + BED_H + 13 };
  };
  const sameTarget = (a, b) => a && b && a.kind === b.kind && a.i === b.i;

  function queueUp(t) {
    if (state !== "play") return;
    if (kid.queue.length >= 6) return;
    kid.queue.push(t);
    SFX.queue();
  }

  function updateKid(dt) {
    if (kid.workT > 0) { kid.workT -= dt; kid.walking = false; return; }
    if (!kid.target) {
      if (!kid.queue.length) { kid.walking = false; return; }
      kid.target = kid.queue.shift();
    }
    const spot = spotOf(kid.target);
    const dx = spot.x - kid.x, dy = spot.y - kid.y;
    const dist = Math.hypot(dx, dy);
    const step = (SPEED * dt) / 1000;
    if (dist > step) {
      kid.x += (dx / dist) * step;
      kid.y += (dy / dist) * step;
      if (Math.abs(dx) > 1) kid.face = dx > 0 ? 1 : -1;
      kid.walking = true;
      return;
    }
    kid.x = spot.x; kid.y = spot.y; kid.walking = false;
    arrive(kid.target);
    kid.target = null;
  }

  function arrive(t) {
    if (t.kind === "tool") {
      const s = TOOLS[t.i];
      if (kid.hands.length >= HANDS) { SFX.wrong(); popup("Hands full!", s.x + s.w / 2, s.y, "#ffd23f"); return; }
      kid.hands.push(s.tool);
      SFX.grab();
    } else if (t.kind === "stand") {
      const veg = kid.hands.filter((h) => CROPS.includes(h));
      if (!veg.length) { SFX.wrong(); popup("Nothing to sell", STAND.x + STAND.w / 2, STAND.y, "#ffd23f"); return; }
      kid.hands = kid.hands.filter((h) => !CROPS.includes(h));
      const pts = veg.length * 40 + (veg.length === 2 ? 20 : 0);
      score += pts;
      stats.sold += veg.length;
      SFX.sell();
      cheerT = 900;
      popup(veg.length === 2 ? `Sold! +${pts} DOUBLE!` : `Sold! +${pts}`, STAND.x + STAND.w / 2 + 20, STAND.y - 4, "#ffd23f");
      burst(STAND.x + STAND.w / 2, STAND.y + 10, 12, ["#ffd23f", "#ffffff", "#7cc85a"]);
    } else {
      const b = beds[t.i];
      const cx = b.x + BED_W / 2;
      if (b.state !== "need") { popup(b.state === "grow" ? "Still growing..." : "Not now", cx, b.y, "#fff8e4"); return; }
      if (b.task === "harvest") {
        if (kid.hands.length >= HANDS) { SFX.wrong(); b.shake = 300; popup("Hands full!", cx, b.y, "#ffd23f"); return; }
        kid.hands.push(b.crop);
        doTask(b, "harvest");
        SFX.pluck();
        return;
      }
      const k = kid.hands.indexOf(b.task);
      if (k < 0) { SFX.wrong(); b.shake = 300; popup(`Needs ${b.task === "weed" ? "weeding" : b.task}!`, cx, b.y, "#ffd23f"); return; }
      kid.hands.splice(k, 1);
      doTask(b, b.task);
      (b.task === "water" ? SFX.water : b.task === "weed" || b.task === "seeds" ? SFX.dig : SFX.grab)();
    }
  }

  function doTask(b, task) {
    const hearts = Math.ceil((b.patience / b.maxPatience) * 3);
    combo = lastTask === task ? combo + 1 : 1;
    lastTask = task;
    stats.tasks++;
    stats.bestCombo = Math.max(stats.bestCombo, combo);
    const pts = 10 + hearts * 5 + (combo - 1) * 5;
    score += pts;
    kid.workT = WORK_MS;
    SFX.task(combo);
    const cx = b.x + BED_W / 2;
    popup(combo > 1 ? `+${pts} x${combo}` : `+${pts}`, cx, b.y + 4, combo > 1 ? "#ff8cc6" : "#fff8e4");
    burst(cx, b.y + BED_H / 2, 8, task === "water" ? ["#7cc6ff", "#ffffff"] : ["#7cc85a", "#a8e384", "#ffd23f"]);
    advance(b, task);
  }

  /* ---------- Effects ---------- */
  function popup(text, x, y, color) { popups.push({ text, x, y, t: 0, color }); }
  function burst(x, y, n, colors) {
    for (let i = 0; i < n; i++) {
      const a = rand(0, Math.PI * 2), v = rand(0.02, 0.09);
      bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 0.05, life: 0, max: rand(300, 600), color: pick(colors) });
    }
  }

  /* ---------- Update ---------- */
  function update(dt) {
    stateT += dt;
    if (cheerT > 0) cheerT -= dt;
    if (state === "intro" && stateT >= 1800) setState("play");
    if (state === "play") {
      timeLeft -= dt;
      const secs = Math.ceil(timeLeft / 1000);
      if (secs <= 10 && secs !== lastTick && secs > 0) SFX.tick();
      lastTick = secs;
      updateBeds(dt);
      updateKid(dt);
      if (timeLeft <= 0) { timeLeft = 0; endDay(); }
    }
    if (state === "end" && stateT > 600 && endMenu.hidden) {
      endMenu.hidden = false;
      document.getElementById(result.passed && !result.last ? "nextBtn" : "retryBtn").focus({ preventScroll: true });
    }
    for (let i = bits.length - 1; i >= 0; i--) {
      const p = bits[i];
      p.life += dt; p.vy += 0.0004 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.life >= p.max) bits.splice(i, 1);
    }
    for (let i = popups.length - 1; i >= 0; i--) if ((popups[i].t += dt) > 900) popups.splice(i, 1);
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
      ctx.strokeStyle = o.outline || "#2b1a52";
      ctx.strokeText(str, x, y);
    }
    ctx.fillStyle = o.color || "#fff";
    ctx.fillText(str, x, y);
  }
  function sprite(img, x, y, scale) { ctx.drawImage(img, Math.round(x), Math.round(y), img.width * scale, img.height * scale); }
  function panel(x, y, w, h) {
    ctx.fillStyle = "rgba(43, 26, 82, .35)";
    ctx.fillRect(x + 4, y + 4, w, h);
    ctx.fillStyle = "#fff8e4";
    ctx.strokeStyle = "#2b1a52";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(x, y, w, h, 12) : ctx.rect(x, y, w, h);
    ctx.fill();
    ctx.stroke();
  }
  function box(x, y, w, h, fill, r) {
    ctx.fillStyle = "#2b1a52";
    ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x - 1, y - 1, w + 2, h + 2, (r || 4) + 1) : ctx.rect(x - 1, y - 1, w + 2, h + 2); ctx.fill();
    ctx.fillStyle = fill;
    ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, r || 4) : ctx.rect(x, y, w, h); ctx.fill();
  }

  // Icons are painted 18 wide and shown 12 (scale 1) or 24 (scale 2)
  function fx(e, x, y, scale) { ctx.drawImage(FX[e], Math.round(x), Math.round(y), 12 * scale, 12 * scale); }

  // The garden never changes, so it's painted once
  const GARDEN = (() => {
    const c = document.createElement("canvas");
    c.width = W; c.height = H;
    const g = c.getContext("2d");
    const R = (x, y, w, h, color) => { g.fillStyle = color; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
    const O = (cx, cy, rx, ry, color) => { g.fillStyle = color; for (let y = Math.floor(cy - ry); y <= cy + ry; y++) { const dy = (y + 0.5 - cy) / ry; if (dy * dy > 1) continue; const half = Math.sqrt(1 - dy * dy) * rx, a = Math.round(cx - half), b = Math.round(cx + half); g.fillRect(a, y, b - a, 1); } };
    let seed = 19;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    // Lawn
    R(0, 0, W, H, "#8ccf6a"); for (let y = 20; y < H; y += 22) R(0, y, W, 11, "#96d674");
    for (let i = 0; i < 420; i++) { const x = rnd() * W, y = 20 + rnd() * (H - 22); R(x, y, 1, 3, i % 2 ? "#78bd58" : "#aee48c"); }
    // Back fence, a pastel for every board
    for (let x = 64, i = 0; x < W; x += 12, i++) { const col = ["#fff8e4", "#ffd6ec", "#e2d6ff", "#d6f5e0", "#d6f0ff"][i % 5]; R(x, 8, 11, 22, col); R(x, 8, 2, 22, "rgba(255,255,255,.7)"); R(x + 9, 8, 2, 22, "rgba(43,26,82,.12)"); } R(64, 16, W - 64, 2, "rgba(43,26,82,.12)"); R(64, 25, W - 64, 2, "rgba(43,26,82,.12)"); R(64, 30, W - 64, 2, "rgba(43,26,82,.16)");
    for (let i = 0; i < 16; i++) { const x = 70 + i * 16 + rnd() * 6; R(x, 27, 1, 6, "#4fa64a"); O(x + 0.5, 26, 2.6, 2.6, ["#ff8cc6", "#ffd23f", "#c9b8f2", "#ff8a5c"][i % 4]); R(x, 26, 1, 1, "#fff6c2"); }
    // Wood-chip paths
    g.fillStyle = "#d9b98a";
    const path = (x, y, w, h) => { g.beginPath(); g.roundRect ? g.roundRect(x, y, w, h, 7) : g.rect(x, y, w, h); g.fill(); };
    path(60, 34, 24, H - 38); path(66, 84, 250, 38); path(66, 170, 250, 36);
    for (let i = 0; i < 620; i++) { const q = i % 3, x = q === 0 ? 62 + rnd() * 19 : 70 + rnd() * 240, y = q === 0 ? 38 + rnd() * 196 : (q === 1 ? 87 : 173) + rnd() * 30; R(x, y, 2 + (i % 2), 1, ["#c9a274", "#e8cda2", "#b98f60"][i % 3]); }
    // Flowers along the bottom, and a little pond-side stepping stones
    for (let i = 0; i < 26; i++) { const x = 92 + rnd() * 222, y = 212 + rnd() * 24, col = ["#ff8cc6", "#ffd23f", "#ffffff", "#c9b8f2"][i % 4]; R(x - 1, y, 3, 1, col); R(x, y - 1, 1, 3, col); R(x, y, 1, 1, "#ff8a1e"); R(x, y + 2, 1, 2, "#4fa64a"); }
    // Tool shed: planks, shelves, a shingled pink roof
    R(1, 30, 60, 158, "#b5673f"); for (let y = 30; y < 188; y += 8) { R(1, y, 60, 1, "#8f4f2e"); R(1, y + 1, 60, 1, "#c97f52"); } R(1, 30, 2, 158, "#d9946a"); R(59, 30, 2, 158, "#8f4f2e");
    for (let i = 0; i < 4; i++) { R(3, 62 + i * 40, 56, 3, "#e0b27a"); R(3, 65 + i * 40, 56, 1, "#7d4a2a"); }
    R(0, 17, 63, 9, "#e85d75"); for (let x = 0; x < 63; x += 9) { O(x + 4.5, 25, 5, 3.4, "#d4486a"); O(x + 4.5, 24, 4.4, 2.6, "#ff7f94"); } R(0, 17, 63, 2, "#ff9aac");
    // Farm stand: striped awning, counter, crates
    R(STAND.x + 1, STAND.y + 6, 3, STAND.h - 6, "#a8714a"); R(STAND.x + STAND.w - 4, STAND.y + 6, 3, STAND.h - 6, "#8f5f38"); R(STAND.x, STAND.y + 24, STAND.w, STAND.h - 24, "#c98a4a"); R(STAND.x, STAND.y + 24, STAND.w, 3, "#e8b478"); for (let x = STAND.x + 4; x < STAND.x + STAND.w - 4; x += 9) R(x, STAND.y + 29, 1, STAND.h - 30, "#a86c34"); R(STAND.x, STAND.y + STAND.h - 1, STAND.w, 1, "#8f5f38");
    for (let i = 0; i < 7; i++) { const cc = i % 2 ? "#fff8e4" : "#e8352e", cd = i % 2 ? "#e6d8bc" : "#b8241f"; R(STAND.x - 3 + i * 8, STAND.y - 4, 8, 10, cc); O(STAND.x + 1 + i * 8, STAND.y + 6, 4, 3, cc); R(STAND.x + 3 + i * 8, STAND.y - 4, 2, 10, cd); } R(STAND.x - 3, STAND.y - 5, 56, 2, "#ffb3ac");
    return c;
  })();

  function drawBed(b, i, now) {
    const sx = b.shake > 0 && !reduceMotion ? Math.round(Math.sin(now / 25) * 2) : 0;
    const x = b.x + sx, y = b.y;
    // A wooden raised bed
    ctx.fillStyle = "rgba(43, 26, 82, .22)"; ctx.fillRect(x - 1, y + BED_H + 1, BED_W + 5, 3);
    ctx.fillStyle = "#8f5f38"; ctx.fillRect(x, y, BED_W, BED_H);
    ctx.fillStyle = "#d9a670"; ctx.fillRect(x, y, BED_W, 2); ctx.fillStyle = "#c98f5e"; ctx.fillRect(x, y, 3, BED_H - 8); ctx.fillStyle = "#a8714a"; ctx.fillRect(x + BED_W - 3, y, 3, BED_H - 8);
    const soil = b.extra === "compost" ? "#a8957a" : b.state === "wilt" ? "#8a6a48" : b.stage >= 2 || b.state === "grow" ? "#4f3426" : "#6b4a34";
    ctx.fillStyle = soil; ctx.fillRect(x + 3, y + 2, BED_W - 6, BED_H - 10);
    ctx.fillStyle = "rgba(0, 0, 0, .18)";
    for (let k = 0; k < 14; k++) ctx.fillRect(x + 6 + ((k * 23) % (BED_W - 14)), y + 4 + ((k * 11) % (BED_H - 16)), 3, 1);
    ctx.fillStyle = "rgba(255, 255, 255, .1)";
    for (let k = 0; k < 10; k++) ctx.fillRect(x + 8 + ((k * 31) % (BED_W - 18)), y + 6 + ((k * 13) % (BED_H - 18)), 2, 1);
    ctx.fillStyle = "#b57f4e"; ctx.fillRect(x, y + BED_H - 8, BED_W, 8); ctx.fillStyle = "#d9a670"; ctx.fillRect(x, y + BED_H - 8, BED_W, 1); ctx.fillStyle = "#7d5230"; ctx.fillRect(x, y + BED_H - 1, BED_W, 1);
    ctx.fillStyle = "#a06c3e"; ctx.fillRect(x + 8, y + BED_H - 5, 12, 1); ctx.fillRect(x + 34, y + BED_H - 4, 10, 1);
    ctx.fillStyle = "#8f5f38"; ctx.fillRect(x, y + BED_H - 9, 4, 9); ctx.fillRect(x + BED_W - 4, y + BED_H - 9, 4, 9); ctx.fillStyle = "#c98f5e"; ctx.fillRect(x, y + BED_H - 9, 1, 9); ctx.fillRect(x + BED_W - 4, y + BED_H - 9, 1, 9);
    // What's growing
    const cx = x + BED_W / 2, cy = y + BED_H / 2, base = y + BED_H - 10, kind = CROP_PLANT[b.crop];
    const plant = (s, w, d, n) => { const bob = s === 3 && !w && !reduceMotion ? Math.abs(Math.round(Math.sin(now / 240 + n) * 1.4)) : 0; ctx.drawImage(SPR[kind][s][w], Math.round(cx + d - 9), Math.round(base - 18 - bob), 18, 29 * (2 / 3)); };
    if (b.state === "wilt") [-17, 0, 17].forEach((d, n) => plant(1, 1, d, n));
    else if (b.stage === 1) {
      [-18, -9, 0, 9, 18].forEach((d, k) => { ctx.fillStyle = "#3f2a1e"; ctx.fillRect(cx + d - 3, base - 8 + (k % 2) * 4, 7, 3); ctx.fillStyle = "#f2dcae"; ctx.fillRect(cx + d - 1, base - 9 + (k % 2) * 4, 3, 2); });
    } else if (b.stage === 2) [-17, 0, 17].forEach((d, n) => plant(b.state === "grow" && b.growT < b.growMax / 2 ? 1 : 0, 0, d, n));
    else if (b.stage === 3) [-17, 0, 17].forEach((d, n) => plant(2, 0, d, n));
    else if (b.stage >= 4) {
      [-17, 0, 17].forEach((d, n) => plant(3, 0, d, n));
      if (!reduceMotion && Math.floor(now / 300 + i) % 2) { ctx.fillStyle = "#fff6c2"; [[-24, 8], [10, 5], [22, 14]].forEach(([a, c]) => { ctx.fillRect(cx + a, y + c - 1, 1, 3); ctx.fillRect(cx + a - 1, y + c, 3, 1); }); }
    }
    if (b.state === "grow") {
      // Growing bar
      const total = b.growMax;
      ctx.fillStyle = "#2b1a52"; ctx.fillRect(x + 9, y + BED_H - 6, BED_W - 18, 4);
      ctx.fillStyle = "#a8e384"; ctx.fillRect(x + 10, y + BED_H - 5, Math.round((BED_W - 20) * clamp(1 - b.growT / total, 0, 1)), 2);
    }
    if (b.extra === "weed" && b.state === "need") { sprite(WEED, x + 3, y + 4, 1); sprite(WEED, x + BED_W - 20, y + BED_H - 26, 1); fx("🐛", x + BED_W - 16, y + 14, 1); }
    // Speech bubble with what it needs and how patient it still is
    if (b.state === "need") {
      const p = b.patience / b.maxPatience;
      const bob = reduceMotion ? 0 : Math.round(Math.sin(now / 250 + i) * 1);
      const bx = cx - 15, by = y - 18 + bob;
      const urgent = p < 0.3 && !reduceMotion && Math.floor(now / 200) % 2;
      box(bx, by, 30, 16, urgent ? "#ffd6d6" : "#ffffff", 5);
      ctx.fillStyle = "#2b1a52"; ctx.beginPath(); ctx.moveTo(cx - 4, by + 16); ctx.lineTo(cx + 4, by + 16); ctx.lineTo(cx, by + 21); ctx.fill();
      ctx.fillStyle = urgent ? "#ffd6d6" : "#ffffff"; ctx.beginPath(); ctx.moveTo(cx - 2, by + 15); ctx.lineTo(cx + 2, by + 15); ctx.lineTo(cx, by + 18); ctx.fill();
      fx(TASK_EMOJI[b.task], bx + 2, by + 2, 1);
      // Hearts of patience
      const hearts = Math.ceil(p * 3);
      for (let h = 0; h < 3; h++) {
        const on = h < hearts, hx = bx + 16 + (h % 2) * 6, hy = by + 2 + Math.floor(h / 2) * 7;
        ctx.fillStyle = on ? (hearts === 1 ? "#ff4d6d" : "#ff6fae") : "#ddd3ee";
        ctx.fillRect(hx, hy, 2, 1); ctx.fillRect(hx + 3, hy, 2, 1); ctx.fillRect(hx, hy + 1, 5, 2); ctx.fillRect(hx + 1, hy + 3, 3, 1); ctx.fillRect(hx + 2, hy + 4, 1, 1);
        if (on) { ctx.fillStyle = "#ffd6ec"; ctx.fillRect(hx + 1, hy + 1, 1, 1); }
      }
    }
    // Keyboard hint: Q W E on the top row, A S D on the bottom
    text("QWEASD"[BED_ORDER[i]], x + BED_W - 8, y + BED_H - 4, { size: 4, color: "#fff8e4", outline: false });
  }

  function drawShed(now) {
    TOOLS.forEach((t, i) => {
      // A cubby with the tool in it
      ctx.fillStyle = "#7d4a2a"; ctx.fillRect(t.x, t.y, t.w, t.h);
      ctx.fillStyle = ["#ffe9f4", "#e2f2ff", "#eaf8dc", "#fff2d6"][i]; ctx.fillRect(t.x + 2, t.y + 2, t.w - 4, t.h - 4);
      ctx.fillStyle = "rgba(43, 26, 82, .1)"; ctx.fillRect(t.x + 2, t.y + 2, t.w - 4, 3);
      fx(t.emoji, t.x + 9, t.y + 5, 1.5);
      ctx.fillStyle = "#e0b27a"; ctx.fillRect(t.x, t.y + t.h - 3, t.w, 3);
      text(t.label, t.x + 25, t.y + t.h - 6, { size: 4, color: "#2b1a52", outline: false });
      ctx.fillStyle = "#7d5ad4"; ctx.beginPath(); ctx.arc(t.x + t.w - 8, t.y + 9, 5, 0, Math.PI * 2); ctx.fill();
      text(String(i + 1), t.x + t.w - 7.5, t.y + 9.5, { size: 5, color: "#fff8e4", outline: false });
    });
    const hop = cheerT > 0 && !reduceMotion ? Math.abs(Math.round(Math.sin(now / 90) * 3)) : 0;
    fx("🧺", STAND.x + 6, STAND.y + 8 - hop, 2);
    fx("🍅", STAND.x + 30, STAND.y + 14 - hop, 1);
    text("STAND", STAND.x + 25, STAND.y + 37, { size: 5, color: "#fff8e4" });
    ctx.fillStyle = "#7d5ad4"; ctx.beginPath(); ctx.arc(STAND.x + STAND.w - 7, STAND.y + 14, 5, 0, Math.PI * 2); ctx.fill();
    text("5", STAND.x + STAND.w - 6.5, STAND.y + 14.5, { size: 5, color: "#fff8e4", outline: false });
  }

  function drawKid(img, x, y, now, opts) {
    opts = opts || {};
    const step = opts.walking && !reduceMotion ? 1 + (Math.floor(now / 130) % 2) : 0;
    const s = (opts.scale || 2) / 3, frame = img[opts.work ? 3 : step];
    ctx.fillStyle = "rgba(43, 26, 82, .28)";
    ctx.beginPath(); ctx.ellipse(Math.round(x), Math.round(y), 15 * s, 4.5 * s, 0, 0, Math.PI * 2); ctx.fill();
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y) - (step === 1 ? 1 : 0));
    if (opts.face < 0) ctx.scale(-1, 1);
    ctx.drawImage(frame, -(KW / 2) * s, -(KH - 2) * s, KW * s, KH * s);
    ctx.restore();
  }

  function drawPlayer(now) {
    drawKid(KIDS[hero].img, kid.x, kid.y, now, { walking: kid.walking, face: kid.face, work: kid.workT > 0 });
    // What they're carrying
    kid.hands.forEach((h, k) => fx(TASK_EMOJI[h] || h, kid.x + (k ? 6 : -18), kid.y - 19 - (kid.walking && !reduceMotion ? Math.floor(now / 130) % 2 : 0), 1));
    if (kid.workT > 0) {
      const a = reduceMotion ? 0 : now / 90;
      ctx.fillStyle = "#fff6c2";
      [0, 2.1, 4.2].forEach((o) => { const sx = Math.round(kid.x + Math.cos(a + o) * 15), sy = Math.round(kid.y - 26 + Math.sin(a + o) * 8); ctx.fillRect(sx, sy - 1, 1, 3); ctx.fillRect(sx - 1, sy, 3, 1); });
    }
  }

  function drawQueue() {
    const list = (kid.target ? [kid.target] : []).concat(kid.queue);
    list.forEach((t, n) => {
      let x, y;
      if (t.kind === "tool") { const s = TOOLS[t.i]; x = s.x + s.w - 2; y = s.y + s.h - 4; }
      else if (t.kind === "stand") { x = STAND.x + STAND.w - 2; y = STAND.y + STAND.h - 6; }
      else { const b = beds[t.i]; x = b.x + 6; y = b.y + BED_H - 6; }
      ctx.fillStyle = "#2b1a52"; ctx.beginPath(); ctx.arc(x, y, 5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = n === 0 ? "#ffd23f" : "#fff8e4"; ctx.beginPath(); ctx.arc(x, y, 4, 0, Math.PI * 2); ctx.fill();
      text(String(n + 1), x, y + 1, { size: 4, color: "#2b1a52", outline: false });
    });
  }

  function drawHud(now) {
    ctx.fillStyle = "rgba(43, 26, 82, .9)"; ctx.fillRect(0, 0, W, 18);
    ctx.fillStyle = "#7cc85a"; ctx.fillRect(0, 18, W, 2);
    text(`DAY ${dayIdx + 1}`, 6, 10, { size: 6, align: "left", outline: false, color: "#a8e384" });
    const met = score >= day.goal;
    text(`${score} / ${day.goal}`, 120, 10, { size: 7, outline: false, color: met ? "#ffd23f" : "#fff8e4" });
    if (met) fx("✨", 160, 3, 1);
    if (combo > 1) text(`COMBO x${combo}`, 205, 10, { size: 5, outline: false, color: "#ff8cc6" });
    // Hands (tap to empty them)
    for (let k = 0; k < HANDS; k++) {
      box(244 + k * 16, 3, 13, 13, "#4a3a72", 3);
      if (kid.hands[k]) fx(TASK_EMOJI[kid.hands[k]] || kid.hands[k], 244 + k * 16, 3, 1);
    }
    const secs = Math.ceil(timeLeft / 1000);
    const urgent = secs <= 10 && (reduceMotion || Math.floor(now / 250) % 2);
    text(`${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")}`, W - 6, 10, { size: 6, align: "right", outline: false, color: urgent ? "#ff6b6b" : "#fff8e4" });
  }

  function drawWorld(now) {
    ctx.drawImage(GARDEN, 0, 0, W, H);
    drawShed(now);
    beds.forEach((b, i) => drawBed(b, i, now));
    drawQueue();
    drawPlayer(now);
    bits.forEach((p) => { ctx.globalAlpha = 1 - p.life / p.max; ctx.fillStyle = p.color; ctx.fillRect(Math.round(p.x), Math.round(p.y), 2, 2); });
    ctx.globalAlpha = 1;
    popups.forEach((p) => {
      ctx.globalAlpha = Math.min(1, 2 - (p.t / 900) * 2);
      ctx.font = '6px "Press Start 2P", monospace';
      const half = ctx.measureText(p.text).width / 2 + 3;
      text(p.text, clamp(p.x, half, W - half), p.y - (p.t / 900) * 14, { size: 6, color: p.color });
    });
    ctx.globalAlpha = 1;
  }

  // The whole Garden Society lined up (title screen and the champion screen)
  function lineup(now, y, cheer) {
    const step = (W - 44) / (KIDS.length - 1);
    [1, 0].forEach((row) => KIDS.forEach((k, i) => {
      if (i % 2 !== row) return;
      const x = 22 + i * step;
      const hop = cheer && !reduceMotion ? Math.abs(Math.round(Math.sin(now / 150 + i) * 4)) : (reduceMotion ? 0 : Math.floor(now / 400 + i) % 2);
      drawKid(k.img, x, y - hop - row * 12, now, {});
    }));
  }

  function drawTitle(now) {
    ctx.drawImage(GARDEN, 0, 0, W, H);
    drawShed(now);
    ctx.fillStyle = "rgba(43, 26, 82, .18)"; ctx.fillRect(0, 0, W, H);
    const bounce = reduceMotion ? 0 : Math.round(Math.sin(now / 400) * 2);
    text("Garden", W / 2 - 50, 44 + bounce, { font: "logo", size: 38, color: "#a8e384", outline: "#2b1a52", ow: 7 });
    text("Society", W / 2 + 30, 78 - bounce, { font: "logo", size: 34, color: "#ffd23f", outline: "#2b1a52", ow: 7 });
    text("DASH!", W / 2, 108, { font: "logo", size: 26, color: "#ff8cc6", outline: "#2b1a52", ow: 6 });
    ["🍅", "💧", "🌻", "🥕"].forEach((e, i) => fx(e, [26, 274, 40, 262][i], [36, 36, 92, 92][i] + (reduceMotion ? 0 : Math.round(Math.sin(now / 300 + i * 2) * 2)), 2));
    lineup(now, 182, false);
  }

  function drawSelect(now) {
    ctx.drawImage(GARDEN, 0, 0, W, H);
    drawShed(now);
    text("Who's on garden duty?", W / 2, 16, { font: "logo", size: 20, color: "#ffd23f", outline: "#2b1a52", ow: 5 });
    panel(40, 30, 240, 130);
    const k = KIDS[preview];
    ctx.fillStyle = "#c9e9ff"; ctx.fillRect(60, 42, 76, 106);
    ctx.fillStyle = "#8fd16a"; ctx.fillRect(60, 124, 76, 24);
    drawKid(k.img, 98, 142, now, { scale: 5, walking: true });
    text(k.name.toUpperCase(), 210, 60, { size: 9, color: "#3f8f2e", outline: false });
    text("GARDEN SOCIETY", 210, 80, { size: 6, color: "#7d5ad4", outline: false });
    const blurb = k.blurb || ["Real names and looks", "coming soon!"];
    blurb.forEach((line, n) => text(line, 210, 104 + n * 12, { size: 5, color: "#2b1a52", outline: false }));
    const total = save.stars.reduce((a, b) => a + b, 0);
    text(`★ ${total} / ${DAYS.length * 3}`, 210, 140, { size: 7, color: "#e0a800", outline: false });
  }

  function drawDays(now) {
    ctx.drawImage(GARDEN, 0, 0, W, H);
    drawShed(now);
    panel(24, 18, 272, 160);
    text("Pick a garden day", W / 2, 36, { font: "logo", size: 24, color: "#3f8f2e", outline: "#2b1a52", ow: 5 });
    drawKid(KIDS[hero].img, 46, 72, now, { walking: true });
    const n = unlocked();
    DAYS.forEach((d, i) => {
      const y = 62 + i * 21;
      const locked = i >= n;
      text(`DAY ${i + 1}  ${d.name.toUpperCase()}`, 66, y, { size: 6, align: "left", color: locked ? "#a89cc8" : "#2b1a52", outline: false });
      text(locked ? "🔒" : `${d.beds} BEDS  GOAL ${d.goal}`, 66, y + 9, { size: 5, align: "left", color: locked ? "#a89cc8" : "#7d5ad4", outline: false });
      const st = save.stars[i];
      for (let s = 0; s < 3; s++) text("★", 250 + s * 12, y + 4, { size: 9, color: s < st ? "#ffd23f" : "#ddd3ee", outline: false });
    });
  }

  function drawIntro() {
    ctx.fillStyle = "rgba(43, 26, 82, .5)"; ctx.fillRect(0, 20, W, H - 20);
    text(`Day ${dayIdx + 1}`, W / 2, 96, { font: "logo", size: 40, color: "#ffd23f", outline: "#2b1a52", ow: 6 });
    text(day.name.toUpperCase(), W / 2, 124, { size: 8, color: "#a8e384" });
    text(`GOAL: ${day.goal} POINTS`, W / 2, 144, { size: 7, color: "#fff8e4" });
  }

  function drawEnd(now) {
    panel(34, 30, 252, 150);
    const r = result;
    text(r.passed ? (r.last ? "Garden Day done!" : "Great job!") : "Not quite!", W / 2, 52, { font: "logo", size: 28, color: r.passed ? "#3f8f2e" : "#ff6b6b", outline: "#2b1a52", ow: 5 });
    for (let s = 0; s < 3; s++) {
      const on = s < r.stars;
      const pop = on && !reduceMotion && stateT < 400 + s * 300 ? 0 : 1;
      text("★", W / 2 - 26 + s * 26, 80, { size: on && pop ? 20 : 18, color: on && pop ? "#ffd23f" : "#ddd3ee", outline: "#2b1a52", ow: 3 });
    }
    text(`SCORE ${score}`, W / 2, 104, { size: 9, color: "#2b1a52", outline: false });
    text(`GOAL ${day.goal}  ·  EXPERT ${day.expert}`, W / 2, 118, { size: 5, color: "#7d5ad4", outline: false });
    text(`JOBS ${stats.tasks}   SOLD ${stats.sold}   BEST COMBO x${stats.bestCombo}`, W / 2, 134, { size: 5, color: "#2b1a52", outline: false });
    text(stats.wilted ? `${stats.wilted} PLANT${stats.wilted > 1 ? "S" : ""} WILTED` : "NO PLANTS WILTED! 🌱", W / 2, 148, { size: 5, color: stats.wilted ? "#e8352e" : "#3f8f2e", outline: false });
    drawKid(KIDS[hero].img, 58, 170, now, { walking: r.passed });
  }

  function drawChampion(now) {
    ctx.drawImage(GARDEN, 0, 0, W, H);
    drawShed(now);
    panel(28, 18, 264, 118);
    text("Garden Champions!", W / 2, 42, { font: "logo", size: 28, color: "#3f8f2e", outline: "#2b1a52", ow: 5 });
    text("The whole garden is growing", W / 2, 66, { size: 6, color: "#2b1a52", outline: false });
    text("thanks to the Garden Society!", W / 2, 78, { size: 6, color: "#2b1a52", outline: false });
    const total = save.stars.reduce((a, b) => a + b, 0);
    text(`★ ${total} / ${DAYS.length * 3}`, W / 2, 100, { size: 9, color: "#e0a800", outline: false });
    lineup(now, 200, true);
    if (!reduceMotion && Math.random() < 0.2) burst(rand(20, 300), rand(140, 170), 3, ["#ffd23f", "#ff8cc6", "#7cc85a"]);
    bits.forEach((p) => { ctx.globalAlpha = 1 - p.life / p.max; ctx.fillStyle = p.color; ctx.fillRect(Math.round(p.x), Math.round(p.y), 2, 2); });
    ctx.globalAlpha = 1;
  }

  function draw(now) {
    ctx.setTransform(K, 0, 0, K, 0, 0);
    ctx.imageSmoothingEnabled = false;
    if (state === "title") return drawTitle(now);
    if (state === "select") return drawSelect(now);
    if (state === "days") return drawDays(now);
    if (state === "champion") return drawChampion(now);
    drawWorld(now);
    drawHud(now);
    if (state === "intro") drawIntro();
    else if (state === "end") drawEnd(now);
    else if (state === "paused") {
      ctx.fillStyle = "rgba(43, 26, 82, .55)"; ctx.fillRect(0, 0, W, H);
      text("Paused", W / 2, H / 2 - 12, { font: "logo", size: 40, color: "#fff8e4", outline: "#2b1a52", ow: 6 });
      text("CLICK OR SPACE TO KEEP GARDENING", W / 2, H / 2 + 22, { size: 6 });
    }
  }

  /* ---------- Input ---------- */
  function syncMenus() {
    dropBtn.hidden = state !== "play";
    titleMenu.hidden = state !== "title";
    selectMenu.hidden = state !== "select";
    daysMenu.hidden = state !== "days";
    if (state !== "end") endMenu.hidden = true;
    if (state === "end" && result) {
      document.getElementById("nextBtn").hidden = !(result.passed && !result.last);
      document.getElementById("nextBtn").textContent = "Next day ▶";
    }
  }

  // What's under a tap on the garden?
  function targetAt(x, y) {
    for (let i = 0; i < TOOLS.length; i++) { const t = TOOLS[i]; if (x >= t.x && x <= t.x + t.w && y >= t.y && y <= t.y + t.h) return { kind: "tool", i }; }
    if (x >= STAND.x - 2 && x <= STAND.x + STAND.w + 2 && y >= STAND.y - 2 && y <= STAND.y + STAND.h) return { kind: "stand" };
    for (let i = 0; i < beds.length; i++) { const b = beds[i]; if (x >= b.x - 4 && x <= b.x + BED_W + 4 && y >= b.y - 22 && y <= b.y + BED_H + 4) return { kind: "bed", i }; }
    return null;
  }
  function emptyHands() {
    if (!kid.hands.length) return;
    kid.hands = kid.hands.filter((h) => CROPS.includes(h));   // tools go back; veggies stay to sell
    SFX.queue();
    popup("Tools back!", kid.x, kid.y - 40, "#fff8e4");
  }

  function primary() {
    if (state === "title") { audio(); showSelect(); }
    else if (state === "paused") resume();
    else if (state === "champion" && stateT > 1200) showDays();
  }

  canvas.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    canvas.focus({ preventScroll: true });
    if (state !== "play") { primary(); return; }
    const r = canvas.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * W, y = ((e.clientY - r.top) / r.height) * H;
    if (y < 20) { if (x >= 240 && x <= 276) emptyHands(); return; }
    const t = targetAt(x, y);
    if (t) queueUp(t);
  });

  dropBtn.addEventListener("click", () => { emptyHands(); canvas.focus({ preventScroll: true }); });
  document.getElementById("startBtn").addEventListener("click", () => { audio(); showSelect(); });
  selectMenu.addEventListener("click", (e) => {
    const b = e.target.closest("button[data-pick]");
    if (b) { hero = +b.dataset.pick; showDays(); }
  });
  selectMenu.querySelectorAll("button").forEach((b) => {
    b.addEventListener("focus", () => setPreview(+b.dataset.pick));
    b.addEventListener("pointerenter", () => setPreview(+b.dataset.pick));
  });
  daysMenu.addEventListener("click", (e) => {
    const b = e.target.closest("button[data-day]");
    if (b && !b.disabled) startDay(+b.dataset.day);
  });
  document.getElementById("daysBack").addEventListener("click", showSelect);
  document.getElementById("nextBtn").addEventListener("click", () => startDay(dayIdx + 1));
  document.getElementById("retryBtn").addEventListener("click", () => startDay(dayIdx));
  document.getElementById("menuBtn").addEventListener("click", () => {
    if (result && result.passed && result.last) { setState("champion"); SFX.win(); } else showDays();
  });

  const BED_KEYS = { q: 0, w: 1, e: 2, a: 3, s: 4, d: 5 };
  window.addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.key === "Tab" || e.key === "Shift") return;
    if (e.target.tagName === "BUTTON" && (e.key === " " || e.key === "Enter")) return;
    const key = e.key.toLowerCase();
    let handled = true;
    if (state === "play" && key >= "1" && key <= "4") queueUp({ kind: "tool", i: +key - 1 });
    else if (state === "play" && key === "5") queueUp({ kind: "stand" });
    else if (state === "play" && key in BED_KEYS) {
      const i = beds.findIndex((b, n) => BED_ORDER[n] === BED_KEYS[key]);
      if (i >= 0) queueUp({ kind: "bed", i });
    } else if (state === "play" && key === "x") emptyHands();
    else if (key === " " || key === "enter") { if (!e.repeat) primary(); }
    else if (key === "m") setMuted(!muted);
    else if (key === "p") (state === "paused" ? resume() : pause());
    else if (key === "escape") {
      if (state === "play" || state === "intro") pause();
      else if (state === "days") showSelect();
      else if (state === "select") showTitle();
      else if (embedded) { try { window.parent.postMessage({ yvyArcade: "close" }, location.origin); } catch (err) { /* ignore */ } }
    } else handled = false;
    if (handled) e.preventDefault();
  });

  document.addEventListener("visibilitychange", () => { if (document.hidden) pause(); });
  window.addEventListener("blur", pause);

  /* ---------- Go! ---------- */
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(50, now - last);
    last = now;
    if (state !== "paused") update(dt);
    if (state === "play") {                                   // the empty-hands button only works with tools in hand
      const tools = kid.hands.some((h) => !CROPS.includes(h));
      if (dropBtn.disabled === tools) dropBtn.disabled = !tools;
    }
    draw(now);
    requestAnimationFrame(frame);
  }
  syncMenus();
  requestAnimationFrame(frame);
  if (!embedded) document.getElementById("startBtn").focus({ preventScroll: true });
})();
