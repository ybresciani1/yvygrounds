/*
 * 🍅 Tomato Tussle: a tiny YvyGrounds arcade game.
 * Pests pop out of Yvy's garden beds; splat them with tomatoes before they
 * get the veggies. Don't splat the flock!
 *
 * Plain canvas, no libraries. Everything is drawn on a 320x240 "pixel" grid
 * and scaled up K times so it stays crisp.
 */
(function () {
  "use strict";

  const W = 320, H = 240, K = 3;
  const ROUND_MS = 45000;
  const BEST_KEY = "yvy-tomato-best";
  const MUTE_KEY = "yvy-arcade-muted";

  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");
  const muteBtn = document.getElementById("mute");
  const embedded = window.self !== window.top;
  if (embedded) document.body.classList.add("embedded");
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const store = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* storage blocked */ } },
  };
  const lerp = (a, b, t) => a + (b - a) * Math.min(1, Math.max(0, t));
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = (list) => list[Math.floor(Math.random() * list.length)];

  if (document.fonts) {
    document.fonts.load('8px "Press Start 2P"');
    document.fonts.load('40px "Chewy"');
  }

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

  const INK = "#2b1a52";
  // Eyes when there's a tomato on your face
  const ouch = (r, x, y) => { r(x, y, 1, 1, INK); r(x + 4, y, 1, 1, INK); r(x + 1, y + 1, 1, 1, INK); r(x + 3, y + 1, 1, 1, INK); r(x + 2, y + 2, 1, 1, INK); r(x + 1, y + 3, 1, 1, INK); r(x + 3, y + 3, 1, 1, INK); r(x, y + 4, 1, 1, INK); r(x + 4, y + 4, 1, 1, INK); };
  const both = (paint) => [0, 1].map((hit) => pix(52, 46, (p) => paint(p, hit)));

  const squirrel = both(({ r, oval, line, tri }, hit) => {
    const B = "#b0683a", D = "#8a4a26", L = "#d49462", C = "#f8e0bd";
    // Big question-mark tail
    [[40, 40, 7], [43, 32, 8], [43, 23, 8], [40, 15, 7], [35, 11, 4.6]].forEach(([x, y, n]) => oval(x, y, n, n, D));
    [[41, 38, 4.6], [43, 30, 5.6], [42, 22, 5.4], [39, 15, 4.4]].forEach(([x, y, n]) => oval(x, y, n, n, B));
    [[43, 33, 2.4], [43, 26, 2.6], [40, 18, 2.4]].forEach(([x, y, n]) => oval(x, y, n, n, L));
    // Body, belly
    oval(22, 39, 13, 11, B); oval(22, 41, 8, 10, C); oval(11, 41, 4, 6, D);
    // Ears with tufts
    tri([[10, 16], [9, 2], [18, 10]], D); tri([[34, 16], [35, 2], [26, 10]], D); tri([[12, 14], [11, 6], [17, 11]], "#f2a58e"); tri([[32, 14], [33, 6], [27, 11]], "#f2a58e"); r(9, 1, 1, 3, C); r(35, 1, 1, 3, C);
    // Head, cheeks
    oval(22, 19, 14, 12, B); oval(22, 11, 8, 3, L); r(21, 8, 2, 6, D);
    oval(14, 23, 6, 5.4, C); oval(30, 23, 6, 5.4, C); oval(22, 23, 6, 5, C);
    if (hit) { ouch(r, 12, 15); ouch(r, 27, 15); }
    else [[12], [27]].forEach(([x]) => { r(x, 14, 5, 7, "#1d1018"); r(x + 1, 13, 3, 9, "#1d1018"); r(x + 1, 14, 2, 3, "#ffffff"); r(x + 3, 19, 1, 1, "#8a6a5a"); });
    r(9, 22, 4, 2, "#ff9e8a"); r(31, 22, 4, 2, "#ff9e8a");
    r(20, 21, 5, 2, "#5a2a1e"); r(21, 23, 3, 1, "#5a2a1e"); r(22, 24, 1, 2, "#5a2a1e");
    if (hit) oval(22, 27.5, 3, 2.4, "#7a2238"); else { r(19, 26, 3, 1, "#5a2a1e"); r(23, 26, 3, 1, "#5a2a1e"); r(21, 27, 3, 4, "#ffffff"); r(22, 27, 1, 4, "#dcd6e4"); }
    // Paws, and the strawberry it came for
    oval(22, 38, 5, 5, "#e0263e"); oval(21, 37, 3.6, 3.4, "#ff4f5e"); r(18, 32, 9, 2, "#4fa64a"); r(21, 31, 2, 2, "#7fd06a"); [[20, 37], [24, 38], [21, 40]].forEach(([x, y]) => r(x, y, 1, 1, "#ffd08a"));
    oval(15, 38, 4, 3, B); oval(29, 38, 4, 3, B); r(17, 37, 1, 3, D); r(27, 37, 1, 3, D);
  });

  const crow = both(({ r, oval, line, tri }, hit) => {
    const N = "#2d2742", M = "#443b66", H = "#6f62a0", S = "#8fb0e6";
    // Wings tucked at the sides, body
    tri([[6, 20], [2, 45], [18, 45]], "#221c34"); tri([[46, 20], [50, 45], [34, 45]], "#221c34");
    oval(26, 36, 15, 13, N); oval(26, 39, 10, 10, M);
    [[20, 34], [26, 37], [32, 34], [23, 41], [29, 41]].forEach(([x, y]) => { r(x - 1, y, 4, 1, H); r(x, y + 1, 2, 1, H); });
    line(9, 28, 7, 44, 3, M); line(43, 28, 45, 44, 3, M); line(12, 30, 11, 44, 1, H); line(40, 30, 41, 44, 1, H);
    // Head, with a scruffy top
    tri([[22, 8], [17, 1], [27, 6]], N); tri([[27, 7], [29, 0], [32, 8]], N);
    oval(26, 18, 13, 12, N); oval(24, 10, 7, 3, M); r(18, 9, 5, 1, S);
    if (hit) { oval(19, 18, 4.6, 4.6, "#ffffff"); oval(33, 18, 4.6, 4.6, "#ffffff"); ouch(r, 17, 16); ouch(r, 31, 16); }
    else [[19], [33]].forEach(([x], i) => { oval(x, 17.5, 4.6, 5, "#ffffff"); oval(x + (i ? -1 : 1), 18.5, 2.4, 2.8, "#1d1018"); r(x + (i ? -2 : 0), 16, 2, 2, "#ffffff"); r(x - 5, i ? 13 : 12, 5, 1, N); r(x, i ? 12 : 13, 5, 1, N); });
    if (!hit) { tri([[14, 12], [25, 15], [14, 16]], N); tri([[38, 12], [27, 15], [38, 16]], N); }
    // Beak
    tri([[20, 22], [32, 22], [26, 34]], "#e0902a"); tri([[21, 21], [31, 21], [26, 28]], "#ffc247"); r(23, 22, 2, 1, "#fff0b8"); r(20, 25, 12, 1, "#a8641a");
    if (hit) { oval(26, 31, 2.4, 2.6, "#b03a56"); }
    // A pilfered pea pod
    else { line(30, 29, 40, 33, 4, "#4fa64a"); line(31, 28, 39, 31, 1, "#9ade7a"); [[33, 30], [36, 31]].forEach(([x, y]) => oval(x, y, 1.6, 1.6, "#b8ec8a")); }
  });

  const raccoon = both(({ r, oval, line, tri }, hit) => {
    const G = "#9a94a8", D = "#6c647e", L = "#c4bfd0", M = "#2f2740", C = "#f7f3fa";
    // Ringed tail
    [[43, 42, 6], [46, 36, 6], [47, 29, 5.6], [46, 22, 5], [43, 16, 4]].forEach(([x, y, n], i) => oval(x, y, n, n, i % 2 ? D : G));
    oval(43, 15, 3, 3, M);
    oval(23, 40, 15, 10, G); oval(23, 42, 10, 9, L);
    // Ears
    oval(9, 8, 6, 6.4, D); oval(37, 8, 6, 6.4, D); oval(9, 9, 3.6, 4, "#f2b8c6"); oval(37, 9, 3.6, 4, "#f2b8c6");
    oval(23, 20, 18, 13, G); oval(23, 10, 9, 4, L); oval(23, 11, 2.6, 6, D);
    // Bandit mask
    oval(13, 20, 9, 6, C); oval(33, 20, 9, 6, C); oval(13.5, 21, 8, 5.4, M); oval(32.5, 21, 8, 5.4, M); tri([[6, 20], [2, 28], [12, 26]], M); tri([[40, 20], [44, 28], [34, 26]], M);
    oval(23, 27, 9, 6, C);
    if (hit) { [[10], [30]].forEach(([x]) => { r(x, 18, 1, 1, "#fff"); r(x + 4, 18, 1, 1, "#fff"); r(x + 1, 19, 3, 3, "#fff"); r(x, 22, 1, 1, "#fff"); r(x + 4, 22, 1, 1, "#fff"); }); }
    else [[12], [30]].forEach(([x], i) => { oval(x + 2, 20.5, 3.2, 3.4, "#ffffff"); oval(x + (i ? 1.4 : 2.6), 20.8, 2, 2.4, "#1d1018"); r(x + 1, 19, 1, 1, "#fff"); });
    oval(23, 24.5, 3.6, 2.4, "#1d1018"); r(21, 23, 2, 1, "#7a6a7e");
    if (hit) oval(23, 29.5, 3, 2.2, "#7a2238"); else { r(22, 27, 2, 2, M); line(22, 29, 17, 28, 1, M); line(24, 29, 29, 28, 1, M); r(19, 29, 2, 2, "#ffffff"); r(26, 29, 2, 2, "#ffffff"); }
    [[10, 29], [8, 27], [36, 29], [38, 27]].forEach(([x, y]) => r(x - 1, y, 3, 1, "#e6e0ee"));
    // Stolen carrot, little black hands
    tri([[13, 36], [13, 43], [34, 40]], "#ff8a1e"); r(17, 38, 1, 3, "#d9661a"); r(22, 38, 1, 3, "#d9661a"); r(15, 37, 9, 1, "#ffb66b"); line(13, 39, 6, 36, 2, "#4fa64a"); line(13, 40, 5, 41, 2, "#7fd06a"); line(13, 38, 8, 33, 1, "#4fa64a");
    oval(18, 42, 3.6, 2.8, M); oval(29, 41, 3.6, 2.8, M); r(15, 44, 2, 1, M); r(30, 43, 2, 1, M);
  });

  // Polish chickens from the front: the pom-pom covers their eyes (very accurate)
  const hen = (c, glare) => both(({ r, oval, line, tri }, hit) => {
    oval(26, 37, 18, 12, c.mid); oval(26, 37, 13, 11, c.base);
    tri([[9, 28], [5, 45], [19, 45]], c.mid); tri([[43, 28], [47, 45], [33, 45]], c.mid); line(9, 33, 9, 44, 1, c.lace); line(43, 33, 43, 44, 1, c.lace); line(13, 34, 13, 44, 1, c.lace); line(39, 34, 39, 44, 1, c.lace);
    [[20, 32], [26, 34], [32, 32], [17, 37], [23, 39], [29, 39], [35, 37], [20, 43], [26, 44], [32, 43]].forEach(([x, y]) => { r(x - 2, y, 2, 1, c.lace); r(x - 1, y + 1, 3, 1, c.lace); r(x + 1, y, 2, 1, c.lace); });
    oval(26, 25, 9, 8, c.light);
    // Wattles, beak
    oval(23.5, 31, 2.4, 3.4, "#e0263e"); oval(28.5, 31, 2.4, 3.4, "#ff4f5e");
    tri([[21, 24], [31, 24], [26, hit ? 29 : 31]], "#e0902a"); tri([[22, 23], [30, 23], [26, 27]], "#ffc247"); r(24, 24, 1, 1, "#fff0b8"); if (hit) { tri([[22, 28], [30, 28], [26, 33]], "#d9801a"); oval(26, 28, 2.6, 1.6, "#7a2238"); }
    // The hairdo
    [[14, 14, 6], [38, 14, 6], [18, 8, 7], [34, 8, 7], [26, 6, 7], [13, 19, 4], [39, 19, 4]].forEach(([x, y, n]) => oval(x, y, n, n, c.pomD));
    oval(26, 13, 13, 9, c.pom); [[15, 13, 5], [37, 13, 5], [19, 8, 5.6], [33, 8, 5.6], [26, 6, 5.6], [20, 18, 4.4], [32, 18, 4.4], [26, 18, 5]].forEach(([x, y, n]) => oval(x, y, n, n, c.pom));
    [[17, 8], [23, 4], [30, 4], [35, 9], [14, 14], [20, 13], [27, 10], [33, 15], [24, 17], [38, 16]].forEach(([x, y]) => { r(x, y, 3, 1, c.pomL); r(x + 1, y + 1, 1, 1, c.pomL); });
    [[18, 20], [22, 22], [26, 21], [30, 22], [34, 20]].forEach(([x, y]) => tri([[x - 2, y - 3], [x + 3, y - 3], [x, y + 2]], c.pom));
    if (hit) { oval(20, 18, 3.6, 3.6, "#fff6dc"); oval(32, 18, 3.6, 3.6, "#fff6dc"); ouch(r, 18, 16); ouch(r, 30, 16); }
    else if (glare) [[18], [30]].forEach(([x], i) => { r(x, 18, 5, 3, "#fff6dc"); r(x + (i ? 1 : 2), 18, 2, 3, "#1d1018"); r(x - 1, 17, 7, 1, "#1d1018"); r(i ? x - 1 : x + 5, 18, 1, 1, "#1d1018"); });
  });
  const RIOT = { base: "#f2dcb8", light: "#f9ead0", mid: "#e0bd8a", lace: "#c99a62", pom: "#fbeed6", pomD: "#e2c596", pomL: "#e8cfa4" };
  const BEYONCE = { base: "#a8662a", light: "#c98a3e", mid: "#7a4a1c", lace: "#33201a", pom: "#40281c", pomD: "#26150f", pomL: "#c9862e" };

  // Tomatoes: red ones to throw, golden ones to hit
  const ripe = (w, h, gold) => pix(w, h, ({ r, oval, line, tri }) => {
    const [D, M, L] = gold ? ["#e09a12", "#ffd23f", "#fff0a8"] : ["#b0211a", "#e8352e", "#ff6a55"], cx = w / 2, cy = h * 0.58;
    oval(cx, cy, w * 0.46, h * 0.4, D); oval(cx - w * 0.02, cy - h * 0.03, w * 0.41, h * 0.35, M); oval(cx - w * 0.14, cy - h * 0.1, w * 0.18, h * 0.14, L); r(Math.round(cx - w * 0.22), Math.round(cy - h * 0.16), Math.max(1, Math.round(w * 0.08)), Math.max(1, Math.round(h * 0.06)), "#ffffff");
    [[-0.3, 0.02], [0.3, 0.02], [-0.14, 0.12], [0.16, 0.12], [0, 0]].forEach(([a, b]) => line(cx, h * 0.22, cx + a * w, h * (0.22 + b), Math.max(1, w * 0.06), "#3f8f2e")); line(cx, h * 0.22, cx + w * 0.06, h * 0.04, Math.max(1, w * 0.08), "#2f6b24");
  });
  const golden = [0, 1].map((hit) => pix(52, 46, ({ g, r }) => {
    g.drawImage(ripe(36, 34, true), 8, 10);
    if (hit) { r(19, 28, 5, 1, INK); r(29, 28, 5, 1, INK); r(24, 33, 5, 3, "#7a2238"); }
    else { r(19, 27, 3, 4, INK); r(30, 27, 3, 4, INK); r(20, 27, 1, 1, "#fff"); r(31, 27, 1, 1, "#fff"); r(24, 32, 5, 1, INK); r(23, 31, 1, 1, INK); r(29, 31, 1, 1, INK); }
    r(15, 31, 3, 2, "#ff9e6b"); r(34, 31, 3, 2, "#ff9e6b");
  }));

  const IMG = {
    squirrel, crow, raccoon, golden,
    riot: hen(RIOT, false), beyonce: hen(BEYONCE, true),
    tomato: ripe(20, 18, false),
    // A staked tomato plant
    plant: pix(30, 44, ({ r, oval, line }) => {
      r(14, 1, 3, 43, "#c98f5e"); r(14, 1, 1, 43, "#e6b684"); r(16, 1, 1, 43, "#a06c3e");
      line(15, 43, 13, 24, 2, "#2f7a38"); line(13, 24, 17, 6, 2, "#2f7a38");
      [[8, 34, 6], [22, 36, 6], [7, 24, 6.4], [23, 25, 6.4], [9, 14, 5.6], [21, 14, 5.6], [15, 8, 5], [15, 30, 5], [15, 19, 5]].forEach(([x, y, n]) => oval(x, y, n, n * 0.7, "#2f7a38"));
      [[7, 33, 4.6], [21, 35, 4.6], [6, 23, 5], [22, 24, 5], [8, 13, 4.4], [20, 13, 4.4], [15, 7, 3.8]].forEach(([x, y, n]) => oval(x, y, n, n * 0.6, "#4fa64a"));
      [[6, 32], [20, 34], [5, 22], [21, 23], [7, 12], [19, 12], [14, 6]].forEach(([x, y]) => r(x - 2, y, 4, 1, "#8ad46a"));
      [[9, 38, 4], [22, 30, 4], [7, 28, 3.6], [21, 19, 3.6], [11, 18, 3], [23, 40, 3]].forEach(([x, y, n], i) => { oval(x, y, n, n, i > 3 ? "#c97a1e" : "#b0211a"); oval(x - 0.4, y - 0.4, n - 1, n - 1, i > 3 ? "#ffb03f" : "#ff4a36"); r(x - 2, y - 2, 1, 1, "#ffe0d6"); r(x - 1, y - n, 3, 1, "#7fd06a"); });
    }),
    sunflower: pix(22, 40, ({ r, oval, line }) => {
      line(11, 40, 11, 12, 2, "#3f8f3a"); oval(6, 28, 4, 2.4, "#4fa64a"); oval(16, 32, 4, 2.4, "#4fa64a");
      for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; oval(11 + Math.cos(a) * 7, 10 + Math.sin(a) * 7, 2.6, 2.6, i % 2 ? "#ffd23f" : "#ffa31a"); }
      oval(11, 10, 5.4, 5.4, "#6b3d1e"); r(9, 9, 1, 2, "#26150f"); r(13, 9, 1, 2, "#26150f"); r(10, 12, 3, 1, "#26150f"); r(7, 11, 2, 1, "#ff9a8a"); r(14, 11, 2, 1, "#ff9a8a");
    }),
    cloud: pix(54, 22, ({ oval }) => { oval(27, 15, 26, 6, "#e6def8"); oval(17, 11, 10, 7, "#f6f2ff"); oval(31, 9, 12, 8, "#ffffff"); oval(42, 13, 8, 5, "#f6f2ff"); oval(27, 14, 22, 5, "#ffffff"); }),
    splat: [0, 1].map((small) => pix(30, 34, ({ r, oval, line, tri }) => {
      const k = small ? 0.55 : 1, cx = 15, cy = 14;
      [[-11, -5, 2.6], [10, -8, 2.2], [12, 3, 3], [-12, 4, 2.4], [5, -12, 2], [-5, -12, 1.8]].forEach(([x, y, n]) => { line(cx, cy, cx + x * k, cy + y * k, 2, "#c42a24"); oval(cx + x * k, cy + y * k, n * k + 0.4, n * k + 0.4, "#e8352e"); });
      oval(cx, cy, 10 * k, 9 * k, "#c42a24"); oval(cx - 0.5, cy - 0.5, 9 * k, 8 * k, "#e8352e"); oval(cx - 3 * k, cy - 3 * k, 3.4 * k, 2.4 * k, "#ff7a66");
      [[-5, 9], [2, 14], [7, 8]].forEach(([x, n]) => { line(cx + x * k, cy + 3, cx + x * k, cy + n * k + 3, 2, "#e8352e"); oval(cx + x * k, cy + n * k + 4, 1.8 * k + 0.4, 1.8 * k + 0.4, "#e8352e"); });
      [[-3, 1], [3, -2], [1, 4], [5, 3], [-6, -1]].forEach(([x, y]) => r(cx + x * k, cy + y * k, 1, 2, "#ffd23f"));
    })),
  };

  // What can pop out of a hole
  const KINDS = {
    squirrel: { img: "squirrel", pts: 10, up: 1 },
    crow:     { img: "crow",     pts: 15, up: 0.75 },
    raccoon:  { img: "raccoon",  pts: 25, up: 0.6 },
    golden:   { img: "golden",   pts: 0,  up: 0.7, bonusMs: 5000 },
    riot:     { img: "riot",     pts: -20, up: 1.2, chicken: "Riot" },
    beyonce:  { img: "beyonce",  pts: -20, up: 1.2, chicken: "Beyonce" },
  };

  /* ---------- Garden layout: 3 beds x 3 holes ---------- */
  const COLS = [64, 160, 256];
  const ROWS = [118, 166, 214];
  const holes = [];
  ROWS.forEach((y, row) => COLS.forEach((x) => holes.push({ x, y, row, critter: null })));
  const THROW_FROM = { x: 160, y: 238 };
  const FLIGHT_MS = 60;  // keep tiny: the splat already happened on the tap
  const RISE_MS = 130;

  /* ---------- Sound (tiny WebAudio bleeps) ---------- */
  let actx = null;
  let noiseBuf = null;      // one second of noise, reused by every splat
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
    src.start(t, Math.random() * (1 - dur), dur);
  }
  const SFX = {
    splat: () => { noise(0.16, 0.25, 1100); tone(180, 70, 0.12, "square", 0.05); },
    plop: () => noise(0.1, 0.12, 500),
    bawk: () => { tone(620, 480, 0.09, "square", 0.07); tone(520, 820, 0.14, "square", 0.07, 0.1); },
    gold: () => [660, 880, 1320].forEach((f, i) => tone(f, 0, 0.1, "square", 0.05, i * 0.07)),
    tick: () => tone(880, 0, 0.05, "square", 0.04),
    go: () => tone(440, 880, 0.2, "square", 0.05),
    end: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0, 0.15, "triangle", 0.07, i * 0.12)),
  };
  function setMuted(on) {
    muted = on;
    store.set(MUTE_KEY, on ? "1" : "0");
    muteBtn.textContent = on ? "🔇" : "🔊";
    muteBtn.setAttribute("aria-pressed", String(on));
    muteBtn.setAttribute("aria-label", on ? "Turn sound on" : "Mute sound");
  }
  setMuted(muted);
  muteBtn.addEventListener("click", () => { setMuted(!muted); canvas.focus(); });

  /* ---------- Game state ---------- */
  const RANKS = [
    [0, "Seedling"], [150, "Sprout"], [350, "Tomato Tosser"],
    [600, "Garden Guardian"], [900, "Tomato Legend"], [1300, "Supreme Salad Slinger"],
  ];
  let state = "title";          // title, ready, play, paused, over
  let stateT = 0;               // ms spent in the current state
  let score, combo, timeLeft, elapsed, spawnT, stats, lastTick, newBest;
  let best = parseInt(store.get(BEST_KEY), 10) || 0;
  let shakeT = 0;
  const shots = [];             // tomatoes in flight
  const bits = [];              // splat particles + feathers
  const stains = [];            // splats on the dirt
  const popups = [];            // floating "+10" text

  function setState(s) { state = s; stateT = 0; }

  function startGame() {
    audio();
    score = 0; combo = 0; elapsed = 0; spawnT = 400;
    timeLeft = ROUND_MS; lastTick = 99; newBest = false;
    stats = { throws: 0, splats: 0, golden: 0, chickens: 0 };
    holes.forEach((h) => { h.critter = null; });
    shots.length = bits.length = stains.length = popups.length = 0;
    setState("ready");
  }

  function endGame() {
    holes.forEach((h) => { if (h.critter && h.critter.state !== "fall") { h.critter.state = "fall"; h.critter.t = 0; } });
    if (score > best) { best = score; newBest = score > 0; store.set(BEST_KEY, String(best)); }
    SFX.end();
    setState("over");
    // High scores (arcade/scores.js): after the "Time's up!" panel has had a moment
    if (score > 0 && window.YvyScores) {
      setTimeout(() => {
        if (state === "over") YvyScores.show({ game: "tomato-tussle", score, onPlayAgain: startGame, onClose: () => canvas.focus({ preventScroll: true }) });
      }, 1400);
    }
  }

  const mult = () => Math.min(4, 1 + Math.floor(combo / 5));
  const rankFor = (s) => RANKS.filter((r) => s >= r[0]).pop()[1];

  function spawn() {
    const p = elapsed / ROUND_MS;
    const free = holes.filter((h) => !h.critter);
    const up = holes.length - free.length;
    const maxUp = p < 0.3 ? 2 : p < 0.7 ? 3 : 4;
    if (!free.length || up >= maxUp) return;
    const r = Math.random();
    const goldenOut = holes.some((h) => h.critter && h.critter.kind === "golden");
    let kind;
    if (r < 0.17) kind = pick(["riot", "beyonce"]);
    else if (r < 0.21 && !goldenOut && p > 0.15) kind = "golden";
    else {
      const q = Math.random();
      kind = q < 0.5 ? "squirrel" : q < 0.82 ? "crow" : "raccoon";
    }
    const hole = pick(free);
    hole.critter = { kind, state: "rise", t: 0, h: 0, up: lerp(1350, 700, p) * KINDS[kind].up };
  }

  function updateCritters(dt) {
    holes.forEach((hole) => {
      const c = hole.critter;
      if (!c) return;
      c.t += dt;
      if (c.state === "rise") {
        c.h = Math.min(1, c.t / RISE_MS);
        if (c.t >= RISE_MS) { c.state = "up"; c.t = 0; }
      } else if (c.state === "up") {
        c.h = 1;
        if (c.t >= c.up) { c.state = "fall"; c.t = 0; }
      } else if (c.state === "hit") {
        if (c.t >= 380) { c.state = "fall"; c.t = 0; }
      } else if (c.state === "fall") {
        c.h = Math.max(0, 1 - c.t / RISE_MS);
        if (c.h <= 0) hole.critter = null;
      }
    });
  }

  // Which hole did a tap/click mean? Holes with something to hit win ties.
  function holeAt(x, y) {
    let best = null, bestScore = Infinity;
    holes.forEach((h) => {
      const dx = Math.abs(x - h.x), dy = y - h.y;
      if (dx > 48 || dy < -50 || dy > 16) return;
      const live = h.critter && h.critter.state !== "hit" && h.critter.h > 0.2;
      const s = (live ? 0 : 1000) + Math.hypot(dx, dy + 16);
      if (s < bestScore) { bestScore = s; best = h; }
    });
    return best;
  }

  function popup(text, x, y, color) {
    popups.push({ text, x, y, t: 0, color: color || "#fff" });
  }

  function burst(x, y, n, colors, speed) {
    for (let i = 0; i < n; i++) {
      const a = rand(0, Math.PI * 2), v = rand(0.03, speed || 0.12);
      bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 0.06, life: 0, max: rand(350, 650), color: pick(colors), size: pick([1, 2, 2, 3]) });
    }
  }

  function throwAt(hole, x, y) {
    stats.throws++;
    const tx = hole ? hole.x : x;
    const ty = hole ? hole.y - 18 : y;
    const c = hole && hole.critter;
    let result = "miss";
    if (c && c.state !== "hit" && c.h > 0.2) {
      const kind = KINDS[c.kind];
      c.state = "hit"; c.t = 0;
      if (kind.chicken) {
        result = "chicken";
        score = Math.max(0, score + kind.pts);
        combo = 0;
        stats.chickens++;
        popup(`BAWK! Sorry ${kind.chicken}!`, tx, ty - 22, "#ffd23f");
        popup(`${kind.pts}`, tx, ty - 8, "#ff6b6b");
      } else if (kind.bonusMs) {
        result = "golden";
        stats.golden++;
        timeLeft += kind.bonusMs;
        popup("+5 SEC!", tx, ty - 14, "#ffd23f");
      } else {
        result = "pest";
        combo++;
        stats.splats++;
        const m = mult();
        score += kind.pts * m;
        popup(m > 1 ? `+${kind.pts * m} x${m}` : `+${kind.pts}`, tx, ty - 14, m > 1 ? "#ff8cc6" : "#fff");
        if (combo > 0 && combo % 5 === 0 && m <= 4) popup(`COMBO x${m}!`, 160, 40, "#ff8cc6");
      }
    } else {
      combo = 0;
    }
    shots.push({ x0: THROW_FROM.x + rand(-6, 6), y0: THROW_FROM.y, x1: tx, y1: ty, t: 0, dur: FLIGHT_MS });
    splat(tx, ty, result);
  }

  // Sound + particles fire on the tap itself so throws feel instant
  function splat(x, y, result) {
    if (result === "miss") {
      SFX.plop();
      stains.push({ x, y: y + 6, t: 0 });
      burst(x, y + 6, 8, ["#e8352e", "#c42a24"], 0.07);
    } else if (result === "chicken") {
      SFX.bawk();
      burst(x, y, 10, ["#e8352e", "#c42a24"]);
      burst(x, y, 10, ["#ffffff", "#fbe7c2"], 0.09);
      if (!reduceMotion) shakeT = 260;
    } else if (result === "golden") {
      SFX.gold();
      burst(x, y, 16, ["#ffd23f", "#fff6c2", "#ffffff"], 0.14);
    } else {
      SFX.splat();
      burst(x, y, 14, ["#e8352e", "#c42a24", "#ffd23f"]);
    }
  }

  /* ---------- Update ---------- */
  function update(dt) {
    stateT += dt;
    if (state === "ready" && stateT >= 1100) { setState("play"); SFX.go(); }
    if (state === "play") {
      elapsed += dt;
      timeLeft -= dt;
      spawnT -= dt;
      if (spawnT <= 0) { spawn(); spawnT = lerp(850, 420, elapsed / ROUND_MS); }
      const secs = Math.ceil(timeLeft / 1000);
      if (secs <= 5 && secs !== lastTick && secs > 0) SFX.tick();
      lastTick = secs;
      if (timeLeft <= 0) { timeLeft = 0; endGame(); }
    }
    if (state === "play" || state === "over") updateCritters(dt);

    for (let i = shots.length - 1; i >= 0; i--) {
      const s = shots[i];
      s.t += dt;
      if (s.t >= s.dur) shots.splice(i, 1);
    }
    for (let i = bits.length - 1; i >= 0; i--) {
      const b = bits[i];
      b.life += dt;
      b.vy += 0.0005 * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.life >= b.max) bits.splice(i, 1);
    }
    for (let i = stains.length - 1; i >= 0; i--) if ((stains[i].t += dt) > 900) stains.splice(i, 1);
    for (let i = popups.length - 1; i >= 0; i--) if ((popups[i].t += dt) > 850) popups.splice(i, 1);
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
      ctx.strokeStyle = o.outline || "#2b1a52";
      ctx.strokeText(str, x, y);
    }
    ctx.fillStyle = o.color || "#fff";
    ctx.fillText(str, x, y);
  }

  function sprite(img, x, y, scale) {
    ctx.drawImage(img, Math.round(x), Math.round(y), img.width * scale, img.height * scale);
  }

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

  // The sky and the fence + lawn never change, so they're painted once into
  // their own layers; each frame just stamps them down with the clouds in between.
  function layer(paint) {
    const c = document.createElement("canvas");
    c.width = W * K;
    c.height = H * K;
    const g = c.getContext("2d");
    g.setTransform(K, 0, 0, K, 0, 0);
    paint(g);
    return c;
  }
  const SKY = layer((g) => {
    const r = (x, y, w, h, color) => { g.fillStyle = color; g.fillRect(x, y, w, h); };
    ["#bfaef0", "#c9b8f2", "#d6c2f2", "#e4caf0", "#f2d0ee", "#ffd6ec"].forEach((c, i) => r(0, i * 13, W, 14, c));
    // Kawaii sun, with rays
    const sun = pix(48, 48, ({ r: p, oval, line }) => {
      for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; line(24 + Math.cos(a) * 17, 24 + Math.sin(a) * 17, 24 + Math.cos(a) * (i % 2 ? 20 : 22), 24 + Math.sin(a) * (i % 2 ? 20 : 22), 2, "#ffc247"); }
      oval(24, 24, 15, 15, "#ffb62e"); oval(24, 24, 13.6, 13.6, "#ffd23f"); oval(19, 18, 5, 3, "#ffe98a");
      p(18, 22, 2, 4, INK); p(28, 22, 2, 4, INK); p(18, 22, 1, 1, "#fff"); p(28, 22, 1, 1, "#fff"); p(22, 28, 5, 1, INK); p(21, 27, 1, 1, INK); p(27, 27, 1, 1, INK); p(14, 27, 3, 2, "#ff8cc6"); p(31, 27, 3, 2, "#ff8cc6");
    });
    g.imageSmoothingEnabled = false;
    g.drawImage(sun, 264, 20);
  });
  const YARD = layer((g) => {
    g.imageSmoothingEnabled = false;
    const r = (x, y, w, h, color) => { g.fillStyle = color; g.fillRect(x, y, w, h); };
    let seed = 11;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    // Far hills and fluffy trees
    const hills = pix(W, 40, ({ oval }) => {
      [[20, 34, 60, 20], [130, 36, 80, 18], [250, 34, 70, 20], [330, 36, 50, 18]].forEach(([x, y, a, b]) => oval(x, y, a, b, "#b9dfae"));
      [[8, 24, 14, 12], [40, 27, 13, 10], [96, 28, 14, 10], [206, 27, 14, 11], [236, 29, 12, 9], [312, 26, 14, 11]].forEach(([x, y, a, b]) => { oval(x, y, a, b, "#7fc08a"); oval(x - 3, y - 3, a * 0.6, b * 0.6, "#9ad49a"); });
    });
    g.drawImage(hills, 0, 36);
    // Picket fence, a pastel for every board
    const PAINT = ["#fff8e4", "#ffd6ec", "#fff8e4", "#e2d6ff", "#fff8e4", "#d6f0ff"];
    r(0, 60, W, 4, "#f2e6d0"); r(0, 64, W, 1, "#c9b8a8"); r(0, 74, W, 4, "#f2e6d0"); r(0, 78, W, 1, "#c9b8a8");
    for (let x = -4, i = 0; x < W; x += 14, i++) {
      const c = PAINT[i % 6];
      r(x, 55, 11, 30, c); r(x + 1, 53, 9, 2, c); r(x + 2, 51, 7, 2, c); r(x + 4, 49, 3, 2, c);
      r(x, 55, 2, 30, "rgba(255,255,255,.7)"); r(x + 9, 54, 2, 31, "rgba(125,90,212,.2)"); r(x + 5, 62, 1, 1, "#a98fe6"); r(x + 5, 76, 1, 1, "#a98fe6");
    }
    // Sunflowers and a little YvyGrounds birdhouse behind the beds
    g.drawImage(IMG.sunflower, 4, 46); g.drawImage(IMG.sunflower, 294, 50); g.drawImage(IMG.sunflower, 22, 54);
    r(147, 56, 3, 28, "#a8714a"); r(139, 42, 19, 16, "#ff8cc6"); r(139, 42, 3, 16, "#ffb3d8"); g.fillStyle = "#7d5ad4"; g.beginPath(); g.moveTo(134, 43); g.lineTo(148.5, 32); g.lineTo(163, 43); g.fill(); r(146, 46, 5, 6, INK); r(147, 45, 3, 8, INK); r(147, 55, 3, 1, "#ffd23f");
    // Lawn, with mowed stripes, tufts and clover
    r(0, 83, W, H - 83, "#8fd16a"); r(0, 83, W, 2, "#6cb84a");
    for (let y = 85; y < H; y += 24) r(0, y, W, 12, "#97d873");
    for (let i = 0; i < 150; i++) { const x = Math.floor(rnd() * W), y = 86 + Math.floor(rnd() * (H - 90)); r(x, y, 1, 3, "#6cb84a"); r(x + 2, y - 1, 1, 4, "#6cb84a"); r(x + 4, y + 1, 1, 2, "#b4e890"); }
    [[8, 130, "#ff8cc6"], [10, 176, "#ffd23f"], [6, 222, "#ffffff"], [311, 128, "#ffd23f"], [308, 178, "#ffffff"], [312, 224, "#ff8cc6"], [70, 134, "#ffffff"], [230, 182, "#ff8cc6"], [120, 230, "#ffd23f"]].forEach(([x, y, c]) => { r(x - 2, y, 5, 1, c); r(x, y - 2, 1, 5, c); r(x - 1, y - 1, 3, 3, c); r(x, y, 1, 1, "#ff8a1e"); r(x, y + 3, 1, 3, "#4fa64a"); });
    // Shadows under the beds
    ROWS.forEach((y) => r(16, y + 11, W - 30, 4, "rgba(43, 26, 82, .2)"));
  });
  // The beds: soil and holes behind the critters, boards and plants in front
  const BED_BACK = pix(W, 14, ({ r, oval }) => {
    r(18, 0, W - 36, 10, "#8f5f38"); r(18, 0, W - 36, 1, "#c98f5e"); r(21, 2, W - 42, 8, "#5f4030");
    for (let i = 0; i < 90; i++) r(22 + ((i * 53) % (W - 46)), 2 + ((i * 7) % 6), 2, 1, i % 2 ? "#75523e" : "#4f3426");
    COLS.forEach((x) => { oval(x, 7.5, 24, 6, "#7a5640"); oval(x, 7.5, 22, 5, "#2e1c14"); oval(x, 6.5, 18, 2.6, "#1f120c"); });
  });
  const BED_FRONT = pix(W, 14, ({ r, oval }) => {
    COLS.forEach((x) => { for (let i = -22; i <= 22; i += 4) oval(x + i, 1.5, 3, 1.6, i % 8 ? "#75523e" : "#8a6448"); });
    r(18, 1, W - 36, 11, "#b57f4e"); r(18, 1, W - 36, 2, "#d9a670"); r(18, 11, W - 36, 1, "#7d5230"); r(18, 6, W - 36, 1, "#9a6a3e");
    for (let x = 26; x < W - 26; x += 22) { r(x, 4, 11, 1, "#a37040"); r(x + 9, 9, 9, 1, "#a37040"); }
    [18, 108, 206, W - 22].forEach((x) => { r(x, 0, 4, 13, "#8f5f38"); r(x, 0, 1, 13, "#c98f5e"); r(x + 1, 3, 1, 1, "#e6d6c0"); r(x + 1, 9, 1, 1, "#e6d6c0"); });
  });

  function drawBackground(now) {
    ctx.drawImage(SKY, 0, 0, W, H);
    // Drifting clouds
    const drift = reduceMotion ? 0 : now / 120;
    [[30, 30], [170, 26], [250, 44]].forEach(([cx, cy], i) => {
      const x = ((cx + drift * (0.6 + i * 0.2)) % (W + 60)) - 56;
      sprite(IMG.cloud, x, cy - 8, 1);
    });
    ctx.drawImage(YARD, 0, 0, W, H);
  }
  function drawBedBack(y) { sprite(BED_BACK, 0, y - 7, 1); }
  function drawBedFront(y) {
    sprite(BED_FRONT, 0, y, 1);
    sprite(IMG.plant, 97, y - 38, 1);
    sprite(IMG.plant, 193, y - 38, 1);
  }
  const drawSplatDecal = (x, y, small) => sprite(IMG.splat[small ? 1 : 0], x - 15, y - 14, 1);

  function drawCritter(hole, now, tags) {
    const c = hole.critter;
    if (!c || c.h <= 0) return;
    if (c.state === "hit") c.wasHit = true;
    const img = IMG[KINDS[c.kind].img][c.wasHit ? 1 : 0];
    const w = img.width, h = img.height;
    const bob = c.state === "up" && !reduceMotion ? Math.round(Math.sin((c.t + hole.x) / 110)) : 0;
    const shake = c.state === "hit" && c.t < 200 && !reduceMotion ? Math.round(Math.sin(c.t / 18) * 2) : 0;
    const top = hole.y - h * c.h + 3 + bob;
    const left = hole.x - w / 2 + shake;
    ctx.save();
    ctx.beginPath();
    ctx.rect(hole.x - 32, hole.y - 64, 64, 66);
    ctx.clip();
    sprite(img, left, top, 1);
    if (c.kind === "golden" && !c.wasHit) {
      const spin = reduceMotion ? 0 : now / 250;
      ctx.fillStyle = "#fff6c2";
      for (let i = 0; i < 4; i++) {
        const a = spin + (i * Math.PI) / 2;
        const sx = Math.round(hole.x + Math.cos(a) * 22), sy = Math.round(top + 25 + Math.sin(a) * 18);
        ctx.fillRect(sx - 1, sy - 3, 2, 6); ctx.fillRect(sx - 3, sy - 1, 6, 2);
      }
    }
    if (c.wasHit) drawSplatDecal(hole.x - 1, top + (c.kind === "golden" ? 13 : 0), false);
    ctx.restore();
    const name = KINDS[c.kind].chicken;
    if (name && c.h > 0.6) tags.push({ name, x: hole.x, y: top - 4 });
  }

  function drawHud() {
    ctx.fillStyle = "rgba(43, 26, 82, .88)";
    ctx.fillRect(0, 0, W, 18);
    ctx.fillStyle = "#ffa31a";
    ctx.fillRect(0, 18, W, 2);
    text(`SCORE ${String(score).padStart(4, "0")}`, 6, 10, { align: "left", outline: false });
    const secs = Math.ceil(timeLeft / 1000);
    text(`TIME ${String(secs).padStart(2, "0")}`, W - 6, 10, { align: "right", outline: false, color: secs <= 10 ? "#ff6b6b" : "#fff" });
    if (mult() > 1) text(`x${mult()} COMBO`, W / 2, 10, { outline: false, color: "#ff8cc6" });
  }

  function drawTitle(now) {
    panel(22, 14, 276, 212);
    text("Tomato Tussle", W / 2, 40, { font: "logo", size: 36, color: "#ff5a3c", outline: "#2b1a52", ow: 5 });
    text("Defend Yvy's garden!", W / 2, 63, { size: 7, color: "#7d5ad4", outline: false });
    const rows = [
      [IMG.squirrel, "SQUIRREL", "+10", "#2b1a52"],
      [IMG.crow, "CROW", "+15", "#2b1a52"],
      [IMG.raccoon, "RACCOON", "+25", "#2b1a52"],
      [IMG.golden, "GOLDEN TOMATO", "+5 SEC", "#c98a00"],
      [IMG.riot, "CHICKENS", "-20!", "#e8352e"],
    ];
    rows.forEach(([img, label, pts, color], i) => {
      const y = 72 + i * 24;
      sprite(img[0], 34, y - 1, 0.55);
      text(label, 74, y + 12, { size: 7, align: "left", color: "#2b1a52", outline: false });
      text(pts, 262, y + 12, { size: 7, align: "right", color, outline: false });
    });
    text("Don't splat the flock!", W / 2, 199, { size: 6, color: "#e8352e", outline: false });
    if (reduceMotion || Math.floor(now / 500) % 2 === 0) {
      text("CLICK, TAP OR SPACE TO START", W / 2, 211, { size: 6, color: "#ff8a1e", outline: false });
    }
    if (best) text(`BEST ${best}`, W / 2, 221, { size: 5, color: "#7d5ad4", outline: false });
  }

  function drawOver(now) {
    panel(36, 28, 248, 190);
    text("Time's up!", W / 2, 52, { font: "logo", size: 30, color: "#ffa31a", outline: "#2b1a52", ow: 5 });
    text(`SCORE ${score}`, W / 2, 80, { size: 10, color: "#2b1a52", outline: false });
    if (newBest) {
      if (reduceMotion || Math.floor(now / 300) % 2 === 0) text("NEW BEST!", W / 2, 97, { size: 8, color: "#ff5a3c", outline: false });
    } else {
      text(`BEST ${best}`, W / 2, 97, { size: 8, color: "#7d5ad4", outline: false });
    }
    const acc = stats.throws ? Math.round(((stats.splats + stats.golden) / stats.throws) * 100) : 0;
    text(`SPLATS ${stats.splats}   AIM ${acc}%`, W / 2, 118, { size: 7, color: "#2b1a52", outline: false });
    text(`CHICKENS BONKED ${stats.chickens}`, W / 2, 134, { size: 7, color: stats.chickens ? "#e8352e" : "#2b1a52", outline: false });
    text(stats.chickens ? "Riot will remember this." : "The flock thanks you!", W / 2, 148, { size: 6, color: "#7d5ad4", outline: false });
    text(`RANK: ${rankFor(score).toUpperCase()}`, W / 2, 170, { size: 7, color: "#ff5a3c", outline: false });
    if (stateT > 900 && (reduceMotion || Math.floor(now / 500) % 2 === 0)) {
      text("CLICK OR SPACE TO PLAY AGAIN", W / 2, 198, { size: 6, color: "#ff8a1e", outline: false });
    }
  }
  function draw(now) {
    ctx.setTransform(K, 0, 0, K, 0, 0);
    ctx.imageSmoothingEnabled = false;
    if (shakeT > 0) ctx.translate(Math.round(rand(-3, 3)), Math.round(rand(-2, 2)));

    drawBackground(now);
    const tags = [];
    ROWS.forEach((y, row) => {
      drawBedBack(y);
      holes.filter((h) => h.row === row).forEach((h) => drawCritter(h, now, tags));
      drawBedFront(y);
    });
    stains.forEach((s) => {
      ctx.globalAlpha = 1 - s.t / 900;
      drawSplatDecal(s.x, s.y, true);
      ctx.globalAlpha = 1;
    });
    tags.forEach((t) => text(t.name, t.x, t.y, { size: 6, color: "#fff8e4" }));

    shots.forEach((s) => {
      const p = s.t / s.dur;
      const x = lerp(s.x0, s.x1, p);
      const y = lerp(s.y0, s.y1, p) - Math.sin(Math.PI * p) * 10;
      const sc = p < 0.5 ? 1.5 : 1;
      sprite(IMG.tomato, x - (IMG.tomato.width * sc) / 2, y - (IMG.tomato.height * sc) / 2, sc);
    });
    bits.forEach((b) => {
      ctx.globalAlpha = 1 - b.life / b.max;
      ctx.fillStyle = b.color;
      ctx.fillRect(Math.round(b.x), Math.round(b.y), b.size, b.size);
    });
    ctx.globalAlpha = 1;
    popups.forEach((p) => {
      ctx.globalAlpha = Math.min(1, 2 - (p.t / 850) * 2);
      ctx.font = '7px "Press Start 2P", monospace';
      const half = ctx.measureText(p.text).width / 2 + 3; // keep text on screen near the edges
      text(p.text, Math.min(W - half, Math.max(half, p.x)), p.y - (p.t / 850) * 16, { size: 7, color: p.color });
    });
    ctx.globalAlpha = 1;

    if (state === "title") { drawTitle(now); return; }
    drawHud();
    if (state === "ready") {
      text(stateT < 750 ? "READY?" : "GO!", W / 2, H / 2 - 6, { font: "logo", size: 44, color: "#ffd23f", outline: "#2b1a52", ow: 6 });
    } else if (state === "paused") {
      ctx.fillStyle = "rgba(43, 26, 82, .55)";
      ctx.fillRect(0, 20, W, H - 20);
      text("Paused", W / 2, H / 2 - 12, { font: "logo", size: 40, color: "#fff8e4", outline: "#2b1a52", ow: 6 });
      text("CLICK OR SPACE TO KEEP TUSSLING", W / 2, H / 2 + 22, { size: 6 });
    } else if (state === "over") {
      drawOver(now);
    }
  }

  /* ---------- Input ---------- */
  function pause() { if (state === "play" || state === "ready") { setState("paused"); } }
  function resume() { setState("play"); }

  function primary() {
    if (window.YvyScores && YvyScores.isOpen()) return;
    if (state === "title") startGame();
    else if (state === "over" && stateT > 900) startGame();
    else if (state === "paused") resume();
  }

  canvas.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    canvas.focus({ preventScroll: true });
    if (state !== "play") { primary(); return; }
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * W;
    const y = ((e.clientY - rect.top) / rect.height) * H;
    if (y < 20) return; // tapping the score bar does nothing
    throwAt(holeAt(x, y), x, y);
  });

  const KEYMAP = { q: 0, w: 1, e: 2, a: 3, s: 4, d: 5, z: 6, x: 7, c: 8, 7: 0, 8: 1, 9: 2, 4: 3, 5: 4, 6: 5, 1: 6, 2: 7, 3: 8 };
  window.addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (window.YvyScores && YvyScores.isOpen()) return; // typing initials
    if (e.target === muteBtn && (e.key === " " || e.key === "Enter")) return; // let the button work
    const key = e.key.toLowerCase();
    let handled = true;
    if (key === " " || key === "enter") primary();
    else if (key === "m") setMuted(!muted);
    else if (key === "p") (state === "paused" ? resume() : pause());
    else if (key === "escape") {
      if (state === "play" || state === "ready") pause();
      else if (embedded) { try { window.parent.postMessage({ yvyArcade: "close" }, location.origin); } catch (err) { /* ignore */ } }
    } else if (state === "play" && key in KEYMAP) throwAt(holes[KEYMAP[key]]);
    else handled = false;
    if (handled) e.preventDefault();
  });

  document.addEventListener("visibilitychange", () => { if (document.hidden) pause(); });
  window.addEventListener("blur", pause);

  /* ---------- Go! ---------- */
  score = 0; combo = 0; timeLeft = ROUND_MS;
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(50, now - last);
    last = now;
    if (state !== "paused") update(dt);
    draw(now);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  if (!embedded) canvas.focus({ preventScroll: true });
})();
