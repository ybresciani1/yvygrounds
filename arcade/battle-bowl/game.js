/*
 * 🎩 Battle for the Bowl: a YvyGrounds arcade game, the big one.
 * Peaches vs. Lychee, one bowl, five meals. Nobody gets hurt: you win by
 * making your rival run out of dignity. Boop them, toss things at them, pose
 * magnificently (a pose struck at just the right moment is an UNBOTHERED),
 * and fill up at the bowl for a grand finale. One player or two.
 *
 * Plain canvas, no libraries. Everything is drawn on a 320x240 "pixel" grid
 * and scaled up K times so it stays crisp.
 */
(function () {
  "use strict";

  const W = 320, H = 240, K = 3;
  const FLOOR = 198;
  const BEST_KEY = "yvy-battlebowl-best";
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
  const padBoop = document.getElementById("padBoop");
  const padPose = document.getElementById("padPose");
  const padSuper = document.getElementById("padSuper");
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
  /* ---------- The judges, and the family dog ---------- */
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
  /* ---------- The rivals (facing right). Every pose comes in three states of dress: 2 fully dignified, 1 a bit rumpled, 0 a mess ---------- */
  const CW = 96, CH = 92, GY = 88;                 // canvas size, and where the floor is on it
  const POSES = ["idle0", "idle1", "walk0", "walk1", "jump", "boop", "pose", "hit", "eat", "toss", "super", "ko", "win"];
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
        if (tier > 0 && m !== "hit" && m !== "ko") { for (let a = 0; a < 24; a++) { const t = (a / 24) * Math.PI * 2; r(Math.round(x + 8.5 + Math.cos(t) * 6), Math.round(y - 1 + Math.sin(t) * 6), 1, 1, "#ffd23f"); } line(x + 14, y + 2, x + 13, y + 13, 1, "#ffd23f"); }
        if (tier === 0) { line(x - 4, y - 12, x - 10, y - 19, 2, G); line(x, y - 13, x - 1, y - 21, 2, S); line(x + 5, y - 12, x + 9, y - 20, 2, G); oval(x - 11, y - 8, 4, 2, "#4fa64a"); r(x + 9, y - 8, 3, 2, "#fff0c2"); r(x + 10, y - 5, 2, 2, "#fff0c2"); }
      },
      chest(p, x, y, tier) { const { oval, r, tri } = p; r(x - 6, y - 3, 12, 2, "#ff8a1e"); if (tier > 0) { tri([[x, y], [x - 7, y - 4], [x - 7, y + 4]], "#c9284e"); tri([[x, y], [x + 7, y - 4], [x + 7, y + 4]], "#c9284e"); r(x - 1, y - 2, 3, 4, "#ff5a6e"); } else oval(x, y, 2.4, 2, "#ffd23f"); },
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
  function paintPet(id, pose, tier) {
    const C = LOOKS[id];
    return pix(CW, CH, (p) => {
      const { g, r, oval } = p, limb = (a, b, c, d, e, f, col) => limbOn(g, a, b, c, d, e, f, col);
      const leg = (x0, x1, far, lift) => { limb(x0, GY - 20, 5, x1, GY - 6 - (lift || 0), 3.6, far ? C.dark : C.fur); r(Math.round(x1 - 4), GY - 5 - (lift || 0), 9, 5, far ? C.light : C.cream); r(Math.round(x1 + 1), GY - 3 - (lift || 0), 1, 3, C.dark); r(Math.round(x1 - 2), GY - 3 - (lift || 0), 1, 3, C.dark); };
      const stripes = (x, y) => { if (id === "lychee") [[-10], [-3], [4]].forEach(([a]) => { r(x + a, y - 11, 3, 8, C.dark); r(x + a + 1, y - 5, 3, 4, C.dark); }); };
      const paw = (x, y) => { oval(x, y, 5, 4.4, C.cream); r(Math.round(x + 2), Math.round(y - 2), 1, 3, C.dark); r(Math.round(x + 2), Math.round(y + 1), 1, 2, C.dark); };
      if (pose === "ko") {
        // Flat on the floor, paws over eyes
        C.tail(p, 16, GY - 10, -8);
        oval(38, GY - 11, 24, 11, C.fur); oval(38, GY - 6, 20, 5, C.light); stripes(34, GY - 10);
        C.head(p, 66, GY - 17, "ko", 0); limb(54, GY - 6, 5, 62, GY - 16, 4, C.dark); limb(66, GY - 5, 5, 74, GY - 16, 4, C.fur); paw(63, GY - 19); paw(76, GY - 19);
        return;
      }
      if (pose === "pose" || pose === "super" || pose === "win") {
        // Sitting tall, chest out, nose up
        const up = pose === "super" ? 4 : 0;
        C.tail(p, 24, GY - 14, 6); C.cape(p, 40, GY - 38 - up, tier);
        oval(38, GY - 15, 19, 15, C.fur); oval(30, GY - 10, 12, 9, C.dark); oval(31, GY - 11, 11, 8, C.fur);
        limb(40, GY - 20, 14, 46, GY - 40 - up, 10, C.fur); stripes(34, GY - 22); oval(50, GY - 30 - up, 9, 13, C.cream);
        if (pose === "win") { limb(40, GY - 34, 5, 28, GY - 52, 4, C.dark); paw(26, GY - 55); limb(56, GY - 34, 5, 70, GY - 50, 4, C.fur); paw(72, GY - 53); leg(50, 50); }
        else if (pose === "super") { limb(54, GY - 34, 5, 72, GY - 46, 4, C.fur); paw(74, GY - 48); leg(46, 46, true); }
        else { leg(44, 46, true); leg(54, 56); }
        r(20, GY - 5, 18, 5, C.cream);
        C.head(p, 54, GY - 56 - up, pose === "super" ? "fierce" : pose === "win" ? "win" : "proud", tier); C.chest(p, 54, GY - 40 - up, tier);
        return;
      }
      const f1 = pose === "idle1" ? 1 : 0, jump = pose === "jump", hit = pose === "hit", eat = pose === "eat", boop = pose === "boop", toss = pose === "toss";
      const by = GY - 30 + f1 - (jump ? 6 : 0), hx = 62 + (hit ? -8 : eat ? 12 : boop ? 4 : 0), hy = by - 18 + (hit ? -4 : eat ? 22 : 0) + (f1 ? 1 : 0);
      C.tail(p, 18, by - 2, jump || hit ? 6 : f1);
      C.cape(p, 44, by - 6, tier);
      // Legs
      if (jump) { limb(26, by + 6, 5, 18, by + 16, 3.6, C.dark); paw(18, by + 18); limb(32, by + 6, 5, 27, by + 18, 3.6, C.fur); paw(27, by + 20); limb(52, by + 4, 5, 62, by + 12, 3.6, C.dark); paw(64, by + 13); limb(56, by + 4, 5, 70, by + 6, 3.6, C.fur); paw(73, by + 6); }
      else if (pose === "walk0") { leg(24, 17, true); leg(52, 60, true); leg(30, 36); leg(58, 50, false, 2); }
      else if (pose === "walk1") { leg(24, 30, true, 2); leg(52, 46, true); leg(30, 24); leg(58, 66); }
      else if (hit) { leg(24, 18, true); leg(50, 44, true, 3); leg(30, 28); leg(56, 60, false, 8); }
      else if (boop || toss) { leg(24, 18, true); leg(52, 46, true); leg(30, 28); }
      else { leg(24, 22, true); leg(52, 50, true); leg(31, 31); leg(58, 59); }
      oval(40, by, 23, 14, C.fur); oval(40, by - 8, 14, 4, C.light === "#ffd9a8" ? "#f8bb78" : "#9c9289"); oval(38, by + 9, 16, 4, C.dark === "#4c4540" ? C.light : C.dark); stripes(36, by);
      limb(56, by - 2, 12, hx - 2, hy + 8, 9, C.fur); oval(62 + (hit ? -6 : 0), by + 2, 8, 11, C.cream);
      if (boop) { limb(56, by + 4, 5, 82, by - 4, 4, C.fur); paw(86, by - 5); }
      if (toss) { limb(56, by, 5, 74, by - 22, 4, C.fur); paw(76, by - 25); }
      C.head(p, hx, hy, hit ? "hit" : eat ? "eat" : boop || toss ? "fierce" : "calm", tier);
      if (!eat) C.chest(p, hx - 1, hy + 18, tier);
    });
  }
  const ART = {};
  ["peaches", "lychee"].forEach((id) => { ART[id] = [0, 1, 2].map((tier) => { const o = {}; POSES.forEach((n) => { o[n] = paintPet(id, n, tier); }); return o; }); });

  /* ---------- Props ---------- */
  const IMG = {
    bowl: pix(56, 36, ({ r, oval, tri }) => { oval(28, 33, 26, 3, "rgba(43, 26, 82, .35)"); r(4, 14, 48, 12, "#ffd23f"); oval(28, 26, 22, 7, "#e0a012"); r(6, 24, 44, 4, "#e0a012"); oval(28, 14, 25, 6, "#fff0a8"); oval(28, 14, 22, 4.6, "#8a4a24"); [[12, 11], [18, 8], [24, 10], [30, 7], [36, 9], [42, 11], [21, 13], [33, 13]].forEach(([x, y], i) => oval(x, y, 4, 3.2, i % 2 ? "#c98344" : "#b06a34")); [[28, 4], [22, 6]].forEach(([x, y]) => oval(x, y, 3.4, 3, "#e2a860")); r(10, 17, 4, 6, "#fff6c2"); oval(28, 22, 5, 3.6, "#b0562a"); [[23, 18], [27, 17], [31, 18]].forEach(([x, y]) => r(x, y, 2, 2, "#b0562a")); }),
    cucumber: pix(34, 14, ({ oval, r }) => { oval(17, 7, 16, 6, "#1f4a24"); oval(17, 6.4, 15, 5.2, "#2f6b34"); oval(17, 5, 12, 3, "#4a9450"); [[6, 4], [12, 3], [19, 3], [26, 5], [9, 8], [21, 8]].forEach(([x, y]) => r(x, y, 3, 1, "#8cc880")); }),
    bow: pix(26, 18, ({ tri, oval, r }) => { tri([[13, 9], [0, 0], [2, 17]], "#ff5aa8"); tri([[13, 9], [25, 0], [23, 17]], "#ff5aa8"); tri([[12, 9], [3, 3], [4, 14]], "#ff9ccc"); tri([[14, 9], [22, 3], [21, 14]], "#ff9ccc"); oval(13, 9, 3.6, 3.6, "#ffd23f"); }),
    sock: pix(22, 26, ({ r, oval }) => { r(4, 1, 10, 16, "#7cc6ff"); r(4, 1, 10, 4, "#ffffff"); oval(13, 19, 8, 6, "#7cc6ff"); r(4, 13, 10, 8, "#7cc6ff"); r(4, 8, 10, 2, "#ff8cc6"); r(4, 12, 10, 2, "#ff8cc6"); oval(18, 20, 3.4, 4, "#ffd23f"); r(5, 5, 2, 12, "#b8e0ff"); }),
    squeaky: pix(26, 20, ({ oval, r, tri }) => { oval(12, 13, 10, 6.4, "#ffd23f"); oval(18, 7, 6, 5.6, "#ffd23f"); tri([[22, 7], [26, 10], [21, 11]], "#ff8a1e"); tri([[4, 12], [0, 5], [8, 9]], "#ffe27a"); r(18, 5, 2, 3, INK); oval(11, 12, 5, 3, "#e0a82a"); }),
    feather: pix(24, 24, ({ line, oval, r }) => { line(2, 22, 12, 12, 2, "#a8714a"); oval(16, 8, 7, 4, "#c9b8f2"); oval(19, 5, 5, 4, "#ff8cc6"); oval(13, 11, 4, 3, "#7cc6ff"); line(12, 12, 21, 3, 1, "#fff8e4"); }),
  };
  // What each toy does to each pet: dignity lost, what they say, and an extra effect
  const TOYS = {
    cucumber: { peaches: [7, "a cucumber?"], lychee: [12, "CUCUMBER!!", "leap"] },
    bow: { peaches: [-6, "FOR ME?!"], lychee: [7, "TAKE IT OFF", "bow"] },
    sock: { peaches: [9, "WHO TURNED OFF THE...", "sock"], lychee: [9, "I CANNOT SEE", "sock"] },
    squeaky: { peaches: [10, "SQUEAKY!!", "spin"], lychee: [7, "unacceptable"] },
    feather: { peaches: [7, "achoo!"], lychee: [8, "MUST... SWAT...", "spin"] },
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
    step: () => tone(160, 130, 0.03, "triangle", 0.015),
    jump: () => tone(300, 560, 0.12, "triangle", 0.05),
    swing: () => noise(0.06, 0.05, 2400),
    boop: () => { tone(620, 820, 0.07, "square", 0.05); tone(300, 220, 0.08, "triangle", 0.06, 0.03); },
    big: () => { noise(0.12, 0.14, 1000); tone(240, 110, 0.18, "triangle", 0.09); },
    pose: () => [659, 988].forEach((f, i) => tone(f, 0, 0.12, "triangle", 0.05, i * 0.08)),
    unbothered: () => [784, 1175, 1568].forEach((f, i) => tone(f, 0, 0.12, "square", 0.045, i * 0.06)),
    nom: () => { noise(0.04, 0.06, 2000); tone(rand(300, 420), 360, 0.05, "square", 0.025); },
    grab: () => tone(520, 700, 0.06, "square", 0.03),
    toss: () => tone(420, 760, 0.12, "triangle", 0.05),
    full: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0, 0.08, "square", 0.04, i * 0.05)),
    super: () => [392, 523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0, 0.14, "square", 0.045, i * 0.07)),
    meow: () => { tone(620, 880, 0.14, "sawtooth", 0.035); tone(880, 520, 0.22, "sawtooth", 0.035, 0.14); },
    yap: () => { tone(900, 1300, 0.06, "square", 0.04); tone(1000, 1400, 0.07, "square", 0.04, 0.1); },
    woof: () => tone(260, 140, 0.14, "sawtooth", 0.07),
    bell: () => [1047, 1047, 1319].forEach((f, i) => tone(f, 0, 0.2, "triangle", 0.06, i * 0.16)),
    win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0, 0.12, "square", 0.05, i * 0.09)),
    lose: () => [392, 370, 349, 294].forEach((f, i) => tone(f, i === 3 ? 200 : 0, i === 3 ? 0.5 : 0.18, "triangle", 0.08, i * 0.2)),
    talk: () => tone(rand(420, 560), 0, 0.03, "square", 0.015),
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
  /* ---------- Meals ---------- */
  const PETS = { peaches: { name: "Peaches", color: "#ffb46b", sup: "OUTFIT REVEAL" }, lychee: { name: "Lychee", color: "#c9beb2", sup: "WITHERING STARE" } };
  const rivalOf = (n) => (n === "peaches" ? "lychee" : "peaches");
  const MEALS = [
    { name: "Breakfast", room: "Sunny Kitchen", talk: { peaches: "That bowl has my name on it. I can't read, but still.", lychee: "I have been awake for nine minutes. Leave." } },
    { name: "Second Breakfast", room: "The Living Room", talk: { peaches: "I dressed for this. You clearly did not.", lychee: "You already ate. I watched you. I judged you." } },
    { name: "Lunch", room: "The Patio", talk: { peaches: "Everyone's watching! Be embarrassed! Hehe!", lychee: "The chickens are on my side. Ask them." } },
    { name: "Dinner", room: "The Fancy Dining Room", talk: { peaches: "Candlelight is my best light.", lychee: "Do not chew with your mouth open at me." } },
    { name: "Midnight Snack", room: "The Dark Kitchen", talk: { peaches: "Shhh! If Yvy wakes up, act natural.", lychee: "I can see in the dark. You are ridiculous in it, too." } },
  ];
  const RANKS = [
    [0, "Sniffed the Bowl"], [800, "Crumb Collector"], [2200, "Table Manners"], [4500, "Person of Poise"],
    [8000, "Utterly Unbothered"], [13000, "Duke of Dinner"], [20000, "Supreme Dignitary"],
  ];
  const ROUND_MS = 60000;
  let state = "title";          // title, talk, ready, play, end, champ, paused, over
  let pausedFrom = "play", pausedT = 0, stateT = 0;
  let mode = "peaches", meal = 0, loop = 0, score = 0, timeLeft = ROUND_MS, result = null, wins = { peaches: 0, lychee: 0 };
  let best = parseInt(store.get(BEST_KEY), 10) || 0, newBest = false, quip = "";
  let stats = { unbothered: 0, tossed: 0, supers: 0, interrupted: 0, meals: 0 };
  let shakeT = 0, toyT = 0, dogT = 0, spotT = 0, spot = null, judgeT = 0, judge = [0, 0], slowT = 0, bob = null;
  const F = {}, toys = [], shots = [], bits = [], popups = [];
  const blank = () => ({ l: 0, r: 0, u: 0, d: 0, boop: 0, pose: 0, sup: 0 });
  const keysA = blank(), keysB = blank();
  const drag = { on: false, x: 0, y: 0 };

  const playing = () => ["talk", "ready", "play", "end", "champ"].includes(state);
  function setState(s) {
    state = s;
    stateT = 0;
    const on = playing();
    pad.hidden = !(on && touch);
    pauseBtn.hidden = !on;
    if (!on) releaseAll();
  }
  const human = (n) => mode === "two" || mode === n;
  const level = () => loop * 5 + meal;
  function skill() { return clamp(0.05 + level() * 0.12, 0, 1); }
  const rankFor = (s) => RANKS.filter((r) => s >= r[0]).pop()[1];
  const tierOf = (f) => (f.dig > 62 ? 2 : f.dig > 28 ? 1 : 0);

  function startGame(who) {
    audio();
    mode = who;
    meal = 0; loop = 0; score = 0; newBest = false;
    wins = { peaches: 0, lychee: 0 };
    stats = { unbothered: 0, tossed: 0, supers: 0, interrupted: 0, meals: 0 };
    menu.hidden = true;
    overMenu.hidden = true;
    canvas.focus({ preventScroll: true });
    startMeal();
  }
  function startMeal() {
    ["peaches", "lychee"].forEach((n) => {
      F[n] = { n, x: n === "peaches" ? 70 : 250, y: 0, vx: 0, vy: 0, face: n === "peaches" ? 1 : -1, st: "idle", t: 0, dig: 100, show: 100, snack: 20, hold: null, did: false, stun: 0, safe: 0, hits: 0, hitT: 0, bow: 0, sock: 0, spin: 0, lastPose: 999, walk: 0, think: 0, plan: null, full: false, quipT: 0, want: blank(), was: blank() };
    });
    toys.length = shots.length = bits.length = popups.length = 0;
    bob = null;
    timeLeft = ROUND_MS;
    toyT = 2600; dogT = level() >= 1 ? rand(13000, 18000) : 1e9; spotT = 0; judgeT = 0; slowT = 0;
    result = null;
    setState("talk");
  }
  const talkLines = () => { const first = mode === "two" ? "peaches" : rivalOf(mode); return [first, MEALS[meal].talk[first]]; };

  /* ---------- Dignity ---------- */
  function lose(f, n, why, big) {
    if (state !== "play" || f.safe > 0) return false;
    const before = tierOf(f);
    f.dig = clamp(f.dig - n, 0, 100);
    if (n < 0) { popup(why || "+dignity", f.x, FLOOR - 92 - f.y, "#7dff9d"); return true; }
    popup(why || `-${Math.round(n)}`, clamp(f.x, 40, W - 40), FLOOR - 94 - f.y, big ? "#ff5a8a" : "#ffd23f");
    burst(f.x, FLOOR - 50 - f.y, big ? 14 : 7, big ? ["#ff8cc6", "#ffd23f", "#ffffff"] : ["#ffd23f", "#ffffff"], 0.1);
    if (big) { SFX.big(); if (!reduceMotion) shakeT = 160; judgeT = 1600; judge = f.n === "lychee" ? [pick([8, 9, 10]), pick([7, 8, 9])] : [pick([7, 8, 9]), pick([8, 9, 10])]; } else SFX.boop();
    if (tierOf(f) < before) { popup(f.n === "peaches" ? (before === 2 ? "MY TIARA!" : "MY BOW!") : before === 2 ? "MY HAT!" : "MY MONOCLE!", clamp(f.x, 44, W - 44), FLOOR - 112 - f.y, "#ff8c9a"); burst(f.x, FLOOR - 70, 12, f.n === "peaches" ? ["#ffd23f", "#ff5aa8"] : ["#2b2440", "#c9284e"], 0.14); (f.n === "peaches" ? SFX.yap : SFX.meow)(); }
    if (f.dig <= 0) endRound(rivalOf(f.n));
    return true;
  }
  function go(f, st) { f.st = st; f.t = 0; f.did = false; }
  function knock(f, dir, force, stun) { f.vx = dir * force; f.stun = stun; go(f, "hit"); }
  const fresh = (f) => f.st === "pose" && f.t < 260 && f.gap > 450;
  function unbothered(f, a) {
    f.safe = Math.max(f.safe, 250);
    if (human(f.n) && mode !== "two") { stats.unbothered++; score += 50; }
    SFX.unbothered();
    popup("UNBOTHERED!", clamp(f.x, 48, W - 48), FLOOR - 100 - f.y, "#7dff9d");
    burst(f.x, FLOOR - 56, 14, ["#7dff9d", "#ffffff", "#ffd23f"], 0.12);
    f.snack = Math.min(100, f.snack + 14);
    if (a) { lose(a, 9, "HOW EMBARRASSING"); if (state === "play") knock(a, Math.sign(a.x - f.x) || 1, 90, 620); }
  }
  // Somebody boops, bonks or licks somebody
  function strike(f, a, dmg, dir, why) {
    if (f.safe > 0 || f.st === "super") return;
    if (fresh(f)) { unbothered(f, a); return; }
    let n = dmg, msg = why, big = false;
    if (f.st === "pose") { n *= 2; msg = "INTERRUPTED!"; big = true; if (a && human(a.n) && mode !== "two") { stats.interrupted++; score += 30; } }
    else if (f.st === "eat") { n *= 1.6; msg = "MANNERS!"; big = true; }
    else if (f.st === "boop" && f.t < 110) { n *= 1.3; msg = "BEAT YOU TO IT"; }
    if (!lose(f, n, msg, big)) return;
    if (state !== "play") return;
    if (a) a.snack = Math.min(100, a.snack + 5);
    f.snack = Math.min(100, f.snack + 4);
    f.hits = f.hitT > 0 ? f.hits + 1 : 1;
    f.hitT = 1100;
    if (f.hits >= 3) { f.safe = 900; f.hits = 0; knock(f, dir, 190, 320); }
    else knock(f, dir, 110, 300);
  }
  function toyHit(f, kind, from, dir) {
    if (f.safe > 0 || f.st === "super") return false;
    const [n, say, fx] = TOYS[kind][f.n];
    if (n > 0 && fresh(f)) { popup("RETURN TO SENDER", clamp(f.x, 60, W - 60), FLOOR - 100, "#7dff9d"); SFX.unbothered(); if (human(f.n) && mode !== "two") { stats.unbothered++; score += 50; } return "back"; }
    const owner = from && human(from) && mode !== "two";
    if (owner) score += n > 0 ? 25 : 0;
    lose(f, f.st === "pose" && n > 0 ? n * 1.5 : n, say, n >= 12);
    if (state !== "play") return true;
    if (n < 0) { f.snack = Math.min(100, f.snack + 10); SFX.full(); return true; }
    if (F[from]) F[from].snack = Math.min(100, F[from].snack + 6);
    if (fx === "leap") { f.vy = 330; f.y = Math.max(f.y, 1); f.vx = dir * 120; f.stun = 800; go(f, "hit"); SFX.meow(); }
    else {
      if (fx === "bow") f.bow = 5000;
      if (fx === "sock") f.sock = 2600;
      if (fx === "spin") { f.spin = 1500; f.stun = 1500; go(f, "hit"); }
      else knock(f, dir, 90, 320);
    }
    return true;
  }

  /* ---------- Acting ---------- */
  function wishHuman(f) {
    const set = mode === "two" ? (f.n === "peaches" ? keysA : keysB) : null;
    const k = blank();
    (set ? [set] : [keysA, keysB]).forEach((s) => Object.keys(k).forEach((n) => { if (s[n]) k[n] = 1; }));
    if (!set && drag.on) { if (drag.x < -0.35) k.l = 1; if (drag.x > 0.35) k.r = 1; if (drag.y < -0.55) k.u = 1; if (drag.y > 0.55) k.d = 1; }
    return k;
  }
  function wishCpu(f, dt) {
    const o = F[rivalOf(f.n)], s = skill(), k = f.want, dx = o.x - f.x, ad = Math.abs(dx);
    k.u = k.boop = k.sup = 0;
    f.think -= dt;
    // Reactions
    if ((o.st === "boop" && o.t < 80 && ad < 62 || shots.some((q) => q.from !== f.n && Math.abs(q.x - f.x) < 50 && Math.sign(q.vx) === Math.sign(f.x - q.x))) && !f.reacted) {
      f.reacted = true;
      if (Math.random() < s * 0.5 && f.st !== "boop") { k.pose = 1; f.poseFor = 340; f.think = 360; k.l = k.r = k.d = 0; return k; }
    }
    if (o.st !== "boop") f.reacted = false;
    if (bob && Math.abs(bob.x - f.x) < 50 && Math.random() < s * dt / 160 && f.y <= 0) k.u = 1;
    if (f.poseFor > 0) { f.poseFor -= dt; k.pose = 1; if (ad < 70 && Math.random() < s * dt / 260) f.poseFor = 0; if (f.poseFor > 0) return k; }
    k.pose = 0;
    if (f.think > 0) return k;
    f.think = lerp(420, 110, s) * rand(0.7, 1.3);
    k.l = k.r = k.d = 0;
    const toward = (x) => { if (x > f.x + 6) k.r = 1; else if (x < f.x - 6) k.l = 1; };
    if (f.full && Math.random() < 0.25 + s * 0.4 && ad < 200) { k.sup = 1; return k; }
    if (f.hold) { if (Math.sign(dx) !== f.face) toward(o.x); else if (ad < 150 && (o.y < 10) && Math.random() < 0.5 + s * 0.4) { const bad = TOYS[f.hold][o.n][0] < 0; if (!bad || ad > 999) k.boop = 1; else { k.boop = Math.random() < 0.1 ? 1 : 0; toward(o.x); } } else toward(o.x); return k; }
    if ((o.st === "pose" && o.t > 260 || o.st === "eat") && ad < 170) { toward(o.x); if (ad < 52) k.boop = 1; return k; }
    if (f.dig < 55 && ad > 110 && Math.random() < 0.3 + s * 0.3) { f.poseFor = rand(700, 1600); k.pose = 1; return k; }
    const toy = toys.find((q) => q.y <= 0 && Math.abs(q.x - f.x) < 110 && TOYS[q.kind][o.n][0] > 0);
    if (toy && Math.random() < 0.35 + s * 0.4) { toward(toy.x); return k; }
    if (!f.full && ad > 70 && Math.random() < 0.45 + s * 0.3) { if (Math.abs(f.x - 160) < 24) k.d = 1; else toward(160); return k; }
    if (ad < 50) { if (Math.random() < 0.45 + s * 0.35) k.boop = 1; else if (Math.random() < 0.3) toward(f.x - dx); else if (Math.random() < 0.2) k.u = 1; }
    else if (Math.random() < 0.6 + s * 0.3) toward(o.x);
    else if (Math.random() < 0.2) { f.poseFor = rand(300, 900); k.pose = 1; }
    return k;
  }
  function updatePet(f, dt) {
    const s = dt / 1000, o = F[rivalOf(f.n)];
    f.t += dt;
    ["stun", "safe", "hitT", "bow", "sock", "spin", "quipT"].forEach((n) => { if (f[n] > 0) f[n] -= dt; });
    if (f.bow > 0) { f.dig = Math.max(1, f.dig - 1.6 * s); }
    if (f.st !== "pose") f.lastPose += dt;
    const on = f.y <= 0;
    let k = state === "play" ? (human(f.n) ? wishHuman(f) : wishCpu(f, dt)) : blank();
    if (f.sock > 0) k = Object.assign({}, k, { l: k.r, r: k.l });
    const press = (n) => k[n] && !f.was[n];
    const free = f.stun <= 0 && ["idle", "walk", "jump", "eat"].includes(f.st);
    if (state === "play" && free) {
      if (press("sup") && f.full && on) { f.full = false; f.snack = 0; go(f, "super"); f.vx = 0; SFX.super(); spot = f.n; spotT = 1500; if (human(f.n) && mode !== "two") stats.supers++; popup(PETS[f.n].sup + "!", W / 2, 78, "#ffd23f"); }
      else if (k.pose && on) { f.gap = f.lastPose; f.lastPose = 0; go(f, "pose"); f.vx = 0; SFX.pose(); }
      else if (press("boop")) {
        if (f.hold) { go(f, "toss"); shots.push({ kind: f.hold, from: f.n, x: f.x + f.face * 26, y: f.y + 46, vx: f.face * 190, vy: 60, t: 0 }); f.hold = null; SFX.toss(); if (human(f.n) && mode !== "two") stats.tossed++; }
        else { go(f, "boop"); SFX.swing(); if (on) f.vx *= 0.3; }
      } else if (k.u && on) { f.vy = 262; f.y = 1; go(f, "jump"); SFX.jump(); }
      else if (k.d && on && Math.abs(f.x - 160) < 30) { if (f.st !== "eat") go(f, "eat"); f.vx = 0; f.face = Math.sign(160 - f.x) || f.face; }
      else if (on) { const mv = k.r - k.l; if (mv) { if (f.st !== "walk") go(f, "walk"); } else if (f.st !== "idle") go(f, "idle"); }
      if (f.st === "walk" || f.st === "idle" || f.st === "jump") {
        const mv = k.r - k.l, sp = (f.n === "peaches" ? 110 : 110) * (human(f.n) ? 1 : lerp(0.82, 1.06, skill()));
        f.vx += (mv * sp - f.vx) * Math.min(1, s * (on ? 14 : 5));
        if (mv && f.st !== "jump") f.face = mv;
      }
    }
    // Moves in progress
    if (f.st === "boop") {
      if (!f.did && f.t > 85 && f.t < 190) { const dx = (o.x - f.x) * f.face; if (dx > -8 && dx < 52 && Math.abs(o.y - f.y) < 44) { f.did = true; strike(o, f, 4.2, f.face, pick(["BOOP!", "HOW RUDE", "EXCUSE YOU", "BAP!"])); if (human(f.n) && mode !== "two") score += 5; } }
      if (f.t > 330) go(f, f.y > 0 ? "jump" : "idle");
    } else if (f.st === "toss") { if (f.t > 260) go(f, f.y > 0 ? "jump" : "idle"); }
    else if (f.st === "pose") {
      f.vx *= Math.pow(0.001, s);
      if (f.t > 450) { f.dig = Math.min(100, f.dig + 6.5 * s); f.snack = Math.min(100, f.snack + 4 * s); }
      if (!k.pose && f.t > 260) go(f, "idle");
    } else if (f.st === "eat") {
      f.snack = Math.min(100, f.snack + 30 * s);
      if (Math.floor(f.t / 180) !== Math.floor((f.t - dt) / 180)) { SFX.nom(); bits.push({ x: 160 + rand(-14, 14), y: FLOOR - 26, vx: rand(-0.06, 0.06), vy: -0.1, life: 0, max: 400, color: "#c98344", size: 2, g: 0.0006 }); }
      if (!k.d) go(f, "idle");
    } else if (f.st === "super") {
      if (!f.did && f.t > 620) {
        f.did = true;
        if (fresh(o)) unbothered(o, null);
        else { lose(o, 20, f.n === "peaches" ? "SO... SPARKLY..." : "I FELT THAT", true); if (state === "play") knock(o, Math.sign(o.x - f.x) || 1, 150, 800); }
        for (let i = 0; i < 26; i++) bits.push({ x: f.x + rand(-40, 40), y: FLOOR - rand(20, 110), vx: rand(-0.1, 0.1), vy: rand(-0.12, 0), life: 0, max: 800, color: pick(["#ffd23f", "#ff8cc6", "#ffffff", "#c9b8f2"]), size: pick([2, 3]), g: 0.0002 });
      }
      if (f.t > 1250) go(f, "idle");
    } else if (f.st === "hit") { f.vx *= Math.pow(0.03, s); if (f.stun <= 0 && f.y <= 0) go(f, "idle"); }
    if (!f.full && f.snack >= 100) { f.full = true; SFX.full(); popup("GRAND FINALE READY", clamp(f.x, 70, W - 70), FLOOR - 104, "#ffd23f"); }
    // Physics
    if (f.y > 0 || f.vy > 0) {
      f.vy -= 720 * s;
      f.y += f.vy * s;
      if (f.y <= 0) { f.y = 0; f.vy = 0; if (f.st === "jump") go(f, "idle"); }
    }
    f.x = clamp(f.x + f.vx * s, 24, W - 24);
    if (f.spin > 0) f.face = Math.floor(f.spin / 120) % 2 ? 1 : -1;
    f.walk = Math.abs(f.vx) > 12 && f.y <= 0 ? f.walk + dt : 0;
    if (f.st === "idle" && Math.abs(o.x - f.x) > 8) f.face = Math.sign(o.x - f.x);
    // Pick things up
    if (state === "play" && !f.hold && f.stun <= 0) for (let i = toys.length - 1; i >= 0; i--) { const q = toys[i]; if (q.y <= 2 && Math.abs(q.x - f.x) < 18 && f.y < 14) { f.hold = q.kind; toys.splice(i, 1); SFX.grab(); if (human(f.n) && f.quipT <= 0) { f.quipT = 6000; popup("BOOP = TOSS", f.x, FLOOR - 84, "#ffffff"); } break; } }
    f.was = Object.assign({}, k);
    f.show += (f.dig - f.show) * Math.min(1, s * 3);
  }

  function updateRoom(dt) {
    const s = dt / 1000;
    if ((toyT -= dt) <= 0) {
      if (toys.length < 3) toys.push({ kind: pick(Object.keys(TOYS)), x: pick([60, 100, 220, 260, 130, 190]) + rand(-14, 14), y: 150, t: 0 });
      toyT = rand(4200, 6500);
    }
    for (let i = toys.length - 1; i >= 0; i--) { const q = toys[i]; q.t += dt; if (q.y > 0) q.y = Math.max(0, q.y - 150 * s); if (q.t > 14000) toys.splice(i, 1); }
    for (let i = shots.length - 1; i >= 0; i--) {
      const q = shots[i];
      q.t += dt; q.vy -= 230 * s; q.x += q.vx * s; q.y += q.vy * s;
      const o = F[rivalOf(q.from)];
      if (Math.abs(q.x - o.x) < 26 && q.y > o.y - 4 && q.y < o.y + 72) {
        const r = toyHit(o, q.kind, q.from, Math.sign(q.vx));
        if (r === "back") { q.from = o.n; q.vx *= -1.15; q.vy = 70; q.x += q.vx * 0.08; continue; }
        if (r) { shots.splice(i, 1); if (state !== "play") return; continue; }
      }
      if (q.y <= 0) { shots.splice(i, 1); burst(q.x, FLOOR - 4, 4, ["#ffffff"], 0.06); if (toys.length < 3) toys.push({ kind: q.kind, x: clamp(q.x, 30, W - 30), y: 0, t: 6000 }); }
      else if (q.x < -20 || q.x > W + 20) shots.splice(i, 1);
    }
    // Bojjii loves everybody
    if (!bob && (dogT -= dt) <= 0 && timeLeft > 5000) { const side = pick([-1, 1]); bob = { x: side < 0 ? -30 : W + 30, dir: -side, hit: {}, t: 0 }; dogT = lerp(22000, 13000, skill()) * rand(0.9, 1.2); SFX.woof(); popup("BOJJII WANTS KISSES", W / 2, 90, "#ffd98a"); }
    if (bob) {
      bob.t += dt;
      bob.x += bob.dir * 96 * s;
      Object.values(F).forEach((f) => {
        if (bob && !bob.hit[f.n] && Math.abs(bob.x + bob.dir * 12 - f.x) < 20) {
          if (f.y > 24) { bob.hit[f.n] = 1; if (human(f.n) && mode !== "two") score += 40; popup("DODGED!", f.x, FLOOR - 90 - f.y, "#7dff9d"); }
          else if (f.y < 18) { bob.hit[f.n] = 1; strike(f, null, 7, bob.dir, "SLUUURP!"); }
        }
      });
      if (bob && (bob.x < -40 || bob.x > W + 40)) bob = null;
    }
    // They can't stand in the same spot
    const a = F.peaches, b = F.lychee, dx = b.x - a.x;
    if (Math.abs(dx) < 30 && Math.abs(a.y - b.y) < 40) { const p = ((30 - Math.abs(dx)) / 2) * (Math.sign(dx) || 1); a.x = clamp(a.x - p, 24, W - 24); b.x = clamp(b.x + p, 24, W - 24); }
  }

  function endRound(winner, how) {
    if (state !== "play") return;
    const loser = winner ? F[rivalOf(winner)] : null;
    result = { winner, how: how || "dignity" };
    if (loser) { go(loser, "ko"); loser.vx = 0; go(F[winner], "win"); F[winner].vx = 0; }
    toys.length = shots.length = 0;
    bob = null;
    if (mode === "two") { if (winner) wins[winner]++; SFX.win(); }
    else if (winner === mode) {
      stats.meals++;
      const f = F[mode];
      result.dig = Math.round(f.dig) * 5;
      result.time = Math.ceil(timeLeft / 1000) * 5;
      result.bonus = 200 * (level() + 1);
      score += result.dig + result.time + result.bonus;
      SFX.win();
    } else SFX.lose();
    setState("end");
  }
  function afterRound() {
    const w = result.winner;
    if (mode === "two") {
      if (wins.peaches >= 2 || wins.lychee >= 2) { endGame(); return; }
      meal = (meal + 1) % 5;
      startMeal();
    } else if (w === mode) {
      if (meal === 4 && loop === 0) { setState("champ"); SFX.super(); return; }
      nextMeal();
    } else if (!w) startMeal();
    else endGame();
  }
  function nextMeal() { if (++meal > 4) { meal = 0; loop++; } startMeal(); }
  function endGame() {
    if (mode !== "two") {
      if (score > best) { best = score; newBest = score > 0; store.set(BEST_KEY, String(best)); }
      if (stats.unbothered >= 6) quip = "Truly, deeply unbothered.";
      else if (stats.supers === 0) quip = "Never even got to the grand finale.";
      else quip = mode === "peaches" ? pick(["Lychee would like this in writing.", "She meant to lose. For drama.", "The tiara is at the cleaners."]) : pick(["He wasn't hungry anyway.", "The hat will be replaced.", "Lychee has filed a complaint."]);
    }
    setState("over");
    if (mode !== "two" && score > 0 && window.YvyScores) {
      setTimeout(() => {
        if (state === "over") YvyScores.show({ game: "battle-bowl", score, onPlayAgain: () => startGame(mode), onClose: () => canvas.focus({ preventScroll: true }) });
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
    if (state === "talk") { if (Math.floor(stateT / 70) !== Math.floor((stateT - dt) / 70) && stateT / 32 < talkLines()[1].length) SFX.talk(); if (stateT > 4200) setState("ready"); }
    if (state === "ready" && stateT > 1500) { setState("play"); SFX.bell(); }
    if (["play", "end", "ready"].includes(state)) {
      Object.values(F).forEach((f) => { if (state === "play" || !["ko", "win"].includes(f.st) || f.y > 0) updatePet(f, dt); else { f.t += dt; f.show += (f.dig - f.show) * Math.min(1, dt * 0.003); } });
      if (state === "end" && result.winner) { F[result.winner].st = "win"; F[rivalOf(result.winner)].st = "ko"; }
    }
    if (state === "play") {
      timeLeft -= dt;
      updateRoom(dt);
      if (state === "play" && timeLeft <= 0) { timeLeft = 0; const a = F.peaches.dig, b = F.lychee.dig; endRound(Math.abs(a - b) < 1 ? null : a > b ? "peaches" : "lychee", "time"); }
    }
    if (state === "end" && stateT > 3200) afterRound();
    if (state === "champ" && stateT > 6500) nextMeal();
    if (state === "over" && stateT > 700 && overMenu.hidden) {
      overMenu.hidden = false;
      document.getElementById("again").focus({ preventScroll: true });
    }
    if (spotT > 0) spotT -= dt;
    if (judgeT > 0) judgeT -= dt;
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
  // The five rooms, each painted once (the first time it's needed)
  const ROOMS = [
    (R, O) => { // Sunny Kitchen
      R(0, 0, W, 170, "#fff2d0"); for (let y = 30; y < 120; y += 16) for (let x = (y / 8) % 2 ? 4 : 12; x < W; x += 16) { R(x, y, 2, 2, "#ffe2a0"); R(x - 1, y + 1, 4, 1, "#ffe2a0"); }
      R(30, 36, 76, 62, "#c98f5e"); R(34, 40, 68, 54, "#a8e0fa"); O(86, 52, 9, 9, "#ffd23f"); O(50, 92, 22, 12, "#8fcf7a"); O(86, 94, 20, 10, "#7fc06a"); R(66, 40, 3, 54, "#fff8e4"); R(34, 66, 68, 3, "#fff8e4"); for (let i = 0; i < 18; i += 3) { R(22 + i, 32, 3, 60 - i, i % 2 ? "#ff8cc6" : "#ffb3d9"); R(112 - i, 32, 3, 60 - i, i % 2 ? "#ff8cc6" : "#ffb3d9"); } R(18, 28, 100, 4, "#a8714a");
      R(220, 44, 60, 126, "#f3cfe6"); R(220, 44, 4, 126, "#ffe2f2"); R(276, 44, 4, 126, "#d9aacb"); R(220, 92, 60, 3, "#c99aba"); R(268, 60, 3, 22, "#fff"); R(268, 102, 3, 30, "#fff"); [[232, 62, "#ff5a8a"], [248, 56, "#ffd23f"], [240, 112, "#7cc6ff"]].forEach(([x, y, c]) => R(x, y, 6, 6, c));
      R(0, 124, 214, 46, "#ffffff"); R(0, 118, 218, 7, "#e6b684"); R(0, 124, 218, 2, "#c99a6a"); for (let x = 6; x < 210; x += 42) { R(x, 130, 36, 36, "#f6eef9"); R(x + 2, 132, 32, 32, "#fdfaff"); O(x + 30, 148, 2, 2, "#ffd23f"); }
      R(130, 96, 22, 22, "#cfeaf2"); R(128, 94, 26, 4, "#ff8cc6"); [[134, 106], [142, 110], [138, 102]].forEach(([x, y]) => R(x, y, 4, 4, "#b06a34")); R(170, 104, 24, 14, "#e8604f"); R(174, 98, 16, 6, "#d94a3a");
      for (let y = 170; y < H; y += 14) for (let x = 0; x < W; x += 20) { const a = (x / 20 + (y - 170) / 14) % 2; R(x, y, 20, 14, a ? "#ffc9e0" : "#fff8ee"); R(x, y, 20, 1, a ? "#ffdceb" : "#ffffff"); }
    },
    (R, O) => { // The Living Room
      R(0, 0, W, 170, "#bfe0d6"); for (let x = 0; x < W; x += 20) R(x, 0, 10, 170, "#b4d8cd"); R(0, 158, W, 12, "#fff8ee"); R(0, 158, W, 1, "#d6c9b8");
      [[40, 38, 44, 34, "#ffd6ec"], [100, 46, 30, 26, "#c9e8ff"], [236, 40, 46, 34, "#fff0c2"]].forEach(([x, y, w, h, c]) => { R(x - 3, y - 3, w + 6, h + 6, "#a8714a"); R(x, y, w, h, c); }); O(62, 56, 10, 9, "#f2a95e"); R(57, 46, 3, 5, "#f2a95e"); R(65, 46, 3, 5, "#f2a95e"); R(58, 54, 2, 3, INK); R(65, 54, 2, 3, INK); O(258, 58, 11, 9, "#8a8078"); R(250, 47, 3, 6, "#8a8078"); R(264, 47, 3, 6, "#8a8078"); R(253, 56, 3, 2, "#b9cf6a"); R(261, 56, 3, 2, "#b9cf6a"); O(115, 60, 6, 6, "#ff8cc6");
      R(46, 108, 228, 62, "#8f6fd0"); R(40, 116, 24, 54, "#7c5cc0"); R(256, 116, 24, 54, "#7c5cc0"); R(46, 100, 228, 12, "#a88ae0"); R(64, 134, 94, 22, "#a88ae0"); R(162, 134, 94, 22, "#a88ae0"); R(64, 134, 94, 2, "#c4acf0"); R(162, 134, 94, 2, "#c4acf0"); R(84, 114, 24, 22, "#ffd23f"); R(210, 114, 24, 22, "#ff8cc6"); R(84, 114, 24, 2, "#ffe98a"); R(210, 114, 24, 2, "#ffc2df");
      R(6, 60, 3, 110, "#4a4458"); O(8, 52, 16, 14, "#ffe9a8"); R(0, 52, 26, 14, "#bfe0d6"); O(8, 52, 16, 4, "#fff6d6"); R(290, 120, 26, 50, "#c9743a"); O(303, 108, 18, 20, "#4fa64a"); O(298, 98, 8, 12, "#6fc46a");
      R(0, 170, W, 70, "#c99a6a"); for (let y = 170, n = 0; y < H; y += 10, n++) { R(0, y, W, 1, "#a87a4c"); for (let x = (n * 43) % 64; x < W; x += 64) R(x, y, 1, 10, "#a87a4c"); } O(160, 206, 140, 22, "#e0719c"); O(160, 205, 134, 19, "#ff9ccc"); O(160, 205, 112, 14, "#ffc2df");
    },
    (R, O) => { // The Patio
      ["#8fd0f5", "#a6dcf8", "#c0e8fa", "#dcf3fc"].forEach((c, i) => R(0, i * 28, W, 29, c)); [[40, 44], [230, 38]].forEach(([x, y]) => { O(x, y + 4, 18, 5, "#eaf6fc"); O(x - 6, y, 9, 7, "#fff"); O(x + 7, y + 1, 8, 6, "#fff"); });
      O(60, 130, 90, 34, "#9ad68e"); O(260, 132, 100, 36, "#8acb84"); for (let x = -4, i = 0; x < W; x += 14, i++) { const c = ["#fff8e4", "#ffd6ec", "#e2d6ff"][i % 3]; R(x, 102, 11, 68, c); R(x + 2, 99, 7, 3, c); R(x + 9, 101, 2, 69, "rgba(43,26,82,.1)"); } R(0, 116, W, 3, "#f0e2d0"); R(0, 148, W, 3, "#f0e2d0");
      // Umbrella table and pots
      R(250, 70, 4, 100, "#fff8e4"); O(252, 70, 48, 18, "#ff8cc6"); for (let i = 0; i < 4; i++) O(216 + i * 24, 74, 10, 10, i % 2 ? "#fff8e4" : "#ff8cc6"); R(200, 74, 104, 16, "rgba(0,0,0,0)"); R(222, 136, 60, 5, "#e8d6c0"); R(250, 140, 4, 30, "#c9b49a");
      [[26, 150], [58, 154], [92, 150]].forEach(([x, y], i) => { R(x - 10, y, 20, 20, "#d9744a"); R(x - 12, y - 2, 24, 5, "#e8905e"); O(x, y - 12, 14, 12, "#4fa64a"); O(x - 4, y - 16, 6, 5, "#7cc85a"); [[-6, -10], [5, -14], [0, -6]].forEach(([a, b]) => O(x + a, y + b, 3, 3, ["#ff5a8a", "#ffd23f", "#c9b8f2"][i])); });
      R(0, 170, W, 70, "#d9c4a8"); for (let y = 170, n = 0; y < H; y += 16, n++) for (let x = -20 + (n % 2) * 18; x < W; x += 36) { R(x, y, 35, 15, (n + x) % 3 ? "#e2cfb6" : "#d2bb9c"); R(x, y, 35, 1, "#f0e2cc"); }
    },
    (R, O) => { // The Fancy Dining Room
      R(0, 0, W, 170, "#6a2f4a"); for (let x = 8; x < W; x += 28) for (let y = 30; y < 120; y += 24) { O(x + ((y / 24) % 2) * 14, y, 5, 7, "#7c3d5a"); O(x + ((y / 24) % 2) * 14, y, 2, 4, "#93506e"); } R(0, 124, W, 46, "#4a2438"); R(0, 122, W, 4, "#c99a4a"); for (let x = 6; x < W; x += 52) { R(x, 132, 44, 32, "#5a2f46"); R(x + 3, 135, 38, 26, "#532a40"); }
      R(118, 34, 84, 64, "#c99a4a"); R(123, 39, 74, 54, "#2f4a5e"); O(160, 72, 18, 16, "#d9934a"); O(160, 58, 12, 11, "#d9934a"); R(149, 42, 6, 12, "#5a3a26"); R(165, 42, 6, 12, "#5a3a26"); R(155, 56, 3, 3, INK); R(163, 56, 3, 3, INK); O(160, 63, 5, 4, "#5a3a26"); R(150, 74, 20, 4, "#e8352e");
      [[46, 60], [274, 60]].forEach(([x, y]) => { R(x - 2, y, 4, 60, "#c99a4a"); R(x - 14, y + 6, 28, 3, "#c99a4a"); [-13, 0, 13].forEach((d) => { R(x + d - 2, y - 8 + (d ? 4 : 0), 4, 12, "#fff8e4"); O(x + d, y - 11 + (d ? 4 : 0), 2.4, 4, "#ffd23f"); O(x + d, y - 11 + (d ? 4 : 0), 9, 10, "rgba(255, 220, 130, .22)"); }); });
      R(0, 170, W, 70, "#7a4a30"); for (let y = 170, n = 0; y < H; y += 10, n++) { R(0, y, W, 1, "#5f3622"); for (let x = (n * 37) % 56; x < W; x += 56) R(x, y, 1, 10, "#5f3622"); } O(160, 206, 144, 24, "#c99a4a"); O(160, 205, 140, 21, "#8a1f3a"); O(160, 205, 120, 16, "#a82c4a"); for (let i = 0; i < 40; i++) { const a = (i / 40) * Math.PI * 2; R(160 + Math.cos(a) * 130, 205 + Math.sin(a) * 18, 2, 2, "#ffd98a"); }
    },
    (R, O) => { // The Dark Kitchen
      R(0, 0, W, 170, "#2a2350"); R(30, 34, 80, 64, "#4a4278"); R(34, 38, 72, 56, "#141036"); O(84, 54, 11, 11, "#fff6c2"); O(88, 51, 9, 9, "#141036"); [[44, 48], [58, 62], [50, 80], [98, 84], [70, 46]].forEach(([x, y]) => { R(x, y - 1, 1, 3, "#fff6c2"); R(x - 1, y, 3, 1, "#fff6c2"); }); R(68, 38, 3, 56, "#4a4278"); R(34, 65, 72, 3, "#4a4278");
      // The fridge was left open
      for (let i = 0; i < 120; i++) R(150 - i * 0.6, 50 + i, 60 + i * 0.7, 1, "rgba(255, 240, 180, .10)"); R(212, 40, 70, 130, "#6f5f96"); R(218, 46, 58, 60, "#fff6d6"); R(218, 110, 58, 56, "#fff0c2"); [64, 84, 128, 146].forEach((y) => R(218, y, 58, 2, "#d9c490")); [[224, 54, 8, 10, "#7cc6ff"], [238, 56, 12, 8, "#ff8cc6"], [258, 52, 8, 12, "#7de08a"], [226, 72, 14, 12, "#ffb03f"], [250, 74, 10, 10, "#e8352e"], [224, 118, 10, 10, "#c9b8f2"], [244, 114, 18, 14, "#f2d27a"], [228, 134, 16, 12, "#ff9ebb"]].forEach(([x, y, w, h, c]) => R(x, y, w, h, c)); R(282, 40, 22, 130, "#85749f"); R(284, 40, 2, 130, "#9c8cb4");
      R(0, 124, 150, 46, "#3a3266"); R(0, 118, 154, 6, "#4f4580"); for (let x = 6; x < 146; x += 42) { R(x, 130, 36, 36, "#443b74"); O(x + 30, 148, 2, 2, "#8a7cb8"); } R(40, 100, 20, 18, "#4a4278"); R(96, 104, 26, 14, "#544a86");
      for (let y = 170; y < H; y += 14) for (let x = 0; x < W; x += 20) { const a = (x / 20 + (y - 170) / 14) % 2; R(x, y, 20, 14, a ? "#4a3f78" : "#584c8a"); R(x, y, 20, 1, a ? "#544884" : "#665a9a"); } for (let i = 0; i < 60; i++) R(150 - i, 170 + i, 110 + i * 1.4, 1, "rgba(255, 240, 180, .12)");
    },
  ];
  const ROOM_IMG = [];
  function room(i) {
    if (!ROOM_IMG[i]) {
      const c = document.createElement("canvas");
      c.width = W; c.height = H;
      const g = c.getContext("2d");
      const R = (x, y, w, h, color) => { g.fillStyle = color; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
      const O = (cx, cy, rx, ry, color) => { g.fillStyle = color; for (let y = Math.floor(cy - ry); y <= cy + ry; y++) { const dy = (y + 0.5 - cy) / ry; if (dy * dy > 1) continue; const half = Math.sqrt(1 - dy * dy) * rx, a = Math.round(cx - half), b = Math.round(cx + half); g.fillRect(a, y, b - a, 1); } };
      ROOMS[i](R, O);
      R(0, 168, W, 4, "rgba(43, 26, 82, .18)");
      ROOM_IMG[i] = c;
    }
    return ROOM_IMG[i];
  }

  function drawPet(f, now) {
    const set = ART[f.n][f.st === "ko" ? 0 : tierOf(f)];
    let n = f.st, dx = 0;
    if (n === "idle") n = reduceMotion || Math.floor(now / 420 + (f.n === "lychee" ? 0.5 : 0)) % 2 ? "idle0" : "idle1";
    else if (n === "walk") n = reduceMotion || Math.floor(f.walk / 120) % 2 ? "walk0" : "walk1";
    if (n === "hit" && !reduceMotion) dx = Math.round(Math.sin(now / 35) * 1.5);
    if (n === "eat" && !reduceMotion && Math.floor(now / 140) % 2) dx = 1;
    if (n === "boop" && (f.t < 60 || f.t > 260)) n = "idle0";
    const img = set[n];
    shadow(f.x, FLOOR + 1, 26 - Math.min(14, f.y / 8), 0.35);
    if (f.safe > 0 && state === "play" && !reduceMotion && Math.floor(now / 70) % 2) return;
    const hop = n === "win" && !reduceMotion ? Math.abs(Math.round(Math.sin(now / 150) * 5)) : 0;
    ctx.save();
    ctx.translate(Math.round(f.x + dx), Math.round(FLOOR - f.y - hop));
    ctx.scale(f.face, 1);
    ctx.drawImage(img, -44, -GY);
    if (f.hold) { const t = IMG[f.hold]; ctx.drawImage(t, 34 - t.width / 2, -44 - t.height / 2 + (reduceMotion ? 0 : Math.round(Math.sin(now / 200)))); }
    if (f.bow > 0) ctx.drawImage(IMG.bow, 6, -84);
    if (f.sock > 0) { ctx.drawImage(IMG.sock, 8, -86); }
    ctx.restore();
    if (f.spin > 0) sparkles(f.x, FLOOR - 78 - f.y, 18, now, "#ffd23f");
    if (f.st === "pose") { const fr = fresh(f); sparkles(f.x + f.face * 8, FLOOR - 62, fr ? 40 : 34, now, fr ? "#7dff9d" : "#fff6c2"); if (f.t > 450 && !reduceMotion && Math.floor(now / 260) % 2) text("+", f.x + 24, FLOOR - 92, { size: 8, color: "#7dff9d" }); }
    if (f.full && state === "play") sparkles(f.x, FLOOR - 40 - f.y, 36, now + 400, "#ffd23f");
  }
  function drawScene(now) {
    ctx.drawImage(room(meal), 0, 0, W, H);
    // The judges
    const y = [116, 98, 100, 120, 116][meal], hopA = judgeT > 0 && !reduceMotion ? Math.abs(Math.round(Math.sin(now / 90) * 3)) : 0;
    const spots = [[[176, 0], [200, 0]], [[120, 0], [166, 0]], [[120, 4], [164, 4]], [[70, 2], [216, 2]], [[6, 0], [64, 0]]][meal];
    sprite(judgeT > 0 ? HEN.riot.wow : HEN.riot.sit, spots[0][0], y - 34 + spots[0][1] - hopA, 1, true);
    sprite(judgeT > 0 ? HEN.beyonce.wow : HEN.beyonce.sit, spots[1][0], y - 34 + spots[1][1] - hopA, 1, meal === 4);
    if (judgeT > 0) spots.forEach(([x, dy], i) => { ctx.fillStyle = "#fff8e4"; ctx.fillRect(x + 8, y - 56 + dy, 20, 18); ctx.fillStyle = INK; ctx.fillRect(x + 8, y - 56 + dy, 20, 1); ctx.fillRect(x + 8, y - 39 + dy, 20, 1); ctx.fillRect(x + 8, y - 56 + dy, 1, 18); ctx.fillRect(x + 27, y - 56 + dy, 1, 18); text(String(judge[i]), x + 18.5, y - 46 + dy, { size: judge[i] > 9 ? 7 : 9, outline: false, color: "#c9284e" }); });
    if (meal === 4) { ctx.fillStyle = "rgba(20, 12, 60, .22)"; ctx.fillRect(0, 20, W, 150); }
    if (spotT > 0 && spot) { ctx.fillStyle = "rgba(20, 10, 50, .62)"; ctx.fillRect(0, 20, W, H - 20); const x = F[spot].x; ctx.fillStyle = "rgba(255, 246, 194, .4)"; ctx.beginPath(); ctx.moveTo(x - 14, 20); ctx.lineTo(x + 14, 20); ctx.lineTo(x + 56, FLOOR + 6); ctx.lineTo(x - 56, FLOOR + 6); ctx.fill(); }
    // The bowl, on its mat
    ctx.fillStyle = "#7d5ad4"; ctx.beginPath(); ctx.ellipse(160, FLOOR + 3, 40, 8, 0, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = "#9a7ce6"; ctx.beginPath(); ctx.ellipse(160, FLOOR + 2, 35, 6, 0, 0, Math.PI * 2); ctx.fill();
    sprite(IMG.bowl, 132, FLOOR - 32);
    if (!reduceMotion && Math.floor(now / 900) % 3 === 0) sparkles(160, FLOOR - 22, 26, now, "#fff6c2");
    toys.forEach((q) => { const t = IMG[q.kind]; shadow(q.x, FLOOR + 6, 10, 0.3); if (q.t > 11500 && !reduceMotion && Math.floor(q.t / 120) % 2) return; centered(t, q.x, FLOOR - q.y + 2 - t.height / 2 + (q.y <= 0 && !reduceMotion ? Math.round(Math.sin(now / 250 + q.x)) : 0)); if (q.y <= 0) sparkles(q.x, FLOOR - 6, 17, now + q.x * 30, "#fff6c2"); });
    const order = Object.values(F).sort((a, b) => (a.st === "boop" || a.st === "super") - (b.st === "boop" || b.st === "super"));
    if (bob) { shadow(bob.x, FLOOR + 4, 20, 0.35); sprite(BOJ[reduceMotion ? 0 : Math.floor(now / 110) % 2 ? 2 : 1], bob.x - 25, FLOOR - 44, 1, bob.dir < 0); }
    order.forEach((f) => drawPet(f, now));
    shots.forEach((q) => { ctx.save(); ctx.translate(Math.round(q.x), Math.round(FLOOR - q.y)); if (!reduceMotion) ctx.rotate(q.t / 90); const t = IMG[q.kind]; ctx.drawImage(t, -t.width / 2, -t.height / 2); ctx.restore(); });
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
    ctx.fillRect(0, 0, W, 34);
    ctx.fillStyle = "#ff8cc6";
    ctx.fillRect(0, 34, W, 2);
    const side = (f, right) => {
      const P = PETS[f.n], x = right ? W - 136 : 6, low = f.dig < 28;
      text(P.name.toUpperCase(), right ? W - 6 : 6, 8, { align: right ? "right" : "left", size: 7, color: P.color, outline: false });
      text("DIGNITY", right ? x : x + 130, 8, { align: right ? "left" : "right", size: 5, color: "#c9b8f2", outline: false });
      ctx.fillStyle = INK; ctx.fillRect(x - 1, 14, 132, 9); ctx.fillStyle = "#4a3a72"; ctx.fillRect(x, 15, 130, 7);
      const w1 = Math.round((130 * f.show) / 100), w = Math.round((130 * f.dig) / 100);
      ctx.fillStyle = "#ff5a8a"; ctx.fillRect(right ? x + 130 - w1 : x, 15, w1, 7);
      ctx.fillStyle = low ? (reduceMotion || Math.floor(now / 160) % 2 ? "#ff8a1e" : "#ffd23f") : "#7de0c8"; ctx.fillRect(right ? x + 130 - w : x, 15, w, 7);
      ctx.fillStyle = "rgba(255,255,255,.4)"; ctx.fillRect(right ? x + 130 - w : x, 15, w, 2);
      bar(right ? x + 50 : x, 27, 80, 3, f.snack / 100, f.full ? (reduceMotion || Math.floor(now / 140) % 2 ? "#ffd23f" : "#fff") : "#c98344", "#4a3a72");
      text(f.full ? "FINALE!" : "SNACK", right ? x + 46 : x + 84, 29, { align: right ? "right" : "left", size: 5, color: f.full ? "#ffd23f" : "#c9b8f2", outline: false });
    };
    side(F.peaches, false); side(F.lychee, true);
    const secs = Math.ceil(timeLeft / 1000);
    text(String(secs), W / 2, 11, { size: 10, outline: false, color: secs <= 10 ? "#ff8c9a" : "#ffd23f" });
    text(mode === "two" ? `${wins.peaches}-${wins.lychee}` : String(score), W / 2, 26, { size: 6, outline: false });
  }

  function drawTitle(now) {
    panel(14, 28, 292, 206);
    text("Battle for the Bowl", W / 2, 52, { font: "logo", size: 34, color: "#ffd23f", outline: INK, ow: 5 });
    text("Nobody gets hurt. Except their dignity.", W / 2, 76, { size: 6, color: "#d4377f", outline: false });
    const rows = ["BOOP THEM WHILE THEY POSE OR EAT", "POSE AS THEY BOOP = UNBOTHERED!", "GRAB THINGS AND TOSS THEM", "EAT AT THE BOWL (HOLD DOWN)", "FULL? GRAND FINALE!"];
    rows.forEach((t, i) => { ctx.fillStyle = ["#ff8cc6", "#7de0c8", "#7cc6ff", "#ffd23f", "#c9b8f2"][i]; ctx.fillRect(40, 86 + i * 11, 6, 6); text(t, 52, 89 + i * 11, { size: 6, align: "left", color: INK, outline: false }); });
    if (best) text(`BEST ${best}`, 296, 40, { size: 5, align: "right", color: "#7d5ad4", outline: false });
    const b = reduceMotion ? 0 : Math.floor(now / 420) % 2;
    const z = 2 / 3;
    ctx.save(); ctx.translate(52, 200 - GY * z); ctx.scale(z, z); ctx.drawImage(ART.peaches[2][b ? "idle0" : "idle1"], 0, 0); ctx.restore();
    ctx.save(); ctx.translate(268, 200 - GY * z); ctx.scale(-z, z); ctx.drawImage(ART.lychee[2][b ? "idle1" : "idle0"], 0, 0); ctx.restore();
    sprite(IMG.bowl, 132, 166);
  }
  function drawTalk(now) {
    const [who, line] = talkLines();
    ctx.fillStyle = "rgba(43, 26, 82, .35)"; ctx.fillRect(0, 36, W, H - 36);
    text(MEALS[meal].name, W / 2, 62, { font: "logo", size: 36, color: "#ffd23f", outline: INK, ow: 6 });
    text(loop ? `${MEALS[meal].room.toUpperCase()}, SECONDS x${loop}` : MEALS[meal].room.toUpperCase(), W / 2, 86, { size: 6 });
    panel(30, 100, 260, 44);
    const right = who === "lychee";
    ctx.fillStyle = INK; ctx.fillRect(right ? 218 : 42, 92, 62, 14); ctx.fillStyle = right ? "#9fb4e8" : "#ff8cc6"; ctx.fillRect(right ? 219 : 43, 93, 60, 12);
    text(PETS[who].name, right ? 249 : 73, 99.5, { size: 6, color: "#fff8e4" });
    // Typed out, on up to two rows
    const shown = line.slice(0, Math.floor(stateT / 32)), words = line.split(" ");
    const rows = [""];
    words.forEach((w) => { if ((rows[rows.length - 1] + w).length > 37) rows.push(""); rows[rows.length - 1] += (rows[rows.length - 1] ? " " : "") + w; });
    let left = shown.length;
    rows.forEach((r, i) => { if (left > 0) text(r.slice(0, left), 44, 118 + i * 13, { size: 6, align: "left", color: INK, outline: false }); left -= r.length + 1; });
    if (stateT > 1200 && (reduceMotion || Math.floor(now / 400) % 2)) text(touch ? "TAP TO SKIP" : "SPACE TO SKIP", 284, 152, { size: 5, align: "right" });
  }
  function drawEnd() {
    const r = result, two = mode === "two", won = r.winner === mode;
    const title = !r.winner ? "Too dignified!" : two ? `${PETS[r.winner].name} wins!` : won ? "Bowl secured!" : "No dignity left!";
    text(title, W / 2, 66, { font: "logo", size: 38, color: "#ffd23f", outline: INK, ow: 6 });
    if (!r.winner) text("It's a tie. Same again!", W / 2, 92, { size: 7 });
    else if (two) text(`ROUNDS ${wins.peaches} - ${wins.lychee}`, W / 2, 92, { size: 8 });
    else if (won) { text(`DIGNITY +${r.dig}   TIME +${r.time}`, W / 2, 92, { size: 7, color: "#7cc6ff" }); text(`MEAL BONUS +${r.bonus}`, W / 2, 106, { size: 7, color: "#7dff9d" }); }
    else text(`${PETS[r.winner].name} gets ${MEALS[meal].name.toLowerCase()}.`, W / 2, 92, { size: 7 });
  }
  function drawChamp(now) {
    ctx.drawImage(room(3), 0, 0, W, H);
    ctx.fillStyle = "rgba(255, 246, 194, .25)"; ctx.beginPath(); ctx.moveTo(130, 0); ctx.lineTo(190, 0); ctx.lineTo(250, FLOOR); ctx.lineTo(70, FLOOR); ctx.fill();
    text("Champion of the Bowl!", W / 2, 46, { font: "logo", size: 32, color: "#ffd23f", outline: INK, ow: 6 });
    text(`All five meals belong to ${PETS[mode].name}.`, W / 2, 72, { size: 7 });
    text("...They shared the midnight snack anyway.", W / 2, 88, { size: 6, color: "#ffc2df" });
    text("NEXT: SECONDS!", W / 2, 106, { size: 7, color: "#7dff9d" });
    const hop = reduceMotion ? 0 : Math.abs(Math.round(Math.sin(now / 160) * 4)), o = rivalOf(mode);
    ctx.drawImage(ART[mode][2].win, 60, FLOOR - GY - hop);
    ctx.save(); ctx.translate(266, FLOOR - GY); ctx.scale(-1, 1); ctx.drawImage(ART[o][1].eat, 0, 0); ctx.restore();
    sprite(IMG.bowl, 150, FLOOR - 32); sprite(HEN.riot.wow, 14, FLOOR - 34, 1, true); sprite(HEN.beyonce.sit, 276, FLOOR - 34); sprite(BOJ[2], 268, FLOOR - 92);
    sparkles(116, FLOOR - 50, 50, now, "#ffd23f");
  }
  function drawOver(now) {
    panel(26, 40, 268, 192);
    if (mode === "two") {
      const w = wins.peaches > wins.lychee ? "peaches" : "lychee";
      text(`${PETS[w].name} gets the bowl!`, W / 2, 64, { font: "logo", size: 28, color: "#ffa31a", outline: INK, ow: 5 });
      text(`ROUNDS ${wins.peaches} - ${wins.lychee}`, W / 2, 92, { size: 10, color: INK, outline: false });
      ctx.drawImage(ART[w][2].win, 112, 104);
      return;
    }
    text("Dinner is over!", W / 2, 62, { font: "logo", size: 30, color: "#ffa31a", outline: INK, ow: 5 });
    text(`SCORE ${score}`, W / 2, 86, { size: 10, color: INK, outline: false });
    if (newBest) { if (reduceMotion || Math.floor(now / 300) % 2 === 0) text("NEW BEST!", W / 2, 101, { size: 7, color: "#ff5a3c", outline: false }); }
    else text(`BEST ${best}`, W / 2, 101, { size: 7, color: "#7d5ad4", outline: false });
    text(`MEALS WON ${stats.meals}   TOSSED ${stats.tossed}`, W / 2, 118, { size: 7, color: INK, outline: false });
    text(`UNBOTHERED ${stats.unbothered}   FINALES ${stats.supers}`, W / 2, 131, { size: 7, color: INK, outline: false });
    text(quip, W / 2, 146, { size: 5, color: "#7d5ad4", outline: false });
    text(`RANK: ${rankFor(score).toUpperCase()}`, W / 2, 161, { size: 7, color: "#ff5a3c", outline: false });
    sprite(IMG.bowl, 34, 176); sprite(HEN.beyonce.wow, 246, 178);
  }

  function draw(now) {
    ctx.setTransform(K, 0, 0, K, 0, 0);
    ctx.imageSmoothingEnabled = false;
    if (state === "title") { ctx.drawImage(room(0), 0, 0, W, H); drawTitle(now); return; }
    if (state === "champ") { drawChamp(now); return; }
    if (shakeT > 0) ctx.translate(Math.round(rand(-2, 2)), Math.round(rand(-2, 2)));
    drawScene(now);
    drawFx();
    drawHud(now);
    if (state === "talk") drawTalk(now);
    else if (state === "ready") text(stateT < 1000 ? "Places!" : "DIG IN!", W / 2, 90, { font: "logo", size: 44, color: "#ffd23f", outline: INK, ow: 6 });
    else if (state === "end") drawEnd();
    else if (state === "paused") drawPaused();
    else if (state === "over") drawOver(now);
  }

  /* ---------- Input ---------- */
  function releaseAll() {
    [keysA, keysB].forEach((s) => Object.keys(s).forEach((k) => { s[k] = 0; }));
    endDrag();
    [padBoop, padPose, padSuper].forEach((b) => b.classList.remove("is-down"));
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
  function backToTitle() {
    overMenu.hidden = true;
    menu.hidden = false;
    setState("title");
    document.getElementById("start").focus({ preventScroll: true });
  }
  function skip() { if (state === "talk" && stateT > 350) setState("ready"); else if (state === "champ" && stateT > 1500) nextMeal(); }
  function primary() {
    if (scoresOpen()) return;
    if (state === "paused") resume();
    else if (state === "over" && stateT > 900) startGame(mode);
  }
  document.getElementById("start").addEventListener("click", () => startGame("peaches"));
  document.getElementById("startLychee").addEventListener("click", () => startGame("lychee"));
  const two = document.getElementById("startTwo");
  two.hidden = touch;                                // two players need a keyboard
  two.addEventListener("click", () => startGame("two"));
  document.getElementById("again").addEventListener("click", () => startGame(mode));
  document.getElementById("change").addEventListener("click", backToTitle);

  // Touch: a little joystick at the bottom left (up jumps, down eats)
  let dragId = null, dragAt = { x: 0, y: 0 };
  function moveDrag(e) {
    const reach = Math.max(18, canvas.clientWidth * 0.07);
    const dx = (e.clientX - dragAt.x) / reach, dy = (e.clientY - dragAt.y) / reach, d = Math.hypot(dx, dy);
    drag.x = d > 1 ? dx / d : dx;
    drag.y = d > 1 ? dy / d : dy;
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
  stick.addEventListener("pointermove", (e) => { if (e.pointerId === dragId) moveDrag(e); });
  ["pointerup", "pointercancel"].forEach((t) => stick.addEventListener(t, (e) => { if (e.pointerId === dragId) endDrag(); }));
  canvas.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    canvas.focus({ preventScroll: true });
    if (e.pointerType === "touch" && !touch) { touch = true; two.hidden = true; if (playing()) pad.hidden = false; }
    if (state === "talk" || state === "champ") skip();
    else if (!playing()) primary();
  });
  [[padBoop, "boop"], [padPose, "pose"], [padSuper, "sup"]].forEach(([el, k]) => {
    el.addEventListener("pointerdown", (e) => { e.preventDefault(); try { el.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ } el.classList.add("is-down"); if (state === "talk" || state === "champ") { skip(); return; } keysA[k] = 1; });
    ["pointerup", "pointercancel"].forEach((t) => el.addEventListener(t, () => { el.classList.remove("is-down"); keysA[k] = 0; }));
  });
  pad.addEventListener("contextmenu", (e) => e.preventDefault());

  // One player: arrows or WASD, with J/K/L or Space/Shift/Enter. Two: WASD + F G H, and arrows + , . /
  const A = { a: "l", d: "r", w: "u", s: "d", f: "boop", g: "pose", h: "sup" };
  const B = { arrowleft: "l", arrowright: "r", arrowup: "u", arrowdown: "d", ",": "boop", ".": "pose", "/": "sup" };
  const SOLO = { " ": "boop", j: "boop", k: "pose", shift: "pose", l: "sup", enter: "sup" };
  const slot = (key) => (A[key] ? [keysA, A[key]] : B[key] ? [keysB, B[key]] : mode !== "two" && SOLO[key] ? [keysA, SOLO[key]] : null);
  window.addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.key === "Tab") return;
    if (scoresOpen()) return; // typing initials
    if (e.target.tagName === "BUTTON" && (e.key === " " || e.key === "Enter")) return; // let buttons work
    const key = e.key.toLowerCase(), s = slot(key);
    let handled = true;
    if ((state === "talk" || state === "champ") && (key === " " || key === "enter")) { if (!e.repeat) skip(); }
    else if (playing() && s) s[0][s[1]] = 1;
    else if (key === " " || key === "enter") { if (!e.repeat) primary(); }
    else if (key === "m") setMuted(!muted);
    else if (key === "p") (state === "paused" ? resume() : pause());
    else if (key === "escape") {
      if (playing()) pause();
      else if (embedded) { try { window.parent.postMessage({ yvyArcade: "close" }, location.origin); } catch (err) { /* ignore */ } }
    } else handled = false;
    if (handled) e.preventDefault();
  });
  window.addEventListener("keyup", (e) => { const s = slot(e.key.toLowerCase()); if (s) s[0][s[1]] = 0; });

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
