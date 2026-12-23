/*
 * ☁️ Snow's Cloud Dash: a YvyGrounds arcade game.
 * Snow, our fluffy Silkie, runs across the clouds with a rainbow behind her.
 * Jump (and flap for a second jump), and dash to burst right through the crystal
 * marshmallows. Every one you burst keeps the dash going. Dandelion puffs are
 * points, and a heart is a hug that saves Snow from one bump.
 * Three tries (feathers), each its own run from the start; they add up to the final score.
 *
 * Plain canvas, no libraries. Everything is drawn on a 320x240 "pixel" grid
 * and scaled up K times so it stays crisp.
 */
(function () {
  "use strict";

  const W = 320, H = 240, K = 3;
  const TRIES = 3;
  const BEST_KEY = "yvy-clouddash-best";
  const MUTE_KEY = "yvy-arcade-muted";

  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");
  const muteBtn = document.getElementById("mute");
  const pauseBtn = document.getElementById("pause");
  const menu = document.getElementById("menu");
  const overMenu = document.getElementById("overMenu");
  const outMenu = document.getElementById("outMenu");
  const submitMenu = document.getElementById("submitMenu");
  const startBtn = document.getElementById("start");
  const pad = document.getElementById("pad");
  const padJump = document.getElementById("padJump");
  const padDash = document.getElementById("padDash");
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
  if (document.fonts) {
    document.fonts.load('8px "Press Start 2P"');
    document.fonts.load('40px "Chewy"');
  }
  const INK = "#2b1a52";
  if (document.fonts) document.fonts.load('16px "Princess Sofia"');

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
  /* ---------- Snow (facing right): mood (calm, hurt) x wing (rest, up, out, back, down) ---------- */
  const WINGS = ["rest", "up", "out", "back", "down"];
  const SNOW = (() => {
    const frames = {}, W2 = "#ffffff", F = "#ece6f7", S = "#d3c9e6";
    ["calm", "hurt"].forEach((m) => WINGS.forEach((w) => {
      frames[m + w] = pix(72, 64, ({ r, oval, line, tri }) => {
        [[12, 32, 8], [8, 38, 7], [16, 26, 7], [14, 40, 8]].forEach(([x, y, n]) => oval(x, y, n, n, S)); [[12, 31, 7], [8, 37, 6], [16, 26, 6]].forEach(([x, y, n]) => oval(x, y, n, n, F)); [[12, 30, 5], [16, 25, 4.4], [8, 36, 4]].forEach(([x, y, n]) => oval(x, y, n, n, W2));
        oval(31, 41, 19, 13, S); oval(31, 40, 18.4, 12, F); oval(33, 38, 16, 10, W2);
        [[18, 46, 5], [26, 50, 5], [35, 50, 5], [44, 47, 5]].forEach(([x, y, n]) => { oval(x, y, n, n, S); oval(x, y - 1, n - 0.6, n - 0.8, W2); });
        [[22, 42], [30, 46], [38, 44], [45, 40], [27, 36], [36, 34]].forEach(([x, y]) => { line(x, y, x - 1, y + 3, 1, S); line(x + 3, y, x + 2, y + 2, 1, S); });
        line(44, 38, 50, 26, 12, W2); oval(47, 36, 8, 7, W2); oval(43, 36, 2, 5, F);
        // Puffy topknot
        [[44, 14, 6.4], [56, 13, 6], [50, 9, 7.4], [47, 6, 4.4], [54, 6, 4.4]].forEach(([x, y, n]) => oval(x, y, n, n, S)); [[44, 14, 5.6], [56, 13, 5.2], [50, 10, 6.8], [47, 6, 3.6], [54, 6, 3.6]].forEach(([x, y, n]) => oval(x, y, n, n, W2));
        oval(51, 23, 9.6, 9, W2); [[42, 20], [45, 12], [52, 6], [49, 15], [56, 16]].forEach(([x, y]) => line(x, y, x + 1, y - 3, 1, S));
        oval(47.5, 26, 2.6, 3, "#37c6e6"); r(46, 25, 2, 1, "#bff2ff");
        if (m === "hurt") { for (let i = 0; i < 4; i++) { r(52 + i, 20 + i, 1, 1, INK); r(55 - i, 20 + i, 1, 1, INK); } } else { r(52, 20, 4, 5, INK); r(53, 19, 2, 7, INK); r(54, 20, 1, 2, "#fff"); }
        r(54, 26, 3, 2, "#ffb3cf");
        tri([[58, 21], [58, 28], [66, 26]], "#7f7a92"); tri([[58, 21], [58, 25], [65, 25]], "#a8a2ba"); if (m === "hurt") { tri([[58, 27], [58, 31], [63, 31]], "#6c667e"); }
        oval(54, 30, 3, 2.4, "#8f6f9a");
        if (w === "up") { [[26, 30, 8], [24, 22, 7], [22, 15, 5]].forEach(([x, y, n]) => oval(x, y, n, n, S)); [[26, 30, 7], [24, 22, 6], [22, 15, 4]].forEach(([x, y, n]) => oval(x, y, n, n, W2)); }
        else if (w === "back") { [[31, 40, 8], [22, 41, 7], [13, 42, 5.4]].forEach(([x, y, n]) => oval(x, y, n, n, S)); [[31, 39, 7], [22, 40, 6], [13, 41, 4.4]].forEach(([x, y, n]) => oval(x, y, n, n, W2)); }
        else if (w === "down") { [[31, 42, 8], [25, 49, 7], [20, 55, 5.4]].forEach(([x, y, n]) => oval(x, y, n, n, S)); [[31, 41, 7], [25, 48, 6], [20, 54, 4.4]].forEach(([x, y, n]) => oval(x, y, n, n, W2)); }
        else if (w === "out") { [[34, 40, 8], [44, 40, 7], [53, 39, 5.4]].forEach(([x, y, n]) => oval(x, y, n, n, S)); [[34, 39, 7], [44, 39, 6], [53, 38, 4.4]].forEach(([x, y, n]) => oval(x, y, n, n, W2)); }
        else { oval(28, 40, 10, 7, S); oval(29, 38.6, 10, 6.6, W2); [[22, 42], [27, 44], [32, 44]].forEach(([x, y]) => line(x, y, x - 1, y + 2, 1, S)); }
      });
    }));
    return frames;
  })();
  /* ---------- Things in the sky ---------- */
  const IMG = {
    // Crystal marshmallows: tall white marshmallows with a hard rock-candy crust and rainbow sparkles
    mallow: [0, 1].map((v) => [0, 1].map((n) => pix(26, 28, ({ g, r, oval, tri }) => {
      const X0 = 6, X1 = 20, Y0 = 9, Y1 = 27, RR = 4.5;
      for (let y = Y0; y < Y1; y++) for (let x = X0; x < X1; x++) {
        const dx = Math.max(X0 + RR - (x + 0.5), 0, x + 0.5 - (X1 - RR)), dy = Math.max(Y0 + RR - (y + 0.5), 0, y + 0.5 - (Y1 - RR)), d = Math.hypot(dx, dy);
        if (d > RR) continue;
        g.fillStyle = d > RR - 1.1 ? "#a89cc4" : y > Y1 - 4 || x > X1 - 5 ? "#e9e3f4" : "#ffffff";
        g.fillRect(x, y, 1, 1);
      }
      oval(12.4, 11.6, 5.2, 1.8, "#f4f0fa"); r(8, 14, 2, 9, "#fbf9ff");
      // Blue rock-candy crystals: a cluster on top and one little shard poking out low on the side
      [[[10, 10.5], [15, 10.5], [12.5, 0.5]], [[6.5, 12], [10.5, 10], [4, 3]], [[15, 10], [19.5, 12], [22, 3.5]], [[19, 20], [19.5, 24], [23.6, 18.4]]].forEach((p) => {
        tri(p, "#7fa8dc");
        tri([p[0], [(p[0][0] + p[1][0]) / 2, (p[0][1] + p[1][1]) / 2], p[2]], "#d6f2ff");
        r(Math.round(p[2][0]) - (p[2][0] > 23 ? 1 : 0), Math.round(p[2][1]), 1, 1, "#ffffff");
      });
      // Rainbow sparkles, twinkling between the two frames
      const RB = ["#ff5a8a", "#ffa24a", "#ffd23f", "#5fd068", "#4fb8f0", "#9f7ae6"];
      const spots = (n + v) % 2 ? [[9, 15], [16, 17], [11, 23], [15, 25], [2, 18], [24, 12]] : [[15, 14], [9, 19], [16, 22], [9, 25], [23, 25], [2, 12]];
      spots.forEach(([x, y], k) => { const c = RB[(k + n * 2 + v) % 6]; r(x - 1, y, 3, 1, c); r(x, y - 1, 1, 3, c); r(x, y, 1, 1, k < 4 ? "#ffffff" : c); });
    }))),
    puff: [0, 1].map((n) => pix(14, 16, ({ r, line, oval }) => {
      line(7, 15, 7, 9, 1, "#4fa64a");
      for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 + n * 0.3; line(7, 6, 7 + Math.cos(a) * 5.4, 6 + Math.sin(a) * 5.4, 1, "#ffffff"); r(Math.round(7 + Math.cos(a) * 5.6), Math.round(6 + Math.sin(a) * 5.6), 1, 1, "#e6def8"); }
      oval(7, 6, 1.6, 1.6, "#ffd23f");
    })),
    heart: pix(15, 14, ({ r, oval, tri }) => { oval(4.5, 4.5, 4, 4, "#c9284e"); oval(10.5, 4.5, 4, 4, "#c9284e"); tri([[0.5, 5], [14.5, 5], [7.5, 13.5]], "#c9284e"); oval(4.5, 4.2, 3.2, 3.2, "#ff5a8a"); oval(10.5, 4.2, 3.2, 3.2, "#ff5a8a"); tri([[1.5, 5], [13.5, 5], [7.5, 12]], "#ff5a8a"); r(3, 2, 2, 2, "#ffd6e6"); }),
    feather: pix(8, 13, ({ oval, line }) => { oval(4, 5, 3.2, 5, "#f4eefc"); oval(3.4, 4.4, 1.8, 3.4, "#ffffff"); line(4, 2, 4, 12, 1, "#b7b1c9"); }),
    plucked: pix(8, 13, ({ oval, line }) => { oval(4, 5, 3.2, 5, "#4a3a72"); line(4, 2, 4, 12, 1, "#5a4a86"); }),
    bird: [0, 1].map((n) => pix(16, 10, ({ r, tri, oval }) => { oval(8, 6, 4, 2.4, "#ffffff"); if (n) tri([[5, 6], [11, 6], [8, 0]], "#e6def8"); else tri([[5, 6], [11, 6], [8, 10]], "#e6def8"); r(12, 5, 2, 1, "#ffb62e"); r(10, 5, 1, 1, INK); })),
  };

  // Penny (black and tan, big ears, white chest, pink collar, red heart tag), leaping, facing right
  const PENNY = ["stretch", "tuck"].map((pose) => pix(46, 32, ({ r, oval, line, tri }) => {
    const B = "#2f2838", H = "#4a4158", T = "#d8b088", L = "#f0dcc0", W2 = "#fff8ee";
    const leg = (x0, y0, x1, y1) => { line(x0, y0, x1, y1, 3, B); const mx = (x0 + x1) / 2, my = (y0 + y1) / 2; line(mx, my, x1, y1, 3, T); r(Math.round(x1) - 1, Math.round(y1) - 1, 3, 2, L); };
    // Tail up, back legs, body
    line(9, 15, 3, 7, 3, B); r(2, 6, 2, 2, B);
    if (pose === "stretch") { leg(12, 19, 3, 23); leg(15, 19, 6, 25); } else { leg(12, 19, 14, 27); leg(16, 20, 18, 28); }
    oval(20, 16, 12, 6.4, B); oval(17, 12.4, 7, 1.6, H); oval(28, 19, 4.4, 4.4, W2);
    if (pose === "stretch") { leg(29, 19, 40, 22); leg(27, 20, 37, 25); } else { leg(28, 20, 31, 27); leg(25, 21, 27, 28); }
    // Big ears flying back, head, tan cheeks and muzzle
    tri([[30, 6], [21, 1], [27, 10]], B); tri([[29, 6], [23, 3], [27, 9]], "#e8a9a4");
    tri([[34, 5], [33, 0], [38, 4]], B);
    oval(35, 10, 6.6, 6, B); oval(39.4, 12.4, 4.2, 3, L); oval(33, 13, 2.4, 2, T); r(33, 6, 2, 1, T); r(37, 6, 2, 1, T);
    r(43, 11, 2, 2, "#120e18"); r(36, 8, 2, 3, "#120e18"); r(36, 8, 1, 1, "#ffffff"); r(40, 14, 3, 1, "#120e18");
    // Pink collar and red heart tag
    r(29, 12, 3, 6, "#ff8cc6"); oval(31, 19.4, 1.5, 1.6, "#e8352e");
  }));

  /* ---------- Floating daisies: their two leaves flap like little wings ---------- */
  const DAISY = [["#ffffff", "#d8d0ec"], ["#ffc4e4", "#ff8cc6"], ["#e6d6ff", "#b89ae6"]].map(([pet, edge]) => [0, 1].map((f) => pix(24, 24, ({ r, oval, line, tri }) => {
    // Stem and leaves (up, then down)
    line(12, 11, 12, 23, 1, "#3f9a4a");
    [-1, 1].forEach((d) => {
      const tip = f ? [12 + d * 9, 20] : [12 + d * 9, 11];
      tri([[12, 16], [12 + d * 3, f ? 15 : 18], tip], "#3f9a4a");
      tri([[12 + d, 16], [12 + d * 3, f ? 16 : 17], [tip[0] - d, tip[1] + (f ? -1 : 1)]], "#7fd36a");
    });
    // Petals all the way around, a sunny middle with a little face
    for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 + 0.3; line(12, 9, 12 + Math.cos(a) * 7, 9 + Math.sin(a) * 6.4, 3, edge); }
    for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 + 0.3; line(12, 9, 12 + Math.cos(a) * 6, 9 + Math.sin(a) * 5.4, 2, pet); }
    oval(12, 9, 3.4, 3.2, "#f0a020"); oval(12, 8.6, 3, 2.8, "#ffd23f");
    r(10, 8, 1, 2, INK); r(14, 8, 1, 2, INK); r(9, 10, 1, 1, "#ff8c6a"); r(15, 10, 1, 1, "#ff8c6a"); r(12, 11, 1, 1, "#c0582a");
  })));
  // Snow as a shadow (title and cut scenes): fluffy body, pompom crest, open beak, a big fluffy wing and chicken legs.
  // Drawn once per pose, 160 x 160 with her feet at (80, 140)
  const HERO = {};
  ["rear", "run0", "run1"].forEach((pose) => {
    const c = document.createElement("canvas");
    c.width = c.height = 160 * K;
    const g = c.getContext("2d");
    g.scale(K, K); g.translate(80, 140);
    g.fillStyle = g.strokeStyle = "#1e0b45"; g.lineCap = g.lineJoin = "round";
    const O = (x, y, rx, ry, a) => { g.beginPath(); g.ellipse(x, y, rx, ry, a || 0, 0, Math.PI * 2); g.fill(); };
    const P = (pts) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); };
    const L = (pts, w) => { g.lineWidth = w; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); };
    const leg = (pts, a) => { L(pts, 4.5); const [x, y] = pts[pts.length - 1]; [-0.65, 0, 0.65].forEach((d) => L([[x, y], [x + Math.cos(a + d) * 7, y + Math.sin(a + d) * 7]], 2.2)); O(pts[1][0], pts[1][1], 4, 3); };
    if (pose === "rear") { leg([[-4, -24], [-6, -11], [-4, -2]], 0.1); leg([[10, -26], [22, -24], [27, -15]], 0.7); }
    else if (pose === "run0") { leg([[-6, -24], [-14, -11], [-22, -5]], 2.7); leg([[8, -24], [16, -12], [14, -1]], 0); }
    else { leg([[-4, -24], [-2, -11], [-6, -1]], 0); leg([[8, -24], [21, -17], [28, -9]], 0.5); }
    // Fluffy tail, then the round puffy body with fluff all along its edge
    O(-36, -58, 13, 11, -0.6); O(-44, -70, 10, 9, -0.6); O(-49, -81, 7, 6); O(-52, -90, 4, 4);
    O(-4, -42, 34, 24);
    for (let i = 0; i <= 16; i++) { const a = Math.PI * (0.05 + i / 16 * 1.9); O(-4 + Math.cos(a) * 33, -42 + Math.sin(a) * 23, i % 2 ? 6 : 7.5, i % 2 ? 6 : 7.5); }
    // Puffed-up chest and neck, head, and her big pompom crest
    O(18, -58, 17, 21, 0.3); O(28, -84, 13, 12);
    [[16, -96, 9], [26, -103, 11], [37, -98, 8], [12, -88, 7], [33, -108, 6], [20, -109, 6]].forEach(([x, y, r]) => O(x, y, r, r));
    // Beak (open and calling on the title)
    if (pose === "rear") { P([[38, -91], [53, -87], [39, -84]]); P([[38, -81], [49, -78], [38, -77]]); } else P([[38, -89], [52, -84], [38, -80]]);
    // A big fluffy wing, raised high or swept back: a soft core with round puffs all along its edge
    const puffs = (pts, r0, r1) => pts.forEach(([x, y], i) => { const r = r0 + (r1 - r0) * (i / (pts.length - 1)); O(x, y, r, r); });
    if (pose === "run0") {
      P([[8, -58], [-20, -66], [-50, -62], [-50, -48], [-20, -38]]);
      puffs([[0, -62], [-10, -66], [-20, -67], [-30, -66], [-40, -64], [-50, -60], [-56, -53], [-52, -45], [-42, -42], [-30, -40]], 7, 5);
    } else {
      // One big puffy wing raised up and back: a soft rounded shape with fluff all around its edge (no separate tips)
      const cx = -18, cy = -88, rx = 13, ry = 27, tilt = -0.42;
      g.beginPath(); g.ellipse(cx, cy, rx, ry, tilt, 0, Math.PI * 2); g.fill();
      O(-6, -62, 10, 9);
      for (let i = 0; i < 18; i++) {
        const a = (i / 18) * Math.PI * 2, ex = Math.cos(a) * rx, ey = Math.sin(a) * ry;
        const x = cx + ex * Math.cos(tilt) - ey * Math.sin(tilt), y = cy + ex * Math.sin(tilt) + ey * Math.cos(tilt);
        if (y < -66) O(x, y, i % 2 ? 4 : 5, i % 2 ? 4 : 5);
      }
    }
    HERO[pose] = c;
  });
  function heroSnow(pose, x, y, size, ang, glow) {
    ctx.save();
    ctx.translate(x, y);
    if (ang) ctx.rotate(ang);
    ctx.shadowColor = "#ffc8f6"; ctx.shadowBlur = glow;
    ctx.drawImage(HERO[pose], -80 * size, -140 * size, 160 * size, 160 * size);
    ctx.restore();
  }
  // The dreamy sky behind the title, cut scenes and score screens: painted once
  const HZ = 146;   // the horizon
  function paintDream(P) {
    const c = document.createElement("canvas");
    c.width = W; c.height = H;
    const g = c.getContext("2d");
    const sky = g.createLinearGradient(0, 0, 0, HZ);
    P.sky.forEach((col, i) => sky.addColorStop([0, 0.45, 0.8, 1][i], col));
    g.fillStyle = sky; g.fillRect(0, 0, W, HZ);
    const floor = g.createLinearGradient(0, HZ, 0, H);
    P.floor.forEach((col, i) => floor.addColorStop([0, 0.08, 0.5, 1][i], col));
    g.fillStyle = floor; g.fillRect(0, HZ, W, H - HZ);
    // Soft beams of light across the sky, and a faint rainbow in the corner
    g.globalAlpha = P.beams; g.fillStyle = "#ffffff";
    [[-40, 30], [60, 22], [150, 34]].forEach(([x, w]) => { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + w, 0); g.lineTo(x + w + 190, HZ); g.lineTo(x + 190, HZ); g.fill(); });
    g.globalAlpha = P.bow;
    ["#ff5a8a", "#ffa24a", "#ffe27c", "#7fe08a", "#6fd0ff", "#9f7ae6"].forEach((col, i) => { g.fillStyle = col; g.beginPath(); g.moveTo(200 + i * 9, 0); g.lineTo(209 + i * 9, 0); g.lineTo(329 + i * 9, 70); g.lineTo(320 + i * 9, 70); g.fill(); });
    g.globalAlpha = 1;
    let seed = 11; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 90; i++) { g.fillStyle = i % 5 ? P.star : "#ffffff"; g.globalAlpha = 0.4 + rnd() * 0.6; g.fillRect(Math.floor(rnd() * W), Math.floor(rnd() * (HZ - 10)), 1, 1); }
    g.globalAlpha = 1;
    g.fillStyle = "#ffe6fa"; g.fillRect(0, HZ - 1, W, 2);
    return c;
  }
  const PASTEL = paintDream({ sky: ["#9a90e0", "#b8a8f0", "#e8c0f4", "#fff0fa"], floor: ["#fff4fc", "#f4c8ee", "#d4b8f4", "#b8a8ec"], beams: 0.18, bow: 0.4, star: "#ffffff" });
  const TWINKLES = [[22, 18, 0], [66, 40, 1], [104, 12, 2], [248, 24, 3], [300, 52, 4], [278, 96, 5], [36, 96, 6], [190, 30, 7], [140, 52, 8], [10, 60, 9], [226, 70, 10], [300, 130, 11]];
  function twinkles(now) {
    TWINKLES.forEach(([x, y, n]) => {
      const p = reduceMotion ? 0.6 : (Math.sin(now / 320 + n * 1.7) + 1) / 2, s = Math.round(1 + p * 4);
      ctx.globalAlpha = 0.35 + p * 0.65;
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(x - s, y, s * 2 + 1, 1); ctx.fillRect(x, y - s, 1, s * 2 + 1);
      if (s > 2) { ctx.fillStyle = "#fff6ff"; ctx.fillRect(x - 1, y - 1, 3, 3); }
    });
    ctx.globalAlpha = 1;
  }
  // The glowing grid floor, drifting toward you
  function grid(drift, alpha, color) {
    ctx.save();
    ctx.globalAlpha = alpha || 0.75;
    ctx.strokeStyle = color || "#ff7ae0";
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    for (let i = -14; i <= 14; i++) { ctx.moveTo(160 + i * 7, HZ + 1); ctx.lineTo(160 + i * 64, H); }
    for (let j = 0; j < 8; j++) { const t = ((j + (drift % 1)) / 8), y = HZ + 1 + (H - HZ) * t * t; ctx.moveTo(0, y); ctx.lineTo(W, y); }
    ctx.stroke();
    ctx.restore();
  }
  // A wavy rainbow ribbon from x0 to x1 (it fades out toward x0)
  const RB6 = ["#ff8cc6", "#ffb27c", "#ffe27c", "#a8e384", "#9fd8f2", "#c9b8f2"];
  function ribbon(x0, x1, yAt, band, fade) {
    for (let x = Math.floor(x0); x < x1; x += 2) {
      ctx.globalAlpha = clamp((x - x0) / (fade || 60), 0, 1);
      const y = Math.round(yAt(x));
      RB6.forEach((c, i) => { ctx.fillStyle = c; ctx.fillRect(x, y + i * band, 2, band); });
    }
    ctx.globalAlpha = 1;
  }
  // Big glossy rainbow letters, one color each
  const RAINBOW = [["#ff6a86", "#c0123e"], ["#ffa84a", "#c8500a"], ["#ffe14a", "#d08400"], ["#78e07e", "#1f8a3a"], ["#52dcd2", "#0f7f8a"], ["#62aaff", "#1a4fc0"], ["#b084ff", "#5a2aa8"], ["#ff6ad8", "#b01a8a"]];
  const PASTELS = [["#ffc4d4", "#ff7c9e"], ["#ffdcb4", "#ffa060"], ["#fff2b0", "#f2c440"], ["#c8f4c4", "#6cc878"], ["#c0f2ee", "#52c4c0"], ["#c8e0ff", "#74a4f0"], ["#e0d0ff", "#a482ea"], ["#ffd0f0", "#f070cc"]];
  function rainbowWord(str, cx, y, size, start, soft) {
    ctx.font = `${size}px "Chewy", "Comic Sans MS", cursive`;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    const chars = [...str], gap = size * 0.03, widths = chars.map((ch) => ctx.measureText(ch).width);
    let x = cx - widths.reduce((a, b) => a + b + gap, -gap) / 2, n = start || 0;
    chars.forEach((ch, i) => {
      if (ch !== " ") {
        const [lite, dark] = (soft ? PASTELS : RAINBOW)[n++ % RAINBOW.length];
        const g = ctx.createLinearGradient(0, y - size * 0.42, 0, y + size * 0.38);
        g.addColorStop(0, "#ffffff"); g.addColorStop(0.32, lite); g.addColorStop(1, dark);
        ctx.shadowColor = soft ? "#ffffff" : "#ff6ad8"; ctx.shadowBlur = 12;
        ctx.lineWidth = size * 0.17; ctx.strokeStyle = soft ? "#6a4cb0" : "#2a0a5c"; ctx.strokeText(ch, x, y);
        ctx.shadowBlur = 0;
        ctx.fillStyle = g; ctx.fillText(ch, x, y);
      }
      x += widths[i] + gap;
    });
  }
  // Swirly glowing words (labels and quotes)
  function fancy(str, x, y, size, color, align, glow) {
    ctx.font = `${size}px "Princess Sofia", "Chewy", cursive`;
    ctx.textAlign = align || "center";
    ctx.textBaseline = "middle";
    ctx.shadowColor = glow || "#a46ee8"; ctx.shadowBlur = 9;
    ctx.fillStyle = color || "#ffffff";
    ctx.fillText(str, x, y);
    ctx.shadowBlur = 0;
  }
  function wrapFancy(str, maxW, size) {
    ctx.font = `${size}px "Princess Sofia", "Chewy", cursive`;
    const lines = [""];
    str.split(" ").forEach((w) => { const t = lines[lines.length - 1] ? lines[lines.length - 1] + " " + w : w; if (ctx.measureText(t).width > maxW && lines[lines.length - 1]) lines.push(w); else lines[lines.length - 1] = t; });
    return lines;
  }
  function pill(x, y, w, h, fill, edge) {
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(x, y, w, h, h / 2) : ctx.rect(x, y, w, h);
    ctx.fillStyle = fill; ctx.fill();
    if (edge) { ctx.strokeStyle = edge; ctx.lineWidth = 1; ctx.stroke(); }
  }
  const QUOTES = [
    "Every dandelion puff is a tiny wish. Catch them all!",
    "Fluffy on the outside. Unstoppable on the inside.",
    "A Silkie never gives up. She just fluffs up.",
    "Follow the rainbow. It knows the way.",
    "Somewhere past the clouds, a nap is waiting.",
    "Be brave, little cloud. The marshmallows fear you.",
    "Dream big. Flap bigger.",
    "Run until the stars come out.",
    "The sky is soft. Run like you mean it.",
    "Every cloud has a fluffy lining.",
  ];
  const ORD = ["1st", "2nd", "3rd"];

  /* ---------- The run ---------- */
  const SNOW_X = 76;                 // where Snow sits on the screen
  const GRAV = 1250, JUMP = 395, FLAP = 360, HOLD_G = 0.7, HOLD_MS = 160;
  const DASH_MS = 330, DASH_COOL = 330;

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
  // Snow's voice: a buzzy note through a beak-shaped filter, with a quick pitch bend
  function cry(f1, f2, dur, delay, vol) {
    if (muted) return;
    const a = audio();
    if (!a) return;
    const t = a.currentTime + (delay || 0), o = a.createOscillator(), bp = a.createBiquadFilter(), g = a.createGain();
    o.type = "sawtooth";
    o.frequency.setValueAtTime(f1, t);
    o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    bp.type = "bandpass"; bp.frequency.value = 1500; bp.Q.value = 1.5;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol || 0.25, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(bp).connect(g).connect(a.destination);
    o.start(t);
    o.stop(t + dur + 0.02);
  }
  // Filtered noise with a start delay: wing flutters, glass, thumps
  function hiss(dur, vol, freq, type, delay) {
    if (muted) return;
    const a = audio();
    if (!a) return;
    noise(0.001, 0.0001, 100); // makes sure the noise buffer exists
    const t = a.currentTime + (delay || 0), src = a.createBufferSource(), fl = a.createBiquadFilter(), g = a.createGain();
    src.buffer = noiseBuf;
    fl.type = type || "lowpass"; fl.frequency.value = freq;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(fl).connect(g).connect(a.destination);
    src.start(t, Math.random() * 0.5, dur + 0.05);
  }
  const squawk = (d) => { cry(720, 1050, 0.08, d, 0.3); cry(1000, 520, 0.24, d + 0.08, 0.3); }; // BAWK!
  const SFX = {
    jump: () => { const p = rand(0.92, 1.1); cry(560 * p, 780 * p, 0.06, 0, 0.24); cry(740 * p, 540 * p, 0.09, 0.06, 0.24); }, // bok!
    flap: () => { const p = rand(0.95, 1.08); cry(680 * p, 950 * p, 0.05, 0, 0.22); cry(900 * p, 620 * p, 0.1, 0.05, 0.22); [0, 0.05, 0.1].forEach((d) => hiss(0.05, 0.12, 2400, "bandpass", d)); }, // bu-gawk, flap flap
    land: () => noise(0.06, 0.05, 900),
    dash: () => { tone(300, 1200, 0.18, "sawtooth", 0.035); noise(0.16, 0.05, 3000); },
    smash: (n) => { noise(0.18, 0.14, 4000); hiss(0.22, 0.14, 700, "lowpass", 0.03); /* crunch, then a soft poof */ [784, 988, 1175].forEach((f, i) => tone(f * (1 + Math.min(8, n) * 0.06), 0, 0.08, "square", 0.04, i * 0.04)); },
    puff: (n) => tone(880 + (n % 10) * 50, 0, 0.05, "triangle", 0.04),
    heart: () => [660, 880, 1175].forEach((f, i) => tone(f, 0, 0.1, "triangle", 0.06, i * 0.07)),
    // Crashing into a crystal marshmallow's candy crust: a crack, a thump, and one very offended hen
    crystalCrash: () => {
      hiss(0.4, 0.3, 3200, "highpass");
      for (let i = 0; i < 12; i++) tone(rand(2400, 6200), 0, rand(0.04, 0.1), "triangle", 0.045, rand(0, 0.3));
      tone(170, 45, 0.22, "sine", 0.35);
      squawk(0.16);
    },
    cloudBonk: () => { tone(200, 60, 0.2, "sine", 0.35); hiss(0.18, 0.2, 500); tone(300, 600, 0.14, "triangle", 0.05, 0.05); squawk(0.14); },
    fall: () => { tone(1100, 180, 0.7, "triangle", 0.07); cry(900, 600, 0.18, 0.05, 0.22); },
    poof: () => [523, 392, 330, 262].forEach((f, i) => tone(f, 0, 0.12, "triangle", 0.05, 0.5 + i * 0.08)),
    arf: (n) => [0, 0.15].slice(0, n).forEach((d, i) => { const p = rand(0.95, 1.06); cry(1280 * p - i * 70, 760 * p, 0.12, d, 0.34); hiss(0.08, 0.14, 1500, "lowpass", d); }), // Penny: arf! (or arf arf!)
    go: () => [523, 659, 784].forEach((f, i) => tone(f, 0, 0.1, "square", 0.045, i * 0.08)),
    sky: () => [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0, 0.16, "triangle", 0.04, i * 0.1)),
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
  /* ---------- Music: Yvy's title tune and running theme (they load on the first tap or key press) ---------- */
  const MUSIC = { title: "music/title.mp3", run: "music/theme.mp3" };
  const tracks = {};
  let song = "title", heard = false;   // browsers only allow music after the first tap or key
  const LEVEL = { title: 2.4, run: 0.5 };   // the title tune is recorded much quieter than the theme
  function track(name) {
    if (!tracks[name]) {
      const el = new Audio(MUSIC[name]), a = audio();
      el.loop = true; el.preload = "auto";
      try {
        const g = a.createGain();
        g.gain.value = LEVEL[name];
        a.createMediaElementSource(el).connect(g).connect(a.destination);
      } catch (e) { el.volume = Math.min(1, LEVEL[name]); }
      tracks[name] = el;
    }
    return tracks[name];
  }
  function music(name, restart) {
    song = name;
    Object.keys(tracks).forEach((k) => { if (k !== name) tracks[k].pause(); });
    if (!name || muted || !heard || document.hidden) return;
    const el = track(name);
    if (restart) el.currentTime = 0;
    const p = el.play();
    if (p && p.catch) p.catch(() => { heard = false; /* blocked: try again on the next tap or key */ });
  }
  function hush() { Object.keys(tracks).forEach((k) => tracks[k].pause()); }
  const muteOnly = setMuted;
  setMuted = (on) => { muteOnly(on); if (on) hush(); else { heard = true; audio(); if (state !== "paused") music(song); } };
  const firstTouch = () => {
    if (heard) return;
    if (muted) return;
    heard = true;
    audio();
    track("run"); // start loading the theme now so it's ready for the run
    if (state === "title" || state === "over") music(song);
  };
  window.addEventListener("pointerdown", firstTouch, true);
  window.addEventListener("keydown", firstTouch, true);
  document.addEventListener("visibilitychange", () => { if (document.hidden) hush(); else if (state !== "paused") music(song); });
  /* ---------- Game state ---------- */
  const RANKS = [
    [0, "Little Puff"], [1000, "Cloud Hopper"], [2500, "Rainbow Runner"], [5000, "Star Smasher"],
    [9000, "Sky Sprinter"], [15000, "Marshmallow Meteor"], [25000, "Queen of the Clouds"],
  ];
  let state = "title";          // title, cut, ready, play, poof, paused, out (continue?), final
  let pausedFrom = "play", pausedT = 0, stateT = 0;
  let score = 0, dist = 0, tries = TRIES, speed = 170, worldX = 0, chain = 0, chainT = 0, puffs = 0, puffT = 0, nextSky = 1000;
  let best = parseInt(store.get(BEST_KEY), 10) || 0, newBest = false;
  let stats = { smashed: 0, puffs: 0, best: 0, hearts: 0 };
  let shakeT = 0, flashT = 0, heartT = 0, genX = 0, lastY = 170;
  let penny = null;   // Penny comes to cheer at every 1,000 m
  // Three tries, each its own run; their scores add up
  const TOP_KEY = "yvy-clouddash-top";
  const CUT_MS = 4200, OUT_SECS = 10;
  let offlineT = 0, titleStep = 0, runs = [], total = 0, quote = "", outT = 0, hug = false, submitted = false, mine = -1;
  let top = (() => { try { const t = JSON.parse(store.get(TOP_KEY) || "[]"); return Array.isArray(t) ? t.filter((n) => typeof n === "number").slice(0, 5) : []; } catch (e) { return []; } })();
  if (!top.length && best > 0) top = [best];
  const snow = { y: 170, vy: 0, on: true, flaps: 1, dash: 0, cool: 0, hold: 0, run: 0, safe: 0 };
  const plats = [], things = [], trail = [], bits = [], popups = [];
  const keys = { jump: 0, dash: 0 };
  let jumpWas = 0, dashWas = 0;

  const playing = () => state === "play" || state === "ready" || state === "poof";
  function setState(s) {
    state = s;
    stateT = 0;
    const on = playing();
    pad.hidden = !(on && touch);
    pauseBtn.hidden = !on;
    if (!on) releaseAll();
    syncMenus();
  }
  // The buttons over the canvas for each screen (they show once the screen has settled)
  function syncMenus() {
    const show = (el, on, first) => { if (el.hidden === on) { el.hidden = !on; if (on && first && !first.hidden) first.focus({ preventScroll: true }); } };
    show(menu, state === "title");
    if (state !== "final") offlineT = 0;
    show(outMenu, state === "out" && stateT > 700, document.getElementById("nextTry"));
    document.getElementById("submit").hidden = submitted || !window.YvyScores || total <= 0;
    show(submitMenu, state === "final" && stateT > 700 && !document.getElementById("submit").hidden);
    show(overMenu, state === "final" && stateT > 700, submitted || total <= 0 || !window.YvyScores ? document.getElementById("again") : document.getElementById("submit"));
  }
  const rankFor = (s) => RANKS.filter((r) => s >= r[0]).pop()[1];
  const hard = () => clamp(dist / 3000, 0, 1);

  /* ---------- Building the sky ahead ---------- */
  // After bursting one, the dash keeps going ~0.33s and comes back ~0.12s later; this leaves
  // about a third of a second more to press it again, at any speed
  const mallowGap = () => Math.max(230, speed * 1.05 + 40);
  function addMallow(x, y) {
    const gap = mallowGap();
    if (things.some((q) => q.kind === "mallow" && Math.abs(q.x - x) < gap)) return false;
    things.push({ kind: "mallow", x, y, t: rand(0, 1000), v: Math.random() < 0.5 ? 1 : 0 });
    return true;
  }
  function addPlatform(x, y, w) {
    const kind = Math.random() < 0.25 + hard() * 0.25 ? "rainbow" : "cloud";
    plats.push({ x, y, w, kind, h: kind === "rainbow" ? 20 : 26 });
    // Things on (and above) it
    // Marshmallows stay clear of where Snow lands, and far enough apart for the dash to come back
    if (w > 150 && Math.random() < 0.35 + hard() * 0.45) {
      const c1 = x + rand(100, Math.min(w - 40, 170));
      addMallow(c1, y - 13);
      const gap = mallowGap();
      if (c1 + gap < x + w - 40 && hard() > 0.25 && Math.random() < 0.6) addMallow(c1 + rand(gap, x + w - 40 - c1), y - 13 - (Math.random() < 0.5 ? 0 : 34));
    }
    if (Math.random() < 0.55) {
      const n = 7, T = (2 * JUMP) / GRAV;
      if (Math.random() < 0.5 && w > speed * T + 40) {
        // A curve shaped like Snow's own hop: jump where it starts and she gets them all
        const x0 = x + rand(20, w - speed * T - 10);
        for (let i = 0; i < n; i++) { const tt = (i / (n - 1)) * T; things.push({ kind: "puff", x: x0 + speed * tt, y: y - 16 - (JUMP * tt - (GRAV * tt * tt) / 2) * 1.1, t: i * 90 }); }
      } else {
        const m = 5 + Math.floor(rand(0, 4)), x0 = x + rand(10, Math.max(12, w - m * 16));
        for (let i = 0; i < m; i++) things.push({ kind: "puff", x: x0 + i * 16, y: y - 18, t: i * 90 });
      }
    }
    if (Math.random() < 0.06) things.push({ kind: "heart", x: x + w + 8, y: y - 60, t: 0 });
    addFeature(x, y, w);
  }
  // Double clouds (an island above, to run under or hop onto) and low hanging cliffs (hanging from the sky)
  function clearThings(x0, x1, y0, y1) {
    for (let i = things.length - 1; i >= 0; i--) { const q = things[i]; if (q.x > x0 - 16 && q.x < x1 + 16 && q.y > y0 - 16 && q.y < y1 + 16) things.splice(i, 1); }
  }
  function addFeature(x, y, w) {
    // Far enough in that Snow has landed from the jump before
    const start = x + speed * 0.8 + 40, room = x + w - 30 - start;
    if (dist < 100 || room < 90) return;
    const r = Math.random();
    if (r < 0.32 + hard() * 0.18) {
      const uw = rand(90, Math.min(300, room)), ux = start + rand(0, room - uw), uy = y - rand(36, 46) - 18;
      if (uy < 50) return;
      clearThings(ux, ux + uw, uy, uy + 18);
      plats.push({ x: ux, y: uy, w: uw, kind: "high", h: 18 });
      if (Math.random() < 0.6) { const n = Math.floor(uw / 24); for (let i = 0; i < n; i++) things.push({ kind: "puff", x: ux + 12 + i * 22, y: uy - 18, t: i * 90 }); }
      if (uw > 200 && Math.random() < 0.4 + hard() * 0.3) { clearThings(ux + uw * 0.6 - 30, ux + uw * 0.6 + 30, uy - 40, uy); addMallow(ux + uw * 0.6, uy - 13); }
    } else if (dist > 250 && r < 0.55 + hard() * 0.25) {
      const hw = rand(60, Math.min(160, room)), hx = start + rand(0, room - hw), bottom = y - rand(34, 42);
      clearThings(hx, hx + hw, 0, bottom);
      plats.push({ x: hx, y: 0, w: hw, kind: "hang", h: bottom });
    }
  }
  function grow() {
    while (genX < worldX + W + 160) {
      const v = speed;
      // The gap a jump (plus a flap) can clear at this speed, with room to spare
      const air = (2 * JUMP) / GRAV * 1.05, reach = v * air;
      const gap = dist < 30 ? 0 : clamp(rand(0.28, lerp(0.72, 1.05, hard())) * reach, 24, reach * 1.1);
      const dy = clamp(rand(-46, 46) * lerp(0.6, 1, hard()), -54, 48);
      const y = clamp(lastY + (gap > reach * 0.85 ? Math.max(0, dy) : dy), 112, 206);
      let w = rand(lerp(240, 140, hard()), lerp(520, 420, hard()));
      if (dist > 100 && Math.random() < 0.4) w = Math.max(w, speed * 0.8 + 70 + rand(120, 260)); // room for a double cloud or a hanging cliff
      addPlatform(genX + gap, y, w);
      genX += gap + w;
      lastY = y;
    }
    for (let i = plats.length - 1; i >= 0; i--) if (plats[i].x + plats[i].w < worldX - 60) plats.splice(i, 1);
    for (let i = things.length - 1; i >= 0; i--) if (things[i].x < worldX - 60) things.splice(i, 1);
  }
  function startGame() {
    audio();
    runs = []; total = 0; tries = TRIES; hug = false; newBest = false; submitted = false; mine = -1;
    stats = { smashed: 0, puffs: 0, best: 0, hearts: 0 };
    beginTry();
  }
  // Each try starts fresh from the beginning, after a little cut scene
  function beginTry() {
    penny = null;
    score = 0; dist = 0; speed = 170; worldX = 0; chain = 0; chainT = 0; puffs = 0; puffT = 0; nextSky = 1000;
    plats.length = things.length = trail.length = bits.length = popups.length = 0;
    plats.push({ x: -40, y: 170, w: 520, kind: "cloud", h: 26 });
    genX = 480; lastY = 170;
    Object.assign(snow, { y: 170, vy: 0, on: true, flaps: 1, dash: 0, cool: 0, hold: 0, run: 0, safe: 0, saved: false });
    grow();
    quote = pick(QUOTES.filter((q) => q !== quote));
    canvas.focus({ preventScroll: true });
    setState("cut");
    heard = true;
    music("run", song !== "run");
  }
  function endCut() { if (state === "cut") setState("ready"); }
  // A try is over: show the scores so far and ask to continue (or the total after the last one)
  function finishTry() {
    runs.push(Math.floor(score));
    tries--;
    if (tries <= 0) { endGame(); return; }
    outT = 0;
    SFX.end();
    setState("out");
  }
  function nextTry() { if (state === "out") { SFX.go(); beginTry(); } }

  /* ---------- Moves ---------- */
  function jump() {
    if (state !== "play") return;
    if (snow.on) { snow.vy = -JUMP; snow.on = false; snow.hold = HOLD_MS; SFX.jump(); }
    else if (snow.flaps > 0) { snow.flaps--; snow.vy = -FLAP; snow.hold = HOLD_MS * 0.6; snow.dash = 0; SFX.flap(); burst(SNOW_X, snow.y - 14, 8, ["#ffffff", "#e6def8"], 0.08); }
  }
  function dash() {
    if (state !== "play" || snow.dash > 0 || snow.cool > 0) return;
    snow.dash = DASH_MS; snow.cool = DASH_MS + DASH_COOL; snow.vy = Math.min(snow.vy, 0) * 0.2;
    SFX.dash();
    flashT = 90;
  }
  function crash(why) {
    if (state !== "play") return;
    chain = 0;
    // A hug from a heart saves her once: she pops back up and keeps going
    snow.saved = hug;
    if (hug) { hug = false; why = "A HUG SAVED YOU!"; }
    (why === "OUCH!" ? SFX.crystalCrash : why === "BONK!" ? SFX.cloudBonk : SFX.fall)();
    SFX.poof();
    if (!reduceMotion) shakeT = 260;
    burst(SNOW_X, snow.y - 16, 26, ["#ffffff", "#e6def8", "#d3c9e6", "#ffd6ec"], 0.18);
    popup(why, SNOW_X + 30, snow.y - 46, "#ffd6ec");
    snow.vy = -260; snow.on = false;
    setState("poof");
  }
  function respawn() {
    // A fresh cloud right under her, and nothing pointy nearby
    const x = worldX + SNOW_X - 60;
    for (let i = plats.length - 1; i >= 0; i--) if (plats[i].x + plats[i].w > x - 20) plats.splice(i, 1);
    for (let i = things.length - 1; i >= 0; i--) if (things[i].x > x - 20) things.splice(i, 1);
    plats.push({ x, y: 170, w: 340, kind: "cloud", h: 26 });
    genX = x + 340; lastY = 170;
    grow();
    Object.assign(snow, { y: 170, vy: 0, on: true, flaps: 1, dash: 0, cool: 0, hold: 0, safe: 1400, saved: false });
    trail.length = 0;
    setState("play");
  }

  function updatePlay(dt) {
    const s = dt / 1000;
    speed = Math.min(430, 170 + dist * 0.07);
    const v = speed * (snow.dash > 0 ? 1.75 : 1);
    worldX += v * s;
    dist += (v * s) / 10;
    score += (v * s) / 10;
    if (dist > nextSky) {
      nextSky += 1000;
      SFX.sky();
      penny = { t: 0 };
      SFX.arf(1);
      popup(`${Math.round(nextSky - 1000)}m! PENNY SAYS HI!`, W / 2, 66, "#ffd6ec");
    }
    ["dash", "cool", "safe", "hold", "chainT", "puffT"].forEach((k) => { if (k === "chainT" || k === "puffT") { if ((k === "chainT" ? chainT : puffT) > 0) { if (k === "chainT") chainT -= dt; else puffT -= dt; } } else if (snow[k] > 0) snow[k] -= dt; });
    if (chainT <= 0) chain = 0;
    if (puffT <= 0) puffs = 0;
    // Hold to jump higher
    if (!snow.on) {
      if (snow.dash > 0) snow.vy = Math.min(snow.vy, 40);
      else snow.vy += GRAV * (keys.jump && snow.hold > 0 && snow.vy < 0 ? HOLD_G : 1) * s;
    }
    const prevFeet = snow.y, wx = worldX + SNOW_X;
    snow.y += snow.vy * s;
    // Land on clouds, bonk into their fronts, bump her head on their undersides
    let ground = null, bonk = false;
    const pwx = wx - v * s, HEAD = 22;
    plats.forEach((p) => {
      const top = p.y, bot = p.y + p.h, solid = p.kind !== "hang";
      if (pwx + 6 < p.x && wx + 6 >= p.x && snow.y - 2 > top + 6 && snow.y - HEAD < bot) { bonk = true; return; }
      if (wx + 6 < p.x || wx - 8 > p.x + p.w) return;
      if (solid && snow.vy >= 0 && ((prevFeet <= top + 2 && snow.y >= top) || (snow.y >= top && snow.y <= top + 8))) { if (!ground || top < ground.y) ground = p; }
      else if (snow.vy < 0 && prevFeet - HEAD >= bot - 1 && snow.y - HEAD < bot) { snow.y = bot + HEAD; snow.vy = 0; snow.hold = 0; noise(0.05, 0.05, 600); }
    });
    if (bonk) { crash("BONK!"); return; }
    if (ground) { if (!snow.on) { SFX.land(); burst(SNOW_X, ground.y, 4, ["#ffffff"], 0.05); } snow.y = ground.y; snow.vy = 0; snow.on = true; snow.flaps = 1; }
    else if (snow.on) {
      // Walked off the end
      const under = plats.some((p) => p.kind !== "hang" && wx + 6 >= p.x && wx - 8 <= p.x + p.w && Math.abs(snow.y - p.y) < 2);
      if (!under) { snow.on = false; snow.hold = 0; }
    }
    snow.run += dt * (speed / 200);
    if (snow.y > H + 40) { crash("WHOOPS!"); return; }
    // Trail
    trail.unshift({ wx, y: snow.y - 18, t: 0 });
    if (trail.length > 70) trail.pop();
    // Things
    for (let i = things.length - 1; i >= 0; i--) {
      const q = things[i], dx = q.x - wx, dy = q.y - (snow.y - 16);
      if (q.kind === "mallow") {
        if (Math.abs(dx) < 13 && Math.abs(dy) < 17) {
          if (snow.dash > 0 || snow.safe > 0) {
            things.splice(i, 1);
            if (snow.safe > 0 && snow.dash <= 0) continue;
            chain++; chainT = 1600; stats.smashed++; stats.best = Math.max(stats.best, chain);
            const pts = 100 * chain;
            score += pts;
            SFX.smash(chain);
            popup(chain > 1 ? `x${chain}! +${pts}` : `+${pts}`, q.x - worldX, q.y - 22, "#fff6c2");
            burst(q.x - worldX, q.y, 22, ["#ffffff", "#ffffff", "#ff5a8a", "#ffa24a", "#ffd23f", "#5fd068", "#4fb8f0", "#9f7ae6"], 0.16); // sugar crystals and mini marshmallows
            // A burst keeps the dash going, and gives back the flap
            snow.dash = DASH_MS; snow.cool = DASH_MS + 120; snow.flaps = 1;
            if (!reduceMotion) shakeT = 90;
          } else { crash("OUCH!"); return; }
        }
      } else if (Math.abs(dx) < 14 && Math.abs(dy) < 24) {
        things.splice(i, 1);
        if (q.kind === "puff") { puffs++; puffT = 900; stats.puffs++; score += 10 + puffs * 2; SFX.puff(puffs); burst(q.x - worldX, q.y, 5, ["#ffffff", "#e6def8"], 0.06); }
        else { stats.hearts++; heartT = 900; SFX.heart(); if (!hug) { hug = true; popup("A HUG! SAVES ONE BUMP", SNOW_X + 60, snow.y - 50, "#ff8cc6"); } else { score += 250; popup("A HUG! +250", SNOW_X + 20, snow.y - 50, "#ff8cc6"); } burst(q.x - worldX, q.y, 12, ["#ff5a8a", "#ffd6e6", "#ffffff"], 0.1); }
      }
    }
    grow();
  }

  // The final screen: every try's score and the total, with a button to send it to the high scores
  function endGame() {
    total = runs.reduce((a, b) => a + b, 0);
    if (total > best) { best = total; newBest = total > 0; store.set(BEST_KEY, String(best)); }
    mine = -1;
    if (total > 0) {
      top.push(total);
      top.sort((a, b) => b - a);
      top = top.slice(0, 5);
      mine = top.indexOf(total);
      store.set(TOP_KEY, JSON.stringify(top));
    }
    SFX.sky();
    setState("final");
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
    // Buttons are edge-triggered so holding them doesn't repeat
    if (keys.jump && !jumpWas) jump();
    if (keys.dash && !dashWas) dash();
    jumpWas = keys.jump; dashWas = keys.dash;
    if (state === "ready") { worldX += 80 * (dt / 1000); snow.run += dt * 0.6; trail.unshift({ wx: worldX + SNOW_X, y: snow.y - 18, t: 0 }); if (trail.length > 70) trail.pop(); if (stateT > 1500) { setState("play"); SFX.go(); } }
    else if (state === "play") updatePlay(dt);
    else if (state === "poof") {
      snow.vy += GRAV * 0.6 * (dt / 1000); snow.y += snow.vy * (dt / 1000);
      if (stateT > (snow.saved ? 1000 : 1400)) { if (snow.saved) respawn(); else finishTry(); }
    }
    else if (state === "cut") { if (stateT > CUT_MS) endCut(); }
    else if (state === "out") {
      // The countdown only runs while the game has focus, so stepping away doesn't lose the tries
      const was = Math.ceil(OUT_SECS - outT / 1000), started = outT > 0;
      if (document.hasFocus() && stateT > 700) outT += dt;
      const left = Math.ceil(OUT_SECS - outT / 1000);
      if ((left < was || (!started && outT > 0)) && left > 0) {
        const f = left <= 3 ? 1175 : 880;
        tone(f, 0, 0.16, "triangle", 0.11); tone(f * 1.5, 0, 0.12, "triangle", 0.06, 0.07);
      }
      if (outT >= OUT_SECS * 1000) endGame();
    }
    if (offlineT > 0) offlineT -= dt;
    syncMenus();
    if (penny && state !== "paused") {
      penny.t += dt;
      const p = pennyPos(), k0 = ((penny.t - dt) / PENNY_MS) * 3 % 1, k1 = (penny.t / PENNY_MS) * 3 % 1;
      if (k1 < k0 && penny.t < PENNY_MS - 100) SFX.arf(Math.floor(penny.t / (PENNY_MS / 3)) >= 2 ? 2 : 1); // a bark every time she pops out of the clouds
      if (k1 < k0 || (k0 < 0.88 && k1 >= 0.88)) burst(p.x, H - 4, 10, ["#ffffff", "#e6def8", "#ffd6ec"], 0.1); // out of the clouds, back into them
      if (!reduceMotion && penny.t % 90 < dt && p.y < H) bits.push({ x: p.x - 16, y: p.y - 4, vx: -0.03, vy: -0.02, life: 0, max: 600, color: pick(["#ff8cc6", "#ffd6ec", "#ffffff"]), size: 2, g: 0 });
      if (penny.t > PENNY_MS) penny = null;
    }
    trail.forEach((p) => { p.t += dt; });
    if (flashT > 0) flashT -= dt;
    if (heartT > 0) heartT -= dt;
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
  // Three skies (morning, sunset, starry night), painted once; the run drifts from one to the next
  function paintSky(bands, night) {
    const c = document.createElement("canvas");
    c.width = W; c.height = H;
    const g = c.getContext("2d");
    const R = (x, y, w, h, color) => { g.fillStyle = color; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
    const O = (cx, cy, rx, ry, color) => { g.fillStyle = color; for (let y = Math.floor(cy - ry); y <= cy + ry; y++) { const dy = (y + 0.5 - cy) / ry; if (dy * dy > 1) continue; const half = Math.sqrt(1 - dy * dy) * rx, a = Math.round(cx - half), b = Math.round(cx + half); g.fillRect(a, y, b - a, 1); } };
    bands.forEach((col, i) => { R(0, (i * H) / bands.length, W, H / bands.length + 1, col); if (i) for (let x = (i % 2) * 2; x < W; x += 4) R(x, (i * H) / bands.length - 1, 2, 1, col); });
    if (night) { let seed = 5; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647); for (let i = 0; i < 70; i++) { const x = rnd() * W, y = 20 + rnd() * 150, c = i % 7 ? "#c9b8f2" : "#fff6c2"; R(x, y, 1, 1, c); if (i % 9 === 0) { R(x - 1, y, 3, 1, c); R(x, y - 1, 1, 3, c); } } O(54, 44, 13, 13, "#fff6c2"); O(59, 40, 11, 11, bands[1]); }
    else { O(54, 48, 18, 18, "#ffe9a8"); O(54, 48, 15, 15, "#fff6c2"); }
    // Distant rainbow, and a cloud castle on the horizon
    g.globalAlpha = 0.4;
    ["#ff8cc6", "#ffb27c", "#ffe27c", "#a8e384", "#9fd8f2", "#c9b8f2"].forEach((col, i) => { for (let a = 0; a <= 220; a++) { const t = (a / 220) * Math.PI; R(110 - Math.cos(t) * (96 - i * 4), 190 - Math.sin(t) * (86 - i * 4), 4, 4, col); } });
    // The Cloud Castle, sitting on its own big cloud
    g.globalAlpha = night ? 0.6 : 0.92;
    g.save(); g.translate(0, -28);
    const cx = 254, base = 186;
    const cone = (x, w, top, h, col) => { for (let i = 0; i < h; i++) { const ww = Math.max(1, Math.round((w * (i + 1)) / h)); R(x - ww / 2, top + i, ww, 1, col); } };
    const tower = (x, w, top, wall, shade, coneCol, coneH) => {
      R(x - w / 2, top, w, base - top + 4, wall); R(x + w / 2 - 3, top, 3, base - top + 4, shade);
      for (let k = 0; k < w; k += 4) R(x - w / 2 + k, top - 3, 2, 3, wall);
      cone(x, w + 4, top - 3 - coneH, coneH, coneCol);
      R(x - 2, top + 12, 4, 6, night ? "#ffe27c" : "#a98fe6"); O(x, top + 12, 2, 2, night ? "#ffe27c" : "#a98fe6");
    };
    tower(cx - 40, 12, 118, "#efe4fb", "#ddd0f2", "#f29ac8", 20);
    tower(cx + 40, 12, 118, "#efe4fb", "#ddd0f2", "#f29ac8", 20);
    R(cx - 32, 138, 64, base - 134, "#fbf4ff"); R(cx + 26, 138, 6, base - 134, "#ece2f8");
    for (let k = 0; k < 64; k += 6) R(cx - 32 + k, 134, 3, 4, "#fbf4ff");
    tower(cx, 30, 100, "#fff8ff", "#ece2f8", "#a98fe6", 34);
    R(cx, 52, 1, 14, "#8a72c4"); R(cx + 1, 52, 8, 5, "#ff8cc6");
    tower(cx - 26, 15, 124, "#fbf4ff", "#e6daf6", "#ff9fd0", 24);
    tower(cx + 26, 15, 124, "#fbf4ff", "#e6daf6", "#ff9fd0", 24);
    [[cx - 14, 150], [cx + 14, 150], [cx - 14, 166], [cx + 14, 166]].forEach(([x, y]) => { R(x - 2, y, 4, 5, night ? "#ffe27c" : "#c9b8f2"); O(x, y, 2, 2, night ? "#ffe27c" : "#c9b8f2"); });
    R(cx - 8, 168, 16, base - 166, "#a98fe6"); O(cx, 168, 8, 7, "#a98fe6"); R(cx - 1, 164, 2, base - 162, "#8a72c4");
    for (let x = cx - 70; x <= cx + 70; x += 13) O(x, base + 6 + ((x * 7) % 5), 13, 9, "#d6c8f0");
    for (let x = cx - 64; x <= cx + 64; x += 12) O(x, base + 2 + ((x * 5) % 4), 11, 7, "#ffffff");
    for (let x = cx - 56; x <= cx + 56; x += 22) O(x, base - 2, 7, 4, "#ffffff");
    g.restore();
    g.globalAlpha = 1;
    return c;
  }
  const SKIES = [
    paintSky(["#9ad4f8", "#acdcf8", "#c0e4fa", "#d6ecfa", "#eaf2fb", "#f6eefa"], false),
    paintSky(["#7a5cc4", "#a86cd0", "#d47ac8", "#f08ab8", "#ffa8a0", "#ffc89a"], false),
    paintSky(["#1c1448", "#261c5c", "#33276e", "#433480", "#54418e", "#6a4f9c"], true),
  ];
  // Puffy cloud banks for the parallax layers
  const BANK = [0, 1].map((n) => pix(320, 70, ({ oval }) => {
    const top = n ? "#ffffff" : "#efe8fb", mid = n ? "#f2ecfc" : "#e0d6f4", low = n ? "#ded4f2" : "#cfc2ea";
    for (let x = -20; x < 360; x += 34) { const h = 16 + ((x * 7) % 13); oval(x, 50 - h * 0.3, 26, h, low); }
    for (let x = -10; x < 360; x += 30) { const h = 14 + ((x * 11) % 11); oval(x, 48 - h * 0.4, 22, h, mid); oval(x - 6, 42 - h * 0.5, 12, h * 0.6, top); }
  }));
  function skyAt() {
    const p = (dist / 900) % 3, a = Math.floor(p), f = p - a;
    return { a, b: (a + 1) % 3, mix: clamp((f - 0.7) / 0.3, 0, 1), night: (a === 2 ? 1 : 0) * (1 - clamp((f - 0.7) / 0.3, 0, 1)) + (a === 1 ? clamp((f - 0.7) / 0.3, 0, 1) : 0) };
  }
  function drawCloud(p) {
    const x0 = Math.round(p.x - worldX), y = Math.round(p.y);
    if (x0 > W + 10 || x0 + p.w < -10) return;
    if (p.kind === "hang") {
      // A heavy storm-lilac cloud hanging down from the sky: lumpy sides, a puffy bottom edge
      const b = Math.round(p.h), lump = (yy) => Math.round(Math.sin(yy * 0.31 + p.x * 0.05) * 2 + Math.sin(yy * 0.13) * 2);
      const body = (inset, color, lift) => {
        ctx.fillStyle = color;
        for (let yy = 20; yy < b - 8 - lift; yy += 2) { const l = lump(yy), r = lump(yy + 17); ctx.fillRect(x0 + inset + l + 2, yy, p.w - inset * 2 - l - r - 4, 2); }
        for (let x = 7 + inset; x < p.w - 3 - inset; x += 15) { ctx.beginPath(); ctx.ellipse(x0 + x, b - 7 - lift, 9 - inset / 2, 7 - inset / 3, 0, 0, Math.PI * 2); ctx.fill(); }
      };
      body(0, "#7a62b8", 0);
      body(3, "#9a82d0", 2);
      body(7, "#ad98dc", 5);
      ctx.fillStyle = "#c3b2ec"; for (let yy = 30; yy < b - 24; yy += 19) for (let x = 14 + (yy % 2) * 8; x < p.w - 16; x += 22) ctx.fillRect(x0 + x, yy, 6, 2);
      ctx.fillStyle = "#ffd6ec"; for (let x = 7; x < p.w - 3; x += 15) ctx.fillRect(x0 + x - 3, b - 3, 2, 1);
      return;
    }
    if (p.kind === "high") {
      // A floating cloud island, as thick as it looks
      ctx.fillStyle = "#9b84d0"; for (let x = 8; x < p.w - 6; x += 16) { ctx.beginPath(); ctx.ellipse(x0 + x, y + 12, 10, 6, 0, 0, Math.PI * 2); ctx.fill(); }
      ctx.fillStyle = "#b9a6e6"; for (let x = 8; x < p.w - 6; x += 16) { ctx.beginPath(); ctx.ellipse(x0 + x, y + 10, 9, 5, 0, 0, Math.PI * 2); ctx.fill(); }
      ctx.fillStyle = "#ddd2f6"; ctx.fillRect(x0 + 2, y + 3, p.w - 4, 8);
      ctx.fillStyle = "#ffffff"; ctx.fillRect(x0 + 4, y, p.w - 8, 5); ctx.beginPath(); ctx.ellipse(x0 + 5, y + 5, 6, 5, 0, 0, Math.PI * 2); ctx.ellipse(x0 + p.w - 5, y + 5, 6, 5, 0, 0, Math.PI * 2); ctx.fill();
      for (let x = 14; x < p.w - 10; x += 24) { ctx.beginPath(); ctx.ellipse(x0 + x, y + 1, 7, 3, 0, 0, Math.PI * 2); ctx.fill(); }
      ctx.fillStyle = "#ffb3d9"; for (let x = 20; x < p.w - 10; x += 41) ctx.fillRect(x0 + x, y + 3, 1, 1);
      return;
    }
    if (p.kind === "rainbow") {
      // A rainbow bridge with cloud ends
      ["#ff8cc6", "#ffb27c", "#ffe27c", "#a8e384", "#9fd8f2", "#c9b8f2"].forEach((c, i) => { ctx.fillStyle = c; ctx.fillRect(x0 + 6, y + i * 3, p.w - 12, 3); });
      ctx.fillStyle = "#6a4fb8"; ctx.fillRect(x0 + 6, y + 18, p.w - 12, 2);
      ctx.fillStyle = "rgba(255,255,255,.7)"; ctx.fillRect(x0 + 6, y, p.w - 12, 1);
      [x0 + 6, x0 + p.w - 6].forEach((cx) => { ctx.fillStyle = "#e0d6f4"; ctx.beginPath(); ctx.ellipse(cx, y + 10, 14, 10, 0, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.ellipse(cx - 2, y + 6, 12, 8, 0, 0, Math.PI * 2); ctx.fill(); });
      return;
    }
    // A fluffy cloud shelf: a flat top to run on, deep lilac puffs underneath so it reads as solid
    ctx.fillStyle = "#9b84d0";
    for (let x = 8; x < p.w - 4; x += 22) { ctx.beginPath(); ctx.ellipse(x0 + x, y + 18 + ((x * 7) % 5), 14, 10, 0, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = "#b9a6e6";
    for (let x = 8; x < p.w - 4; x += 22) { ctx.beginPath(); ctx.ellipse(x0 + x, y + 15 + ((x * 7) % 5), 13, 9, 0, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = "#ddd2f6"; ctx.fillRect(x0 + 2, y + 2, p.w - 4, 12);
    for (let x = 6; x < p.w - 2; x += 18) { ctx.beginPath(); ctx.ellipse(x0 + x, y + 12, 10, 5, 0, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = "#ffffff"; ctx.fillRect(x0 + 4, y, p.w - 8, 6); ctx.beginPath(); ctx.ellipse(x0 + 5, y + 5, 6, 5, 0, 0, Math.PI * 2); ctx.ellipse(x0 + p.w - 5, y + 5, 6, 5, 0, 0, Math.PI * 2); ctx.fill();
    for (let x = 14; x < p.w - 10; x += 26) { ctx.beginPath(); ctx.ellipse(x0 + x, y + 1, 7, 3, 0, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = "#f1eafc"; for (let x = 10; x < p.w - 10; x += 31) ctx.fillRect(x0 + x, y + 7, 9, 1);
    ctx.fillStyle = "#ffb3d9"; for (let x = 20; x < p.w - 10; x += 47) ctx.fillRect(x0 + x, y + 3, 1, 1);
  }
  function drawTrail(now) {
    if (trail.length < 2) return;
    const cols = ["#ff8cc6", "#ffb27c", "#ffe27c", "#a8e384", "#9fd8f2", "#c9b8f2"];
    const bright = snow.dash > 0;
    for (let i = 1; i < trail.length; i++) {
      const a = trail[i], b = trail[i - 1], tuck = bright ? 2 : 14, x0 = Math.round(a.wx - worldX) - tuck, x1 = Math.round(b.wx - worldX) - tuck;
      if (x1 < -4) break;
      const fade = 1 - i / trail.length, wob = reduceMotion ? 0 : Math.round(Math.sin(now / 90 + a.wx / 20) * 1.2 * fade);
      const w = Math.max(1, x1 - x0 + 1);
      if (bright) {
        ctx.globalAlpha = Math.min(1, fade * 1.6) * 0.55; ctx.fillStyle = "#ffffff"; ctx.fillRect(x0, Math.round(a.y) - 12 + wob, w, 24);
        ctx.globalAlpha = Math.min(1, fade * 1.6);
        cols.forEach((c, k) => { ctx.fillStyle = c; ctx.fillRect(x0, Math.round(a.y) - 9 + k * 3 + wob, w, 3); });
        ctx.fillStyle = "#ffffff"; ctx.globalAlpha *= 0.7; ctx.fillRect(x0, Math.round(a.y) - 1 + wob, w, 2);
      } else {
        ctx.globalAlpha = fade * 0.85;
        cols.forEach((c, k) => { ctx.fillStyle = c; ctx.fillRect(x0, Math.round(a.y) - 7 + k * 2 + wob, w, 2); });
      }
    }
    ctx.globalAlpha = 1;
  }
  // Penny leaps out of the clouds along the bottom of the screen: three big arcs, heading right
  const PENNY_MS = 3000;
  function pennyAt(k) {
    const x = -30 + k * (W + 70), hop = Math.sin(((k * 3) % 1) * Math.PI);
    return { x, y: H + 16 - hop * 74 };
  }
  function pennyPos() {
    const k = penny.t / PENNY_MS, a = pennyAt(k), b = pennyAt(k + 0.004);
    return { x: a.x, y: a.y, ang: clamp(Math.atan2(b.y - a.y, b.x - a.x), -0.9, 0.9) };
  }
  function drawPenny(now) {
    if (!penny) return;
    const p = pennyPos(), img = PENNY[reduceMotion || p.ang < 0 ? 0 : 1];
    ctx.save();
    ctx.translate(Math.round(p.x), Math.round(p.y));
    if (!reduceMotion) ctx.rotate(p.ang);
    ctx.drawImage(img, -23, -18);
    ctx.restore();
    if (p.y < H - 4) sparkles(p.x, p.y - 4, 22, now, "#ffd6ec");
  }
  // Snow's sheen: a rainbow that slides across her feathers while she runs, and white light when she dashes
  const SHEEN = document.createElement("canvas");
  SHEEN.width = 72; SHEEN.height = 64;
  const sg = SHEEN.getContext("2d");
  const SHEEN_COLORS = ["#ff8cc6", "#ffb27c", "#ffe27c", "#a8e384", "#9fd8f2", "#c9b8f2"];
  // Where her crest and tail feathers are on the sprite, soft at the edges
  const FX = document.createElement("canvas"), TUFTS = document.createElement("canvas");
  FX.width = TUFTS.width = 72; FX.height = TUFTS.height = 64;
  const fg = FX.getContext("2d");
  (() => {
    const tg = TUFTS.getContext("2d");
    [[51, 10, 15, 11], [13, 27, 12, 9]].forEach(([cx, cy, rx, ry]) => {
      tg.save(); tg.translate(cx, cy); tg.scale(1, ry / rx);
      const r = tg.createRadialGradient(0, 0, 0, 0, 0, rx);
      r.addColorStop(0, "rgba(255, 255, 255, 1)"); r.addColorStop(0.6, "rgba(255, 255, 255, .85)"); r.addColorStop(1, "rgba(255, 255, 255, 0)");
      tg.fillStyle = r; tg.beginPath(); tg.arc(0, 0, rx, 0, Math.PI * 2); tg.fill();
      tg.restore();
    });
  })();
  function sheen(img, now, dashing) {
    sg.globalCompositeOperation = "source-over";
    sg.clearRect(0, 0, 72, 64);
    sg.drawImage(img, 0, 0);
    sg.globalCompositeOperation = "source-atop";
    if (!dashing) {
      // Running: a rainbow shimmer on just her crest and tail feathers
      fg.globalCompositeOperation = "source-over";
      fg.clearRect(0, 0, 72, 64);
      const off = reduceMotion ? 0 : (now / 14) % 48;
      const rg = fg.createLinearGradient(-48 + off, 0, 96 + off, 72);
      for (let i = 0; i <= 36; i++) rg.addColorStop(i / 36, SHEEN_COLORS[i % 6]);
      fg.fillStyle = rg; fg.fillRect(0, 0, 72, 64);
      fg.globalCompositeOperation = "destination-in";
      fg.drawImage(TUFTS, 0, 0);
      sg.globalAlpha = 0.7; sg.drawImage(FX, 0, 0);
      sg.globalAlpha = 1;
      return SHEEN;
    }
    sg.globalAlpha = 0.6; sg.fillStyle = "#ffffff"; sg.fillRect(0, 0, 72, 64);
    // Dashing: a slanted band of rainbow that sweeps across her, again and again
    const bx = reduceMotion ? 24 : ((now / 4) % 150) - 40;
    const gr = sg.createLinearGradient(bx, 0, bx + 34, 18);
    gr.addColorStop(0, "rgba(255, 255, 255, 0)");
    SHEEN_COLORS.forEach((c, i) => gr.addColorStop(0.12 + i * 0.152, c));
    gr.addColorStop(1, "rgba(255, 255, 255, 0)");
    sg.globalAlpha = 0.75;
    sg.fillStyle = gr; sg.fillRect(0, 0, 72, 64);
    sg.globalAlpha = 1;
    return SHEEN;
  }
  function drawSnow(now) {
    if (state === "poof" && !reduceMotion && Math.floor(now / 80) % 2) return;
    if (snow.safe > 0 && state === "play" && !reduceMotion && Math.floor(now / 80) % 2) return;
    const x = SNOW_X, y = Math.round(snow.y), step = snow.on && !reduceMotion ? Math.floor(snow.run / 70) % 2 : 0;
    if (snow.on) { ctx.fillStyle = "rgba(43, 26, 82, .22)"; ctx.beginPath(); ctx.ellipse(x - 2, y + 1, 14, 3, 0, 0, Math.PI * 2); ctx.fill(); }
    // Fluffy feet
    const foot = (fx, lift) => { ctx.fillStyle = "#b7b1c9"; ctx.fillRect(fx - 1, y - 7 - lift, 3, 6); ctx.fillRect(fx - 3, y - 2 - lift, 7, 2); ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.ellipse(fx, y - 7 - lift, 4, 3, 0, 0, Math.PI * 2); ctx.fill(); };
    if (snow.on) { foot(x - 6, step ? 3 : 0); foot(x + 2, step ? 0 : 3); } else { foot(x - 5, 4); foot(x + 1, 6); }
    const wing = state === "poof" ? "up" : snow.dash > 0 ? "back" : !snow.on ? (snow.vy < 0 && !reduceMotion ? ["up", "back", "down", "back"][Math.floor(now / 70) % 4] : "back") : "rest";
    const img = SNOW[(state === "poof" ? "hurt" : "calm") + wing], k = 2 / 3, bob = snow.on && step ? 1 : 0;
    const dashing = snow.dash > 0 && state === "play";
    ctx.save();
    ctx.translate(x, y - 3 - bob);
    if (snow.dash > 0 && !reduceMotion) ctx.rotate(0.08);
    if (state === "poof") ctx.rotate(Math.min(1, stateT / 300) * -0.6);
    if (dashing) {
      // A soft white halo around her, so she glows into her rainbow
      const halo = ctx.createRadialGradient(-4, -18, 4, -4, -18, 34);
      halo.addColorStop(0, "rgba(255, 255, 255, .95)"); halo.addColorStop(0.55, "rgba(255, 255, 255, .55)"); halo.addColorStop(1, "rgba(255, 255, 255, 0)");
      ctx.fillStyle = halo; ctx.beginPath(); ctx.ellipse(-4, -18, 40, 30, 0, 0, Math.PI * 2); ctx.fill();
      ctx.shadowColor = "#ffffff"; ctx.shadowBlur = 18;
    }
    ctx.drawImage(state === "poof" ? img : sheen(img, now, dashing), -36 * k, -53 * k, 72 * k, 64 * k);
    ctx.restore();
    if (snow.dash > 0) { ctx.globalAlpha = 0.5; sparkles(x + 4, y - 18, 24, now, "#fff6c2"); ctx.globalAlpha = 1; }
  }
  function drawScene(now) {
    const sk = skyAt();
    ctx.drawImage(SKIES[sk.a], 0, 0);
    if (sk.mix > 0) { ctx.globalAlpha = sk.mix; ctx.drawImage(SKIES[sk.b], 0, 0); ctx.globalAlpha = 1; }
    // Parallax cloud banks
    [[0.12, 186, 0, 0.45], [0.3, 204, 1, 0.6]].forEach(([k, y, n, a]) => { const ox = Math.round((worldX * k) % 320); ctx.globalAlpha = a * (sk.night > 0.5 ? 0.6 : 1); ctx.drawImage(BANK[n], -ox, y); ctx.drawImage(BANK[n], 320 - ox, y); ctx.globalAlpha = 1; });
    if (!reduceMotion) [0, 1].forEach((i) => { const x = W - (((now / 1000) * (30 + i * 12) + i * 170 + worldX * 0.1) % (W + 40)), y = 54 + i * 26 + Math.sin(now / 600 + i) * 4; sprite(IMG.bird[Math.floor(now / 160 + i) % 2], x, y, 1); });
    plats.forEach(drawCloud);
    things.forEach((q) => {
      const x = q.x - worldX;
      if (x < -20 || x > W + 20) return;
      const bob = reduceMotion ? 0 : Math.round(Math.sin(now / 260 + q.x / 30) * 2);
      if (q.kind === "mallow") centered(IMG.mallow[q.v || 0][!reduceMotion && Math.floor(now / 200 + q.t) % 2 ? 1 : 0], x, q.y + bob);
      else if (q.kind === "puff") centered(IMG.puff[reduceMotion ? 0 : Math.floor(now / 300 + q.t) % 2], x, q.y + bob);
      else { centered(IMG.heart, x, q.y + bob); sparkles(x, q.y + bob, 12, now, "#ffd6e6"); }
    });
    drawTrail(now);
    drawSnow(now);
    drawPenny(now);
    if (flashT > 0) { ctx.fillStyle = `rgba(255, 255, 255, ${(flashT / 90) * 0.3})`; ctx.fillRect(0, 20, W, H - 20); }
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
    ctx.fillStyle = "rgba(43, 26, 82, .9)";
    ctx.fillRect(0, 0, W, 20);
    ctx.fillStyle = "#ff8cc6";
    ctx.fillRect(0, 20, W, 2);
    text(String(Math.floor(score)), 6, 10, { align: "left", size: 8, outline: false });
    text(`${Math.floor(dist)}m`, 120, 10, { size: 7, outline: false, color: "#bfe6ff" });
    if (chain > 1) text(`BURST x${chain}`, 190, 10, { size: 6, outline: false, color: "#c9b8f2" });
    bar(222, 8, 26, 4, snow.cool > 0 ? 1 - snow.cool / (DASH_MS + DASH_COOL) : 1, snow.cool > 0 ? "#a98fe6" : "#fff6c2", "#4a3a72");
    text("DASH", 235, 16, { size: 4, outline: false, color: "#c9b8f2" });
    if (hug) sprite(IMG.heart, 253, 3, 1);
    for (let i = 0; i < TRIES; i++) { const hot = heartT > 0 && !reduceMotion && Math.floor(now / 90) % 2; sprite(i < tries ? IMG.feather : IMG.plucked, 272 + i * 14, 4 + (hot ? -1 : 0), 1); }
  }

  // Title: Snow's shadow in a glowing moon, floating daisies, big rainbow letters
  const DAISY_SPOTS = [[36, 34, 0, 1], [262, 30, 1, 1], [24, 112, 2, 1], [298, 108, 0, 1], [76, 86, 1, 1], [250, 84, 2, 1], [120, 22, 2, 1], [212, 18, 0, 1]];
  function daisies(now) {
    DAISY_SPOTS.forEach(([x, y, c], i) => {
      const t = reduceMotion ? 0 : now / 1000 + i * 1.3;
      centered(DAISY[c][reduceMotion ? 0 : Math.floor(now / 140 + i) % 2], x + Math.sin(t * 0.9) * 6, y + Math.sin(t * 1.7) * 4, 1);
    });
  }
  function drawTitle(now) {
    ctx.drawImage(PASTEL, 0, 0);
    grid(reduceMotion ? 0 : now / 2600, 0.7, "#ffffff");
    twinkles(now);
    const mx = 160, my = 72, mr = 58;
    const glow = ctx.createRadialGradient(mx - 12, my - 14, 4, mx, my, mr + 10);
    glow.addColorStop(0, "#fffcff"); glow.addColorStop(0.45, "#ffe0f6"); glow.addColorStop(0.85, "#f0b8f0"); glow.addColorStop(1, "rgba(240, 184, 240, 0)");
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(mx, my, mr + 10, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "rgba(255, 226, 250, .75)"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(mx, my, mr, Math.PI * 0.95, Math.PI * 2.05); ctx.stroke();
    // Snow rearing up, a rainbow streaming from her topknot
    const w = reduceMotion ? 0 : now / 260;
    ribbon(12, mx + 10, (x) => 22 + (mx + 10 - x) * 0.32 + Math.sin(x / 12 + w) * 4 * ((mx + 10 - x) / 140), 3, 70);
    heroSnow("rear", mx + 6, 124, 0.9, -0.12 + (reduceMotion ? 0 : Math.sin(now / 900) * 0.02), 14);
    // Clouds of mist along the bottom of the moon
    [[96, 124, 20, 8], [124, 127, 22, 9], [160, 126, 26, 9], [198, 127, 22, 9], [226, 124, 18, 7], [110, 134, 26, 8], [210, 134, 26, 8], [160, 136, 34, 9]].forEach(([x, y, rx, ry], i) => {
      ctx.fillStyle = i < 5 ? "rgba(255, 214, 246, .85)" : "rgba(255, 240, 252, .9)";
      ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
    });
    daisies(now);
    rainbowWord("Snow's", mx, 129, 24, 6, true);
    rainbowWord("CLOUD DASH", mx, 158, 41, 0, true);
    if (best) text(`BEST ${best}`, 8, 10, { size: 5, align: "left", color: "#ffffff", outline: "#6a4cb0", ow: 2 });
    if (titleStep === 1) {
      text(touch ? "Tap left: jump, flap     Tap right: dash" : "Z or Space: jump, flap     X or Shift: dash", mx, 185, { font: "logo", size: 13, color: "#ffffff", outline: "#6a4cb0", ow: 3 });
      text("DASH TO BURST THE CRYSTAL MARSHMALLOWS!", mx, 197, { size: 5, color: "#fff2b0", outline: "#6a4cb0", ow: 2 });
    }
  }
  // Before each try: Snow's shadow runs across the grid while a daisy flies by, with a little saying
  function cutDaisy(t) { const k = t / CUT_MS; return { x: 160 + Math.sin(k * Math.PI * 2) * 84, y: 66 + Math.sin(k * Math.PI * 4) * 16 }; }
  function drawCut(now) {
    const t = reduceMotion ? CUT_MS * 0.4 : stateT, k = t / CUT_MS;
    ctx.drawImage(PASTEL, 0, 0);
    grid(reduceMotion ? 0 : now / 500, 0.75, "#ffffff");
    twinkles(now);
    // A band of clouds on the horizon
    for (let x = -10; x < W + 20; x += 22) { ctx.fillStyle = "rgba(255, 255, 255, .7)"; ctx.beginPath(); ctx.ellipse(x - ((now / 40) % 22) * (reduceMotion ? 0 : 1), HZ - 3, 16, 7, 0, 0, Math.PI * 2); ctx.fill(); }
    // Snow's shadow, running with her rainbow behind her
    const sx = -50 + k * 430, gy = 192, run = reduceMotion ? 0 : Math.floor(t / 80) % 2;
    ribbon(sx - 330, sx - 22, (x) => gy - 30 + Math.sin(x / 16 + now / 120) * 1.5, 2, 120);
    heroSnow(run ? "run1" : "run0", sx, gy, 0.55, 0, 8);
    // The daisy, with a trail of sparkles
    for (let i = 8; i >= 1; i--) { const p = cutDaisy(t - i * 70); ctx.globalAlpha = (1 - i / 9) * 0.8; ctx.fillStyle = i % 2 ? "#ffffff" : "#ffb8e4"; ctx.fillRect(Math.round(p.x) - 1, Math.round(p.y) + 2, 2, 2); }
    ctx.globalAlpha = 1;
    const f = cutDaisy(t);
    centered(DAISY[runs.length % 3][reduceMotion ? 0 : Math.floor(now / 110) % 2], f.x, f.y, 2);
    sparkles(f.x, f.y, 20, now, "#ffffff");
    fancy(`~ ${ORD[runs.length]} Feather ~`, 160, 20, 17, "#ffffff", "center", "#8a5ad8");
    const lines = wrapFancy(quote, 290, 15);
    lines.forEach((l, i) => fancy(l, 160, 222 - (lines.length - 1 - i) * 15, 15, "#6a4cb0", "center", "#ffffff"));
    if (stateT > 600) text(touch ? "TAP TO SKIP" : "Z TO SKIP", 314, 8, { size: 4, align: "right", color: "#ffffff", outline: false });
    // Fade in, and out to white
    if (!reduceMotion) {
      if (stateT < 350) { ctx.fillStyle = `rgba(255, 246, 255, ${1 - stateT / 350})`; ctx.fillRect(0, 0, W, H); }
      if (stateT > CUT_MS - 300) { ctx.fillStyle = `rgba(255, 246, 255, ${(stateT - CUT_MS + 300) / 300})`; ctx.fillRect(0, 0, W, H); }
    }
  }
  // A soft rainbow across the sky for the score screens
  function rainbowBand() {
    ctx.globalAlpha = 0.8;
    ["#ffc4d4", "#ffdcb4", "#fff2b0", "#c8f4c4", "#c0f2ee", "#c8e0ff", "#e0d0ff"].forEach((c, i) => { ctx.fillStyle = c; ctx.fillRect(0, 84 + i * 8, W, 8); });
    ctx.globalAlpha = 1;
  }
  function scoreRows(now, done) {
    ORD.forEach((o, i) => {
      const y = 10 + i * 22, has = i < runs.length;
      pill(22, y, 254, 18, i % 2 ? "rgba(246, 168, 222, .9)" : "rgba(176, 150, 238, .9)", "rgba(255, 255, 255, .9)");
      fancy(`${o} Feather:`, 128, y + 9, 14, "#ffffff", "right", "#7a54c8");
      if (has) text(String(runs[i]), 148, y + 10, { size: 9, align: "left", color: "#ffffff", outline: "#6a4cb0", ow: 2 });
      else if (done) text("-", 148, y + 10, { size: 9, align: "left", color: "#ffffff", outline: false });
      if (has && i === runs.length - 1 && state === "out") sparkles(244, y + 9, 8, now, "#ffffff");
    });
  }
  function drawOut(now) {
    ctx.drawImage(PASTEL, 0, 0);
    rainbowBand();
    grid(0, 0.75, "#ffffff");
    twinkles(now);
    scoreRows(now, false);
    // Snow sitting on a cloud, knocked silly: X eyes, wings drooping, a dizzy wobble and stars going around her head
    [[160, 222, 64, 14], [118, 214, 30, 12], [204, 214, 32, 13], [160, 210, 38, 12]].forEach(([x, y, rx, ry], i) => { ctx.fillStyle = i ? "#ffffff" : "#e4d8f8"; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.fill(); });
    const ang = -0.1 + (reduceMotion ? 0 : Math.sin(now / 520) * 0.07), kk = 1.6, ox = 160, oy = 214;
    ctx.save();
    ctx.translate(ox, oy);
    ctx.rotate(ang);
    ctx.drawImage(SNOW.hurtdown, -36 * kk, -60 * kk, 72 * kk, 64 * kk);
    ctx.restore();
    const hx = ox + Math.cos(ang) * 14 * kk - Math.sin(ang) * -46 * kk, hy = oy + Math.sin(ang) * 14 * kk + Math.cos(ang) * -46 * kk;
    for (let i = 0; i < 4; i++) {
      const a = (reduceMotion ? 0 : now / 340) + (i * Math.PI * 2) / 4, x = Math.round(hx + Math.cos(a) * 22), y = Math.round(hy - 8 + Math.sin(a) * 6);
      ctx.fillStyle = "#8a6ad0"; ctx.fillRect(x - 4, y - 1, 9, 3); ctx.fillRect(x - 1, y - 4, 3, 9);
      ctx.fillStyle = Math.sin(a) > 0 ? "#ffe27c" : "#fff6c2"; ctx.fillRect(x - 3, y, 7, 1); ctx.fillRect(x, y - 3, 1, 7); ctx.fillRect(x - 1, y - 1, 3, 3);
    }
    const left = Math.max(1, Math.ceil(OUT_SECS - outT / 1000));
    fancy("Continue?", 150, 100, 24, "#6a4cb0", "right", "#ffffff");
    text(String(left), 172, 100, { font: "logo", size: 34, color: "#fff2b0", outline: "#6a4cb0", ow: 5 });
    if (stateT < 400 && !reduceMotion) { ctx.fillStyle = `rgba(255, 246, 255, ${1 - stateT / 400})`; ctx.fillRect(0, 0, W, H); }
  }
  function drawFinal(now) {
    ctx.drawImage(PASTEL, 0, 0);
    rainbowBand();
    grid(0, 0.75, "#ffffff");
    twinkles(now);
    scoreRows(now, true);
    // The total
    pill(12, 78, 296, 32, "rgba(160, 128, 232, .95)", "#ffffff");
    text("FINAL:", 22, 95, { font: "logo", size: 20, align: "left", color: "#ffffff", outline: "#6a4cb0", ow: 3 });
    text(String(total), 148, 95, { font: "logo", size: 30, color: "#ffffff", outline: "#e060b8", ow: 4 });
    sparkles(148, 94, 34, now, "#ffffff");
    if (newBest) { if (reduceMotion || Math.floor(now / 300) % 2 === 0) text("NEW BEST!", 160, 119, { size: 7, color: "#fff2b0", outline: "#6a4cb0", ow: 2 }); }
    else text(`RANK: ${rankFor(total).toUpperCase()}`, 160, 119, { size: 6, color: "#fff2b0", outline: "#6a4cb0", ow: 2 });
    if (offlineT > 0) { pill(40, 113, 240, 12, "rgba(106, 76, 176, .95)", "#ffffff"); text("COULDN'T REACH THE HIGH SCORES. TRY AGAIN!", 160, 119.5, { size: 4, color: "#ffffff", outline: false }); }
    // This browser's own top five
    pill(104, 126, 112, 13, "rgba(246, 168, 222, .95)", "#ffffff");
    fancy("Your high scores", 160, 133, 12, "#ffffff", "center", "#7a54c8");
    ctx.fillStyle = "rgba(160, 128, 232, .55)"; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(70, 141, 180, 64, 8) : ctx.rect(70, 141, 180, 64); ctx.fill();
    for (let i = 0; i < 5; i++) {
      const y = 144 + i * 12, me = i === mine;
      pill(78, y, 164, 10, me ? "rgba(246, 130, 210, .95)" : "rgba(176, 150, 238, .9)");
      text(top[i] != null ? String(top[i]) : "---", 160, y + 5.5, { size: 6, color: "#ffffff", outline: "#6a4cb0", ow: 1.5 });
    }
  }

  function draw(now) {
    ctx.setTransform(K, 0, 0, K, 0, 0);
    ctx.imageSmoothingEnabled = false;
    if (state === "title") { drawTitle(now); return; }
    if (state === "cut") { drawCut(now); return; }
    if (state === "out") { drawOut(now); return; }
    if (state === "final") { drawFinal(now); return; }
    if (shakeT > 0) ctx.translate(Math.round(rand(-2, 2)), Math.round(rand(-2, 2)));
    drawScene(now);
    drawFx();
    drawHud(now);
    if (state === "ready") text(stateT < 1000 ? "Ready?" : "GO!", W / 2, 84, { font: "logo", size: 44, color: "#ffd23f", outline: INK, ow: 6 });
    else if (state === "paused") drawPaused();
    // Fade to white before the score screen
    if (state === "poof" && !snow.saved && stateT > 1000 && !reduceMotion) { ctx.setTransform(K, 0, 0, K, 0, 0); ctx.fillStyle = `rgba(255, 246, 255, ${Math.min(1, (stateT - 1000) / 400)})`; ctx.fillRect(0, 0, W, H); }
  }

  /* ---------- Input ---------- */
  function releaseAll() {
    keys.jump = keys.dash = 0;
    [padJump, padDash].forEach((b) => b.classList.remove("is-down"));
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
  const pauseOnly = pause, resumeOnly = resume;
  pause = () => { pauseOnly(); if (state === "paused") hush(); };
  resume = () => { resumeOnly(); if (state !== "paused") music(song); };
  window.addEventListener("blur", () => { if (state === "paused") hush(); });
  // Click, tap, Space or Z on the screens between runs
  function primary() {
    if (scoresOpen()) return;
    if (state === "paused") resume();
    else if (state === "title") titleNext();
    else if (state === "cut" && stateT > 500) endCut();
    else if (state === "out" && stateT > 900) nextTry();
    else if (state === "final" && stateT > 900) startGame();
  }
  function titleNext() {
    if (titleStep === 0) { titleStep = 1; startBtn.textContent = "\u2728 Start dashing! \u2728"; SFX.sky(); }
    else startGame();
  }
  startBtn.addEventListener("click", titleNext);
  document.getElementById("nextTry").addEventListener("click", nextTry);
  document.getElementById("stopTry").addEventListener("click", () => { if (state === "out") endGame(); });
  document.getElementById("again").addEventListener("click", startGame);
  document.getElementById("submit").addEventListener("click", () => {
    if (!window.YvyScores || total <= 0 || submitted) return;
    submitted = true;
    syncMenus();
    const asked = YvyScores.show({ game: "cloud-dash", score: total, always: true, onPlayAgain: startGame, onClose: () => { syncMenus(); document.getElementById("again").focus({ preventScroll: true }); } });
    // If the high scores can't be reached, bring the button back and say so
    Promise.resolve(asked).then(() => { if (!scoresOpen() && state === "final") { submitted = false; offlineT = 3500; } });
  });

  // Touch: left side of the screen jumps (hold for higher), right side dashes
  const held = new Map();
  canvas.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    canvas.focus({ preventScroll: true });
    if (e.pointerType === "touch" && !touch) { touch = true; if (playing()) pad.hidden = false; }
    if (!playing()) { primary(); return; }
    const r = canvas.getBoundingClientRect(), k = e.clientX - r.left < r.width / 2 ? "jump" : "dash";
    held.set(e.pointerId, k);
    keys[k] = 1;
  });
  ["pointerup", "pointercancel"].forEach((t) => canvas.addEventListener(t, (e) => { const k = held.get(e.pointerId); if (k) { keys[k] = 0; held.delete(e.pointerId); } }));
  [[padJump, "jump"], [padDash, "dash"]].forEach(([el, k]) => {
    el.addEventListener("pointerdown", (e) => { e.preventDefault(); try { el.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ } el.classList.add("is-down"); keys[k] = 1; });
    ["pointerup", "pointercancel"].forEach((t) => el.addEventListener(t, () => { el.classList.remove("is-down"); keys[k] = 0; }));
  });
  pad.addEventListener("contextmenu", (e) => e.preventDefault());

  const MOVES = { " ": "jump", arrowup: "jump", w: "jump", z: "jump", j: "jump", x: "dash", shift: "dash", arrowright: "dash", d: "dash", k: "dash" };
  window.addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.key === "Tab") return;
    if (scoresOpen()) return; // typing initials
    if (e.target.tagName === "BUTTON" && (e.key === " " || e.key === "Enter")) return; // let buttons work
    const key = e.key.toLowerCase();
    let handled = true;
    if (playing() && MOVES[key]) keys[MOVES[key]] = 1;
    else if (key === " " || key === "enter" || MOVES[key] === "jump") { if (!e.repeat) primary(); }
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
