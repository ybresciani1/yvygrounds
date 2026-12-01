/*
 * 🥣 Bowl Brawl: Peaches vs. Lychee, a YvyGrounds arcade game.
 * A quick-draw duel over the food bowl. Bojjii referees: when his flag goes
 * up and the big "!" pops, the first pet to pounce wins the round. Pounce
 * early and you trip over your own paws. First to 3 wins the bowl.
 *
 * Plain canvas, no libraries. Drawn on a 320x240 "pixel" grid, scaled K times.
 */
(function () {
  "use strict";

  const W = 320, H = 240, K = 3;
  const WIN_SCORE = 3;
  const BEST_KEY = "yvy-bowl-best";
  const MUTE_KEY = "yvy-arcade-muted";

  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");
  const muteBtn = document.getElementById("mute");
  const menu = document.getElementById("menu");
  const overMenu = document.getElementById("overMenu");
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
  const secs = (ms) => (ms / 1000).toFixed(3);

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
  const INK = "#2b1a52";
  /* ---------- Peaches and Lychee, sitting up and facing you ---------- */
  const LOOKS = {
    peaches: {
      fur: "#f2a95e", dark: "#d8873c", light: "#ffd9a8", cream: "#fff0dc", line: "#2b1418",
      tail(p, x, y, up) { const { oval } = p; [[0, 0, 9], [-5, -7 - up, 10], [-3, -15 - up, 9], [5, -18 - up, 7]].forEach(([a, b, n]) => oval(x + a, y + b, n, n, "#ffd9a8")); [[-4, -8 - up, 7], [-2, -15 - up, 6]].forEach(([a, b, n]) => oval(x + a, y + b, n, n, "#fff0dc")); oval(x + 3, y - 2, 6, 6, "#f2a95e"); },
      head(p, x, y, m, tier) {
        const { r, oval, tri, line } = p, O = this.fur, L = this.light, C = this.cream, N = this.line;
        [[-13, 5, 7], [13, 5, 7], [-9, 12, 7], [9, 12, 7], [0, 14, 8], [-13, -3, 5], [13, -3, 5]].forEach(([a, b, n]) => oval(x + a, y + b, n, n, L));
        [[-14, 8], [12, 9], [-7, 17], [5, 18]].forEach(([a, b]) => r(x + a, y + b, 3, 1, "#eebb80"));
        tri([[x - 13, y - 4], [x - 14, y - 22], [x - 2, y - 11]], O); tri([[x + 13, y - 4], [x + 14, y - 22], [x + 2, y - 11]], O); tri([[x - 11, y - 8], [x - 12, y - 17], [x - 5, y - 11]], "#ffb0a0"); tri([[x + 11, y - 8], [x + 12, y - 17], [x + 5, y - 11]], "#ffb0a0");
        oval(x, y, 15, 12.6, O); oval(x, y - 8, 8, 3, "#f8bb78"); oval(x - 8, y + 5, 6, 5, L); oval(x + 9, y + 5, 6, 5, L); oval(x + 1, y + 8, 8, 6, C); oval(x - 6, y - 5, 2.4, 1.6, L); oval(x + 8, y - 5, 2.4, 1.6, L);
        faceOn(p, x + 1, y, m, { eyes: "button", dark: N, gap: 8 });
        r(x - 12, y + 4, 4, 2, m === "hit" || m === "ko" ? "#ff5a6e" : "#ff9a8a"); r(x + 10, y + 4, 4, 2, m === "hit" || m === "ko" ? "#ff5a6e" : "#ff9a8a");
        oval(x + 1, y + 4.5, 2.8, 2, "#1d1418"); r(x, y + 3, 2, 1, "#6a5a66");
        if (m === "hit" || m === "ko") oval(x + 1, y + 10, 3, 2.6, "#7a2238");
        else if (m === "proud") { r(x - 3, y + 8, 3, 1, N); r(x, y + 9, 4, 1, N); r(x + 4, y + 8, 2, 1, N); }
        else if (m === "eat") { r(x - 2, y + 9, 7, 3, "#5a1a2a"); r(x - 1, y + 10, 5, 2, "#ff8aa4"); }
        else if (m === "fierce") { r(x - 4, y + 8, 10, 4, "#5a1a2a"); r(x - 4, y + 8, 2, 2, "#fff"); r(x + 4, y + 8, 2, 2, "#fff"); }
        else { r(x - 3, y + 8, 8, 1, N); r(x - 2, y + 9, 6, 3, "#5a1a2a"); r(x - 1, y + 11, 5, 2, "#ff8aa4"); }
        // Tiara, or what's left of her hairdo
        if (tier === 2) { tri([[x - 8, y - 11], [x - 9, y - 19], [x - 3, y - 12]], "#ffd23f"); tri([[x - 4, y - 11], [x + 1, y - 23], [x + 6, y - 11]], "#ffd23f"); tri([[x + 9, y - 11], [x + 11, y - 19], [x + 4, y - 12]], "#ffd23f"); r(x - 8, y - 13, 18, 3, "#ffd23f"); r(x - 8, y - 11, 18, 1, "#e0a012"); r(x, y - 18, 2, 3, "#ff5aa8"); r(x - 7, y - 16, 1, 2, "#7cc6ff"); r(x + 9, y - 16, 1, 2, "#7cc6ff"); }
        else if (tier === 1) { tri([[x + 1, y - 11], [x - 9, y - 17], [x - 8, y - 7]], "#7cc6ff"); tri([[x + 1, y - 11], [x + 11, y - 17], [x + 10, y - 7]], "#7cc6ff"); r(x - 1, y - 13, 4, 4, "#ffd23f"); }
        else { line(x - 3, y - 12, x - 8, y - 20, 2, O); line(x + 2, y - 12, x + 1, y - 22, 2, O); line(x + 6, y - 12, x + 11, y - 18, 2, L); oval(x - 10, y - 9, 4, 2, "#4fa64a"); r(x - 12, y - 10, 4, 1, "#8ad46a"); r(x + 8, y - 6, 3, 2, "#c98344"); }
      },
      chest(p, x, y, tier) { const { oval, r, tri } = p; if (tier > 0) { oval(x, y + 2, 4, 3.4, "#ff9ebb"); r(x - 1, y, 2, 1, "#fff"); } else { r(x - 4, y, 3, 2, "#b06a34"); r(x + 2, y + 4, 3, 2, "#b06a34"); } },
      cape(p, x, y, tier) { if (tier < 2) return; const { tri, r, oval } = p; tri([[x + 10, y - 8], [x - 18, y - 6], [x - 14, y + 16]], "#d9377f"); tri([[x + 10, y - 8], [x - 14, y + 16], [x + 8, y + 10]], "#ff5aa8"); r(x - 16, y + 13, 8, 2, "#fff0dc"); },
    },
    lychee: {
      fur: "#8a8078", dark: "#4c4540", light: "#cfc5b9", cream: "#e6ddd2", line: "#1d1a22",
      tail(p, x, y, up) { const { oval } = p; [[0, 0, 5.4], [-6, -3, 5.6], [-11, -8 - up, 5.6], [-13, -15 - up, 5.4], [-12, -22 - up, 5], [-8, -28 - up, 4.6], [-3, -31 - up, 3.6]].forEach(([a, b, n], i) => oval(x + a, y + b, n, n, i % 2 || i === 6 ? this.dark : this.fur)); },
      head(p, x, y, m, tier) {
        const { r, oval, tri, line } = p, G = this.fur, S = this.dark, L = this.light;
        tri([[x - 14, y], [x - 15, y - 22], [x - 2, y - 10]], G); tri([[x + 14, y], [x + 15, y - 22], [x + 2, y - 10]], G); tri([[x - 12, y - 5], [x - 13, y - 16], [x - 5, y - 10]], "#e8a9a4"); tri([[x + 12, y - 5], [x + 13, y - 16], [x + 5, y - 10]], "#e8a9a4"); r(x - 15, y - 23, 2, 4, S); r(x + 13, y - 23, 2, 4, S);
        oval(x, y, 15.6, 13, G); oval(x, y - 9, 9, 3, "#9c9289");
        [[-6, -13, 2, 6], [-2, -14, 4, 9], [4, -13, 2, 6]].forEach(([a, b, w, h]) => r(x + a, y + b, w, h, S));
        [[0], [4], [8]].forEach(([b]) => { r(x - 15, y + b, 5, 2, S); r(x + 11, y + b, 5, 2, S); });
        oval(x + 1, y + 7, 8, 5.4, L); oval(x + 1, y + 3, 3, 4, "#9c9289");
        faceOn(p, x + 1, y, m, { eyes: "#b9cf6a", dark: this.line, gap: 8, lid: G });
        tri([[x - 2, y + 3], [x + 4, y + 3], [x + 1, y + 6]], "#e58a9a");
        if (m === "hit" || m === "ko") oval(x + 1, y + 10, 2.8, 2.6, "#7a2238");
        else if (m === "eat") { r(x - 2, y + 8, 6, 3, "#5a1a2a"); r(x - 1, y + 9, 4, 2, "#ff8aa4"); }
        else if (m === "fierce") { r(x - 3, y + 8, 8, 3, "#5a1a2a"); r(x - 3, y + 8, 2, 2, "#fff"); r(x + 3, y + 8, 2, 2, "#fff"); }
        else if (m === "proud") { r(x - 3, y + 9, 8, 1, S); r(x + 5, y + 8, 1, 1, S); }
        else { r(x + 1, y + 6, 1, 2, S); line(x + 1, y + 8, x - 3, y + 9, 1, S); line(x + 1, y + 8, x + 5, y + 9, 1, S); }
        [[-20, 4, -11, 5], [-20, 9, -11, 8], [21, 4, 12, 5], [21, 9, 12, 8]].forEach(([a, b, c, d]) => line(x + a, y + b, x + c, y + d, 1, "#f4eee6"));
        if (m === "hit" || m === "ko") { r(x - 12, y + 4, 4, 2, "#ff8a94"); r(x + 10, y + 4, 4, 2, "#ff8a94"); }
        // Top hat and monocle, or bed head
        if (tier === 2) { r(x - 9, y - 14, 20, 3, "#2b2440"); r(x - 6, y - 27, 14, 14, "#2b2440"); r(x - 6, y - 17, 14, 3, "#c9284e"); r(x - 4, y - 26, 2, 8, "#5a4f78"); r(x - 9, y - 14, 20, 1, "#5a4f78"); }
        if (tier === 0) { line(x - 4, y - 12, x - 10, y - 19, 2, G); line(x, y - 13, x - 1, y - 21, 2, S); line(x + 5, y - 12, x + 9, y - 20, 2, G); oval(x - 11, y - 8, 4, 2, "#4fa64a"); r(x + 9, y - 8, 3, 2, "#fff0c2"); r(x + 10, y - 5, 2, 2, "#fff0c2"); }
      },
      chest(p, x, y, tier) { const { oval, r, tri } = p; r(x - 6, y - 3, 12, 2, "#ff8a1e"); if (tier > 1) { tri([[x, y], [x - 7, y - 4], [x - 7, y + 4]], "#c9284e"); tri([[x, y], [x + 7, y - 4], [x + 7, y + 4]], "#c9284e"); r(x - 1, y - 2, 3, 4, "#ff5a6e"); } else oval(x, y, 2.4, 2, "#ffd23f"); },
      cape() {},
    },
  };
  // Eyes for every mood: calm, proud (closed), fierce, hit, ko, eat, win
  function faceOn({ r }, x, y, m, o) {
    [-1, 1].forEach((s) => {
      const ex = Math.round(x + s * o.gap - 2), ey = Math.round(y - 4), D = o.dark;
      if (m === "proud" || m === "eat" || m === "win") { if (m === "proud") { r(ex - 1, ey + 3, 1, 1, D); r(ex, ey + 4, 5, 1, D); r(ex + 5, ey + 3, 1, 1, D); } else { r(ex - 1, ey + 4, 1, 1, D); r(ex, ey + 3, 1, 1, D); r(ex + 1, ey + 2, 3, 1, D); r(ex + 4, ey + 3, 1, 1, D); r(ex + 5, ey + 4, 1, 1, D); } return; }
      if (m === "hit") { for (let i = 0; i < 3; i++) { r(s < 0 ? ex + i * 2 - 1 : ex + 4 - i * 2, ey + 1 + i, 2, 1, D); r(s < 0 ? ex + i * 2 - 1 : ex + 4 - i * 2, ey + 5 - i, 2, 1, D); } return; }
      if (m === "ko") { r(ex, ey, 6, 7, "#ffffff"); r(ex + 2, ey + 2, 2, 3, D); return; }
      if (o.eyes === "button") { r(ex, ey + 1, 5, 5, D); r(ex + 1, ey, 3, 7, D); r(ex + 3, ey + 1, 2, 2, "#fff"); r(ex + 1, ey + 5, 1, 1, "#8a5a48"); if (m === "fierce") r(ex - 1, ey - 1, 7, 3, "#f2a95e"); }
      else { r(ex, ey + 1, 5, 5, o.eyes); r(ex + 1, ey, 3, 7, o.eyes); r(ex + 2, ey, 2, 7, D); r(ex + 1, ey + 1, 4, 5, D); r(ex + 1, ey + 1, 1, 5, o.eyes); r(ex + 3, ey + 1, 1, 2, "#fff"); r(ex - 1, ey - 1, 7, m === "fierce" ? 3 : 2, o.lid); r(ex - 1, ey + (m === "fierce" ? 2 : 1), 7, 1, D); }
    });
  }
  // pose: sit, ready (crouched, locked on), pounce, dizzy, trip, eat, hmph
  const PW = 92, PH = 92, PY = 88;                 // canvas size, and where the floor is on it
  function paintPet(id, pose) {
    const C = LOOKS[id];
    return pix(PW, PH, (p) => {
      const { g, r, oval, line } = p, limb = (a, b, c, d, e, f, col) => limbOn(g, a, b, c, d, e, f, col);
      const low = pose === "ready" ? 5 : 0, up = pose === "pounce" ? 8 : 0, cx = 46;
      const paw = (x, y) => { oval(x, y, 6, 4.6, C.cream); r(Math.round(x - 2), Math.round(y), 1, 3, C.dark); r(Math.round(x + 2), Math.round(y), 1, 3, C.dark); };
      C.tail(p, 20, PY - 22 - up, pose === "ready" ? 8 : 2);
      if (pose === "pounce") {
        limb(34, PY - 26, 6, 24, PY - 10, 4.4, C.dark); paw(23, PY - 9); limb(58, PY - 26, 6, 68, PY - 10, 4.4, C.fur); paw(69, PY - 9);
        oval(cx, PY - 32, 21, 18, C.fur); oval(cx, PY - 31, 11, 14, C.cream);
        limb(32, PY - 40, 5.6, 14, PY - 54, 4.4, C.fur); paw(12, PY - 56); limb(60, PY - 40, 5.6, 78, PY - 54, 4.4, C.fur); paw(80, PY - 56);
      } else {
        oval(cx, PY - 19 + low * 0.4, 23 + low * 0.5, 18 - low * 0.5, C.fur); oval(25, PY - 11, 10, 10, C.dark); oval(67, PY - 11, 10, 10, C.dark); oval(26, PY - 12, 9, 9, C.fur); oval(66, PY - 12, 9, 9, C.fur);
        oval(cx, PY - 19 + low * 0.4, 11, 15 - low * 0.5, C.cream);
        if (id === "lychee") [[-21, -24], [-21, -17], [16, -24], [16, -17]].forEach(([a, b]) => r(cx + a, PY + b, 6, 3, C.dark));
        paw(24, PY - 3); paw(68, PY - 3);
        if (pose === "eat") { limb(38, PY - 18, 5, 36, PY - 4, 4, C.fur); limb(54, PY - 18, 5, 56, PY - 4, 4, C.fur); paw(36, PY - 3); paw(56, PY - 3); }
        else if (pose === "dizzy") { limb(36, PY - 20, 5, 22, PY - 26, 4, C.fur); paw(20, PY - 27); limb(56, PY - 20, 5, 70, PY - 26, 4, C.fur); paw(72, PY - 27); }
        else { limb(39, PY - 20, 5, 39, PY - 5, 4.2, C.fur); limb(53, PY - 20, 5, 53, PY - 5, 4.2, C.fur); paw(39, PY - 3); paw(53, PY - 3); }
      }
      const mood = { sit: "calm", ready: "fierce", pounce: "fierce", dizzy: "hit", trip: "ko", eat: "eat", hmph: "proud" }[pose];
      const hy = PY - 50 + low * 1.6 - up * 0.8 + (pose === "eat" ? 10 : 0) + (pose === "hmph" ? -2 : 0);
      C.head(p, cx, hy, mood, 1);
      if (pose !== "eat") C.chest(p, cx, hy + 19, 1);
    });
  }
  const PET_IMG = {};
  ["peaches", "lychee"].forEach((id) => { PET_IMG[id] = {}; ["sit", "ready", "pounce", "dizzy", "trip", "eat", "hmph"].forEach((n) => { PET_IMG[id][n] = paintPet(id, n); }); });

  /* ---------- Bojjii the referee, in his stripes: [calm, happy, sneeze] ---------- */
  // One eye, 5 wide. style: "button" (all dark, only the shine moves), "round" (white with a pupil), or a color (cat eyes)
  function eye(r, x, y, look, mood, style, dark, lid) {
    if (mood === "hurt") { const L = look ? 0 : 1; for (let i = 0; i < 3; i++) { r(L ? x + 3 - i * 2 + 1 : x + i * 2 - 1, y + 1 + i, 2, 1, dark); r(L ? x + 3 - i * 2 + 1 : x + i * 2 - 1, y + 5 - i, 2, 1, dark); } return; }
    if (mood === "ko") { for (let i = 0; i < 5; i++) { r(x + i, y + i + 1, 1, 1, dark); r(x + 4 - i, y + i + 1, 1, 1, dark); } return; }
    if (mood === "happy") { r(x, y + 4, 1, 2, dark); r(x + 1, y + 3, 1, 1, dark); r(x + 2, y + 2, 2, 1, dark); r(x + 4, y + 3, 1, 1, dark); r(x + 5, y + 4, 1, 2, dark); return; }
    if (style === "button") { r(x, y + 1, 5, 5, dark); r(x + 1, y, 3, 7, dark); r(x + (look > 0 ? 3 : 0), y + 1, 2, 2, "#ffffff"); r(x + (look > 0 ? 1 : 3), y + 5, 1, 1, "#8a5a48"); }
    else {
      const white = style === "round" ? "#ffffff" : style;
      r(x, y + 1, 5, 5, white); r(x + 1, y, 3, 7, white);
      const px = look > 0 ? x + 2 : x; r(px, y + 1, 3, 5, dark); r(look > 0 ? px : px + 1, y, 2, 7, dark); r(px + 1, y + 1, 1, 2, "#ffffff");
    }
    if (mood === "glare") { r(x - 1, y - 1, 7, 4, lid); r(x - 1, y + 3, 7, 1, dark); }
  }
  // Both eyes: "hurt" squeezes them shut toward the nose, like > <
  function eyes(r, xl, xr, y, look, mood, style, dark, lid) {
    if (mood === "hurt") { eye(r, xl, y, 1, mood, style, dark, lid); eye(r, xr, y, 0, mood, style, dark, lid); }
    else { eye(r, xl, y, look, mood, style, dark, lid); eye(r, xr, y, look, mood, style, dark, lid); }
  }
  function bojHead({ r, oval, line, tri }, m, look) {
    const F = "#d9934a", D = "#b8763a", L = "#ecb873", K2 = "#5a3a26", C = "#f6e6cc", N = "#1d1418";
    tri([[10, 24], [6, 1], [23, 14]], K2); tri([[42, 24], [46, 1], [29, 14]], K2); tri([[12, 23], [10, 10], [21, 15]], F); tri([[40, 23], [42, 10], [31, 15]], F); tri([[13, 20], [11, 10], [18, 15]], "#f0b088"); tri([[39, 20], [41, 10], [34, 15]], "#f0b088");
    // Fluffy cheeks
    [[10, 29, 6], [42, 29, 6], [13, 35, 5.4], [39, 35, 5.4]].forEach(([x, y, n]) => oval(x, y, n, n, L)); [[8, 31], [42, 31], [12, 38], [38, 38]].forEach(([x, y]) => r(x, y, 2, 1, D));
    oval(26, 26, 17, 13.4, F); oval(26, 17, 10, 3.4, L); r(25, 14, 3, 6, D); oval(17, 21, 2.6, 1.6, "#f2cf9a"); oval(35, 21, 2.6, 1.6, "#f2cf9a");
    oval(26, 36, 9, 5, C);
    oval(26, 31, 9, 6.6, "#7a5038"); oval(26, 28, 5.4, 4.6, "#69432f");
    eyes(r, 14, 32, 22, look, m, "round", "#3a2016", F);
    if (m === "calm") { r(14, 21, 5, 1, K2); r(33, 21, 5, 1, K2); }
    oval(26, 28, 4, 2.8, N); r(24, 26, 3, 1, "#6a5a66");
    if (m === "hurt" || m === "ko") { oval(26, 35, 4, 2.6, "#7a2238"); r(24, 36, 4, 1, "#ff8aa4"); }
    else if (m === "glare") { r(22, 34, 8, 1, N); r(21, 33, 1, 1, N); r(30, 33, 1, 1, N); }
    else { r(26, 31, 1, 2, N); r(20, 32, 1, 1, N); r(21, 33, 5, 1, N); r(27, 33, 5, 1, N); r(32, 32, 1, 1, N); r(23, 34, 7, 5, "#ff8aa4"); r(24, 39, 5, 2, "#ff8aa4"); r(26, 34, 1, 5, "#e0607e"); }
  }
  const REF = ["calm", "happy", "hurt"].map((m) => pix(64, 84, (p) => {
    const { g, r, oval, line } = p, F = "#d9934a", D = "#b8763a", C = "#f6e6cc";
    [[10, 70, 6], [6, 64, 5.4], [5, 57, 4.4]].forEach(([x, y, n], i) => oval(x, y, n, n, i ? "#9a6234" : "#8a5230"));
    oval(32, 64, 20, 18, F); oval(15, 74, 9, 8, D); oval(49, 74, 9, 8, D); oval(16, 73, 8, 7, F); oval(48, 73, 8, 7, F);
    // Referee stripes
    oval(32, 62, 15, 16, "#fbf8ff"); for (let x = 19; x < 46; x += 6) { const h = Math.round(Math.sqrt(Math.max(0, 1 - ((x + 1 - 32) / 15) ** 2)) * 15); r(x, 62 - h, 3, h * 2, "#2b2440"); } oval(32, 48, 8, 4, C); r(28, 52, 9, 2, "#e8352e"); r(31, 54, 3, 4, "#ffd23f");
    limbOn(g, 25, 70, 4.4, 25, 79, 4, F); limbOn(g, 39, 70, 4.4, 39, 79, 4, D); oval(25, 81, 5, 2.8, C); oval(39, 81, 5, 2.8, C);
    g.translate(6, 2);
    bojHead(p, m, 1);
  }));

  /* ---------- Bits and bobs ---------- */
  const IMG = {
    crown: pix(26, 20, ({ r, oval, tri }) => { const Y = "#ffd23f", D = "#e0a012"; tri([[2, 18], [1, 5], [9, 15]], D); tri([[24, 18], [25, 5], [17, 15]], D); tri([[6, 17], [13, 1], [20, 17]], Y); r(2, 12, 22, 7, Y); r(2, 12, 22, 1, "#fff0a8"); r(2, 17, 22, 2, D); oval(2.5, 4, 2, 2, "#ff8cc6"); oval(24, 4, 2, 2, "#7cc6ff"); oval(13, 2, 2, 2, "#ff4d6d"); oval(13, 15, 2.2, 2, "#ff4d6d"); oval(7, 15, 1.6, 1.6, "#7cc6ff"); oval(19, 15, 1.6, 1.6, "#7de08a"); }),
    butterfly: pix(26, 22, ({ oval, r, line }) => { oval(6, 7, 6, 6, "#ff6fae"); oval(20, 7, 6, 6, "#ff6fae"); oval(7, 16, 4.6, 4.6, "#ff9ccc"); oval(19, 16, 4.6, 4.6, "#ff9ccc"); oval(6, 7, 3, 3, "#ffd23f"); oval(20, 7, 3, 3, "#ffd23f"); r(12, 5, 2, 14, INK); line(12, 5, 9, 0, 1, INK); line(13, 5, 16, 0, 1, INK); }),
    pancake: pix(34, 22, ({ oval, r }) => { oval(17, 15, 16, 6, "#a0643a"); oval(17, 13, 16, 6, "#e0b066"); oval(17, 11, 15.4, 5.4, "#c9863e"); oval(17, 10, 12, 4, "#d99a50"); oval(17, 9, 9, 3, "#a85a1e"); r(10, 11, 2, 6, "#a85a1e"); r(22, 11, 3, 7, "#a85a1e"); r(13, 4, 8, 5, "#ffe27a"); r(13, 4, 8, 2, "#fff6c2"); r(13, 8, 8, 1, "#e0b83a"); }),
    fly: pix(14, 11, ({ oval, r }) => { oval(4, 3, 3.6, 2.6, "#eef6ff"); oval(10, 3, 3.6, 2.6, "#dfeaf8"); oval(7, 7, 4.4, 3.4, "#2b2433"); r(3, 5, 2, 2, "#e8352e"); r(9, 5, 2, 2, "#e8352e"); r(5, 8, 4, 1, "#4a4358"); }),
    bowl: pix(100, 40, ({ oval, r }) => { oval(50, 26, 49, 13, "#8f7f70"); oval(50, 23, 49, 13, "#b9aa9c"); oval(50, 21, 47, 11.6, "#d8cbbd"); oval(50, 20, 43, 9.6, "#e6dbce"); [[28, "#bfe3f2", "#eaf8ff"], [72, "#8a4a24", "#b06a34"]].forEach(([x, c, l]) => { oval(x, 20, 18, 9, "#d9d2e6"); oval(x, 17, 18, 8, "#ffffff"); oval(x, 16, 14, 5.4, c); oval(x - 3, 15, 8, 2.6, l); }); [[62, 13], [66, 10], [71, 12], [76, 9], [81, 12], [68, 15], [74, 15], [79, 15]].forEach(([x, y], i) => oval(x, y, 3.4, 2.8, i % 2 ? "#c98344" : "#b06a34")); r(22, 14, 8, 1, "#fff"); r(48, 25, 4, 3, "#a8988a"); r(47, 22, 2, 2, "#a8988a"); r(49, 21, 2, 2, "#a8988a"); r(51, 22, 2, 2, "#a8988a"); }),
    paw: [0, 1].map((on) => pix(9, 9, ({ oval }) => { const c = on ? "#ffd23f" : "#4a3a72"; oval(4.5, 6, 3, 2.6, c); oval(1.6, 3.4, 1.3, 1.5, c); oval(4.5, 2, 1.3, 1.5, c); oval(7.4, 3.4, 1.3, 1.5, c); })),
  };

  const BOWL = { x: 160, y: 176 };
  const FLOOR_Y = 206;      // where the pets' paws touch the floor
  const PETS = {
    peaches: { name: "Peaches", home: 78, dir: 1, key: "a",
      lose: "Peaches does her sad hamster face." },
    lychee:  { name: "Lychee",  home: 242, dir: -1, key: "l",
      lose: "Lychee pretends he wasn't hungry anyway." },
  };
  const other = (p) => (p === "peaches" ? "lychee" : "peaches");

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
    beat: () => tone(90, 70, 0.1, "sine", 0.12),
    go: () => { tone(880, 0, 0.09, "square", 0.08); tone(1320, 0, 0.16, "square", 0.07, 0.07); },
    pounce: () => { noise(0.1, 0.18, 1500); tone(220, 660, 0.12, "triangle", 0.06); },
    bonk: () => tone(620, 110, 0.2, "square", 0.07),
    trip: () => tone(420, 120, 0.35, "sawtooth", 0.05),
    arf: () => { tone(560, 360, 0.08, "square", 0.07, 0.15); tone(600, 380, 0.09, "square", 0.07, 0.28); },
    mrrow: () => tone(620, 940, 0.3, "triangle", 0.08, 0.15),
    flutter: () => { tone(1400, 1700, 0.04, "triangle", 0.03); tone(1400, 1700, 0.04, "triangle", 0.03, 0.09); },
    boing: () => tone(280, 620, 0.16, "square", 0.04),
    achoo: () => { tone(520, 300, 0.12, "square", 0.04); noise(0.28, 0.22, 2500, 0.12); },
    bzz: () => tone(180, 210, 0.5, "sawtooth", 0.025),
    slow: () => [392, 330, 262].forEach((f, i) => tone(f, 0, 0.14, "triangle", 0.06, i * 0.13)),
    fanfare: () => [523, 659, 784, 1046, 784, 1046].forEach((f, i) => tone(f, 0, 0.14, "square", 0.05, i * 0.11)),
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
  let state = "menu";       // menu, intro, wait, go, result, over, paused
  let stateT = 0;           // ms spent in the current state
  let mode = null;          // "peaches" / "lychee" (1 player as that pet) or "two"
  let human = null, cpu = null;
  let score = { peaches: 0, lychee: 0 };
  let round = 0, waitMs = 0, goAt = 0, cpuReact = 0, cpuEarlyAt = null, beatT = 0, flashT = 0;
  let fakeouts = [], fx = [], stars = [];
  let result = null, fastest = {}, newBest = false;
  let best = parseFloat(store.get(BEST_KEY)) || 0;

  function setState(s) { state = s; stateT = 0; }

  function startMatch(m) {
    audio();
    mode = m;
    human = m === "two" ? null : m;
    cpu = human ? other(human) : null;
    score = { peaches: 0, lychee: 0 };
    fastest = { peaches: 0, lychee: 0 };
    round = 0;
    newBest = false;
    menu.hidden = true;
    overMenu.hidden = true;
    canvas.focus({ preventScroll: true });
    nextRound();
  }

  function showMenu() {
    setState("menu");
    overMenu.hidden = true;
    menu.hidden = false;
    menu.querySelector("button").focus({ preventScroll: true });
  }

  function nextRound() {
    round++;
    fx = [];
    stars = [];
    result = null;
    setState("intro");
  }

  function startWait() {
    waitMs = round === 1 ? rand(1500, 3000) : rand(1900, 5000);
    // Fake-outs (a butterfly, a tiny pancake, Bojjii sneezing...) start from round 2
    const count = round === 1 ? 0 : pick([0, 1, 1, 2]);
    fakeouts = [];
    for (let i = 0; i < count; i++) {
      const at = rand(500, waitMs - 600);
      if (at > 0 && fakeouts.every((f) => Math.abs(f.at - at) > 900)) {
        fakeouts.push({ at, type: pick(["butterfly", "pancake", "achoo", "fly"]), done: false });
      }
    }
    // The CPU falls for a fake-out now and then, too
    cpuEarlyAt = null;
    if (cpu) {
      const fooled = fakeouts.find(() => Math.random() < 0.08);
      if (fooled) cpuEarlyAt = fooled.at + rand(150, 300);
    }
    beatT = 0;
    setState("wait");
  }

  function startGo() {
    setState("go");
    goAt = performance.now();
    flashT = reduceMotion ? 0 : 90;
    // The CPU gets a little quicker each round
    if (cpu) cpuReact = rand(Math.max(240, 300 - round * 12), Math.max(360, 480 - round * 15));
    SFX.go();
  }

  // A pet pounces (pressed their button). Early = trip; after the "!" = first one wins.
  function press(pet, time) {
    if (state === "wait") {
      endRound({ type: "trip", loser: pet, winner: other(pet) });
    } else if (state === "go") {
      endRound({ type: "pounce", winner: pet, loser: other(pet), react: Math.max(0, time - goAt) });
    }
  }

  function endRound(r) {
    result = r;
    fx = [];
    if (r.winner) score[r.winner]++;
    if (r.type === "pounce") {
      SFX.pounce();
      setTimeout(SFX.bonk, 230);
      if (!fastest[r.winner] || r.react < fastest[r.winner]) fastest[r.winner] = r.react;
      if (r.winner === human && (!best || r.react < best)) {
        best = r.react;
        newBest = true;
        store.set(BEST_KEY, String(Math.round(best)));
      }
    } else if (r.type === "trip") {
      SFX.trip();
    } else {
      SFX.slow();
    }
    if (r.winner) (r.winner === "peaches" ? SFX.arf : SFX.mrrow)();
    setState("result");
  }

  function matchOver() {
    setState("over");
    SFX.fanfare();
    overMenu.hidden = false;
    document.getElementById("rematch").focus({ preventScroll: true });
    // High scores (arcade/scores.js): fastest pounce in a 1-player match, lowest time wins
    const fastestMs = human ? Math.round(fastest[human]) : 0;
    if (fastestMs && window.YvyScores) {
      setTimeout(() => {
        if (state !== "over") return;
        YvyScores.show({
          game: "bowl-brawl", score: fastestMs, better: "low", format: (ms) => `${secs(ms)}s`,
          onPlayAgain: () => startMatch(mode),
          onClose: () => document.getElementById("rematch").focus({ preventScroll: true }),
        });
      }, 1600);
    }
  }

  function pause() {
    if (state === "intro" || state === "wait" || state === "go") { setState("paused"); fx = []; }
  }
  function resume() {
    if (state !== "paused") return;
    round--;          // replay the round that got interrupted
    nextRound();
  }

  /* ---------- Update ---------- */
  function update(dt) {
    stateT += dt;
    if (flashT > 0) flashT -= dt;

    if (state === "intro" && stateT >= 1300) startWait();

    if (state === "wait") {
      beatT += dt;
      if (beatT >= 700) { beatT = 0; SFX.beat(); }
      fakeouts.forEach((f) => {
        if (!f.done && stateT >= f.at) {
          f.done = true;
          fx.push({ type: f.type, t: 0 });
          ({ butterfly: SFX.flutter, pancake: SFX.boing, achoo: SFX.achoo, fly: SFX.bzz })[f.type]();
        }
      });
      if (cpuEarlyAt !== null && stateT >= cpuEarlyAt) press(cpu, performance.now());
      else if (stateT >= waitMs) startGo();
    }

    if (state === "go") {
      if (cpu && performance.now() - goAt >= cpuReact) press(cpu, goAt + cpuReact);
      else if (!cpu && stateT >= 3000) endRound({ type: "slow" });
    }

    if (state === "result" && stateT >= 2000) {
      if (score.peaches >= WIN_SCORE || score.lychee >= WIN_SCORE) matchOver();
      else nextRound();
    }

    for (let i = fx.length - 1; i >= 0; i--) if ((fx[i].t += dt) > 1500) fx.splice(i, 1);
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

  // The kitchen never changes, so it's painted once and stamped down each frame
  const ROOM = (() => {
    const c = document.createElement("canvas");
    c.width = W; c.height = H;
    const g = c.getContext("2d");
    const R = (x, y, w, h, color) => { g.fillStyle = color; g.fillRect(x, y, w, h); };
    const heart = (x, y, col) => { R(x, y, 3, 2, col); R(x + 5, y, 3, 2, col); R(x - 1, y + 2, 10, 3, col); R(x, y + 5, 8, 2, col); R(x + 2, y + 7, 4, 1, col); R(x + 3, y + 8, 2, 1, col); };
    // Pale wall with a little paw-print wallpaper
    R(0, 0, W, 124, "#eaf0f4"); for (let y = 30; y < 110; y += 26) for (let x = 66 + ((y / 26) % 2 >= 1 ? 22 : 0); x < W; x += 44) { R(x, y + 2, 4, 3, "#dde5ec"); R(x - 1, y, 1, 2, "#dde5ec"); R(x + 1, y - 1, 2, 2, "#dde5ec"); R(x + 4, y, 1, 2, "#dde5ec"); }
    // The lavender fridge
    R(0, 18, 60, 108, "#e9cdf0"); R(0, 18, 60, 3, "#f8e6fb"); R(54, 18, 6, 108, "#c9a4d6"); R(0, 56, 60, 3, "#c9a4d6"); R(0, 59, 60, 1, "#f8e6fb"); R(46, 26, 4, 24, "#ffffff"); R(49, 26, 1, 24, "#b98ec8"); R(46, 66, 4, 34, "#ffffff"); R(49, 66, 1, 34, "#b98ec8");
    heart(10, 28, "#ff5a8a"); R(26, 30, 14, 16, "#ffffff"); R(29, 38, 8, 6, "#f2a95e"); R(29, 35, 3, 3, "#f2a95e"); R(34, 35, 3, 3, "#f2a95e"); R(26, 29, 14, 1, "#ffd23f"); R(10, 70, 18, 22, "#fff8e4"); R(13, 74, 12, 2, "#7cc6ff"); R(13, 79, 9, 2, "#ff8cc6"); R(13, 84, 11, 2, "#7cc85a"); R(17, 67, 4, 4, "#e8352e"); R(32, 74, 7, 7, "#ffd23f"); R(34, 81, 3, 9, "#7cc85a");
    // Counter and cupboards with a shelf of treats
    R(196, 74, 124, 50, "#ffffff"); R(192, 68, 128, 7, "#e8c9a0"); R(192, 74, 128, 2, "#c9a274"); for (let x = 200; x < 320; x += 40) { R(x, 80, 34, 40, "#f3eaf6"); R(x + 2, 82, 30, 36, "#fbf6fd"); R(x + 27, 96, 3, 7, "#c9a4d8"); }
    R(212, 48, 18, 20, "#cfeaf2"); R(212, 48, 4, 20, "#f0faff"); R(209, 44, 24, 5, "#ff8cc6"); [[217, 57], [223, 60], [219, 63]].forEach(([x, y]) => R(x, y, 4, 3, "#b06a34")); R(248, 54, 16, 14, "#7cc6ff"); [[246, 46, "#ff5a8a"], [254, 42, "#ffd23f"], [261, 47, "#c9b8f2"]].forEach(([x, y, col]) => { R(x + 2, y + 4, 1, 8, "#4fa64a"); R(x, y, 6, 6, col); R(x + 2, y + 2, 2, 2, "#fff6c2"); }); R(284, 52, 26, 16, "#e8604f"); R(289, 46, 16, 6, "#d94a3a"); R(284, 52, 26, 2, "#ff8a78");
    R(70, 70, 14, 20, "#f7f7fa"); R(70, 70, 14, 1, "#d6dae2"); [[74, 75], [79, 75], [74, 83], [79, 83]].forEach(([x, y]) => R(x, y, 2, 4, "#b7b9c4"));
    R(60, 115, 136, 9, "#ffffff"); R(60, 115, 136, 1, "#d6dae2"); R(60, 123, 136, 1, "#c9cbd6");
    // Brown floor tiles
    R(0, 124, W, H - 124, "#5f4a42");
    for (let y = 124, row = 0; y < H; y += 30, row++) for (let x = -30 + (row % 2) * 30; x < W; x += 60) {
      R(x + 1, y + 1, 58, 28, ["#6b5449", "#645046", "#705a4e"][(row * 2 + Math.abs(x) / 30) % 3]);
      R(x + 10, y + 8, 16, 1, "#7d665a"); R(x + 34, y + 20, 14, 1, "#594439"); R(x + 20, y + 23, 7, 1, "#7d665a");
      R(x, y, 60, 1, "#9b8a7e"); R(x, y, 1, 30, "#9b8a7e");
    }
    R(0, 124, W, 5, "rgba(43, 26, 82, .22)");
    return c;
  })();

  function drawBowl() {
    sprite(IMG.bowl, BOWL.x - 50, BOWL.y - 22, 1);
  }

  function drawBojjii(now) {
    const flagUp = state === "go" || (state === "result" && result && result.type === "pounce" && stateT < 900);
    const sneezing = fx.some((f) => f.type === "achoo" && f.t < 600);
    const bob = reduceMotion ? 0 : Math.round(Math.sin(now / 400));
    ctx.fillStyle = "rgba(43, 26, 82, .3)"; ctx.beginPath(); ctx.ellipse(160, 151, 24, 5, 0, 0, Math.PI * 2); ctx.fill();
    sprite(REF[sneezing ? 2 : flagUp ? 1 : 0], 128, 68 + bob + (sneezing ? 3 : 0), 1);
    // The flag: down, wobbling (sneeze fake-out) or up (GO!)
    const cloth = (x, y, w, h) => { for (let i = 0; i < w; i++) { const wave = reduceMotion ? 0 : Math.round(Math.sin(now / 90 + i / 3) * 1.4); ctx.fillStyle = i % 6 < 3 ? "#ff4d6d" : "#ff7a92"; ctx.fillRect(x + i, y + wave, 1, h); } };
    if (flagUp) { ctx.fillStyle = "#8a5a2b"; ctx.fillRect(190, 88, 3, 50); ctx.fillStyle = "#c98f5e"; ctx.fillRect(190, 88, 1, 50); ctx.fillStyle = "#ffd23f"; ctx.fillRect(189, 85, 5, 4); cloth(193, 90, 22, 15); ctx.fillStyle = "#f6e6cc"; ctx.fillRect(187, 124, 8, 6); }
    else { const lift = sneezing ? 8 : 0; for (let i = 0; i < 18; i++) { ctx.fillStyle = i % 2 ? "#8a5a2b" : "#a8714a"; ctx.fillRect(184 + i, Math.round(138 + i * (0.6 - lift * 0.09)), 2, 2); } cloth(198, Math.round(144 - lift * 1.4), 15, 10); ctx.fillStyle = "#f6e6cc"; ctx.fillRect(180, 134, 8, 6); }
    if (sneezing) text("ACHOO!", 160, 62, { size: 7, color: "#fff8e4" });
  }

  // Which painting fits the moment
  function poseName(key, pose) {
    const r = result;
    if (state === "over") return pose.crown ? "eat" : "hmph";
    if (state === "wait" || state === "go") return "ready";
    if (state === "result" && r) {
      if (r.type === "pounce") return key === r.winner ? (stateT < 320 ? "pounce" : "eat") : stateT > 230 ? "dizzy" : "ready";
      if (r.type === "trip") return key === r.loser ? "trip" : "hmph";
    }
    return "sit";
  }

  // Where each pet is and how it looks right now
  function petPose(key, now) {
    const pet = PETS[key];
    const pose = { x: pet.home, y: FLOOR_Y, rot: 0, squish: 1, crown: false, dizzy: false, mark: "" };
    const breathe = reduceMotion ? 0 : Math.round(Math.sin(now / 320 + pet.home));
    pose.y += breathe;
    if (state === "wait" || state === "go") pose.squish = 0.92; // crouched, ready to pounce
    const r = result;
    if ((state === "result" || state === "over") && r) {
      const t = state === "over" ? 9999 : stateT;
      if (r.type === "pounce") {
        if (key === r.winner) {
          const p = Math.min(1, t / 260);
          pose.x = lerp(pet.home, BOWL.x - pet.dir * 40, p);
          pose.y = FLOOR_Y - Math.sin(Math.PI * p) * 46 - 6;
        } else if (t > 230) {
          pose.dizzy = true;
          pose.squish = 0.8;
          pose.x = pet.home + pet.dir * -6;
        }
      } else if (r.type === "trip") {
        if (key === r.loser) {
          pose.rot = pet.dir * Math.min(1, t / 200) * (Math.PI / 2);
          pose.mark = "?!";
        } else if (!reduceMotion) {
          pose.y -= Math.abs(Math.sin(t / 110)) * 8;
        }
      }
    }
    if (state === "over") {
      const champ = score.peaches >= WIN_SCORE ? "peaches" : "lychee";
      pose.rot = 0;
      pose.mark = "";
      if (key === champ) {
        pose.x = BOWL.x - pet.dir * 40;
        pose.y = FLOOR_Y - 6 + (reduceMotion ? 0 : Math.round(Math.abs(Math.sin(now / 180)) * 2)); // nom nom
        pose.crown = true;
        pose.dizzy = false;
        pose.squish = 1;
      } else {
        pose.x = pet.home;
        pose.dizzy = false;
        pose.squish = 0.9;
        pose.mark = "hmph";
      }
    }
    return pose;
  }

  function drawPet(key, now) {
    const pose = petPose(key, now);
    const squish = pose.squish < 1 && state !== "result" && state !== "over" ? 1 : pose.squish;   // crouching is its own painting
    const img = PET_IMG[key][poseName(key, pose)], h = 74 * squish;
    ctx.fillStyle = "rgba(43, 26, 82, .3)";
    ctx.beginPath(); ctx.ellipse(Math.round(pose.x), FLOOR_Y + 1, 30, 6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.save();
    ctx.translate(Math.round(pose.x), Math.round(pose.y));
    ctx.rotate(pose.rot);
    ctx.scale(PETS[key].dir, 1);                       // they face each other
    ctx.drawImage(img, -PW / 2, -PY * squish, PW, PH * squish);
    ctx.restore();
    const top = pose.y - h;
    if (pose.crown) sprite(IMG.crown, pose.x - 13, top - 4, 1);
    if (pose.dizzy) {
      const spin = reduceMotion ? 0 : now / 160;
      ctx.fillStyle = "#ffd23f";
      for (let i = 0; i < 3; i++) {
        const a = spin + (i * Math.PI * 2) / 3;
        const sx = pose.x + Math.cos(a) * 18, sy = top - 4 + Math.sin(a) * 4;
        ctx.fillRect(sx - 1, sy - 3, 2, 6); ctx.fillRect(sx - 3, sy - 1, 6, 2);
      }
    }
    if (pose.mark) text(pose.mark, pose.x + (pose.rot ? PETS[key].dir * 18 : 0), (pose.rot ? pose.y - 40 : top - 8), { size: 8, color: "#fff8e4" });
    // Who's who: "YOU" in 1 player, the key to press in 2 players
    if (state === "intro" || state === "wait" || state === "go") {
      const label = mode === "two" ? `[${PETS[key].key.toUpperCase()}]` : key === human ? "YOU" : "CPU";
      text(label, pose.x, FLOOR_Y + 14, { size: 7, color: key === human || mode === "two" ? "#ffd23f" : "#c9cbd6" });
    }
  }

  function drawFx(now) {
    fx.forEach((f) => {
      const p = f.t / 1500;
      if (f.type === "butterfly") {
        const x = lerp(-10, W + 10, p), y = 92 + Math.sin(f.t / 90) * 10;
        const flap = Math.abs(Math.sin(f.t / 50));
        const b = IMG.butterfly;
        const bw = b.width * Math.max(0.35, flap);
        ctx.drawImage(b, Math.round(x - bw / 2), Math.round(y), bw, b.height);
      } else if (f.type === "pancake") {
        const x = lerp(W + 16, -16, p), y = 80 + Math.sin(f.t / 160) * 6;
        sprite(IMG.pancake, x - 17, y - 11, 1);
        if (f.t < 900) text("tiny pancake!", x, y - 18, { size: 5, color: "#fff8e4" });
      } else if (f.type === "fly") {
        const x = 160 + Math.sin(f.t / 70) * 60 + Math.sin(f.t / 23) * 6;
        const y = 150 + Math.cos(f.t / 110) * 20;
        sprite(IMG.fly, x - 7, y - 5, 1);
        if (f.t < 800) text("bzz", x + 10, y - 8, { size: 5, color: "#fff8e4" });
      }
    });
  }

  function drawHud() {
    ctx.fillStyle = "rgba(43, 26, 82, .88)";
    ctx.fillRect(0, 0, W, 18);
    ctx.fillStyle = "#ffa31a";
    ctx.fillRect(0, 18, W, 2);
    text("PEACHES", 6, 10, { align: "left", outline: false, color: "#eeaa55" });
    text("LYCHEE", W - 6, 10, { align: "right", outline: false, color: "#c4bfc7" });
    // Paw pips: rounds won
    for (let i = 0; i < WIN_SCORE; i++) {
      sprite(IMG.paw[i < score.peaches ? 1 : 0], 64 + i * 11, 5, 1);
      sprite(IMG.paw[i < score.lychee ? 1 : 0], W - 73 - i * 11, 5, 1);
    }
    if (state !== "menu" && state !== "over") text(`ROUND ${round}`, W / 2, 10, { size: 6, outline: false, color: "#fff8e4" });
  }

  function drawMenu() {
    panel(30, 16, 260, 102);
    text("Bowl Brawl", W / 2, 39, { font: "logo", size: 38, color: "#ffa31a", outline: "#2b1a52", ow: 5 });
    text("PEACHES vs. LYCHEE", W / 2, 62, { size: 8, color: "#ff5a3c", outline: false });
    text("Wait for Bojjii's flag, then POUNCE!", W / 2, 79, { size: 6, color: "#2b1a52", outline: false });
    text("Too early and you trip. First to 3!", W / 2, 91, { size: 6, color: "#2b1a52", outline: false });
    text(best ? `YOUR FASTEST POUNCE ${secs(best)}s` : "Pick your pet, or play with a friend:", W / 2, 106, { size: 5, color: "#7d5ad4", outline: false });
  }

  function drawCenterText() {
    if (state === "intro") {
      text(`Round ${round}`, W / 2, 50, { font: "logo", size: 34, color: "#ffd23f", outline: "#2b1a52", ow: 5 });
      text(round === 1 ? "Wait for the flag..." : "Watch out for fake-outs!", W / 2, 70, { size: 6, color: "#fff8e4" });
    } else if (state === "go") {
      text("!", 160, 50, { font: "logo", size: 50, color: "#ffd23f", outline: "#2b1a52", ow: 6 });
    } else if (state === "result" && result) {
      const r = result;
      if (r.type === "pounce") {
        text(`${PETS[r.winner].name} pounces!`, W / 2, 46, { font: "logo", size: 26, color: "#ffd23f", outline: "#2b1a52", ow: 5 });
        text(`${secs(r.react)} SEC`, W / 2, 66, { size: 8, color: "#fff8e4" });
      } else if (r.type === "trip") {
        text("Too early!", W / 2, 46, { font: "logo", size: 28, color: "#ff6b6b", outline: "#2b1a52", ow: 5 });
        text(`${PETS[r.loser].name} tripped over ${r.loser === "lychee" ? "his" : "her"} paws!`, W / 2, 66, { size: 6, color: "#fff8e4" });
      } else {
        text("Too slow!", W / 2, 46, { font: "logo", size: 28, color: "#ff6b6b", outline: "#2b1a52", ow: 5 });
        text("Bojjii ate the kibble. Again!", W / 2, 66, { size: 6, color: "#fff8e4" });
      }
    } else if (state === "paused") {
      ctx.fillStyle = "rgba(43, 26, 82, .55)";
      ctx.fillRect(0, 20, W, H - 20);
      text("Paused", W / 2, H / 2 - 12, { font: "logo", size: 40, color: "#fff8e4", outline: "#2b1a52", ow: 6 });
      text("CLICK OR SPACE TO REPLAY THE ROUND", W / 2, H / 2 + 22, { size: 6 });
    }
  }

  function drawOver() {
    const champ = score.peaches >= WIN_SCORE ? "peaches" : "lychee";
    const loser = other(champ);
    panel(26, 14, 268, 114);
    const headline = mode === "two" || champ === human ? `${PETS[champ].name} wins the bowl!` : `${PETS[champ].name} wins... this time.`;
    text(headline, W / 2, 34, { font: "logo", size: 24, color: "#ffa31a", outline: "#2b1a52", ow: 5 });
    text(`${score[champ]} - ${score[loser]}`, W / 2, 55, { size: 10, color: "#2b1a52", outline: false });
    text(PETS[loser].lose, W / 2, 70, { size: 5, color: "#7d5ad4", outline: false });
    if (newBest) text(`NEW PERSONAL BEST ${secs(best)}s!`, W / 2, 84, { size: 6, color: "#ff5a3c", outline: false });
    else if (fastest[champ]) text(`FASTEST POUNCE ${secs(fastest[champ])}s`, W / 2, 84, { size: 6, color: "#2b1a52", outline: false });
  }

  function draw(now) {
    ctx.setTransform(K, 0, 0, K, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(ROOM, 0, 0, W, H);
    drawBojjii(now);
    drawBowl();
    drawFx(now);
    drawPet("peaches", now);
    drawPet("lychee", now);
    drawHud();
    if (state === "menu") drawMenu();
    else if (state === "over") drawOver();
    else drawCenterText();
    if (flashT > 0) {
      ctx.fillStyle = `rgba(255, 255, 255, ${flashT / 90 * 0.6})`;
      ctx.fillRect(0, 0, W, H);
    }
  }

  /* ---------- Input ---------- */
  menu.addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-mode]");
    if (btn) startMatch(btn.dataset.mode);
  });
  document.getElementById("rematch").addEventListener("click", () => startMatch(mode));
  document.getElementById("toMenu").addEventListener("click", showMenu);

  canvas.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    canvas.focus({ preventScroll: true });
    if (state === "paused") { resume(); return; }
    if (mode === "two") {
      const rect = canvas.getBoundingClientRect();
      press(e.clientX - rect.left < rect.width / 2 ? "peaches" : "lychee", e.timeStamp);
    } else if (human) {
      press(human, e.timeStamp);
    }
  });

  window.addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.key === "Tab" || e.key === "Shift") return;
    if (window.YvyScores && YvyScores.isOpen()) return; // typing initials
    if (e.target.tagName === "BUTTON" && (e.key === " " || e.key === "Enter")) return; // let buttons work
    const key = e.key.toLowerCase();
    if (key === "m") { setMuted(!muted); return; }
    if (key === "escape") {
      if (state === "intro" || state === "wait" || state === "go") pause();
      else if (embedded) { try { window.parent.postMessage({ yvyArcade: "close" }, location.origin); } catch (err) { /* ignore */ } }
      return;
    }
    if (key === "p") { state === "paused" ? resume() : pause(); return; }
    if (state === "menu" && "123".includes(key)) { startMatch(["peaches", "lychee", "two"][+key - 1]); return; }
    if (state === "paused" && (key === " " || key === "enter")) { e.preventDefault(); resume(); return; }
    if (e.repeat) return;
    if (mode === "two") {
      if (key === "a") press("peaches", e.timeStamp);
      else if (key === "l") press("lychee", e.timeStamp);
    } else if (human && state !== "menu" && state !== "over") {
      e.preventDefault();
      press(human, e.timeStamp);
    }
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
  if (!embedded) menu.querySelector("button").focus({ preventScroll: true });
})();
